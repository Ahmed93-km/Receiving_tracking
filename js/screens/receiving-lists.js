/* ===== receiving-lists.js =====
   البحث عن الكود وجداوله: جلب التحويل، الإنزال، جدول التحويلات، وشيت الأخطاء المفلتر

   جزء من receiving-actions.js اللي كان ١٢٧ كيلو — الدوال اتقسمت زي ما هي
   من غير أي تغيير في المنطق، وكل اسم لسه على window زي الأول.
   بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('receiving-lists.js', 'receiving');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const archiveRecord = (...a) => root.archiveRecord(...a);
  const canArchiveRow = (...a) => root.canArchiveRow(...a);

function codeOfRecord(kind, row) {
      return String((kind === "error" ? row && row.accN : row && row.barcode) || "");
    }

function transferOfCode(code) {
      return state.transfers.find(function (t) { return String(t.barcode) === String(code); }) || null;
    }

/* v227 — الشريحة المحمّلة مش مصدر الحقيقة. أي مسار بيشتغل بالكود (أرشفة،
       إخراج من الأرشيف، إنزال من شيت الأخطاء) بيدوّر في الذاكرة الأول، ولو الصف
       مش موجود (كود قديم أو مش في شريحة الشاشة) بيجيبه من القاعدة بنداء واحد
       بالباركود. من غير كده الأرشفة كانت بترفض كود موجود في القاعدة لمجرد إنه
       مش في الصفحة الحالية. */
    const codeTransferCache = new Map();

/* v233 — هل الكود ده ليه سطر استثناء مفتوح في القاعدة؟ بنسأل القاعدة نفسها
       مش الشاشة، عشان المنع يشتغل حتى لو الصفحة قديمة أو السطر مش في الشريحة
       المحمّلة. بيرجع null لو مفيش منع. */
    async function fetchOpenException(code) {
      const key = String(code || "").trim();
      if (!key) return null;
      if (typeof sb === "undefined" || !sb) return null;
      const res = await sb.from("transfer_exceptions")
        .select("id,transfer_id,barcode_full,granted_by_name,approved_by,approved_at,is_archived")
        .eq("barcode_full", key)
        .eq("is_archived", false)
        .order("approved_at", { ascending: false })
        .limit(10);
      if (res && res.error) throw res.error;
      const rows = (res && res.data) || [];
      if (!rows.length) return null;
      const newest = rows[0];
      /* السطر بيمنع بس لو التحويل بتاعه لسه «مقبول كاستثناء». لو التحويل
         اتحرك (اتسلّم مثلًا) والسطر فضل مفتوح، ده سطر قديم مش بيمنع. */
      let status = "accepted_exception";
      if (newest.transfer_id != null) {
        const tr = await sb.from("transfers").select("id,status")
          .eq("id", newest.transfer_id).limit(1);
        if (tr && tr.error) throw tr.error;
        const row = (tr && tr.data && tr.data[0]) || null;
        status = row ? String(row.status || "") : "accepted_exception";
      }
      if (status !== "accepted_exception") return null;
      const local = (state.exceptions || []).find(function (x) { return sameId(x.id, newest.id); });
      const approverName = (local && local.approvedByName && local.approvedByName !== "-")
        ? local.approvedByName
        : ((typeof profileNames !== "undefined" && profileNames) ? (profileNames[newest.approved_by] || "") : "");
      return {
        id: newest.id,
        barcode: key,
        grantedBy: String(newest.granted_by_name || (local && local.grantedBy) || ""),
        approvedAt: String(newest.approved_at || (local && local.createdAt) || ""),
        approvedBy: String(approverName || ""),
        openCount: rows.length
      };
    }

