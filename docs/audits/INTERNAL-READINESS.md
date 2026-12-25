# Alfa v215 internal readiness, phase 1

Based on alfa-v215-branch-fields-fix.zip (includes the branch code + name fix).

## Changed
- js/13-branch-receiving.js: Google Sheets external transmission disabled at the UI, configuration check, request function, and automatic enqueue path. Existing Sheets URL/token/outbox values in browser localStorage are NOT deleted; no migration or loss of historical values. No database writes altered.
- Checked js/05-main-app.js: uses ALFA_CONFIG; no literal supabase.co fallback present in this file. This does not validate config.js, which is not included.

## Not changed
- No SQL, schema, database permissions, auth service, config.js, vendor, templates, or CSS.
- Other localStorage uses remain; some are preferences or test caches and need separate audit.

## Test limitations
- Syntax checked for all JS and existing local unit tests attempted. No browser, Supabase, or internal PostgreSQL end-to-end validation. Test on a separate deployment branch before replacing production.
- Google Sheets screen is intentionally disabled. If staff actively need Sheets sync, do NOT deploy this variant until an approved internal replacement exists.

## IT handoff (no SQL executed)
- Review anon permissions on cash_excluded_codes and v_admin_user_activity_summary.
- Review admin-create-user JWT validation and profiles/users.view access controls.
- Provide internal PostgREST/auth JWT configuration, TLS, backup, and atomic operations for related writes.
- Verify CSP / network restrictions and scan all deployed assets for external dependencies.
