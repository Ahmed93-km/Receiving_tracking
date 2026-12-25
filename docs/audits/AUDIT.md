# Alfa v215 | Review before PostgreSQL atomic transactions

## Status
**TEST BUILD. Not production-ready.** Reviewed original v215 JS/HTML, previous phase ZIPs, and the latest cumulative package. No database writes or PostgreSQL schema changes were made.

## Findings, prioritized

### Critical
1. **Partial commit risk:** status-edit branches for `pending_relations` and `accepted_exception` can update the transfer before writing `relations_cases` or `transfer_exceptions`. A failure of the second operation can leave mismatched records. The UI may have already rendered the new status.
2. **No reliable rollback:** client-side compensating delete/update cannot guarantee correctness after a timeout or concurrent edit. Requires a server-side PostgreSQL transaction/RPC with permission checks, idempotency key and failure-injection tests.
3. **Uncertain commit/readback:** `dbInsert(...).select('id')` and write helpers can fail to confirm a write; do not blindly retry. Verify by stable business key before repair.

### High
4. **Write queue error masking:** some related-record `catch` blocks show an issue then `return`, so the queue treats the job as completed. Diagnostics flag these paths, but the queue still lacks typed result states (`committed`, `partial`, `failed`, `unknown`).
5. **Screen notifications are incomplete:** selected workflows emit events, but many direct state mutations do not. `stateStore.update()` preserves mutable state and has no rollback or persistence.
6. **Not independent screen modules:** `src/screens/*.js.src` in the earlier package are grouped source fragments, not browser modules. The ES-module foundation covers only Codes, Reports and Core; the running main app remains coupled.
7. **External dependencies absent from ZIP:** `config.js`, `vendor/` JS/CSS/fonts, `app.css` and `templates/` must be provided. Preflight now detects missing loaded assets/dependencies, but cannot validate their implementation.

### Medium
8. **Browser-only diagnostics:** last 100 records live in memory and disappear on refresh; JSON export is manual. There is no centralized server log, trace correlation with PostgreSQL, or persistent incident store.
9. **Global errors:** `error` and `unhandledrejection` are caught generically, without raw stack/message for privacy. Precise root cause still requires controlled server logs and reproducible tests.
10. **Potential redundant rendering:** the original code has repeated `renderAll()` calls in some branches; the notification revision guard suppresses some, not all, duplicate work.

## New runtime diagnostics
- `js/preflight.js` loads before vendor JS and captures failed script, CSS and image resource loads.
- After DOMContentLoaded, checks XLSX, Supabase client, JsBarcode, config, AlfaCodes, AlfaReport, AlfaCore, AlfaState and diagnostics presence; reports absent stylesheet objects.
- `js/diagnostics.js` reports JS runtime errors, unhandled promises, write queue errors and related-record partial saves with reference IDs, stage and sanitized error code.
- No raw patient, barcode, credentials, URL or error message in exported diagnostics. No automatic upload.

## Required before atomic transaction work
1. Supply complete vendor/config/CSS/templates assets and isolated test DB; do not use production data.
2. Reproduce normal success, related-record insert failure, timeout after commit, RLS denial, duplicate submit, and concurrent edits.
3. Define server RPC: transfer status + related case in ONE transaction; return a single typed result with operation ID, idempotency key and authoritative record IDs.
4. Test permissions and rollback on both relations and exception flows, then update frontend to call RPC instead of separate writes.
5. Re-test receiving, errors, cash review, archive, reports, exports and user permissions end-to-end.

## Checks performed
- Node syntax checks for all packaged local JS.
- Static script ordering and presence checks.
- Diagnostics unit test and shared-state tests.
- No browser render, real vendor/config load, database integration or transactional rollback test performed.