function openExceptionMessage(info) {
      const parts = ["الكود " + info.barcode + " مقبول كاستثناء بالفعل"];
      if (info.grantedBy) parts.push("مانح الاستثناء: " + info.grantedBy);
      if (info.approvedAt) {
        const when = (typeof formatTimestamp === "function") ? formatTimestamp(info.approvedAt) : String(info.approvedAt);
        if (when && when !== "-") parts.push("بتاريخ " + when);
      }
      if (info.approvedBy) parts.push("سجّله: " + info.approvedBy);
      let text = parts.join(" · ");
      if (info.openCount > 1) text += " · عليه " + info.openCount + " سطور مفتوحة، يستحق مراجعة";
      return text + ". عدّل السطر الموجود في «سجل الاستثناءات» بدل ما تعمل واحد جديد.";
    }

async function fetchTransferById(id) {
      const key = id == null ? "" : String(id);
      if (!key) return null;
      if (codeTransferCache.has("id:" + key)) return codeTransferCache.get("id:" + key);
      try {
        const res = await sb.from("transfers").select("*").eq("id", key).limit(1);
        if (res && res.error) throw res.error;
        const raw = res && res.data && res.data[0] ? res.data[0] : null;
        const row = raw ? mapTransferRow(raw) : null;
        if (row) codeTransferCache.set("id:" + key, row);
        return row;
      } catch (error) {
        showWriteIssue(activeScreen, writeIssueText("قراءة التحويل", error));
        return null;
      }
    }

async function fetchTransferByCode(code) {
      const key = String(code || "");
      if (!key) return null;
      const local = transferOfCode(key);
      if (local) return local;
      if (codeTransferCache.has(key)) return codeTransferCache.get(key);
      try {
        const res = await sb.from("transfers").select("*")
          .eq("barcode_full", key)
          .order("received_at", { ascending: false })
          .limit(1);
        if (res && res.error) throw res.error;
        let raw = res && res.data && res.data[0] ? res.data[0] : null;
        /* v253 — لو الكود مش مطابق حرفيًا (مسافات، تنسيق مختلف، أو صف قديم)،
           بندوّر على أجزاء الكود نفسه: الفرع + السنة + الشهر + التسلسل.
           الأعمدة دي موجودة في الجدول، وبها نلاقي التحويل مهما كان شكل الكود. */
        if (!raw && typeof parseCode === "function") {
          const parsed = parseCode(key);
          if (parsed && parsed.valid) {
            /* بنجيب صفوف الفرع/الشهر ده كلها وبطابق التسلسل في الواجهة، عشان
               التسلسل متخزن نص وممكن يكون بأصفار زيادة (00125) أو من غيرها. */
            const res2 = await sb.from("transfers").select("*")
              .eq("branch_code", Number(parsed.branchCode))
              .eq("code_year", Number(parsed.year))
              .eq("code_month", Number(parsed.month))
              .order("received_at", { ascending: false })
              .limit(300);
            if (res2 && res2.error) throw res2.error;
            const wantSeq = String(parsed.seq == null ? "" : parsed.seq).replace(/^0+/, "");
            const rows2 = (res2 && res2.data) || [];
            raw = rows2.find(function (r) {
              const rowSeq = String(r.sequence_no == null ? "" : r.sequence_no).replace(/^0+/, "");
              return rowSeq === wantSeq;
            }) || null;
          }
        }
        const row = raw ? mapTransferRow(raw) : null;
        if (row) codeTransferCache.set(key, row);
        return row;
      } catch (error) {
        showWriteIssue(activeScreen, writeIssueText("قراءة التحويل", error));
        return null;
      }
    }

/* v228 — الإنزال بيسيب الكود بحالة «تم الإنزال للفرع» بدل ما يفضل معلق خطأ.
       الحالة دي مالهاش قايمة مفتوحة، فالكود بيخرج من شيت الأخطاء والعلاقات
       والاستثناءات، وبيبان في سجل الاستلام والتقارير بحالته الحقيقية.
       الكتابة محكومة بتريجر القاعدة: بيطلب صلاحية الإنزال وحركة إنزال مسجلة. */
    async function markCodeDispatched(code) {
      const transfer = await fetchTransferByCode(code);
      if (!transfer) return { ok: false, text: "مفيش تحويل بالكود ده في القاعدة." };
      if (transfer.status === "dispatched_to_branch") return { ok: true, already: true };
      const user = getCurrentUser();
      const oldStatus = transfer.status;
      try {
        await dbUpdate("transfers", transfer.id, {
          status: "dispatched_to_branch",
          updated_by: user.id || null,
          updated_at: nowIso()
        });
      } catch (error) {
        return { ok: false, error: error };
      }
      transfer.status = "dispatched_to_branch";
      transfer.updatedAt = nowIso();
      try {
        addLifecycleEvent(code, "STATUS_CHANGED", "تم إنزال الكود للفرع",
          "من " + ((STATUS_LABELS[oldStatus] || {}).text || oldStatus) + " إلى تم الإنزال للفرع",
          transfer.branchName || "");
      } catch (e) { /* الحركة في تاريخ الكود مش شرط لنجاح الإنزال */ }
      return { ok: true };
    }

