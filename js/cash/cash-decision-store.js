// IndexedDB persistence for same-day cash review decisions.
(function (root) {
  'use strict';
  function create(deps) {
    async function save(decisions) {
      const day = deps.day();
      if (!day) return false;
      try {
        await deps.put(deps.store, { day: day, decisions: decisions, savedAt: deps.now() });
        return true;
      } catch (e) {
        console.error('[ALFA_CASH_IDB_PERSIST_FAILED]', e);
        return false;
      }
    }
    async function restore(reports) {
      let rows = [];
      try { rows = await deps.all(deps.store); } catch (e) { return null; }
      const day = deps.day();
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].day !== day) {
          try { await deps.remove(deps.store, rows[i].day); } catch (e) {}
        }
      }
      const today = rows.find(function (r) { return r.day === day; });
      if (!today || !today.decisions) return null;
      const known = {};
      (reports || []).forEach(function (rep) {
        (((rep.report || {}).codes) || []).forEach(function (c) { known[deps.digits(c)] = true; });
      });
      const next = {};
      Object.keys(today.decisions).forEach(function (k) {
        if (known[k]) next[k] = today.decisions[k];
      });
      return { decisions: next, count: Object.keys(next).length };
    }
    return Object.freeze({ save, restore });
  }
  root.AlfaCashDecisionStore = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
