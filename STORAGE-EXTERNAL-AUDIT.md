# Alfa v215 storage and external dependency audit

## Implemented in this package
- New js/preferences-store.js with a small explicit interface: read(key, fallback), write(key, value), remove(key). It handles unavailable localStorage safely.
- Language preference in js/07-i18n-switcher.js now uses this shared interface; index.html loads the helper before the switcher.
- No changes to operational local queues, database writes, SQL, permissions, or UI markup beyond loading the helper.
- Google Sheets transmission remains disabled as in prior internal-readiness package.

## localStorage classification (source audit, not runtime verification)
- js/07-i18n-switcher.js: language preference, safe to remain local.
- js/05-main-app.js: scope filter and selected branch are UI preferences; storage probe/full flag are device diagnostics.
- js/05-main-app.js WORK_VOLUME_QUEUE_KEY: operational offline queue (up to 2000 entries), must be reviewed for replay, conflicts, expiry, and central persistence before internal production.
- js/05-main-app.js CASH_ROT_STORE_KEY: local cash rotation map, needs data ownership/security and central sync review.
- js/09-receipt-attempts.js and js/10-trial-decisions.js: local attempt/decision logs; not authoritative cross-device records.
- js/13-branch-receiving.js: bre:sheetUrl, bre:sheetToken, bre:outbox are legacy Google Sheets settings/outbox. Network send is disabled, but historical local values were deliberately NOT erased.

## External dependency audit
- Main app has no hardcoded supabase.co fallback; ALFA_CONFIG is still required. The actual config.js was not included in this package and MUST be inspected by IT.
- Google Apps Script / Google Sheets code remains dormant; request is blocked in sheetPost and no automatic enqueue is done.
- index.html references local assets, but config.js, CSS, vendor, templates are not bundled here and their URLs/behavior cannot be verified.
- SVG namespace http://www.w3.org/2000/svg and Excel HTML namespace are identifiers, not network requests.
- Scan of static source is not a network capture: browser Network tab and CSP tests are required.

## Remaining functional separation
- Existing 05-main-app.js has many coupled closures and global dependencies. Only the preference storage helper was safely extracted this phase; full screen/service separation is NOT complete.
- Next candidate: extract work-volume queue behind a repository API only after validating server-side idempotency and replay semantics.

## IT-only (not changed)
- Database anon grants and security-invoker view; JWT/auth/profiles; internal PostgREST; PostgreSQL atomic writes and RLS.

## Tests and deployment
- node --check for all JS files, source wiring checks, and a Node VM smoke test of AlfaPreferences.
- No browser/database end-to-end test. Deploy on GitHub test branch only; keep original backup.