/* الصف اللي اتجاب من القاعدة بيتحط في الشريحة عشان اللوحات والملخصات تشوفه
       بعد الأرشفة، والشريحة بتتبدل بالكامل مع أي تحديث بعد كده فمفيش تكرار. */
    function rememberFetchedTransfer(transfer) {
      if (!transfer) return;
      if (state.transfers.some(function (t) { return sameId(t.id, transfer.id); })) return;
      state.transfers.push(transfer);
    }

function codeChildren(code) {
      const same = function (v) { return String(v || "") === String(code || ""); };
      return {
        errors: (state.errors || []).filter(function (e) { return same(e.accN); }),
        relations: (state.relationsCases || []).filter(function (r) { return same(r.barcode); }),
        exceptions: (state.exceptions || []).filter(function (x) { return same(x.barcode); }),
        dispatches: (state.dispatches || []).filter(function (d) { return same(d.barcode); })
      };
    }

function childrenSummary(c) {
      const parts = [];
      if (c && c.errors && c.errors.length) parts.push("أخطاء " + c.errors.length);
      if (c && c.relations && c.relations.length) parts.push("ملفات علاقات " + c.relations.length);
      if (c && c.exceptions && c.exceptions.length) parts.push("استثناءات " + c.exceptions.length);
      if (c && c.dispatches && c.dispatches.length) parts.push("إنزال " + c.dispatches.length);
      return parts.length ? "معاه: " + parts.join("، ") : "مفيش سجلات مرتبطة";
    }

/* v71 — السطر التاني تحت شارة الحالة: بيقول نتيجة الحالة بالعربي،
       عشان السطر المستقر أو الملغي أو الاستثناء ما يبانش كأنه استلام مفتوح.
       نفس أسلوب شيت أخطاء الفروع في v70: شارة + سطر صغير تحتها. */
    function transferStatusNote(t) {
      if (!t) return "";
      switch (t.status) {
        case "delivered_to_sorting":
          return t.deliveredAtText ? "سُلم للفرز: " + t.deliveredAtText : "سُلم للفرز";
        case "cancelled":
          return "ملغي" + (t.cancelReason ? ": " + t.cancelReason : "") +
            (t.cancelledByName && t.cancelledByName !== "-" ? " — " + t.cancelledByName : "");
        case "accepted_exception":
          return t.exceptionGrantedBy ? "الاستثناء من: " + t.exceptionGrantedBy : "استثناء مقبول";
        case "pending_relations":
          return t.relationsRepName ? "مسؤول العلاقات: " + t.relationsRepName : "بانتظار العلاقات العامة";
        case "pending_error": {
          /* v227 — بعد «تم تحويل الحالة» أو الإنزال الخطأ بيتقفل والكود بينزل للفرع،
             فالسطر كان بيفضل يقول «الخطأ مسجل في شيت الأخطاء» وهو مش مسجل فيه.
             بنقول الحقيقة: خطأ مفتوح ← في الشيت، وإلا ← نزل للفرع. */
          const hasOpenError = (state.errors || []).some(function (e) {
            return e && !e.archived && !e.resolved && String(e.accN) === String(t.barcode);
          });
          const dispatchAt = hasOpenError || !window.latestDispatchAtForCode ? "" : window.latestDispatchAtForCode(t.barcode);
          return dispatchAt ? "اتنزل للفرع: " + (formatTimestamp(dispatchAt) || "") : "الخطأ مسجل في شيت الأخطاء";
        }
        case "dispatched_to_branch": {
          const at = window.latestDispatchAtForCode ? window.latestDispatchAtForCode(t.barcode) : "";
          return at ? "اتنزل للفرع: " + (formatTimestamp(at) || "") : "اتنزل للفرع";
        }
        default:
          return "";
      }
    }

