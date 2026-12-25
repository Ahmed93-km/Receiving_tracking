/* ===== v216 — تخزين الأكواد المستثناة =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 2432–2454 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-excluded-store.js', 'cashreview');

    /* ============================================================
       v130 — الأكواد المستثناة بتتخزن مرة واحدة لكل الفروع في الداتابيز.
       سطر واحد بس (scope = all) عشان الضغط يفضل خفيف، والقايمة نفسها
       بتتطبق على أي فرع تفتحه.
       ============================================================ */
    const CASH_EXCLUDED_TABLE = "cash_excluded_codes";

    let cashExcludedState = {
      branch: "",
      loaded: false,
      loading: false,
      saving: false,
      dirty: false,
      updatedAt: "",
      note: ""
    };

    const CASH_EXCLUDED_SCOPE = "all";

    /* القايمة واحدة لكل الفروع — مفيش مفتاح فرع */
    function cashExcludedKey() {
      return CASH_EXCLUDED_SCOPE;
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.CASH_EXCLUDED_TABLE = CASH_EXCLUDED_TABLE;
  root.cashExcludedKey = cashExcludedKey;
  root.cashExcludedState = cashExcludedState;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.CASH_EXCLUDED_TABLE = CASH_EXCLUDED_TABLE;
  root.cashExcludedState = cashExcludedState;
  root.cashExcludedKey = cashExcludedKey;
})(window);
