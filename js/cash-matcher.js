// Pure cash document matching. Keeps the original AlfaCodes index and lookup rules.
(function (root) {
  'use strict';
  function match(options) {
    const index = options.codeApi.buildIndex(options.files);
    const present = [];
    const missing = [];
    options.codes.forEach(function (code) {
      const d = options.digits(code);
      const files = options.codeApi.filesForCode(index, d);
      if (files && files.length) present.push({ code: d, files: files });
      else missing.push(d);
    });
    return { present: present, missing: missing };
  }
  root.AlfaCashMatcher = Object.freeze({ match });
})(typeof window !== 'undefined' ? window : globalThis);
