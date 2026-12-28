/* ===== status-settle.js =====
   إغلاق السجلات المعلقة: قفل العلاقات والاستثناءات والأخطاء بعد تغيير الحالة

   جزء من errors-status-edit.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('status-settle.js', 'errors');

/* v60 — لا يفضل ملف علاقات مفتوح على تحويل اتقفل.
       الإغلاق كتابة حقيقية على relations_cases، والتريجر المثبت هو اللي بيحدّث
       التحويل ويضيف حدث الرحلة لما الملف بيتقفل (مش العكس)، فبنقفل الملف نفسه. */
    async function closeOpenRelationsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("relations_cases")
        .select("id,case_status,barcode_full,transfer_id")
        .eq("barcode_full", code).order("opened_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const open = (res.data || []).filter(function (r) { return r.case_status !== "received_for_sorting"; });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        await dbUpdate("relations_cases", row.id, {
          case_status: "received_for_sorting",
          received_at: now,
          resolution_notes: reasonText || "أُغلق مع استلام التحويل كتحويل صحيح",
          updated_by: user.id || null,
          updated_at: now
        });
        const local = state.relationsCases.find(function (r) { return sameId(r.id, row.id); });
        if (local) {
          local.status = "received_for_sorting";
          local.receivedAtText = nowFormatted();
          local.receivedByName = user.fullName;
          local.receivedBy = user.id || "";
        }
        closed.push(row.id);
      }
      return closed;
    }

/* v61 — الاستثناء المفتوح على تحويل بيتسجل «مستلم صحيح» لازم يتقفل في نفس العملية.
       مفيش حالة إغلاق غير الأرشفة، والتريجر بيطلب صلاحية archive.add وسبب جديد.
       لو القفل فشل (صلاحية أو رفض من القاعدة) بنرمي خطأ عشان الشاشة تقول الحقيقتين:
       الحالة اتغيّرت، وسطر الاستثناء لسه مفتوح. */
    async function closeOpenExceptionsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("transfer_exceptions")
        .select("id,barcode_full,transfer_id,is_archived")
        .eq("barcode_full", code).order("approved_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const open = (res.data || []).filter(function (r) { return !r.is_archived; });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        const local = state.exceptions.find(function (x) { return sameId(x.id, row.id); });
        if (local && !canArchiveRow("exception", local)) {
          throw new Error("سطر الاستثناء محتاج صلاحية أرشفة (archive.add) عشان يتقفل");
        }
        const reason = (reasonText || "أُغلق مع تسجيل التحويل مستلم صحيح") + " — " + nowFormatted();
        await dbUpdate("transfer_exceptions", row.id, {
          is_archived: true,
          archive_reason: reason,
          updated_by: user.id || null,
          updated_at: now
        });
        if (local) {
          local.archived = true;
          local.archiveReason = reason;
          local.archivedByName = user.fullName;
          local.archivedAtText = nowFormatted();
        }
        closed.push(row.id);
      }
      return closed;
    }

/* v187 — استلام الكود «مستلم صحيح» بيقفل سجل الخطأ اللي معناه «الكود ملوش تحويل».
       النوعين دول بس: «نقدي بدون مستند» و«آجل بدون تحويل» — دول اللي الاستلام
       بيرد عليهم. أي نوع تاني (نقص مستندات، اسم مريض، جهة تعاقد، باركود، موافقة)
       الاستلام مش بيصلحه، فبيفضل مفتوح زي ما هو.
       نفس نمط العلاقات والاستثناءات: مفيش صلاحية زيادة على الاستلام، والقفل لو
       فشل بنقوله ومش بنمنع الاستلام.
       الكتابة بنفس أعمدة زرار «تم الحل» في شيت الأخطاء (is_resolved / resolved_at)،
       لأن التريجر في القاعدة هو اللي بيحكم على الصلاحية ويوم التسجيل. */
    async function closeOpenErrorsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("transfer_errors")
        .select("id,acc_n,transfer_id,mistake,is_resolved,is_archived,created_at")
        .eq("acc_n", code).order("created_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const closable = [CASH_MISSING_MISTAKE, CASH_AJEL_MISTAKE];
      const open = (res.data || []).filter(function (r) {
        if (r.is_resolved || r.is_archived) return false;
        return closable.indexOf(String(r.mistake || "").trim()) !== -1;
      });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        await dbUpdate("transfer_errors", row.id, {
          is_resolved: true,
          resolved_at: now,
          updated_by: user.id || null,
          updated_at: now
        });
        const local = state.errors.find(function (e) { return sameId(e.id, row.id); });
        if (local) {
          local.resolved = true;
          local.resolvedAt = now;
          local.deliveredStatus = "تم الحل";
        }
        /* العنوان في العمود اللي جنبه بيقول إنه اتقفل مع الاستلام، فالتفاصيل
           بتقول نوع الخطأ بس — عشان صف تاريخ الكود يفضل مقروء. */
        const detail = "نوع الخطأ: " + String(row.mistake || "-");
        addLifecycleEvent(code, "ERROR_RESOLVED", "قفل الخطأ مع استلام التحويل", detail,
          (local && local.branch) || "");
        closed.push(row.id);
      }
      addAuditLog("الأخطاء", "قفل سجل خطأ مع استلام التحويل", code, (state.errors.find(function (e) {
        return sameId(e.id, closed[0]);
      }) || {}).branch || "");
      return closed;
    }

