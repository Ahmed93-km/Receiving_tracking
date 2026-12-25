# Work volume queue safety patch

## Confirmed defects
1. Previous queue writer silently retained only last 2000 entries, potentially dropping older unsent work.
2. Previous successful flush cleared the entire queue, potentially dropping entries added while the RPC was in flight.
3. Errors in workVolumeSend and workVolumeRecordReport are swallowed; a timed-out RPC may already have committed. Client-only changes cannot guarantee exactly-once delivery.
4. Existing deduplication uses fingerprint locally; server must enforce idempotency and correct access controls.

## Changed
- Queue write no longer truncates to last 2000; reports storage failure to console (and best-effort diagnostics if compatible).
- After a successful RPC, flush removes only fingerprint entries present in the sent snapshot, retaining newly added different entries.
- No SQL, schema, RPC name, UI, or network endpoint changes.

## Remaining risks and tests
- A queue write may fail due to quota; original data already in localStorage is not removed, but newly attempted rows might not persist. This must be surfaced in UI before production.
- Concurrent flushes, duplicate fingerprint events, and timeout-after-commit require test with a real database and server-side idempotency.
- Current queue is per browser/device and not centrally recoverable.
- Never use this as production-ready without browser and Supabase test on test data.
