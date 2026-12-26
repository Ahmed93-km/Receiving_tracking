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
    const workVolumePeriodOf = deps.periodOf;
    /* v231 — بترجّع الصفوف ومعاها إحصاء صغير (عدد الأكواد، المستثنى، اللي
       فرعه مش مقروء) عشان الشاشة تقدر تقول سبب عدم التسجيل بدل ما تسكت.
       v232 — كل صف بقى معاه تاريخين: report_month (شهر التقرير من فترة
       الأكواد) و upload_day (يوم الرفع بتوقيت القاهرة). */
    function workVolumeCountsOfReportDetailed(report, fileName, options) {
      const opts = options || {};
      const uploadDay = String(opts.uploadDay || todayCairoStr() || "");
      const stats = { codes: 0, excluded: 0, noBranch: 0, reportBranch: "", uploadDay: uploadDay, reportMonth: "" };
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
      const periodCounts = Object.create(null);
      const bump = function (code, kind) {
        const digits = cashDigits(code);
        if (!digits) return;
        const br = workVolumeBranchOf(code) || reportBranch;
        if (!br) { stats.noBranch += 1; return; }
        const period = String((typeof workVolumePeriodOf === "function" ? workVolumePeriodOf(code) : "") || "");
        if (period) periodCounts[period] = (periodCounts[period] || 0) + 1;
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
      /* v232 — شهر التقرير من فترة الأكواد (YYMM): الأكتر تكرارًا، ولو
         الأكواد مفيهاش فترة بيرجع فاضي (وبيتخزن NULL). */
      const periodKeys = Object.keys(periodCounts);
      let reportMonth = "";
      if (periodKeys.length) {
        periodKeys.sort(function (a, b) {
          return (periodCounts[b] - periodCounts[a]) || (a < b ? -1 : 1);
        });
        reportMonth = periodKeys[0];
      }
      const rows = Object.keys(buckets).map(function (k) {
        const b = buckets[k];
        const sig = b.codes.slice().sort().join(",");
        return {
          branch_code: b.branch,
          work_day: b.day,
          cash_count: b.cash,
          ajel_count: b.ajel,
          file_name: String(fileName || "").slice(0, 200),
          report_month: reportMonth || null,
          upload_day: uploadDay || null,
          /* v232 — البصمة بقت مربوطة بالتاريخين: نفس الملف في نفس اليوم
             مايتكررش، وفي يوم رفع تاني بيتسجل بتاريخه. الصفوف القديمة
             بتبصمة wv1 بتفضل زي ما هي. */
          fingerprint: "wv2|" + b.branch + "|" + (reportMonth || "-") + "|" + (uploadDay || "-")
            + "|" + workVolumeHash(sig) + "|" + sig.length
        };
      }).filter(function (r) { return (r.cash_count + r.ajel_count) > 0; });
      stats.reportMonth = reportMonth;
      return { rows: rows, stats: stats };
    }

    function workVolumeCountsOfReport(report, fileName, options) {
      return workVolumeCountsOfReportDetailed(report, fileName, options).rows;
    }

    function workVolumeAggregate(rows) {
      const map = Object.create(null);
      (rows || []).forEach(function (r) {
        const key = r.branchCode || "-";
        const g = map[key] || (map[key] = {
          branchCode: key, branchName: r.branchName || key, cash: 0, ajel: 0,
          days: Object.create(null), months: Object.create(null), uploads: Object.create(null)
        });
        g.cash += Number(r.cash || 0);
        g.ajel += Number(r.ajel || 0);
        if (r.day) g.days[r.day] = true;
        /* v232 — التواريخ للعرض: الأحدث + عدد الباقي */
        if (r.reportMonth) g.months[r.reportMonth] = true;
        if (r.uploadDay) g.uploads[r.uploadDay] = true;
      });
      const monthText = function (list) {
        if (!list.length) return "";
        const top = list[list.length - 1];
        return workVolumeMonthText(top) + (list.length > 1 ? " (+" + (list.length - 1) + ")" : "");
      };
      const dayText = function (list) {
        if (!list.length) return "";
        const top = list[list.length - 1];
        return workVolumeDayText(top) + (list.length > 1 ? " (+" + (list.length - 1) + ")" : "");
      };
      const list = Object.keys(map).map(function (k) {
        const g = map[k];
        const days = Object.keys(g.days).length;
        const months = Object.keys(g.months).sort();
        const uploads = Object.keys(g.uploads).sort();
        const total = g.cash + g.ajel;
        return {
          branchCode: g.branchCode,
          branchName: g.branchName,
          cash: g.cash,
          ajel: g.ajel,
          total: total,
          days: days,
          avg: days ? Math.round((total / days) * 10) / 10 : 0,
          reportMonth: months.length ? months[months.length - 1] : "",
          reportMonthCount: months.length,
          reportMonthText: monthText(months),
          uploadDay: uploads.length ? uploads[uploads.length - 1] : "",
          uploadDayCount: uploads.length,
          uploadDayText: dayText(uploads)
        };
      });
      list.sort(function (a, b) {
        return (b.total - a.total) || String(a.branchCode).localeCompare(String(b.branchCode));
      });
      return list;
    }
    /* v232 — شكل التاريخين على الشاشة: شهر 2026-12 → 12/2026، ويوم
       2026-12-26 → 26/12/2026. القيم الغريبة بتتعرض زي ما هي. */
    function workVolumeMonthText(value) {
      const m = String(value || "").match(/^(\d{4})-(\d{2})$/);
      return m ? (m[2] + "/" + m[1]) : String(value || "");
    }

    function workVolumeDayText(value) {
      const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
      return m ? (m[3] + "/" + m[2] + "/" + m[1]) : String(value || "");
    }

    return Object.freeze({
      countsOfReport: workVolumeCountsOfReport,
      countsOfReportDetailed: workVolumeCountsOfReportDetailed,
      aggregate: workVolumeAggregate,
      monthText: workVolumeMonthText,
      dayText: workVolumeDayText
    });
  }
  w.AlfaWorkVolumeCalculations = Object.freeze({ create: create });
})(window);
