/* ===== app.js part 5 (from inline <script> #6) ===== */
/* نسخة مولّدة من v139 — ماتعدّلش هنا، عدّل في المصدر */
    /* ============================================================
       CONFIG — إعدادات الاتصال (v215)

       مفيش عنوان ولا مفتاح مكتوب جوه البرنامج. الاتصال بيتقرا من
       config.js اللي جنب index.html بس (window.ALFA_CONFIG)، وهو
       الملف الوحيد اللي بيتغيّر عند النقل لسيرفر الشركة الداخلي.
       لو الملف ناقص أو القيمتين فاضية، البرنامج بيقف برسالة واضحة
       ومايحاولش يتصل بأي مشروع تاني.
       ============================================================ */
    const SUPABASE_URL = (window.ALFA_CONFIG && window.ALFA_CONFIG.apiUrl) || "";

    /* ===== v216 — حارس الأخطاء لملفات الشاشات (js/error-boundary.js) =====
       بيلف مداخل التنفيذ بس: مستمعين الأزرار ودوال الـonclick اللي في index.html.
       الشاشة بتتقرا وقت الخطأ عشان السجل يقول مكانه بالظبط. */
    const boundGuard = window.AlfaBoundary.scope('05-main-app.js', function () {
      return (typeof activeScreen !== 'undefined') ? activeScreen : '';
    }, function () {
      var a = document.activeElement;
      return { focus: a ? (a.id || a.tagName || '') : '' };
    });
    const SUPABASE_KEY = (window.ALFA_CONFIG && window.ALFA_CONFIG.apiKey) || "";

    const CONFIG_PLACEHOLDERS = ["PASTE_PROJECT_URL", "PASTE_PUBLISHABLE_KEY"];

    /* الأدوات النقية بتتقرا هنا في أول الملف: بلوك حجم الشغل (حوالين سطر 6247)
       بيستخدم cashDigits وقت التحميل قبل قسم النقدي اللي كان معرّفها. */
    const cashDigits = window.AlfaPureUtils.cashDigits;

    function configIsMissing() {
      const url = String(SUPABASE_URL || "").trim();
      const key = String(SUPABASE_KEY || "").trim();
      if (!url || !key) return true;
      if (CONFIG_PLACEHOLDERS.includes(url) || CONFIG_PLACEHOLDERS.includes(key)) return true;
      return !/^https?:\/\//i.test(url);
    }

    let BRANCHES = [];

    /* قائمة الفروع المضمنة — تُستخدم فقط إذا كان جدول branches فارغًا في قاعدة البيانات */
    const DEFAULT_BRANCHES = [
      { code: 70, name: "التجمع الخامس كونكورد بلازا" },
      { code: 4, name: "الميرغنى" },
      { code: 1, name: "برج الصفا" },
      { code: 21, name: "غير معروف" },
      { code: 81, name: "غير معروف" },
      { code: 90, name: "غير معروف" },
      { code: 162, name: "غير معروف" },
      { code: 198, name: "الشيخ زايد -إسبانيا مول" },
      { code: 203, name: "فونتانا المعادي" },
      { code: 72, name: "أكتوبر - كـــــــايرو ميديكال سنتر" },
      { code: 48, name: "الشيخ زايد - أركــــــان بلازا" },
      { code: 197, name: "الشروق - تيراس مول" },
      { code: 140, name: "التجمع الخامس - سبوت مول" },
      { code: 139, name: "التجمع الاول -نيو كايرو كلينك مول" },
      { code: 39, name: "مكرم عبيد" },
      { code: 58, name: "الفيوم - ميدان المسلة" },
      { code: 239, name: "الصحفيين" },
      { code: 57, name: "بني سويف احمد عرابي" },
      { code: 238, name: "فيصل 10" },
      { code: 107, name: "كفر الشيخ" },
      { code: 17, name: "المعادى - الكورنيش" },
      { code: 200, name: "الدقي- المغربي" },
      { code: 49, name: "حلوان" },
      { code: 199, name: "التجمع الثالث - أرابيــــــلا التجاري" }
    ];

    /* v216 — مفاتيح الصلاحيات والقائمة الافتراضية والحالة اتنقل لـ js/core/state-defaults.js زي ما هو. */

    /* v216 — طبقة البيانات ونداءات قاعدة البيانات اتنقل لـ js/core/db-layer.js زي ما هو. */

    /* v216 — الهوية الحقيقية للسجلات ونداءات الكتابة اتنقل لـ js/core/record-identity.js زي ما هو. */

    async function boot() {
      if (configIsMissing()) { showBootPanel("bootConfig"); return; }
      if (!window.supabase || typeof window.supabase.createClient !== "function") {
        showBootPanel("bootFatal");
        document.getElementById("bootFatalText").textContent = "تعذر تحميل مكتبة Supabase من الشبكة (CDN). تحقق من الاتصال بالإنترنت ثم أعد تحميل الصفحة.";
        return;
      }
      sb = window.supabase.createClient(String(SUPABASE_URL).trim(), String(SUPABASE_KEY).trim(), {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "transfers_supabase_auth" }
      });

      const loginForm = document.getElementById("bootLogin");
      if (loginForm) {
        loginForm.addEventListener("submit", boundGuard(async function (ev) {
          ev.preventDefault();
          const username = String(document.getElementById("loginUsername").value || "").trim();
          const password = String(document.getElementById("loginPassword").value || "");
          setLoginError("");
          if (!username || !password) { setLoginError("أدخل اسم المستخدم وكلمة المرور"); return; }
          const btn = document.getElementById("btnLogin");
          if (btn) { btn.disabled = true; btn.textContent = "جارٍ الدخول..."; }
          try {
            const loginEmail = username.indexOf("@") !== -1 ? username.trim().toLowerCase() : username.toLowerCase() + "@transfers.local";
            const res = await sb.auth.signInWithPassword({ email: loginEmail, password: password });
            if (res.error) throw res.error;
            session = res.data.session;
            document.getElementById("loginPassword").value = "";
            await startApp();
          } catch (e) {
            setLoginError(pgErrorText(e));
            showBootPanel("bootLogin");
          } finally {
            if (btn) { btn.disabled = false; btn.textContent = "دخول"; }
          }
        }));
      }

      showBootPanel("bootLoading");
      try {
        const res = await sb.auth.getSession();
        if (res.error) throw res.error;
        session = res.data.session || null;
      } catch (e) {
        showBootPanel("bootFatal");
        document.getElementById("bootFatalText").textContent = pgErrorText(e);
        return;
      }

      if (!session) { showBootPanel("bootLogin"); return; }

      sb.auth.onAuthStateChange(function (event, s) {
        if (event === "SIGNED_OUT") { session = null; showBootPanel("bootLogin"); }
        else if (s) { session = s; }
      });

      await startApp();
    }

    async function startApp() {
      showBootPanel("bootLoading");
      currentProfileId = session && session.user ? session.user.id : null;
      try {
        await loadEverything();
      } catch (e) {
        showBootPanel("bootFatal");
        document.getElementById("bootFatalText").textContent = pgErrorText(e);
        return;
      }
      if (!profileRow) {
        showBootPanel("bootNoProfile");
        document.getElementById("bootNoProfileText").textContent =
          "لا يوجد ملف مستخدم في جدول profiles مطابق لحساب الدخول (" + ((session.user && session.user.email) || "") +
          "). تواصل مع مدير النظام لإضافة الملف ثم أعد المحاولة.";
        return;
      }
      ensureExceptionsNav();
      hideBoot();
      if (!eventsBound) { bindEvents(); eventsBound = true; }
      renderAll();
      if (activeScreen === "receiving") focusBarcodeField(true);
      if (loadErrors.length) showLoadErrors();
      if (branchesFallbackUsed) showToast("جدول الفروع في قاعدة البيانات فارغ — يتم استخدام قائمة الفروع المضمنة مؤقتًا");
      if (lookupsFallbackUsed.length) {
        /* v214 — القوائم المرجعية الفاضية مش خطأ في القاعدة: الجداول موجودة
           وسليمة، بس لسه مفيهاش صفوف. البرنامج بيكمّل بالقوايم المدمجة،
           فبقت ملاحظة عادية (توست) بدل الشريط الأحمر. */
        const LOOKUP_NAMES = { mistakes: "أنواع الأخطاء (error_catalog)", relationsReps: "مسؤولو العلاقات (relations_reps)", contracts: "العقود (contracts)", authorities: "جهات الاستثناء (exception_authorities)" };
        showToast("القوائم المرجعية في القاعدة فاضية: " + lookupsFallbackUsed.map(function (k) { return LOOKUP_NAMES[k] || k; }).join(" · ") + " — البرنامج شغال بالقوايم المدمجة. املا الجداول من لوحة الأدمن.");
      }
      if (navIgnoredKeys.length) {
        const banner = document.getElementById("dbErrorBanner");
        const detail = document.getElementById("dbErrorDetail");
        if (banner && detail) {
          detail.textContent = "توجد صفوف في ui_navigation_items بمفاتيح لا تقابل أي شاشة في البرنامج وتم تجاهلها: " + navIgnoredKeys.join(", ");
          banner.classList.add("show");
        }
      }
      const me = state.currentUser;
      if (me && me.active && Array.isArray(me.permissions) && me.permissions.length === 0) {
        const banner = document.getElementById("dbErrorBanner");
        const detail = document.getElementById("dbErrorDetail");
        if (banner && detail) {
          detail.textContent = "لا توجد صلاحيات مسجلة لهذا المستخدم في قاعدة البيانات (role_permissions / user_permission_overrides) — يعمل البرنامج الآن بصلاحيات الدور الافتراضية المضمنة: " + ((DEFAULT_ROLE_PERMS[me.role] || []).join(", ") || "لا شيء") + ". راجع صلاحيات الدور أو امنح المستخدم صلاحية screen.* من لوحة الأدمن.";
          banner.classList.add("show");
        }
      }
    }


    /* v216 — تحميل البيانات على قد الشاشة وقراءة الجداول اتنقل لـ js/core/data-loading.js زي ما هو. */

    /* ============================================================
       v89 — شاشات الشغل: سطور المستخدم نفسه بس.
       سجل المراجعة، الأخطاء (والسجل بتاعها)، العلاقات، الاستثناءات:
       كل واحد بيشوف شغله هو بس، حتى الأدمن والمشرف.
       التقارير والبحث بالكود لسه بيستخدموا scopeRows / scopeRelations
       و codeInMyScope زي ما هم، فبيشوفوا كل حاجة من غير أي تغيير.
       ده عرض بس: مفيش أي قراءة أو كتابة في القاعدة اتغيرت.
       ============================================================ */
    function ownRows(list, ownerField) {
      const arr = Array.isArray(list) ? list : [];
      const uid = String(getCurrentUser().id || "");
      if (!uid) return [];
      return arr.filter((x) => String(x[ownerField] || "") === uid);
    }

    function ownRelations(list) {
      const arr = Array.isArray(list) ? list : [];
      return arr.filter(ownsRelationCase);
    }

    /* v216 — نطاق القائمة وأحداث دورة الحياة وسجل المراجعة اتنقل لـ js/core/scope-lifecycle.js زي ما هو. */

    /* v216 — إضافة تانية لنفس الكود (لوحة إعادة الإضافة) اتنقل لـ js/screens/re-add-panel.js زي ما هو. */
    
    /* v216 — سبب التعليق وتأكيد استلام المعلق اتنقل لـ js/screens/suspend-confirm.js زي ما هو. */
    /* v216 — تدفق الكيبورد في شاشة الاستلام اتنقل لـ js/screens/receiving-keyboard.js زي ما هو. */

    /* ============================================================
       v206 — «تم تسليم التحويلات للفرع»
       الإنزال بيسجل إن الكود نزل للفرع؛ التسليم بيسجل إن الورق اتسلّم
       بالفعل. العلامة بتتحفظ على سطر الإنزال نفسه (delivered_at /
       delivered_by) مش على حالة التحويل، عشان حالة التحويل ليها معنى
       تاني في الاستلام والتقارير. السطر ما بيتشالش: بيختفي من قايمة
       الإنزال المعلّقة وبيفضل في سجل التسليم وفي تاريخ الكود.
       ============================================================ */

    /* v216 — التسليم للفرع وكشف التسليم (طباعة) اتنقل لـ js/screens/dispatch-delivery.js زي ما هو. */

    /* v216 — التقارير: البحث والعرض الفاضي اتنقل لـ js/reports/report-search.js زي ما هو. */

    /* v216 — تقرير حجم عمل الفروع اتنقل لـ js/reports/work-volume-report.js زي ما هو. */
    /* v216 — شاشة التقارير (العرض والتصدير) اتنقلت لـ js/reports/reports-screen.js زي ما هي. */
    /* v216 — صلاحيات الأدمن وتبويبات لوحة الإدارة اتنقلت لـ js/core/admin-perms.js زي ما هي. */
    let selectedRestoreBackup = null;

    function getStateBytes() { return new Blob([JSON.stringify(state)]).size; }

    /* ============================================================
       v28 — إحصائيات المساحة الحقيقية من قاعدة البيانات
       تُقرأ من الدالة app_storage_stats عبر sb.rpc عند فتح تبويب
       المساحة أو بالضغط على «تحديث الأرقام» فقط، وليست مع كل رسم.
       إذا فشلت الدالة أو لم تكن موجودة (قاعدة أقدم أو مستخدم غير
       مدير) نعرض تقديرًا من بيانات الجلسة ونقول بوضوح إنه تقديري.
       ============================================================ */
    let storageStats = null;
    let storageStatsAt = null;
    let storageStatsLoading = false;

    /* لوحة المساحة والنسخ الاحتياطي والاستعادة اتنقلت لـ js/storage-backup-ui.js.
       الثلاث متغيرات فوق فضلت هنا عن قصد: doSignOut بتصفّرها، والموديول بيقراها
       ويكتبها على نفس المتغيرات العامة. */

    function bindEvents() {
      bindChromeEvents();
      bindReceivingEntryEvents(); /* v216: مستمعين إدخال الاستلام — js/screens/receiving-actions.js */
      bindErrorsFormEvents(); /* v216: مستمعين خانة الخطأ — js/screens/errors-page.js */
      bindDispatchScreenEvents();
      bindReceivingScreenEvents();
      bindErrorsScreenEvents();
      bindDispatchListEvents();
      bindCashReviewEvents();
      bindLifecycleEvents();
      bindReportsScreenEvents();
      bindAdminStorageEvents();
      bindAdminPanelEvents();
    }


    function repairStoredBarcodeParsing() {
      state.transfers.forEach(t=>{
        const parsed=parseCode(t.barcode);
        if(parsed.valid && (String(t.branchCode)!==String(parsed.branchCode) || ((storedBarcodeYear(t.year) !== parsed.year) || String(t.year).trim().length !== 4) || Number(t.month)!==Number(parsed.month) || String(t.seq)!==String(parsed.seq))) {
          t.branchCode=parsed.branchCode; t.branchName=parsed.branchName; t.year=parsed.year; t.month=parsed.month; t.seq=parsed.seq;
          const patch={branch_code:String(parsed.branchCode),branch_name:parsed.branchName,code_year:parsed.year,code_month:Number(parsed.month),sequence_no:parsed.seq};
          enqueueWrite("تصحيح قراءة الكود "+t.barcode,()=>dbUpdate("transfers",t.id,patch));
        }
      });
    }

    /* v216 — سجل متابعة الأخطاء (قراءة فقط) اتنقل لـ js/screens/error-followup-log.js زي ما هو. */

    /* v216 — مراجعة النقدي (Work amount): الشاشة والقراءة والمطابقة اتنقل لـ js/cash/cash-review-core.js زي ما هو. */

    /* v216 — الفولدر المحفوظ على الجهاز اتنقل لـ js/cash/cash-remembered-folder.js زي ما هو. */

    /* v216 — تخزين الأكواد المستثناة اتنقل لـ js/cash/cash-excluded-store.js زي ما هو. */

    /* v216 — نسخة قائمة الأكواد المستثناة على الجهاز (IndexedDB) اتنقل لـ js/cash/cash-excluded-backup.js زي ما هو. */

    /* v202 — كل قايمة بتقول هي بتغطي إيه. الاستثناءات وسجل الإنزال بقوا
       الشهر الحالي (كانوا كل السنين قبل كده)، والقايمة بتقولها على طول. */
    function paintScopeNotes() {
      const add = function (screenId, text) {
        const sc = document.getElementById(screenId);
        if (!sc) return;
        let el = sc.querySelector(".v202-scope-note");
        if (!el) {
          el = document.createElement("div");
          el.className = "v202-scope-note";
          sc.insertBefore(el, sc.firstChild);
        }
        el.textContent = text;
      };
      add("screen-exceptions", "القايمة دي بتغطي الشهر الحالي. الاستثناءات الأقدم بتظهر في تقرير الاستثناءات بعد اختيار الفترة.");
      add("screen-dispatch", "السجل ده بيغطي الشهر الحالي. الإنزالات الأقدم بتظهر في تقرير الإنزال بعد اختيار الفترة.");
    }

    function renderAll() {
      fullRenderRevision += 1;
      try { backfillTransferProfiles(); } catch (e) { console.warn("transfer profile backfill skipped", e); }
      renderStorageBanner();
      applyUiTheme();
      renderHeaderAndNav();
      populateSelects();
      renderCashScreen();
      if (activeScreen === "reviewers") renderReviewersScreen();
      renderExceptionsTable();
      renderTransfersTable();
      renderErrorsTable();
      renderErrorLogTable();
      renderRelationsTable();
      renderDispatchTable();
      renderLifecycle(document.getElementById("lifecycleSearchInput").value);
      renderReports();
      /* v234 — شاشة تغيّر حجم العمل بترسم بس وهي مفتوحة */
      if (activeScreen === "volume" && typeof renderWorkVolumeTrend === "function") {
        try { renderWorkVolumeTrend(); } catch (e) { console.warn("work volume trend render", e); }
      }
      renderAdminPanels();
      renderLookupAdmin();
      renderImportResults();
      renderOperationalArchives();
      bindOpenListSwitches();
      renderRelationsReceived();
      syncScopeSwitches(); /* بعد ما كل اللوحات تترسم، عشان القيمة متترجعش لأول اختيار */
      try { paintScopeNotes(); } catch (e) {}
    }

    /* v42 — أي خطأ برمجي أو وعد مرفوض مكنش متمسك بيظهر برسالة عربي بدل ما الزرار "مبيعملش حاجة".
       مرة كل 3 ثواني عشان ميبقاش فيه سيل رسائل. التفاصيل بتفضل في الـ console. */
    (function installVisibleErrors() {
      let lastShown = 0;
      function surface(message) {
        const now = Date.now();
        if (now - lastShown < 3000) return;
        lastShown = now;
        try { showToast("حصل خطأ في البرنامج: " + String(message || "غير معروف").slice(0, 140)); } catch (e) { /* ignore */ }
      }
      window.addEventListener("error", boundGuard(function (ev) {
        if (!ev || (!ev.error && !ev.message)) return; /* تحميل صورة أو سكربت مش خطأ كود */
        console.error("[app] uncaught", ev.error || ev.message);
        surface((ev.error && ev.error.message) || ev.message);
      }));
      window.addEventListener("unhandledrejection", boundGuard(function (ev) {
        console.error("[app] unhandled rejection", ev && ev.reason);
        surface(ev && ev.reason && (ev.reason.message || ev.reason));
      }));
    })();

    boot();
;
