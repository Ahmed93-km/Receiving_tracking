/* ===== v234 — تغيّر حجم العمل: حساب انحراف كل فرع عن متوسطه هو =====
   المبدأ: كل فرع بيتقارن بمتوسطه هو، مش بفرع تاني.
   - الشهر = مجموع صفوف الفرع في شهر التقرير (report_month)، ولو الصف قديم
     ومفيهوش report_month بناخد شهر work_day.
   - شهر المقارنة = آخر شهر مكتمل عند الفرع (الشهر الحالي بيتشال لأنه لسه
     مكتملش، ولو حسبناه كان كل فرع هيبان نازل).
   - المتوسط = متوسط لحد 6 شهور مكتملة قبل شهر المقارنة.
   - الفرق % = (الشهر - المتوسط) ÷ المتوسط.
   - لو الفرع عنده 6 شهور مكتملة أو أكتر، بنحسب كمان مقارنة بلوكات 3 شهور:
     آخر 3 شهور مقابل الـ3 اللي قبلهم.
   الملف ده حساب بس: مفيش DOM ولا قراءة قاعدة بيانات، عشان يتختبر لوحده. */
(function (root) {
  'use strict';

  const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

  /* شهر الصف: report_month لو موجود وصح، وإلا شهر work_day */
  function monthOfRow(row) {
    const reported = String((row && row.reportMonth) || "").trim();
    if (MONTH_RE.test(reported)) return reported;
    const day = String((row && row.day) || "").trim().slice(0, 7);
    return MONTH_RE.test(day) ? day : "";
  }

  /* 2026-11 → 11/2026 */
  function monthText(month) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
    return m ? (m[2] + "/" + m[1]) : String(month || "");
  }

  /* 2026-11 → 11/26 — للرسم البياني */
  function monthShort(month) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
    return m ? (m[2] + "/" + m[1].slice(2)) : String(month || "");
  }

  function addMonths(month, delta) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
    if (!m) return "";
    let year = Number(m[1]);
    let index = Number(m[2]) + Number(delta || 0);
    year += Math.floor((index - 1) / 12);
    index = ((((index - 1) % 12) + 12) % 12) + 1;
    return year + "-" + String(index).padStart(2, "0");
  }

  function round1(value) {
    return Math.round(Number(value || 0) * 10) / 10;
  }

  /* نسبة الفرق بعلامة عشرية واحدة، أو null لو مفيش أساس */
  function diffPct(value, base) {
    if (!(Number(base) > 0)) return null;
    if (value === null || value === undefined) return null;
    return round1(((Number(value) - Number(base)) / Number(base)) * 100);
  }

  /* فرع → شهر → { cash, ajel, أيام } */
  function buildSeries(rows) {
    const branches = new Map();
    (rows || []).forEach(function (row) {
      const code = String((row && row.branchCode) || "").trim();
      const month = monthOfRow(row);
      if (!code || !month) return;
      let branch = branches.get(code);
      if (!branch) {
        branch = { code: code, name: String((row && row.branchName) || code), months: new Map() };
        branches.set(code, branch);
      }
      let bucket = branch.months.get(month);
      if (!bucket) {
        bucket = { month: month, cash: 0, ajel: 0, days: new Set() };
        branch.months.set(month, bucket);
      }
      bucket.cash += Number((row && row.cash) || 0) || 0;
      bucket.ajel += Number((row && row.ajel) || 0) || 0;
      const day = String((row && row.day) || "").slice(0, 10);
      if (day) bucket.days.add(day);
    });
    return branches;
  }

  /* options: { metric: "cash"|"ajel", threshold, baselineMonths, blockMonths, today: "YYYY-MM-DD" } */
  function analyse(rows, options) {
    const opts = options || {};
    const metric = opts.metric === "ajel" ? "ajel" : "cash";
    const threshold = Math.max(1, Number(opts.threshold) || 30);
    const baselineMonths = Math.max(1, Number(opts.baselineMonths) || 6);
    const blockMonths = Math.max(2, Number(opts.blockMonths) || 3);
    const today = String(opts.today || "");
    const currentMonth = MONTH_RE.test(today.slice(0, 7)) ? today.slice(0, 7) : "";

    const byBranch = buildSeries(rows);
    const everyMonth = [];
    byBranch.forEach(function (branch) {
      branch.months.forEach(function (_bucket, month) {
        if (everyMonth.indexOf(month) === -1) everyMonth.push(month);
      });
    });
    everyMonth.sort();
    const completeMonths = everyMonth.filter(function (month) {
      return !currentMonth || month < currentMonth;
    });
    const comparisonMonth = completeMonths.length ? completeMonths[completeMonths.length - 1] : "";
    const currentMonthHasData = Boolean(currentMonth && everyMonth.indexOf(currentMonth) !== -1);

    const valueOf = function (bucket) { return metric === "ajel" ? bucket.ajel : bucket.cash; };

    const list = [];
    byBranch.forEach(function (branch) {
      const months = Array.from(branch.months.values()).sort(function (a, b) {
        return a.month < b.month ? -1 : (a.month > b.month ? 1 : 0);
      });
      const series = months.map(function (bucket) {
        return {
          month: bucket.month,
          cash: bucket.cash,
          ajel: bucket.ajel,
          total: bucket.cash + bucket.ajel,
          days: bucket.days.size,
          inProgress: Boolean(currentMonth && bucket.month === currentMonth)
        };
      });

      const comparison = comparisonMonth ? branch.months.get(comparisonMonth) : null;
      const value = comparison ? valueOf(comparison) : null;

      /* الأساس: الشهور المكتملة اللي قبل شهر المقارنة، من غير فجوات محسوبة صفر */
      const baseline = [];
      for (let step = 1; step <= baselineMonths; step += 1) {
        const month = addMonths(comparisonMonth, -step);
        const bucket = branch.months.get(month);
        if (bucket) baseline.push({ month: month, value: valueOf(bucket) });
      }
      const baseSum = baseline.reduce(function (sum, item) { return sum + item.value; }, 0);
      const avg = baseline.length ? round1(baseSum / baseline.length) : null;
      const diff = (value !== null && avg !== null) ? diffPct(value, avg) : null;

      let status = "ok";
      if (value === null) status = "nodata";
      else if (avg === null) status = "new";
      else if (!(avg > 0)) status = "noavg";

      /* مقارنة بلوكات 3 شهور — بتبان بس لما الفرع عنده تاريخ كفاية */
      let blocks = null;
      const branchComplete = completeMonths.filter(function (month) { return branch.months.has(month); });
      if (comparisonMonth && branchComplete.length >= blockMonths * 2) {
        const recent = [];
        const previous = [];
        for (let step = 0; step < blockMonths; step += 1) {
          const recentBucket = branch.months.get(addMonths(comparisonMonth, -step));
          if (recentBucket) recent.push(valueOf(recentBucket));
          const previousBucket = branch.months.get(addMonths(comparisonMonth, -blockMonths - step));
          if (previousBucket) previous.push(valueOf(previousBucket));
        }
        if (recent.length >= 2 && previous.length >= 2) {
          const recentAvg = recent.reduce(function (sum, v) { return sum + v; }, 0) / recent.length;
          const previousAvg = previous.reduce(function (sum, v) { return sum + v; }, 0) / previous.length;
          if (previousAvg > 0) {
            blocks = {
              size: blockMonths,
              months: recent.length + previous.length,
              recentAvg: round1(recentAvg),
              previousAvg: round1(previousAvg),
              diff: diffPct(recentAvg, previousAvg)
            };
          }
        }
      }

      list.push({
        code: branch.code,
        name: branch.name,
        value: value,
        avg: avg,
        diff: diff,
        status: status,
        flagged: diff !== null && Math.abs(diff) >= threshold,
        baselineCount: baseline.length,
        baseline: baseline,
        blocks: blocks,
        series: series
      });
    });

    const byDeviation = list.slice().sort(function (a, b) {
      const aKey = a.diff === null ? -1 : Math.abs(a.diff);
      const bKey = b.diff === null ? -1 : Math.abs(b.diff);
      if (bKey !== aKey) return bKey - aKey;
      return String(a.code).localeCompare(String(b.code), "en", { numeric: true });
    });

    return {
      metric: metric,
      threshold: threshold,
      baselineMonths: baselineMonths,
      blockMonths: blockMonths,
      comparisonMonth: comparisonMonth,
      completeMonths: completeMonths,
      monthsCount: completeMonths.length,
      currentMonth: currentMonth,
      currentMonthHasData: currentMonthHasData,
      branches: byDeviation,
      flagged: byDeviation.filter(function (item) { return item.flagged; }),
      withoutData: byDeviation.filter(function (item) { return item.status === "nodata"; }),
      fresh: byDeviation.filter(function (item) { return item.status === "new"; }),
      hasData: list.length > 0
    };
  }

  root.AlfaWorkVolumeTrend = Object.freeze({
    monthOfRow: monthOfRow,
    monthText: monthText,
    monthShort: monthShort,
    addMonths: addMonths,
    diffPct: diffPct,
    buildSeries: buildSeries,
    analyse: analyse
  });
})(typeof window !== 'undefined' ? window : globalThis);
