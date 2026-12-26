/* ===== v239 — لوحة حالات الفرع في تقرير أخطاء الفروع =====
   التقرير تجميعي (عدد / معلق / تم الحل لكل فرع)، واللوحة دي بتعرض الحالات
   نفسها لفرع واحد: الكود، المريض، الشركة، نوع الخطأ، الحالة، وقت التسجيل،
   المراجع — بنفس ترقيم ٢٠/٥٠/١٠٠ وزرار رجوع للملخص.
   الشكل هنا بس (HTML)، والقراءة من القاعدة في js/reports/report-db-source.js. */
(function (root) {
  'use strict';

  function esc(v) { return String(v == null ? "" : v); }

  function statusBadge(e) {
    return e && e.resolved
      ? '<span class="badge b-green">تم الحل</span>'
      : '<span class="badge b-amber">معلق</span>';
  }

  function html(opts) {
    const o = opts || {};
    const escape = typeof o.escape === "function" ? o.escape : esc;
    const badge = typeof o.statusBadge === "function" ? o.statusBadge : statusBadge;
    const sizes = Array.isArray(o.sizes) && o.sizes.length ? o.sizes : [20, 50, 100];
    const size = Number(o.size) || 20;
    const total = Number(o.total) || 0;
    const page = Math.max(0, Number(o.page) || 0);
    const pages = Math.max(1, Math.ceil(total / size));
    const rows = Array.isArray(o.rows) ? o.rows : [];
    const loading = Boolean(o.loading);
    const error = String(o.error || "");

    const head = '<div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin:0 0 8px;">'
      + '<div style="font-weight:700; font-size:13px;">حالات فرع «' + escape(o.branch || "-") + "»"
      + (loading ? "" : " — " + total.toLocaleString("en-US") + " حالة") + "</div>"
      + '<div style="display:flex; gap:6px; flex-wrap:wrap;">'
      + (loading ? "" : '<button type="button" class="btn-light" style="padding:4px 12px; font-size:11.5px;" '
          + 'data-onclick="printErrorBranchCases()" title="يطبع كل حالات الفرع المطابقة للفلاتر، مش الصفحة المعروضة">طباعة الحالات</button>')
      + '<button type="button" class="btn-light" style="padding:4px 12px; font-size:11.5px;" '
      + 'data-onclick="closeErrorBranch()">رجوع للملخص</button>'
      + "</div>"
      + "</div>";

    let body;
    if (error) {
      body = '<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:16px 8px; line-height:24px;">'
        + '<div style="font-weight:700; color:var(--danger, #b3261e);">تعذر جلب حالات الفرع</div>'
        + '<div style="font-size:12px; color:var(--muted); margin-top:6px;">' + escape(error) + "</div>"
        + "</td></tr></tbody></table></div>";
    } else if (loading) {
      body = '<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:16px 8px;">بنجيب حالات الفرع…</td></tr></tbody></table></div>';
    } else if (!rows.length) {
      body = '<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:16px 8px;">مفيش حالات للفرع ده بالفلاتر الحالية.</td></tr></tbody></table></div>';
    } else {
      body = '<div class="table-wrap"><table>'
        + "<thead><tr><th>الكود</th><th>المريض</th><th>الشركة</th><th>نوع الخطأ</th><th>الحالة</th><th>وقت التسجيل</th><th>المراجع</th></tr></thead>"
        + "<tbody>" + rows.map(function (e) {
          return "<tr><td><strong>" + escape(e.accN) + "</strong></td>"
            + "<td>" + escape(e.patientName || "-") + "</td>"
            + "<td>" + escape(e.contract || "-") + "</td>"
            + "<td>" + escape(e.mistake || "-") + "</td>"
            + "<td>" + badge(e) + "</td>"
            + "<td>" + escape(e.createdAtText || "-") + "</td>"
            + "<td>" + escape(e.createdByName || "-") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    }

    const pager = (!loading && !error && rows.length)
      ? '<div class="alfa-pager">'
        + '<label class="report-page-size">في الصفحة <select data-onchange="errorBranchSetSize(this.value)">'
        + sizes.map(function (n) { return '<option value="' + n + '"' + (n === size ? " selected" : "") + ">" + n + "</option>"; }).join("")
        + "</select></label>"
        + '<button type="button" class="btn-light" data-onclick="errorBranchGo(-1)"' + (page <= 0 ? " disabled" : "") + ">السابق</button>"
        + "<span>صفحة " + (page + 1).toLocaleString("en-US") + " من " + pages.toLocaleString("en-US") + "</span>"
        + '<button type="button" class="btn-light" data-onclick="errorBranchGo(1)"' + (page >= pages - 1 ? " disabled" : "") + ">الصفحة اللي بعدها</button>"
        + "<span>" + total.toLocaleString("en-US") + " حالة</span>"
        + "</div>"
      : "";

    return '<div id="errorBranchDetail" style="margin:10px 0 4px; padding:10px 12px; border:1px solid var(--line, #e2e8f0); border-radius:10px;">'
      + head + body + pager + "</div>";
  }

  root.AlfaErrorBranchDetail = Object.freeze({ html: html });
})(window);
