/* ===== v216 — الفولدر المحفوظ على الجهاز =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 2430–2528 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-remembered-folder.js', 'cashreview');

    /* ============================================================
       v168 — الفولدر بيتفضل محفوظ على الجهاز، وبيتفتح تاني بزرار واحد.
       المقبض (FileSystemDirectoryHandle) بيتخزن في IndexedDB على الجهاز
       ده بس. المتصفح بيسأل إذن القراءة من جديد بعد كل تحميل، فالزرار
       بيطلب الإذن جوه نفس الضغطة وبعدها بيقرا الفولدر ويطابق لوحده.
       ============================================================ */
    const CASH_FOLDER_LAST = "last";
    function cashFolderBranchKey(code) { return "branch:" + String(code || ""); }

    async function cashRememberFolder(handle, branchOverride) {
      const h = handle || cashState.mainHandle;
      if (!h) return;
      const at = nowIso();
      const name = String(h.name || "");
      /* v168 — الفرع اللي كان مختار وقت ما الفولدر اتفتح، عشان كل فرع
         يفتكر فولدره هو */
      const code = String(branchOverride == null ? (cashActiveBranch() || "") : branchOverride);
      try { await cashIdbPut(CASH_IDB_FOLDERS, { key: CASH_FOLDER_LAST, name: name, handle: h, branch: code, at: at }); } catch (e) {}
      if (code) {
        try { await cashIdbPut(CASH_IDB_FOLDERS, { key: cashFolderBranchKey(code), name: name, handle: h, branch: code, at: at }); } catch (e) {}
      }
      cashState.remembered = { name: name, handle: h, branch: code, at: at, openNow: true, perBranch: false };
      try { cashRenderFolder(); } catch (e) {}
    }

    async function cashLoadRemembered() {
      const code = String(cashActiveBranch() || "");
      let rows = [];
      try { rows = await cashIdbAll(CASH_IDB_FOLDERS); } catch (e) { rows = []; }
      const forBranch = code ? rows.filter(function (r) { return r.key === cashFolderBranchKey(code); })[0] : null;
      const last = rows.filter(function (r) { return r.key === CASH_FOLDER_LAST; })[0] || null;
      const rec = forBranch || last;
      if (!rec || !rec.handle) { cashState.remembered = null; try { cashRenderFolder(); } catch (e) {} return; }
      let openNow = false;
      if (cashState.mainHandle && rec.handle && typeof rec.handle.isSameEntry === "function") {
        try { openNow = await rec.handle.isSameEntry(cashState.mainHandle); } catch (e) { openNow = false; }
      }
      cashState.remembered = {
        name: String(rec.name || (rec.handle && rec.handle.name) || ""),
        handle: rec.handle,
        branch: String(rec.branch || ""),
        at: rec.at || "",
        openNow: openNow,
        perBranch: Boolean(forBranch)
      };
      try { cashRenderFolder(); } catch (e) {}
    }

    /* v216 — ملف التقرير المختار وحفظه على الجهاز (Work amount) اتنقل لـ js/cash/cash-report-files.js زي ما هو. */

    /* v216 — «أضف إلى أخطاء الفروع» + شاشة المراجعة وربط أحداثها
       اتنقلوا لـ js/cash/cash-push-errors.js زي ما هم. */

    /* v216 — لوحة الآجل في شاشة الاستلام اتنقل لـ js/cash/cash-ajel-panel.js زي ما هو. */

    /* v216 — عدّاد «مستلم النهاردة» وتنبيه فرع تاني اتنقل لـ js/cash/cash-today-counter.js زي ما هو. */

    /* v216 — بيانات الكود من تقرير الـ Work amount اتنقل لـ js/screens/code-data.js زي ما هو. */

    /* v216 — طباعة ورقة الكود (ليبل) اتنقل لـ js/screens/code-label.js زي ما هو. */

    /* v216 — «الفرع اللي بتستلم منه» (بحث الفرع في شاشة الاستلام)
       اتنقل لـ js/screens/receiving-branch-search.js زي ما هو. */

    /* v216 — قرار المراجعة وبيانات الكود مع الإجراءات اتنقل لـ js/screens/code-actions.js زي ما هو. */

    /* v216 — التقارير المرفوعة المحفوظة واختيار أكتر من تقرير اتنقل لـ js/cash/cash-saved-reports.js زي ما هو. */

    /* ============================================================
       متابعة المراجعين (الشاشة وعدّاداتها) اتنقلت لـ js/reviewers-screen.js.
       الحالة تحت فضلت هنا عن قصد: cash-preview-ui.js بيقرا reviewCountState،
       وباقي الشاشات بتصفّرها، والموديول بيقراها ويكتبها على نفس المتغيرات.
       ============================================================ */

    let reviewCountState = {
      day: "",
      counted: {},
      pending: {},
      pendingTotals: {},
      sinceFlush: 0,
      lastFlushAt: 0,
      lastError: "",
      loaded: false
    };

    let reviewCountQueue = [];

    let reviewFlushBusy = false;

    let reviewersCache = { day: "", rows: null, loading: false, error: "" };

    let reviewActivityWritten = 0;

    let reviewActivityLast = { key: "", at: 0 };

    /* v186 — عمود payment_type على reviewer_activity. لو العمود لسه ما اتعملش
       في القاعدة، الحركة بتتسجل من غيره والنوع يبقى «غير محدد» — الضياع
       أسوأ من عمود ناقص، والسكربت بيضيفه مرة واحدة. */
    let reviewActivityTypeColumn = null;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.CASH_FOLDER_LAST = CASH_FOLDER_LAST;
  root.cashFolderBranchKey = cashFolderBranchKey;
  root.reviewActivityLast = reviewActivityLast;
  root.reviewActivityTypeColumn = reviewActivityTypeColumn;
  root.reviewActivityWritten = reviewActivityWritten;
  root.reviewCountQueue = reviewCountQueue;
  root.reviewCountState = reviewCountState;
  root.reviewFlushBusy = reviewFlushBusy;
  root.reviewersCache = reviewersCache;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.CASH_FOLDER_LAST = CASH_FOLDER_LAST;
  root.cashFolderBranchKey = cashFolderBranchKey;
  root.cashRememberFolder = cashRememberFolder;
  root.cashLoadRemembered = cashLoadRemembered;
  root.reviewCountState = reviewCountState;
  root.reviewCountQueue = reviewCountQueue;
  root.reviewFlushBusy = reviewFlushBusy;
  root.reviewersCache = reviewersCache;
  root.reviewActivityWritten = reviewActivityWritten;
  root.reviewActivityLast = reviewActivityLast;
  root.reviewActivityTypeColumn = reviewActivityTypeColumn;
})(window);
