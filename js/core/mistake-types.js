/* ===== v216 — مطابقة أنواع الأخطاء المكتوبة بالايد =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 2170–2231 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل errors. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('mistake-types.js', 'errors');

    /* ============================================================
       v70 — مطابقة أنواع الأخطاء المكتوبة بالايد مع القائمة المرجعية.
       الهدف: ما يتعملش نوع جديد بنفس الاسم بكتابة مختلفة (تشكيل، همزات،
       تاء مربوطة، مسافات، حروف كبيرة/صغيرة)، وما يتضافش نوع قريب جدًا
       من موجود من غير ما صاحبه يشوف الاسم الموجود.
       ============================================================ */
    function normalizeLookupText(value) {
      return String(value || "")
        .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
        .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim().toLowerCase();
    }
    function lookupSimilarity(a, b) {
      const x = normalizeLookupText(a), y = normalizeLookupText(b);
      if (!x || !y) return 0;
      const m = x.length, n = y.length;
      const row = new Array(n + 1);
      for (let j = 0; j <= n; j++) row[j] = j;
      for (let i = 1; i <= m; i++) {
        let prev = row[0]; row[0] = i;
        for (let j = 1; j <= n; j++) {
          const tmp = row[j];
          row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (x[i - 1] === y[j - 1] ? 0 : 1));
          prev = tmp;
        }
      }
      return 1 - row[n] / Math.max(m, n);
    }
    function findMistakeMatch(value) {
      const list = (state.lookups && state.lookups.mistakes) || [];
      const raw = String(value || "").trim();
      if (!raw) return null;
      const exact = list.find((m) => String(m).trim() === raw);
      if (exact) return { kind: "exact", value: exact };
      const norm = normalizeLookupText(raw);
      const same = list.find((m) => normalizeLookupText(m) === norm);
      if (same) return { kind: "same", value: same };
      let best = null, bestScore = 0;
      list.forEach((m) => {
        const score = lookupSimilarity(raw, m);
        if (score > bestScore) { bestScore = score; best = m; }
      });
      if (best && bestScore >= 0.85 && norm.length >= 4) return { kind: "close", value: best, score: bestScore };
      return null;
    }
    function setErrMistakeHint(text, tone) {
      const el = document.getElementById("errMistakeHint");
      if (!el) return;
      el.textContent = text || "";
      el.hidden = !text;
      el.style.color = tone === "err" ? "var(--danger, #b3261e)" : "var(--muted)";
    }
    function updateMistakeHint() {
      const field = document.getElementById("errMistakeSelect");
      if (!field) return;
      const raw = field.value.trim();
      if (!raw) { setErrMistakeHint(""); return; }
      const match = findMistakeMatch(raw);
      if (match && match.kind === "exact") { setErrMistakeHint(""); return; }
      setErrMistakeHint("يمكنك كتابة الخطأ كما تريد أو اختيار اقتراح من القائمة. لن يُضاف تلقائيًا لأنواع الأخطاء.");
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.lookupSimilarity = lookupSimilarity;
  root.normalizeLookupText = normalizeLookupText;
  root.setErrMistakeHint = setErrMistakeHint;
  root.updateMistakeHint = updateMistakeHint;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.normalizeLookupText = normalizeLookupText;
  root.lookupSimilarity = lookupSimilarity;
  root.setErrMistakeHint = setErrMistakeHint;
  root.updateMistakeHint = updateMistakeHint;
})(window);
