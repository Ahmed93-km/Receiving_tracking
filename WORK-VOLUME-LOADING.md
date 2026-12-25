# Work volume loading separation

- js/work-volume-repository.js exposes create({db,table,maxRows}).loadRows().
- It owns paginated SELECT (1000 rows/page), ordering, and propagates DB errors.
- js/05-main-app.js still controls loading flags, cached rows, error display, and renderReports(); this preserves existing UI behavior.
- No SQL, tables, permissions, filters, or endpoints changed.
- Syntax checks and mocked repository test passed; browser and Supabase runtime tests not performed.
