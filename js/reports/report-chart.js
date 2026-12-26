/* ===== v236 — رسم صغير للتقارير (SVG مضمّن، من غير أي مكتبة) =====
   نوعين: أعمدة أفقية بسيطة (فرع / حالة) بأعمدة متراكبة اختيارية.
   الألوان من متغيرات الثيم، والأرقام بتيجي جاهزة من التقرير — مفيش أي حساب هنا. */
(function (root) {
  'use strict';

  const CASH = "#0f4c81";
  const AJEL = "#0284c7";
  const BAR = "#0f4c81";
  const BAR_ALT = "#94a3b8";
  const OPEN = "#b45309";
  const DONE = "#15803d";

  function fmt(v) { return Number(v || 0).toLocaleString("en-US"); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* أعمدة أفقية: items = [{label, parts:[{value, color}], total}]
     عمود اسم ثابت على اليمين، والأعمدة بتكبر من اليمين للشمال جواه منطقة
     منفصلة تمامًا — الاسم الطويل بيتقصّر بـ«…» والكامل في tooltip. */
  function horizontalBars(items, options) {
    const o = options || {};
    const list = (items || []).filter(function (i) { return i && i.label; })
      .slice(0, Math.max(1, Number(o.maxRows) || 6));
    if (!list.length) return "";
    const width = 780;
    const labelW = Math.max(150, Number(o.labelWidth) || 220);
    const valueW = 66;
    const gap = 10;
    const rowH = Math.max(18, Number(o.rowHeight) || 24);
    const barLeft = valueW + gap;
    const barRight = width - labelW - gap;
    const barSpan = Math.max(40, barRight - barLeft);
    const height = list.length * rowH + 8;
    const max = Math.max.apply(null, list.map(function (i) { return Number(i.total || 0); }).concat([1]));
    /* تقدير عرض الحرف عند 11.5px — عشان الاسم ما يدخلش على الأعمدة */
    const maxChars = Math.max(6, Math.floor((labelW - 14) / 6.4));
    const cut = function (text) {
      const t = String(text == null ? "" : text);
      return t.length > maxChars ? (t.slice(0, maxChars - 1) + "…") : t;
    };
    const parts = ['<svg class="rpt-chart" viewBox="0 0 ' + width + " " + height + '" direction="rtl" '
      + 'preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(o.title || "رسم") + '">'];
    list.forEach(function (item, index) {
      const y = index * rowH + 6;
      const total = Number(item.total || 0);
      const full = Math.max(0, (total / max) * barSpan);
      parts.push("<g><title>" + esc(item.label + " · " + fmt(total)) + "</title>");
      /* الاسم في عموده الثابت */
      parts.push('<text x="' + (width - 6) + '" y="' + (y + 13) + '" font-size="11.5" fill="currentColor" '
        + 'fill-opacity="0.85" text-anchor="start" direction="rtl">' + esc(cut(item.label)) + "</text>");
      /* الأعمدة بتكبر من اليمين للشمال */
      let x = barRight;
      const segments = (item.parts && item.parts.length) ? item.parts : [{ value: total, color: BAR }];
      segments.forEach(function (part) {
        const w = total > 0 ? Math.max(0, (Number(part.value || 0) / total) * full) : 0;
        if (w <= 0) return;
        x -= w;
        parts.push('<rect x="' + x.toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="' + (rowH - 9) + '" rx="3" '
          + 'fill="' + (part.color || BAR) + '" fill-opacity="0.9" />');
      });
      parts.push('<text x="' + (barLeft - 6) + '" y="' + (y + 13) + '" font-size="11" font-weight="700" '
        + 'fill="currentColor" text-anchor="end" direction="ltr">' + fmt(total) + "</text>");
      parts.push("</g>");
    });
    parts.push("</svg>");
    return parts.join("");
  }

  /* عمود لكل شهر/قيمة مع خط أساس — للسلاسل الزمنية القصيرة */
  function verticalBars(items, options) {
    const o = options || {};
    const list = (items || []).filter(function (i) { return i && i.label !== undefined; });
    if (!list.length) return "";
    const width = 780;
    const height = 230;
    const padL = 54;
    const padR = 16;
    const padT = 22;
    const padB = 38;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const max = Math.max.apply(null, list.map(function (i) { return Number(i.value || 0); }).concat([1]));
    const nice = (function (v) {
      const exp = Math.floor(Math.log10(Math.max(v, 1)));
      const base = Math.pow(10, exp);
      const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
      for (let i = 0; i < steps.length; i += 1) if (v <= steps[i] * base) return steps[i] * base;
      return 10 * base;
    })(max * 1.08);
    const step = plotW / list.length;
    const barW = Math.max(8, Math.min(44, step * 0.56));
    const parts = ['<svg class="rpt-chart" viewBox="0 0 ' + width + " " + height + '" direction="ltr" '
      + 'preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(o.title || "رسم") + '">'];
    for (let i = 0; i <= 4; i += 1) {
      const y = padT + plotH - (plotH / 4) * i;
      parts.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (width - padR) + '" y2="' + y.toFixed(1)
        + '" stroke="currentColor" stroke-opacity="' + (i === 0 ? "0.3" : "0.1") + '" />');
      parts.push('<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="10" '
        + 'fill="currentColor" fill-opacity="0.6">' + fmt(Math.round((nice / 4) * i)) + "</text>");
    }
    list.forEach(function (item, index) {
      const value = Number(item.value || 0);
      const h = (value / nice) * plotH;
      const x = padL + index * step + (step - barW) / 2;
      const y = padT + plotH - h;
      parts.push('<g><title>' + esc(item.label + " · " + fmt(value)) + "</title>");
      parts.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1)
        + '" height="' + Math.max(value > 0 ? 2 : 0, h).toFixed(1) + '" rx="3" fill="' + (item.color || BAR)
        + '" fill-opacity="0.9" />');
      parts.push('<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (padT + plotH + 16)
        + '" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.7">' + esc(item.label) + "</text>");
      parts.push("</g>");
    });
    parts.push("</svg>");
    return parts.join("");
  }

  root.AlfaReportChart = Object.freeze({
    horizontalBars: horizontalBars,
    verticalBars: verticalBars,
    colors: Object.freeze({ cash: CASH, ajel: AJEL, bar: BAR, alt: BAR_ALT, open: OPEN, done: DONE })
  });
})(typeof window !== 'undefined' ? window : globalThis);