/* v237 — البحث في سجل الاستلام بيقرا من القاعدة على كل التاريخ،
       مش من الشريحة المحمّلة. نتيجة البحث بتتحفظ هنا ومش بتلمس state. */
    let remoteSearch = { q: "", rows: [], loading: false, error: "" };

function renderTransfersTable() {
      const rawQ = (document.getElementById("searchTransfersInput").value || "").trim();
      const q = rawQ.toLowerCase();
      /* v71 — السجل ده مش مقصور على اللي استلمته انت ولا على حالة معينة: كل تحويل
         غير مؤرشف بيظهر هنا بأي حالة ومهما كان اللي استلمه (الاستلام من شاشة الأخطاء
         أو العلاقات أو الاستثناءات كله بيظهر). الأرشيف ليه سجله لوحده،
         والصلاحيات على قراءة الصفوف نفسها بتفضل زي ما هي في قاعدة البيانات. */
      const hits = function (code, branch) {
        return !q || String(code || "").toLowerCase().indexOf(q) !== -1 || String(branch || "").toLowerCase().indexOf(q) !== -1;
      };
      /* v237 — القايمة في الرئيسية أكواد النهاردة بس (بتوقيت القاهرة)؛
         الأقدم بيتشال من العرض ويفضل موجود في السجل والبحث. */
      const todayKey = (typeof toCairoDateStr === "function") ? toCairoDateStr(new Date()) : "";
      const isTodayRow = function (t) {
        if (!todayKey) return true;
        const day = (typeof toCairoDateStr === "function") ? toCairoDateStr(t.createdAt || "") : "";
        return !day || day === todayKey;
      };
      const transferRows = state.transfers
        .filter((t) => !t.archived && hits(t.barcode, t.branchName))
        .filter((t) => q || isTodayRow(t))
        .map((t) => ({ kind: "transfer", at: t.createdAt || "", row: t }));
      /* v73 — الخطأ المسجل بالايد من غير تحويل مربوط: مفيش له صف في transfers،
         فكان بيغيب عن السجل تمامًا رغم إنه تسجيل عمله المستخدم بنفسه.
         بيتعرض هنا كسطر بحالته الحقيقية، ومن غير أي كتابة على transfers:
         مفيش استلام بيتخترع ومفيش صف بيتعمل من الشاشة. */
      const manualRows = (state.errors || [])
        .filter(function (e) {
          return e && !e.archived && !e.transferId &&
            !state.transfers.some(function (t) { return t.barcode === e.accN; });
        })
        .filter(function (e) { return hits(e.accN, e.branch); })
        .map((e) => ({ kind: "manualError", at: e.createdAt || "", row: e }));
      /* v91 — نفس قاعدة باقي القوائم: «سجلي» = التحويلات اللي استلمتها إنت
         والأخطاء اليدوية اللي سجلتها، و«كل السجلات» = كل اللي وصل للصفحة.
         السطر اليدوي مالوش تحويل، فمالكه هنا هو اللي سجّله. */
      const allRows = transferRows.concat(manualRows)
        .sort((a, b) => String(b.at).localeCompare(String(a.at)));
      const receivingAll = scopeChoice("receiving") === "all";
      let rows = receivingAll
        ? allRows
        : allRows.filter((item) => (item.kind === "manualError"
            ? ownRows([item.row], "createdBy").length === 1
            : ownRows([item.row], "receivedBy").length === 1));

      /* v237 — بحث بالكود على كل التاريخ: استعلام مباشر وقت البحث */
      if (rawQ.length >= 4 && remoteSearch.q !== rawQ && !remoteSearch.loading) {
        const want = rawQ;
        remoteSearch = { q: want, rows: [], loading: true, error: "" };
        (async function () {
          try {
            const res = await sb.from("transfers").select("*")
              .ilike("barcode_full", "%" + want + "%")
              .order("received_at", { ascending: false })
              .limit(50);
            if (res && res.error) throw res.error;
            const mapped = ((res && res.data) || []).map(mapTransferRow);
            remoteSearch = { q: want, rows: mapped, loading: false, error: "" };
          } catch (e) {
            remoteSearch = { q: want, rows: [], loading: false, error: String((e && e.message) || e) };
          }
          try { renderTransfersTable(); } catch (e) { /* الرسم نفسه بيتحمل */ }
        })();
      }
      if (rawQ && remoteSearch.rows.length) {
        const seen = {};
        rows.forEach(function (item) { if (item.row && item.row.id != null) seen[String(item.row.id)] = true; });
        const extra = remoteSearch.rows
          .filter(function (t) { return t && !t.archived && !seen[String(t.id)]; })
          .map(function (t) { return { kind: "transfer", at: t.createdAt || "", row: t }; });
        if (extra.length) {
          rows = rows.concat(extra).sort((a, b) => String(b.at).localeCompare(String(a.at)));
        }
      }

      /* v92 — رسالة الجدول الفاضي بتتكلم عن الجدول ده بالظبط: النطاق الحالي
         والبحث الحالي. ولو البحث مالوش نتيجة في «سجلي» بتقول كام سطر مطابق
         بره النطاق، عشان يبان إن فيه حاجة مستخبية مش إن الجدول بايظ. */
      const scopeLabel = receivingAll ? "كل السجلات" : "سجلي";
      let emptyText;
      if (q) {
        emptyText = `مفيش تحويل مطابق لـ «${rawQ}» في «${scopeLabel}».`;
        if (!receivingAll && allRows.length) {
          const n = allRows.length;
          const nText = n === 1 ? "سطر واحد مطابق" : (n === 2 ? "سطرين مطابقين" : `${n} سطور مطابقة`);
          emptyText += ` فيه ${nText} في «كل السجلات».`;
        }
      } else if (remoteSearch.loading) {
        emptyText = "بيدور في كل التاريخ…";
      } else {
        emptyText = receivingAll
          ? "مفيش أي تحويل مستلم النهاردة. ابحث بالكود لو عايز أكواد أقدم."
          : "مفيش تحويلات مستلمة باسمك النهاردة. ابحث بالكود، أو حوّل على «كل السجلات» تشوف شغل باقي المراجعين.";
      }

      /* v238 — ترقيم: ٢٠ صف في الصفحة افتراضيًا (٢٠/٥٠/١٠٠) */
      const pgTransfers = (window.AlfaPager && typeof window.AlfaPager.slice === "function")
        ? window.AlfaPager.slice("receiving", rows) : null;
      if (pgTransfers) {
        rows = pgTransfers.rows;
        try { window.AlfaPager.mount("receiving", document.getElementById("transfersTableBody"), pgTransfers); } catch (e) {}
      }
      document.getElementById("transfersTableBody").innerHTML =
        rows
          .map((item) => {
            if (item.kind === "manualError") {
              const e = item.row;
              const open = !e.resolved;
              const editable = canEditErrorRecord(e);
              /* v74 — نفس زرار «تم الحل» اللي في شيت الأخطاء: نفس النافذة،
                 نفس فحص الصلاحية، ونفس الكتابة. السطر ده مالوش تحويل،
                 فمفيش زرار حالة تحويل ومفيش أي إيهام بإن فيه. */
              const canResolveError = !errorIsClosed(e) && hasPerm("transfer.resolve_pending");
              /* v75 — الحالة هنا بقت ممكنة: الاعتماد بيعمل استلام للكود بالحالة المختارة. */
              const canChangeStatus = !errorIsClosed(e) && hasPerm("transfer.receive");
              const statusTitle = errorIsClosed(e)
                ? "السجل مقفول خلاص"
                : (canChangeStatus
                    ? "تغيير حالة السطر: بيعمل استلام للكود بالحالة اللي تختارها (مفيش تحويل مربوط بيه دلوقتي)"
                    : "تغيير الحالة بيعمل استلام للكود، ومحتاج صلاحية الاستلام");
              const resolveTitle = errorIsClosed(e)
                ? "السجل مقفول خلاص"
                : (canResolveError ? "قفل سجل الخطأ — نفس زرار «تم الحل» في شيت الأخطاء" : "محتاج صلاحية حل التحويلات المعلقة");
              const editTitle = editable
                ? "تعديل بيانات الخطأ في شيت الأخطاء"
                : "التعديل متاح لتصحيح الخطأ المفتوح حسب الصلاحية، أو في نفس يوم التسجيل وللمسجل نفسه";
              return `
              <tr>
                <td><button type="button" style="background:none;border:0;padding:0;font:inherit;font-weight:700;color:var(--primary);cursor:pointer;text-decoration:underline;" title="افتح تاريخ الكود" data-onclick="openCodeTimeline('${escapeHtml(e.accN)}')">${escapeHtml(e.accN)}</button></td>
                <td>${escapeHtml(e.patientName || "")}</td>
                <td>${escapeHtml(e.contract || "")}</td>
                <td>${escapeHtml(e.branch || "-")}</td>
                <td>${e.codeYear ? escapeHtml(e.codeYear) + " / " + escapeHtml(e.codeMonth) : "-"}</td>
                <td><span class="badge ${open ? "b-red" : "b-green"}">خطأ مسجل</span><div style="font-size:10px;color:var(--muted);margin-top:3px;">${open ? "معلق في شيت الأخطاء — مفيش تحويل مربوط" : "اتحل في شيت الأخطاء"}</div></td>
                <td title="${escapeHtml(e.createdByName || "-")}">${escapeHtml(e.createdByName || "-")}</td>
                <td>${escapeHtml(e.createdAtText || "-")}</td>
                <td style="white-space:nowrap;">
                  <button type="button" class="btn-info" style="padding: 4px 8px; font-size: 11px;" title="${statusTitle}" data-onclick="openManualErrorStatusModal('${escapeHtml(e.id)}')" ${canChangeStatus ? "" : "disabled"}>تعديل الحالة</button>
                  <button type="button" class="btn-light" style="padding: 4px 8px; font-size: 11px;" title="${editTitle}" data-onclick="editErrorPrompt('${escapeHtml(e.id)}')" ${editable ? "" : "disabled"}>تعديل الخطأ</button>
                  <button type="button" class="btn-primary" style="padding: 4px 8px; font-size: 11px;" title="${resolveTitle}" data-onclick="markErrorDeliveredAndArchive('${escapeHtml(e.id)}')" ${canResolveError ? "" : "disabled"}>تم الحل</button>
                </td>
              </tr>
            `;
            }
            const t = item.row;
            const st = STATUS_LABELS[t.status] || { text: t.status, cls: "b-gray" };
            const statusNote = transferStatusNote(t);
            const editable = canEditTransferRow(t);
            /* v258 — لو الصف متسجل من غير اسم/شركة، بنجيبهم من التقرير المحمّل
               أو من سطر الخطأ، زي ما التقارير بتعمل. الملف مش بيغيّر البيانات. */
            const prof = (typeof window.transferDisplayProfile === "function")
              ? window.transferDisplayProfile(t)
              : { patientName: t.patientName || "", contract: t.contract || "" };
            return `
              <tr>
                <td><button type="button" style="background:none;border:0;padding:0;font:inherit;font-weight:700;color:var(--primary);cursor:pointer;text-decoration:underline;" title="افتح تاريخ الكود" data-onclick="openCodeTimeline('${escapeHtml(t.barcode)}')">${escapeHtml(t.barcode)}</button></td>
                <td>${escapeHtml(prof.patientName || "")}</td>
                <td>${escapeHtml(prof.contract || "")}</td>
                <td>${escapeHtml(t.branchName || "-")}</td>
                <td>${escapeHtml(t.year)} / ${escapeHtml(t.month)}</td>
                <td><span class="badge ${st.cls}">${escapeHtml(st.text)}</span>${statusNote ? `<div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(statusNote)}</div>` : ""}${t.receiptNotes ? `<div style="font-size:10px;color:var(--primary);margin-top:3px;">ملاحظة: ${escapeHtml(t.receiptNotes)}</div>` : ""}</td>
                <td title="استلمه ${escapeHtml(t.receivedByName || "-")} بتاريخ ${escapeHtml(t.createdAtText || "-")}">${escapeHtml(t.receivedByName)}</td>
                <td>${escapeHtml(t.createdAtText)}</td>
                <td>
                  <button type="button" class="btn-light" style="padding: 4px 8px; font-size: 11px;" title="${editable ? "تعديل حالة التحويل" : "التعديل متاح لتصحيح التحويل المعلق حسب الصلاحية، أو في نفس يوم التسليم وللمستلم نفسه"}" data-onclick="openStatusEditModal('${escapeHtml(t.id)}')" ${editable ? "" : "disabled"}>تعديل</button>
                  <button type="button" class="btn-warning" style="padding: 4px 8px; font-size: 11px;" data-onclick="archiveRecord('transfer', '${escapeHtml(t.id)}')" ${canArchiveRow("transfer", t) ? "" : "disabled"}>أرشفة</button>
                </td>
              </tr>
            `;
          })
          .join("") || `<tr><td colspan="9" style="text-align:center; color: var(--muted);">${escapeHtml(emptyText)}</td></tr>`;
    }

