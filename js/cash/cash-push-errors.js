/* ===== v216 — «أضف إلى أخطاء الفروع» وشاشة المراجعة وربط أحداثها =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 11367–11950 قبل النقل)،
   من غير أي تغيير في المنطق. بتقرا cashState وstate من البرنامج الرئيسي،
   وبتصدّر الأسماء اللي 05-main-app.js بينادي عليها بنفس الاسم.
   مداخل التنفيذ (مستمعين الأزرار ودوال أزرار النتيجة) ملفوفة بالحارس
   من js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-push-errors.js', 'cashreview', function () {
    var st = (typeof cashState !== 'undefined' && cashState) ? cashState : null;
    var sel = st && st.selected ? Object.keys(st.selected).filter(function (k) { return st.selected[k] !== false; }) : [];
    return { selected: sel.length };
  });

    /* ============================================================
       v103 — «أضف إلى أخطاء الفروع»: أول كتابة حقيقية من الشاشة دي.
       بتروح على transfer_errors بنفس شكل سطر الخطأ اللي شاشة الأخطاء
       بتكتبه بنفسها (نفس الأعمدة ونفس القيم)، من غير أي جدول جديد
       ومن غير ما تلمس سجل الاستلام.
       ============================================================ */
    function cashIsSelected(digits) {
      return cashState.selected[digits] !== false;
    }

    /* حماية من التكرار بعد إعادة تحميل الصفحة: لو فيه سطر مفتوح في شيت
       الأخطاء بنفس الكود ونفس نوع الخطأ، يبقى الكود ده اتضاف خلاص. */
    function cashAlreadyInSheet(digits, mistake, isMissing) {
      const list = state.errors || [];
      const wantMistake = String(mistake || "").trim();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e || e.archived) continue;
        if (String(e.accN || "") !== String(digits || "")) continue;
        /* v158 — سطر النقص كان بيتكتب بنوع فاضي (النسخ القديمة) وبقى «نقدي بدون مستند»
           من v156. الاتنين نفس السطر، وإلا الكود يتضاف مرتين بعد أول إعادة تحميل. */
        const eMistake = String(e.mistake || "").trim();
        const accept = isMissing
          ? ["", CASH_MISSING_MISTAKE]
          : [wantMistake];
        if (!isMissing && wantMistake === CASH_REJECTED_FALLBACK_MISTAKE) accept.push("");
        if (accept.indexOf(eMistake) === -1) continue;
        return e;
      }
      return null;
    }

    function cashRowPushed(row) {
      const wantMistake = row.ajel === true ? CASH_AJEL_MISTAKE : row.note;
      return cashState.pushed[row.digits] || cashAlreadyInSheet(row.digits, wantMistake, row.missing === true);
    }

    function cashPushableRows() {
      return cashIssueRows().filter(function (row) {
        if (cashIsExcluded(row.digits)) return false;
        return cashIsSelected(row.digits) && !cashRowPushed(row);
      });
    }

    /* بيعكس حالة زرار الإضافة وعلامة «تحديد الكل» على اللي ظاهر */
    function cashSyncPushControls() {
      const btn = document.getElementById("cashPushBtn");
      const all = document.getElementById("cashSelectAll");
      const rows = cashIssueRows();
      const open = rows.filter(function (r) { return !cashRowPushed(r); });
      const picked = open.filter(function (r) { return cashIsSelected(r.digits); });
      if (btn) {
        btn.textContent = "أضف إلى أخطاء الفروع" + (picked.length ? " (" + picked.length + ")" : "");
        btn.disabled = cashState.pushBusy || picked.length === 0;
      }
      if (all) {
        all.checked = open.length > 0 && picked.length === open.length;
        all.indeterminate = picked.length > 0 && picked.length < open.length;
        all.disabled = open.length === 0;
      }
      /* v136 — «مستثنى ومش داخل الشيت: N» جنب زرار الإضافة */
      const exclNote = document.getElementById("cashSheetExcludedNote");
      if (exclNote) {
        const nEx = cashCodesAll().filter(function (c) { return cashIsExcluded(c); }).length;
        exclNote.textContent = nEx ? ("مستثنى ومش داخل الشيت: " + nEx + " كود") : "";
      }
      const note = document.getElementById("cashPushNote");
      if (note) {
        const res = cashState.pushResult;
        let html = cashState.pushNote ? escapeHtml(cashState.pushNote) : "";
        if (res) {
          const bits = [];
          if (res.ok) bits.push("اتضاف " + res.ok + " سطر لشيت أخطاء الفروع.");
          if (res.failed && res.failed.length) {
            bits.push("متحفظش " + res.failed.length + " سطر: " +
              res.failed.map(function (f) { return f.code + " — " + f.message; }).join(" · "));
          }
          if (bits.length) html += (html ? "<br>" : "") + escapeHtml(bits.join(" "));
          if (res.failed && res.failed.length) {
            html = '<div class="cash-push-bad">' + html + "</div>";
          }
        }
        note.innerHTML = html;
      }
    }

    /* v158 — لوحة نتيجة الإضافة: بتفضل على الشاشة لحد ما تتقفل */
    const PUSH_RESULT_CLASS = { "اتضاف": "b-green", "متحفظش": "b-red", "موجود في الشيت قبل كده": "b-amber", "مش متحدد": "b-gray", "قيد الحفظ": "b-gray" };
    function renderPushResults() {
      const card = document.getElementById("cashPushResultCard");
      const body = document.getElementById("cashPushResultBody");
      const note = document.getElementById("cashPushResultNote");
      if (!card || !body) return;
      const r = cashState.pushResult;
      if (!r || !r.rows || !r.rows.length) { card.style.display = "none"; body.innerHTML = ""; if (note) note.textContent = ""; return; }
      card.style.display = "";
      const counts = {};
      r.rows.forEach(function (x) { counts[x.status] = (counts[x.status] || 0) + 1; });
      if (note) {
        note.textContent = "اتضاف فعليًا: " + (counts["اتضاف"] || 0) +
          " · متحفظش: " + (counts["متحفظش"] || 0) +
          " · موجود في الشيت قبل كده: " + (counts["موجود في الشيت قبل كده"] || 0) +
          " · مش متحدد: " + (counts["مش متحدد"] || 0) +
          " — من " + r.rows.length + " سطر · " + formatTimestamp(r.at) +
          (r.verified === false ? " · مش قادرين نتأكد من القراءة" : "");
      }
      body.innerHTML = r.rows.map(function (x) {
        const cls = PUSH_RESULT_CLASS[x.status] || "b-gray";
        return '<tr><td dir="ltr">' + escapeHtml(x.code || "-") + "</td>" +
          "<td>" + escapeHtml(x.name || "-") + "</td>" +
          "<td>" + escapeHtml(x.branch || "-") + "</td>" +
          "<td>" + escapeHtml(x.mistake || "-") + "</td>" +
          '<td><span class="badge ' + cls + '">' + escapeHtml(x.status) + "</span>" +
          (x.message ? " " + escapeHtml(x.message) : "") + "</td></tr>";
      }).join("");
    }
    window.closePushResults = guard(function () {
      cashState.pushResult = null;
      renderPushResults();
    });
    window.copyPushResults = guard(function () {
      const r = cashState.pushResult;
      if (!r || !r.rows || !r.rows.length) { showToast("مفيش نتيجة إضافة على الشاشة"); return; }
      const lines = ["Acc.N	الاسم	الفرع	نوع الخطأ	النتيجة"];
      r.rows.forEach(function (x) {
        lines.push([x.code || "-", x.name || "-", x.branch || "-", x.mistake || "-", x.status + (x.message ? " — " + x.message : "")].join("	"));
      });
      const text = "نتيجة الإضافة لشيت أخطاء الفروع\n" + lines.join("\n");
      const done = function () { showToast("اتنسخت نتيجة الإضافة"); };
      const fallback = function () {
        try {
          const ta = document.createElement("textarea");
          ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          document.execCommand("copy"); document.body.removeChild(ta); done();
        } catch (e) { showToast("النسخ مش متاح في المتصفح ده"); }
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(fallback);
          return;
        }
      } catch (e) {}
      fallback();
    });

    window.cashToggleAllRows = function (on) {
      cashIssueRows().forEach(function (row) {
        if (!cashRowPushed(row)) cashState.selected[row.digits] = Boolean(on);
      });
      cashRenderResults();
    };

    window.cashPickRow = function (digits, on) {
      cashState.selected[cashDigits(digits)] = Boolean(on);
      cashSyncPushControls();
    };

    /* شكل السطر اللي بيتبعت — نفس أعمدة transfer_errors زي شاشة الأخطاء */
    function cashErrorPayload(row, existing, me, now) {
      const parts = cashPartsOf(row.digits);
      const info = cashByCode(row.digits) || {};
      const isMissing = row.missing === true;
      const isAjel = row.ajel === true;
      const branchObj = (BRANCHES || []).find(function (b) { return String(b.code) === String(parts.branch); });
      const contractText = info.payer || info.contract || "";
      /* v156 — مفيش صف بيتكتب بنوع خطأ فاضي:
         ناقص → «نقدي بدون مستند»، ومرفوض → سبب الرفض زي ما هو. */
      const mistakeText = isAjel
        ? CASH_AJEL_MISTAKE
        : (isMissing
          ? CASH_MISSING_MISTAKE
          : (String(row.note || "").trim() || CASH_REJECTED_FALLBACK_MISTAKE));
      /* v161 — أحمد مش عايز أي كلام في خانة الملاحظات: نوع الخطأ بس.
         سبب الرفض بيتحفظ في نوع الخطأ نفسه، والناقص نوعه «نقدي بدون مستند». */
      const notesText = null;
      return {
        transfer_id: existing ? existing.id : null,
        is_manual_entry: !existing,
        branch_code: parts.branch || null,
        branch: branchObj ? (branchObj.name + " (" + formatBranch3(branchObj.code) + ")") : (parts.branch || "-"),
        acc_n: row.digits,
        patient_name: info.name || null,
        contract: contractText || null,
        contract_id: (lookupIds.contracts && lookupIds.contracts[contractText]) || null,
        mistake: mistakeText,
        error_catalog_id: (lookupIds.mistakes && lookupIds.mistakes[mistakeText]) || null,
        notes: notesText,
        code_year: parts.year || null,
        code_month: parts.month || null,
        /* v239 — النوع معروف وقت الرفع: آجل بدون تحويل = آجل، والنواقص/المرفوض = نقدي.
           (دالة الدفعة 10 مش بتقرا العمود، فبنسجّله بعد الإضافة بـupdate بالمعرّفات.) */
        work_type: isAjel ? "ajel" : "cash",
        is_resolved: false,
        created_by: me.id || null,
        created_at: now,
        updated_by: me.id || null,
        updated_at: now,
        is_archived: false
      };
    }

    function cashScrollDoneBanner() {
      const el = document.getElementById("cashDoneBanner");
      if (el && !el.hidden) { try { el.scrollIntoView({ block: "center" }); } catch (e) { /* مش مشكلة */ } }
    }

    /* v156 — نوع الخطأ لازم يكون في قائمة الأنواع، وإلا يترفع بمعرّف فاضي.
       بنضيفه مرة واحدة لو مش موجود (وبنرجّعه لو كان معطّل). */
    async function ensureMistakeType(name) {
      const clean = String(name || "").trim();
      if (!clean) return null;
      const known = lookupAdminList("mistake").find(function (x) { return x.value === clean; });
      if (known) {
        if (!known.active) {
          try {
            await dbUpdate("error_catalog", known.id, { is_active: true, updated_at: nowIso() });
            known.active = true;
            applyLookupActiveLocally("mistake", known);
          } catch (e) { console.warn("ensureMistakeType reactivate failed", e); }
        }
        lookupIds.mistakes[clean] = known.id;
        if (!(state.lookups.mistakes || []).includes(clean)) (state.lookups.mistakes || []).push(clean);
        return known.id;
      }
      try {
        const saved = await dbInsert("error_catalog", { id: uuid(), mistake_title: clean, is_active: true });
        const id = (saved && saved.id) || null;
        lookupIds.mistakes[clean] = id;
        if (!(state.lookups.mistakes || []).includes(clean)) (state.lookups.mistakes || []).push(clean);
        lookupAdminList("mistake").push({ id: id, value: clean, code: "", active: true });
        addAuditLog("الإدارة", "إضافة نوع خطأ تلقائيًا للقائمة", "-", clean);
        saveState();
        return id;
      } catch (e) { console.warn("ensureMistakeType insert failed", e); return null; }
    }

    /* v239 — بعد إضافة ناجحة: قرارات المراجعة والجداول ولوحة النتيجة بتتفضى،
       والتقرير المرفوع والفولدر المختار والفرع والشركات المستثناة بيفضلوا زي
       ما هما. علامات «اتضاف» بتفضل كمان عشان نفس الكود مايتضافش مرتين. */
    function cashResetAfterPush() {
      cashState.pushResult = null;
      cashState.pushBanner = null;
      cashState.pushNote = "";
      /* المطابقة بتتفضى: من غيرها الجداول والعدّادات والمراجعة بتبقى فاضية */
      cashState.match = null;
      cashState.matchNote = "";
      cashState.decisions = {};
      cashState.reviewIdx = -1;
      cashState.presentIdx = null;
      cashState.selected = {};
      cashState.pushFailed = {};
      cashState.plan = null;
      cashState.status = null;
      cashState.doneScrollKey = "";
      cashState.reportDetail = "";
      renderCashScreen();
    }

    /* v239 — تسجيل نوع العمل بعد إضافة الدفعة (الدالة 10 مش بتقرا العمود).
       لو العمود لسه مش موجود (سكربت 20 ما اتشغّلش) بنسكت — الخطأ اتسجل خلاص. */
    async function cashStampWorkType(ids, type) {
      const list = (ids || []).filter(function (x) { return x != null; });
      if (!list.length) return;
      try {
        if (typeof sb === "undefined" || !sb) return;
        const res = await sb.from("transfer_errors").update({ work_type: type }).in("id", list);
        if (res && res.error) throw res.error;
      } catch (e) { /* العمود أو الصلاحية — مش مشكلة، الخطأ اتسجل من غير نوع */ }
    }

    /* v264 — بقى يقبل أكواد محددة (onlyCodes) ووضع keepScreen:
       عشان «أضفها في الأخطاء» في شاشة الاستلام تضيف السطر فعلًا من غير ما
       تفضّي شاشة مراجعة النقدي ولا تقفل التقرير المفتوح. */
    async function cashPushToErrors(onlyCodes, opts) {
      opts = opts || {};
      const keepScreen = opts.keepScreen === true;
      if (cashState.pushBusy) return;
      if (!requirePerm("errors.add", "ليس لديك صلاحية تسجيل الأخطاء")) return;
      const only = (Array.isArray(onlyCodes) && onlyCodes.length)
        ? onlyCodes.map(function (c) { return String(cashDigits(c) || c); }).filter(Boolean)
        : null;
      const rows = only
        ? only.map(function (d) {
            let row = null;
            try { row = cashIssueRows().find(function (r) { return String(r.digits) === d; }) || null; } catch (e) {}
            if (!row && typeof window.cashAjelIssueRow === "function" && cashAjelDecision(d) === "error") {
              row = window.cashAjelIssueRow(d);
            }
            return row;
          }).filter(Boolean).filter(function (r) { return !cashIsExcluded(r.digits) && !cashRowPushed(r); })
        : cashPushableRows();
      /* v156/v157 — نوع الخطأ لازم يكون في القائمة قبل أي رفع */
      try { if (rows.some(function (r) { return r.missing === true; })) await ensureMistakeType(CASH_MISSING_MISTAKE); } catch (e) {}
      try { if (rows.some(function (r) { return r.ajel === true; })) await ensureMistakeType(CASH_AJEL_MISTAKE); } catch (e) {}
      if (!rows.length) {
        if (keepScreen) {
          showToast("مفيش حاجة اتضافت — الكود موجود في الشيت قبل كده");
          return;
        }
        const allRows = cashIssueRows().filter(function (row) { return !cashRowPushed(row); });
        cashState.pushBanner = {
          kind: "info",
          text: allRows.length
            ? "مفيش سطور متحددة — علّم على السطور اللي عايز تضيفها الأول (" + allRows.length + " سطر متاح)"
            : "مفيش حاجة تتحط في شيت أخطاء الفروع: كل السطور اتضافت خلاص."
        };
        showToast("مفيش سطور متحددة للإضافة — علّم على اللي عايزه الأول");
        renderAll();
        cashScrollDoneBanner();
        return;
      }
      cashState.pushBusy = true;
      cashState.pushResult = null;
      cashState.pushBanner = null;
      cashState.pushNote = "بيتضاف… 0 من " + rows.length;
      cashRenderResults();

      const existing = cashReceiptIndex();
      const me = getCurrentUser() || {};
      const now = nowIso();
      let ok = 0;
      const failed = [];
      /* v158 — كل سطر في الجدول له سطر في لوحة النتيجة: اتضاف / متحفظش (بسببه) /
         موجود في الشيت قبل كده / مش متحدد. مفيش سطر يختفي بسكوت. */
      const resultRows = cashIssueRows().map(function (row) {
        const already = cashRowPushed(row);
        const picked = !already && cashIsSelected(row.digits);
        return {
          digits: row.digits,
          code: row.code,
          name: row.name,
          branch: row.branch,
          mistake: row.ajel === true
            ? CASH_AJEL_MISTAKE
            : (row.missing === true
              ? CASH_MISSING_MISTAKE
              : (String(row.note || "").trim() || CASH_REJECTED_FALLBACK_MISTAKE)),
          status: already ? "موجود في الشيت قبل كده" : (picked ? "قيد الحفظ" : "مش متحدد"),
          message: ""
        };
      });
      /* v264 — الكود المطلوب صراحةً ومش في خطة الفرع المفتوح (فرع تاني):
         لازم يبقى له سطر نتيجة، وإلا الحفظ ينجح والعدّاد يقول «مفيش سطور اتضافت». */
      rows.forEach(function (row) {
        const has = resultRows.some(function (r) { return String(r.digits) === String(row.digits); });
        if (has) return;
        resultRows.push({
          digits: row.digits,
          code: row.code,
          name: row.name,
          branch: row.branch,
          mistake: row.ajel === true
            ? CASH_AJEL_MISTAKE
            : (row.missing === true
              ? CASH_MISSING_MISTAKE
              : (String(row.note || "").trim() || CASH_REJECTED_FALLBACK_MISTAKE)),
          status: "قيد الحفظ",
          message: ""
        });
      });
      const resultFor = function (digits) {
        for (let k = 0; k < resultRows.length; k++) if (String(resultRows[k].digits) === String(digits)) return resultRows[k];
        return null;
      };

      /* v260 — قبل أي إضافة: الكود اللي عليه خطأ مفتوح في القاعدة مايتضافش
         تاني. قبل كده الدفع كان بيعمل سطر جديد كل مرة، فالكود الواحد ياخد
         سطرين — واحد من مراجعة النقدي وواحد من شاشة الأخطاء. */
      if (rows.length) {
        try {
          const dupRes = await sb.from("transfer_errors").select("acc_n")
            .in("acc_n", rows.map(function (r) { return r.digits; }))
            .eq("is_resolved", false).eq("is_archived", false);
          if (!dupRes.error && dupRes.data && dupRes.data.length) {
            const openSet = {};
            dupRes.data.forEach(function (x) { openSet[String(x.acc_n)] = 1; });
            const kept = rows.filter(function (r) {
              if (!openSet[String(r.digits)]) return true;
              const rr = resultFor(r.digits);
              if (rr) { rr.status = "موجود في الشيت قبل كده"; rr.message = "عليه خطأ مفتوح بالفعل"; }
              return false;
            });
            rows.splice(0, rows.length);
            kept.forEach(function (r) { rows.push(r); });
            if (!rows.length) {
              cashState.pushBusy = false;
              cashRenderResults();
              showToast("كل الأكواد المختارة عليها خطأ مفتوح بالفعل — عدّل السطر الموجود");
              return;
            }
          }
        } catch (e) {}
      }

      /* v225 — «أضف إلى أخطاء الفروع» في نداء واحد: كل الكودات في معاملة واحدة.
         لو أي سطر فشل مفيش أي سطر بيتحفظ، والرسالة بتقول كده بصراحة. */
      let bulkDone = false;
      const bulkKey = "errors:" + String(now).slice(0, 10) + ":" + rows.length + ":" + rows.map(function (r) { return r.digits; }).join(",").slice(0, 120);
      try {
        const bulkRows = rows.map(function (row) { return cashErrorPayload(row, existing.get(row.digits) || null, me, now); });
        const bulkRes = await window.AlfaAtomic.call("errorsBulkAdd", {
          p_idem: window.AlfaAtomic.keyFor(bulkKey),
          p_rows: bulkRows
        });
        if (bulkRes.ok && bulkRes.data) {
          const ids = Array.isArray(bulkRes.data.ids) ? bulkRes.data.ids : [];
          rows.forEach(function (row, idx) {
            const payload = bulkRows[idx] || {};
            const savedId = ids[idx] != null ? ids[idx] : null;
            cashState.pushed[row.digits] = { id: savedId, at: now };
            delete cashState.pushFailed[row.digits];
            try { reviewerActivityLog("error", row.digits, { reason: String(payload.mistake || ""), branch: String(payload.branch || row.branchCode || ""), paymentType: row.ajel === true ? "ajel" : "cash" }); } catch (e) {}
            state.errors.unshift({
              id: savedId || uuid(),
              transferId: payload.transfer_id,
              branchCode: payload.branch_code,
              branch: payload.branch,
              accN: payload.acc_n,
              codeYear: payload.code_year,
              codeMonth: payload.code_month,
              patientName: payload.patient_name || "",
              contract: payload.contract || "",
              mistake: payload.mistake,
              notes: payload.notes || "",
              resolved: false,
              deliveredStatus: "معلق",
              createdBy: me.id || "",
              createdByName: me.fullName || "",
              createdAt: now,
              createdAtText: formatTimestamp(now),
              archived: false,
              isManualEntry: payload.is_manual_entry,
              workType: payload.work_type || ""
            });
            ok++;
            const rr = resultFor(row.digits);
            if (rr) { rr.status = "اتضاف"; rr.message = ""; }
          });
          window.AlfaAtomic.clearKey(bulkKey);
          bulkDone = true;
          /* v239 — نوع العمل لكل سطر حسب نوعه */
          const cashIds = [], ajelIds = [];
          rows.forEach(function (row, idx) {
            const id = ids[idx] != null ? ids[idx] : null;
            if (id == null) return;
            if (row.ajel === true) ajelIds.push(id); else cashIds.push(id);
          });
          await cashStampWorkType(cashIds, "cash");
          await cashStampWorkType(ajelIds, "ajel");
        } else if (bulkRes.missing) {
          showToast(window.AlfaAtomic.missingText("errorsBulkAdd"));
        }
      } catch (bulkError) {
        const failText = "مفيش أي سطر اتحفظ — " + pgErrorText(bulkError);
        cashState.pushNote = failText;
        cashState.pushBanner = failText;
        showToast(failText);
        /* v239 (تكملة ٤) — الفشل مايسيبش الزرار مقفول: قبل كده كان بيرجع قبل
           cashState.pushBusy = false اللي في آخر الدالة، فالزرار يفضل معطّل
           لحد إعادة تحميل الصفحة. */
        cashState.pushBusy = false;
        cashRenderResults();
        return;
      }

      const loopRows = bulkDone ? [] : rows;
      for (let i = 0; i < loopRows.length; i++) {
        const row = loopRows[i];
        const payload = cashErrorPayload(row, existing.get(row.digits) || null, me, now);
        try {
          let saved;
          try {
            saved = await dbInsert("transfer_errors", payload);
          } catch (rowErr) {
            const why = String((rowErr && (rowErr.message || rowErr.details || rowErr.hint)) || rowErr || "");
            if (!/work_type/i.test(why)) throw rowErr;
            const retryPayload = Object.assign({}, payload);
            delete retryPayload.work_type;
            saved = await dbInsert("transfer_errors", retryPayload);
          }
          const savedId = (saved && saved.id != null) ? saved.id : null;
          cashState.pushed[row.digits] = { id: savedId, at: now };
          delete cashState.pushFailed[row.digits];
          /* v176 — سطر حركة: خطأ اتضاف لشيت الأخطاء */
          try {
            reviewerActivityLog("error", row.digits, { reason: String(row.mistake || ""), branch: String(row.branch || row.branchCode || ""), paymentType: row.ajel === true ? "ajel" : "cash" });
          } catch (e) {}
          state.errors.unshift({
            id: savedId || uuid(),
            transferId: payload.transfer_id,
            branchCode: payload.branch_code,
            branch: payload.branch,
            accN: payload.acc_n,
            codeYear: payload.code_year,
            codeMonth: payload.code_month,
            patientName: payload.patient_name || "",
            contract: payload.contract || "",
            mistake: payload.mistake,
            notes: payload.notes || "",
            resolved: false,
            deliveredStatus: "معلق",
            createdBy: me.id || "",
            createdByName: me.fullName || "",
            createdAt: now,
            createdAtText: formatTimestamp(now),
            archived: false,
            isManualEntry: payload.is_manual_entry,
            workType: payload.work_type || ""
          });
          ok++;
          const rrOk = resultFor(row.digits);
          if (rrOk) { rrOk.status = "اتضاف"; rrOk.message = ""; }
          /* v151 — سطر الخطأ اللي اتضاف من الحصر النقدي بيتسجل حركة وسطر سجل */
          addLifecycleEvent(row.digits, "ERROR_LOGGED", "تسجيل خطأ من الحصر النقدي",
            (payload.mistake || "") + (payload.notes ? " | " + payload.notes : ""), payload.branch || "");
          /* v171 — سبب الخطأ اللي اتكتب بيتسجل في سطر الحركة */
          /* v171 — السبب اللي اتكتب بيتسجل في سطر الحركة (الناقص مالوش سبب) */
          const auditReason = row.missing ? "" : String(row.note || "").trim();
          addAuditLog("الحصر النقدي",
            "إضافة سطر خطأ من الحصر النقدي" + (auditReason ? " — السبب: " + auditReason : ""),
            row.digits, payload.branch || "");
        } catch (e) {
          const msg = pgErrorText(e);
          cashState.pushFailed[row.digits] = msg;
          failed.push({ code: row.code, message: msg });
          const rrBad = resultFor(row.digits);
          if (rrBad) { rrBad.status = "متحفظش"; rrBad.message = msg; }
        }
        cashState.pushNote = "بيتضاف… " + (i + 1) + " من " + rows.length;
        cashRenderResults();
      }

      /* v261 — أي كود خطأ مالوش تحويل في القاعدة: بنعمل له صف تحويل بحالة
         «معلق خطأ» واستلام يدوي ونربطه بسطر الخطأ. الأرشفة بقت للكود كله،
         فمن غير صف تحويل الأرشفة كانت بترفضهم. */
      try {
        const addedCodes = rows
          .map(function (r) { return String(r.digits || ""); })
          .filter(function (d) { return d && cashState.pushed[d] && cashState.pushed[d].id; });
        if (addedCodes.length) {
          const haveRes = await sb.from("transfers").select("barcode_full").in("barcode_full", addedCodes);
          const have = {};
          ((haveRes && !haveRes.error && haveRes.data) || []).forEach(function (t) { have[String(t.barcode_full)] = 1; });
          for (let k = 0; k < addedCodes.length; k++) {
            const digits = addedCodes[k];
            if (have[digits]) continue;
            const parts = (typeof cashPartsOf === "function") ? cashPartsOf(digits) : null;
            if (!parts || !parts.year || !parts.month) continue;
            const info = (typeof cashByCode === "function" ? cashByCode(digits) : null) || {};
            const newTransfer = {
              barcode_full: digits,
              entry_method: "manual",
              branch_code: parts.branch ? Number(parts.branch) : null,
              branch_name: parts.branchName || null,
              code_year: Number(parts.year),
              code_month: Number(parts.month),
              sequence_no: parts.seq == null ? null : String(parts.seq),
              status: "pending_error",
              patient_name: info.name || null,
              contract: info.payer || info.contract || null,
              received_by: me.id || null,
              received_at: now,
              updated_by: me.id || null,
              updated_at: now,
              is_archived: false
            };
            try {
              const savedT = await dbInsert("transfers", newTransfer);
              const tid = (savedT && savedT.id != null) ? savedT.id : null;
              if (tid) {
                await dbUpdate("transfer_errors", cashState.pushed[digits].id, { transfer_id: tid });
                const localErr = (state.errors || []).find(function (e) { return String(e.accN) === digits && !e.archived; });
                if (localErr) localErr.transferId = tid;
              }
            } catch (e) { /* الخطأ نفسه اتحفظ — سطر التحويل مش شرط لنجاحه */ }
          }
        }
      } catch (e) {}

      /* v159 — العدّاد من قراءة فعلية للشيت بعد الحفظ، مش من عدّاد الحلقة:
         السطر اللي اتحفظ في الذاكرة وضاع من المخزن بيتقال عليه «متحفظش». */
      /* v237 — إعادة القراءة بقت على الأكواد اللي اتحفظت بس، مش الجدول كله.
         كان بيقرا transfer_errors كامل بعد كل عملية دفع. */
      let storedRows = null;
      try {
        const need = Array.from(new Set(resultRows
          .filter(function (r) { return r.status === "اتضاف"; })
          .map(function (r) { return String(r.digits || ""); })
          .filter(Boolean)));
        if (!need.length) {
          storedRows = [];
        } else {
          const collected = [];
          for (let i = 0; i < need.length; i += 100) {
            const chunk = need.slice(i, i + 100);
            const readBack = await sb.from("transfer_errors").select("id,acc_n,is_archived,mistake").in("acc_n", chunk);
            if (readBack && readBack.error) throw readBack.error;
            (readBack && readBack.data || []).forEach(function (r) { collected.push(r); });
          }
          storedRows = collected;
        }
      } catch (e) {
        storedRows = null;
        console.warn("push read-back failed", e);
      }
      if (storedRows) {
        resultRows.forEach(function (r) {
          if (r.status !== "اتضاف") return;
          const hit = storedRows.some(function (e) {
            return !e.is_archived && String(e.acc_n || "").replace(/\D/g, "") === String(r.digits);
          });
          if (hit) return;
          r.status = "متحفظش";
          r.message = "السطر مش موجود في الشيت بعد إعادة القراءة";
          /* اللي مش متحفظ مايفضلش في القايمة اللي على الشاشة */
          state.errors = (state.errors || []).filter(function (e) {
            return !(String(e.accN || "") === String(r.digits) && String(e.mistake || "") === String(r.mistake || ""));
          });
          delete cashState.pushed[r.digits];
        });
      }
      const okActual = resultRows.filter(function (r) { return r.status === "اتضاف"; }).length;
      const failedActual = resultRows.filter(function (r) { return r.status === "متحفظش"; });
      const notVerified = !storedRows;

      cashState.pushBusy = false;
      cashState.pushNote = "";

      /* v239 — لو كله اتضاف فعلًا: مفيش لوحة نتيجة ومفيش جدول سطر سطر —
         رسالة الإضافة بس، والصفحة تفضى (التقرير والمطابقة والقرارات والجداول).
         ولو فيه أي سطر متحفظش أو مش قادرين نتأكد، بنسيب التفاصيل زي ما هي
         عشان مفيش سطر يختفي من غير ما يتقال سببه. */
      if (okActual > 0 && !failedActual.length && !notVerified) {
        if (!keepScreen) cashResetAfterPush();
        showToast("اتضاف فعليًا " + okActual + " سطر لشيت أخطاء الفروع");
        if (keepScreen) { try { renderAll(); } catch (e) {} }
        return;
      }

      cashState.pushResult = { ok: okActual, attempted: ok, failed: failed, rows: resultRows, at: now, verified: !notVerified };

      if (okActual && !failedActual.length) showToast("اتضاف فعليًا " + okActual + " سطر لشيت أخطاء الفروع");
      if (failedActual.length) showToast("اتضاف فعليًا " + okActual + " · متحفظش " + failedActual.length + " — التفاصيل في لوحة النتيجة");
      /* v133 — نتيجة الإضافة بتفضل مكتوبة في بانر فوق النتيجة، مش توست بيطير */
      cashState.pushBanner = failedActual.length
        ? {
          kind: "bad",
          text: "اتضاف فعليًا " + okActual + " سطر · متحفظش " + failedActual.length + " — أول سبب: " + failedActual[0].code + " — " + failedActual[0].message
        }
        : {
          kind: "ok",
          text: (okActual ? "اتضاف فعليًا " + okActual + " سطر لشيت أخطاء الفروع" : "مفيش سطور اتضافت") +
            (notVerified ? " · مش قادرين نتأكد من القراءة" : "") +
            " · " + cashExcludedWhen(now)
        };
      renderAll();
      if (!keepScreen) cashScrollDoneBanner();
    }

    function cashCopyPlan() {
      const plan = cashState.plan || cashWritePlan();
      const r = cashState.report;
      const lines = [];
      lines.push("معاينة مراجعة النقدي" + (r ? " — " + (r.branch || "") : ""));
      if (cashState.fileName) lines.push("التقرير: " + cashState.fileName);
      if (r && r.dateFrom && r.dateTo) lines.push("الفترة: " + r.dateFrom.text + " → " + r.dateTo.text);
      lines.push("");
      lines.push("استلام جديد (transfers): " + plan.transfers.length);
      plan.transfers.forEach(function (x) { lines.push("  " + x.code + " | " + x.branch + " | " + x.name); });
      lines.push("أخطاء (transfer_errors): " + plan.errors.length);
      plan.errors.forEach(function (x) { lines.push("  " + x.code + " | " + x.branch + " | " + x.name + " | " + x.mistake); });
      lines.push("سجل المراجعة (cash_doc_reviews): " + plan.reviews.length);
      plan.reviews.forEach(function (x) {
        lines.push("  " + x.code + " | " + x.outcome + " | " + (x.reason || ""));
      });
      if (plan.flags.length) {
        lines.push("");
        lines.push("محتاج قرارك: " + plan.flags.length);
        plan.flags.forEach(function (f) { lines.push("  " + f.code + " — " + f.why); });
      }
      cashCopyRich("<pre dir=\"rtl\">" + escapeHtml(lines.join("\n")) + "</pre>", lines.join("\n"),
        document.getElementById("cashCopyPlanBtn"), "✅ اتنسخت");
    }

    /* ---------------- الرسم الكامل والربط ---------------- */

    function renderCashScreen() {
      const screen = document.getElementById("screen-cashreview");
      if (!screen) return;
      /* v136 — رقم النسخة اللي هو شغال عليها، من غير ما ندوّر عليه */
      const buildPill = document.getElementById("cashBuildPill");
      if (buildPill && !buildPill.textContent) {
        const meta = document.querySelector('meta[name="alfa-ui-build"]');
        const tag = meta ? String(meta.getAttribute("content") || "") : "";
        buildPill.textContent = tag ? tag.split("-")[0] : "";
      }
      cashRenderReport();
      cashRenderFolder();
      cashRenderResults();
      /* v239 — شريط «مراجعة يوم» بيتحدث مع أي تغيير (تقرير / فرع / قرار) */
      try { cashRenderDayBar(); } catch (e) { /* الشريط ما يمنعش الرسم */ }
      cashRenderReview();
      cashRenderReceipt();
      cashRenderPlan();
      renderPushResults();
      renderAjelPanel();
    }

    function bindCashReviewEvents() {
      const fileInput = document.getElementById("cashReportFile");
      const pickBtn = document.getElementById("cashPickReportBtn");
      if (pickBtn && fileInput) {
        /* v175 — بنختار بمقبض ملف (showOpenFilePicker) عشان الملف يفضل
           محفوظ؛ ولو المتصفح مش بيدعمه بنرجع للخانة القديمة */
        pickBtn.addEventListener("click", guard(function () { cashPickReport(); }));
        fileInput.addEventListener("change", guard(function () {
          /* v113 — كل الملفات المختارة مرة واحدة */
          const files = fileInput.files ? Array.prototype.slice.call(fileInput.files) : [];
          fileInput.value = "";
          cashOnReportFiles(files);
        }));
      }
      const folderBtn = document.getElementById("cashPickFolderBtn");
      if (folderBtn) folderBtn.addEventListener("click", guard(cashPickFolder));
      /* v168 — الفولدر المحفوظ: فتح بإذن المتصفح، أو مسحه */
      const remOpenBtn = document.getElementById("cashRememberedOpen");
      if (remOpenBtn) remOpenBtn.addEventListener("click", guard(function () { window.cashOpenRemembered(); }));
      const remForgetBtn = document.getElementById("cashRememberedForget");
      if (remForgetBtn) remForgetBtn.addEventListener("click", guard(function () { window.cashForgetRemembered(); }));
      /* v175 — آخر تقرير محفوظ: فتح بإذن المتصفح، أو مسحه */
      const repRemOpen = document.getElementById("cashReportRememberedOpen");
      if (repRemOpen) repRemOpen.addEventListener("click", guard(function () { window.cashOpenRememberedReport(); }));
      const repRemClear = document.getElementById("cashReportRememberedClear");
      if (repRemClear) repRemClear.addEventListener("click", guard(function () { window.cashForgetRememberedReport(); }));
      const branchSel = document.getElementById("cashBranchFolderSel");
      if (branchSel) {
        branchSel.addEventListener("change", guard(function () {
          /* v168 — فولدر الفرع اتغيّر: النطاق والعدد يتقالوا قبل المطابقة */
          Promise.resolve(cashSelectBranchFolder(branchSel.value)).then(function () { return cashRefreshScope(); }).catch(function () {});
        }));
      }
      const daySel = document.getElementById("cashDayFolderSel");
      if (daySel) {
        daySel.addEventListener("change", guard(function () {
          cashState.dayDirName = daySel.value || "";
          cashState.match = null;
          cashState.reviewIdx = -1;
          renderCashScreen();
          /* v168 — النطاق والعدد بيتحدثوا مع اليوم المختار */
          cashRefreshScope().catch(function () {});
        }));
      }
      /* v239 — اختيار اليوم من أيام التقرير */
      const dayPick = document.getElementById("cashDayPick");
      if (dayPick) dayPick.addEventListener("change", guard(function () { cashDayPickValue(dayPick.value); }));
      const dayClear = document.getElementById("cashDayClear");
      if (dayClear) dayClear.addEventListener("click", guard(function () { cashDayPickValue(""); }));
      const runBtn = document.getElementById("cashRunMatchBtn");
      if (runBtn) runBtn.addEventListener("click", guard(cashRunMatch));
      /* v169 — التفاصيل ورا «ليه؟» */
      const whyBtn = document.getElementById("cashWhyBtn");
      if (whyBtn) whyBtn.addEventListener("click", guard(function () { window.cashShowDiagnostics(""); }));
      /* v134 — تغيير الفرع بيعيد المطابقة على طول */
      const branchPickEl = document.getElementById("cashBranchPick");
      if (branchPickEl) {
        branchPickEl.addEventListener("change", guard(function () { cashBranchPickChange(branchPickEl.value); }));
      }
      const branchAutoEl = document.getElementById("cashBranchAuto");
      if (branchAutoEl) {
        branchAutoEl.addEventListener("click", guard(function () { cashBranchPickChange(""); }));
      }
      const excl = document.getElementById("cashExcluded");
      if (excl) {
        excl.addEventListener("input", guard(function () {
          cashState.excludedText = excl.value;
          cashParseExcluded();
          cashState.match = null;
          cashState.reviewIdx = -1;
          cashRenderResults();
          cashRenderPlan();
        }));
      }
      const startBtn = document.getElementById("cashStartReviewBtn");
      if (startBtn) {
        startBtn.addEventListener("click", guard(function () {
          const list = (typeof cashReviewListForDay === "function") ? cashReviewListForDay() : cashReviewList();
          if (!list.length) { showToast("مفيش أكواد ليها مستند بعد المطابقة"); return; }
          const firstUndecided = list.findIndex(function (it) { return !cashDecision(it.code); });
          cashState.reviewIdx = firstUndecided < 0 ? 0 : firstUndecided;
          renderCashScreen();
          const card = document.getElementById("cashReviewCard");
          if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "start" });
        }));
      }
      const pushBtn = document.getElementById("cashPushBtn");
      if (pushBtn) pushBtn.addEventListener("click", guard(cashPushToErrors));
      const selAll = document.getElementById("cashSelectAll");
      if (selAll) selAll.addEventListener("change", guard(function () { window.cashToggleAllRows(selAll.checked); }));
      const issuesBody = document.getElementById("cashIssuesBody");
      if (issuesBody) {
        issuesBody.addEventListener("change", guard(function (ev) {
          const box = ev.target;
          if (!box || !box.getAttribute) return;
          const pick = box.getAttribute("data-cash-pick");
          if (pick) window.cashPickRow(pick, box.checked);
        }));
      }
      const planBtn = document.getElementById("cashRefreshPlanBtn");
      if (planBtn) planBtn.addEventListener("click", guard(cashRenderPlan));
      const copyPlanBtn = document.getElementById("cashCopyPlanBtn");
      if (copyPlanBtn) copyPlanBtn.addEventListener("click", guard(cashCopyPlan));
      const missingToggle = document.getElementById("cashMissingAsErrors");
      if (missingToggle) missingToggle.addEventListener("change", guard(cashRenderPlan));
      const codeInput = document.getElementById("barcodeInput");
      if (codeInput) {
        codeInput.addEventListener("input", guard(renderCodeReportHint));
      }

      const ajelSel = document.getElementById("ajelBranchSel");
      if (ajelSel) ajelSel.addEventListener("change", guard(function () { cashSetAjelBranch(ajelSel.value); }));
      bindBranchCombo();
      /* v111 — التقارير المحفوظة على الجهاز بترجع أول ما الصفحة تفتح */
      bindCashSavedUi();
      /* v168 — والفولدر المحفوظ بيظهر معاها */
      cashRestorePromise = cashRestoreReports()
        .then(function () { return cashLoadRemembered(); })
        .then(function () { return cashLoadRememberedReport(); })
        .catch(function (e) { console.warn("restore failed", e); });
      /* v115 — شاشة متابعة المراجعين وتفريغ العدّادات على دفعات */
      bindReviewersScreen();
      bindReviewCountFlush();
      bindCashPreviewPanel();
      bindCashExcluded();
      const repSel = document.getElementById("cashReportSel");
      if (repSel) {
        repSel.addEventListener("change", guard(function () {
          const idx = Number(repSel.value);
          const rep = (cashState.reports || [])[idx];
          if (!rep) return;
          cashState.activeReport = idx;
          cashState.report = rep.report;
          cashState.fileName = rep.fileName;
          cashState.match = null;
          cashState.reviewIdx = -1;
          cashState.dayFilter = "";
          cashState.decisions = {};
          /* v232 — تقرير من سجل التقارير: بيتسجل كمان، والبصمة بتمنع التكرار */
          if (typeof workVolumeRecordReport === "function") {
            try { workVolumeRecordReport(rep.report, rep.fileName, { at: rep.at, quiet: true }); } catch (e) {}
          }
          const br = cashReportBranchOf(rep);
          if (br.code) cashState.ajelBranch = br.code;
          cashState.ajelWarning = null;
          renderCashScreen();
        }));
      }
    }

  /* تصدير الأسماء اللي 05-main-app.js وباقي الملفات بينادوا عليها */
  root.cashIsSelected = cashIsSelected;
  root.cashAlreadyInSheet = cashAlreadyInSheet;
  root.cashRowPushed = cashRowPushed;
  root.cashPushableRows = cashPushableRows;
  root.cashSyncPushControls = cashSyncPushControls;
  root.PUSH_RESULT_CLASS = PUSH_RESULT_CLASS;
  root.renderPushResults = renderPushResults;
  root.cashErrorPayload = cashErrorPayload;
  root.cashScrollDoneBanner = cashScrollDoneBanner;
  root.ensureMistakeType = ensureMistakeType;
  root.cashPushToErrors = cashPushToErrors;
  root.cashResetAfterPush = cashResetAfterPush;
  root.cashCopyPlan = cashCopyPlan;
  root.renderCashScreen = renderCashScreen;
  root.bindCashReviewEvents = bindCashReviewEvents;
})(window);
