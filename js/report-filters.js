// General report filtering pipeline; no DOM or database access.
(function (root) {
  'use strict';
    function filter(options) {
      const {reportKey, spec, showArchived, searchText, codeMonthValue, statusValue, withinPeriod, statusKey, statusLabel, rowCodeMonth, missingMonth, ownOnly} = options;
      const q = searchText.toLowerCase();
      const matchesSearch = (r) => !q || spec.haystack(r).map((v) => String(v == null ? "" : v)).join(" ").toLowerCase().indexOf(q) !== -1;
      const inScope = spec.source;
      const base = showArchived ? inScope : inScope.filter((r) => !r.archived);
      const codeMonth = reportKey === "r_workvolume" ? "" : codeMonthValue;
      const monthsMatch = r => !codeMonth || rowCodeMonth(r) === codeMonth;
      const inMonth = base.filter(monthsMatch);
      const inPeriod = inMonth.filter((r) => withinPeriod(r.createdAt));
      const inStatus = statusValue ? inPeriod.filter((r) => statusKey(reportKey, r) === statusValue) : inPeriod;
      const matched = inStatus.filter(matchesSearch);
      const archivedExcluded = showArchived ? 0
        : inScope.filter((r) => r.archived && monthsMatch(r) && withinPeriod(r.createdAt) && (!statusValue || statusKey(reportKey, r) === statusValue) && matchesSearch(r)).length;
      return {
        rows: matched,
        stats: {
          inScope: inScope.length,
          base: base.length,
          inPeriod: inPeriod.length,
          matched: matched.length,
          codeMonth,
          inMonth: inMonth.length,
          outsideCodeMonth: base.length - inMonth.length,
          missingCodeMonth: base.filter(r => rowCodeMonth(r) === missingMonth).length,
          outsidePeriod: inMonth.length - inPeriod.length,
          outsideStatus: inPeriod.length - inStatus.length,
          outsideSearch: inStatus.length - matched.length,
          statusLabel: statusValue ? statusLabel(reportKey, statusValue) : "",
          archivedExcluded: archivedExcluded,
          showArchived: showArchived,
          query: searchText,
          ownOnly: ownOnly
        }
      };
    }

  root.AlfaReportFilters = Object.freeze({ filter });
})(typeof window !== 'undefined' ? window : globalThis);
