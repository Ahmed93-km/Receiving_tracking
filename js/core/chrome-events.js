/* ===== v216 — مستمعين الواجهة العامة (الهيدر والثيم والخروج) =====
   اتنقلوا من bindEvents في js/core/05-main-app.js زي ما هم، بنفس الترتيب
   ونفس الخيارات. مداخل التنفيذ ملفوفة بحارس js/core/error-boundary.js. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('chrome-events.js', function () {
    try { return (typeof activeScreen !== 'undefined') ? activeScreen : ''; } catch (e) { return ''; }
  });
  function bindChromeEvents() {
      document.getElementById("signOutBtn").addEventListener("click", guard(() => {
        doSignOut();
      }));
      document.getElementById("themeToggleBtn").addEventListener("click", guard(() => {
        state.ui.darkMode = !state.ui.darkMode;
        saveState();
        applyUiTheme();
        const actor = getCurrentUser();
        /* v243 — الوضع بيتحفظ على الجهاز دايمًا (state + saveState)، وحفظه في
           القاعدة بقى أفضل محاولة: لو الصف مش موجود أو RLS رفضت، ما بيطلعش
           بانر «فشل عملية قاعدة بيانات» على حاجة مالهاش لازمة للشغل. */
        enqueueWrite("حفظ وضع الواجهة", async () => {
          try {
            const patch = { theme_mode: state.ui.darkMode ? "dark" : "light", updated_by: actor.id || null, updated_at: nowIso() };
            if (uiSettingsId) { await dbUpdate("ui_settings", uiSettingsId, patch); return; }
            const created = await dbInsert("ui_settings", patch);
            uiSettingsId = created.id;
          } catch (e) {
            /* الوضع محفوظ على الجهاز؛ فشل القاعدة مش بيوقف الشغل */
          }
        });
      }));
  }
  root.bindChromeEvents = bindChromeEvents;
})(window);
