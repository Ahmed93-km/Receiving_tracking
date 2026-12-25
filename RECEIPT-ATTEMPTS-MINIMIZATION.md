# Receipt attempts: local data minimization

- js/09-receipt-attempts.js now writes only id, numeric barcode, status, note (max 240 chars), and timestamp.
- On initial load it rewrites existing alfa_receipt_attempts entries into that reduced shape. This migration is irreversible for old local-only fields; back up test browser data first if needed.
- Name, payer, contract, amount, type, branch and reviewer are no longer persisted by this feature. Columns for older rejected-attempt rows may be blank.
- The barcode and free-text reason may still be sensitive. The free-text reason is length-limited, not fully de-identified.
- 60-entry local limit remains; this is NOT an authoritative central audit trail.
- No SQL, auth, main receiving persistence, or Supabase changes.
- JS syntax checked only; verify browser migration and receiving screen before release.