function getFilteredErrorsForSelectedBranch() {
      const branchFilter = document.getElementById("filterErrorBranch").value;
      /* v96 — خانة بحث في الشيت. نفس أعمدة الجدول اللي بتهم المستخدم:
         الكود، اسم المريض، التعاقد، نوع الخطأ، المطلوب، الفرع، واللي سجّله. */
      const searchEl = document.getElementById("searchErrorsInput");
      const q = String(searchEl ? searchEl.value : "").trim().toLowerCase();
      const hitSearch = (e) => !q || [
        e.accN, e.patientName, e.contract, e.mistake, e.notes,
        e.branch, e.branchCode, e.createdByName
      ].map((v) => String(v == null ? "" : v)).join(" ").toLowerCase().indexOf(q) !== -1;
      /* الشيت هو شغل مفتوح: اللي اتحل أو اتأرشف مش بيظهر فيه (بيظهر في التقارير) */
      const rows = screenRows(state.errors, "createdBy", "errors")
        .filter((e) => !e.archived && !e.resolved && (!branchFilter || String(e.branchCode) === String(branchFilter)))
        .filter(hitSearch);
      const bObj = BRANCHES.find((b) => Number(b.code) === Number(branchFilter));
      const branchLabel = branchFilter
        ? (bObj ? `${bObj.name} (${formatBranch3(bObj.code)})` : `فرع ${branchFilter}`)
        : "كل الفروع";
      return { rows, branchFilter, branchLabel };
    }

  /* الأسماء اللي بره الملف بينادي عليها */
  root.codeOfRecord = codeOfRecord;
  root.transferOfCode = transferOfCode;
  root.codeTransferCache = codeTransferCache;
  root.fetchOpenException = fetchOpenException;
  root.openExceptionMessage = openExceptionMessage;
  root.fetchTransferByCode = fetchTransferByCode;
  root.fetchTransferById = fetchTransferById;
  root.markCodeDispatched = markCodeDispatched;
  root.rememberFetchedTransfer = rememberFetchedTransfer;
  root.codeChildren = codeChildren;
  root.childrenSummary = childrenSummary;
  root.transferStatusNote = transferStatusNote;
  root.remoteSearch = remoteSearch;
  root.renderTransfersTable = renderTransfersTable;
  root.getFilteredErrorsForSelectedBranch = getFilteredErrorsForSelectedBranch;
})(window);
