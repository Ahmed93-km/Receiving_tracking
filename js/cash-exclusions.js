// Cash review payer exclusion normalization. No database, UI, or state mutation.
(function (root) {
  'use strict';
  function create(deps) {
    const cashDigits = deps.digits;
    function cashNormPayerName(value) {
      let s = String(value == null ? "" : value);
      if (window.AlfaCore && typeof window.AlfaCore.toAsciiDigits === "function") {
        s = window.AlfaCore.toAsciiDigits(s);
      }
      s = s.replace(/[\u0640]/g, "").replace(/[\u064B-\u0652\u0670]/g, "");
      s = s.replace(/[\u0623\u0625\u0622]/g, "\u0627").replace(/\u0649/g, "\u064A").replace(/\u0629/g, "\u0647");
      s = s.replace(/\s+/g, " ").trim().toLowerCase();
      return s;
    }

    const CASH_EXCLUDED_LEAD_CODE = /^([0-9\u0660-\u0669\u06F0-\u06F9]+)(?![0-9\u0660-\u0669\u06F0-\u06F9])/;
    function cashExcludedLineParts(line) {
      const text = String(line == null ? "" : line).replace(/\s+/g, " ").trim();
      const lead = text.match(CASH_EXCLUDED_LEAD_CODE);
      const codePart = lead ? lead[1] : "";
      const digits = codePart ? cashDigits(codePart).replace(/^0+/, "") : "";
      const rest = codePart ? text.slice(codePart.length).replace(/^[\s\-–—:·•]+/, "").trim() : text;
      const nameSource = codePart ? rest : text;
      const parts = nameSource.split(/[·•,،;؛\|]+/).map(function (x) { return cashNormPayerName(x); }).filter(Boolean);
      return { text: text, codePart: codePart, digits: digits, rest: rest, parts: parts };
    }

    function excludedLines(text) {
      return String(text || "").split(/\r?\n/)
        .map(function (line) { return String(line).replace(/\s+/g, " ").trim(); })
        .filter(Boolean);
    }
    function parseExcluded(text) {
      const map = {};
      excludedLines(text).forEach(function (line) {
        const p = cashExcludedLineParts(line);
        if (p.digits) map["id:" + p.digits] = true;
        const nameKey = cashNormPayerName(p.rest);
        if (nameKey) map["name:" + nameKey] = true;
        p.parts.forEach(function (k) { if (k) map["name:" + k] = true; });
      });
      return map;
    }
    return { normPayerName: cashNormPayerName, lineParts: cashExcludedLineParts,
      excludedLines, parseExcluded };
  }
  root.AlfaCashExclusions = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