/* آخر إنزال للكود (لو موجود). الإنزال بيسيب الكود بره القوايم المفتوحة. */
    function latestDispatchAtForCode(code) {
      const list = (state.dispatches || []).filter(function (d) {
        return !d.archived && String(d.barcode) === String(code);
      });
      if (!list.length) return "";
      return list.map(function (d) { return String(d.createdAt || ""); }).sort().pop() || "";
    }

function linkedTransferOfCode(code) {
      return (state.transfers || []).find(function (t) {
        return !t.archived && String(t.barcode) === String(code);
      }) || null;
    }

/* دالة صافية (مفيش قراءة من الشاشة) عشان تتختبر لوحدها في tests/status-settle.test.cjs */
    function exceptionRowIsOpen(row, linkedTransfer, latestDispatchAt) {
      if (!row || row.archived) return false;
      const t = linkedTransfer || null;
      /* التحويل مش في شريحة الشاشة: بنعرضه ولا بنخبّي شغل */
      if (!t) return true;
      if (String(t.status || "") !== "accepted_exception") return false;
      /* استثناء اتسجل بعد آخر إنزال (كود رجع واتقبل كاستثناء تاني) بيفضل مفتوح */
      if (latestDispatchAt && String(latestDispatchAt) >= String(row.createdAt || "")) return false;
      return true;
    }

function exceptionRowIsOpenNow(row) {
      return exceptionRowIsOpen(row, linkedTransferOfCode(row && row.barcode), latestDispatchAtForCode(row && row.barcode));
    }

/* قفل أي سجل خطأ مفتوح على الكود — أي نوع. المسار ده بيتنادى لما الكود
       يسيب حالة «معلق خطأ» لحالة تانية، فالسطر مبقاش مكانه شيت الأخطاء.
       (الاستلام «مستلم صحيح» ليه قاعدته الخاصة v187: الأنواع اللي الاستلام بيرد
       عليها بس، ودي ما اتغيّرتش.) */
    async function closeOpenErrorRowsForCode(code, reasonText) {
      const res = await sb.from("transfer_errors")
        .select("id,acc_n,transfer_id,mistake,is_resolved,is_archived,branch")
        .eq("acc_n", String(code)).order("created_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const open = (res.data || []).filter(function (r) { return !r.is_resolved && !r.is_archived; });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        await dbUpdate("transfer_errors", row.id, {
          is_resolved: true,
          resolved_at: now,
          updated_by: user.id || null,
          updated_at: now
        });
        const local = state.errors.find(function (e) { return sameId(e.id, row.id); });
        if (local) { local.resolved = true; local.resolvedAt = now; local.deliveredStatus = "تم الحل"; }
        addLifecycleEvent(code, "ERROR_RESOLVED", "قفل الخطأ مع تغيّر حالة الكود",
          "نوع الخطأ: " + String(row.mistake || "-") + (reasonText ? " | السبب: " + reasonText : ""),
          (local && local.branch) || row.branch || "");
        closed.push(row.id);
      }
      return closed;
    }

function settleReasonText(keepStatus) {
      const label = (STATUS_LABELS[keepStatus] || {}).text || "";
      return "أُغلق لأن حالة الكود اتغيّرت" + (label ? " إلى «" + label + "»" : "");
    }

