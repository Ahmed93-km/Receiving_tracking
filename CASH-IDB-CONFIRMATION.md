# Cash decision IndexedDB confirmation

- cashDecide now awaits cashPersistDecisions before logging review activity, rendering success, or showing success toast.
- cashPersistDecisions returns true on successful IndexedDB write and false on failure (console marker ALFA_CASH_IDB_PERSIST_FAILED).
- On failure, the previous decision is restored in memory and a failure toast is shown; no success toast.
- cashOneDecide advances preview only after a confirmed write.
- TrialDecisions wrapper awaits the result and logs only when true.

## Limitations
- This confirms a local IndexedDB write, NOT a Supabase/server save.
- Other call sites may invoke cashDecide without awaiting; they rely on cashDecide itself to render after save.
- Concurrency and rollback with multiple rapid clicks are not comprehensively tested.
- No SQL or schema changes. Run browser tests for approve/reject, IndexedDB blocked/quota failure, navigation, and refresh before deployment.
