/* Database read adapter for branch work counts; no UI or global state. */
(function (w) {
  'use strict';
  function create(options) {
    const db = options.db;
    const table = options.table;
    const maxRows = options.maxRows;
    /* v232 — العمودين الجداد (report_month / upload_day). لو سكربت 18 لسه
       ما اتشغّلش، القراءة بترجع للعمود القديم بدل ما التقرير كله يقع. */
    const COLUMNS = "id,branch_code,work_day,cash_count,ajel_count,file_name,report_month,upload_day";
    const LEGACY_COLUMNS = "id,branch_code,work_day,cash_count,ajel_count,file_name";
    function missingColumn(error) {
      const text = String((error && (error.message || error.details)) || error || "");
      return /column .* does not exist|PGRST204|42703/i.test(text);
    }
    function page(columns, from) {
      return db.from(table)
        .select(columns)
        .order("work_day", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + 999);
    }
    async function loadRows() {
      const out = [];
      let legacy = false;
      const pageSize = 1000;
      for (let from = 0; from < maxRows; from += pageSize) {
        let res = await page(legacy ? LEGACY_COLUMNS : COLUMNS, from);
        if (!legacy && res && res.error && missingColumn(res.error)) {
          legacy = true;
          res = await page(LEGACY_COLUMNS, from);
        }
        if (res.error) throw res.error;
        const batch = res.data || [];
        batch.forEach(function (r) { out.push(r); });
        if (batch.length < pageSize) break;
      }
      return { rows: out, legacy: legacy };
    }
    return Object.freeze({ loadRows: loadRows });
  }
  w.AlfaWorkVolumeRepository = Object.freeze({ create: create });
})(window);
