/* ===== v234 — رسم شهور الفرع (SVG مضمّن، من غير أي مكتبة خارجية) =====
   المدخل: صفوف شهور الفرع + المتوسط + حد التنبيه + النوع (نقدي / آجل).
   المخرج: نص SVG واحد بيتحط جوه الشاشة أو جوه نافذة الطباعة زي ما هو.
   الألوان بتتقرا من الصفحة (currentColor) عشان تشتغل في الوضع الليلي كمان. */
(function (root) {
  'use strict';

  const COLOR_CASH = "#0f4c81";
  const COLOR_AJEL = "#0284c7";
  const COLOR_UP = "#b42318";     /* زيادة كبيرة — أحمر هادي */
  const COLOR_DOWN = "#334e68";   /* نقص — أزرق رمادي */
  const COLOR_PENDING = "#94a3b8"; /* الشهر اللي لسه مكتملش */

  function fmt(value) {
    return Number(value || 0).toLocaleString("en-US");
  }

  /* أعلى قيمة على المحور بأرقام مقروءة (1 / 1.5 / 2 / 2.5 / 3 / 4 / 5 / 6 / 8 / 10) */
  function niceMax(value) {
    if (!(value > 0)) return 10;
    const exponent = Math.floor(Math.log10(value));
    const base = Math.pow(10, exponent);
    const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (let i = 0; i < steps.length; i += 1) {
      if (value <= steps[i] * base) return steps[i] * base;
    }
    return 10 * base;
  }

  /* series: [{ month, cash, ajel, total, days, inProgress }]
     options: { metric, avg, threshold, maxBars } */
  function build(series, options) {
    const opts = options || {};
    const metric = opts.metric === "ajel" ? "ajel" : "cash";
    const maxBars = Math.max(3, Number(opts.maxBars) || 12);
    const threshold = Math.max(1, Number(opts.threshold) || 30);
    const avg = Number(opts.avg) > 0 ? Number(opts.avg) : 0;
    const list = (series || []).slice(-maxBars);
    if (!list.length) return "";

    const valueOf = function (item) { return metric === "ajel" ? item.ajel : item.cash; };
    const values = list.map(valueOf);
    const bandTop = avg > 0 ? avg * (1 + threshold / 100) : 0;
    const top = niceMax(Math.max.apply(null, values.concat([bandTop, 1])) * 1.08);

    const width = 780;
    const height = 260;
    const padLeft = 56;
    const padRight = 18;
    const padTop = 30;
    const padBottom = 44;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;
    const baselineY = padTop + plotHeight;
    const yOf = function (value) { return padTop + plotHeight - (Number(value || 0) / top) * plotHeight; };

    const step = plotWidth / list.length;
    const barWidth = Math.max(10, Math.min(46, step * 0.56));
    const labelEvery = list.length > 9 ? 2 : 1;
    const parts = [];

    /* الاتجاه ltr جوه الرسم: محور الزمن من اليمين للشمال زي كل الرسومات،
       والأرقام بتترسم من غير ما يتلخبط ترتيبها مع العربي */
    parts.push('<svg class="wvt-chart" viewBox="0 0 ' + width + " " + height + '" role="img" '
      + 'direction="ltr" aria-label="شهور الفرع ومتوسطه" preserveAspectRatio="xMidYMid meet">');

    /* نطاق المتوسط ± الحد — الخلفية اللي بتوضح المنطقة الطبيعية */
    if (avg > 0) {
      const bandTopY = yOf(bandTop);
      const bandBottomY = yOf(Math.max(0, avg * (1 - threshold / 100)));
      parts.push('<rect x="' + padLeft + '" y="' + bandTopY.toFixed(1) + '" width="' + plotWidth
        + '" height="' + Math.max(0, bandBottomY - bandTopY).toFixed(1)
        + '" fill="rgba(15,76,129,0.07)" />');
    }

    /* خطوط المحور الأفقي */
    for (let i = 0; i <= 4; i += 1) {
      const value = (top / 4) * i;
      const y = yOf(value);
      parts.push('<line x1="' + padLeft + '" y1="' + y.toFixed(1) + '" x2="' + (width - padRight)
        + '" y2="' + y.toFixed(1) + '" stroke="currentColor" stroke-opacity="' + (i === 0 ? "0.35" : "0.12") + '" />');
      parts.push('<text x="' + (padLeft - 10) + '" y="' + (y + 4).toFixed(1)
        + '" text-anchor="end" font-size="10.5" fill="currentColor" fill-opacity="0.65">'
        + fmt(Math.round(value)) + "</text>");
    }

    /* خط المتوسط */
    if (avg > 0) {
      const avgY = yOf(avg);
      parts.push('<line x1="' + padLeft + '" y1="' + avgY.toFixed(1) + '" x2="' + (width - padRight)
        + '" y2="' + avgY.toFixed(1) + '" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.4" stroke-dasharray="6 5" />');
      parts.push('<text x="' + (width - padRight - 4) + '" y="' + (avgY - 7).toFixed(1)
        + '" text-anchor="start" direction="rtl" font-size="11" font-weight="700" '
        + 'fill="currentColor" fill-opacity="0.75">' + "المتوسط " + fmt(Math.round(avg)) + "</text>");
    }

    /* الأعمدة */
    list.forEach(function (item, index) {
      const value = valueOf(item);
      const x = padLeft + index * step + (step - barWidth) / 2;
      const y = yOf(value);
      const barHeight = Math.max(value > 0 ? 2 : 0, baselineY - y);
      const diff = (avg > 0) ? Math.round(((value - avg) / avg) * 1000) / 10 : null;
      const outOfBand = diff !== null && Math.abs(diff) >= threshold;
      let color = metric === "ajel" ? COLOR_AJEL : COLOR_CASH;
      if (outOfBand) color = diff > 0 ? COLOR_UP : COLOR_DOWN;
      if (item.inProgress) color = COLOR_PENDING;

      const title = [
        root.AlfaWorkVolumeTrend ? root.AlfaWorkVolumeTrend.monthText(item.month) : item.month,
        (metric === "ajel" ? "آجل " : "نقدي ") + fmt(value),
        diff === null ? "" : ((diff > 0 ? "+" : "") + diff + "% عن المتوسط")
      ].filter(Boolean).join(" · ");

      parts.push('<g><title>' + title.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</title>");
      parts.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barWidth.toFixed(1)
        + '" height="' + barHeight.toFixed(1) + '" rx="3" fill="' + color + '"'
        + (item.inProgress ? ' fill-opacity="0.45"' : ' fill-opacity="0.9"') + " />");

      /* النسبة فوق العمود — تتشال لو المكان ضيق */
      if (!item.inProgress && diff !== null && step >= 34) {
        const text = (diff > 0 ? "+" : "") + Math.round(diff) + "%";
        parts.push('<text x="' + (x + barWidth / 2).toFixed(1) + '" y="' + (y - 7).toFixed(1)
          + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + (outOfBand ? color : "currentColor")
          + '" fill-opacity="' + (outOfBand ? "1" : "0.55") + '">' + text + "</text>");
      }
      if (item.inProgress) {
        parts.push('<text x="' + (x + barWidth / 2).toFixed(1) + '" y="' + (y - 7).toFixed(1)
          + '" text-anchor="middle" font-size="9.5" fill="currentColor" fill-opacity="0.55">لسه</text>');
      }

      /* اسم الشهر */
      if (index % labelEvery === 0 || index === list.length - 1) {
        const label = root.AlfaWorkVolumeTrend ? root.AlfaWorkVolumeTrend.monthShort(item.month) : item.month;
        parts.push('<text x="' + (x + barWidth / 2).toFixed(1) + '" y="' + (baselineY + 18)
          + '" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.7">' + label + "</text>");
      }
      parts.push("</g>");
    });

    parts.push("</svg>");
    return parts.join("");
  }

  root.AlfaWorkVolumeTrendChart = Object.freeze({
    build: build,
    colors: Object.freeze({ cash: COLOR_CASH, ajel: COLOR_AJEL, up: COLOR_UP, down: COLOR_DOWN, pending: COLOR_PENDING })
  });
})(typeof window !== 'undefined' ? window : globalThis);
