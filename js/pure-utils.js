/* Pure, independently testable utilities; no DOM, state, network, or database access. */
(function (w) {
  'use strict';
  function workVolumeHash(text) {
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    const s = String(text || "");
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 + c + i, 2654435761) >>> 0;
    }
    return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }
  function cashDigits(value) {
    return String(value == null ? "" : value).replace(/[^0-9]/g, "");
  }
  function cashMoney(n) {
    const v = Number(n || 0);
    return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  w.AlfaPureUtils = Object.freeze({ workVolumeHash, cashDigits, cashMoney });
})(window);
