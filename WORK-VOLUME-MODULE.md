# Work volume service extraction

- New js/work-volume-service.js: create({sb,rpcName,queueKey,storage}) returns queueRead, queueWrite, queuePush, send, flushQueue.
- The exact existing queue/RPC code was moved into this factory with dependency injection. The main application keeps aliases, so callers and UI are unchanged.
- index.html loads the service before 05-main-app.js.
- Work volume aggregation, authorization checks, reporting and rendering remain in 05-main-app.js and still require a later separation.
- No SQL, tables, RPC names, permissions or endpoint changes.
- Static syntax tests passed. Actual browser and Supabase operation not tested. Keep the prior working build for rollback.