/* بينادي دالة القاعدة اللي بتقفل سطور الحالة السابقة في معاملة واحدة.
       لو السكربت لسه ما اتشغّلش، بيكمّل من المتصفح بنفس الصلاحيات المتاحة،
       وأي رفض بيترجع في failed عشان الشاشة تقوله — مفيش إخفاء صامت. */
    async function settleCodeAfterStatusChange(code, keepStatus, reasonText) {
      const keep = String(keepStatus || "none");
      const out = { ok: true, missing: false, closed: { errors: 0, relations: 0 }, failed: [] };
      if (!code) return out;
      const reason = reasonText || settleReasonText(keep);
      const key = "settle:" + code + ":" + keep;
      try {
        const rpc = await window.AlfaAtomic.call("codeSettle", {
          p_idem: window.AlfaAtomic.keyFor(key),
          p_barcode: String(code),
          p_keep: keep,
          p_reason: reason
        });
        if (rpc.ok) {
          window.AlfaAtomic.clearKey(key);
          const d = rpc.data || {};
          out.closed.errors = Number(d.closed_errors || 0);
          out.closed.relations = Number(d.closed_relations || 0);
          return out;
        }
        out.missing = true;
      } catch (error) {
        out.ok = false;
        out.failed.push("قفل سطور الحالة السابقة");
        out.error = error;
        return out;
      }
      /* الطريقة القديمة: من المتصفح. نفس أعمدة «تم الحل» وقفل ملف العلاقات.
         ملاحظة مقصودة: في حالة الإنزال (keep = none) مابنقفلش ملف العلاقات —
         التريجر في القاعدة بيحوّل التحويل لـ«مستلم صحيح» لما الملف يتقفل،
         والكود المتنزل للفرع مش مستلم صحيح. */
      if (keep !== "pending_error" && keep !== "delivered_to_sorting") {
        try { out.closed.errors = (await closeOpenErrorRowsForCode(code, reason)).length; }
        catch (e) { out.failed.push("سجل الخطأ"); }
      }
      if (keep !== "pending_relations" && keep !== "none") {
        try { out.closed.relations = (await closeOpenRelationsForTransfer(null, String(code), reason)).length; }
        catch (e) { out.failed.push("ملف العلاقات"); }
      }
      if (out.failed.length) out.ok = false;
      return out;
    }

/* نص واحد للتحذير اللي بيظهر لما الحالة تتغيّر وسطر قديم يفضل مفتوح */
    function settleFailureText(settle) {
      if (!settle || settle.ok) return "";
      const which = (settle.failed || []).join(" و ");
      let text = "حالة الكود اتغيّرت، لكن " + (which || "سطر الحالة القديمة") + " لسه مفتوح. اقفله من شاشته.";
      if (settle.missing && settle.failed && settle.failed.length) text += " " + window.AlfaAtomic.missingText("codeSettle");
      if (settle.error) text += " " + pgErrorText(settle.error);
      return text;
    }

window.receiveRelationCase = function (id) {
      const rel = state.relationsCases.find((r) => sameId(r.id, id));
      if (!rel) { showToast("مش لاقي حالة العلاقات دي في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      /* تحديث relations_cases يحتاج screen.relations، وتحديث التحويل يحتاج transfer.resolve_pending */
      if (!isActiveAdmin() && !(hasPerm("relations.receive_to_sorting") && hasPerm("screen.relations") && hasPerm("transfer.resolve_pending"))) {
        showToast("ليست لديك صلاحية استلام معلقات العلاقات وتسليمها للفرز");
        return;
      }
      const user = getCurrentUser();
      const now = nowIso();
      if (root.relationReceiptsPending.has(rel.id) || rel.status === "received_for_sorting") return;
      root.relationReceiptsPending.add(rel.id);
      showWriteIssue("relations", "");
      enqueueWrite("استلام معلق العلاقات " + rel.barcode, async () => {
        try {
          await dbUpdate("relations_cases", rel.id, {case_status:"received_for_sorting", received_at:now,
            received_by:user.id || null, updated_by:user.id || null, updated_at:now});
          rel.status = "received_for_sorting";
          rel.receivedAtText = nowFormatted(); rel.receivedByName = user.fullName; rel.receivedBy = user.id || "";
          // The verified DB trigger handles the related transfer in the same write. Refresh its status, don't invent it.
          const linked = state.transfers.find(t => sameId(t.id,rel.transferId));
          if (linked) {
            const res=await sb.from("transfers").select("status,updated_at").eq("id",realIdOf(linked.id)).limit(1);
            if (!res.error && res.data?.[0]?.status) {
              linked.status=res.data[0].status;
              linked.updatedAt=res.data[0].updated_at || now;
            }
          }
          saveState(); renderAll(); showToast("تم حفظ استلام معلق العلاقات");
        } catch (error) { showWriteIssue("relations",writeIssueText("استلام معلق العلاقات",error)); }
        finally { root.relationReceiptsPending.delete(rel.id); }
      });
    };

  /* الأسماء اللي بره الملف بينادي عليها */
  root.closeOpenRelationsForTransfer = closeOpenRelationsForTransfer;
  root.closeOpenExceptionsForTransfer = closeOpenExceptionsForTransfer;
  root.closeOpenErrorsForTransfer = closeOpenErrorsForTransfer;
  root.latestDispatchAtForCode = latestDispatchAtForCode;
  root.linkedTransferOfCode = linkedTransferOfCode;
  root.exceptionRowIsOpen = exceptionRowIsOpen;
  root.exceptionRowIsOpenNow = exceptionRowIsOpenNow;
  root.closeOpenErrorRowsForCode = closeOpenErrorRowsForCode;
  root.settleReasonText = settleReasonText;
  root.settleCodeAfterStatusChange = settleCodeAfterStatusChange;
  root.settleFailureText = settleFailureText;
})(window);
