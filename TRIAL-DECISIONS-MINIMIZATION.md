# Local trial decisions minimization

- js/10-trial-decisions.js now persists only id (day:barcode), barcode, day, timestamp, decision status and a 240-character note.
- The legacy id embedded the reviewer name; new ids no longer include that name. Upsert uses the new compact id.
- Old local alfa_decisions entries are rewritten on startup; patient, payer, contract, branch, monetary amounts, reviewer and other fields are discarded. This is irreversible locally.
- The free-text note and barcode may still be sensitive; this is data minimization, not anonymization.
- Existing 1200-entry cap remains. The file is a local trial log, not an authoritative audit trail.
- This change does NOT fix timing of cashDecide or guarantee server save confirmation; that requires separate workflow testing.
- No SQL or Supabase schema changes. Browser integration is not tested.
