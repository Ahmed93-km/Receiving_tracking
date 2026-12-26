// HTML renderer for the Work Volume report. Receives data and callbacks explicitly.
(function (root) {
  'use strict';
    function render(data, branchOptions, branchFilter, escapeHtml, emptyHeadline) {
      const options = ['<option value="">كل الفروع</option>'].concat(
        branchOptions.map(function (b) {
          const sel = String(branchFilter) === String(b.code) ? " selected" : "";
          return '<option value="' + escapeHtml(b.code) + '"' + sel + ">" + escapeHtml(b.label) + "</option>";
        })
      ).join("");
      /* v235 — الحالة الفاضية: جملة قصيرة بدل صف طويل */
      const emptyBlock = (root.AlfaReportUI && typeof root.AlfaReportUI.empty === "function")
        ? root.AlfaReportUI.empty({
            title: emptyHeadline(),
            hint: "الأعداد بتتحسب من ملفات Work amount اللي بتترفع في شاشة «مراجعة النقدي»."
          })
        : `<div style="font-weight:700; color:var(--text);">${escapeHtml(emptyHeadline())}</div>
           <div style="font-size:12px;">الأعداد بتتحسب من ملفات Work amount اللي بترفع في «مراجعة النقدي».</div>`;
      const rowsHtml = data.rawItems.length
        ? data.rawItems.map(function (g, idx) {
            return `<tr><td>${idx + 1}</td><td>${escapeHtml(g.branchName)}</td><td>${escapeHtml(g.branchCode)}</td><td>${escapeHtml(g.reportMonthText || "—")}</td><td>${escapeHtml(g.uploadDayText || "—")}</td><td>${g.cash}</td><td>${g.ajel}</td><td><strong>${g.total}</strong></td><td>${g.days}</td><td>${g.avg}</td></tr>`;
          }).join("")
        : `<tr class="rpt-empty-row"><td class="report-empty" colspan="10">${emptyBlock}</td></tr>`;
      const totals = data.totals;
      const foot = (totals && totals.total) ? `<tfoot><tr style="font-weight:700; background:var(--surface-2, #f3f6fa);"><td></td><td>الإجمالي</td><td>${totals.branches} فرع</td><td></td><td></td><td>${totals.cash}</td><td>${totals.ajel}</td><td>${totals.total}</td><td>${totals.days}</td><td>${totals.avg}</td></tr></tfoot>` : "";
      return `
        <div class="wv-toolbar" style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:10px;">
          <label style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:12px;">
            <span>الفرع</span>
            <select id="wvBranchFilter" data-onchange="workVolumeSetBranch(this.value)" style="min-width:220px;">${options}</select>
          </label>
          <!-- v235 — سطر واحد بدل شرح طويل: التفاصيل مكانها «شرح البرنامج» -->
          <span style="font-size:11.5px; color:var(--muted); line-height:1.7;">
            الأعداد من ملفات Work amount — الشركات المستثناة مش داخلة، ومفيش مبالغ.
          </span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>الترتيب</th><th>الفرع</th><th>كود الفرع</th><th>تاريخ التقرير</th><th>تاريخ الرفع</th><th>عدد النقدي</th><th>عدد الآجل</th><th>الإجمالي</th><th>أيام العمل</th><th>متوسط اليوم</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
            ${foot}
          </table>
        </div>
        ${footHtml(data)}`;
    }

    /* v235 — تذييل التقرير: العدد والمستخدم ووقت الرسم */
    function footHtml(data) {
      if (!root.AlfaReportUI || typeof root.AlfaReportUI.footer !== "function") return "";
      const user = (root.state && root.state.currentUser && root.state.currentUser.fullName) || "";
      return root.AlfaReportUI.footer({
        title: "حجم عمل الفروع",
        period: data && data.totals && data.totals.days ? ("أيام العمل: " + data.totals.days) : "",
        count: (data && data.rawItems ? data.rawItems.length : 0),
        countLabel: "فرع",
        user: user,
        time: (typeof root.nowFormatted === "function") ? root.nowFormatted() : ""
      });
    }


  root.AlfaWorkVolumeReportUI = Object.freeze({ render });
})(typeof window !== 'undefined' ? window : globalThis);
