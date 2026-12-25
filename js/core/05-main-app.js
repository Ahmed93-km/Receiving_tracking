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
      document.getElementById("signOutBtn").addEventListener("click", boundGuard(() => {
        doSignOut();
      }));

      document.getElementById("themeToggleBtn").addEventListener("click", boundGuard(() => {
        state.ui.darkMode = !state.ui.darkMode;
        saveState();
        applyUiTheme();
        const actor = getCurrentUser();
        enqueueWrite("حفظ وضع الواجهة", async () => {
          const patch = { theme_mode: state.ui.darkMode ? "dark" : "light", updated_by: actor.id || null, updated_at: nowIso() };
          if (uiSettingsId) { await dbUpdate("ui_settings", uiSettingsId, patch); return; }
          const created = await dbInsert("ui_settings", patch);
          uiSettingsId = created.id;
        });
      }));

      bindReceivingEntryEvents(); /* v216: مستمعين إدخال الاستلام — js/screens/receiving-actions.js */

      bindErrorsFormEvents(); /* v216: مستمعين خانة الخطأ — js/screens/errors-page.js */


      const dispatchBarcodeInput = document.getElementById("dispatchBarcodeInput");
      dispatchBarcodeInput.addEventListener("input", boundGuard(handleDispatchCodeDetection));
      dispatchBarcodeInput.addEventListener("change", boundGuard(handleDispatchCodeDetection));
      dispatchBarcodeInput.addEventListener("keydown", boundGuard((e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleDispatchCodeDetection();
          showToast("تم قراءة الكود وإظهار اسم الفرع");
        }
      }));
      document.getElementById("dispatchTargetBranch").addEventListener("change", boundGuard(() => {
        const targetSelect = document.getElementById("dispatchTargetBranch");
        const chosenObj = BRANCHES.find((b) => String(b.code) === String(targetSelect.value));
        const selectedEl = document.getElementById("dispatchSelectedBranch");
        if (selectedEl) selectedEl.textContent = chosenObj ? `${formatBranch3(chosenObj.code)} - ${chosenObj.name}` : "-";
        // مهم: لا يتم تعديل dispatchBranchCodeQuick لأنه يمثل الفرع الأصلي فقط.
      }));

      document.getElementById("btnReceiveOnBehalf").addEventListener("click", boundGuard(window.openReceiveOnBehalf));
      document.getElementById("btnConfirmReceiveOnBehalf").addEventListener("click", boundGuard(window.confirmReceiveOnBehalf));
      document.getElementById("btnCancelReceiveOnBehalf").addEventListener("click", boundGuard(window.closeReceiveOnBehalf));
      document.getElementById("btnValidSorting").addEventListener("click", boundGuard(() => confirmAndAddTransfer("delivered_to_sorting")));
      document.getElementById("btnMarkError").addEventListener("click", boundGuard(() => confirmAndAddTransfer("pending_error")));

      document.getElementById("btnMarkRelations").addEventListener("click", boundGuard(() => {
        const bad = receiptCodeIssue(document.getElementById("barcodeInput").value.trim());
        if (bad) { receiptIssues({barcodeInput:bad}); return; }
        document.getElementById("panelException").classList.remove("open");
        document.getElementById("panelRelations").classList.add("open");
        receiptIssue("relRepSelect", "");
        updateRelationsRepHint("relRepSelect");
      }));

      document.getElementById("btnCancelRelationsPanel").addEventListener("click", boundGuard(() => {
        document.getElementById("panelRelations").classList.remove("open");
        focusBarcodeField(true);
      }));

      document.getElementById("btnAcceptException").addEventListener("click", boundGuard(() => {
        const bad = receiptCodeIssue(document.getElementById("barcodeInput").value.trim());
        if (bad) { receiptIssues({barcodeInput:bad}); return; }
        document.getElementById("panelRelations").classList.remove("open");
        document.getElementById("panelException").classList.add("open");
      }));

      document.getElementById("btnCancelExceptionPanel").addEventListener("click", boundGuard(() => {
        document.getElementById("panelException").classList.remove("open");
        focusBarcodeField(true);
      }));

      /* v84 — الإضافة التانية: السبب إجباري، ومفيش حفظ من غيره */
      document.getElementById("btnConfirmReAdd").addEventListener("click", boundGuard(() => { submitReAdd(); }));
      document.getElementById("btnCancelReAdd").addEventListener("click", boundGuard(() => {
        closeReAddPanel();
        focusBarcodeField(true);
      }));

      document.getElementById("btnSaveRelations").addEventListener("click", boundGuard(() => {
        const rep = resolveRelationsRepName(document.getElementById("relRepSelect").value);
        const notes = document.getElementById("relNotesInput").value.trim();
        confirmAndAddTransfer("pending_relations", { relationsRep: rep, relationsNotes: notes });
      }));

      /* v82 — سطر توضيحي تحت خانة الاسم في اللوحة وفي نافذة تعديل الحالة */
      ["relRepSelect", "modalRelRep"].forEach((id) => {
        const field = document.getElementById(id);
        if (field) field.addEventListener("input", boundGuard(() => updateRelationsRepHint(id)));
      });

      document.getElementById("btnSaveException").addEventListener("click", boundGuard(() => {
        const grantedBy = document.getElementById("excGrantedBy").value.trim();
        const internalResp = document.getElementById("excInternalResp").value.trim();
        const notes = document.getElementById("excNotes").value.trim();
        confirmAndAddTransfer("accepted_exception", {
          exceptionGrantedBy: grantedBy,
          exceptionInternalResp: internalResp,
          exceptionNotes: notes
        });
      }));

      document.getElementById("modalNewStatus").addEventListener("change", boundGuard(syncModalConditionalFields));
      document.getElementById("btnCloseStatusModal").addEventListener("click", boundGuard(closeStatusEditModal));
      document.getElementById("btnConfirmStatusModal").addEventListener("click", boundGuard(confirmStatusModal));

      document.querySelectorAll("[data-archive-view]").forEach(btn => btn.addEventListener("click", boundGuard(() => {
        const kind = btn.dataset.archiveView;
        if (operationalArchiveShown.has(kind)) operationalArchiveShown.delete(kind); else operationalArchiveShown.add(kind);
        /* v202 — سجل الأرشيف بيقرا سطور مؤرشفة مش موجودة في شريحة اليوم، فبنجيبها
           لما اللوحة تتفتح، مرة واحدة، وبعدها نرسم. */
        if (kind === "transfer" && operationalArchiveShown.has(kind)) {
          ensureScreenData(true).then(function () { renderOperationalArchives(); }).catch(function () { renderOperationalArchives(); });
        } else {
          renderOperationalArchives();
        }
      })));
      const dispAll = document.getElementById("dispSelectAll");
      if (dispAll) dispAll.addEventListener("change", boundGuard(function () {
        document.querySelectorAll("#dispatchTableBody input.disp-tick").forEach(function (el) { el.checked = dispAll.checked; });
      }));
      const btnDeliver = document.getElementById("btnDeliverDispatches");
      if (btnDeliver) btnDeliver.addEventListener("click", boundGuard(function () { window.deliverSelectedDispatches(); }));
      const btnDelivered = document.getElementById("btnDispatchDelivered");
      if (btnDelivered) btnDelivered.addEventListener("click", boundGuard(function () { window.toggleDispatchDeliveredPanel(); }));
      document.getElementById("searchTransfersInput").addEventListener("input", boundGuard(renderTransfersTable));
      const timelineBtn = document.getElementById("btnCodeTimeline");
      /* mousedown بيتمنع عشان الفوكس يفضل في خانة الكود ومسار السكانر ميتأثرش */
      timelineBtn.addEventListener("mousedown", boundGuard((e) => e.preventDefault()));
      timelineBtn.addEventListener("click", boundGuard(() => window.openCodeTimeline()));
      const slipBtn = document.getElementById("btnPrintSlip");
      if (slipBtn) {
        /* mousedown بيتمنع عشان الفوكس يفضل في خانة الكود زي «تاريخ الكود» */
        slipBtn.addEventListener("mousedown", boundGuard((e) => e.preventDefault()));
        slipBtn.addEventListener("click", boundGuard(() => window.printCodeSlip()));
      }
      document.getElementById("btnCloseCodeTimeline").addEventListener("click", boundGuard(() => window.closeCodeTimeline()));
      document.getElementById("searchRelationsInput").addEventListener("input", boundGuard(renderRelationsTable));

      document.getElementById("btnAddErrorRow").addEventListener("click", boundGuard(async () => {
        if (!requirePerm("errors.add", "ليس لديك صلاحية تسجيل الأخطاء")) {
          return;
        }
        const bCodeRaw = String(document.getElementById("errBranchSelect").value || "");
        const bObj = BRANCHES.find((b) => String(b.code) === bCodeRaw);
        if (!bObj) { showToast("اختر فرع الخطأ قبل الحفظ."); document.getElementById("errBranchSelect").focus(); return; }
        const bCode = Number(bObj.code);
        const branch = `${bObj.name} (${formatBranch3(bCode)})`;
        const accN = document.getElementById("errAccN").value.trim();
        const patientName = document.getElementById("errPatientName").value.trim();
        const contract = document.getElementById("errContract").value.trim();
        const mistakeTyped = document.getElementById("errMistakeSelect").value.trim();
        const notes = document.getElementById("errNotes").value.trim();
        /* v179 — الحفظ ده جاي من «معلق خطأ» في شاشة الاستلام؟ (بنرجعله بعد الحفظ) */
        const fromReceiving = Boolean(pendingErrorDraft && pendingErrorDraft.code === accN);

        /* v90 — اسم المريض بقى اختياري. التعاقد و Acc.N ونوع الخطأ لسه إجباريين. */
        if (!accN || !contract) {
          showToast("أكمل حقلي Acc.N و Contract");
          return;
        }
        if (!mistakeTyped) {
          showToast("اكتب أو اختر نوع الخطأ");
          document.getElementById("errMistakeSelect").focus();
          return;
        }
        // The error description can be typed freely; suggestions are optional.
        // Do not add user-entered descriptions to the global error catalog.
        const mistake = mistakeTyped;

        const user = getCurrentUser();
        const now = nowIso();
        const linkedTransfer = state.transfers.find((t) => t.barcode === accN && !t.archived) || null;
        const parsedCode = parseCode(accN);

        const errorRecord = {
          id: uuid(),
          branchCode: bCode,
          branch,
          accN,
          codeYear: parsedCode.valid ? parsedCode.year : null,
          codeMonth: parsedCode.valid ? parsedCode.month : null,
          patientName,
          contract,
          mistake,
          notes,
          resolved: false,
          deliveredStatus: "معلق",
          createdBy: user.id,
          createdByName: user.fullName,
          createdAt: now,
          archived: false,
          transferId: linkedTransfer ? linkedTransfer.id : null
        };
        const createButton = document.getElementById("btnAddErrorRow");
        createButton.disabled = true;
        showWriteIssue("errors", "");
        enqueueWrite("حفظ سجل الخطأ " + accN, async () => {
          try {
          if(pendingErrorDraft && pendingErrorDraft.code===accN && !linkedTransfer){
            const d=pendingErrorDraft;
            if(d.actorId!==user.id||!hasPerm('transfer.receive'))throw new Error('صلاحية الاستلام مطلوبة');
            if(String(d.parsed.branchCode)!==String(bCode))throw new Error('فرع الخطأ لا يطابق فرع التحويل');
            /* v93 — دالة القاعدة بتستقبل السنة بخانتين (0..99)، وparseCode بيرجّع
               السنة كاملة (2026). قبل كده كان بيتبعت 2026 فالطلب بيترفض
               بـ«الباركود أو الفترة غير صحيح». بنحوّلها لخانتين هنا. */
            const rpcYear=Number(String(d.parsed.year).slice(-2));
            const rpcMonth=Number(d.parsed.month);
            const rpcSeq=String(d.parsed.seq==null?"":d.parsed.seq);
            if(!d.parsed.valid||!(rpcYear>=0&&rpcYear<=99)||!(rpcMonth>=1&&rpcMonth<=12)||!/^[0-9]+$/.test(rpcSeq)){
              throw new Error('تعذر قراءة فترة الكود '+accN+' — راجع الكود أو سجّل الخطأ من غير استلام');
            }
            const res=await sb.rpc('alfa_receive_pending_error',{
              p_barcode:accN,p_method:d.method,p_branch:Number(d.parsed.branchCode),
              p_branch_name:d.parsed.rawBranchName,p_year:rpcYear,
              p_month:rpcMonth,p_seq:rpcSeq,
              p_patient:patientName,p_contract:contract,p_mistake:mistake,p_required:notes
            });
            if(res.error)throw res.error;
            pendingErrorDraft=null;
            await loadEverything();
            ['errAccN','errPatientName','errContract','errMistakeSelect','errNotes'].forEach(id=>document.getElementById(id).value='');
            /* v145 — نفس القاعدة: السطر الجديد يبان في الشيت فورًا */
            const errFilterAfterRpc = document.getElementById('filterErrorBranch');
            if (errFilterAfterRpc && errFilterAfterRpc.value && String(errFilterAfterRpc.value) !== String(bCode)) errFilterAfterRpc.value = '';
            renderAll();
            if (fromReceiving) { errorSavedBackToReceiving(accN); return; }
            showToast('تم تسجيل الاستلام والخطأ معًا');return;
          }
          const saved = await dbInsert("transfer_errors", {
          id: errorRecord.id,
          transfer_id: errorRecord.transferId,
          is_manual_entry: !linkedTransfer,
          branch_code: bCode,
          branch,
          acc_n: accN,
          patient_name: patientName,
          contract,
          contract_id: lookupIds.contracts[contract] || null,
          mistake,
          error_catalog_id: lookupIds.mistakes[mistake] || null,
          notes: notes || null,
          code_year: parsedCode.valid ? parsedCode.year : null,
          code_month: parsedCode.valid ? parsedCode.month : null,
          is_resolved: false,
          created_by: user.id || null,
          created_at: now,
          updated_by: user.id || null,
          updated_at: now,
          is_archived: false
          });
          errorRecord.id = saved.id;
          stateStore.update("errors.errorSaved", function () { state.errors.unshift(errorRecord); });

        addLifecycleEvent(accN, "ERROR_LOGGED", "تسجيل خطأ على الكود", `${mistake} | ${notes}`, branch);
        addAuditLog("الأخطاء", "إضافة سجل خطأ", accN, branch);

        document.getElementById("errAccN").value = "";
        document.getElementById("errBranchSelect").value = "";
        errorBranchContext = {code:"",source:""};
        document.getElementById("errPatientName").value = "";
        document.getElementById("errContract").value = "";
        document.getElementById("errNotes").value = "";
        document.getElementById("errMistakeSelect").value = "";
        setErrMistakeHint("");

        /* v145 — السطر الجديد يبان في الشيت فورًا: لو فلتر فرع تاني مخبّيه، بيتشال */
        const errFilterSel = document.getElementById("filterErrorBranch");
        if (errFilterSel && errFilterSel.value && String(errFilterSel.value) !== String(bCode)) errFilterSel.value = "";

        saveState();
        renderAll();
        if (fromReceiving) { errorSavedBackToReceiving(accN); return; }
        showToast("تمت إضافة الخطأ إلى شيت أخطاء الفرع");
          } catch (error) { showWriteIssue("errors", writeIssueText("تسجيل الخطأ",error)); }
          finally { createButton.disabled = false; }
        });
      }));

      /* v179 — بعد ما الخطأ يتسجل من مسار «معلق خطأ»: رجوع فوري لشاشة الاستلام
         برسالة صغيرة، والكيريت في خانة الباركود عشان يكمّل على طول. */
      function errorSavedBackToReceiving(code) {
        pendingErrorDraft = null;
        activeScreen = "receiving";
        renderAll();
        try { focusBarcodeField(true); } catch (e) {}
        showToast("اتسجل الخطأ — " + String(code || ""));
      }

      /* v179 — Enter في خانات الخطأ يحفظ زي زرار «إضافة للسجل وشيت الأخطاء» بالظبط. */
      ["errMistakeSelect", "errNotes", "errContract", "errPatientName", "errAccN"].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el || el.dataset.enterSave === "1") return;
        el.dataset.enterSave = "1";
        el.addEventListener("keydown", boundGuard(function (ev) {
          if (ev.key !== "Enter") return;
          ev.preventDefault();
          ev.stopPropagation();
          const btn = document.getElementById("btnAddErrorRow");
          if (btn && !btn.disabled) btn.click();
        }));
      });

      document.getElementById("errMistakeSelect").addEventListener("input", boundGuard(updateMistakeHint));
      document.getElementById("filterErrorBranch").addEventListener("change", boundGuard(renderErrorsTable));
      document.getElementById("btnPrintBranchErrors").addEventListener("click", boundGuard(() => {
        if (requirePerm("errors.export_sheet", "ليس لديك صلاحية طباعة شيت الأخطاء")) printSelectedBranchErrors();
      }));
      document.getElementById("btnCopyErrorsForMail").addEventListener("click", boundGuard(() => {
        if (requirePerm("errors.copy", "ليس لديك صلاحية نسخ الجدول")) copySelectedBranchErrorsForMail();
      }));
      document.getElementById("btnExport6ColSheet").addEventListener("click", boundGuard(() => {
        if (requirePerm("errors.export_branch", "ليس لديك صلاحية تصدير شيت الأخطاء")) export6ColSheetCsv();
      }));

      const dispatchButton = document.getElementById("btnExecuteDispatch");
      /* v151 — قبل الإنزال: رسالة إن الكود ده استلمته قبل كده + آخر حركة + تأكيد.
         السبب اختياري في الإنزال (مش زي الاستلام التاني اللي السبب فيه إجباري). */
      let dispatchConfirmedFor = "";
      const openDispatchConfirm = function (code, targetBranchName, notes) {
        const linked = state.transfers.find(function (t) { return t.barcode === code && !t.archived; });
        const statusText = linked ? ((STATUS_LABELS[linked.status] || {}).text || linked.status) : "-";
        const receivedAt = linked ? (formatTimestamp(linked.createdAt) || "-") : "-";
        const who = linked ? String(linked.receivedByName || "").trim() : "";
        document.getElementById("dispatchConfirmBody").innerHTML = [
          "الكود " + code + " استلمته قبل كده — الحالة الحالية: " + statusText + ".",
          lastMovementText(code),
          "الاستلام السابق: " + statusText + " بتاريخ " + receivedAt + (who ? " بواسطة " + who : "") + ".",
          "هيتنزل للفرع: " + (targetBranchName || "-") + "."
        ].filter(Boolean).map(escapeHtml).join("<br>");
        document.getElementById("dispatchConfirmReason").value = "";
        document.getElementById("dispatchConfirmReason").placeholder = notes ? ("اختياري — ملاحظات الشاشة: " + notes) : "اختياري...";
        document.getElementById("dispatchConfirmModal").classList.add("open");
        dispatchConfirmedFor = code + "|" + String(targetBranchName || "");
      };
      window.confirmDispatchModal = boundGuard(function () {
        const reason = String(document.getElementById("dispatchConfirmReason").value || "").trim();
        if (reason) {
          const field = document.getElementById("dispatchNotesInput");
          const prev = String(field.value || "").trim();
          field.value = prev ? (prev + " | " + reason) : reason;
        }
        document.getElementById("dispatchConfirmModal").classList.remove("open");
        const btn = document.getElementById("btnExecuteDispatch");
        if (btn) btn.click();
      });
      window.cancelDispatchModal = boundGuard(function () {
        document.getElementById("dispatchConfirmModal").classList.remove("open");
        dispatchConfirmedFor = "";
      });
      const dispatchIssue = (message) => {
        const notice = document.getElementById("dispatchWriteIssue");
        notice.textContent = message; notice.hidden = !message;
      };
      dispatchBarcodeInput.addEventListener("input", boundGuard(() => dispatchIssue("")));
      dispatchButton.addEventListener("click", boundGuard(() => {
        if (dispatchButton.disabled) return;
        dispatchIssue("");
        if (!hasPerm("dispatch.create")) { dispatchIssue("ليس لديك صلاحية إنزال التحويلات."); return; }
        const targetCodeRaw = String(document.getElementById("dispatchTargetBranch").value || "");
        const targetObj = BRANCHES.find((b) => String(b.code) === targetCodeRaw);
        const targetCode = targetObj ? targetObj.code : targetCodeRaw;
        const code = document.getElementById("dispatchBarcodeInput").value.trim();
        const patientName = document.getElementById("dispatchPatientName").value.trim();
        const contractName = document.getElementById("dispatchContractName").value.trim();
        const notes = document.getElementById("dispatchNotesInput").value.trim();

        if (!code) {
          showToast("أدخل كود التحويل المراد إنزاله");
          return;
        }

        const parsed = parseCode(code);
        if (!parsed.valid) { showToast(parsed.error || "تعذر قراءة الكود"); return; }
        const originalDisplay = document.getElementById("dispatchBranchCodeQuick");
        const originalBranchCode = String(parsed.branchCode);
        const originalBranchObj = BRANCHES.find(b => String(b.code) === originalBranchCode);
        if (!originalBranchObj) { showToast("الفرع الأصلي المستخرج من الكود غير موجود في قائمة الفروع"); return; }
        if (String(targetCode) !== String(originalBranchCode) && !requirePerm("dispatch.change_branch", "ليس لديك صلاحية تغيير الفرع المستهدف")) { return; }
        const originalBranchName = originalBranchObj.name;
        const user = getCurrentUser();
        const now = nowIso();
        const targetBranchName = targetObj ? `${targetObj.name} (${formatBranch3(targetObj.code)})` : `فرع ${formatBranch3(targetCode)}`;
        const linkedTransfer = state.transfers.find((t) => t.barcode === code && !t.archived) || null;
        if (!linkedTransfer) { dispatchIssue("الإنزال يحتاج تحويل موجود في سجل الاستلام وغير مؤرشف. لم يتم التسجيل."); return; }
        if (!["cancelled","pending_error","pending_relations"].includes(linkedTransfer.status)) {
          dispatchIssue("الإنزال متاح للتحويل الملغي أو معلق الخطأ أو معلق العلاقات فقط. لم يتم تسجيل الإنزال."); return;
        }
        if (!targetObj) { dispatchIssue("اختر الفرع المستهدف قبل الإنزال."); document.getElementById("dispatchTargetBranch").focus(); return; }
        if (dispatchConfirmedFor !== code + "|" + String(targetBranchName || "")) {
          openDispatchConfirm(code, targetBranchName, notes);
          return;
        }
        dispatchConfirmedFor = "";

        const dispatch = {
          id: uuid(),
          barcode: code,
          patientName: patientName || "-",
          contractName: contractName || "-",
          originalBranchCode: originalBranchCode,
          originalBranchName: originalBranchName,
          targetBranchCode: targetCode,
          targetBranchName,
          notes,
          dispatchedBy: user.id,
          dispatchedByName: user.fullName,
          createdAt: now,
          dispatchedAtText: nowFormatted(),
          archived: false,
          transferId: linkedTransfer ? linkedTransfer.id : null
        };
        dispatchButton.disabled = true;
        enqueueWrite("حفظ إنزال التحويل " + code, async () => {
          try {
          /* v146 — نفس الكود لنفس الفرع مايتسجلش مرتين (مثلاً لو الكود اتسجل من
             «تم التحويل» في شاشة الأخطاء وجه هنا جاهز). بنقولها صريحة بدل ما نكرر. */
          const already = await findExistingDispatch(code, String(targetCode));
          if (already) {
            dispatchIssue("الكود " + code + " مسجل إنزاله للفرع ده قبل كده — مفيش سطر جديد اتسجل. السطر القديم في سجل الإنزال تحت.");
            saveState();
            renderAll();
            return;
          }
          const saved = await dbInsert("branch_dispatches", {
          id: dispatch.id,
          transfer_id: dispatch.transferId,
          barcode_full: code,
          original_branch_code: originalBranchCode,
          original_branch_name: originalBranchName,
          target_branch_code: String(targetCode),
          target_branch_name: targetBranchName,
          branch_was_modified: String(targetCode) !== String(originalBranchCode),
          dispatched_by: user.id || null,
          dispatched_at: now,
          notes: notes || null,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: now
          });
          dispatch.id = saved.id;
          state.dispatches.unshift(dispatch);

        addLifecycleEvent(
          code,
          "DISPATCHED_TO_BRANCH",
          "إنزال التحويل إلى الفرع",
          `الفرع: ${targetBranchName}${patientName ? " | المريض: " + patientName : ""}${contractName ? " | الشركة: " + contractName : ""}`,
          targetBranchName
        );
        addAuditLog("الإنزال", "إنزال تحويل لفرع", code, targetBranchName);

        document.getElementById("dispatchBarcodeInput").value = "";
        document.getElementById("dispatchBranchCodeQuick").value = "";
        document.getElementById("dispatchBranchCodeQuick").dataset.code = "";
        document.getElementById("dispatchBranchCodeQuick").dataset.name = "";
        document.getElementById("dispatchTargetBranch").value = "";
        const dispatchScanned = document.getElementById("dispatchScannedBranch"); if (dispatchScanned) dispatchScanned.textContent = "-";
        const dispatchSelected = document.getElementById("dispatchSelectedBranch"); if (dispatchSelected) dispatchSelected.textContent = "-";
        document.getElementById("dispatchPatientName").value = "";
        document.getElementById("dispatchContractName").value = "";
        document.getElementById("dispatchNotesInput").value = "";
        saveState();
        renderAll();
        showToast("تم تسجيل إنزال التحويل للفرع");
          } catch (error) {
            const definitive = error?.code && !/^(?:08|PGRST5)/.test(String(error.code));
            dispatchIssue((definitive ? "لم يتم تسجيل الإنزال. " : "تعذّر تأكيد تسجيل الإنزال؛ حدّث السجل قبل تكرار المحاولة. ") + pgErrorText(error));
          } finally { dispatchButton.disabled = false; }
        });
      }));

      bindCashReviewEvents();

      document.getElementById("btnShowLifecycle").addEventListener("click", boundGuard(() => {
        renderLifecycle(document.getElementById("lifecycleSearchInput").value);
      }));

      /* v202 — تغيير الفترة بيجيب شريحة الفترة الجديدة الأول، وبعدين يرسم */
      const onReportPeriodChange = async function () {
        try { await ensureScreenData(); } catch (e) { console.warn("period load", e); }
        renderReports();
      };
      document.getElementById("reportDateFrom").addEventListener("change", boundGuard(onReportPeriodChange));
      document.getElementById("reportDateTo").addEventListener("change", boundGuard(onReportPeriodChange));
      document.getElementById("reportSearchInput").addEventListener("input", boundGuard(renderReports));
      document.getElementById("reportCodeMonth").addEventListener("change", boundGuard(renderReports));
      document.getElementById("reportShowArchived").addEventListener("change", boundGuard(renderReports));
      document.getElementById("reportStatusFilter").addEventListener("change", boundGuard(renderReports));

      document.querySelectorAll("[data-period]").forEach((btn) => {
        btn.addEventListener("click", boundGuard(() => {
          const mode = btn.dataset.period;
          const fromEl = document.getElementById("reportDateFrom");
          const toEl = document.getElementById("reportDateTo");
          const today = todayCairoStr();

          if (mode === "today") {
            fromEl.value = today;
            toEl.value = today;
          } else if (mode === "week") {
            fromEl.value = shiftCairoDateStr(-6);
            toEl.value = today;
          } else if (mode === "month") {
            fromEl.value = firstDayOfCairoMonthStr();
            toEl.value = today;
          } else {
            fromEl.value = "";
            toEl.value = "";
          }
          onReportPeriodChange();
        }));
      });

      document.querySelectorAll(".report-export").forEach(menu => {
        menu.addEventListener("toggle", boundGuard(() => {
          if (menu.open) document.querySelectorAll(".report-export[open]").forEach(peer => { if (peer !== menu) peer.open = false; });
        }));
        menu.querySelectorAll("button").forEach(button => button.addEventListener("click", boundGuard(() => { menu.open = false; })));
        menu.addEventListener("keydown", boundGuard(event => {
          if (event.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
        }));
      });
      document.getElementById("btnExportCurrentCsv").addEventListener("click", boundGuard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير CSV")) exportCurrentReportCsv();
      }));
      document.getElementById("btnExportCurrentExcel").addEventListener("click", boundGuard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير Excel")) exportCurrentReportExcel();
      }));
      document.getElementById("btnExportCurrentPdf").addEventListener("click", boundGuard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية الطباعة")) exportCurrentReportPdf();
      }));

      document.getElementById("btnExportAllCsv").addEventListener("click", boundGuard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير CSV")) exportAllReportsCsv();
      }));
      document.getElementById("btnExportAllExcel").addEventListener("click", boundGuard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير Excel")) exportAllReportsExcel();
      }));
      document.getElementById("btnExportAllPdf").addEventListener("click", boundGuard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية الطباعة")) exportAllReportsPdf();
      }));

      document.querySelectorAll("[data-report]").forEach((btn) => {
        btn.addEventListener("click", boundGuard(() => {
          document.querySelectorAll("[data-report]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          activeReportTab = btn.dataset.report;
          renderReports();
        }));
      });

      document.getElementById("btnDownloadFullBackup").addEventListener("click", boundGuard(() => {
        if (requirePerm("admin.backup_download", "ليس لديك صلاحية النسخ الاحتياطي")) downloadFullBackup();
      }));
      document.getElementById("restoreBackupFile").addEventListener("change", boundGuard((e)=>chooseRestoreBackup(e.target.files[0])));
      document.getElementById("btnRestoreFullBackup").addEventListener("click", boundGuard(() => {
        if (requirePerm("admin.backup_restore", "ليس لديك صلاحية استرداد النسخة")) restoreFullBackup();
      }));
      document.getElementById("btnPreviewCleanup").addEventListener("click", boundGuard(() => {
        if (requirePerm("admin.cleanup_preview", "ليس لديك صلاحية تنظيف البيانات")) previewCleanup();
      }));
      document.getElementById("btnExportCleanup").addEventListener("click", boundGuard(() => {
        if (requirePerm("admin.cleanup_preview", "ليس لديك صلاحية تنظيف البيانات")) exportCleanupBackup();
      }));
      document.getElementById("btnDeleteCleanup").addEventListener("click", boundGuard(() => {
        if (requirePerm("admin.cleanup", "ليس لديك صلاحية حذف البيانات")) deleteCleanupData();
      }));

      document.querySelectorAll("[data-admintab]").forEach((btn) => {
        btn.addEventListener("click", boundGuard(() => {
          document.querySelectorAll("[data-admintab]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          document.querySelectorAll(".adm-panel").forEach((p) => (p.style.display = "none"));
          document.getElementById(btn.dataset.admintab).style.display = "block";
          applyAdminTabAccess();
        }));
      });

      document.getElementById("btnSaveUiConfig").addEventListener("click", boundGuard(() => {
        if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة")) return;
        state.ui.appTitle = document.getElementById("cfgAppTitle").value.trim() || "نظام استلام ومتابعة التحويلات";
        state.ui.companyName = document.getElementById("cfgCompanyName").value.trim() || "إدارة المراجعة والفرز";
        state.ui.primaryColor = document.getElementById("cfgPrimaryColor").value || "#0f4c81";
        state.ui.bannerActive = document.getElementById("cfgBannerActive").value === "true";
        state.ui.bannerText = document.getElementById("cfgBannerText").value.trim();
        const actor = getCurrentUser();
        const patch = {
          app_title: state.ui.appTitle,
          company_name: state.ui.companyName,
          primary_color: state.ui.primaryColor,
          theme_mode: state.ui.darkMode ? "dark" : "light",
          announcement_banner: state.ui.bannerText || null,
          is_banner_active: state.ui.bannerActive,
          updated_by: actor.id || null,
          updated_at: nowIso()
        };
        const saveButton = document.getElementById("btnSaveUiConfig");
        if (saveButton.disabled) return;
        saveButton.disabled = true;
        showWriteIssue("admin", "");
        enqueueWrite("حفظ إعدادات الواجهة", async () => {
          try {
            if (uiSettingsId) { await dbUpdate("ui_settings", uiSettingsId, patch); }
            else { const created = await dbInsert("ui_settings", patch); uiSettingsId = created.id; }
          } catch (error) {
            showWriteIssue("admin", writeIssueText("حفظ إعدادات الواجهة", error));
            return;
          } finally { saveButton.disabled = false; }
          addAuditLog("الإدارة", "تحديث إعدادات الواجهة", "-", "-");
          saveState();
          showToast("تم حفظ إعدادات الواجهة");
        });
        applyUiTheme();
      }));

      document.getElementById("lookupTypeSelect").addEventListener("change", boundGuard(syncBranchLookupFields));
      syncBranchLookupFields();
      document.getElementById("lookupImportType").addEventListener("change", boundGuard(syncBranchLookupFields));
      document.getElementById("btnImportLookupExcel").addEventListener("click", boundGuard(importLookupExcel));

      document.getElementById("btnAddLookupItem").addEventListener("click", boundGuard(() => {
        const type=document.getElementById("lookupTypeSelect").value;
        if (!canWriteLookup(type)) { showToast("ليس لديك صلاحية إضافة عناصر لهذه القائمة"); return; }
        const field=document.getElementById("lookupValueInput"), val=field.value.trim();
        if (!val) return;
        const codeField=document.getElementById("lookupBranchCodeInput"), code=codeField.value.trim();
        let spec, key=type+":"+(type==="branch" ? code : val);
        if (pendingLookupCreates.has(key)) return;
        if (type==="branch") {
          if (!/^[1-9]\d{0,2}$/.test(code)) { showToast("كود الفرع يجب أن يكون من رقم إلى 3 أرقام وألا يبدأ بصفر"); return; }
          if (lookupAdminList("branch").some(b=>String(b.code)===String(code))) { showToast("كود الفرع مستخدم بالفعل"); return; }
          spec={table:"branches",row:{id:uuid(),branch_code:code,branch_name:val,is_active:true}};
        } else {
          spec=lookupSpec(type,val);
          if (!spec) return;
          if (lookupAdminList(type).some(x=>x.value===val)) { showToast("القيمة دي موجودة بالفعل في القائمة"); return; }
          spec.value=val;
        }
        pendingLookupCreates.add(key);
        enqueueWrite("إضافة عنصر للقائمة المرجعية",async()=>{
          try {
            const saved=await dbInsert(spec.table,spec.row);
            publishSavedLookup(spec,saved);
            /* v153 — العنصر الجديد يظهر في قائمة الإدارة على طول */
            lookupAdminList(type).push({ id: (saved && saved.id) || spec.row.id,
              value: type === "branch" ? spec.row.branch_name : spec.value,
              code: type === "branch" ? String(spec.row.branch_code) : "", active: true });
            addAuditLog("الإدارة","إضافة عنصر للقائمة",type==="branch"?code:"-",val);
            if (field.value.trim()===val) field.value="";
            if (type==="branch" && codeField.value.trim()===code) codeField.value="";
            saveState(); renderAll(); showToast("تمت إضافة السجل بعد تأكيد الحفظ");
          } finally { pendingLookupCreates.delete(key); }
        });
      }));

      document.getElementById("btnCreateUser").addEventListener("click", boundGuard(async () => {
        if (!isActiveAdmin()) {
          setNewUserMessage("err", "إضافة المستخدمين متاحة لمدير النظام النشط فقط.");
          return;
        }
        const fullName = document.getElementById("newUserFullName").value.trim();
        const username = document.getElementById("newUserUsername").value.trim().toLowerCase();
        const email = document.getElementById("newUserEmail").value.trim().toLowerCase();
        const password = document.getElementById("newUserPassword").value;
        const role = document.getElementById("newUserRole").value;

        if (!fullName) { setNewUserMessage("err", "اكتب اسم الموظف."); return; }
        if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
          setNewUserMessage("err", "اسم المستخدم لازم من 3 إلى 32 حرف إنجليزي صغير أو رقم أو . _ - بدون مسافات.");
          return;
        }
        if (!email) { setNewUserMessage("err", "اكتب الإيميل، أو اكتب اسم المستخدم في خانة الإيميل."); return; }
        if (password.length < 8) { setNewUserMessage("err", "كلمة المرور لازم 8 أحرف على الأقل."); return; }

        const btn = document.getElementById("btnCreateUser");
        btn.disabled = true;
        setNewUserMessage("info", "جارٍ إنشاء الحساب على Supabase...");
        try {
          const result = await callAdminUserFunction({
            full_name: fullName,
            username: username,
            email: email,
            password: password,
            role: role
          });
          const created = result.user;
          state.users.push({
            id: created.id,
            username: created.username,
            fullName: created.full_name,
            role: created.role,
            roleId: created.role_id,
            active: true,
            dataScope: created.role === "admin" || created.role === "supervisor" ? "all" : "own",
            permissions: permsForRoleId(created.role_id, created.role)
          });
          profileNames[created.id] = created.full_name;
          addAuditLog("الإدارة", "إضافة مستخدم جديد", "-", `${created.full_name} (${created.role})`);
          saveState();
          renderAll();
          document.getElementById("newUserFullName").value = "";
          document.getElementById("newUserUsername").value = "";
          document.getElementById("newUserEmail").value = "";
          document.getElementById("newUserPassword").value = "";
          setNewUserMessage("ok", "تم إنشاء المستخدم " + created.full_name + " بحساب دخول على Supabase. يدخل بالإيميل " +
            created.email + " أو باسم المستخدم " + created.username + " مع كلمة المرور التي كتبتها.");
          showToast("تمت إضافة المستخدم");
        } catch (e) {
          setNewUserMessage("err", (e && e.message) || "تعذر إنشاء المستخدم.");
        } finally {
          btn.disabled = false;
        }
      }));

      const changePasswordBtn = document.getElementById("btnChangePassword");
      if (changePasswordBtn) changePasswordBtn.addEventListener("click", boundGuard(() => { window.openPasswordModal(); }));
      const savePasswordBtn = document.getElementById("btnSavePassword");
      if (savePasswordBtn) savePasswordBtn.addEventListener("click", boundGuard(() => { window.savePasswordModal(); }));
      const cancelPasswordBtn = document.getElementById("btnCancelPassword");
      if (cancelPasswordBtn) cancelPasswordBtn.addEventListener("click", boundGuard(() => { window.closePasswordModal(); }));
      const saveErrorEditBtn = document.getElementById("btnSaveErrorEdit");
      if (saveErrorEditBtn) saveErrorEditBtn.addEventListener("click", boundGuard(() => { window.saveErrorEdit(); }));
      const cancelErrorEditBtn = document.getElementById("btnCancelErrorEdit");
      if (cancelErrorEditBtn) cancelErrorEditBtn.addEventListener("click", boundGuard(() => { window.closeErrorEditModal(); }));
      const confirmResolveBtn = document.getElementById("btnConfirmResolve");
      if (confirmResolveBtn) confirmResolveBtn.addEventListener("click", boundGuard(() => { window.confirmErrorResolved(); }));
      const cancelResolveBtn = document.getElementById("btnCancelResolve");
      if (cancelResolveBtn) cancelResolveBtn.addEventListener("click", boundGuard(() => { window.closeResolveConfirm(); }));
      /* v99 — النافذة دي كانت مربوطة بالكيبورد بس (Enter/Esc)، وزرار الماوس
         مكانش ليه أي مستمع فالدوسة مكانت بتعمل حاجة. اتصلحوا هنا. */
      const confirmTransferCaseBtn = document.getElementById("btnConfirmTransferCase");
      if (confirmTransferCaseBtn) confirmTransferCaseBtn.addEventListener("click", boundGuard(() => { window.confirmTransferCase(); }));
      const cancelTransferCaseBtn = document.getElementById("btnCancelTransferCase");
      if (cancelTransferCaseBtn) cancelTransferCaseBtn.addEventListener("click", boundGuard(() => { window.closeTransferCaseModal(); }));
      document.getElementById("btnRefreshMonitor").addEventListener("click", boundGuard(renderAdminPanels));
      const refreshStorageBtn = document.getElementById("btnRefreshStorage");
      if (refreshStorageBtn) refreshStorageBtn.addEventListener("click", boundGuard(() => { loadStorageStats(); }));
      document.getElementById("btnSavePermsModal").addEventListener("click", boundGuard(saveUserPermsModal));
      document.getElementById("btnCancelPermsModal").addEventListener("click", boundGuard(closePermsModal));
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
