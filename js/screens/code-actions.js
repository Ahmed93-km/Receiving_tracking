/* ===== v216 — قرار المراجعة وبيانات الكود مع الإجراءات =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 3394–3570 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('code-actions.js', 'receiving');

    /* ============================================================
       v109 — قرار المراجعة من جدول «الأكواد اللي ليها مستند»:
       قبول أو رفض بسبب من نفس السطر، من غير كارت المراجعة.
       نفس المسار القديم بالحرف: cashDecide هي اللي بتسجّل القرار،
       والرفض بيروح شيت أخطاء الفروع بالسبب زي ما كان.
       ============================================================ */
    function cashRowRejectRow(item) {
      if (!item) return "";
      const code = cashDigits(item.code);
      if (!cashState.rowRejectCode || String(cashState.rowRejectCode) !== String(code)) return "";
      const jsCode = escapeHtml(String(item.code).replace(/'/g, "\\'"));
      return '<tr class="cash-reject-row"><td colspan="5">' +
        '<div class="cash-reject-inline">' +
          '<span class="cash-reject-lbl">سبب رفض ' + escapeHtml(cashDisplayCode(item.code)) + ' — هيظهر في شيت أخطاء الفروع</span>' +
          '<input type="text" id="cashRowRejectReason" list="cashReasonsDatalist" autocomplete="off" placeholder="اكتب سبب الرفض..." value="' + escapeHtml(cashState.rowRejectDraft || "") + '" />' +
          '<button type="button" class="btn-danger cash-mini-btn" data-onclick="cashRowRejectConfirm(\'' + jsCode + '\')">تأكيد الرفض</button>' +
          '<button type="button" class="btn-light cash-mini-btn" data-onclick="cashRowRejectCancel()">إلغاء</button>' +
        '</div></td></tr>';
    }

    window.cashRowApprove = function (code) {
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      cashDecide(code, "ok", "");
    };

    window.cashRowRejectOpen = function (code) {
      cashState.rowRejectCode = cashDigits(code);
      cashState.rowRejectDraft = "";
      cashState.rowRejectFocus = true;
      renderCashScreen();
    };

    window.cashRowRejectCancel = function () {
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      renderCashScreen();
    };

    window.cashRowRejectConfirm = function (code) {
      const el = document.getElementById("cashRowRejectReason");
      const reason = String((el ? el.value : "") || "").trim();
      /* v171 — نفس القاعدة في جدول المراجعة: الرفض مبيتقفش على النص */
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      cashDecide(code, "rejected", reason);
    };

    function cashBindRowRejectInput() {
      const el = document.getElementById("cashRowRejectReason");
      if (!el || el.dataset.bound === "1") return;
      el.dataset.bound = "1";
      el.addEventListener("input", guard(function () { cashState.rowRejectDraft = el.value; }));
      if (cashState.rowRejectFocus) {
        cashState.rowRejectFocus = false;
        el.focus();
      }
    }

    /* ============================================================
       v110 — بيانات الكود من تقرير اليوم تتنقل مع أي إجراء:
       الاسم والشركة بس. المبلغ ممنوع يتنقل أو يتخزن.
       المصدر هو نفس lookup عمود «بيانات الكود من التقرير».
       v112 — التعبئة مرتبطة بالكود: لما الكود يتغيّر، اللي اتعبّى
       للكود القديم بيتشال قبل ما نعبّي للجديد. اللي المستخدم كتبه
       بإيده مش بنلمسه.
       ============================================================ */
    let errorProfileCode = "";
    let errorProfilePrefill = { name: "", contract: "", workType: "" };

    /* v162 — اسم المريض والشركة لسطر التحويل للعرض: من السطر نفسه، وبعده من
       تقرير الأسعار المحمّل، وبعده من سجل الخطأ بنفس الكود. */
    /* v162 — تعبئة للعرض بس، وبتتنادى مع كل رسم: سطر تحويل قديم اتكتب من غير
       اسم وشركة بياخدهم من تقرير الأسعار المحمّل، وبعده من سجل الخطأ بنفس
       الكود. السطور المحفوظة مش بتتعدّل. */
    function backfillTransferProfiles() {
      (state.transfers || []).forEach(function (t) {
        if (t.patientName && t.contract) return;
        const p = transferDisplayProfile(t);
        if (!t.patientName) t.patientName = p.patientName;
        if (!t.contract) t.contract = p.contract;
      });
      /* v162 — شاشة إرسال الفروع كانت بتعرض اسم المريض والشركة فاضيين دايمًا
         (كانت بتتقرا "" وقت التحميل). بتاخدهم من سطر التحويل المرتبط، ولو
         مفيش من تقرير الأسعار. */
      (state.dispatches || []).forEach(function (d) {
        if (d.patientName && d.contractName) return;
        const linked = (state.transfers || []).find(function (x) {
          return (d.transferId && sameId(x.id, d.transferId)) || (d.barcode && x.barcode === d.barcode);
        });
        const p = linked
          ? { patientName: String(linked.patientName || "").trim(), contract: String(linked.contract || "").trim() }
          : transferDisplayProfile({ barcode: d.barcode });
        if (!d.patientName) d.patientName = p.patientName;
        if (!d.contractName) d.contractName = p.contract;
      });
    }

    function transferDisplayProfile(t) {
      const row = t || {};
      let name = String(row.patientName || "").trim();
      let contract = String(row.contract || "").trim();
      if (name && contract) return { patientName: name, contract: contract };
      const digits = cashDigits(row.barcode || "");
      if (digits) {
        let found = null;
        try { found = (typeof cashLookupInReports === "function") ? cashLookupInReports(digits) : null; } catch (e) { found = null; }
        if (!name && found && found.name) name = String(found.name).trim();
        if (!contract && found) contract = String(found.payer || found.contract || "").trim();
        if (!name || !contract) {
          const err = (state.errors || []).find(function (e) {
            return cashDigits(e.accN || "") === digits && (String(e.patientName || "").trim() || String(e.contract || "").trim());
          });
          if (err) {
            if (!name) name = String(err.patientName || "").trim();
            if (!contract) contract = String(err.contract || "").trim();
          }
        }
      }
      return { patientName: name, contract: contract };
    }

    function reportProfileForCode(code) {
      const digits = cashDigits(code);
      if (!digits) return null;
      const found = cashLookupInReports(digits);
      if (!found) return null;
      const patientName = String(found.name || "").trim();
      /* الشركة = جهة التعاقد (payer) زي ما بتظهر في العمود؛ ولو مفيش، بناخد نص التعاقد */
      const company = String(found.payer || "").trim() || String(found.contract || "").trim();
      if (!patientName && !company) return null;
      return { patientName: patientName, company: company };
    }

    /* بنشيل اللي إحنا اللي كتبناه بس: لو المستخدم غيّر الخانة بإيده، سايبينها */
    function clearErrorProfilePrefill() {
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl && errorProfilePrefill.name && String(nameEl.value || "") === errorProfilePrefill.name) nameEl.value = "";
      if (contractEl && errorProfilePrefill.contract && String(contractEl.value || "") === errorProfilePrefill.contract) contractEl.value = "";
      const wtEl2 = document.getElementById("errWorkType");
      if (wtEl2 && errorProfilePrefill.workType && String(wtEl2.value || "") === errorProfilePrefill.workType) wtEl2.value = "";
      errorProfilePrefill = { name: "", contract: "", workType: "" };
    }

    /* كود جديد جاي من شاشة الاستلام: الخانتين بيتفضوا خالص قبل أي تعبئة،
       عشان بيانات الكود القديم ما تروحش مع الكود الجديد */
    function clearErrorProfileFields() {
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl) nameEl.value = "";
      if (contractEl) contractEl.value = "";
      const wtEl3 = document.getElementById("errWorkType");
      if (wtEl3) wtEl3.value = "";
      errorProfilePrefill = { name: "", contract: "", workType: "" };
    }

    /* الكود اللي جاي من التقرير بيوصل شاشة الأخطاء باسم المريض والشركة متعبّيين.
       ولما الكود يتغيّر، تعبئة الكود القديم بتتشال الأول:
       force = كود جاي من شاشة الاستلام → الخانتين يتفضوا.
       من غير force (المستخدم بيعدّل الكود بإيده) → بنشيل اللي إحنا كتبناه بس. */
    function prefillErrorReportProfile(code, options) {
      const force = Boolean(options && options.force);
      const key = String(code == null ? "" : code).trim();
      if (key !== errorProfileCode) {
        if (force) clearErrorProfileFields(); else clearErrorProfilePrefill();
        errorProfileCode = key;
      }
      const profile = reportProfileForCode(key);
      if (!profile) return;
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl && profile.patientName && !String(nameEl.value || "").trim()) {
        nameEl.value = profile.patientName;
        errorProfilePrefill.name = profile.patientName;
      }
      if (contractEl && profile.company && !String(contractEl.value || "").trim()) {
        contractEl.value = profile.company;
        errorProfilePrefill.contract = profile.company;
      }
      /* v239 — نوع العمل بيتحدد أوتوماتيك من التقرير: الكود اللي ليه مبلغ آجل
         في تقرير Work amount يبقى «آجل»، وغير كده «نقدي». لو الكود مش في
         التقرير، الخانة تفضل «غير محدد» والمستخدم يختار بنفسه. */
      const wtEl = document.getElementById("errWorkType");
      if (wtEl) {
        const found = (typeof cashLookupInReports === "function") ? cashLookupInReports(cashDigits(key)) : null;
        if (found) {
          wtEl.value = found.ajel ? "ajel" : "cash";
          errorProfilePrefill.workType = wtEl.value;
        }
      }
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.backfillTransferProfiles = backfillTransferProfiles;
  root.cashBindRowRejectInput = cashBindRowRejectInput;
  root.cashRowRejectRow = cashRowRejectRow;
  root.prefillErrorReportProfile = prefillErrorReportProfile;
  root.reportProfileForCode = reportProfileForCode;
  root.transferDisplayProfile = transferDisplayProfile;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.cashRowRejectRow = cashRowRejectRow;
  root.cashBindRowRejectInput = cashBindRowRejectInput;
  root.backfillTransferProfiles = backfillTransferProfiles;
  root.transferDisplayProfile = transferDisplayProfile;
  root.reportProfileForCode = reportProfileForCode;
  root.prefillErrorReportProfile = prefillErrorReportProfile;
})(window);
