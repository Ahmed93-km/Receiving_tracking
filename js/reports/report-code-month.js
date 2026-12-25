// Pure report code-month parsing and display labels.
(function (root) {
  'use strict';
    const NO_REPORT_CODE_MONTH = "missing";
    function reportRowCodeMonth(row) {
      const rawYear = String(row.codeYear ?? row.year ?? "").trim();
      const rawMonth = String(row.codeMonth ?? row.month ?? "").trim();
      if (!/^(?:[0-9]{1,2}|[0-9]{4})$/.test(rawYear) || !/^[0-9]{1,2}$/.test(rawMonth) || Number(rawMonth) < 1 || Number(rawMonth) > 12) return NO_REPORT_CODE_MONTH;
      const year = rawYear.length <= 2 ? 2000 + Number(rawYear) : Number(rawYear);
      if (year < 1000) return NO_REPORT_CODE_MONTH;
      return `${year}-${rawMonth.padStart(2, "0")}`;
    }

    function reportCodeMonthLabel(value) {
      if (value === NO_REPORT_CODE_MONTH) return "شهر الكود غير مسجّل";
      return value.replace(/^(\d{4})-(\d{2})$/, "$2 / $1");
    }

    root.AlfaReportCodeMonth = Object.freeze({
      MISSING: NO_REPORT_CODE_MONTH,
      rowCodeMonth: reportRowCodeMonth,
      label: reportCodeMonthLabel
    });
})(typeof window !== 'undefined' ? window : globalThis);
