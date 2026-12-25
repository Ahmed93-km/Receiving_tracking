# Work volume queue phase 3

- Prevents overlapping queued batch flushes in the same browser page (single-flight promise).
- Preserves the earlier no-silent-truncation and snapshot-only removal changes.
- The supplied definitions-branch-work-counts-v212.sql defines a UNIQUE fingerprint constraint and ON CONFLICT DO NOTHING in public.alfa_work_volume_add(jsonb). This suggests server-side duplicate protection, but the actual deployed Supabase schema/function has NOT been verified.
- No SQL or database changes.
- Not a guarantee against duplicate delivery across browsers or after a timeout; verify deployed RPC and fingerprint uniqueness with test cases.
- Syntax checks passed; browser/database integration remains untested for this phase.
