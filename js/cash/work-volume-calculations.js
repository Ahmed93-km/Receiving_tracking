/* Work volume calculations: no direct database or DOM access. */
(function (w) {
  'use strict';
  function create(deps) {
    const cashParseExcluded = deps.parseExcluded;
    const cashDigits = deps.digits;
    const todayCairoStr = deps.today;
    const workVolumeBranchOf = deps.branchOf;
    const workVolumeIsExcluded = deps.isExcluded;
    const workVolumeHash = deps.hash;
    const workVolumeReportBranchOf = deps.reportBranchOf;
    /* v231 — بترجّع الصفوف ومعاها إحصاء صغير (عدد الأكواد، المستثنى، اللي
       فرعه مش مقروء) عشان الشاشة تقدر تقول سبب عدم التسجيل بدل ما تسكت. */
    function workVolumeCountsOfReportDetailed(report, fileName) {
      const stats = { codes: 0, excluded: 0, noBranch: 0, reportBranch: "" };
      if (!report || !Array.isArray(report.codes)) return { rows: [], stats: stats };
      try { cashParseExcluded(); } catch (e) {}
      /* v231 — فرع الملف نفسه. الكود اللي فرعه مش مقروء من أرقامه (زي
         252612128357) كان بيتشال من العد كله، ولو ده كل أكواد الملف كان
         مفيش أي صف يتسجل وبدون أي رسالة. دلوقتي بيرجع لفرع التقرير. */
      const reportBranch = String((typeof workVolumeReportBranchOf === "function"
        ? workVolumeReportBranchOf(report)
        : "") || "");
      stats.reportBranch = reportBranch;
      const dayOf = Object.create(null);
      (report.rows || []).forEach(function (r) {
        const k = cashDigits(r.accNo || "");
        if (k && !dayOf[k] && r.day) dayOf[k] = String(r.day).slice(0, 10);
      });
      const fallbackDay = (report.dayMin && report.dayMin.iso)
        ? String(report.dayMin.iso).slice(0, 10)
        : ((report.dayMax && report.dayMax.iso) ? String(report.dayMax.iso).slice(0, 10) : todayCairoStr());
      const buckets = Object.create(null);
      const bump = function (code, kind) {
        const digits = cashDigits(code);
        if (!digits) return;
        const br = workVolumeBranchOf(code) || reportBranch;
        if (!br) { stats.noBranch += 1; return; }
        const day = dayOf[digits] || fallbackDay;
        const key = br + "|" + day;
        const b = buckets[key] || (buckets[key] = { branch: br, day: day, cash: 0, ajel: 0, codes: [] });
        if (kind === "ajel") b.ajel += 1; else b.cash += 1;
        b.codes.push(digits + (kind === "ajel" ? "a" : "c"));
      };
      (report.codes || []).forEach(function (code) {
        stats.codes += 1;
        if (workVolumeIsExcluded(report, code)) { stats.excluded += 1; return; }
        bump(code, "cash");
      });
      (report.ajelCodes || []).forEach(function (code) {
        stats.codes += 1;
        if (workVolumeIsExcluded(report, code)) { stats.excluded += 1; return; }
        bump(code, "ajel");
      });
      const rows = Object.keys(buckets).map(function (k) {
        const b = buckets[k];
        const sig = b.codes.slice().sort().join(",");
        return {
          branch_code: b.branch,
          work_day: b.day,
          cash_count: b.cash,
          ajel_count: b.ajel,
          file_name: String(fileName || "").slice(0, 200),
          fingerprint: "wv1|" + b.branch + "|" + b.day + "|" + workVolumeHash(sig) + "|" + sig.length
        };
      }).filter(function (r) { return (r.cash_count + r.ajel_count) > 0; });
      return { rows: rows, stats: stats };
    }

    function workVolumeCountsOfReport(report, fileName) {
      return workVolumeCountsOfReportDetailed(report, fileName).rows;
    }

    function workVolumeAggregate(rows) {
      const map = Object.create(null);
      (rows || []).forEach(function (r) {
        const key = r.branchCode || "-";
        const g = map[key] || (map[key] = { branchCode: key, branchName: r.branchName || key, cash: 0, ajel: 0, days: Object.create(null) });
        g.cash += Number(r.cash || 0);
        g.ajel += Number(r.ajel || 0);
        if (r.day) g.days[r.day] = true;
      });
      const list = Object.keys(map).map(function (k) {
        const g = map[k];
        const days = Object.keys(g.days).length;
        const total = g.cash + g.ajel;
        return {
          branchCode: g.branchCode,
          branchName: g.branchName,
          cash: g.cash,
          ajel: g.ajel,
          total: total,
          days: days,
          avg: days ? Math.round((total / days) * 10) / 10 : 0
        };
      });
      list.sort(function (a, b) {
        return (b.total - a.total) || String(a.branchCode).localeCompare(String(b.branchCode));
      });
      return list;
    }
    return Object.freeze({
      countsOfReport: workVolumeCountsOfReport,
      countsOfReportDetailed: workVolumeCountsOfReportDetailed,
      aggregate: workVolumeAggregate
    });
  }
  w.AlfaWorkVolumeCalculations = Object.freeze({ create: create });
})(window);
