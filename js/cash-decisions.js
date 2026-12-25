// Decision preparation only. Persistence, audit, UI and errors stay with cashDecide.
(function (root) {
  'use strict';
  function prepare(input) {
    const d = input.digits(input.code);
    if (!d) return null;
    const decision = {
      state: input.state,
      reason: input.state === 'rejected' ? String(input.reason).trim() : '',
      at: input.now()
    };
    const nextDecisions = Object.assign({}, input.decisions, { [d]: decision });
    let next = input.reviewIdx + 1;
    if (next >= input.reviewList.length) {
      next = input.reviewList.findIndex(function (item) {
        return !nextDecisions[input.digits(item.code)];
      });
    }
    return { code: d, decision: decision, nextIndex: next < 0 ? input.reviewIdx : next };
  }
  root.AlfaCashDecisions = Object.freeze({ prepare });
})(typeof window !== 'undefined' ? window : globalThis);
