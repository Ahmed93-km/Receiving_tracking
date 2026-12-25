// Cash review panel rendering. UI markup and event wiring are preserved.
(function (root) {
  /* v216 — حارس الأخطاء: أي فشل في مدخل تنفيذ بيتسجل بالملف والدالة والسطر */
  const guard = window.AlfaBoundary.scope('cash-review-ui.js', 'cashreview', function () {
    var a = document.activeElement;
    return { focus: a ? (a.id || a.tagName || '') : '' };
  });
  'use strict';
  function create(deps) {
    const cashState = deps.cashState;
    const state = deps.state;
    const cashReviewList = deps.cashReviewList;
    const cashReviewCurrent = deps.cashReviewCurrent;
    const cashByCode = deps.cashByCode;
    const cashRowOf = deps.cashRowOf;
    const cashDecision = deps.cashDecision;
    const cashFileLabel = deps.cashFileLabel;
    const cashMoney = deps.cashMoney;
    const cashDisplayCode = deps.cashDisplayCode;
    const escapeHtml = deps.escapeHtml;
    const cashLoadPreview = deps.cashLoadPreview;
    function cashRenderReview() {
      const panel = document.getElementById("cashReviewPanel");
      const pill = document.getElementById("cashReviewPill");
      if (!panel) return;
      const list = cashReviewList();
      if (!list.length) {
        if (pill) pill.textContent = "0 / 0";
        panel.innerHTML = '<div class="cash-empty">مفيش أكواد ليها مستند لسه. اختَر التقرير والفولدر واعمل مطابقة.</div>';
        return;
      }
      const item = cashReviewCurrent();
      const idx = Math.max(0, cashState.reviewIdx);
      const info = cashByCode(item.code) || {};
      const row = cashRowOf(item.code) || {};
      const dec = cashDecision(item.code);
      const done = list.filter(function (x) { return Boolean(cashDecision(x.code)); }).length;
      if (pill) pill.textContent = done + " / " + list.length;

      const files = item.files || [];
      const fileList = files.length > 1
        ? '<ul class="cash-filelist">' + files.map(function (f) {
          return '<li><button type="button" data-onclick="cashPickFile(\'' + escapeHtml(String(f.name).replace(/'/g, "\\'")) + '\')">' + escapeHtml(f.name) + "</button></li>";
        }).join("") + "</ul>"
        : (files[0] ? '<p class="cash-mini" style="margin-top:6px;">الملف: ' + escapeHtml(cashFileLabel(files[0].name)) + "</p>" : "");

      const reasons = (state.lookups && state.lookups.mistakes ? state.lookups.mistakes : []);
      const datalist = '<datalist id="cashReasonsDatalist">' + reasons.map(function (r) {
        return '<option value="' + escapeHtml(r) + '"></option>';
      }).join("") + "</datalist>";

      const meta = [];
      meta.push("الاسم: " + (info.name || "—"));
      meta.push("الشركة: " + (info.payer || "—"));
      if (info.contract) meta.push("التعاقد: " + info.contract);
      meta.push("نقدي: " + cashMoney(row.cash) + (Number(row.payer || 0) ? " · آجل: " + cashMoney(row.payer) : "") + (Number(row.rowCount || 1) > 1 ? " (الكود في " + (row.rowCount === 2 ? "سطرين" : row.rowCount + " سطور") + ")" : ""));
      if (row.day) meta.push("تاريخ التسجيل: " + row.day);

      panel.innerHTML =
        '<div class="cash-review-grid">' +
          '<div>' +
            '<div class="cash-preview" id="cashPreviewBox"><span class="cash-mini">بفتح الملف…</span></div>' +
            fileList +
          "</div>" +
          "<div>" +
            '<div class="cash-code-big">' + escapeHtml(cashDisplayCode(item.code)) + "</div>" +
            '<p class="cash-note" style="margin-top:6px;">' + meta.map(escapeHtml).join("<br>") + "</p>" +
            (dec ? '<p class="cash-note">القرار الحالي: <b>' +
              (dec.state === "ok" ? "مستند صحيح نقدي" : "مرفوض — " + escapeHtml(dec.reason || "")) + "</b></p>" : "") +
            '<div class="cash-review-actions">' +
              '<button type="button" class="btn-accent" data-onclick="cashApprove()">مستند صحيح نقدي</button>' +
            "</div>" +
            '<div class="field" style="margin-top:10px;">' +
              '<label for="cashRejectReason">سبب الرفض (لو هترفض)</label>' +
              '<input type="text" id="cashRejectReason" list="cashReasonsDatalist" placeholder="اكتب سبب الرفض اللي هيظهر في شيت الأخطاء" value="' + escapeHtml(cashState.reasonDraft || "") + '" />' +
            "</div>" +
            datalist +
            '<div class="cash-review-actions">' +
              '<button type="button" class="btn-danger" data-onclick="cashReject()">رفض الكود</button>' +
            "</div>" +
            '<div class="cash-review-actions">' +
              '<button type="button" class="btn-light" data-onclick="cashPrev()">السابق</button>' +
              '<button type="button" class="btn-light" data-onclick="cashNext()">التالي</button>' +
              '<span class="cash-mini">' + (idx + 1) + " من " + list.length + "</span>" +
            "</div>" +
          "</div>" +
        "</div>";

      const reasonEl = document.getElementById("cashRejectReason");
      if (reasonEl && !reasonEl.dataset.bound) {
        reasonEl.dataset.bound = "1";
        reasonEl.addEventListener("input", guard(function () { cashState.reasonDraft = reasonEl.value; }));
      }
      /* v109 — الكارت ده مخفي، فمفيش لزوم نفتح معاينة جواه مع كل رسم */
      const reviewCardEl = document.getElementById("cashReviewCard");
      if (files[0] && reviewCardEl && !reviewCardEl.hidden) cashLoadPreview(files[0], false);
    }
    return Object.freeze({ renderReview: cashRenderReview });
  }
  root.AlfaCashReviewUI = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
