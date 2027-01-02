/* ===== v234 — شاشة «تغيّر حجم العمل» =====
   كل فرع بيتقارن بمتوسطه هو (مش بفرع تاني)، والقايمة بتعرض اللي بعد عن
   متوسطه مرتب بالأكبر فرقًا. الضغط على الفرع بيفتح تفاصيله: أرقامه، شهوره،
   ورسم بياني للفروق.

   الأعداد بتيجي من نفس جدول branch_work_counts اللي بيتسجل من ملفات
   Work amount في «مراجعة النقدي» — مفيش جدول جديد ومفيش قراءة زيادة.
   الصلاحية زي تبويب «حجم عمل الفروع»: مدير أو مشرف. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('work-volume-trend.js', 'volume');

  const PREF_METRIC = "alfa_wvt_metric";
  const PREF_THRESHOLD = "alfa_wvt_threshold";
  const PREF_SHOW_ALL = "alfa_wvt_show_all";
  const THRESHOLDS = [20, 30, 50];

  const wvtState = { metric: "cash", threshold: 30, showAll: false, openBranch: "" };

  (function restorePreferences() {
    try {
      const metric = String(window.AlfaPreferences.read(PREF_METRIC, "cash") || "");
      if (metric === "ajel" || metric === "cash") wvtState.metric = metric;
      const threshold = Number(window.AlfaPreferences.read(PREF_THRESHOLD, "30"));
      if (THRESHOLDS.indexOf(threshold) !== -1) wvtState.threshold = threshold;
      wvtState.showAll = String(window.AlfaPreferences.read(PREF_SHOW_ALL, "0")) === "1";
    } catch (e) { /* التفضيلات مش شرط */ }
  })();

  function currentScreen() {
    try { return (typeof activeScreen !== "undefined") ? String(activeScreen || "") : ""; }
    catch (e) { return ""; }
  }

  function allowed() {
    try { return typeof workVolumeAllowed === "function" && workVolumeAllowed(); }
    catch (e) { return false; }
  }

  function esc(value) { return escapeHtml(value == null ? "" : value); }

  function num(value) {
    if (value === null || value === undefined || value === "") return "—";
    return Number(value).toLocaleString("en-US");
  }

  function pctText(value) {
    if (value === null || value === undefined) return "—";
    const rounded = Math.round(Number(value) * 10) / 10;
    return (rounded > 0 ? "+" : "") + rounded + "%";
  }

  /* النسبة مع السهم: السهم بيقول الاتجاه، فالرقم بيتكتب من غير إشارة */
  function arrowPct(value) {
    if (value === null || value === undefined) return "—";
    return arrow(value) + " " + (Math.round(Math.abs(Number(value)) * 10) / 10) + "%";
  }

  function monthText(month) { return window.AlfaWorkVolumeTrend.monthText(month); }

  function arrow(value) {
    if (value === null || value === undefined) return "";
    if (Math.round(value) === 0) return "•";
    return value > 0 ? "▲" : "▼";
  }

  /* لون الفرق: اللي عدّى الحد بس هو اللي بيتلوّن — الزيادة أحمر هادي والنقص
     أزرق رمادي، وأي فرق أصغر من الحد بيفضل رمادي عشان الشاشة تفضل هادية */
  function diffClass(value) {
    if (value === null || value === undefined) return "wvt-flat";
    if (Math.round(value) === 0) return "wvt-flat";
    if (Math.abs(value) < wvtState.threshold) return "wvt-flat";
    return value > 0 ? "wvt-up" : "wvt-down";
  }

  function reportRows() {
    try { return (typeof workVolumeReportRows === "function") ? workVolumeReportRows() : []; }
    catch (e) { return []; }
  }

  /* rows بتيجي جاهزة من الرسمة عشان الجدول الكبير مايتحولش أكتر من مرة في الرسمة */
  function analyseRows(metric, rows) {
    return window.AlfaWorkVolumeTrend.analyse(rows || reportRows(), {
      metric: metric || wvtState.metric,
      threshold: wvtState.threshold,
      today: (typeof todayCairoStr === "function") ? todayCairoStr() : ""
    });
  }

  function metricLabel(metric) {
    return metric === "ajel" ? "الآجل" : "النقدي";
  }

  /* ---------- أجزاء مشتركة ---------- */

  function segmentedMetric() {
    return '<div class="wvt-seg" role="group" aria-label="النوع">'
      + ["cash", "ajel"].map(function (metric) {
        return '<button type="button" class="wvt-seg-btn' + (wvtState.metric === metric ? " active" : "")
          + '" data-onclick="wvtSetMetric(\'' + metric + '\')">' + metricLabel(metric) + "</button>";
      }).join("")
      + "</div>";
  }

  function segmentedThreshold() {
    return '<div class="wvt-seg" role="group" aria-label="حد التنبيه">'
      + THRESHOLDS.map(function (value) {
        return '<button type="button" class="wvt-seg-btn' + (wvtState.threshold === value ? " active" : "")
          + '" data-onclick="wvtSetThreshold(' + value + ')">' + value + "%</button>";
      }).join("")
      + "</div>";
  }

  function deniedHtml() {
    return '<div class="card wvt-card"><div class="wvt-h1">تغيّر حجم العمل</div>'
      + '<p class="wvt-note">الشاشة دي للمدير والمشرف بس — نفس صلاحية تقرير «حجم عمل الفروع».</p></div>';
  }

  function loadingHtml() {
    return '<div class="card wvt-card"><div class="wvt-h1">تغيّر حجم العمل</div>'
      + '<p class="wvt-note">بيتحمّل…</p></div>';
  }

  function errorHtml() {
    return '<div class="card wvt-card"><div class="wvt-h1">تغيّر حجم العمل</div>'
      + '<p class="wvt-note">مش قادر أقرا أعداد حجم العمل من القاعدة: '
      + esc(String(workVolumeState.error || "")) + "</p></div>";
  }

  /* رسالة قصيرة بدل جدول فاضي */
  function shortStateHtml(title, text) {
    return '<div class="card wvt-card wvt-empty"><div class="wvt-h1">' + esc(title) + "</div>"
      + '<p class="wvt-note">' + esc(text) + "</p></div>";
  }

  function emptyReason(data) {
    if (!data.hasData) {
      return "مفيش أعداد مسجّلة لسه. الأعداد بتتسجل لوحدها لما ترفع ملفات Work amount في «مراجعة النقدي».";
    }
    if (data.monthsCount === 0) {
      return "مفيش شهر مكتمل لسه" + (data.currentMonth ? " — " + monthText(data.currentMonth) + " لسه بيتسجل" : "")
        + ". المقارنة بتظهر أول ما يخلص شهر ويبقى عنده شهر قبله.";
    }
    return "";
  }

  function monthsNote(data) {
    const parts = [];
    if (data.comparisonMonth) parts.push("المقارنة: " + monthText(data.comparisonMonth));
    if (data.monthsCount === 1) parts.push("شهر مكتمل واحد بس");
    if (data.currentMonthHasData && data.currentMonth) parts.push(monthText(data.currentMonth) + " لسه مكتملش");
    return parts.join(" · ");
  }

  /* ---------- القايمة ---------- */

  function rowHtml(item) {
    const value = item.value === null ? "بدون بيانات" : num(item.value);
    const avg = item.avg === null ? "—" : num(Math.round(item.avg));
    let diffCell = '<span class="wvt-pct wvt-flat">—</span>';
    if (item.diff !== null && item.diff !== undefined) {
      diffCell = '<span class="wvt-pct ' + diffClass(item.diff) + '" dir="ltr">'
        + esc(arrowPct(item.diff)) + "</span>";
    } else if (item.status === "nodata") {
      diffCell = '<span class="wvt-pct wvt-flat">مفيش بيانات الشهر ده</span>';
    } else if (item.status === "new") {
      diffCell = '<span class="wvt-pct wvt-flat">مفيش تاريخ قبله</span>';
    }
    const block = (item.blocks && item.blocks.diff !== null)
      ? '<span class="wvt-block ' + diffClass(item.blocks.diff) + '">3 شهور ' + esc(arrowPct(item.blocks.diff)) + "</span>"
      : "";
    const title = item.baseline.length
      ? item.baseline.map(function (b) { return monthText(b.month) + ": " + num(b.value); }).join(" · ")
      : "مفيش شهور قبل شهر المقارنة";
    return '<tr class="wvt-row" role="button" tabindex="0" data-branch="' + esc(item.code) + '"'
      + ' data-onclick="wvtOpen(this.dataset.branch)">'
      + '<td class="wvt-branch"><span class="wvt-branch-name">' + esc(item.name) + "</span>"
      + '<span class="wvt-branch-code">' + esc(item.code) + "</span></td>"
      + '<td class="wvt-num" dir="ltr">' + esc(value) + "</td>"
      + '<td class="wvt-num" dir="ltr" title="' + esc(title) + '">' + esc(avg) + "</td>"
      + '<td class="wvt-diff">' + diffCell + block + "</td>"
      + "</tr>";
  }

  function listHtml(data) {
    const reason = emptyReason(data);
    const head = '<div class="card wvt-card">'
      + '<div class="wvt-top">'
      + '<div class="wvt-title-box"><div class="wvt-h1">تغيّر حجم العمل</div>'
      + '<div class="wvt-sub">كل فرع مقارنة بمتوسطه هو — ' + esc(monthsNote(data) || "مفيش شهور بعد") + "</div></div>"
      + '<div class="wvt-tools">' + segmentedMetric() + segmentedThreshold()
      + '<button type="button" class="btn-light wvt-btn' + (wvtState.showAll ? " active" : "")
      + '" data-onclick="wvtToggleAll()">كل الفروع</button>'
      + '<button type="button" class="btn-light wvt-btn" data-onclick="wvtRefresh()">تحديث</button>'
      + '<button type="button" class="btn-light wvt-btn" data-onclick="printWorkVolumeTrend()">طباعة</button>'
      + "</div></div></div>";

    if (reason) return head + shortStateHtml("مفيش مقارنة بعد", reason);

    const rows = wvtState.showAll ? data.branches : data.flagged;
    const scopeText = wvtState.showAll
      ? data.branches.length + " فرع"
      : data.flagged.length + " من " + data.branches.length + " فرع";
    const note = wvtState.showAll
      ? ""
      : (data.flagged.length ? "" : "مفيش فرع بعد أكتر من " + wvtState.threshold + "% — كله في نطاقه.");
    const table = rows.length
      ? '<div class="table-wrap"><table class="wvt-table">'
        + '<colgroup><col style="width:44%" /><col style="width:16%" /><col style="width:16%" /><col style="width:24%" /></colgroup>'
        + '<thead><tr><th>الفرع</th>'
        + '<th class="wvt-th-num">' + esc(monthText(data.comparisonMonth)) + "</th>"
        + '<th class="wvt-th-num">المتوسط</th><th class="wvt-th-num">الفرق</th></tr></thead>'
        + "<tbody>" + rows.map(rowHtml).join("") + "</tbody></table></div>"
      : '<p class="wvt-note wvt-note-pad">' + esc(note) + "</p>";

    return head
      + '<div class="card wvt-card">'
      + '<div class="wvt-card-head"><span>' + (wvtState.showAll ? "كل الفروع" : "الفروع اللي بعدت") + "</span>"
      + '<span class="wvt-count">' + esc(scopeText) + "</span></div>"
      + table
      + '<div class="wvt-foot">' + esc(metricLabel(data.metric)) + " · الحد " + data.threshold + "% · المتوسط = آخر "
      + data.baselineMonths + " شهور مكتملة قبل شهر المقارنة</div>"
      + "</div>";
  }

  /* ---------- الرسم ---------- */

  function render() {
    const host = document.getElementById("wvtBody");
    if (!host) return;
    if (currentScreen() !== "volume") return;
    if (!allowed()) { host.innerHTML = deniedHtml(); return; }
    if (!workVolumeState.loaded && !workVolumeState.loading) {
      try { workVolumeLoad(); } catch (e) { /* الشاشة بتقول إنها بتحمّل */ }
    }
    if (workVolumeState.error) { host.innerHTML = errorHtml(); return; }
    const rows = reportRows();
    if (workVolumeState.loading && !rows.length) { host.innerHTML = loadingHtml(); return; }

    const data = analyseRows(wvtState.metric, rows);
    if (wvtState.openBranch) {
      const branch = data.branches.filter(function (item) { return item.code === wvtState.openBranch; })[0];
      if (branch) { host.innerHTML = detailHtml(branch, data, rows); return; }
      wvtState.openBranch = "";
    }
    host.innerHTML = listHtml(data);
  }

  /* ---------- التفاصيل ---------- */

  function statBox(title, item) {
    const value = item.value === null ? "—" : num(item.value);
    const avg = item.avg === null ? "—" : num(Math.round(item.avg));
    return '<div class="wvt-stat">'
      + '<div class="wvt-stat-title">' + esc(title) + "</div>"
      + '<div class="wvt-stat-row"><span class="wvt-stat-value" dir="ltr">' + esc(value) + "</span>"
      + '<span class="wvt-pct ' + diffClass(item.diff) + '" dir="ltr">' + (item.diff === null ? "" : esc(arrowPct(item.diff))) + "</span></div>"
      + '<div class="wvt-stat-sub">المتوسط <span dir="ltr">' + esc(avg) + "</span> · "
      + (item.baselineCount ? item.baselineCount + " شهور" : "مفيش أساس") + "</div>"
      + "</div>";
  }

  function blocksLine(item) {
    if (!item.blocks || item.blocks.diff === null) return "";
    return '<div class="wvt-blocks">آخر ' + (item.blocks.size || 3) + " شهور: "
      + '<span dir="ltr">' + num(Math.round(item.blocks.recentAvg)) + "</span> مقابل "
      + '<span dir="ltr">' + num(Math.round(item.blocks.previousAvg)) + "</span> في اللي قبلهم — "
      + '<span class="wvt-pct ' + diffClass(item.blocks.diff) + '" dir="ltr">' + esc(arrowPct(item.blocks.diff)) + "</span></div>";
  }

  function monthsTable(branch, metric) {
    const avg = branch.avg;
    const rows = branch.series.slice().reverse().map(function (item) {
      const value = metric === "ajel" ? item.ajel : item.cash;
      const diff = (avg && avg > 0 && !item.inProgress) ? window.AlfaWorkVolumeTrend.diffPct(value, avg) : null;
      const flagged = diff !== null && Math.abs(diff) >= wvtState.threshold;
      return '<tr' + (flagged ? ' class="wvt-flagged"' : "") + ">"
        + "<td>" + esc(monthText(item.month))
        + (item.inProgress ? ' <span class="wvt-tag">لسه</span>' : "") + "</td>"
        + '<td class="wvt-num" dir="ltr">' + num(item.cash) + "</td>"
        + '<td class="wvt-num" dir="ltr">' + num(item.ajel) + "</td>"
        + '<td class="wvt-num" dir="ltr">' + num(item.total) + "</td>"
        + '<td class="wvt-num ' + (flagged ? diffClass(diff) : "") + '" dir="ltr">'
        + (diff === null ? "—" : esc(pctText(diff))) + "</td>"
        + '<td class="wvt-num" dir="ltr">' + num(item.days) + "</td></tr>";
    }).join("");
    return '<div class="table-wrap"><table class="wvt-table">'
      + '<colgroup><col style="width:20%" /><col style="width:16%" /><col style="width:16%" />'
      + '<col style="width:16%" /><col style="width:18%" /><col style="width:14%" /></colgroup>'
      + '<thead><tr><th>الشهر</th><th class="wvt-th-num">نقدي</th><th class="wvt-th-num">آجل</th>'
      + '<th class="wvt-th-num">الإجمالي</th><th class="wvt-th-num">الفرق</th><th class="wvt-th-num">أيام</th></tr></thead>'
      + "<tbody>" + rows + "</tbody></table></div>";
  }

  function branchOf(data, code) {
    return data.branches.filter(function (item) { return item.code === code; })[0] || null;
  }

  function detailHtml(branch, data, rows) {
    /* الشاشة بتقارن النوعين مع بعض في التفاصيل، فبنحسب التاني مرة واحدة بس */
    const cashData = wvtState.metric === "cash" ? data : analyseRows("cash", rows);
    const ajelData = wvtState.metric === "ajel" ? data : analyseRows("ajel", rows);
    const cashBranch = branchOf(cashData, branch.code) || branch;
    const ajelBranch = branchOf(ajelData, branch.code) || branch;

    const chart = window.AlfaWorkVolumeTrendChart.build(branch.series, {
      metric: wvtState.metric, avg: branch.avg, threshold: wvtState.threshold
    });

    return '<div class="card wvt-card">'
      + '<div class="wvt-detail-head">'
      + '<button type="button" class="btn-light wvt-btn" id="wvtBackBtn" data-onclick="wvtBack()">رجوع</button>'
      + '<div class="wvt-detail-title"><span class="wvt-h1">' + esc(branch.name) + '</span>'
      + '<span class="wvt-branch-code">' + esc(branch.code) + "</span></div>"
      + '<div class="wvt-tools">' + segmentedMetric()
      + '<button type="button" class="btn-light wvt-btn" data-onclick="printWorkVolumeTrend()">طباعة</button></div>'
      + "</div>"
      + '<div class="wvt-stats">'
      + statBox("النقدي — " + monthText(cashData.comparisonMonth), cashBranch)
      + statBox("الآجل — " + monthText(ajelData.comparisonMonth), ajelBranch)
      + "</div>"
      + blocksLine(branch)
      + "</div>"
      + '<div class="card wvt-card">'
      + '<div class="wvt-card-head"><span>حجم العمل شهريًا — ' + esc(metricLabel(wvtState.metric)) + "</span>"
      + '<span class="wvt-count">الخط المتقطع = المتوسط · المنطقة الفاتحة = نطاق ±' + wvtState.threshold + "%</span></div>"
      + '<div class="wvt-chart-wrap">' + chart + "</div>"
      + "</div>"
      + '<div class="card wvt-card">'
      + '<div class="wvt-card-head"><span>شهور الفرع</span><span class="wvt-count">' + branch.series.length + " شهر</span></div>"
      + monthsTable(branch, wvtState.metric)
      + '<div class="wvt-foot">الفرق محسوب على ' + esc(metricLabel(wvtState.metric)) + ' مقابل متوسط الفرع. '
      + "الشهر اللي لسه مكتملش مش داخل في المتوسط ولا في الفرق.</div>"
      + "</div>";
  }

  /* ---------- أوامر الشاشة ---------- */

  function persist() {
    try {
      window.AlfaPreferences.write(PREF_METRIC, wvtState.metric);
      window.AlfaPreferences.write(PREF_THRESHOLD, String(wvtState.threshold));
      window.AlfaPreferences.write(PREF_SHOW_ALL, wvtState.showAll ? "1" : "0");
    } catch (e) { /* التفضيلات مش شرط */ }
  }

  window.wvtSetMetric = guard(function (metric) {
    wvtState.metric = String(metric) === "ajel" ? "ajel" : "cash";
    persist();
    render();
  });

  window.wvtSetThreshold = guard(function (value) {
    const next = Number(value);
    wvtState.threshold = THRESHOLDS.indexOf(next) !== -1 ? next : 30;
    persist();
    render();
  });

  window.wvtToggleAll = guard(function () {
    wvtState.showAll = !wvtState.showAll;
    persist();
    render();
  });

  window.wvtRefresh = guard(function () {
    try { workVolumeLoad(true); } catch (e) { /* بيتحاول تاني مع كل رسم */ }
    render();
  });

  window.wvtOpen = guard(function (code) {
    const wanted = String(code || "");
    if (!wanted) return;
    wvtState.openBranch = wanted;
    render();
    const back = document.getElementById("wvtBackBtn");
    if (back) { try { back.focus({ preventScroll: true }); } catch (e) { try { back.focus(); } catch (e2) {} } }
    const host = document.getElementById("wvtBody");
    if (host) { try { host.scrollIntoView({ block: "start" }); } catch (e) {} }
  });

  window.wvtBack = guard(function () {
    const previous = wvtState.openBranch;
    wvtState.openBranch = "";
    render();
    if (!previous) return;
    const row = document.querySelector('#screen-volume [data-branch="' + previous + '"]');
    if (row) { try { row.focus({ preventScroll: true }); } catch (e) { try { row.focus(); } catch (e2) {} } }
  });

  /* Esc بيرجّع من التفاصيل للقايمة — الشاشة بس */
  document.addEventListener("keydown", guard(function (event) {
    if (!event || event.key !== "Escape") return;
    if (currentScreen() !== "volume" || !wvtState.openBranch) return;
    event.preventDefault();
    window.wvtBack();
  }));

  /* ---------- الطباعة ---------- */

  function printRows(data, rows) {
    return rows.map(function (item) {
      return "<tr>"
        + "<td>" + esc(item.name) + ' <span class="muted">' + esc(item.code) + "</span></td>"
        + '<td class="n">' + (item.value === null ? "بدون بيانات" : num(item.value)) + "</td>"
        + '<td class="n">' + (item.avg === null ? "—" : num(Math.round(item.avg))) + "</td>"
        + '<td class="n">' + (item.diff === null ? "—" : arrowPct(item.diff)) + "</td>"
        + '<td class="n">' + ((item.blocks && item.blocks.diff !== null) ? arrowPct(item.blocks.diff) : "—") + "</td>"
        + "</tr>";
    }).join("");
  }

  function printWindowHtml(title, meta, bodyHtml) {
    const appTitle = (root.state && root.state.ui && root.state.ui.appTitle) || "نظام استلام ومتابعة التحويلات";
    return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8" />'
      + "<title>" + esc(title) + "</title>"
      + '<link rel="stylesheet" href="vendor/fonts.css" />'
      + "<style>"
      + "*{box-sizing:border-box;font-family:'Cairo',sans-serif;}"
      + "body{margin:14px;color:#0f172a;background:#fff;direction:rtl;}"
      + ".head{border-bottom:2px solid #0f4c81;padding-bottom:6px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;}"
      + ".head h1{font-size:16px;color:#0f4c81;margin:0 0 3px;}"
      + ".meta{font-size:10.5px;color:#334155;font-weight:700;line-height:1.6;}"
      + "@page{size:A4;margin:10mm;}"
      + "table{width:100%;border-collapse:collapse;font-size:10.5px;table-layout:fixed;}"
      + "th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:right;word-break:break-word;}"
      + "th{background:#f1f5f9;font-weight:800;}"
      + "tbody tr:nth-child(even) td{background:#f8fafc;}"
      + ".n{font-variant-numeric:tabular-nums;direction:ltr;text-align:right;}"
      + ".muted{color:#94a3b8;font-weight:400;}"
      + ".wvt-up{color:#b42318;}.wvt-down{color:#334e68;}.wvt-flat{color:#64748b;}"
      + ".wvt-tag{font-size:9px;background:#e2e8f0;color:#334155;border-radius:5px;padding:0 4px;}"
      + "tr{break-inside:avoid;page-break-inside:avoid;}"
      + ".chart{color:#0f172a;margin:10px 0 14px;}"
      + ".chart svg{width:100%;height:auto;}"
      + ".stats{display:flex;gap:10px;margin:0 0 10px;flex-wrap:wrap;}"
      + ".stat{flex:1 1 200px;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;}"
      + ".stat b{display:block;font-size:16px;color:#0f4c81;}"
      + ".stat span{font-size:10.5px;color:#475569;}"
      + "@media print{body{margin:0;}.print-actions{display:none;}}"
      + ".print-actions{margin-bottom:12px;}"
      + ".print-btn{background:#0f4c81;color:#fff;border:none;padding:8px 16px;border-radius:6px;font-weight:700;cursor:pointer;}"
      + "</style></head><body>"
      + '<div class="print-actions"><button type="button" class="print-btn" id="wvtPrintBtn">طباعة / حفظ PDF</button></div>'
      + '<div class="head"><div><h1>' + esc(title) + "</h1>"
      + '<div class="meta">' + esc(appTitle) + "</div></div>"
      + '<div class="meta">' + meta.map(function (line) { return esc(line); }).join("<br />") + "</div></div>"
      + bodyHtml
      + "</body></html>";
  }

  window.printWorkVolumeTrend = guard(function () {
    if (!allowed()) return;
    const rows = reportRows();
    if (!rows.length) { try { showToast("مفيش بيانات للطباعة"); } catch (e) {} return; }
    const data = analyseRows(wvtState.metric, rows);
    const open = wvtState.openBranch
      ? data.branches.filter(function (item) { return item.code === wvtState.openBranch; })[0]
      : null;
    const stamp = (typeof formatTimestamp === "function") ? formatTimestamp(new Date().toISOString()) : "";
    const win = window.open("", "_blank", "width=1000,height=760");
    if (!win) { try { showToast("يرجى السماح بالنوافذ المنبثقة (Pop-ups) للطباعة"); } catch (e) {} return; }

    if (open) {
      const chart = window.AlfaWorkVolumeTrendChart.build(open.series, {
        metric: wvtState.metric, avg: open.avg, threshold: wvtState.threshold
      });
      const table = monthsTable(open, wvtState.metric)
        .replace(/class="wvt-num/g, 'class="n')
        .replace(/class="wvt-flagged"/g, 'style="background:#fef2f2"');
      const stats = '<div class="stats">'
        + '<div class="stat"><b>' + (open.value === null ? "—" : num(open.value)) + "</b><span>"
        + esc(metricLabel(wvtState.metric)) + " — " + esc(monthText(data.comparisonMonth)) + "</span></div>"
        + '<div class="stat"><b>' + (open.avg === null ? "—" : num(Math.round(open.avg))) + "</b><span>المتوسط ("
        + open.baselineCount + " شهور)</span></div>"
        + '<div class="stat"><b>' + (open.diff === null ? "—" : arrowPct(open.diff))
        + "</b><span>الفرق عن المتوسط</span></div></div>";
      const body = stats + '<div class="chart">' + chart + "</div>" + table;
      win.document.open();
      win.document.write(printWindowHtml("تغيّر حجم العمل — " + open.name, [
        "الفرع: " + open.code,
        "المقارنة: " + monthText(data.comparisonMonth),
        "الحد: " + wvtState.threshold + "%",
        stamp
      ], body));
    } else {
      const rows = wvtState.showAll ? data.branches : data.flagged;
      const body = '<table><colgroup><col style="width:40%" /><col style="width:15%" /><col style="width:15%" />'
        + '<col style="width:15%" /><col style="width:15%" /></colgroup><thead><tr><th>الفرع</th>'
        + '<th>' + esc(monthText(data.comparisonMonth)) + "</th><th>المتوسط</th><th>الفرق</th><th>3 شهور</th>"
        + "</tr></thead><tbody>" + printRows(data, rows) + "</tbody></table>";
      win.document.open();
      win.document.write(printWindowHtml("تغيّر حجم العمل — الفروع", [
        "المقارنة: " + monthText(data.comparisonMonth),
        metricLabel(wvtState.metric) + " · الحد " + wvtState.threshold + "%",
        rows.length + " فرع",
        stamp
      ], body));
    }
    win.document.close();
    /* ربط الزرار من الكود: CSP بيمنع onclick المضمّن، والنافذة الجديدة مفيهاش
       مشغّل data-onclick بتاع البرنامج. */
    try {
      const printBtn = win.document.getElementById("wvtPrintBtn");
      if (printBtn) printBtn.addEventListener("click", function () { try { win.print(); } catch (e) {} });
    } catch (e) {}
    setTimeout(function () { try { win.focus(); win.print(); } catch (e) {} }, 250);
  });

  /* الشاشة بترسم مع كل رسمة للبرنامج، وبس وهي مفتوحة */
  window.renderWorkVolumeTrend = function () {
    /* الخروج من الشاشة بيرجّعها للقايمة، فالرجوع ليها يبدأ من الأول */
    if (currentScreen() !== "volume") { wvtState.openBranch = ""; return; }
    try { render(); } catch (e) { console.error("[ALFA_WVT_RENDER_FAILED]", e); }
  };
})(window);
