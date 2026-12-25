/* ===== v216 — بيانات الكود من تقرير الـ Work amount =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 3308–3387 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('code-data.js', 'receiving');

    /* ============================================================
       v104 — بيانات الكود من تقرير الـ Work amount تحت خانة الباركود.

       أول ما الكود يتكتب أو يتقرا، بندور عليه في التقارير المرفوعة في
       الصفحة دي (نفس التقارير اللي شاشة مراجعة النقدي بتقراها — مفيش
       قراءة جديدة ولا تخزين جديد)، وبنعرض الاسم والشركة والمبلغ ونقدي
       ولا آجل في سطر صغير للعرض بس.

       المبلغ مش بيتسجل في أي مكان، والاستلام نفسه مش اتغير فيه حاجة.
       ============================================================ */
    function cashLookupInReports(digits) {
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        const rep = list[i];
        const r = rep && rep.report;
        if (!r || !r.byCode) continue;
        const info = r.byCode[digits];
        if (!info) continue;
        const row = (r.rows || []).find(function (x) { return x.accNo === digits; }) || null;
        const isAjel = row ? Number(row.payer || 0) > 0 : false;
        return {
          fileName: rep.fileName || "",
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          amount: row ? Number(isAjel ? row.payer : row.cash) : null,
          ajel: isAjel,
          day: row ? row.day : null
        };
      }
      return null;
    }

    function renderCodeReportHint() {
      const box = document.getElementById("codeReportHint");
      const empty = document.getElementById("codeReportEmpty");
      const input = document.getElementById("barcodeInput");
      if (!box || !input) return;

      function hideAll() {
        box.hidden = true;
        box.innerHTML = "";
        if (empty) empty.hidden = false;
      }

      const digits = cashDigits(input.value);
      if (!digits) { hideAll(); return; }

      const found = cashLookupInReports(digits);
      if (!found) {
        /* أثناء الكتابة بنسكت، ولما الكود يبقى كامل ومش موجود بنقولها في العمود */
        if (digits.length < 8) { hideAll(); return; }
        box.hidden = false;
        box.className = "code-report-hint code-report-hint-panel code-report-hint-miss";
        box.innerHTML = '<div class="code-info-head">بيانات الكود من التقرير</div>' +
          '<div class="code-info-miss">مش موجود في تقرير اليوم</div>';
        if (empty) empty.hidden = true;
        return;
      }

      box.hidden = false;
      box.className = "code-report-hint code-report-hint-panel";
      const rows = [];
      function row(label, value, cls) {
        if (value == null || value === "") return;
        rows.push('<div class="code-info-row"><span class="code-info-label">' + label +
          '</span><span class="code-info-value ' + (cls || "") + '">' + value + "</span></div>");
      }
      row("الاسم", found.name ? escapeHtml(found.name) : "");
      row("الشركة", found.payer ? escapeHtml(found.payer) : "");
      if (found.contract && found.contract !== found.payer) row("التعاقد", escapeHtml(found.contract));
      if (found.amount != null) row("المبلغ", '<span class="code-info-amt">' + cashMoney(found.amount) + "</span>");
      row("النوع", '<span class="code-report-kind ' + (found.ajel ? "is-ajel" : "is-cash") + '">' +
        (found.ajel ? "آجل" : "نقدي") + "</span>");

      box.innerHTML = '<div class="code-info-head">بيانات الكود من التقرير</div>' +
        (rows.length ? rows.join("") : '<div class="code-info-miss">الكود موجود في التقرير من غير بيانات.</div>') +
        '<div class="code-report-note">للعرض بس — المبلغ مش بيتسجل</div>';
      if (empty) empty.hidden = true;
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.cashLookupInReports = cashLookupInReports;
  root.renderCodeReportHint = renderCodeReportHint;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.cashLookupInReports = cashLookupInReports;
  root.renderCodeReportHint = renderCodeReportHint;
})(window);
