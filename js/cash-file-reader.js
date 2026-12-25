// Cash review: report file reading and filename code extraction.
(function (root) {
  'use strict';
  function create(deps) {
    const branchFromDigits = deps.branchFromDigits;
    function cashCodeFromFileName(name) {
      const base = String(name || "").replace(/\.[^.]+$/, "");
      const runs = base.match(/\d+/g) || [];
      if (!runs.length) return { branch: "", digits: "" };
      const concat = runs.join("");
      let br = branchFromDigits(concat);
      if (br) return { branch: br, digits: concat };
      if (runs.length >= 3) {
        const api = window.AlfaCodes;
        const last = String(runs[runs.length - 1]).replace(/^0+/, "");
        const knownLast = api && api.BRANCHES && api.BRANCHES[last];
        if (knownLast) {
          const seq = runs[0];
          const mm = runs.length >= 4 ? runs[runs.length - 3] : runs[1];
          const yy = runs.length >= 4 ? runs[runs.length - 2] : runs[2];
          const rebuilt = last + yy + mm + seq;
          br = branchFromDigits(rebuilt);
          if (br) return { branch: br, digits: rebuilt };
        }
      }
      return { branch: "", digits: concat };
    }

    async function cashParseOneReport(file) {
      if (!file) return { ok: false, error: "ملف غير صالح" };
      if (!window.AlfaReport || typeof window.AlfaReport.readReport !== "function") {
        return { ok: false, fatal: true, error: "محرّك قراءة التقرير مش محمّل في الصفحة. أعد تحميل الصفحة وجرّب تاني." };
      }
      if (typeof XLSX === "undefined") {
        return { ok: false, fatal: true, error: "قارئ ملفات إكسل مش محمّل (مكتبة Excel من الشبكة). تحقق من الاتصال وأعد تحميل الصفحة." };
      }
      try {
        const buf = await file.arrayBuffer();
        const parsed = window.AlfaReport.readReport(buf, window.XLSX);
        if (!parsed || !parsed.ok) {
          return { ok: false, error: (parsed && parsed.error) || "مش قادر أقرا التقرير ده." };
        }
        return { ok: true, parsed: parsed, buffer: buf };
      } catch (e) {
        return { ok: false, error: "تعذر قراءة الملف: " + ((e && e.message) ? e.message : String(e)) };
      }
    }
    return Object.freeze({ codeFromFileName: cashCodeFromFileName, parseOneReport: cashParseOneReport });
  }
  root.AlfaCashFileReader = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
