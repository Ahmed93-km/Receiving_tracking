# Modularization phase 4

## Real extraction
- js/pure-utils.js contains three independent pure functions: workVolumeHash, cashDigits, cashMoney.
- js/05-main-app.js now imports them through the explicit window.AlfaPureUtils interface (classic script compatibility).
- index.html loads pure-utils.js before 05-main-app.js.
- These functions were moved without changing their logic, and have no dependencies on state, database, DOM, or user permissions.
- Previous changes including cash IndexedDB confirmation and local minimization are retained.

## Still coupled
- 05-main-app.js remains large; receiving, errors, relations, exceptions, cash state and persistence still share lexical state.
- Do not move those functions without dependency injection and browser integration tests.

## Testing
- node --check on all JS; standalone utility tests for hashes, digits, currency formatting.
- No browser/Supabase integration tests. Keep the prior working branch for rollback.
