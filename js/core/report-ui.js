/* ===== v235 — قوالب شكل التقارير (نصوص HTML بس) =====
   الملف ده بيبني أجزاء الشكل المشتركة بين كل التقارير: الحالة الفاضية،
   والتذييل (الفترة والعدد والمستخدم والوقت). مفيش أي قراءة بيانات ولا
   حساب هنا — القيم بتيجي جاهزة من الشاشة اللي بتنادي. */
(function (root) {
  'use strict';

  function esc(value) {
    if (typeof root.escapeHtml === "function") return root.escapeHtml(value == null ? "" : value);
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* الحالة الفاضية: جملة قصيرة، وسبب مفصّل تحت «ليه؟» لو حب يعرف */
  function empty(opts) {
    const o = opts || {};
    const title = String(o.title || "مفيش بيانات");
    const hint = String(o.hint || "");
    const lines = (o.lines || []).filter(Boolean).map(String);
    const actions = (o.actions || []).filter(Boolean);
    const details = lines.length
      ? '<details class="rpt-empty-why"><summary>ليه؟</summary><ul>'
        + lines.map(function (line) { return "<li>" + esc(line) + "</li>"; }).join("")
        + "</ul></details>"
      : "";
    return '<div class="rpt-empty">'
      + '<div class="rpt-empty-title">' + esc(title) + "</div>"
      + (hint ? '<div class="rpt-empty-hint">' + esc(hint) + "</div>" : "")
      + details
      + (actions.length ? '<div class="rpt-empty-actions">' + actions.join("") + "</div>" : "")
      + "</div>";
  }

  /* التذييل: اسم التقرير · الفترة · العدد · المستخدم · وقت الرسم */
  function footer(opts) {
    const o = opts || {};
    const parts = [];
    if (o.period) parts.push(esc(o.period));
    if (o.count !== null && o.count !== undefined && o.count !== "") {
      parts.push('<span dir="ltr">' + esc(Number(o.count).toLocaleString("en-US")) + "</span> " + esc(o.countLabel || "سجل"));
    }
    if (o.extra) parts.push(esc(o.extra));
    if (o.user) parts.push(esc(o.user));
    if (o.time) parts.push('<span dir="ltr">' + esc(o.time) + "</span>");
    return '<div class="rpt-foot">'
      + "<span>" + (o.title ? "<b>" + esc(o.title) + "</b>" : "") + "</span>"
      + '<span class="rpt-foot-meta">' + parts.join(" · ") + "</span>"
      + "</div>";
  }

  /* شريط إجمالي مختصر فوق الجدول */
  function totals(items) {
    const list = (items || []).filter(function (item) { return item && item.label; });
    if (!list.length) return "";
    return '<div class="rpt-totals">' + list.map(function (item) {
      return '<span class="rpt-total"><b dir="ltr">' + esc(item.value == null ? "—" : item.value) + "</b> "
        + esc(item.label) + "</span>";
    }).join("") + "</div>";
  }

  /* كروت المؤشرات: رقم كبير + عنوان + سطر واقعي (مفيش سطر تغيّر مخترع)
     v237 — action اختياري (زرار الرسم) بيقعد في نفس سطر الكروت */
  function kpis(items, action) {
    const list = (items || []).filter(function (item) { return item && item.label; });
    if (!list.length) return "";
    const grid = '<div class="rpt-kpis">' + list.map(function (item) {
      return '<div class="rpt-kpi">'
        + '<div class="rpt-kpi-label">' + esc(item.label) + "</div>"
        + '<div class="rpt-kpi-value" dir="ltr">' + esc(item.value == null ? "—" : item.value) + "</div>"
        + (item.sub ? '<div class="rpt-kpi-sub">' + esc(item.sub) + "</div>" : "")
        + "</div>";
    }).join("") + "</div>";
    if (!action) return grid;
    return '<div class="rpt-summary-row">' + grid + action + "</div>";
  }

  /* زرار «إظهار الرسم» — بيفتح ويقفل كارت الرسم اللي تحت الكروت */
  function chartToggle() {
    const open = Boolean(root.__rptChartOpen);
    return '<button type="button" class="btn-light rpt-chart-toggle" data-onclick="reportChartToggle()" '
      + 'aria-expanded="' + (open ? "true" : "false") + '">' + (open ? "إخفاء الرسم" : "إظهار الرسم") + "</button>";
  }

  /* كارت الرسم: عنوان + كابشن + محتوى SVG جاهز. v237 — مطوي افتراضيًا */
  function chartCard(opts) {
    const o = opts || {};
    if (!o.svg) return "";
    const open = Boolean(root.__rptChartOpen);
    return '<div class="rpt-chart-card' + (open ? "" : " is-collapsed") + '">'
      + '<div class="rpt-chart-head"><span>' + esc(o.title || "") + "</span>"
      + (o.caption ? '<span class="rpt-chart-caption">' + esc(o.caption) + "</span>" : "")
      + "</div>"
      + '<div class="rpt-chart-body">' + o.svg + "</div>"
      + "</div>";
  }

  /* مكان ثابت فوق جدول: بينشئ الحاوية أول مرة قبل الجدول نفسه */
  function mount(id, anchorEl, html) {
    let host = document.getElementById(id);
    if (!host) {
      host = document.createElement("div");
      host.id = id;
      const wrap = anchorEl && anchorEl.closest ? anchorEl.closest(".table-wrap") : null;
      if (wrap && wrap.parentNode) wrap.parentNode.insertBefore(host, wrap);
    }
    if (host) host.innerHTML = html || "";
    return host;
  }

  /* فتح/قفل الرسم: بيقلب الحالة على كل كارت رسم ظاهر، من غير أي إعادة رسم للبيانات */
  function toggleChart() {
    root.__rptChartOpen = !root.__rptChartOpen;
    const open = Boolean(root.__rptChartOpen);
    document.querySelectorAll(".rpt-chart-card").forEach(function (card) {
      card.classList.toggle("is-collapsed", !open);
    });
    document.querySelectorAll(".rpt-chart-toggle").forEach(function (btn) {
      btn.textContent = open ? "إخفاء الرسم" : "إظهار الرسم";
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    return open;
  }
  if (typeof root.reportChartToggle !== "function") root.reportChartToggle = toggleChart;

  root.AlfaReportUI = Object.freeze({ empty: empty, footer: footer, totals: totals, kpis: kpis, chartCard: chartCard, chartToggle: chartToggle, mount: mount });
})(typeof window !== 'undefined' ? window : globalThis);
