// Work-volume view data and branch filter helpers. No DOM, database, or permissions.
(function (root) {
  'use strict';
  function create(deps) {
    const getBranches = deps.getBranches;
    const formatBranch = deps.formatBranch;
    function branchName(code) {
      const branches = getBranches();
      const list = Array.isArray(branches) ? branches : [];
      const b = list.find(function (x) { return String(x.code) === String(code); });
      const name = b ? String(b.name || "").trim() : "";
      return name || (code ? "غير معروف" : "-");
    }
    function branchLabel(code) {
      const padded = formatBranch(code);
      return padded + " — " + branchName(code);
    }
    function reportRows(rows) {
      return (rows || []).map(function (r) {
        const code = String(r.branch_code || "");
        const day = String(r.work_day || "").slice(0, 10);
        return {
          branchCode: code, branchName: branchName(code), day: day,
          cash: Number(r.cash_count || 0) || 0,
          ajel: Number(r.ajel_count || 0) || 0,
          reportMonth: String(r.report_month || ""),
          uploadDay: String(r.upload_day || "").slice(0, 10),
          fileName: String(r.file_name || ""),
          createdAt: day ? (day + "T12:00:00+02:00") : "",
          archived: false
        };
      });
    }
    function branchOptions(rows) {
      const seen = Object.create(null);
      const list = [];
      (rows || []).forEach(function (r) {
        const code = String(r.branch_code || "");
        if (!code || seen[code]) return;
        seen[code] = true;
        list.push({ code: code, label: branchLabel(code) });
      });
      list.sort(function (a, b) { return Number(a.code) - Number(b.code); });
      return list;
    }
    function filterRows(rows, branchFilter) {
      const selected = String(branchFilter || "");
      return selected ? (rows || []).filter(function (r) { return String(r.branchCode) === selected; }) : (rows || []);
    }
    return { branchName, branchLabel, reportRows, branchOptions, filterRows };
  }
  root.AlfaWorkVolumeViewModel = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
