/* Database read adapter for branch work counts; no UI or global state. */
(function (w) {
  'use strict';
  function create(options) {
    const db = options.db;
    const table = options.table;
    const maxRows = options.maxRows;
    async function loadRows() {
      const out = [];
      const pageSize = 1000;
      for (let from = 0; from < maxRows; from += pageSize) {
        const res = await db.from(table)
          .select("id,branch_code,work_day,cash_count,ajel_count,file_name")
          .order("work_day", { ascending: false })
          .order("id", { ascending: false })
          .range(from, from + pageSize - 1);
        if (res.error) throw res.error;
        const batch = res.data || [];
        batch.forEach(function (r) { out.push(r); });
        if (batch.length < pageSize) break;
      }
      return out;
    }
    return Object.freeze({ loadRows: loadRows });
  }
  w.AlfaWorkVolumeRepository = Object.freeze({ create: create });
})(window);
