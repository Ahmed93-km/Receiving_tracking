# Work volume calculations module

- New js/work-volume-calculations.js exposes create(deps), returning countsOfReport(report,fileName) and aggregate(rows).
- Dependencies injected explicitly: parseExcluded, digits, today, branchOf, isExcluded, hash.
- The original calculation logic was moved unchanged. Main application keeps aliases for existing callers.
- SQL, database operations, user permissions, screen markup and external endpoints unchanged.
- Existing work-volume-service.js remains responsible for queue and RPC.
- Syntax checks and standalone calculation tests passed. Browser/Supabase integration not tested.
