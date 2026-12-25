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

    /* ============================================================
       v26 — مفاتيح الصلاحيات الحقيقية كما هي في جدول public.permissions
       لا يوجد في هذه القائمة أي مفتاح مخترع من الواجهة: كل مفتاح موجود
       فعلًا في جدول permissions، وكل فحص في الواجهة يستخدم نفس المفتاح
       الذي تتحقق به سياسات RLS في قاعدة البيانات.
       ============================================================ */
    const DB_PERM_CATALOG = [
      { group: "الشاشات", perms: [
        { key: "screen.receiving", label: "فتح شاشة الاستلام" },
        { key: "screen.errors", label: "فتح شاشة أخطاء الفروع" },
        { key: "screen.relations", label: "فتح شاشة العلاقات" },
        { key: "screen.dispatch", label: "فتح شاشة الإنزال" },
        { key: "screen.dispatch_delivery", label: "فتح سجل تسليم الإنزال للفرع" },
        { key: "screen.reports", label: "فتح التقارير" },
        { key: "screen.reviewers", label: "فتح شاشة متابعة المراجعين" },
        { key: "screen.admin_panel", label: "فتح لوحة الأدمن" }
      ]},
      { group: "استلام الفروع", perms: [
        { key: "screen.branch_receipts", label: "فتح شاشة استلام الفروع" },
        { key: "branch_receipts.add", label: "تسجيل استلام فرع" },
        { key: "branch_receipts.cancel", label: "إلغاء استلام فرع خلال 24 ساعة" }
      ]},
      { group: "الاستلام والتحويلات", perms: [
        { key: "transfer.receive", label: "تسجيل استلام تحويل جديد" },
        { key: "transfer.edit_same_day", label: "تعديل التحويل في نفس اليوم" },
        { key: "transfer.cancel", label: "إلغاء تحويل" },
        { key: "transfer.resolve_pending", label: "حل التحويلات المعلقة (خطأ / علاقات) إلى مستلم صحيح" }
      ]},
      { group: "الأخطاء", perms: [
        { key: "errors.add", label: "تسجيل خطأ" },
        { key: "errors.edit", label: "تعديل بيانات خطأ" },
        { key: "errors.copy", label: "نسخ جدول الأخطاء" },
        { key: "errors.export_sheet", label: "تصدير / طباعة شيت الأخطاء" },
        { key: "errors.export_branch", label: "تصدير أخطاء الفرع" },
        { key: "errors.manage_types", label: "إدارة أنواع الأخطاء" }
      ]},
      { group: "العلاقات", perms: [
        { key: "relations.receive_to_sorting", label: "استلام معلق العلاقات وتسليمه للفرز" }
      ]},
      { group: "التقارير", perms: [
        { key: "reports.export", label: "تصدير وطباعة التقارير (Excel / PDF / CSV)" },
        { key: "report.exceptions", label: "سجل / تقرير الاستثناءات" }
      ]},
      { group: "الأرشيف والسجلات", perms: [
        { key: "archive.add", label: "أرشفة سجل" },
        { key: "archive.restore", label: "استرداد سجل من الأرشيف" },
        { key: "archive.delete", label: "حذف نهائي من الأرشيف" },
        { key: "records.archive", label: "أرشفة السجلات" },
        { key: "records.delete_hard", label: "حذف نهائي لسجل" }
      ]},
      { group: "الإنزال", perms: [
        { key: "dispatch.create", label: "إنزال تحويل للفرع" },
        { key: "dispatch.change_branch", label: "تغيير الفرع المستهدف" },
        { key: "dispatch.deliver", label: "تسليم التحويلات للفرع وطباعة الكشف" }
      ]},
      { group: "الإدارة", perms: [
        { key: "admin.users", label: "إدارة المستخدمين" },
        { key: "admin.manage_roles", label: "إدارة الأدوار والصلاحيات" },
        { key: "admin.manage_ui", label: "إعدادات الواجهة والقوائم" },
        { key: "admin.audit", label: "عرض سجل المراجعة ومراقبة النشاط" },
        { key: "admin.storage_view", label: "عرض استخدام المساحة" },
        { key: "admin.backup_download", label: "تحميل نسخة احتياطية" },
        { key: "admin.backup_restore", label: "استرداد نسخة احتياطية" },
        { key: "admin.cleanup_preview", label: "تنظيف البيانات بفترة (معاينة وتصدير)" },
        { key: "admin.cleanup", label: "تنفيذ تنظيف البيانات" }
      ]}
    ];

    /* أسماء صلاحيات كانت الواجهة تستخدمها قبل المطابقة مع قاعدة البيانات.
       كل اسم هنا غير موجود في جدول permissions، ويُترجم إلى مفتاح قاعدة البيانات
       المقابل حتى لا تضيع صلاحية محفوظة في صف قديم من ui_navigation_items. */
    const LEGACY_PERM_ALIASES = {
      "screen.exceptions": "report.exceptions",
      "receiving.create": "transfer.receive",
      "receiving.edit_status": "transfer.edit_same_day",
      "receiving.edit_notes": "transfer.edit_same_day",
      "receiving.cancel": "transfer.cancel",
      "errors.create": "errors.add",
      "errors.export": "errors.export_branch",
      "errors.print": "errors.export_sheet",
      "exceptions.view_notes": "report.exceptions",
      "exceptions.export": "report.exceptions",
      "relations.open": "screen.relations",
      "relations.resolve": "relations.receive_to_sorting",
      "reports.export_excel": "reports.export",
      "reports.export_csv": "reports.export",
      "reports.export_pdf": "reports.export",
      "reports.lifecycle": "report.barcode_status",
      "archive.view": "records.archive",
      "audit.view": "admin.audit",
      "admin.monitor": "admin.audit",
      "admin.settings": "admin.manage_ui",
      "admin.permissions": "admin.manage_roles",
      "admin.backup": "admin.backup_download",
      /* v32 — مفاتيح اتشالت من جدول الصلاحيات، وكل واحد منها بيترجم للبديل
         اللي بيقوم بنفس الشغل. اللي معاه المفتاح القديم في صف دور قديم أو في
         ui_navigation_items بيفضل شغال، من غير ما نمسح الصلاحية من إيده. */
      "receiving.accept_exception": "transfer.receive",
      "receiving.edit_same_day": "transfer.edit_same_day",
      "receiving.manual_entry": "transfer.receive",
      "receiving.mark_error": "transfer.receive",
      "receiving.mark_relations": "transfer.receive",
      "receiving.mark_valid": "transfer.receive",
      "receiving.resolve_error": "transfer.resolve_pending",
      "receiving.resolve_relations": "transfer.resolve_pending",
      "receiving.scan_barcode": "transfer.receive",
      "errors.add_manual": "errors.add",
      "errors.resolve": "transfer.resolve_pending",
      "report.barcode_status": "screen.reports",
      "report.branch_errors": "screen.reports",
      "report.relations": "screen.reports",
      "records.unarchive": "archive.restore",
      "records.edit_anytime_override": "transfer.edit_same_day",
      "dispatch.edit_target_branch": "dispatch.change_branch",
      "admin.manage_users": "admin.users",
      "admin.storage": "admin.storage_view"
    };

    const PERM_ALIAS_BACK = (function () {
      const map = {};
      Object.keys(LEGACY_PERM_ALIASES).forEach(function (legacy) {
        const target = LEGACY_PERM_ALIASES[legacy];
        (map[target] = map[target] || []).push(legacy);
      });
      return map;
    })();

    /* v32 — أربعة مفاتيح اتشالت من الجدول ومفيش لها بديل (الميزة نفسها مش
       موجودة في البرنامج). أي صف قديم لسه شايلهم بيرجع فاضي، يعني مفيش صلاحية،
       بدل ما يفتح حاجة بالغلط. */
    const RETIRED_PERM_KEYS = {
      "receiving.override_sorting_lock": true,
      "transfer.edit_code": true,
      "errors.export_all": true,
      "admin.branches": true
    };

    function resolvePermKey(key) {
      const raw = String(key == null ? "" : key).trim();
      if (!raw) return "";
      if (LEGACY_PERM_ALIASES[raw]) return LEGACY_PERM_ALIASES[raw];
      if (RETIRED_PERM_KEYS[raw]) return "";
      return raw;
    }

    function staticPermGroups() {
      return DB_PERM_CATALOG.map(function (g) {
        return { group: g.group, perms: g.perms.map(function (p) { return { key: p.key, label: p.label }; }) };
      });
    }

    let PERM_GROUPS = staticPermGroups();
    let ALL_PERMS = PERM_GROUPS.reduce(function (acc, g) { return acc.concat(g.perms); }, []);
    let DB_PERM_KEYS = new Set(ALL_PERMS.map(function (p) { return p.key; }));

    /* v116 — مفتاح شاشة «متابعة المراجعين». مفتاح معروف في البرنامج، فبيتحسب
       حتى لو صف المفتاح لسه ما اتضافش في جدول permissions. */
    const REVIEWERS_SCREEN_PERM = "screen.reviewers";
    DB_PERM_KEYS.add(REVIEWERS_SCREEN_PERM);

    /* قائمة الاختيار في نافذة الصلاحيات تُبنى من جدول permissions نفسه:
       لا تُعرض إلا المفاتيح الموجودة فعلًا في القاعدة، وأي مفتاح جديد هناك
       يظهر تلقائيًا في مجموعة مستقلة حتى لا يفقده مدير النظام. */
    function refreshPermCatalog() {
      const available = (permCatalog || []).map(function (p) { return p && p.perm_key; }).filter(Boolean);
      if (!available.length) {
        PERM_GROUPS = staticPermGroups();
      } else {
        const availableSet = new Set(available);
        const groups = staticPermGroups().map(function (g) {
          return { group: g.group, perms: g.perms.filter(function (p) { return availableSet.has(p.key); }) };
        }).filter(function (g) { return g.perms.length; });
        const known = new Set();
        DB_PERM_CATALOG.forEach(function (g) { g.perms.forEach(function (p) { known.add(p.key); }); });
        const extras = available.filter(function (k) { return !known.has(k); }).sort();
        if (extras.length) {
          groups.push({ group: "صلاحيات أخرى في قاعدة البيانات", perms: extras.map(function (k) { return { key: k, label: k }; }) });
        }
        PERM_GROUPS = groups;
      }
      ALL_PERMS = PERM_GROUPS.reduce(function (acc, g) { return acc.concat(g.perms); }, []);
      DB_PERM_KEYS = new Set(ALL_PERMS.map(function (p) { return p.key; }));
      DB_PERM_KEYS.add(REVIEWERS_SCREEN_PERM);
    }

    /* صلاحيات الأدوار الافتراضية — تُستخدم فقط عندما يكون جدول permissions فارغًا
       أو عندما لا تصل أي صلاحيات لهذا المستخدم. المفاتيح هنا مفاتيح قاعدة البيانات. */
    const DEFAULT_ROLE_PERMS = {
      admin: ["*"],
      supervisor: [
        "screen.receiving", "screen.branch_receipts", "branch_receipts.add", "branch_receipts.cancel",
        "screen.errors", "screen.relations", "report.exceptions", "screen.dispatch", "screen.reports",
        "transfer.receive", "transfer.edit_same_day", "transfer.cancel",
        "errors.add", "errors.copy", "errors.export_sheet", "errors.export_branch",
        "relations.receive_to_sorting",
        "dispatch.create", "dispatch.change_branch", "screen.dispatch_delivery", "dispatch.deliver",
        "reports.export",
        "records.archive", "archive.restore", "admin.audit"
      ],
      reviewer: [
        "screen.receiving", "screen.branch_receipts", "branch_receipts.add", "branch_receipts.cancel",
        "screen.errors", "screen.relations", "report.exceptions", "screen.dispatch", "screen.reports",
        "transfer.receive", "transfer.edit_same_day",
        "errors.add", "errors.export_sheet", "errors.copy",
        "dispatch.create",
        "reports.export",
        "records.archive"
      ],
      relations: [
        "screen.relations", "report.exceptions", "screen.reports",
        "relations.receive_to_sorting",
        "reports.export"
      ]
    };

    const ROLE_LABELS = {
      admin: "مدير النظام (Admin)",
      supervisor: "مشرف مراجعة",
      reviewer: "مراجع استقبال",
      relations: "مسؤول علاقات عامة"
    };

    const STATUS_LABELS = {
      delivered_to_sorting: { text: "مستلم صحيح", cls: "b-green" },
      pending_error: { text: "معلق خطأ", cls: "b-red" },
      pending_relations: { text: "معلق علاقات", cls: "b-amber" },
      accepted_exception: { text: "مقبول كاستثناء", cls: "b-blue" },
      cancelled: { text: "ملغي", cls: "b-gray" }
    };

    function escapeHtml(val) {
      return String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function padTwoDigits(val) {
      const digits = String(val ?? "").replace(/\D/g, "");
      if (!digits) return "--";
      return digits.slice(-2).padStart(2, "0");
    }

    function formatBranch3(code) {
      return String(code ?? "").replace(/\D/g, "").padStart(3, "0");
    }

    function findBranchByQuery(query) {
      const raw = String(query ?? "").trim();
      if (!raw) return null;

      const exactCodeMatch = raw.match(/\b0*(\d{1,3})\b/) || raw.match(/^0*(\d+)$/);
      if (exactCodeMatch) {
        const num = parseInt(exactCodeMatch[1], 10);
        const byNum = BRANCHES.find((b) => Number(b.code) === num);
        if (byNum) return byNum;
      }

      const lower = raw.toLowerCase();
      return (
        BRANCHES.find(
          (b) =>
            b.name.toLowerCase().includes(lower) ||
            formatBranch3(b.code) === raw ||
            String(b.code) === raw
        ) || null
      );
    }

    /* القوائم المرجعية المضمنة — تُستخدم فقط إذا كان الجدول المعني فارغًا في قاعدة البيانات */
    const DEFAULT_LOOKUPS = {
      mistakes: ["نقص مستندات / مرفقات", "خطأ في اسم المريض", "خطأ في جهة التعاقد (Contract)", "عدم وضوح الباركود", "انتهاء صلاحية الموافقة"],
      relationsReps: ["أستاذ / كريم حسن", "أستاذة / منى عادل", "أستاذ / محمود سمير"],
      contracts: ["شركة التأمين الصحي", "نقابة المهندسين", "بنك مصر", "مجموعة العربي"],
      authorities: ["مدير الفرع", "مدير التعاقدات", "رئيس قطاع الفروع"]
    };

    /* مفاتيح الشاشات الحقيقية في هذا الملف — أي مفتاح آخر في ui_navigation_items لا يقود إلى شاشة */
    const SCREEN_KEYS = ["receiving", "branchreceipt", "cashreview", "reviewers", "errors", "errorlog", "relations", "exceptions", "dispatch", "reports", "admin"];

    function defaultNavItems() {
      return [
        { key: "receiving", label: "استلام التحويلات", perm: "screen.receiving", visible: true },
        /* v197 — شاشة استلام الفروع بقت جوه البرنامج بدل الإكستنشن المنفصلة */
        { key: "branchreceipt", label: "استلام الفروع", perm: "screen.branch_receipts", visible: true },
        { key: "cashreview", label: "مراجعة النقدي (Work amount)", perm: "transfer.receive", visible: true },
        { key: "reviewers", label: "متابعة المراجعين", perm: "screen.reviewers", visible: true },
        { key: "errors", label: "أخطاء الفروع", perm: "screen.errors", visible: true },
        /* v168 — شيلنا بندين من القايمة: «سجل متابعة الأخطاء» و«سجل الاستثناءات».
           v180 — «سجل الاستثناءات» رجع بطلب أحمد: هو المكان اللي بيتشاف فيه مين
           قبل الاستثناء وامتى، وزرار قبول الاستثناء بيسجل فيه. «سجل متابعة
           الأخطاء» لسه بره القايمة (شاشته وكودها زي ما هما). */
        { key: "relations", label: "معلقات العلاقات", perm: "screen.relations", visible: true },
        { key: "exceptions", label: "سجل الاستثناءات", perm: "report.exceptions", visible: true },
        { key: "dispatch", label: "إنزال التحويلات للفروع", perm: "screen.dispatch", visible: true },
        { key: "reports", label: "التقارير وتاريخ الكود", perm: "screen.reports", visible: true },
        { key: "admin", label: "لوحة الأدمن والواجهة", perm: "screen.admin_panel", visible: true }
      ];
    }

    /* v182 — اسم البند في القايمة الجانبية حسب اللغة:
       - عربي: اسمه اللي كتبه هو في «إدارة المستخدمين والواجهة» زي ما هو.
       - إنجليزي: الاسم الإنجليزي المدمج للشاشة المعروفة، مش الاسم المخزّن.
       - مفتاح مش معروف للبناء: الاسم المخزّن زي ما هو (ومفيش شاشة له أصلًا). */
    function navLabelFor(item) {
      const key = String((item && item.key) || "");
      const stored = String((item && item.label) || "");
      const builtin = defaultNavItems().find(function (d) { return d.key === key; });
      if (!builtin) return stored || key;
      let en = false;
      try { en = Boolean(window.AlfaI18n && window.AlfaI18n.lang === "en"); } catch (e) {}
      if (!en) return stored || builtin.label;
      try {
        const t = window.AlfaI18n.t(builtin.label);
        if (t && t !== builtin.label) return t;
      } catch (e) { /* القاموس مش محمّل */ }
      return builtin.label;
    }

    /* مفتاح الشاشة القادم من ui_navigation_items قد يكون اسمًا قديمًا غير موجود في
       جدول permissions؛ نترجمه إلى مفتاح قاعدة البيانات، وإذا لم يكن معروفًا نرجع
       لمفتاح الشاشة الافتراضي حتى لا تختفي شاشة بسبب صف قديم في القاعدة. */
    function normalizeNavPerm(requiredPermKey, navKey) {
      /* v116 — بند «متابعة المراجعين» مربوط بمفتاحه هو: صف قديم في
         ui_navigation_items بمفتاح تاني ميفتحهوش لمراجع. */
      if (navKey === "reviewers") return REVIEWERS_SCREEN_PERM;
      const fallbackItem = defaultNavItems().find(function (d) { return d.key === navKey; });
      const fallback = fallbackItem ? fallbackItem.perm : "";
      const raw = String(requiredPermKey == null ? "" : requiredPermKey).trim();
      if (!raw) return fallback;
      const resolved = resolvePermKey(raw);
      return DB_PERM_KEYS.has(resolved) ? resolved : fallback;
    }

    /* دمج قائمة التنقل القادمة من قاعدة البيانات مع قائمة الشاشات المضمنة.
       الصفوف ذات المفتاح غير المعروف تُتجاهل بدل أن تُفرغ الشاشة كلها. */
    function mergeNavigation(rows) {
      const merged = defaultNavItems().map(function (item) { return { ...item }; });
      const byKey = {};
      merged.forEach(function (item) { byKey[item.key] = item; });
      const ignored = [];
      (rows || []).forEach(function (row) {
        const key = row && row.nav_key ? String(row.nav_key) : "";
        const target = byKey[key];
        if (!target) {
          /* v180 — مفتاح شاشة حقيقية مخفي بالسكربت (زي «سجل متابعة الأخطاء») مش صف
             غلط في القاعدة، فمش بنشتكي منه. التحذير بيفضل للمفاتيح اللي مالهاش شاشة خالص. */
          if (key && SCREEN_KEYS.indexOf(key) === -1) ignored.push(key);
          return;
        }
        target.id = row.id;
        if (row.label_ar) target.label = row.label_ar;
        if (row.required_perm_key) target.perm = normalizeNavPerm(row.required_perm_key, target.key);
        target.visible = row.is_visible !== false;
        if (row.sort_order != null) target.sortOrder = Number(row.sort_order);
      });
      merged.forEach(function (item, idx) {
        if (item.sortOrder == null) item.sortOrder = 1000 + idx;
        if (!item.perm) item.perm = defaultNavItems().find(function (d) { return d.key === item.key; }).perm;
      });
      merged.sort(function (a, b) { return a.sortOrder - b.sortOrder; });
      /* v38 — أي بند لسه مالوش صف مخزّن في ui_navigation_items بيتحط جنب جاره
         المنطقي بدل ما يروح آخر القائمة لما يكون فيه ترتيب مخزّن. */
      const unstoredCashIdx = merged.findIndex(function (x) { return x.key === "cashreview" && !x.id; });
      if (unstoredCashIdx !== -1) {
        const movedCash = merged.splice(unstoredCashIdx, 1)[0];
        const receiveIdx = merged.findIndex(function (x) { return x.key === "receiving"; });
        merged.splice(receiveIdx === -1 ? 0 : receiveIdx + 1, 0, movedCash);
      }
      const unstoredBranchRecIdx = merged.findIndex(function (x) { return x.key === "branchreceipt" && !x.id; });
      if (unstoredBranchRecIdx !== -1) {
        const movedRec = merged.splice(unstoredBranchRecIdx, 1)[0];
        const recvAnchor = merged.findIndex(function (x) { return x.key === "receiving"; });
        merged.splice(recvAnchor === -1 ? 0 : recvAnchor + 1, 0, movedRec);
      }
      const unstoredLogIdx = merged.findIndex(function (x) { return x.key === "errorlog" && !x.id; });
      if (unstoredLogIdx !== -1) {
        const moved = merged.splice(unstoredLogIdx, 1)[0];
        const errorsIdx = merged.findIndex(function (x) { return x.key === "errors"; });
        merged.splice(errorsIdx === -1 ? merged.length : errorsIdx + 1, 0, moved);
      }
      return { nav: merged, ignored: ignored };
    }

    function defaultState() {
      return {
        currentUser: null,
        ui: {
          appTitle: "نظام استلام ومتابعة التحويلات",
          companyName: "إدارة المراجعة والفرز",
          primaryColor: "#0f4c81",
          darkMode: false,
          bannerActive: false,
          bannerText: "",
          nav: defaultNavItems()
        },
        users: [],
        branches: [],
        lookups: { mistakes: [], relationsReps: [], contracts: [], authorities: [] },
        lookupAdmin: { branch: [], mistake: [], relations_rep: [], contract: [], authority: [] },
        transfers: [],
        errors: [],
        relationsCases: [],
        exceptions: [],
        dispatches: [],
        lifecycle: [],
        auditLogs: [],
        archivedItems: []
      };
    }

    const stateStore = window.AlfaState.create(defaultState());
    let state = stateStore.get();
    let fullRenderRevision = 0;
    let screenRefreshTimer = null;
    const screenEventRoutes = Object.freeze({
      "archive.transferDeleted": "all",
      "admin.cleanupCompleted": "all",
      "admin.branchSaved": "branches",
      "receiving.transferSaved": "all",
      "receiving.fromErrorSaved": "all",
      "errors.errorSaved": "all",
      "errors.closedAfterDispatch": "all",
      "errors.closedManually": "all",
      "transfers.statusChangedLocal": "all",
      "relations.pendingCaseSaved": "all",
      "exceptions.acceptedSaved": "all",
      "errors.pendingStatusLocal": "all"
    });
    stateStore.subscribe(function (next, previous, info) {
      const route = info && screenEventRoutes[info.type];
      if (!route || !session) return; // Never refresh protected screens while logged out.
      const revisionAtEvent = fullRenderRevision;
      if (screenRefreshTimer !== null) clearTimeout(screenRefreshTimer);
      screenRefreshTimer = setTimeout(function () {
        screenRefreshTimer = null;
        if (!session || revisionAtEvent !== fullRenderRevision) return;
        try {
          if (route === "all") renderAll();
          else if (route === "branches") { populateSelects(); renderHeaderAndNav(); }
        } catch (err) { console.warn("State screen refresh failed", err); }
      }, 0);
    });

    let eventsBound = false;
    let activeScreen = "receiving";
    let activeReportTab = "r_barcode";
    let editingTransferId = null;

    /* ترقية: إضافة شاشة سجل الاستثناءات للقائمة والصلاحيات في النسخ المحفوظة سابقًا */
    function ensureExceptionsNav() {
      if (!state.ui) state.ui = {};
      if (!Array.isArray(state.ui.nav)) state.ui.nav = [];
      /* v168 — بند «سجل الاستثناءات» اتشال من القايمة (شاشته لسه موجودة،
         والبيانات بتتعرض في تبويب «الاستثناءات» جوه التقارير) */
      // Keep the exact permissions selected by the administrator.
      // Opening a screen must never grant the actions inside it.
      (state.users || []).forEach(u => { if (!Array.isArray(u.permissions)) u.permissions = []; });
      if (state.currentUser && !Array.isArray(state.currentUser.permissions)) state.currentUser.permissions = [];
      const applyScope = (u) => {
        if (!u) return;
        u.dataScope = scopeOfUser(u);
      };
      (state.users || []).forEach(applyScope);
      applyScope(state.currentUser);
      saveState();
    }

    /* ============================================================
       v24 — طبقة البيانات: Supabase بدل localStorage
       ============================================================ */

    let sb = null;
    let session = null;
    let profileRow = null;
    let currentProfileId = null;
    let uiSettingsId = null;
    let uiSettingsRow = null;
    let branchesFallbackUsed = false;
    let lookupsFallbackUsed = [];
    let navIgnoredKeys = [];
    let loadErrors = [];
    let permCatalog = [];
    let roleCatalog = [];
    let rolePermLinks = [];
    const profileNames = {};
    const lookupIds = { mistakes: {}, relationsReps: {}, contracts: {}, authorities: {} };

    /* v42 — أزرار الصفوف بتبعت المعرّف كنص جوه data-onclick="...('${id}')"، بينما id الصف جاي من القاعدة
       رقم (bigint/integer). المقارنة الصارمة === كانت بتفشل (5 !== "5") والدالة كانت بترجع في صمت.
       كل مقارنة معرّف بين زرار وصف لازم تعدي من هنا. */
    function sameId(a, b) {
      return a != null && b != null && String(a) === String(b);
    }

    function uuid() {
      if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
      return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    }

    function nowIso() { return new Date().toISOString(); }

    function formatTimestamp(iso) {
      if (!iso) return "";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "";
      /* v181 — في الإنجليزي التاريخ بأرقام لاتينية وبترتيب إنجليزي (كان بيفضل عربي) */
      try {
        if (window.AlfaI18n && window.AlfaI18n.lang === "en") {
          return d.toLocaleString("en-GB", { timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });
        }
      } catch (e) { /* تجاهل */ }
      return d.toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });
    }

    function uniqueStrings(list) {
      const out = [];
      (list || []).forEach(function (v) {
        const s = String(v == null ? "" : v).trim();
        if (s && out.indexOf(s) < 0) out.push(s);
      });
      return out;
    }

    /* v160 — لو التخزين اتملى، البانر بيقعد فوق شاشة النقدي وشاشة الأخطاء
       لحد ما يتفرّغ مكان أو المستخدم يقفله. */
    const STORAGE_FULL_KEY = "alfa_storage_full";
    let storageFullOn = false;
    function storageFailureOf(error) {
      if (!error) return false;
      const code = String(error.code || "");
      const msg = String(error.message || error || "");
      return code === "STORAGE_FULL" || code === "STORAGE_WRITE_FAILED" || /مساحة تخزين|QuotaExceeded|quota|storage/i.test(msg);
    }
    let storageFlagLoaded = false;
    function renderStorageBanner() {
      if (!storageFlagLoaded) {
        storageFlagLoaded = true;
        try { storageFullOn = localStorage.getItem(STORAGE_FULL_KEY) === "1"; } catch (e) {}
        /* العلم نفسه ممكن مايتكتبش وقت الامتلاء، فبنسأل التخزين بنفسه: لو حتى
           كيلوبايتين مش بيتكتبوا، يبقى لسه مليان. */
        if (!storageFullOn) {
          try {
            localStorage.setItem("alfa_storage_probe", "x".repeat(2048));
            localStorage.removeItem("alfa_storage_probe");
          } catch (e) { storageFullOn = true; }
        }
      }
      ["storageFullBannerCash", "storageFullBannerErrors"].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        if (!storageFullOn) { el.hidden = true; el.innerHTML = ""; return; }
        el.hidden = false;
        el.innerHTML = escapeHtml("مساحة تخزين النسخة التجريبية في المتصفح اتملت — أي حفظ جديد مش هيتكتب، وآخر سطور ممكن تكون ضاعت.") +
          '<span class="storage-full-sub">' +
          escapeHtml("امسح قرارات قديمة أو اقفل تبويبات تانية، وبعدين جرّب تاني. الحل الدايم: تشغيل النسخة على السيرفر، لأنها بتخزّن على السيرفر مش في المتصفح.") +
          '</span><button type="button" class="btn-light storage-full-close" data-onclick="dismissStorageBanner()">إخفاء</button>';
      });
    }
    function markStorageFull() {
      if (storageFullOn) return;
      storageFullOn = true;
      try { localStorage.setItem(STORAGE_FULL_KEY, "1"); } catch (e) {}
      renderStorageBanner();
    }
    function clearStorageFull() {
      if (!storageFullOn) return;
      storageFullOn = false;
      try { localStorage.removeItem(STORAGE_FULL_KEY); } catch (e) {}
      renderStorageBanner();
    }
    window.dismissStorageBanner = function () { clearStorageFull(); };

    function pgErrorText(error) {
      if (!error) return "خطأ غير معروف";
      try { if (storageFailureOf(error)) markStorageFull(); } catch (e) {}
      const code = error.code || "";
      const msg = error.message || String(error);
      const extra = (error.details ? " | " + error.details : "") + (error.hint ? " | " + error.hint : "");
      if (/invalid login credentials/i.test(msg)) return "اسم المستخدم أو كلمة المرور غير صحيحة";
      if (/email not confirmed/i.test(msg)) return "البريد الإلكتروني للحساب غير مؤكد";
      if (code === "42501" || /row-level security|permission denied|not allowed/i.test(msg)) {
        return "غير مسموح لك بهذه العملية بموجب صلاحيات قاعدة البيانات (RLS): " + msg + extra;
      }
      if (code === "42P01" || code === "42703") return "الجدول أو العمود غير موجود في قاعدة البيانات: " + msg + extra;
      if (code === "23505") return "القيمة مكررة ولا يسمح بها الجدول: " + msg + extra;
      if (code === "23503") return "مرجع غير موجود في جدول آخر: " + msg + extra;
      if (code === "PGRST116") return "لم يتم العثور على السجل: " + msg + extra;
      return msg + extra;
    }

    function showWriteIssue(screen, message) {
      const panel = document.getElementById("screen-" + screen);
      if (!panel) return;
      let notice = panel.querySelector(".screen-write-issue");
      if (!notice) {
        notice = document.createElement("p"); notice.className="screen-write-issue receipt-field-issue";
        notice.setAttribute("role","status"); panel.prepend(notice);
      }
      notice.textContent=message || ""; notice.hidden=!message;
    }
    function writeIssueText(label,error) {
      const definite = error?.code && !/^(?:08|PGRST5)/.test(String(error.code));
      return label + ": " + (definite ? "الطلب اترفض. " : "تعذّر تأكيد الحفظ. حدّث السجل قبل التكرار. ") + pgErrorText(error);
    }
    function reportDbError(label, error) {
      const banner = document.getElementById("dbErrorBanner");
      const detail = document.getElementById("dbErrorDetail");
      if (banner && detail) {
        detail.textContent = label + ": " + pgErrorText(error);
        banner.classList.add("show");
      }
      showToast("تعذر حفظ العملية: " + label);
      console.error("[Supabase] " + label, error);
    }

    const writeQueue = [];
    let writeBusy = false;

    function enqueueWrite(label, fn) {
      writeQueue.push({ label: label, fn: fn, screen:activeScreen });
      drainWriteQueue();
    }

    async function drainWriteQueue() {
      if (writeBusy) return;
      writeBusy = true;
      try {
        while (writeQueue.length) {
          const job = writeQueue.shift();
          try { await job.fn(); }
          catch (e) {
            showWriteIssue(job.screen, writeIssueText(job.label,e));
            window.AlfaDiagnostics.report({type:"db",stage:"writeQueue.failed",screen:job.screen,code:e && e.code});
            reportDbError(job.label, e);
          }
        }
      } finally { writeBusy = false; }
    }

    /* ============================================================
       v27 — الهوية الحقيقية للسجلات
       أعمدة id في هذه الجداول من نوع bigint/integer وتتولد داخل قاعدة
       البيانات، لذلك لا ترسل الواجهة أي id عند الإدراج إطلاقًا، وتأخذ
       المعرّف الحقيقي من الصف الذي ترجعه القاعدة، وتحفظ خريطة من المعرّف
       المحلي (المؤقت) إلى المعرّف الحقيقي حتى تظل الصفوف المرتبطة
       والواجهة التي رسمت الصف قبل انتهاء الحفظ تعمل.
       الاستثناء الوحيد: profiles.id وهو uuid مطابق لحساب الدخول.
       ============================================================ */
    const DB_GENERATED_ID_TABLES = [
      "transfers", "transfer_errors", "relations_cases", "transfer_exceptions",
      "branch_dispatches", "transfer_lifecycle_events", "audit_logs",
      "error_catalog", "contracts", "relations_reps", "exception_authorities",
      "branches", "ui_settings", "ui_navigation_items", "ui_lookup_lists"
    ];

    /* أعمدة مرتبطة بجداول أخرى قد تحمل معرّفًا محليًا مؤقتًا وقت الإدراج */
    const FK_COLUMNS = {
      transfer_errors: ["transfer_id", "error_catalog_id", "contract_id"],
      relations_cases: ["transfer_id", "rep_id"],
      transfer_exceptions: ["transfer_id"],
      branch_dispatches: ["transfer_id"],
      transfer_lifecycle_events: ["transfer_id"]
    };

    const localIdMap = new Map();

    /* يحوّل معرّفًا محليًا (مؤقتًا) إلى المعرّف الحقيقي في قاعدة البيانات */
    function realIdOf(value) {
      if (value == null) return value;
      const key = String(value);
      return localIdMap.has(key) ? localIdMap.get(key) : value;
    }

    // Supabase-generated primary/foreign keys in these tables are integers, not user UUIDs.
    function isPositiveDbInteger(value) {
      if (typeof value === "number") return Number.isSafeInteger(value) && value > 0;
      if (typeof value !== "string" || !/^[1-9][0-9]{0,18}$/.test(value)) return false;
      return value.length < 19 || value <= "9223372036854775807";
    }

    function prepareRowForInsert(table, row) {
      const payload = Object.assign({}, row);
      const localId = payload.id;
      /* لا نرسل id إلا للجداول التي لا يتولد معرّفها في القاعدة (profiles) */
      if (DB_GENERATED_ID_TABLES.indexOf(table) !== -1) delete payload.id;
      (FK_COLUMNS[table] || []).forEach(function (col) {
        if (payload[col] == null) return;
        const resolved = realIdOf(payload[col]);
        if (!isPositiveDbInteger(resolved)) throw new Error("تعذر تأكيد رقم السجل المرتبط من قاعدة البيانات (" + table + "." + col + ")");
        payload[col] = resolved;
      });
      return { payload: payload, localId: localId };
    }

    function rememberRealId(localId, saved) {
      if (localId == null || !saved || saved.id == null) return;
      localIdMap.set(String(localId), saved.id);
    }

    /* جداول لا نقرأ الصف بعد إدراجه: لا تحتاج معرّفًا، وسياسة القراءة عليها
       مقيّدة (audit_logs SELECT يحتاج admin.audit) فيرجع الإدراج بلا صف. */
    const INSERT_WITHOUT_READBACK = ["audit_logs"];

    async function dbInsert(table, row) {
      const prepared = prepareRowForInsert(table, row);
      if (INSERT_WITHOUT_READBACK.indexOf(table) !== -1) {
        const res = await sb.from(table).insert(prepared.payload);
        if (res.error) throw res.error;
        clearStorageFull();
        return null;
      }
      const res = await sb.from(table).insert(prepared.payload).select("id");
      if (res.error) throw res.error;
      clearStorageFull();
      if (!res.data || !res.data.length) throw new Error("لم تُحفظ البيانات في جدول " + table + " (لم يرجع السجل المحفوظ)");
      const saved = res.data[0];
      rememberRealId(prepared.localId, saved);
      return saved;
    }

    async function dbInsertMany(table, rows) {
      if (!rows || !rows.length) return [];
      const prepared = rows.map(function (r) { return prepareRowForInsert(table, r); });
      const res = await sb.from(table).insert(prepared.map(function (p) { return p.payload; })).select("id");
      if (res.error) throw res.error;
      if (!res.data || res.data.length !== rows.length) {
        throw new Error("لم تُحفظ كل الصفوف في جدول " + table + " (" + ((res.data && res.data.length) || 0) + " من " + rows.length + ")");
      }
      prepared.forEach(function (p, i) { rememberRealId(p.localId, res.data[i]); });
      return res.data;
    }

    async function dbUpdate(table, id, patch) {
      const res = await sb.from(table).update(patch).eq("id", realIdOf(id)).select("id");
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw new Error("لم يتم تحديث أي سجل في جدول " + table + " — السجل غير موجود أو صلاحيات RLS تمنع التعديل");
      clearStorageFull();
      return res.data[0];
    }

    async function dbUpdateWhere(table, column, values, patch) {
      const list = (values || []).filter(function (v) { return v != null && v !== ""; }).map(realIdOf);
      if (!list.length) return;
      const res = await sb.from(table).update(patch).in(column, list);
      if (res.error) throw res.error;
      clearStorageFull();
    }

    async function dbDeleteIds(table, ids) {
      const list = (ids || []).filter(Boolean).map(realIdOf);
      if (!list.length) return;
      const res = await sb.from(table).delete().in("id", list).select("id");
      if (res.error) throw res.error;
      clearStorageFull();
      if (!res.data || !res.data.length) throw new Error("لم يتم حذف أي سجل من جدول " + table + " — قد تكون صلاحيات RLS تمنع الحذف");
    }

    async function dbDeleteWhere(table, column, values) {
      const list = (values || []).filter(Boolean).map(realIdOf);
      if (!list.length) return;
      const res = await sb.from(table).delete().in(column, list);
      if (res.error) throw res.error;
      clearStorageFull();
    }

    /* ---------------- شاشات الإقلاع ---------------- */

    window.__bootSignOut = boundGuard(function () { doSignOut(); });

    async function doSignOut() {
      try { if (sb) await sb.auth.signOut(); } catch (e) { console.warn(e); }
      session = null;
      profileRow = null;
      currentProfileId = null;
      storageStats = null;
      storageStatsAt = null;
      lastActiveAdminTab = null;
      state = stateStore.replace(defaultState());
      setLoginError("");
      showBootPanel("bootLogin");
    }

    function showBootPanel(id) {
      ["bootConfig", "bootLogin", "bootLoading", "bootNoProfile", "bootFatal"].forEach(function (p) {
        const el = document.getElementById(p);
        if (el) el.style.display = p === id ? "block" : "none";
      });
      const overlay = document.getElementById("bootOverlay");
      if (overlay) overlay.style.display = "flex";
      document.body.classList.add("booting");
    }

    function hideBoot() {
      const overlay = document.getElementById("bootOverlay");
      if (overlay) overlay.style.display = "none";
      document.body.classList.remove("booting");
    }

    function setLoginError(message) {
      const el = document.getElementById("loginError");
      if (!el) return;
      if (message) { el.textContent = message; el.classList.add("show"); }
      else { el.textContent = ""; el.classList.remove("show"); }
    }

    function showLoadErrors() {
      const banner = document.getElementById("dbErrorBanner");
      const detail = document.getElementById("dbErrorDetail");
      if (!banner || !detail) return;
      detail.textContent = "تعذر تحميل " + loadErrors.length + " جدول: " +
        loadErrors.map(function (e) { return "[" + e.table + "] " + e.message; }).join(" • ");
      banner.classList.add("show");
    }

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

    /* ============================================================
       v84 — إضافة تانية لنفس الكود.
       الكود اللي اتسجل قبل كده (مستلم صحيح) ليه سطر واحد في transfers،
       والقاعدة بترفض سطر تاني لنفس الباركود، فالإضافة التانية بتتسجل على
       نفس السطر: الاستلام بيتجدد بتاريخ النهارده وباسم اللي بيستلم، والسبب
       الإجباري بيتحفظ في receipt_notes وفي حدث الاستلام. الاستلام القديم
       بيفضل في تاريخ الكود، ومفيش حاجة من بياناته بتتمسح.
       ============================================================ */
    let reAddTarget = null;
    /* v151 — «آخر حركة على الكود» بنفس الصيغة في كل نوافذ التأكيد */
    function lastMovementText(code) {
      const evs = (state.lifecycle || []).filter(function (e) { return e.barcode === code; });
      const last = evs.slice().sort(function (a, b) {
        return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
      })[0];
      if (!last) return "";
      return "آخر حركة على الكود: «" + (last.title || last.type || "حركة") + "»" +
        (last.actorName ? " بواسطة " + last.actorName : "") +
        (last.at ? " بتاريخ " + last.at : "") + ".";
    }

    function openReAddPanel(info) {
      if (!info || !info.code) return;
      if (!isPositiveDbInteger(realIdOf(info.id))) {
        receiptIssues({ barcodeInput: receiptExistingMessage(info) });
        return;
      }
      reAddTarget = { id: info.id, code: info.code, status: info.status, receivedAt: info.receivedAt, name: info.name };
      document.getElementById("panelRelations").classList.remove("open");
      document.getElementById("panelException").classList.remove("open");
      document.getElementById("panelReAdd").classList.add("open");
      const statusText = (STATUS_LABELS[info.status] || {}).text || info.status || "-";
      const when = formatTimestamp(info.receivedAt) || "-";
      const who = String(info.name || "").trim();
      /* v151 — آخر حركة على الكود (إيه، مين، إمتى) جنب الحالة الحالية، عشان
         يشوف بعينه إنه كان متسلم/متعمله إنزال قبل ما يأكد الاستلام التاني. */
      document.getElementById("reAddSummary").innerHTML = [
        "الكود " + info.code + " استلمته قبل كده — الحالة الحالية: " + statusText + ".",
        lastMovementText(info.code),
        "الاستلام السابق: " + statusText + " بتاريخ " + when + (who ? " بواسطة " + who : "") + ".",
        "لو عايز تستلمه تاني: أكد الاستلام تاني واكتب السبب — السبب بيتسجل في الحركة، " +
        "والاستلام القديم بيفضل في تاريخ الكود، وسطر التحويل بيتحدّث لاستلام النهارده."
      ].filter(Boolean).map(escapeHtml).join("<br>");
      document.getElementById("reAddReason").value = "";
      receiptIssue("reAddReason", "");
      document.getElementById("reAddReason").focus();
    }
    function closeReAddPanel() {
      reAddTarget = null;
      const panel = document.getElementById("panelReAdd");
      if (panel) panel.classList.remove("open");
      const field = document.getElementById("reAddReason");
      if (field) field.value = "";
      receiptIssue("reAddReason", "");
    }
    function submitReAdd() {
      if (!reAddTarget) return;
      const reasonField = document.getElementById("reAddReason");
      const reason = String(reasonField.value || "").trim().slice(0, 200);
      if (!reason) {
        receiptIssue("reAddReason", "لازم تكتب سبب الاستلام التاني — مفيش حفظ من غير سبب.");
        reasonField.focus();
        return;
      }
      const target = reAddTarget;
      const code = target.code;
      if (receivingInProgress.has(code)) { showToast("الكود ده بيتحفظ، استنى تأكيد الحفظ"); return; }
      receivingInProgress.add(code);
      updateReceiptProgress();
      const user = getCurrentUser();
      const now = nowIso();
      const previous = {
        status: (STATUS_LABELS[target.status] || {}).text || target.status || "-",
        at: formatTimestamp(target.receivedAt) || "-",
        who: String(target.name || "").trim() || "غير محدد"
      };
      const patch = {
        status: "delivered_to_sorting",
        received_by: user.id || null,
        received_at: now,
        delivered_to_sorting_at: now,
        delivered_to_sorting_by: user.id || null,
        updated_by: user.id || null,
        updated_at: now
      };
      if (!receiptNotesUnsupported) patch.receipt_notes = reason;
      const button = document.getElementById("btnConfirmReAdd");
      if (button) button.disabled = true;
      enqueueWrite("تسجيل إضافة تانية للكود " + code, async () => {
        try {
          try {
            await dbUpdate("transfers", target.id, patch);
          } catch (notesError) {
            if (patch.receipt_notes && isMissingReceiptNotesColumn(notesError)) {
              receiptNotesUnsupported = true;
              delete patch.receipt_notes;
              showWriteIssue("receiving", "الاستلام التاني اتسجل، لكن السبب مش هيتحفظ في عمود receipt_notes لأنه مش موجود في قاعدة البيانات. السبب محفوظ في تاريخ الكود.");
              await dbUpdate("transfers", target.id, patch);
            } else throw notesError;
          }
          const row = state.transfers.find((t) => sameId(t.id, target.id));
          if (row) {
            row.status = "delivered_to_sorting";
            row.receivedBy = user.id || "";
            row.receivedByName = user.fullName || row.receivedByName;
            row.createdAt = now;
            row.createdAtText = formatTimestamp(now);
            row.deliveredAtText = formatTimestamp(now);
            row.receiptNotes = reason;
          }
          addLifecycleEvent(code, "RECEIVED_VALID", "استلام تاني لنفس الكود",
            "السبب: " + reason + " | الاستلام السابق: " + previous.status + " بتاريخ " + previous.at + " بواسطة " + previous.who,
            row ? row.branchName : "", { force: true });
          addAuditLog("الاستلام", "استلام تاني لنفس الكود — السبب: " + reason, code, row ? row.branchName : "");
          closeReAddPanel();
          saveState();
          renderAll();
          /* v145 — نفس القاعدة: الخانة تتفضى بعد تأكيد الحفظ بس */
          const reAddField = document.getElementById("barcodeInput");
          if (reAddField && String(reAddField.value || "").trim() === code) { reAddField.value = ""; updateParsedPreview(); }
          focusBarcodeField(true);
          showToast("تم تسجيل استلام تاني للكود " + code);
        } catch (error) {
          showWriteIssue("receiving", "الاستلام التاني ما اتسجلش: " + pgErrorText(error));
          receiptIssue("reAddReason", "الاستلام التاني ما اتسجلش. السبب اللي كتبته لسه موجود، جرّب تاني.");
        } finally {
          receivingInProgress.delete(code);
          updateReceiptProgress();
          if (button) button.disabled = false;
        }
      });
    }
    
    /* ============================================================
       v56 — شرح سبب التعليق على شاشة الاستلام، وتأكيد استلام المعلق
       كتحويل صحيح. التعليق بيتقفل (سجل العلاقات / سجل الخطأ) والرحلة
       بتفضل مسجلة في transfer_lifecycle_events، ومفيش كتابة قبل التأكيد.

       قرار الإسناد (سؤال مفتوح للمستخدم) في سطر واحد صريح:
       "colleague" = التحويل يفضل باسم اللي استلمه أصلاً، والمراجع
                     يتسجل في delivered_to_sorting_by وسجل الحركة.
       "reviewer"  = التحويل يتحول باسم المراجع، وده محتاج تعديل
                     transfers.received_by لغير المستلم الأصلي، والقاعدة
                     الحالية بترفضه بعد نفس اليوم إلا بصلاحية
                     records.edit_anytime_override أو تعديل trigger.
       ============================================================ */
    const RECEIPT_ON_BEHALF_ATTRIBUTION = "colleague";
    let currentReceiptHold = null;
    async function profileNameById(id) {
      if (!id) return "";
      try {
        const res = await sb.from("profiles").select("id,full_name,username").eq("id", id).limit(1);
        if (!res.error && res.data && res.data[0]) return res.data[0].full_name || res.data[0].username || "";
      } catch (_) {}
      return profileNames[id] || "";
    }
    async function readOpenHold(code, status) {
      if (status === "pending_relations") {
        const res = await sb.from("relations_cases")
          .select("id,transfer_id,rep_name,follow_up_notes,case_status,opened_by,opened_at")
          .eq("barcode_full", code).order("opened_at", { ascending: false }).limit(5);
        if (res.error) throw res.error;
        const row = (res.data || []).find(function (r) { return r.case_status !== "received_for_sorting"; });
        if (!row) return null;
        return { kind: "relations", id: row.id, transferId: row.transfer_id, repName: row.rep_name || "",
          notes: row.follow_up_notes || "", openedAt: row.opened_at, openedByName: await profileNameById(row.opened_by) };
      }
      if (status === "pending_error") {
        const res = await sb.from("transfer_errors")
          .select("id,transfer_id,acc_n,mistake,notes,created_by,created_at,is_resolved,is_archived")
          .eq("acc_n", code).order("created_at", { ascending: false }).limit(5);
        if (res.error) throw res.error;
        const row = (res.data || []).find(function (r) { return !r.is_resolved && !r.is_archived; });
        if (!row) return null;
        return { kind: "error", id: row.id, transferId: row.transfer_id, mistake: row.mistake || "",
          notes: row.notes || "", createdAt: row.created_at, createdByName: await profileNameById(row.created_by) };
      }
      return null;
    }
    function receiptHoldLines(hold) {
      if (!hold) return [];
      if (hold.kind === "relations") {
        return [
          "مسؤول العلاقات: " + (hold.repName || "غير محدد"),
          "الشروط / الملاحظات: " + (hold.notes || "لا توجد ملاحظات مسجلة"),
          "فُتح الملف: " + (formatTimestamp(hold.openedAt) || "-") + (hold.openedByName ? " — بواسطة " + hold.openedByName : "")
        ];
      }
      return [
        "نوع الخطأ: " + (hold.mistake || "غير محدد"),
        "المطلوب لحله: " + (hold.notes || "لا يوجد مطلوب مسجل"),
        "سُجل الخطأ: " + (formatTimestamp(hold.createdAt) || "-") + (hold.createdByName ? " — بواسطة " + hold.createdByName : "")
      ];
    }
    function renderReceiptHold(hold) {
      currentReceiptHold = hold || null;
      const box = document.getElementById("receiptHoldBox");
      if (!box) return;
      box.hidden = !hold;
      if (!hold) { document.getElementById("receiptHoldLines").innerHTML = ""; document.getElementById("receiptHoldTitle").textContent = ""; return; }
      document.getElementById("receiptHoldTitle").textContent =
        hold.kind === "relations" ? "التحويل ده معلق علاقات، مش مستلم صحيح" : "التحويل ده معلق خطأ، مش مستلم صحيح";
      document.getElementById("receiptHoldLines").innerHTML = receiptHoldLines(hold)
        .map(function (line) { return "<li>" + escapeHtml(line) + "</li>"; }).join("");
    }
    async function refreshTransferStatusFromDb(transferId, code) {
      const linked = state.transfers.find(function (t) { return (transferId && sameId(t.id, transferId)) || t.barcode === code; });
      if (!linked) return;
      try {
        const res = await sb.from("transfers").select("id,status,received_by,received_at").eq("id", realIdOf(linked.id)).limit(1);
        if (!res.error && res.data && res.data[0]) linked.status = res.data[0].status;
      } catch (_) {}
    }
    window.openReceiveOnBehalf = function () {
      const hold = currentReceiptHold;
      const code = document.getElementById("barcodeInput").value.trim();
      if (!hold || !code) { showToast("امسح كود التحويل المعلق الأول"); return; }
      if (!isActiveAdmin() && !hasPerm("transfer.resolve_pending")) {
        receiptIssues({ barcodeInput: "محتاج صلاحية تحويل المعلق إلى مستلم صحيح." });
        return;
      }
      const who = hold.kind === "relations" ? (hold.repName || "مسؤول غير محدد") : (hold.createdByName || "غير محدد");
      document.getElementById("receiveOnBehalfWho").textContent = code;
      const attribution = RECEIPT_ON_BEHALF_ATTRIBUTION === "colleague"
        ? "هيتسجل إنك أنت اللي قفلت التعليق وسلّمت للفرز، والتحويل بيفضل باسم اللي استلمه أصلاً."
        : "التحويل هيتحول باسمك أنت.";
      document.getElementById("receiveOnBehalfBody").innerHTML =
        "<p style=\"margin:0 0 6px; font-weight:800;\">" +
          escapeHtml(hold.kind === "relations" ? "معلق علاقات عند " + who : "معلق خطأ: " + (hold.mistake || "نوع غير محدد")) +
        "</p><ul class=\"receipt-hold-lines\">" +
          receiptHoldLines(hold).map(function (line) { return "<li>" + escapeHtml(line) + "</li>"; }).join("") +
        "</ul><p style=\"margin:0; color:var(--muted);\">" +
          escapeHtml(attribution) + " التعليق هيتقفل مش هيتشال، ورحلة الكود هتفضل مسجلة في سجل الحركة." +
        "</p>";
      const issue = document.getElementById("receiveOnBehalfIssue");
      issue.textContent = ""; issue.hidden = true;
      document.getElementById("btnConfirmReceiveOnBehalf").disabled = false;
      document.getElementById("receiveOnBehalfModal").classList.add("open");
    };
    window.closeReceiveOnBehalf = function () {
      document.getElementById("receiveOnBehalfModal").classList.remove("open");
    };
    window.confirmReceiveOnBehalf = async function () {
      const hold = currentReceiptHold;
      const code = document.getElementById("barcodeInput").value.trim();
      if (!hold) { window.closeReceiveOnBehalf(); return; }
      const button = document.getElementById("btnConfirmReceiveOnBehalf");
      if (button.disabled) return;
      const issue = document.getElementById("receiveOnBehalfIssue");
      issue.textContent = ""; issue.hidden = true;
      button.disabled = true;
      const user = getCurrentUser();
      const now = nowIso();
      const fail = function (error, label) { issue.textContent = writeIssueText(label, error); issue.hidden = false; };
      try {
        if (hold.kind === "relations") {
          /* كتابة واحدة: القاعدة نفسها بتحدّث التحويل وتكتب حدث الحركة */
          await dbUpdate("relations_cases", hold.id, { case_status: "received_for_sorting", received_at: now, updated_by: user.id || null, updated_at: now });
          const rel = state.relationsCases.find(function (r) { return sameId(r.id, hold.id); });
          if (rel) { rel.status = "received_for_sorting"; rel.receivedAtText = nowFormatted(); rel.receivedByName = user.fullName; rel.receivedBy = user.id || ""; }
          await refreshTransferStatusFromDb(hold.transferId, code);
          /* v149 — بعد القفل بنقرا الحالة الحقيقية من المخزن، عشان الشاشة
             والحركة يبانوا فورًا، ومش بنقول «تم» إلا لو التحويل بقى مستلم صحيح */
          await loadEverything();
        } else {
          const linked=state.transfers.find(t=>(hold.transferId&&sameId(t.id,hold.transferId))||t.barcode===code);
          if(!linked||linked.status!=='pending_error')throw new Error('التحويل المعلق غير موجود');
          await resolvePendingErrorAtomic(linked.id);
        }
        /* v69 — اتشال سطر المراجعة: نفس الحركة متسجلة في مكانين تانيين —
           سطر العلاقات/الخطأ نفسه (مين استلمه وامتى) وحدث دورة الحياة اللي
           بيكتبه التريجر (DELIVERED_TO_SORTING أو ERROR_RESOLVED). */
        saveState(); renderAll();
        renderReceiptHold(null);
        const field = document.getElementById("barcodeInput");
        if (field.value.trim() === code) { field.value = ""; updateParsedPreview(); }
        window.closeReceiveOnBehalf();
        /* v149 — مفيش نجاح من غير دليل: بنتأكد من حالة التحويل بعد القفل */
        const afterRow = state.transfers.find(function (t) {
          return (hold.transferId && sameId(t.id, hold.transferId)) || t.barcode === code;
        });
        const becameReceived = Boolean(afterRow && afterRow.status === "delivered_to_sorting");
        if (becameReceived) {
          showWriteIssue("receiving", "");
          showToast("تم استلام الكود كتحويل صحيح وقفل التعليق");
        } else {
          const nowLabel = (STATUS_LABELS[(afterRow && afterRow.status) || ""] || {}).text || (afterRow && afterRow.status) || "غير معروف";
          const msg = "اتقفل ملف التعليق، لكن التحويل لسه «" + nowLabel + "» مش مستلم صحيح. راجع سجل الاستلام قبل التكرار.";
          showWriteIssue("receiving", msg);
          showToast(msg);
        }
      } catch (error) {
        fail(error, hold.kind === "relations" ? "استلام معلق العلاقات" : "استلام معلق الخطأ");
      } finally { button.disabled = false; }
    };

    async function readExistingReceipt(code) {
      const res = await sb.from("transfers").select("id,status,received_by,received_at,is_archived")
        .eq("barcode_full", code).order("received_at", { ascending: false }).limit(5);
      if (res.error) throw res.error;
      const row = (res.data || []).find(function (r) { return !r.is_archived; }) || null;
      if (!row) return { found: false };
      let name = "";
      if (row.received_by) {
        const person = await sb.from("profiles").select("id,full_name,username").eq("id", row.received_by).limit(1);
        if (!person.error && person.data && person.data[0]) name = person.data[0].full_name || person.data[0].username || "";
        if (!name) name = profileNames[row.received_by] || "";
      }
      return { found: true, id: row.id, status: row.status, receivedAt: row.received_at, receivedBy: row.received_by, name: name };
    }
    async function refreshReceiptExisting(code) {
      const token = ++receiptExistingToken;
      if (!code) { showReceiptExisting(null); renderReceiptHold(null); return; }
      let info = null, hold = null;
      try { info = await readExistingReceipt(code); } catch (_) { info = null; }
      if (info && info.found && (info.status === "pending_relations" || info.status === "pending_error")) {
        hold = await readOpenHold(code, info.status).catch(function () { return null; });
      }
      if (token !== receiptExistingToken) return;  // a newer code replaced this read
      renderReceiptHold(hold);
      showReceiptExisting(info && info.found && !hold ? info : null);
    }

    function updateParsedPreview() {
      const p = parseCode(document.getElementById("barcodeInput").value);
      document.getElementById("parsedBranch").textContent = p.branchName;
      document.getElementById("parsedYear").textContent = p.year;
      document.getElementById("parsedMonth").textContent = p.month;
      document.getElementById("parsedSeq").textContent = p.seq;
      const raw = document.getElementById("barcodeInput").value.trim();
      if (receiptExistingTimer) clearTimeout(receiptExistingTimer);
      if (!p.valid) { receiptExistingToken++; showReceiptExisting(null); return p; }
      receiptExistingTimer = setTimeout(function () { refreshReceiptExisting(raw); }, 350);
      return p;
    }

    const RECEIPT_FIELDS = ["barcodeInput", "reAddReason", "excGrantedBy", "excInternalResp", "excNotes", "relRepSelect",
      "modalNewStatus", "modalRelRep", "modalExcGrantedBy", "modalExcInternalResp", "modalExcNotes", "modalCancelReason"];
    function receiptIssue(id, message) {
      const field = document.getElementById(id), issue = document.getElementById(id + "Issue");
      if (!field || !issue) return;
      issue.textContent = message || "";
      issue.hidden = !message;
      if (message) field.setAttribute("aria-invalid", "true"); else field.removeAttribute("aria-invalid");
    }
    function receiptIssues(issues, fallbackId) {
      Object.entries(issues).forEach(([id,msg]) => receiptIssue(id,msg));
      const id = Object.keys(issues)[0] || fallbackId;
      if (id) document.getElementById(id)?.focus();
      return !Object.keys(issues).length;
    }
    function receiptCodeIssue(raw) {
      if (!raw) return "اكتب كود التحويل.";
      const code = parseCode(raw);
      return code.valid ? "" : (/تعذر قراءة الكود/.test(code.error) ? "راجع كود الفرع وشهر الكود وتسلسله." : code.error);
    }
    function receiptRule(error, modal, values = {}) {
      const msg = String(error?.message || "").trim();
      const target = modal ? "modalNewStatus" : "barcodeInput";
      const make = (id,text) => ({[id]:text});
      if (msg.includes("يجب إدخال اسم من أعطى الاستثناء والملاحظات")) {
        const g = modal ? "modalExcGrantedBy" : "excGrantedBy", n = modal ? "modalExcNotes" : "excNotes";
        const fields = {};
        if (!values.exceptionGrantedBy) fields[g] = "اكتب اسم مانح الاستثناء.";
        if (!values.exceptionNotes) fields[n] = "اكتب ملاحظات الاستثناء.";
        return Object.keys(fields).length ? fields : make(n,"راجع اسم مانح الاستثناء والملاحظات؛ قاعدة البيانات لم تقبل البيانات.");
      }
      if (msg.includes("يجب إدخال اسم مسؤول العلاقات العامة")) return make(modal ? "modalRelRep" : "relRepSelect","اكتب أو اختر مسؤول العلاقات العامة.");
      if (msg.includes("يجب كتابة سبب الإلغاء")) return make("modalCancelReason","اكتب سبب الإلغاء.");
      if (msg.includes("transfers_code_year_check") || msg.includes("transfers_code_month_check")) return make(target,"سنة أو شهر الكود مش مقبول في قاعدة البيانات. راجع السنة والشهر الظاهرين قبل الحفظ.");
      if (error?.code === "23505") return make(target,"السجل موجود بالفعل. راجع سجل الاستلام.");
      if (error?.code === "42501" || error?.code === "PGRST301") return make(target,"الحساب لا يسمح بحفظ الإجراء ده. راجع الصلاحية أو سجّل الدخول تاني.");
      if (/^(?:لا يمكن تسجيل التحويل باسم مستخدم آخر|يجب تسجيل الدخول بحساب نشط|ليست لديك صلاحية تحويل المعلق إلى مستلم صحيح|ليست لديك صلاحية إلغاء التحويل|لا يمكن تعديل هذه الحالة إلا بواسطة المستلم وفي نفس اليوم|غير مسموح بتعديل السجل بعد نهاية اليوم أو لغير المستلم|التحويل موجود في الأرشيف|صلاحية الأرشفة أو الإخراج لا تسمح)/.test(msg)) return make(target,msg);
      if (error?.code === "23502" || error?.code === "23514" || error?.code === "23503" || error?.code === "P0001") return make(target,"قاعدة البيانات رفضت الحفظ: " + (msg || "راجع البيانات المطلوبة"));
      return null;
    }

    let pendingErrorDraft = null;
    async function resolvePendingErrorAtomic(id) {
      const res=await sb.rpc('alfa_resolve_pending_error',{p_transfer_id:Number(realIdOf(id))});
      if(res.error)throw res.error;
      await loadEverything();renderAll();
    }
    /* ============================================================
       v81 — تدفق الكيبورد في شاشة الاستلام:
       المؤشر بيرجع لخانة الباركود في الأوقات اللي المفروض يكون فيها فيها،
       وأول ما الكود يتقرأ بينط على أزرار الحالة من غير ما يختار حاجة.
       مفيش سحب للتركيز من أي خانة المستخدم بيكتب فيها.
       ============================================================ */
    const BARCODE_JUMP_DELAY_MS = 250;
    /* v86 — النطة على الأزرار بتحصل بس لو الكود دخل دفعة واحدة زي الماسح.
       الكتابة بالإيد مابتتقاطعش أبدًا، ومهما طال الوقت مش هينط لوحده. */
    const BARCODE_BURST_MAX_GAP_MS = 60;    // أقصى فاصل بين رقم ورقم في مسح واحد
    const BARCODE_BURST_MAX_TOTAL_MS = 400; // أقصى مدة لدخول الكود كله
    let barcodeBurst = { fast: true, firstAt: 0, lastAt: 0 };
    let barcodePrevValue = "";
    function barcodeEntryIsManual() {
      const sel = document.getElementById("entryMethodSelect");
      if (!sel) return false;
      return String(sel.value || "").toLowerCase() !== "barcode";
    }
    function noteBarcodeBurst(now) {
      const field = document.getElementById("barcodeInput");
      const value = field ? String(field.value || "") : "";
      const prev = barcodePrevValue;
      barcodePrevValue = value;
      /* الخانة اتفضت = استعداد لكود جديد */
      if (!value) { barcodeBurst = { fast: true, firstAt: 0, lastAt: 0 }; return; }
      /* الحرف اللي دخل مش زيادة واحدة على آخر القيمة (لصق، أو استبدال الكود كله،
         أو أول رقم بعد تفريغ الخانة) = دفعة واحدة، زي الماسح. */
      const appendedOne = value.length === prev.length + 1 && value.slice(0, prev.length) === prev;
      if (!appendedOne || !prev) { barcodeBurst = { fast: true, firstAt: now, lastAt: now }; return; }
      const gap = now - barcodeBurst.lastAt;
      if (gap > BARCODE_BURST_MAX_GAP_MS || (now - barcodeBurst.firstAt) > BARCODE_BURST_MAX_TOTAL_MS) {
        barcodeBurst.fast = false;
      }
      barcodeBurst.lastAt = now;
    }
    function barcodeShouldJump() {
      if (barcodeEntryIsManual()) return false;
      return Boolean(barcodeBurst && barcodeBurst.fast);
    }
    let barcodeJumpTimer = null;

    function focusBarcodeField(force) {
      if (activeScreen !== "receiving") return;
      const field = document.getElementById("barcodeInput");
      if (!field || field.disabled) return;
      const el = document.activeElement;
      const tag = (el && el.tagName) || "";
      const typing = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
      if (!force && typing && el !== field) return;
      try { field.focus({ preventScroll: true }); } catch (_) { field.focus(); }
    }

    function jumpToReceiptActions() {
      if (activeScreen !== "receiving") return;
      const btn = document.getElementById("btnValidSorting");
      if (!btn || btn.disabled) return;
      try { btn.focus({ preventScroll: true }); } catch (_) { btn.focus(); }
    }

    /* v216 — إجراءات صف الاستلام (تأكيد، تعليق، إضافة تانية) اتنقل لـ js/screens/receiving-actions.js زي ما هو. */

    /* v216 — صفحة إدارة الأخطاء وقاعدة التعديل وتحديد النسخ اتنقل لـ js/screens/errors-page.js زي ما هو. */

    /* v216 — «تم تحويل الحالة» ونافذة تعديل الخطأ اتنقل لـ js/screens/errors-status-edit.js زي ما هو. */

    let dispatchDeliveredShown = false;

    /* ============================================================
       v206 — «تم تسليم التحويلات للفرع»
       الإنزال بيسجل إن الكود نزل للفرع؛ التسليم بيسجل إن الورق اتسلّم
       بالفعل. العلامة بتتحفظ على سطر الإنزال نفسه (delivered_at /
       delivered_by) مش على حالة التحويل، عشان حالة التحويل ليها معنى
       تاني في الاستلام والتقارير. السطر ما بيتشالش: بيختفي من قايمة
       الإنزال المعلّقة وبيفضل في سجل التسليم وفي تاريخ الكود.
       ============================================================ */

    /* v216 — التسليم للفرع وكشف التسليم (طباعة) اتنقل لـ js/screens/dispatch-delivery.js زي ما هو. */

    /* ============================================================
       v43 — التقارير: بحث، «اعرض المؤرشف»، ونص بيشرح ليه التقرير فاضي.
       كل تقرير بيمشي بنفس الترتيب: النطاق (صاحب السجل) ← المؤرشف ← الفترة ← البحث،
       وكل مرحلة بتتعد، عشان رسالة الفراغ تقول الأرقام الحقيقية.
       ============================================================ */
    function reportSearchText() {
      return String(document.getElementById("reportSearchInput")?.value || "").trim();
    }

    function reportShowArchived() {
      return Boolean(document.getElementById("reportShowArchived")?.checked);
    }

    const REPORT_STATUS_OPTIONS = {
      r_barcode: ["delivered_to_sorting", "accepted_exception", "pending_error", "pending_relations", "cancelled"],
      r_errors: ["open", "resolved"],
      r_relations: ["pending", "received"],
      r_exceptions: []
    };

    function reportStatusKey(reportKey, r) {
      if (reportKey === "r_barcode") return r.status;
      if (reportKey === "r_errors") return r.resolved ? "resolved" : "open";
      if (reportKey === "r_relations") return r.status === "received_for_sorting" ? "received" : "pending";
      return "";
    }

    function reportStatusLabel(reportKey, key) {
      if (reportKey === "r_barcode") return (STATUS_LABELS[key] || { text: key }).text;
      if (reportKey === "r_errors") return key === "resolved" ? "تم الحل" : "معلق";
      if (reportKey === "r_relations") return key === "received" ? "تم الاستلام / الفرز" : "معلق علاقات";
      return key;
    }

    let reportStatusTab = null;
    function syncReportStatusOptions() {
      const sel = document.getElementById("reportStatusFilter");
      const field = document.getElementById("reportStatusField");
      if (!sel) return;
      const keys = REPORT_STATUS_OPTIONS[activeReportTab] || [];
      if (field) field.style.display = keys.length ? "" : "none";
      if (reportStatusTab !== activeReportTab) {
        reportStatusTab = activeReportTab;
        sel.innerHTML = '<option value="">كل الحالات</option>' +
          keys.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(reportStatusLabel(activeReportTab, k))}</option>`).join("");
        sel.value = "";
      }
    }

    function reportStatusFilterValue(reportKey) {
      if (reportKey !== activeReportTab) return "";
      return String(document.getElementById("reportStatusFilter")?.value || "");
    }

    function reportSpec(reportKey) {
      if (reportKey === "r_workvolume") {
        return {
          source: workVolumeReportRows(),
          haystack: (r) => [r.branchName, r.branchCode, r.day]
        };
      }
      if (reportKey === "r_barcode") {
        return {
          source: scopeRows(state.transfers, "receivedBy"),
          haystack: (t) => [t.barcode, t.branchName, t.patientName, t.receivedByName, (STATUS_LABELS[t.status] || {}).text, t.status]
        };
      }
      if (reportKey === "r_errors") {
        return {
          source: scopeRows(state.errors, "createdBy"),
          haystack: (e) => [e.accN, e.branch, e.patientName, e.contract, e.mistake, e.notes, e.createdByName]
        };
      }
      if (reportKey === "r_relations") {
        return {
          source: scopeRelations(state.relationsCases),
          haystack: (r) => [r.barcode, r.branchName, r.repName, r.notes, relationPatientName(r)]
        };
      }
      return {
        source: scopeRows(state.exceptions, "approvedBy"),
        haystack: (x) => [x.barcode, x.branchName, x.grantedBy, x.internalResp, x.notes, x.approvedByName]
      };
    }

    const NO_REPORT_CODE_MONTH = window.AlfaReportCodeMonth.MISSING;
    const reportRowCodeMonth = window.AlfaReportCodeMonth.rowCodeMonth;
    const reportCodeMonthLabel = window.AlfaReportCodeMonth.label;

    function reportCodeMonthValue() {
      return document.getElementById("reportCodeMonth")?.value || "";
    }

    function updateReportCodeMonths() {
      const select = document.getElementById("reportCodeMonth");
      if (!select) return;
      const selected = select.value;
      const eligible = reportSpec(activeReportTab).source.filter(row => reportShowArchived() || !row.archived);
      const available = new Set(eligible.map(reportRowCodeMonth));
      const known = [...available].filter(k => k !== NO_REPORT_CODE_MONTH).sort().reverse();
      if (available.has(NO_REPORT_CODE_MONTH)) known.push(NO_REPORT_CODE_MONTH);
      // Preserve an explicit selection across tabs or archive toggles. It can be cleared, but cannot be picked anew where it has no rows.
      if (selected && !available.has(selected)) known.unshift(selected);
      select.replaceChildren(new Option("كل شهور الكود", ""), ...known.map(k => {
        const option = new Option(reportCodeMonthLabel(k) + (!available.has(k) ? " (مفيش سجلات في التبويب ده)" : ""), k);
        option.disabled = !available.has(k);
        return option;
      }));
      select.value = selected;
    }

    function reportDateAndCodeMonthText() {
      const key = reportCodeMonthValue();
      return getPeriodLabelText() + (key ? " | شهر الكود: " + reportCodeMonthLabel(key) : "");
    }

    function reportStages(reportKey) {
      return window.AlfaReportFilters.filter({
        reportKey: reportKey,
        spec: reportSpec(reportKey),
        showArchived: reportShowArchived(),
        searchText: reportSearchText(),
        codeMonthValue: reportCodeMonthValue(),
        statusValue: reportStatusFilterValue(reportKey),
        withinPeriod: isWithinReportPeriod,
        statusKey: reportStatusKey,
        statusLabel: reportStatusLabel,
        rowCodeMonth: reportRowCodeMonth,
        missingMonth: NO_REPORT_CODE_MONTH,
        ownOnly: myDataScope() !== "all"
      });
    }

    function getFilteredReportData(reportKey) {
      return window.AlfaReportData.prepare(reportKey, reportStages(reportKey), {
        transferDisplayProfile: transferDisplayProfile,
        STATUS_LABELS: STATUS_LABELS,
        formatTimestamp: formatTimestamp,
        workVolumeAggregate: workVolumeAggregate,
        branchFilter: workVolumeState.branchFilter
      });
    }

    /* ============================================================
       v212 — تقرير حجم عمل الفروع (عدد الأكواد من ملفات Work amount).

       الأعداد بتتسجل وقت رفع التقرير في شاشة مراجعة النقدي: لكل فرع،
       عدد أكواد النقدي وعدد أكواد الآجل، وأكواد الشركات المستثناة مش
       داخلة في العد. مفيش مبالغ خالص — أعداد بس.
       نفس الملف مايتحسبش مرتين: بصمة محتوى (فرع + يوم + الأكواد) فريدة
       في الجدول، وإعادة رفع نفس الملف بتترمي عليها وما بتزوّدش العدد.
       ============================================================ */
    const WORK_VOLUME_TABLE = "branch_work_counts";
    const WORK_VOLUME_RPC = "alfa_work_volume_add";
    const WORK_VOLUME_QUEUE_KEY = "alfa_work_volume_queue";
    const WORK_VOLUME_MAX_ROWS = 50000;

    const workVolumeState = {
      rows: [],
      loaded: false,
      loading: false,
      error: "",
      branchFilter: ""
    };

    const workVolumeHash = window.AlfaPureUtils.workVolumeHash;

    /* شركة الكود من صف التقرير نفسه (نفس قاعدة شاشة المراجعة) */
    function workVolumeIsExcluded(report, code) {
      const info = (report && report.byCode && report.byCode[code]) || {};
      const id = cashDigits(info.payerId || "").replace(/^0+/, "");
      const name = String(info.payer || "").trim();
      if (id && cashState.excluded["id:" + id]) return true;
      if (name && cashState.excluded["name:" + cashNormPayerName(name)]) return true;
      return false;
    }

    function workVolumeBranchOf(code) {
      return String(cashCodeBranchByEngine(code) || "");
    }

    /* أعداد التقرير لكل (فرع + يوم) — نقدي و آجل، من غير المستثنى */
    const workVolumeCalculations = window.AlfaWorkVolumeCalculations.create({
      parseExcluded: cashParseExcluded, digits: cashDigits,
      today: todayCairoStr, branchOf: workVolumeBranchOf,
      isExcluded: workVolumeIsExcluded, hash: workVolumeHash
    });
    const workVolumeCountsOfReport = workVolumeCalculations.countsOfReport;


    /* الخدمة والمستودع بيتبنوا مرة واحدة وقت التحميل، وsb بيتعمل بعدهم في boot().
       لو اتبعت sb نفسه هنا بيتحفظ null للأبد والنداء بيفشل من غير صوت،
       فبنبعت غلاف بينفّذ النداء على sb وقت الاستخدام. */
    const workVolumeDb = {
      rpc: function (name, args) { return sb.rpc(name, args); },
      from: function (table) { return sb.from(table); }
    };

    const workVolumeService = window.AlfaWorkVolumeService.create({
      sb: workVolumeDb, rpcName: WORK_VOLUME_RPC, queueKey: WORK_VOLUME_QUEUE_KEY,
      storage: window.localStorage
    });
    const workVolumeQueueRead = workVolumeService.queueRead;
    const workVolumeQueueWrite = workVolumeService.queueWrite;
    const workVolumeQueuePush = workVolumeService.queuePush;
    const workVolumeSend = workVolumeService.send;
    const workVolumeFlushQueue = workVolumeService.flushQueue;

    /* بيتنادى بعد ما التقرير يتقري — أعداد بس، من غير أي مبلغ */
    async function workVolumeRecordReport(report, fileName) {
      try {
        if (typeof cashExcludedLoad === "function" && !cashExcludedState.loaded) {
          try { await cashExcludedLoad(); } catch (e) {}
        }
        const rows = workVolumeCountsOfReport(report, fileName);
        if (!rows.length) return;
        await workVolumeFlushQueue();
        const ok = await workVolumeSend(rows);
        if (!ok) workVolumeQueuePush(rows);
        workVolumeState.loaded = false;
      } catch (e) {}
    }

    function workVolumeExportKeys() {
      return workVolumeAllowed()
        ? ["r_barcode", "r_errors", "r_relations", "r_exceptions", "r_workvolume"]
        : ["r_barcode", "r_errors", "r_relations", "r_exceptions"];
    }

    function workVolumeAllowed() {
      const user = (typeof getCurrentUser === "function") ? getCurrentUser() : null;
      const role = user && user.role;
      return role === "admin" || role === "supervisor";
    }

    const workVolumeRepository = window.AlfaWorkVolumeRepository.create({
      db: workVolumeDb, table: WORK_VOLUME_TABLE, maxRows: WORK_VOLUME_MAX_ROWS
    });

    async function workVolumeLoad(force) {
      if (workVolumeState.loading) return;
      if (workVolumeState.loaded && !force) return;
      workVolumeState.loading = true;
      workVolumeState.error = "";
      try {
        const out = await workVolumeRepository.loadRows();
        workVolumeState.rows = out;
        workVolumeState.loaded = true;
      } catch (e) {
        const raw = (typeof pgErrorText === "function") ? pgErrorText(e) : String((e && e.message) || e);
        workVolumeState.error = /does not exist|PGRST20[0-9]|42P01|schema cache|not find the table/i.test(raw)
          ? "جدول branch_work_counts مش موجود في القاعدة — شغّل سكربت v212-1 (الجدول) وبعدها أعد تحميل الصفحة. (" + raw + ")"
          : raw;
        workVolumeState.loaded = true;
      } finally {
        workVolumeState.loading = false;
      }
      try { renderReports(); } catch (e) {}
    }

    const workVolumeViewModel = window.AlfaWorkVolumeViewModel.create({
      getBranches: function () { return (typeof BRANCHES !== "undefined") ? BRANCHES : []; },
      formatBranch: function (code) { return (typeof formatBranch3 === "function") ? formatBranch3(code) : String(code); }
    });
    const workVolumeBranchName = workVolumeViewModel.branchName;
    const workVolumeBranchLabel = workVolumeViewModel.branchLabel;
    function workVolumeReportRows() { return workVolumeViewModel.reportRows(workVolumeState.rows); }
    const workVolumeAggregate = workVolumeCalculations.aggregate;
    function workVolumeBranchOptions() { return workVolumeViewModel.branchOptions(workVolumeState.rows); }

    window.alfaWorkVolumeAllowed = function () { return workVolumeAllowed(); };

    window.workVolumeSetBranch = function (value) {
      workVolumeState.branchFilter = String(value || "");
      renderReports();
    };

    function workVolumePanelHtml(data) {
      return window.AlfaWorkVolumeReportUI.render(
        data, workVolumeBranchOptions(), workVolumeState.branchFilter,
        escapeHtml, reportEmptyHeadline
      );
    }

    /* الجملة اللي بتقول الفترة، أو «مفيش بيانات» لو مفيش فترة */
    function reportEmptyHeadline() {
      const { fromVal, toVal } = getReportDateRange();
      let text = "مفيش بيانات";
      if (fromVal && toVal) text += ` في الفترة من ${fromVal} إلى ${toVal}`;
      else if (fromVal) text += ` في الفترة من ${fromVal} حتى الآن`;
      else if (toVal) text += ` في الفترة حتى ${toVal}`;
      return text;
    }

    function reportEmptyRow(colspan, stats) {
      const { fromVal, toVal } = getReportDateRange();
      let headline = reportEmptyHeadline();
      if (stats.codeMonth) headline += stats.codeMonth === NO_REPORT_CODE_MONTH ? " لسجلات شهر الكود غير مسجّل" : ` لشهر الكود «${reportCodeMonthLabel(stats.codeMonth)}»`;
      if (stats.statusLabel) headline += ` بحالة «${stats.statusLabel}»`;
      if (stats.query) headline += ` وتطابق «${stats.query}»`;
      if (stats.showArchived) headline += " (المؤرشف معروض)";
      const lines = [];
      if (stats.ownOnly) lines.push("بتشوف سجلاتك إنت بس.");
      if (stats.codeMonth && !stats.inMonth && stats.base) lines.push("مفيش سجلات مطابقة لشهر الكود في التبويب ده قبل فلتر التاريخ والحالة والبحث.");
      if (stats.codeMonth && stats.outsideCodeMonth > 0) lines.push(`فلتر شهر الكود استبعد ${stats.outsideCodeMonth} سجل${stats.codeMonth !== NO_REPORT_CODE_MONTH && stats.missingCodeMonth ? `، منهم ${stats.missingCodeMonth} من غير شهر كود مسجّل` : ""}.`);
      if (stats.outsidePeriod > 0 && (fromVal || toVal)) lines.push(`فلتر تاريخ التسجيل استبعد ${stats.outsidePeriod} سجل بعد فلتر شهر الكود.`);
      if (stats.query && stats.outsideSearch > 0) lines.push(`البحث استبعد ${stats.outsideSearch} سجل بعد الفلاتر التانية.`);
      if (stats.statusLabel && stats.outsideStatus > 0) lines.push(`فيه ${stats.outsideStatus} سجل بحالات تانية. اختار «كل الحالات» تشوفهم.`);
      if (!stats.showArchived && stats.archivedExcluded > 0) {
        lines.push(`${stats.archivedExcluded} سجل مؤرشف خارج التقرير. فعّل «اعرض المؤرشف» لو عايزهم.`);
      }
      if (stats.codeMonth || stats.missingCodeMonth) lines.push("شهر الكود غير تاريخ التسجيل. اختيار «كل شهور الكود» يشمل السجلات من غير شهر مسجّل.");
      if (!stats.inScope) lines.push(stats.ownOnly ? "مفيش ولا سجل مسجّل باسمك." : "مفيش سجلات في النظام للتقرير ده لسه.");
      const buttons = [];
      if (fromVal || toVal) buttons.push('<button type="button" class="btn-light" style="padding:5px 12px;font-size:12px;" data-onclick="clearReportPeriod()">مسح الفترة</button>');
      if (stats.codeMonth) buttons.push('<button type="button" class="btn-light" style="padding:5px 12px;font-size:12px;" data-onclick="clearReportCodeMonth()">مسح شهر الكود</button>');
      if (stats.query) buttons.push('<button type="button" class="btn-light" style="padding:5px 12px;font-size:12px;" data-onclick="clearReportSearch()">مسح البحث</button>');
      return `<tr><td class="report-empty" colspan="${colspan}" style="text-align:center; color:var(--muted); line-height:26px; padding:18px 8px;">
        <div style="font-weight:700; color:var(--text);">${escapeHtml(headline)}</div>
        ${lines.map((l) => `<div style="font-size:12px;">${escapeHtml(l)}</div>`).join("")}
        ${buttons.length ? `<div style="margin-top:8px; display:flex; gap:8px; justify-content:center;">${buttons.join("")}</div>` : ""}
      </td></tr>`;
    }

    window.clearReportPeriod = function () {
      const fromEl = document.getElementById("reportDateFrom");
      const toEl = document.getElementById("reportDateTo");
      if (fromEl) fromEl.value = "";
      if (toEl) toEl.value = "";
      renderReports();
    };

    window.clearReportCodeMonth = function () {
      document.getElementById("reportCodeMonth").value = "";
      renderReports();
    };

    window.clearReportSearch = function () {
      const el = document.getElementById("reportSearchInput");
      if (el) el.value = "";
      renderReports();
    };

    function renderReports() {
      /* v212 — تبويب «حجم عمل الفروع» للمدير والمشرف بس */
      const wvAllowed = workVolumeAllowed();
      const wvBtn = document.querySelector('#screen-reports [data-report="r_workvolume"]');
      if (wvBtn) wvBtn.style.display = wvAllowed ? "" : "none";
      if (!wvAllowed && activeReportTab === "r_workvolume") activeReportTab = "r_barcode";
      /* v213 — الخيار في قايمة «نوع التقرير» بيتأكد مع كل رسم: القايمة بتتبني
         أول مرة قبل ما المستخدم يخلص تحميل، فكان الخيار بيغيب للمدير. */
      if (typeof window.alfaEnsureWorkVolumeOption === "function") { try { window.alfaEnsureWorkVolumeOption(); } catch (e) {} }
      /* v213 — مفيش أي قراءة للجدول غير والتقرير مفتوح فعلًا على شاشة التقارير */
      if (activeReportTab === "r_workvolume" && wvAllowed && activeScreen === "reports" && !workVolumeState.loaded && !workVolumeState.loading) workVolumeLoad();
      const summaryEl = document.getElementById("reportPeriodSummary");
      if (summaryEl) {
        summaryEl.textContent = getPeriodLabelText();
      }

      syncReportStatusOptions();
      updateReportCodeMonths();
      const scopePill = document.getElementById("reportScopeLabel");
      if (scopePill) scopePill.textContent = myDataScope() === "all" ? "بتشوف: كل البيانات" : "بياناتك بس";
      const current = getFilteredReportData(activeReportTab);
      const countEl = document.getElementById("reportMatchCount");
      if (countEl) {
        const st = current.stats;
        const _sl = window.__v202Slice || null;
        const _cap = (_sl && _sl.total !== null && _sl.total > _sl.got)
          ? ` (من إجمالي ${_sl.total.toLocaleString("en-US")} في الفترة)` : "";
        countEl.textContent = `مطابق: ${st.matched} من ${st.base}${_cap}`;
      }

      /* v202 — سطر بيقول الشريحة اللي محمّلة والإجمالي في القاعدة، عشان مفيش قص صامت */
      let sliceNote = document.getElementById("v202ScopeNote");
      if (!sliceNote) {
        sliceNote = document.createElement("div");
        sliceNote.id = "v202ScopeNote";
        sliceNote.className = "v202-scope-note";
        const host = document.getElementById("reportOutputBox");
        if (host && host.parentNode) host.parentNode.insertBefore(sliceNote, host);
      }
      if (sliceNote) {
        const sl = window.__v202Slice || null;
        const show = !!(sl && sl.total !== null && sl.total > sl.got);
        sliceNote.style.display = show ? "block" : "none";
        if (show) sliceNote.textContent = "الشريحة المحمّلة: " + sl.got.toLocaleString("en-US") + " من " + sl.total.toLocaleString("en-US") + " سجل في الفترة دي. اختَر فترة أضيق، والتصدير بيحتوي الشريحة كاملة.";
      }

      const box = document.getElementById("reportOutputBox");
      if (activeReportTab === "r_barcode") {
        const data = getFilteredReportData("r_barcode");
        box.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>اسم المريض</th><th>الشركة</th><th>الفرع</th><th>السنة / الشهر</th><th>الحالة</th><th>المراجع</th><th>التاريخ</th><th>تاريخ الحياة</th></tr></thead>
              <tbody>
                ${
                  data.rawItems.slice(0, 300)
                    .map((t) => {
                      const st = STATUS_LABELS[t.status] || { text: t.status, cls: "b-gray" };
                      const prof = transferDisplayProfile(t);
                      return `<tr>
                        <td><strong>${escapeHtml(t.barcode)}</strong></td>
                        <td>${escapeHtml(prof.patientName || "-")}</td>
                        <td>${escapeHtml(prof.contract || "-")}</td>
                        <td>${escapeHtml(t.branchName || "-")}</td>
                        <td>${escapeHtml(t.year)} / ${escapeHtml(t.month)}</td>
                        <td><span class="badge ${st.cls}">${escapeHtml(st.text)}</span></td>
                        <td>${escapeHtml(t.receivedByName)}</td>
                        <td>${escapeHtml(t.createdAtText)}</td>
                        <td><button type="button" class="btn-light" style="padding:3px 8px; font-size:11px;" data-onclick="openBarcodeTimeline('${escapeHtml(t.barcode)}')">عرض التسلسل</button></td>
                      </tr>`;
                    })
                    .join("") || reportEmptyRow(9, data.stats)
                }
              </tbody>
            </table>
          </div>`;
      } else if (activeReportTab === "r_errors") {
        const data = getFilteredReportData("r_errors");
        const statusBadge = (e) => e.resolved
          ? '<span class="badge b-green">تم الحل</span>'
          : '<span class="badge b-amber">معلق</span>';
        const rankTable = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الترتيب</th><th>الفرع</th><th>عدد الأخطاء</th><th>معلق</th><th>تم الحل</th></tr></thead>
              <tbody>
                ${
                  data.rawItems
                    .map(([br, g], idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(br)}</td><td><span class="badge b-red">${g.total}</span></td><td>${g.open}</td><td>${g.resolved}</td></tr>`)
                    .join("") || reportEmptyRow(5, data.stats)
                }
              </tbody>
            </table>
          </div>`;
        const detailTable = data.details.length ? `
          <div style="margin-top:14px; font-weight:700; font-size:13px;">تفاصيل الأخطاء</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الفرع</th><th>المريض</th><th>الشركة</th><th>نوع الخطأ</th><th>الحالة</th><th>وقت التسجيل</th><th>وقت الحل</th></tr></thead>
              <tbody>
                ${data.details.map((e) => `<tr><td><strong>${escapeHtml(e.accN)}</strong></td><td>${escapeHtml(e.branch || "-")}</td><td>${escapeHtml(e.patientName || "-")}</td><td>${escapeHtml(e.contract || "-")}</td><td>${escapeHtml(e.mistake || "-")}</td><td>${statusBadge(e)}</td><td>${escapeHtml(e.createdAtText || "-")}</td><td>${escapeHtml(e.resolved ? (formatTimestamp(e.resolvedAt) || "-") : "-")}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>` : "";
        box.innerHTML = rankTable + detailTable;
      } else if (activeReportTab === "r_relations") {
        const data = getFilteredReportData("r_relations");
        box.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الفرع</th><th>مسؤول العلاقات</th><th>الشروط / الملاحظات</th><th>الحالة</th><th>وقت الفتح</th><th>وقت الاستلام للفرز</th></tr></thead>
              <tbody>
                ${
                  data.rawItems
                    .map((r) => `<tr><td>${escapeHtml(r.barcode)}</td><td>${escapeHtml(r.branchName || "-")}</td><td>${escapeHtml(r.repName)}</td><td>${escapeHtml(r.notes || "-")}</td><td>${escapeHtml(r.status === "received_for_sorting" ? "تم الاستلام / الفرز" : "معلق علاقات")}</td><td>${escapeHtml(r.openedAtText)}</td><td>${escapeHtml(r.receivedAtText || "-")}</td></tr>`)
                    .join("") || reportEmptyRow(7, data.stats)
                }
              </tbody>
            </table>
          </div>`;
      } else if (activeReportTab === "r_workvolume") {
        const data = getFilteredReportData("r_workvolume");
        if (workVolumeState.loading && !workVolumeState.rows.length) {
          box.innerHTML = `<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:18px 8px;">بيتحمّل تقرير حجم العمل…</td></tr></tbody></table></div>`;
        } else if (workVolumeState.error) {
          box.innerHTML = `<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:18px 8px;">مش قادر أقرا حجم العمل من القاعدة: ${escapeHtml(workVolumeState.error)}</td></tr></tbody></table></div>`;
        } else {
          box.innerHTML = workVolumePanelHtml(data);
        }
      } else if (activeReportTab === "r_exceptions") {
        const data = getFilteredReportData("r_exceptions");
        box.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الفرع</th><th>مانح الاستثناء</th><th>المسؤول داخل الشركة</th><th>الشروط / الملاحظات</th><th>المراجع</th><th>التاريخ</th></tr></thead>
              <tbody>
                ${
                  data.rawItems
                    .map((x) => `<tr><td>${escapeHtml(x.barcode)}</td><td>${escapeHtml(x.branchName || "-")}</td><td>${escapeHtml(x.grantedBy)}</td><td>${escapeHtml(x.internalResp)}</td><td>${escapeHtml(x.notes || "-")}</td><td>${escapeHtml(x.approvedByName)}</td><td>${escapeHtml(x.approvedAtText)}</td></tr>`)
                    .join("") || reportEmptyRow(7, data.stats)
                }
              </tbody>
            </table>
          </div>`;
      }
    }

    function buildPeriodSuffixForFile() {
      const { fromVal, toVal } = getReportDateRange();
      if (fromVal && toVal) return `${fromVal}_to_${toVal}`;
      if (fromVal) return `from_${fromVal}`;
      if (toVal) return `to_${toVal}`;
      return `all_${todayCairoStr()}`;
    }



    /* v78 — أقسام التصدير: القسم الأول هو التقرير زي ما هو، وأي قسم إضافي
       بيتبع نفس الفلاتر بالظبط (نفس الصفوف المفلترة)، عشان الأرقام والتفاصيل
       ما يختلفوش في الملف اللي بيطلع. */
    const reportSections = window.AlfaReportData.sections;

    const reportExportEngine = window.AlfaReportExportEngines.create({
      escapeHtml: escapeHtml,
      reportDateAndCodeMonthText: reportDateAndCodeMonthText,
      reportSections: reportSections,
      state: state,
      showToast: showToast,
      addAuditLog: addAuditLog,
      saveState: saveState,
      getPeriodLabelText: getPeriodLabelText,
      nowFormatted: nowFormatted
    });
    const downloadFileBlob = reportExportEngine.downloadFileBlob;
    const formatCsvRow = reportExportEngine.formatCsvRow;
    const buildExcelHtmlTable = reportExportEngine.buildExcelHtmlTable;
    const openPdfPrintView = reportExportEngine.openPdfPrintView;

    function exportCurrentReportCsv() {
      const data = getFilteredReportData(activeReportTab);
      const periodText = reportDateAndCodeMonthText();
      const lines = [formatCsvRow([data.title, periodText])];
      reportSections(data).forEach((sec, idx) => {
        if (idx > 0) {
          lines.push("");
          lines.push(formatCsvRow([sec.title]));
        }
        lines.push(formatCsvRow(sec.headers));
        if (sec.rows.length) sec.rows.forEach((r) => lines.push(formatCsvRow(r)));
        else lines.push(formatCsvRow(["لا توجد بيانات مطابقة للفلاتر المحددة"]));
      });
      downloadFileBlob(`${activeReportTab}_${buildPeriodSuffixForFile()}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8;");
      addAuditLog("التقارير", `تصدير ${data.title} CSV`, "-", periodText);
      saveState();
      showToast("تم تصدير التقرير بصيغة CSV");
    }

    function exportAllReportsCsv() {
      const keys = workVolumeExportKeys();
      const periodText = reportDateAndCodeMonthText();
      const lines = [formatCsvRow(["ملف التقارير الأربعة", periodText])];

      keys.forEach((k) => {
        const d = getFilteredReportData(k);
        reportSections(d).forEach((sec) => {
          lines.push("");
          lines.push(formatCsvRow([sec.title]));
          lines.push(formatCsvRow(sec.headers));
          if (sec.rows.length) sec.rows.forEach((r) => lines.push(formatCsvRow(r)));
          else lines.push(formatCsvRow(["لا توجد بيانات مطابقة للفلاتر المحددة"]));
        });
      });

      downloadFileBlob(`all_reports_${buildPeriodSuffixForFile()}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8;");
      addAuditLog("التقارير", "تصدير جميع التقارير CSV", "-", periodText);
      saveState();
      showToast("تم تصدير جميع التقارير بصيغة CSV");
    }


    function exportCurrentReportExcel() {
      const data = getFilteredReportData(activeReportTab);
      const html = buildExcelHtmlTable([data]);
      downloadFileBlob(`${activeReportTab}_${buildPeriodSuffixForFile()}.xls`, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
      addAuditLog("التقارير", `تصدير ${data.title} Excel`, "-", getPeriodLabelText());
      saveState();
      showToast("تم تصدير التقرير بصيغة Excel (.xls)");
    }

    function exportAllReportsExcel() {
      const datasets = workVolumeExportKeys().map((k) => getFilteredReportData(k));
      const html = buildExcelHtmlTable(datasets);
      downloadFileBlob(`all_reports_${buildPeriodSuffixForFile()}.xls`, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
      addAuditLog("التقارير", "تصدير جميع التقارير Excel", "-", getPeriodLabelText());
      saveState();
      showToast("تم تصدير جميع التقارير بصيغة Excel (.xls)");
    }


    function exportCurrentReportPdf() {
      const data = getFilteredReportData(activeReportTab);
      openPdfPrintView([data], data.title);
    }

    function exportAllReportsPdf() {
      const datasets = workVolumeExportKeys().map((k) => getFilteredReportData(k));
      openPdfPrintView(datasets, "جميع التقارير");
    }

    window.openBarcodeTimeline = function (barcode) {
      document.getElementById("lifecycleSearchInput").value = barcode;
      renderLifecycle(barcode);
      document.getElementById("lifecycleResultBox").scrollIntoView({ behavior: "smooth" });
    };

    /* كل تبويب في لوحة الأدمن مربوط بمفتاح قاعدة البيانات الذي تتحقق به سياسة RLS */
    const ADMIN_TAB_PERMS = {
      adm_ui: function () { return hasPerm("admin.manage_ui"); },
      adm_users: function () { return isActiveAdmin() && hasPerm("admin.manage_roles"); },
      adm_monitor: function () { return hasPerm("admin.audit"); },
      adm_archive: function () { return hasPerm("archive.restore") || hasPerm("archive.delete") || isActiveAdmin(); },
      adm_storage: function () {
        return hasPerm("admin.storage_view") || hasPerm("admin.backup_download") || hasPerm("admin.backup_restore") || hasPerm("admin.cleanup") || isActiveAdmin();
      }
    };

    let lastActiveAdminTab = null;

    function applyAdminTabAccess() {
      const tabs = Array.prototype.slice.call(document.querySelectorAll("[data-admintab]"));
      const panels = Array.prototype.slice.call(document.querySelectorAll(".adm-panel"));
      let firstVisible = null;
      tabs.forEach(function (btn) {
        const check = ADMIN_TAB_PERMS[btn.dataset.admintab];
        const allowed = check ? Boolean(check()) : true;
        btn.style.display = allowed ? "" : "none";
        if (allowed && !firstVisible) firstVisible = btn;
      });
      let active = tabs.find(function (b) { return b.classList.contains("active") && b.style.display !== "none"; });
      if (!active && firstVisible) {
        tabs.forEach(function (b) { b.classList.remove("active"); });
        firstVisible.classList.add("active");
        active = firstVisible;
      }
      if (active) {
        panels.forEach(function (p) { p.style.display = p.id === active.dataset.admintab ? "block" : "none"; });
      } else {
        panels.forEach(function (p) { p.style.display = "none"; });
      }
      const note = document.getElementById("admNoAccess");
      if (note) note.style.display = firstVisible ? "none" : "block";

      /* v28: قراءة إحصائيات المساحة عند فتح تبويب المساحة فقط، وليس مع كل رسم */
      const activeId = active ? active.dataset.admintab : null;
      if (activeId !== lastActiveAdminTab) {
        lastActiveAdminTab = activeId;
        if (activeId === "adm_storage") loadStorageStats();
      }
    }

    function renderAdminPanels() {
      if (!hasPerm("screen.admin_panel")) return;
      applyAdminTabAccess();

      document.getElementById("cfgAppTitle").value = state.ui.appTitle;
      document.getElementById("cfgCompanyName").value = state.ui.companyName;
      document.getElementById("cfgPrimaryColor").value = state.ui.primaryColor;
      document.getElementById("cfgBannerActive").value = String(Boolean(state.ui.bannerActive));
      document.getElementById("cfgBannerText").value = state.ui.bannerText || "";

      document.getElementById("navConfigTableBody").innerHTML = state.ui.nav
        .map(
          (n, idx) => `
            <tr>
              <td style="white-space:nowrap;">
                <button type="button" class="btn-light" style="padding:3px 8px; font-size:12px;" title="تحريك لأعلى" ${idx === 0 ? "disabled" : ""} data-onclick="moveNavRow(${idx}, -1)">▲</button>
                <button type="button" class="btn-light" style="padding:3px 8px; font-size:12px;" title="تحريك لأسفل" ${idx === state.ui.nav.length - 1 ? "disabled" : ""} data-onclick="moveNavRow(${idx}, 1)">▼</button>
              </td>
              <td>${escapeHtml(n.key)}</td>
              <td><input type="text" id="navLabel_${idx}" value="${escapeHtml(n.label)}" style="padding:5px 8px;" /></td>
              <td>
                <select id="navVis_${idx}" style="padding:5px 8px;">
                  <option value="true" ${n.visible ? "selected" : ""}>ظاهر</option>
                  <option value="false" ${!n.visible ? "selected" : ""}>مخفي</option>
                </select>
              </td>
              <td><button type="button" class="btn-primary" style="padding:4px 10px; font-size:11px;" data-onclick="saveNavRow(${idx})">حفظ</button></td>
            </tr>
          `
        )
        .join("");

      document.getElementById("usersTableBody").innerHTML = state.users
        .map((u) => {
          const userPerms = Array.isArray(u.permissions) ? u.permissions : [];
          const permCount = userPerms.includes("*") ? ALL_PERMS.length : ALL_PERMS.filter((p) => userPerms.includes(p.key)).length;
          return `
            <tr>
              <td><strong>${escapeHtml(u.fullName)}</strong></td>
              <td>${escapeHtml(ROLE_LABELS[u.role] || u.role)}</td>
              <td><span class="badge ${u.active ? "b-green" : "b-red"}">${u.active ? "نشط" : "معطل"}</span></td>
              <td>
                <span class="badge b-blue">${permCount} / ${ALL_PERMS.length}</span>
                <span class="badge ${scopeOfUser(u) === "own" ? "b-amber" : "b-gray"}" style="margin-right:4px;">${scopeOfUser(u) === "own" ? "بياناته فقط" : "كل البيانات"}</span>
              </td>
              <td><button type="button" class="btn-primary" style="padding:4px 10px; font-size:11px;" data-onclick="openUserPermsModal('${escapeHtml(u.id)}')">تعديل الصلاحيات</button></td>
              <td><button type="button" class="btn-light" style="padding:4px 10px; font-size:11px;" data-onclick="openResetPasswordModal('${escapeHtml(u.id)}')">تصفير كلمة المرور</button></td>
              <td><button type="button" class="btn-light" style="padding:4px 10px; font-size:11px;" data-onclick="toggleUserActive('${escapeHtml(u.id)}')">${u.active ? "تعطيل" : "تفعيل"}</button></td>
            </tr>
          `;
        })
        .join("");

      const monSel = document.getElementById("monitorUserFilter");
      monSel.innerHTML = `<option value="">كل المستخدمين</option>` + state.users.map((u) => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.fullName)}</option>`).join("");

      const codeFilter = (document.getElementById("monitorCodeFilter").value || "").trim().toLowerCase();
      /* v88 — سجل النشاط بقى يعرض سطور السجل الحقيقي بس.
         حركات الكود (دورة حياة الكود) بتتسجل في «تاريخ الكود» ومابتتكررش هنا،
         فاتشال الدمج واتشال كمان فلتر إخفاء التكرار اللي كان موجود عشان الدمج ده.
         مفيش أي سطر مخزّن بيتشال أو بيتغيّر: ده عرض بس.
         v89 — وكل واحد بيشوف حركاته هو بس، حتى الأدمن والمشرف. فلتر المستخدم
         بقى مالوش لازمة فالخانة بتتخفي؛ التقارير لسه بتشوف كل حاجة. */
      const auditAll = scopeChoice("audit") === "all";
      const meId = String(getCurrentUser().id || "");
      const meName = String(getCurrentUser().fullName || "");
      /* سطور قديمة اتكتبت قبل ما actor_id يتسجل: بنطابقها بالاسم، وبس لو الاسم
         مش مشترك بين أكتر من مستخدم — عشان ما تظهرش حركة حد لحد تاني بالغلط. */
      const meNameUnique = Boolean(meName) &&
        state.users.filter((u) => String(u.fullName || "") === meName).length === 1;
      const logs = state.auditLogs
        .map(l => ({...l, sortTime: Date.parse(l.createdAt || 0) || 0, source: "audit"}))
        .filter(l => (auditAll || (Boolean(meId) && (String(l.actorId || "") === meId ||
           (!l.actorId && meNameUnique && l.actorName === meName)))) &&
           (!codeFilter || (l.barcode || "").toLowerCase().includes(codeFilter)))
        .sort((a,b) => b.sortTime - a.sortTime || (b.at || "").localeCompare(a.at || ""));
      document.getElementById("monitorTableBody").innerHTML =
        logs
          .slice(0, 100)
          .map(
            (l) => `
              <tr>
                <td>${escapeHtml(l.at)}</td>
                <td><strong>${escapeHtml(l.actorName)}</strong></td>
                <td>${escapeHtml(l.actorRole)}</td>
                <td>${escapeHtml(l.screen)}</td>
                <td>${escapeHtml(l.actionTitle)}</td>
                <td>${escapeHtml(l.barcode)}</td>
                <td>${escapeHtml(l.branchName)}</td>
              </tr>
            `
          )
          .join("") || `<tr><td colspan="7" style="text-align:center; color: var(--muted);">لا توجد حركات مسجلة</td></tr>`;

      document.getElementById("archiveTableBody").innerHTML =
        state.archivedItems
          .map(
            (a, idx) => `
              <tr>
                <td>${escapeHtml(a.kind)}</td>
                <td><strong>${escapeHtml(a.ref)}</strong>${a.withRows ? `<div style="font-size:11px;color:var(--muted);margin-top:2px;">${escapeHtml(a.withRows)}</div>` : ""}</td>
                <td>${escapeHtml(a.reason)}</td>
                <td>${escapeHtml(a.by)}</td>
                <td>${escapeHtml(a.at)}</td>
                <td>${a.orphan
                  ? '<span style="font-size:11px;color:var(--muted);">بيتصحح بسكربت المطابقة</span>'
                  : `<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;"><button type="button" class="btn-accent" style="padding:4px 8px;font-size:11px;" data-onclick="restoreArchived(${idx})" ${canRestoreArchived(a) ? "" : "disabled"}>إخراج من الأرشيف</button><button type="button" class="btn-danger" style="padding:4px 8px;font-size:11px;" data-onclick="deleteArchived(${idx})">حذف</button></div>`}</td>
              </tr>
            `
          )
          .join("") || `<tr><td colspan="6" style="text-align:center; color: var(--muted);">الأرشيف فارغ</td></tr>`;
    }

    let permsModalUserId = null;

    function canManagePermissions() {
      /* الكتابة في user_permission_overrides تتطلب admin.manage_roles و is_active_admin() معًا */
      return isActiveAdmin() && hasPerm("admin.manage_roles");
    }

    function activeAdminCount() {
      return state.users.filter(
        (u) => u.active && u.role === "admin" && (Array.isArray(u.permissions) && (u.permissions.includes("*") || u.permissions.includes("admin.users")))
      ).length;
    }

    /* ============================================================
       v30 — إضافة مستخدم من داخل البرنامج
       الحساب والملف بيتعملوا سوا من دالة Edge اسمها admin-create-user،
       والدالة نفسها تتأكد إن اللي بيطلبها أدمن نشط قبل أي خطوة.
       ============================================================ */
    function setNewUserMessage(kind, text) {
      const el = document.getElementById("newUserMessage");
      if (!el) return;
      el.className = "form-msg show " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "info");
      el.textContent = text;
    }

    /* صلاحيات الدور كما هي في قاعدة البيانات، وإلا صلاحيات الدور المضمنة */
    function permsForRoleId(roleId, roleKey) {
      if (roleKey === "admin") return ["*"];
      const keys = new Set();
      (rolePermLinks || []).forEach(function (link) {
        if (String(link.role_id) !== String(roleId)) return;
        const perm = (permCatalog || []).find(function (p) { return String(p.id) === String(link.permission_id); });
        if (perm && perm.perm_key) keys.add(perm.perm_key);
      });
      if (keys.size) return Array.from(keys);
      return [...(DEFAULT_ROLE_PERMS[roleKey] || DEFAULT_ROLE_PERMS.reviewer)];
    }

    async function callAdminUserFunction(payload) {
      if (!sb || !sb.functions || typeof sb.functions.invoke !== "function") {
        throw new Error("مكتبة Supabase المحمّلة قديمة ومفيش فيها استدعاء الدوال. حدّث الصفحة، ولو المشكلة استمرت راجع نسخة المكتبة.");
      }
      let res = null;
      try {
        res = await sb.functions.invoke("admin-create-user", { body: payload });
      } catch (e) {
        throw new Error("تعذر الوصول لدالة إضافة المستخدمين (admin-create-user). اتأكد إنها اتنشرت على Supabase. " + ((e && e.message) || ""));
      }
      let data = res ? res.data : null;
      const error = res ? res.error : null;
      if (error) {
        let parsed = null;
        try {
          if (error.context && typeof error.context.json === "function") parsed = await error.context.json();
        } catch (e) {
          parsed = null;
        }
        const message = (parsed && (parsed.message || parsed.error)) || error.message || "";
        if (!message || /failed to send a request|404|not found/i.test(message)) {
          throw new Error("دالة إضافة المستخدمين (admin-create-user) مش موجودة على Supabase. انشرها من لوحة Supabase ثم جرب تاني.");
        }
        throw new Error(message);
      }
      if (!data || data.ok !== true || !data.user || !data.user.id) {
        throw new Error((data && data.message) || "استجابة غير متوقعة من دالة إضافة المستخدمين.");
      }
      return data;
    }

    /* ============================================================
       v31 — كلمة المرور
       v46: الأرشفة والإخراج على شاشات التحويلات والأخطاء والإنزال، بعد تركيب هجرة v46.
       v45: الأرشفة والإخراج لازم لهم سبب مكتوب. السبب ووقت الإخراج والمستخدم بيتحفظوا مع السجل.
            يلزم مراجعة وتركيب هجرة v45 قبل تشغيل النسخة. المراجع يتعامل مع سجلاته فقط بلا شرط اليوم للأرشيف.
       v44: «تم الحل» مبقاش بيأرشف السجل: بيغيّر الحالة بس (is_resolved + resolved_at) والأرشفة
             بتبقى بإيدك من زرار الأرشيف. شيت الأخطاء لسه شغل مفتوح (المحلول مش بيظهر فيه).
             التقارير بتعرض المحلول والمقبول بحالته، وفيه فلتر حالة جوه التقرير، وتقرير الأخطاء بقى
             فيه معلق/تم الحل لكل فرع وجدول تفاصيل بحالة كل خطأ.
       v43 — التقارير: خانة بحث (كود/فرع/مريض/مسؤول) بتفلتر وانت بتكتب وبتقول «مطابق X من Y»،
             وخانة «اعرض المؤرشف» (مقفولة تلقائي)، وعلامة النطاق «كل البيانات / بياناتك بس».
             والتقرير الفاضي بقى بيقول ليه: الفترة بالتاريخ، وعدد السجلات المؤرشفة والخارجة عن الفترة،
             وإنك بتشوف سجلاتك بس، مع زرار «مسح الفترة» و«مسح البحث».
       v42 — أزرار «تعديل» و«تم الحل» (وأرشفة وتعديل حالة واستلام العلاقات وغيرهم) كانت
             بتتجاهل الضغط في صمت: معرّف الصف رقم من القاعدة والزرار بيبعته نص، والمقارنة
             الصارمة === كانت بتفشل. دلوقتي sameId() بتقارن كنص، وأي سجل مش متلاقي بيطلع
             رسالة، وأي خطأ برمجي بيطلع رسالة عربي بدل الصمت.
       v41 — إصلاح إنشاء صف قائمة جانبية جديد: icon_name و route_path بيتبعتوا "" بدل null
             (عمودين NOT NULL من غير قيمة افتراضية)، من نفس الدالة في الترتيب وفي حفظ البند،
             والترتيب بيكمّل لو صف فشل ويقول مين اللي فشل في الآخر.
       v40 — زرار «تاريخ الكود» جنب خانة الكود في شاشة الاستلام، بيفتح تاريخ الكود
             من دالة القاعدة code_timeline (أحدث 200 حركة) من غير أي قراءة مباشرة
             للجدول، وبنفس صلاحية الشاشة screen.receiving. من غير مفتاح جديد.
       v39 — (1) حدث الحل بقى بيتكتب ERROR_RESOLVED (القيد في القاعدة مش بيقبل
             ERROR_RESOLVED_DELIVERED)، وفيه قائمة بأنواع الأحداث المسموحة ومنع لأي نوع بره القائمة.
             (2) النطاق بيتحدد بالدور زي can_read_all(): أدمن/مشرف = كل البيانات، غيرهم = بياناته،
             واتشال اختيار «كل البيانات / بياناته فقط» من نافذة الصلاحيات. النطاق اتطبق كمان على
             سجل متابعة الأخطاء ومعلقات العلاقات وتقريرها وسجل الاستثناءات والأرشيف وتاريخ الكود.
       v38 — شاشة جديدة «سجل متابعة الأخطاء»: كل حركة على أي خطأ (تسجيل،
             تعديل، حل، أرشفة) بالمسؤول والوقت والتفاصيل، الأحدث فوق، مع
             بحث بالكود أو جزء منه أو اسم المريض أو الفرع. قراءة فقط،
             وبصلاحية شاشة الأخطاء نفسها من غير مفتاح جديد.
       v37 — شاشة تسجيل الخطأ بقى فيها قائمة فرع واحدة (اتشالت خانة
             «كود أو اسم الفرع» الزيادة)، وفرع الخطأ بيتسجل من الاختيار ده
             في العمودين branch_code و branch. وسطر «فرع الكود عند المسح»
             في الإنزال بقى يظهر بس لما يكون فيه فرع معروف. وكمان خانة
             بحث في معلقات العلاقات: بالكود (أي جزء منه) أو اسم المريض
             أو الفرع أو مسؤول العلاقات أو الملاحظات، وبتفلتر وانت بتكتب
             مع عدد النتائج وحالة فاضية لو مفيش مطابقة.
       v36 — ترتيب القائمة الجانبية من الشاشة: سهم فوق وسهم تحت لكل بند،
             والترتيب بيتحفظ في ui_navigation_items.sort_order.
       v35 — «تم الحل» بقى عليه تأكيد بسيط (موافق / إلغاء) من غير أي كتابة.
       v34 — «تم الحل» بقى ضغطة واحدة من غير كلمة تأكيد، و«تعديل» بيفتح نافذة
             فيها نوع الخطأ والمطلوب/الملاحظات بدل الـ prompt.
       v33 — صفحة إدارة الأخطاء: عمود حالة وعمود إجراءات (تعديل / تم الحل)،
             و«تم الحل» بقى بيتحقق بـ transfer.resolve_pending (كان من غير أي فحص)،
             وبيقفل السجل ويحوّل التحويل لمستلم صحيح، وبعدها التعديل بيمشي على
             canEditSameDay بس، يعني نفس يوم التسجيل وبعد كده مقفول.
       v32 — تنضيف مفاتيح الصلاحيات، وفصل تنظيف البيانات:
             الحذف بقى بيتحقق بـ admin.cleanup (المفتاح اللي القاعدة بتفرضه)،
             والمعاينة والتصدير فضلوا على admin.cleanup_preview.
             الأسماء اللي اتشالت من الجدول بقت مترجمة
             للبديل في LEGACY_PERM_ALIASES، والأربعة اللي مفيش لها بديل بترجع
             فاضية، والكتالوج بقى 37 مفتاح. مفيش أي تغيير تاني في البرنامج.
       كل مستخدم يغيّر كلمة مروره لنفسه عبر sb.auth.updateUser، وهي
       عملية على جلسته هو فقط ولا تحتاج أي صلاحية إدارية. تصفير كلمة
       مرور موظف آخر لا يتم إلا من دالة admin-create-user بعد أن
       تتحقق بنفسها أن صاحب الطلب أدمن نشط.
       ============================================================ */
    let passwordModalTargetId = null;

    function setPasswordMessage(kind, text) {
      const el = document.getElementById("passwordMessage");
      if (!el) return;
      el.className = "form-msg show " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "info");
      el.textContent = text;
    }

    function passwordErrorText(error) {
      const msg = String((error && (error.message || error.msg)) || "");
      if (/session|jwt|not authenticated|missing/i.test(msg)) return "الجلسة انتهت. سجّل خروج ودخول تاني ثم أعد المحاولة.";
      if (/different from the old/i.test(msg)) return "كلمة المرور الجديدة لازم تكون مختلفة عن القديمة.";
      if (/password/i.test(msg) && /(short|least|weak|characters|strength)/i.test(msg)) return "كلمة المرور ضعيفة. لازم 8 أحرف على الأقل.";
      if (/rate limit|too many/i.test(msg)) return "محاولات كثيرة في وقت قصير. استنى شوية وجرب تاني.";
      return msg || "تعذر تغيير كلمة المرور.";
    }

    function resetPasswordModalFields() {
      const p1 = document.getElementById("passwordNew");
      const p2 = document.getElementById("passwordConfirm");
      if (p1) p1.value = "";
      if (p2) p2.value = "";
      const msg = document.getElementById("passwordMessage");
      if (msg) { msg.className = "form-msg"; msg.textContent = ""; }
    }

    window.openPasswordModal = function () {
      const user = getCurrentUser();
      if (!user || !user.active) { showToast("لازم تسجل دخول الأول"); return; }
      passwordModalTargetId = null;
      document.getElementById("passwordModalTitle").textContent = "تغيير كلمة المرور";
      document.getElementById("passwordModalWho").textContent = user.fullName || "";
      resetPasswordModalFields();
      document.getElementById("passwordModal").classList.add("open");
    };

    window.openResetPasswordModal = function (userId) {
      if (!isActiveAdmin()) { showToast("تصفير كلمات المرور متاح لمدير النظام فقط"); return; }
      const target = (state.users || []).find(function (u) { return String(u.id) === String(userId); });
      if (!target) { showToast("المستخدم غير موجود في القائمة، حدّث الصفحة"); return; }
      passwordModalTargetId = target.id;
      document.getElementById("passwordModalTitle").textContent = "تصفير كلمة مرور مستخدم";
      document.getElementById("passwordModalWho").textContent = target.fullName;
      resetPasswordModalFields();
      document.getElementById("passwordModal").classList.add("open");
    };

    window.closePasswordModal = function () {
      passwordModalTargetId = null;
      const modal = document.getElementById("passwordModal");
      if (modal) modal.classList.remove("open");
      resetPasswordModalFields();
    };

    window.savePasswordModal = async function () {
      const p1 = document.getElementById("passwordNew").value;
      const p2 = document.getElementById("passwordConfirm").value;
      if (p1.length < 8) { setPasswordMessage("err", "كلمة المرور لازم 8 أحرف على الأقل."); return; }
      if (p1 !== p2) { setPasswordMessage("err", "كلمتا المرور غير متطابقتين."); return; }
      const btn = document.getElementById("btnSavePassword");
      if (btn) btn.disabled = true;
      setPasswordMessage("info", "جارٍ الحفظ...");
      try {
        if (passwordModalTargetId) {
          const target = (state.users || []).find(function (u) { return String(u.id) === String(passwordModalTargetId); });
          await callAdminUserFunction({ action: "reset_password", user_id: passwordModalTargetId, password: p1 });
          addAuditLog("الإدارة", "تصفير كلمة مرور مستخدم", "-", target ? target.fullName : passwordModalTargetId);
          saveState();
          setPasswordMessage("ok", "تم تغيير كلمة مرور " + (target ? target.fullName : "المستخدم") + ". سلّمها له بشكل آمن.");
          showToast("تم تصفير كلمة المرور");
        } else {
          const res = await sb.auth.updateUser({ password: p1 });
          if (res && res.error) throw res.error;
          addAuditLog("الإدارة", "تغيير كلمة المرور الشخصية", "-", (getCurrentUser().fullName || "-"));
          saveState();
          setPasswordMessage("ok", "تم تغيير كلمة المرور. استخدمها في تسجيل الدخول القادم.");
          showToast("تم تغيير كلمة المرور");
        }
        document.getElementById("passwordNew").value = "";
        document.getElementById("passwordConfirm").value = "";
      } catch (e) {
        setPasswordMessage("err", passwordErrorText(e));
      } finally {
        if (btn) btn.disabled = false;
      }
    };

    window.openUserPermsModal = function (userId) {
      if (!canManagePermissions()) {
        showToast("ليس لديك صلاحية تعديل الصلاحيات");
        return;
      }
      const u = state.users.find((x) => sameId(x.id, userId));
      if (!u) return;
      permsModalUserId = userId;
      const current = Array.isArray(u.permissions) ? u.permissions : [];
      const isAll = current.includes("*");
      document.getElementById("permsModalUser").textContent = u.fullName;
      const scopeHtml = `
        <div class="sub-panel open" style="margin-top:10px;">
          <strong>نطاق البيانات</strong>
          <p style="margin:6px 0 0; font-size:12px; color:var(--muted); line-height:1.7;">
            ${scopeOfUser(u) === "all" ? "كل البيانات" : "بياناته فقط (اللي هو سجله)"} — بيتحدد من الدور مش من هنا:
            الأدمن والمشرف بيشوفوا كل البيانات، وأي دور تاني بيشوف اللي سجله بس. نفس القاعدة اللي في قاعدة البيانات.
          </p>
        </div>`;
      document.getElementById("permsModalBody").innerHTML = scopeHtml + PERM_GROUPS.map(
        (g, gi) => `
        <div class="sub-panel open" style="margin-top:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <strong>${escapeHtml(g.group)}</strong>
            <span style="display:flex; gap:6px;">
              <button type="button" class="btn-light" style="padding:3px 8px; font-size:11px;" data-onclick="togglePermGroup(${gi}, true)">تحديد الكل</button>
              <button type="button" class="btn-light" style="padding:3px 8px; font-size:11px;" data-onclick="togglePermGroup(${gi}, false)">مسح</button>
            </span>
          </div>
          <div class="grid-2" data-perm-group="${gi}">
            ${g.perms
              .map(
                (p) => `<label style="display:flex; gap:8px; align-items:center; font-weight:600; color:var(--text); font-size:12px; margin:0;">
                  <input type="checkbox" class="perm-box" data-perm-key="${escapeHtml(p.key)}" ${isAll || current.includes(p.key) ? "checked" : ""} />
                  ${escapeHtml(p.label)}
                </label>`
              )
              .join("")}
          </div>
        </div>`
      ).join("");
      document.getElementById("permsModal").classList.add("open");
    };

    window.togglePermGroup = function (groupIndex, value) {
      const wrap = document.querySelector(`#permsModalBody [data-perm-group="${groupIndex}"]`);
      if (!wrap) return;
      wrap.querySelectorAll("input.perm-box").forEach((cb) => {
        cb.checked = !!value;
      });
    };

    window.closePermsModal = function () {
      document.getElementById("permsModal").classList.remove("open");
      permsModalUserId = null;
    };

    window.saveUserPermsModal = function () {
      if (!canManagePermissions()) {
        showToast("ليس لديك صلاحية تعديل الصلاحيات");
        return;
      }
      const u = state.users.find((x) => x.id === permsModalUserId);
      if (!u) return;
      const perms = Array.from(document.querySelectorAll("#permsModalBody input.perm-box"))
        .filter((cb) => cb.checked)
        .map((cb) => cb.dataset.permKey);
      const keepsAdmin = perms.includes("admin.users");
      if (u.active && u.role === "admin" && !keepsAdmin && activeAdminCount() <= 1) {
        showToast("لا يمكن إزالة صلاحية إدارة المستخدمين من آخر أدمن نشط");
        return;
      }
      u.permissions = perms;
      if (state.currentUser && state.currentUser.id === u.id) {
        state.currentUser.permissions = [...perms];
        state.currentUser.dataScope = scopeOfUser(state.currentUser);
      }
      const actor = getCurrentUser();

      enqueueWrite("حفظ صلاحيات " + u.fullName, async () => {
        if (!permCatalog.length) {
          throw new Error("جدول permissions فارغ أو غير مقروء، لذلك لا يمكن حفظ الصلاحيات في قاعدة البيانات");
        }
        const roleRow = u.roleId
          ? roleCatalog.find((r) => r.id === u.roleId)
          : roleCatalog.find((r) => r.role_key === u.role);
        const base = new Set();
        if (roleRow) {
          rolePermLinks.filter((l) => l.role_id === roleRow.id).forEach((l) => {
            const p = permCatalog.find((x) => x.id === l.permission_id);
            if (p) base.add(p.perm_key);
          });
        }
        const desired = new Set(perms.includes("*") ? permCatalog.map((p) => p.perm_key) : perms);
        const rows = permCatalog
          .filter((p) => desired.has(p.perm_key) !== base.has(p.perm_key))
          .map((p) => ({
            user_id: u.id,
            permission_id: p.id,
            is_granted: desired.has(p.perm_key),
            updated_by: actor.id || null,
            updated_at: nowIso()
          }));
        const del = await sb.from("user_permission_overrides").delete().eq("user_id", u.id);
        if (del.error) throw del.error;
        if (rows.length) {
          const ins = await sb.from("user_permission_overrides").insert(rows).select();
          if (ins.error) throw ins.error;
          if (!ins.data || ins.data.length !== rows.length) {
            throw new Error("لم يتم حفظ كل صفوف الصلاحيات في user_permission_overrides");
          }
        }
      });

      addAuditLog("الإدارة", `تحديث صلاحيات المستخدم (${u.fullName})`, "-", perms.join(", "));
      saveState();
      renderAll();
      closePermsModal();
      showToast(`تم حفظ ${perms.length} صلاحية لـ ${u.fullName}`);
    };

    window.saveUserPermissions = function (userId) {
      window.openUserPermsModal(userId);
    };

    /* ============================================================
       v36 — ترتيب القائمة الجانبية من الشاشة.
       بنعيد ترقيم القائمة كلها 1..n في كتابة واحدة بدل تبديل رقمين،
       عشان لو رقمين متساويين في القاعدة الترتيب يبقى واضح دايمًا.
       البنود اللي مالهاش صف في ui_navigation_items بيتعمل لها صف واحد
       وقت أول تحريك، وإلا ترتيبها مش هيفضل بعد الـ Refresh.
       مابنغيّرش ظهور أي بند ولا صلاحيته، الترتيب بس.
       ============================================================ */
    /* v41 — صف جديد في ui_navigation_items.
       icon_name و route_path عمودين NOT NULL من غير قيمة افتراضية في الجدول، والبرنامج
       مفيهوش أي بيانات أيقونة أو مسار (القائمة نصوص بس، والشاشة بتتفتح من مفتاح البند).
       فالقيمة الفاضية "" مقصودة، مش نسيان. باقي الأعمدة: id و sort_order و is_visible
       ليهم قيم افتراضية، و required_perm_key و badge_color بيقبلوا null. */
    const NAV_INSERT_FALLBACKS = { icon_name: "", route_path: "" };

    function buildNavInsertRow(item, sortOrder) {  /* بياخد label و visible من البند نفسه، وده اللي saveNavRow بيعدله قبل الحفظ */
      return {
        nav_key: item.key,
        label_ar: item.label,
        required_perm_key: item.perm || null,
        is_visible: item.visible !== false,
        sort_order: sortOrder,
        icon_name: NAV_INSERT_FALLBACKS.icon_name,
        route_path: NAV_INSERT_FALLBACKS.route_path
      };
    }

    window.moveNavRow = function (idx, dir) {
      if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة والقوائم")) return;
      const nav = state.ui.nav;
      const to = idx + dir;
      if (!Array.isArray(nav) || to < 0 || to >= nav.length) return;
      const moved = nav[idx];
      nav[idx] = nav[to];
      nav[to] = moved;
      nav.forEach(function (n, i) { n.sortOrder = i + 1; });
      const order = nav.map(function (n) { return n.key; }).join(" > ");
      enqueueWrite("ترتيب القائمة الجانبية", async () => {
        /* صف واحد بايظ ميوقفش الباقي: بنكمل، ونجمع اللي فشل، ونبلّغ في الآخر */
        const failed = [];
        for (let i = 0; i < nav.length; i++) {
          const n = nav[i];
          try {
            if (n.id) {
              await dbUpdate("ui_navigation_items", n.id, { sort_order: i + 1 });
            } else {
              const created = await dbInsert("ui_navigation_items", buildNavInsertRow(n, i + 1));
              if (created && created.id) n.id = created.id;
            }
          } catch (e) {
            failed.push({ label: n.label || n.key, error: e });
          }
        }
        if (failed.length) {
          const first = failed[0].error;
          const err = new Error("فشل حفظ ترتيب " + failed.length + " من " + nav.length + " بند: " +
            failed.map(function (f) { return f.label; }).join("، ") +
            " (" + String((first && first.message) || first || "") + "). أعد التحريك بعد الإصلاح.");
          err.failedItems = failed;
          throw err;
        }
      });
      addAuditLog("الإدارة", "ترتيب القائمة الجانبية", "-", order);
      saveState();
      renderAll();
      showToast("تم حفظ ترتيب القائمة");
    };

    window.saveNavRow = function (idx) {
      if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة والقوائم")) return;
      const row = state.ui.nav[idx];
      if (!row) return;
      row.label = document.getElementById(`navLabel_${idx}`).value.trim() || row.label;
      row.visible = document.getElementById(`navVis_${idx}`).value === "true";
      enqueueWrite("حفظ إعدادات القائمة (" + row.key + ")", async () => {
        const patch = { label_ar: row.label, is_visible: row.visible, sort_order: idx };
        if (row.id) {
          await dbUpdate("ui_navigation_items", row.id, patch);
          return;
        }
        const created = await dbInsert("ui_navigation_items", buildNavInsertRow(row, patch.sort_order));
        row.id = created.id;
      });
      saveState();
      renderAll();
      showToast("تم تحديث إعدادات القائمة");
      /* v151 — تعديل صف في القائمة الجانبية حركة إدارية بتتسجل */
      addAuditLog("الإدارة", "تعديل صف في القائمة الجانبية (" + row.key + ")", "-", row.label);
    };

    window.toggleUserActive = function (userId) {
      /* كل كتابة على profiles في RLS تحتاج is_active_admin() فقط */
      if (!isActiveAdmin()) { showToast("تفعيل وتعطيل المستخدمين متاح لمدير النظام فقط"); return; }
      const u = state.users.find((x) => sameId(x.id, userId));
      if (!u) return;
      if (u.active && u.role === "admin" && activeAdminCount() <= 1) {
        showToast("لا يمكن تعطيل آخر أدمن نشط");
        return;
      }
      u.active = !u.active;
      if (state.currentUser && state.currentUser.id === u.id) {
        state.currentUser.active = u.active;
      }
      enqueueWrite("تغيير حالة المستخدم " + u.fullName, () => dbUpdate("profiles", u.id, { is_active: u.active }));
      addAuditLog("الإدارة", u.active ? "تفعيل مستخدم" : "تعطيل مستخدم", "-", u.fullName);
      saveState();
      renderAll();
    };

    function canRestoreArchived(entry) {
      const policy = entry && Object.values(ARCHIVE_UI_POLICY).find((rule) => rule.table === entry.table);
      if (!policy || !(isActiveAdmin() || policy.restore.some((key) => hasPerm(key)))) return false;
      const row = state[policy.collection].find((item) => sameId(item.id, entry.rawId));
      return canUseArchiveRow(policy, row, false);
    }

    window.restoreArchived = function (idx) { restoreWholeCode(state.archivedItems[idx]); };

    function restoreArchiveEntry(entry) {
      restoreWholeCode(entry);
      return;
    }

    /* v63 — إخراج سطر واحد: مش مستخدمة بعد قاعدة «الكود كله»، ومحفوظة كمرجع. */
    function restoreSingleRowLegacy(entry) {
      if (!entry) return;
      if (!canRestoreArchived(entry)) { showToast("ليست لديك صلاحية إخراج هذا السجل من الأرشيف"); return; }
      const policy = Object.values(ARCHIVE_UI_POLICY).find((rule) => rule.table === entry.table);
      const item = state[policy.collection].find((x) => sameId(x.id, entry.rawId));
      const pendingKey = entry.table + ":" + entry.rawId;
      if (!item || !item.archived || archiveWritesPending.has(pendingKey)) return;
      if (entry.table === "branch_dispatches" && item.hasRestoreMetadata === false) {
        showToast("إخراج الإنزال يحتاج ترحيل الأرشيف v46 لحفظ السبب. لم يتغيّر السجل.");
        return;
      }
      const kind = Object.keys(ARCHIVE_UI_POLICY).find((key) => ARCHIVE_UI_POLICY[key].table === entry.table) || "";
      const note = archiveNoteInput(true);
      if (note === null) return;
      const reason = composeArchiveReason(kind, item, note, true);
      const user = getCurrentUser();
      const now = nowIso();
      // أعمدة الإخراج على transfer_errors وbranch_dispatches يضيفها سكربت v45 قبل استخدام الواجهة.
      const patch = { is_archived: false, unarchive_reason: reason, unarchived_at: now,
        unarchived_by: user.id || null, updated_by: user.id || null, updated_at: now };
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      enqueueWrite("إخراج السجل من الأرشيف " + entry.ref, async () => {
        try {
          await writeArchiveTransition(policy, entry.rawId, patch);
          item.archived = false;
          item.archiveReason = "";
          item.unarchiveReason = reason;
          item.unarchivedAt = now;
          item.unarchivedByName = user.fullName;
          /* v69 — اتشال سطر المراجعة: أعمدة الإخراج على الصف + حدث UNARCHIVED
             اللي بيكتبه تريجر الجدول نفسه. */
          state.archivedItems = buildArchiveList();
          saveState(); renderAll(); showToast("تم إخراج السجل من الأرشيف");
        } catch (error) { showWriteIssue(screen, writeIssueText("إخراج السجل من الأرشيف",error)); }
        finally { archiveWritesPending.delete(pendingKey); }
      });
    };

    /* v66 — حذف كود مؤرشف بقى حذف الكود كله في كتابة واحدة مؤكدة: التحويل وسطوره
       (أخطاء، علاقات، استثناءات، إنزال) وحركات تاريخه. قبل كده كان بيشيل صف التحويل
       لوحده ويسيب باقي السطور معلقة على تحويل مش موجود. */
    const CODE_CHILD_DELETES = [
      ["transfer_errors", "acc_n"],
      ["relations_cases", "barcode_full"],
      ["transfer_exceptions", "barcode_full"],
      ["branch_dispatches", "barcode_full"],
      ["transfer_lifecycle_events", "barcode_full"]
    ];

    function deleteArchivedCode(entry, reason) {
      const code = String(entry.ref || "");
      const transferId = entry.rawId;
      if (!code || transferId == null) { showToast("الكود غير معروف — مفيش حذف"); return; }
      showWriteIssue("admin","");
      enqueueWrite("حذف الكود من الأرشيف " + code, async () => {
        try {
          for (const pair of CODE_CHILD_DELETES) {
            await dbDeleteWhere(pair[0], pair[1], [code]);
          }
          await dbDeleteIds("transfers", [transferId]);
        } catch (error) {
          showToast("فشل حذف الكود — لسه في الأرشيف. " + pgErrorText(error));
          throw error;
        }
        stateStore.update("archive.transferDeleted", function () {
        state.transfers = state.transfers.filter(x => !sameId(x.id, transferId));
        state.errors = state.errors.filter(x => String(x.accN || "") !== code);
        state.relationsCases = state.relationsCases.filter(x => String(x.barcode || "") !== code);
        state.exceptions = state.exceptions.filter(x => String(x.barcode || "") !== code);
        state.dispatches = state.dispatches.filter(x => String(x.barcode || "") !== code);
        state.lifecycle = state.lifecycle.filter(x => String(x.barcode || "") !== code);
        });
        addAuditLog("الأرشيف","حذف الكود من الأرشيف - السبب: "+reason,code,"-");
        state.archivedItems = buildArchiveList();
        saveState(); renderAll(); showToast("تم حذف الكود وسطوره من الأرشيف");
      });
    }

    window.deleteArchived = function (idx) {
      if (!hasPerm("archive.delete") && !isActiveAdmin()) { showToast("الحذف من الأرشيف متاح لمدير النظام أو صاحب الصلاحية فقط"); return; }
      const entry=state.archivedItems[idx]; if(!entry)return;
      const reason=prompt("اكتب سبب حذف السجل من الأرشيف:");
      if(reason===null)return;
      if(!reason.trim()){showToast("يجب كتابة سبب الحذف");return;}
      if(prompt(`اكتب كلمة حذف لتأكيد حذف ${entry.ref}:`)!=="حذف"){showToast("لم يتم تأكيد الحذف");return;}
      if (entry.table === "transfers") { deleteArchivedCode(entry, reason); return; }
      enqueueWrite("حذف السجل من الأرشيف " + entry.ref, async () => {
        await dbDeleteIds(entry.table, [entry.rawId]);
        if(entry.table==="transfer_errors") state.errors=state.errors.filter(x=>x.id!==entry.rawId);
        else if(entry.table==="branch_dispatches") state.dispatches=state.dispatches.filter(x=>x.id!==entry.rawId);
        addAuditLog("الأرشيف","حذف سجل من الأرشيف - السبب: "+reason,entry.ref,"-");
        state.archivedItems = buildArchiveList();
        saveState(); renderAll(); showToast("تم حذف السجل من الأرشيف");
      });
    };

    function syncBranchLookupFields(){
      const isBranch=document.getElementById("lookupTypeSelect").value==="branch";
      document.getElementById("branchCodeField").style.display=isBranch?"flex":"none";
      document.getElementById("lookupValueInput").placeholder=isBranch?"اكتب اسم الفرع...":"اكتب الاسم أو نوع الخطأ...";
      document.querySelectorAll(".lookup-template-link").forEach(a => a.style.display = a.dataset.templateType === document.getElementById("lookupImportType").value ? "inline-flex" : "none");
    }
    function normalizeHeader(v){return String(v||"").trim().toLowerCase().replace(/\s+/g,"_");}
    function lookupSpec(type, value) {
      const id = uuid();
      if (type === "mistake") return { table: "error_catalog", row: { id, mistake_title: value, is_active: true }, idMap: "mistakes" };
      if (type === "relations_rep") return { table: "relations_reps", row: { id, rep_name: value, is_active: true }, idMap: "relationsReps" };
      if (type === "contract") return { table: "contracts", row: { id, contract_name: value, is_active: true }, idMap: "contracts" };
      if (type === "authority") return { table: "exception_authorities", row: { id, person_name: value, is_active: true }, idMap: "authorities" };
      return null;
    }

    /* كتابة القوائم المرجعية: error_catalog تقبل errors.manage_types أو المدير،
       أما branches / contracts / relations_reps / exception_authorities فلا تقبل
       إلا is_active_admin() لأن lookups.manage غير موجود في جدول permissions. */
    function canWriteLookup(type) {
      if (isActiveAdmin()) return true;
      if (type === "mistake") return hasPerm("errors.manage_types");
      return false;
    }

    function publishSavedLookup(spec, saved) {
      if (spec.table === "branches") {
        /* v155 — نفس الكود ما يتكررش: لو موجود (زي القايمة المضمنة) بيتحدّث اسمه */
        const at = BRANCHES.findIndex(function (b) { return String(b.code) === String(spec.row.branch_code); });
        const entry = { code: spec.row.branch_code, name: spec.row.branch_name, id: saved.id };
        if (at >= 0) BRANCHES[at] = entry; else BRANCHES.push(entry);
        stateStore.update("admin.branchSaved", function () { state.branches = BRANCHES; });
        syncParserBranches();
      } else {
        const val = spec.value;
        const arr = state.lookups[spec.idMap];
        if (arr && !arr.includes(val)) arr.push(val);
        lookupIds[spec.idMap][val] = saved.id;
      }
    }
    const pendingLookupCreates = new Set();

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
    /* v216 — اسم مسؤول العلاقات العامة والقوائم المرجعية اتنقل لـ js/core/lookups-relations-rep.js زي ما هو. */

    let cleanupSelection = [];
    let cleanupExported = false;
    /* v66 — النسخة الاحتياطية الكاملة اللي اتحملت في الجلسة دي. الحذف ما يبدأش من غيرها.
       العلم بيرجع فاضي مع إعادة تحميل الصفحة، فالشرط بيتحقق في كل جلسة عمل. */
    let sessionBackupTakenAt = null;
    function cleanupBackupNoteText() {
      return sessionBackupTakenAt
        ? "نسخة احتياطية كاملة اتحملت في الجلسة دي (" + formatTimestamp(sessionBackupTakenAt.toISOString()) + "). التنظيف مسموح."
        : "مفيش نسخة احتياطية كاملة في الجلسة دي. نزّل نسخة من صفحة «النسخ الاحتياطي» قبل التنظيف — الحذف مش هيشتغل قبلها.";
    }
    function renderCleanupBackupNote() {
      const el = document.getElementById("cleanupBackupNote");
      if (!el) return;
      el.textContent = cleanupBackupNoteText();
      el.style.color = sessionBackupTakenAt ? "var(--muted)" : "var(--warning)";
    }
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

      const bcInput = document.getElementById("barcodeInput");
      bcInput.addEventListener("input", boundGuard(() => {
        const now = Date.now();
        noteBarcodeBurst(now);
        updateParsedPreview();
        /* v150 — مفيش نطة تلقائية على أزرار الحالة أثناء الكتابة: كانت بتنقل
           التركيز في نص الكود، وأول رقم بعده كان بيمسح اللي اتكتب. النطة بقت
           بالإنتر اللي المستخدم بيدوسه (أو سطر الماسح اللي بيبعت إنتر). */
        if (barcodeJumpTimer) { clearTimeout(barcodeJumpTimer); barcodeJumpTimer = null; }
        /* كود جديد في الخانة = اللوحة المفتوحة بقت لكود تاني */
        if (reAddTarget && bcInput.value.trim() !== reAddTarget.code) closeReAddPanel();
      }));
      RECEIPT_FIELDS.forEach(id => {
        const field = document.getElementById(id);
        ["input","change"].forEach(event => field.addEventListener(event, boundGuard(() => receiptIssue(id,""))));
      });
      /* v81 — إنتر في خانة الباركود:
         - لو جاي مع الماسح نفسه (في نفس لحظة الإدخال) ما بيقبلش حاجة، بينط بس
           على أزرار الحالة، عشان المسح لوحده ما يسجلش استلام من غير اختيار.
         - لو الكود مستقر (المستخدم هو اللي داس) بيقبل «تحويل صحيح» على طول. */
      bcInput.addEventListener("keydown", boundGuard((e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        updateParsedPreview();
        const raw = bcInput.value.trim();
        if (!raw) return;
        const bad = receiptCodeIssue(raw);
        if (bad) { receiptIssues({ barcodeInput: bad }); return; }
        /* v87 — إنتر في خانة الباركود بينزّل التركيز على أزرار الحالة وبس.
           مفيش أي حفظ من إنتر واحد: تختار بالأسهم، وإنتر التاني ينفّذ اللي واقف عليه. */
        if (barcodeJumpTimer) { clearTimeout(barcodeJumpTimer); barcodeJumpTimer = null; }
        jumpToReceiptActions();
        showToast("اختر الحالة بالأسهم، وبعدين إنتر ينفّذ اللي واقف عليه");
      }));

      /* v81 — لو المسح غلط وقرر يمسح كود تاني وهو واقف على الأزرار:
         أول رقم بيرجّع التركيز للخانة ويكمّل فيه، بدل ما يضيع. */
      const receiptActions = document.querySelector("#screen-receiving .action-bar");
      if (receiptActions) {
        receiptActions.addEventListener("keydown", boundGuard((e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (!e.key || e.key.length !== 1 || !/[0-9]/.test(e.key)) return;
          e.preventDefault();
          /* v150 — بنرجّع التركيز للخانة ونكمّل على اللي مكتوب. مسح الكود
             بيحصل بس لو اللي في الخانة كود كامل صحيح (يعني مسح جديد بيبدأ). */
          const current = String(bcInput.value || "").trim();
          let complete = false;
          try { complete = Boolean(current) && parseCode(current).valid; } catch (err) { complete = false; }
          bcInput.focus();
          if (complete) bcInput.value = "";
          bcInput.value += e.key;
          const seededAt = Date.now();
          noteBarcodeBurst(seededAt);
          updateParsedPreview();
          if (barcodeShouldJump()) scheduleReceiptActionJump();
        }));
      }

      /* v83 — نفس التنقل بالأسهم في صف الحالة وصفوف اللوحات (الملاحظات/الاستثناءات) */
      document.querySelectorAll("#screen-receiving .action-bar").forEach(installActionBarArrows);
      /* v98 — نفس التنقل جوه كل النوافذ كمان (تم الحل، تم تحويل الحالة، الصلاحيات،
         الأرشيف، تعديل الخطأ، وغيرها). الأسهم بتتنقل بين أزرار النافذة بس،
         ولو التركيز جوه خانة نص أو قائمة الأسهم بتفضل شغالة عادي جوه الخانة
         (نفس قاعدة v83)، وEnter بينفّذ الزرار اللي عليه التركيز. */
      document.querySelectorAll(".modal-backdrop .action-bar").forEach(installActionBarArrows);

      const errAccInput = document.getElementById("errAccN");
      document.getElementById("errBranchSelect").addEventListener("change", boundGuard(() => {
        errorBranchContext = {code:errAccInput.value.trim(), source:"manual"};
      }));
      errAccInput.addEventListener("input", boundGuard(function () {
        handleErrorCodeDetection();
        /* v112 — الكود اتغيّر: تعبئة الكود القديم تتشال قبل أي تعبئة جديدة */
        prefillErrorReportProfile(errAccInput.value);
      }));
      errAccInput.addEventListener("change", boundGuard(function () {
        handleErrorCodeDetection();
        prefillErrorReportProfile(errAccInput.value);
      }));
      errAccInput.addEventListener("keydown", boundGuard((e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleErrorCodeDetection();
        }
      }));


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

    /* ============================================================
       v38 — سجل متابعة الأخطاء: قراءة فقط.
       المصدر الأساسي: أحداث دورة الحياة اللي البرنامج بيكتبها أصلاً
       (ERROR_LOGGED / ERROR_UPDATED / ERROR_RESOLVED_DELIVERED وأرشفة
       سجل الخطأ) وكلها شايلة الكود والحركة والمسؤول والوقت.
       السجلات القديمة اللي اتسجلت قبل ما الأحداث دي تتكتب مالهاش أحداث،
       فبيتملي التاريخ بتاعها من أعمدة السجل نفسه: created_at/created_by
       للتسجيل، و resolved_at/archived_by للحل — ومكتوب جنبها إنها من السجل.
       ============================================================ */
    const ERROR_LOG_TYPES = {
      ERROR_LOGGED: "تسجيل خطأ",
      ERROR_UPDATED: "تعديل بيانات الخطأ",
      ERROR_RESOLVED: "تم الحل والتحويل لمستلم صحيح",
      /* أحداث قديمة اتكتبت قبل v39 لو القيد كان سمح بيها */
      ERROR_RESOLVED_DELIVERED: "تم الحل والتحويل لمستلم صحيح"
    };

    function errorLogFallbackRows(err) {
      const base = {
        accN: err.accN || "",
        patientName: err.patientName || "",
        branch: err.branch || "-",
        fromRecord: true
      };
      const rows = [
        Object.assign({}, base, {
          key: "rec-open-" + err.id,
          at: err.createdAt || "",
          atText: err.createdAtText || formatTimestamp(err.createdAt),
          action: "تسجيل خطأ",
          actor: err.createdByName || "-",
          details: [err.mistake, err.notes].filter(Boolean).join(" | ")
        })
      ];
      if (err.resolved) {
        rows.push(Object.assign({}, base, {
          key: "rec-res-" + err.id,
          at: err.resolvedAt || err.archivedAt || "",
          atText: formatTimestamp(err.resolvedAt || err.archivedAt),
          action: "تم الحل والتحويل لمستلم صحيح",
          actor: err.archivedByName || "-",
          details: err.archiveReason || ""
        }));
      }
      return rows;
    }

    function buildErrorLogRows() {
      /* v39 — النطاق بصاحب الخطأ (created_by) مش بمنفذ الحركة، فتعديل أو حل من حد تاني
         على خطأ بتاعي بيظهر في تاريخه.
         v89 — السجل ده بقى لسطورك إنت بس، حتى للأدمن والمشرف. */
      const myErrors = screenRows(state.errors, "createdBy", "errorlog");
      const myCodes = {};
      myErrors.forEach(function (e) { if (e.accN) myCodes[String(e.accN)] = true; });
      const scoped = scopeChoice("errorlog") === "all";
      const errByCode = {};
      myErrors.forEach(function (e) {
        const c = String(e.accN || "");
        if (c && !errByCode[c]) errByCode[c] = e;
      });

      const codesWithEvents = {};
      const codesWithResolve = {};
      const rows = [];

      state.lifecycle.forEach(function (ev) {
        const code = String(ev.barcode || "");
        if (!code) return;
        if (!scoped && !myCodes[code]) return;
        const isErrorEvent = Boolean(ERROR_LOG_TYPES[ev.type]) ||
          (ev.type === "ARCHIVED" && String(ev.title || "").indexOf("سجل خطأ") !== -1);
        if (!isErrorEvent) return;
        const err = errByCode[code];
        codesWithEvents[code] = true;
        if (ev.type === "ERROR_RESOLVED" || ev.type === "ERROR_RESOLVED_DELIVERED") codesWithResolve[code] = true;
        rows.push({
          key: "ev-" + ev.id,
          at: ev.createdAt || "",
          atText: formatTimestamp(ev.createdAt) || ev.at || "",
          accN: code,
          patientName: err ? (err.patientName || "") : "",
          branch: ev.branchName || (err ? err.branch : "") || "-",
          action: ERROR_LOG_TYPES[ev.type] || ev.title || ev.type,
          actor: ev.actorName || "-",
          details: ev.details || "",
          fromRecord: false
        });
      });

      myErrors.forEach(function (err) {
        const code = String(err.accN || "");
        const fallback = errorLogFallbackRows(err);
        if (!codesWithEvents[code]) {
          rows.push.apply(rows, fallback);
          return;
        }
        /* فيه أحداث، بس السجل متحل من غير حدث حل مسجل — نكمّل الحل من السجل */
        if (err.resolved && !codesWithResolve[code] && fallback[1]) rows.push(fallback[1]);
      });

      rows.sort(function (a, b) { return (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0); });
      return rows;
    }

    const ERROR_LOG_RENDER_CAP = 500;

    function renderErrorLogTable() {
      const body = document.getElementById("errorLogTableBody");
      if (!body) return;
      const input = document.getElementById("searchErrorLogInput");
      const rawQ = String(input ? input.value : "").trim();
      const q = rawQ.toLowerCase();
      const all = buildErrorLogRows();
      const matched = !q ? all : all.filter(function (r) {
        return [r.accN, r.patientName, r.branch, r.action, r.actor, r.details]
          .map(function (v) { return String(v || ""); })
          .join(" ")
          .toLowerCase()
          .indexOf(q) !== -1;
      });
      const shown = matched.slice(0, ERROR_LOG_RENDER_CAP);

      /* v93 — نفس قاعدة شيت الأخطاء على سجل المتابعة: عمود اسم المريض
         يختفي لو كل السطور الظاهرة مفيهاش اسم. */
      const logHasName = shown.some(function (r) { return String(r.patientName || "").trim() !== ""; });
      const logCols = logHasName ? 7 : 6;
      const logTableEl = document.getElementById("errorLogTable");
      if (logTableEl) logTableEl.classList.toggle("no-patient", !logHasName);

      const countEl = document.getElementById("errorLogCount");
      if (countEl) countEl.textContent = String(matched.length);
      const hintEl = document.getElementById("errorLogHint");
      if (hintEl) {
        const parts = [];
        if (q) parts.push("من إجمالي " + all.length + " حركة");
        if (matched.length > shown.length) parts.push("بيتم عرض أول " + shown.length + " حركة، استخدم البحث لتضييق النتائج");
        hintEl.textContent = parts.join(" — ");
      }

      const emptyRow = q
        ? `<tr><td colspan="${logCols}" style="text-align:center;color:var(--muted);">مفيش أي حركة مطابقة لـ «${escapeHtml(rawQ)}»</td></tr>`
        : `<tr><td colspan="${logCols}" style="text-align:center;color:var(--muted);">مفيش أي حركة مسجلة على الأخطاء لسه</td></tr>`;

      body.innerHTML = shown.length
        ? shown.map(function (r) {
            return `<tr>
            <td>${escapeHtml(r.atText || "-")}</td>
            <td><strong>${escapeHtml(r.accN || "-")}</strong></td>
            <td>${escapeHtml(r.patientName || "-")}</td>
            <td>${escapeHtml(r.branch || "-")}</td>
            <td>${escapeHtml(r.action || "-")}${r.fromRecord ? ` <span style="font-size:10px;color:var(--muted);">(من بيانات السجل)</span>` : ""}</td>
            <td>${escapeHtml(r.actor || "-")}</td>
            <td>${escapeHtml(r.details || "-")}</td>
          </tr>`;
          }).join("")
        : emptyRow;
    }
    window.renderErrorLogTable = boundGuard(renderErrorLogTable); /* v216: مدخل من index.html */

    function renderExceptionsTable() {
      const body = document.getElementById("exceptionsTableBody");
      if (!body) return;
      const input = document.getElementById("exceptionsSearchInput");
      const q = String(input ? input.value : "").trim().toLowerCase();
      /* v64 — الجدول بيعرض المفتوح بس: سطر تحويله اتسجل مستلم صحيح بقى «مكتمل»،
         ومكانه لوحة «إظهار المكتمل» تحت. مفيش سطر مكتمل بيعدّي كأنه شغل مفتوح. */
      const allRows = screenRows(state.exceptions || [], "approvedBy", "exceptions").filter((x) => !x.archived);
      const linkedOf = function (x) {
        return state.transfers.find(function (t) {
          return (x.transferId && sameId(t.id, x.transferId)) || (x.barcode && t.barcode === x.barcode);
        }) || null;
      };
      const completedRows = allRows.filter(function (x) {
        const linked = linkedOf(x);
        return Boolean(linked) && linked.status === "delivered_to_sorting";
      });
      const openRows = allRows.filter(function (x) {
        const linked = linkedOf(x);
        return !(Boolean(linked) && linked.status === "delivered_to_sorting");
      });
      const completedBtn = document.getElementById("btnExceptionsCompleted");
      if (completedBtn) {
        completedBtn.textContent = "إظهار المكتمل (" + completedRows.length + ")";
        completedBtn.setAttribute("aria-expanded", String(exceptionsCompletedShown));
      }
      const rows = openRows
        .filter((x) => {
          if (!q) return true;
          return [x.barcode, x.branchName, x.grantedBy, x.internalResp, x.notes, x.approvedByName]
            .some((v) => String(v || "").toLowerCase().includes(q));
        });
      const countEl = document.getElementById("exceptionsCount");
      if (countEl) countEl.textContent = rows.length;
      renderExceptionsCompleted();
      body.innerHTML = rows.length
        ? rows.map((x) => {
            /* v61 — السجل ما يصدّقش سطره لوحده: بيعرض حالة التحويل الحقيقية،
               والاستثناء اللي تحويله اتقفل بيتقفل بزرار أرشفة صريح (كتابة حقيقية بسبب). */
            const linked = linkedOf(x);
            const st = linked ? (STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" }) : null;
            const settled = Boolean(linked) && linked.status === "delivered_to_sorting";
            const statusCell = st
              ? `<span class="badge ${st.cls}">${escapeHtml(st.text)}</span>` + (settled ? ` <span class="badge b-amber">الاستثناء مكتمل</span>` : "")
              : '<span style="font-size:11px;color:var(--muted);">التحويل غير موجود في الصفحة</span>';
            const canClose = settled && canArchiveRow("exception", x);
            const actionCell = settled
              ? `<button type="button" class="btn-warning" style="padding:4px 9px;font-size:11px;" ${canClose ? "" : "disabled"} title="${canClose ? "أرشفة الكود كله مع بياناته" : "الأرشفة متاحة لسجلاتك أو حسب صلاحية الأرشفة"}" data-onclick="archiveRecord('exception','${escapeHtml(x.id)}')">أرشفة الكود</button>`
              : '<span style="font-size:11px;color:var(--muted);">مفتوح</span>';
            return `<tr>
            <td>${escapeHtml(x.approvedAtText || x.createdAt || "-")}</td>
            <td>${escapeHtml(x.barcode || "-")}</td>
            <td>${escapeHtml(x.branchName || "-")}</td>
            <td>${escapeHtml((linked && linked.patientName) || "-")}</td>
            <td>${escapeHtml((linked && linked.contract) || "-")}</td>
            <td>${escapeHtml(x.grantedBy || "-")}</td>
            <td>${escapeHtml(x.internalResp || "-")}</td>
            <td>${escapeHtml(x.notes || "-")}</td>
            <td>${escapeHtml(x.approvedByName || "-")}</td>
            <td>${statusCell}</td>
            <td>${actionCell}</td>
          </tr>`;
          }).join("")
        : `<tr><td colspan="11" style="text-align:center;color:var(--muted);">لا توجد استثناءات مسجلة</td></tr>`;
    }
    window.renderExceptionsTable = boundGuard(renderExceptionsTable); /* v216: مدخل من index.html */

    /* v216 — مراجعة النقدي (Work amount): الشاشة والقراءة والمطابقة اتنقل لـ js/cash/cash-review-core.js زي ما هو. */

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

    /* ============================================================
       v102b — الآجل: بيتراجع في شاشة استلام التحويلات.

       الشكل الجديد (بناءً على ملاحظة أحمد 11:03م): مفيش أي قايمة على
       الشاشة. شريط واحد بس فيه الفرع وسطر أرقام:
         «أجل متوقع 94 · مستلم 94 · ناقص 0»
       والقايمة مش بتظهر غير لما يكون فيه ناقص، وجوه نافذة بتتفتح
       بزرار «الأكواد الناقصة (N)».

       رسالة الانتقال لفرع تاني فضلت زي ما هي: بتظهر بس لما يكون فيه
       أكواد آجل من الفرع القديم لسه ما اتستلمتش.
       مفيش أي كتابة في قاعدة البيانات في النسخة دي.
       ============================================================ */
    const CASH_AJEL_MISTAKE = "آجل بدون تحويل";
    const CASH_AJEL_NOTE = "آجل بدون تحويل";
    /* v156 — الكود النقدي اللي في تقرير الفرع ومفيش له مستند: نوع خطأ واضح،
       مش نوع فاضي (كان بيترفع لشاشة الأخطاء من غير «ايه الخطأ»). */
    const CASH_MISSING_MISTAKE = "نقدي بدون مستند";
    const CASH_REJECTED_FALLBACK_MISTAKE = "مرفوض من المراجعة";

    function cashReports() {
      return Array.isArray(cashState.reports) ? cashState.reports : [];
    }

    function cashReportBranchOf(rep) {
      const r = rep && rep.report;
      if (!r) return { code: "", name: "" };
      const first = (r.rows && r.rows.length) ? r.rows[0] : null;
      let code = (first && first.formatted && String(first.formatted).indexOf("-") !== -1) ? String(first.formatted).split("-")[0] : "";
      /* v161 — لو التقرير مش حاطط الشكل الكامل في أول سطر، الفرع بيتقرا من
         كود السطر نفسه، وبعده من اسم الفرع في جدول الفروع. قبل كده كان
         التقرير مايتطابقش مع أي فرع، فعدّادات الآجل تفضل فاضية. */
      if (!code && first) code = String(cashBranchFromDigits(String(first.accNo || first.code || "")) || "");
      if (!code && r.codes && r.codes.length) code = String(cashBranchFromDigits(String(r.codes[0] || "")) || "");
      if (!code && r.ajelCodes && r.ajelCodes.length) code = String(cashBranchFromDigits(String(r.ajelCodes[0] || "")) || "");
      if (!code && r.branch && typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES)) {
        const hit = BRANCHES.find(function (b) { return String(b.name || "").trim() === String(r.branch || "").trim(); });
        if (hit) code = String(hit.code);
      }
      return { code: code, name: r.branch || "" };
    }

    function cashReportForBranch(branchCode) {
      const want = String(branchCode || "");
      if (!want) return null;
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        if (cashReportBranchOf(list[i]).code === want) return list[i];
      }
      const branch = (BRANCHES || []).find(function (b) { return String(b.code) === want; });
      if (branch && window.AlfaCore) {
        const target = window.AlfaCore.normalizeArabic(branch.name);
        for (let i = list.length - 1; i >= 0; i--) {
          const nm = window.AlfaCore.normalizeArabic(cashReportBranchOf(list[i]).name);
          if (nm && (nm === target || nm.indexOf(target) !== -1 || target.indexOf(nm) !== -1)) return list[i];
        }
      }
      return null;
    }

    function cashAjelRowsOf(rep, branchCode) {
      const r = rep && rep.report;
      if (!r) return [];
      /* v161 — الفرع بيتحدد من اللي بيطلب القايمة (أو فرع التقرير نفسه)،
         مش من الفرع المفتوح على شاشة النقدي. قبل كده نافذة الآجل كانت
         بتتفلتر بفرع تاني، فالعدد والقايمة ما يتغيروش مع اختيار الفرع. */
      const own = (typeof cashReportBranchOf === "function") ? String(cashReportBranchOf(rep).code || "") : "";
      const active = String(branchCode || own || "");
      return (r.ajelCodes || []).filter(function (code) {
        /* v136 — الكود المستثنى مايظهرش في قايمة الآجل ولا في عدّاداته */
        if (cashIsExcluded(code)) return false;
        if (!active) return true;
        const cb = String(cashCodeBranchCached(code) || "");
        return !cb || cb === active;
      }).map(function (code) {
        const info = (r.byCode && r.byCode[code]) || {};
        const row = (r.rows || []).find(function (x) { return x.accNo === code; }) || {};
        return {
          code: code,
          display: code,
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          amount: Number(row.payer || 0)
        };
      });
    }

    function cashAjelInfo(code, branchCode) {
      const list = cashReports();
      /* v161 — تقرير الفرع المطلوب الأول، وبعده أي تقرير فيه الكود */
      const want = String(branchCode || "");
      if (want) {
        const own = cashReportForBranch(want);
        if (own) {
          const rows = cashAjelRowsOf(own, want);
          for (let j = 0; j < rows.length; j++) if (rows[j].code === code) return rows[j];
        }
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const rows = cashAjelRowsOf(list[i], want || null);
        for (let j = 0; j < rows.length; j++) if (rows[j].code === code) return rows[j];
      }
      return null;
    }

    /* v161 — فرع كود آجل: من أرقامه، ولو مش معروف من التقرير اللي فيه الكود */
    function cashAjelBranchOf(code) {
      const direct = String(cashCodeBranchCached(code) || "");
      if (direct) return direct;
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i] && list[i].report;
        if (r && (r.ajelCodes || []).indexOf(code) !== -1) return String(cashReportBranchOf(list[i]).code || "");
      }
      return "";
    }

    function cashAjelDecision(code) {
      return (cashState.ajelDecisions || {})[cashDigits(code)] || "";
    }

    function cashAjelPending(branchCode) {
      const rep = cashReportForBranch(branchCode);
      if (!rep) return [];
      const index = cashReceiptIndex();
      return cashAjelRowsOf(rep, branchCode).filter(function (row) {
        if (index.get(row.code)) return false;
        return !cashAjelDecision(row.code);
      });
    }

    function cashAjelStats(branchCode) {
      const rep = cashReportForBranch(branchCode);
      const rows = rep ? cashAjelRowsOf(rep, branchCode) : [];
      const index = cashReceiptIndex();
      const received = rows.filter(function (r) { return Boolean(index.get(r.code)); });
      const missing = rows.filter(function (r) {
        return !index.get(r.code) && !cashAjelDecision(r.code);
      });
      return { report: rep, rows: rows, received: received, missing: missing };
    }

    /* ============================================================
       v185 — عدّاد «مستلم النهاردة» + تنبيه إن آخر كود من فرع تاني
       العدّاد التلاتة (متوقع/مستلم/ناقص) بيفضلوا على تقرير الفرع الواقف
       عليه، وده مقصود: كود فرع تاني مش جزء من ناقص الفرع ده.
       اللي اتضاف: عدّاد استلامات النهاردة لكل الفروع (بيتحرك مع أي استلام)،
       وسطر بيقول إن آخر كود استلمته من فرع تاني، مع زرار ينقلك عليه.
       ============================================================ */

    /* استلامات النهاردة (يوم القاهرة) للمستخدم الحالي، مهما كان الفرع */
    function cashTodayReceipts() {
      const me = (typeof getCurrentUser === "function" ? getCurrentUser() : null) || {};
      const day = cashTodayKey();
      return (state.transfers || []).filter(function (t) {
        if (!t || t.archived) return false;
        if (!t.createdAt) return false;
        if (toCairoDateStr(t.createdAt) !== day) return false;
        if (me.id && String(t.receivedBy || "") !== String(me.id)) return false;
        return true;
      });
    }

    function cashLastReceiptToday() {
      const list = cashTodayReceipts();
      let best = null;
      list.forEach(function (t) {
        if (!best || String(t.createdAt || "") > String(best.createdAt || "")) best = t;
      });
      return best;
    }

    window.cashAjelJumpToCodeBranch = function (code) {
      const target = String(code || "");
      if (!target) return;
      /* v185 — الزرار ده نظرة على فرع الكود، مش سيب للفرع الحالي،
         فمش بنطلع تحذير «أكواد آجل لسه ما استلمتش» على التنقل ده. */
      cashState.ajelJump = true;
      try {
        cashSetAjelBranch(target);
      } finally {
        cashState.ajelJump = false;
      }
    };

    /* v145 — آخر فرع اختاره بيده بيتحفظ على الجهاز، فشاشة الاستلام تفتح عليه
       في المرة الجاية بدل ما يعيد اختياره مع كل كود. */
    const RECEIPT_BRANCH_KEY = "alfa_receipt_branch";
    function cashRememberBranch(code) {
      try {
        const v = String(code || "");
        if (v) localStorage.setItem(RECEIPT_BRANCH_KEY, v);
        else localStorage.removeItem(RECEIPT_BRANCH_KEY);
      } catch (e) { /* التخزين مقفول: الاختيار بيفضل للجلسة الحالية بس */ }
    }
    /* مفيش فرع بيتخترع: بنرجّع الفرع المحفوظ بس لو فيه تقرير فعلي للفرع ده */
    function cashApplyRememberedBranch() {
      try {
        const saved = String(localStorage.getItem(RECEIPT_BRANCH_KEY) || "");
        if (!saved) return false;
        if (String(cashState.ajelBranch || "") === saved) return false;
        if (!cashReportForBranch(saved)) return false;
        cashState.ajelBranch = saved;
        return true;
      } catch (e) { return false; }
    }

    function cashSetAjelBranch(code) {
      const next = String(code || "");
      const prev = String(cashState.ajelBranch || "");
      if (prev && prev !== next && !cashState.ajelJump) {
        const pending = cashAjelPending(prev);
        cashState.ajelWarning = pending.length ? { branch: prev, rows: pending } : null;
      }
      cashState.ajelBranch = next;
      cashRememberBranch(next);
      cashState.ajelModal = { open: false, showAll: false };
      renderCashScreen();
    }

    /* ---------------- النافذة ---------------- */

    function cashAjelModalBranch() {
      const m = cashState.ajelModal || {};
      return String(m.branch || cashState.ajelBranch || "");
    }

    function cashAjelModalRows() {
      const stats = cashAjelStats(cashAjelModalBranch());
      return cashState.ajelModal && cashState.ajelModal.showAll ? stats.rows : stats.missing;
    }

    window.cashAjelOpenModal = boundGuard(function (showAll) {
      cashState.ajelModal = { open: true, showAll: Boolean(showAll), branch: String(cashState.ajelBranch || "") };
      renderAjelPanel();
    });
    /* v161 — «شوف الباقي» في بانر الانتقال بيفتح قايمة الفرع اللي سابه، مش الفرع الجديد */
    window.cashAjelWarnShowAll = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      cashState.ajelModal = { open: true, showAll: false, branch: String(warn.branch || "") };
      renderAjelPanel();
    };

    window.cashAjelCloseModal = boundGuard(function () {
      cashState.ajelModal = { open: false, showAll: false, branch: "" };
      renderAjelPanel();
    });

    window.cashAjelToggleAll = boundGuard(function () {
      const m = cashState.ajelModal || {};
      cashState.ajelModal = { open: true, showAll: !m.showAll };
      renderAjelPanel();
    });

    window.cashAjelAddToErrors = boundGuard(function () {
      const rows = cashAjelPending(cashState.ajelBranch);
      if (!rows.length) { cashAjelCloseModal(); return; }
      rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "error"; });
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      renderCashScreen();
      showToast("اتحدد " + rows.length + " كود آجل — هيتضافوا لشيت أخطاء الفروع لما تضغط «أضف إلى أخطاء الفروع»");
    });

    window.cashAjelDismiss = boundGuard(function () {
      const rows = cashAjelPending(cashState.ajelBranch);
      if (!rows.length) { cashAjelCloseModal(); return; }
      rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "dismissed"; });
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      renderCashScreen();
      showToast("اتلغى " + rows.length + " كود آجل من المتابعة");
    });

    /* نفس القرارين بس لأكواد رسالة الانتقال (فرع تاني) */
    window.cashAjelWarnAdd = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      warn.rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "error"; });
      cashState.ajelWarning = null;
      renderCashScreen();
      showToast("اتحدد " + warn.rows.length + " كود آجل — هيتضافوا لشيت أخطاء الفروع لما تضغط «أضف إلى أخطاء الفروع»");
    };

    window.cashAjelWarnDismiss = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      warn.rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "dismissed"; });
      cashState.ajelWarning = null;
      renderCashScreen();
      showToast("اتلغى " + warn.rows.length + " كود آجل من المتابعة");
    };

    window.cashAjelUndo = function (code) {
      const d = cashDigits(code);
      if (cashState.ajelDecisions) delete cashState.ajelDecisions[d];
      renderAjelPanel();
      cashRenderPlan();
    };

    window.cashOpenReceivingForBranch = function (code) {
      cashState.ajelBranch = String(code || "");
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      activeScreen = "receiving";
      renderAll();
    };

    function cashBranchNameOf(code) {
      const b = (BRANCHES || []).find(function (x) { return String(x.code) === String(code); });
      return b ? (formatBranch3(b.code) + " - " + b.name) : String(code || "");
    }

    /* ---------------- الرسم ---------------- */

    function renderAjelPanel() {
      const card = document.getElementById("cashAjelCard");
      const sel = document.getElementById("ajelBranchSel");
      const counts = document.getElementById("ajelCounts");
      const missBtn = document.getElementById("ajelMissingBtn");
      const hint = document.getElementById("ajelHint");
      const body = document.getElementById("ajelBody");
      if (!card || !sel || !counts || !body) return;

      if (cashState.ajelBranch === undefined) cashState.ajelBranch = "";
      if (!Array.isArray(cashState.reports)) cashState.reports = [];
      if (!cashState.ajelDecisions) cashState.ajelDecisions = {};
      if (!cashState.ajelModal) cashState.ajelModal = { open: false, showAll: false };

      const options = ['<option value="">— اختَر الفرع —</option>'];
      (BRANCHES || []).forEach(function (b) {
        const value = String(b.code);
        options.push('<option value="' + escapeHtml(value) + '"' + (value === String(cashState.ajelBranch) ? " selected" : "") + ">" +
          escapeHtml(formatBranch3(b.code) + " - " + b.name) + "</option>");
      });
      sel.innerHTML = options.join("");

      const branchCode = String(cashState.ajelBranch || "");
      const stats = branchCode ? cashAjelStats(branchCode) : null;

      /* v185 — استلامات النهاردة لكل الفروع + آخر كود استلمته */
      const todayCount = cashTodayReceipts().length;
      const lastReceipt = cashLastReceiptToday();
      const lastBranch = lastReceipt ? String(lastReceipt.branchCode || "") : "";
      const lastCode = lastReceipt ? String(lastReceipt.barcode || "") : "";
      const otherBranch = Boolean(branchCode && lastBranch && lastBranch !== branchCode);

      /* سطر الأرقام بس — مفيش أي قايمة على الشاشة */
      const todaySpan = '<span class="ajel-today">مستلم النهاردة ' + todayCount + "</span>";
      if (!branchCode) {
        counts.innerHTML = todaySpan;
      } else if (!stats.report) {
        counts.innerHTML = todaySpan;
      } else {
        counts.innerHTML = '<span>أجل متوقع ' + stats.rows.length + "</span>" +
          '<span class="ajel-sep">·</span><span>مستلم ' + stats.received.length + "</span>" +
          '<span class="ajel-sep">·</span><span class="' + (stats.missing.length ? "cash-miss" : "") + '">ناقص ' + stats.missing.length + "</span>" +
          '<span class="ajel-sep">·</span>' + todaySpan;
      }

      /* رسالة تحت الأرقام: اختيار فرع، أو مفيش تقرير، أو آخر كود من فرع تاني */
      let hintHtml = "";
      if (!branchCode) hintHtml = "اختَر الفرع اللي بتستلم منه.";
      else if (!stats.report) hintHtml = "مفيش تقرير مرفوع للفرع ده — ارفعه من شاشة «مراجعة النقدي».";
      if (otherBranch) {
        const msg = "آخر كود استلمته " + escapeHtml(lastCode) + " من فرع " + escapeHtml(formatBranch3(lastBranch)) +
          " — مش في تقرير الفرع اللي واقف عليه (" + escapeHtml(formatBranch3(branchCode)) + ").";
        hintHtml = (hintHtml ? hintHtml + " " : "") + msg +
          ' <button type="button" class="btn-light ajel-jump-btn" data-onclick="cashAjelJumpToCodeBranch(\'' + escapeHtml(lastBranch) + '\')">اقف على فرع الكود</button>';
      }
      if (hint) {
        if (hintHtml) hint.innerHTML = hintHtml;
        else hint.textContent = "";
      }

      if (missBtn) {
        const n = stats ? stats.missing.length : 0;
        missBtn.hidden = !(n > 0);
        missBtn.textContent = "الأكواد الناقصة (" + n + ")";
      }

      /* رسالة الانتقال لفرع تاني — زي ما هي، بس أول 8 صفوف ولو فيه أكتر
         بيفتح النافذة بدل ما يمدد الصفحة */
      const warn = cashState.ajelWarning;
      if (warn) {
        const shown = warn.rows.slice(0, 8);
        const rows = shown.map(function (r) {
          return '<tr><td dir="ltr" style="text-align:center;">' + escapeHtml(r.display) + "</td>" +
            "<td>" + escapeHtml(r.name) + "</td>" +
            "<td>" + escapeHtml(r.payer) + "</td>" +
            '<td dir="ltr">' + cashMoney(r.amount) + "</td></tr>";
        }).join("");
        const more = warn.rows.length > shown.length
          ? '<button type="button" class="btn-light" style="padding:3px 9px;font-size:11px;" data-onclick="cashAjelWarnShowAll()">شوف الباقي (' + warn.rows.length + ")</button>"
          : "";
        body.innerHTML =
          '<div class="cash-warn-box" style="margin-top:10px;">' +
            "<b>" + escapeHtml("فيه " + warn.rows.length + " كود آجل لسه ما اتستلمش في الفرع اللي سيبته: " + cashBranchNameOf(warn.branch)) + "</b>" +
            '<div class="table-wrap" style="margin-top:8px;"><table><thead><tr>' +
              "<th>الكود</th><th>الاسم</th><th>الشركة</th><th>المبلغ</th>" +
            "</tr></thead><tbody>" + rows + "</tbody></table></div>" +
            '<div class="cash-bar" style="margin-bottom:0;">' +
              '<button type="button" class="btn-danger" data-onclick="cashAjelWarnAdd()">أضِفها في الأخطاء — آجل بدون تحويل</button>' +
              '<button type="button" class="btn-light" data-onclick="cashAjelWarnDismiss()">إلغاء</button>' +
              more +
              '<span class="cash-mini">مفيش أي كتابة قبل ما تختار.</span>' +
            "</div>" +
          "</div>";
      } else {
        body.innerHTML = "";
      }

      /* النافذة */
      const modal = document.getElementById("ajelModal");
      const modalBody = document.getElementById("ajelModalBody");
      const modalBranch = document.getElementById("ajelModalBranch");
      const modalNote = document.getElementById("ajelModalNote");
      const showAllBtn = document.getElementById("ajelModalShowAll");
      if (!modal || !modalBody) return;
      const isOpen = Boolean(cashState.ajelModal.open);
      modal.classList.toggle("open", isOpen);
      if (!isOpen) { modalBody.innerHTML = ""; return; }

      const modalBranchCode = cashAjelModalBranch();
      const modalStats = modalBranchCode === branchCode ? stats : cashAjelStats(modalBranchCode);
      if (modalBranch) modalBranch.textContent = cashBranchNameOf(modalBranchCode);
      const showAll = Boolean(cashState.ajelModal.showAll);
      const list = cashAjelModalRows();
      if (showAllBtn) {
        showAllBtn.textContent = showAll
          ? ("الأكواد الناقصة بس (" + (modalStats ? modalStats.missing.length : 0) + ")")
          : ("عرض الكل (" + (modalStats ? modalStats.rows.length : 0) + " متوقع)");
      }
      if (modalNote) {
        modalNote.textContent = (modalBranchCode && modalBranchCode !== branchCode
          ? "القايمة دي للفرع " + cashBranchNameOf(modalBranchCode) + " — " : "") +
          (showAll
            ? "كل أكواد الآجل المتوقعة للفرع من التقرير، وحالتها. الاختيارين تحت بياخدوا الناقص بس."
            : "الأكواد دي في تقرير الفرع ومفيش لها استلام في البرنامج. اختَر تضيفها في الأخطاء «آجل بدون تحويل» أو تلغيها.");
      }
      const index = cashReceiptIndex();
      const head = "<th>الكود</th><th>الاسم</th><th>الشركة</th><th>المبلغ</th>" + (showAll ? "<th>الحالة</th>" : "");
      const rowsHtml = list.length
        ? list.map(function (r) {
          const t = index.get(r.code);
          const dec = cashAjelDecision(r.code);
          let state = "";
          if (t) state = '<span class="badge b-green">مستلم</span>';
          else if (dec === "error") state = '<span class="badge b-red">هيتضاف للأخطاء</span>';
          else if (dec === "dismissed") state = '<span class="badge b-gray">متلغى</span>';
          else state = '<span class="cash-miss">ناقص</span>';
          const undo = (!t && dec)
            ? ' <button type="button" class="btn-light" style="padding:2px 7px;font-size:10px;" data-onclick="cashAjelUndo(\'' + escapeHtml(r.code) + '\')">تراجع</button>'
            : "";
          return "<tr>" +
            '<td dir="ltr" style="text-align:center;">' + escapeHtml(r.display) + "</td>" +
            "<td>" + escapeHtml(r.name) + "</td>" +
            "<td>" + escapeHtml(r.payer) + "</td>" +
            '<td dir="ltr">' + cashMoney(r.amount) + "</td>" +
            (showAll ? "<td>" + state + undo + "</td>" : "") +
            "</tr>";
        }).join("")
        : '<tr><td colspan="' + (showAll ? 5 : 4) + '" class="cash-empty">مفيش أكواد ناقصة.</td></tr>';
      modalBody.innerHTML = '<div class="table-wrap" style="max-height:44vh;overflow:auto;"><table><thead><tr>' +
        head + "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div>";
    }

    /* ============================================================
       v104 — بيانات الكود من تقرير الـ Work amount تحت خانة الباركود.

       أول ما الكود يتكتب أو يتقرا، بندور عليه في التقارير المرفوعة في
       الصفحة دي (نفس التقارير اللي شاشة مراجعة النقدي بتقراها — مفيش
       قراءة جديدة ولا تخزين جديد)، وبنعرض الاسم والشركة والمبلغ ونقدي
       ولا آجل في سطر صغير للعرض بس.

       المبلغ مش بيتسجل في أي مكان، والاستلام نفسه مش اتغير فيه حاجة.
       ============================================================ */
    function cashLookupInReports(digits) {
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        const rep = list[i];
        const r = rep && rep.report;
        if (!r || !r.byCode) continue;
        const info = r.byCode[digits];
        if (!info) continue;
        const row = (r.rows || []).find(function (x) { return x.accNo === digits; }) || null;
        const isAjel = row ? Number(row.payer || 0) > 0 : false;
        return {
          fileName: rep.fileName || "",
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          amount: row ? Number(isAjel ? row.payer : row.cash) : null,
          ajel: isAjel,
          day: row ? row.day : null
        };
      }
      return null;
    }

    function renderCodeReportHint() {
      const box = document.getElementById("codeReportHint");
      const empty = document.getElementById("codeReportEmpty");
      const input = document.getElementById("barcodeInput");
      if (!box || !input) return;

      function hideAll() {
        box.hidden = true;
        box.innerHTML = "";
        if (empty) empty.hidden = false;
      }

      const digits = cashDigits(input.value);
      if (!digits) { hideAll(); return; }

      const found = cashLookupInReports(digits);
      if (!found) {
        /* أثناء الكتابة بنسكت، ولما الكود يبقى كامل ومش موجود بنقولها في العمود */
        if (digits.length < 8) { hideAll(); return; }
        box.hidden = false;
        box.className = "code-report-hint code-report-hint-panel code-report-hint-miss";
        box.innerHTML = '<div class="code-info-head">بيانات الكود من التقرير</div>' +
          '<div class="code-info-miss">مش موجود في تقرير اليوم</div>';
        if (empty) empty.hidden = true;
        return;
      }

      box.hidden = false;
      box.className = "code-report-hint code-report-hint-panel";
      const rows = [];
      function row(label, value, cls) {
        if (value == null || value === "") return;
        rows.push('<div class="code-info-row"><span class="code-info-label">' + label +
          '</span><span class="code-info-value ' + (cls || "") + '">' + value + "</span></div>");
      }
      row("الاسم", found.name ? escapeHtml(found.name) : "");
      row("الشركة", found.payer ? escapeHtml(found.payer) : "");
      if (found.contract && found.contract !== found.payer) row("التعاقد", escapeHtml(found.contract));
      if (found.amount != null) row("المبلغ", '<span class="code-info-amt">' + cashMoney(found.amount) + "</span>");
      row("النوع", '<span class="code-report-kind ' + (found.ajel ? "is-ajel" : "is-cash") + '">' +
        (found.ajel ? "آجل" : "نقدي") + "</span>");

      box.innerHTML = '<div class="code-info-head">بيانات الكود من التقرير</div>' +
        (rows.length ? rows.join("") : '<div class="code-info-miss">الكود موجود في التقرير من غير بيانات.</div>') +
        '<div class="code-report-note">للعرض بس — المبلغ مش بيتسجل</div>';
      if (empty) empty.hidden = true;
    }

    /* ============================================================
       v194 — «طباعة ورقة الكود»: ليبل صغير للكود اللي على الشاشة،
       للحالة اللي المستند نفسه فيها ناقص. فيها تلات حاجات بس:
       الكود، اسم المريض، وتاريخ دخول الأوردر.

       تاريخ دخول الأوردر = عمود Reg. Date في تقرير اليوم (نفس العمود
       اللي الشاشة بتسميه «تاريخ التسجيل»)، والكود نفسه مفيهوش يوم —
       فيه سنة وشهر بس. لو الكود مش في تقرير محمّل، بنطبع «-» بدل ما
       نخمّن تاريخ.

       الطباعة من iframe مخفي: الورقة بس هي اللي بتتطبع، مش الشاشة.
       ============================================================ */
    function slipTr(text) {
      try {
        if (window.AlfaI18n && typeof window.AlfaI18n.t === "function") return window.AlfaI18n.t(text);
      } catch (e) { /* الترجمة ما تمنعش الطباعة */ }
      return text;
    }

    function slipLangIsEnglish() {
      try { return Boolean(window.AlfaI18n && window.AlfaI18n.lang === "en"); } catch (e) { return false; }
    }

    function slipDateText(iso) {
      const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!m) return "";
      return slipLangIsEnglish() ? (m[1] + "-" + m[2] + "-" + m[3]) : (m[3] + "/" + m[2] + "/" + m[1]);
    }

    function slipDataFor(rawCode) {
      const digits = cashDigits(rawCode);
      const out = { code: digits, name: "", orderDate: "" };
      if (!digits) return out;
      let found = null;
      try { found = cashLookupInReports(digits); } catch (e) { found = null; }
      if (found) {
        out.name = String(found.name || "");
        out.orderDate = slipDateText(found.day);
      }
      if (!out.name) {
        const row = (state.transfers || []).find(function (t) { return String(t.barcode || "") === digits; });
        if (row) out.name = String(row.patientName || "");
      }
      return out;
    }

    /* v196 — الباركود على الليبل: Code 128 من نفس الكود، SVG (مش صورة)
       عشان يطلع نضيف في الطباعة. المكتبة متحمّلة مع الصفحة (vendor) مش
       من نت، وشغالة من غير إنترنت. */
    function slipBarcodeSvg(code) {
      const digits = String(code || "");
      if (!digits) return "";
      if (typeof window.JsBarcode !== "function") return "";
      try {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        window.JsBarcode(svg, digits, {
          format: "CODE128",
          width: 2,
          height: 40,
          displayValue: false,
          margin: 0,
          background: "#ffffff",
          lineColor: "#000000"
        });
        return new XMLSerializer().serializeToString(svg);
      } catch (e) {
        console.warn("barcode failed", e);
        return "";
      }
    }

    function slipCodeSize(code) {
      const n = String(code || "").length;
      if (n > 13) return "5mm";
      if (n > 11) return "6mm";
      return "6.6mm";
    }

    function slipHtml(data) {
      const esc = escapeHtml;
      const dash = "-";
      const dir = slipLangIsEnglish() ? "ltr" : "rtl";
      /* v195 — ليبل 50×25 مم: @page بالمقاس وهامش صفر، و2 مم أمان جوّه
         الليبل. v196 — باركود Code 128 فوق (38×10 مم)، وتحته الكود صغير،
         واسم المريض، وتاريخ دخول الأوردر. */
      const css = [
        "*{box-sizing:border-box;}",
        "html,body{margin:0;padding:0;background:#fff;color:#000;height:25mm;overflow:hidden;}",
        "body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;}",
        "@page{size:50mm 25mm;margin:0;}",
        ".label{width:50mm;height:24.6mm;padding:2mm;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;overflow:hidden;}",
        ".bar{width:38mm;height:10mm;flex:0 0 auto;}",
        ".bar svg{width:38mm;height:10mm;display:block;}",
        ".code{font-size:2.9mm;line-height:1;font-weight:700;letter-spacing:.1mm;direction:ltr;unicode-bidi:isolate;white-space:nowrap;max-width:46mm;overflow:hidden;margin-top:.5mm;}",
        ".name{font-size:3mm;line-height:1.05;font-weight:700;width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.5mm;}",
        ".date{font-size:2.8mm;line-height:1;font-weight:600;direction:ltr;unicode-bidi:isolate;margin-top:.5mm;}"
      ].join("");
      const bar = slipBarcodeSvg(data.code);
      return '<!DOCTYPE html><html lang="' + (dir === "ltr" ? "en" : "ar") + '" dir="' + dir + '"><head><meta charset="utf-8">' +
        "<title>" + esc(slipTr("ورقة الكود")) + "</title><style>" + css + "</style></head><body>" +
        '<div class="label">' +
          (bar ? '<div class="bar">' + bar + "</div>" : "") +
          '<div class="code" dir="ltr">' + esc(data.code || dash) + "</div>" +
          '<div class="name">' + esc(data.name || dash) + "</div>" +
          '<div class="date" dir="ltr">' + esc(data.orderDate || dash) + "</div>" +
        "</div></body></html>";
    }

    function printCodeSlip() {
      const input = document.getElementById("barcodeInput");
      const raw = String((input && input.value) || "").trim();
      if (!cashDigits(raw)) {
        showToast("اكتب أو امسح الكود الأول");
        try { input.focus(); } catch (e) {}
        return;
      }
      const data = slipDataFor(raw);
      let frame = document.getElementById("slipPrintFrame");
      if (!frame) {
        frame = document.createElement("iframe");
        frame.id = "slipPrintFrame";
        frame.setAttribute("aria-hidden", "true");
        frame.setAttribute("tabindex", "-1");
        frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
        document.body.appendChild(frame);
      }
      try {
        const doc = frame.contentWindow.document;
        doc.open();
        doc.write(slipHtml(data));
        doc.close();
      } catch (e) {
        showToast("مش قادر أجهّز الورقة");
        return;
      }
      setTimeout(function () {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch (e) {
          showToast("المتصفح منع الطباعة");
        }
      }, 80);
    }
    window.printCodeSlip = printCodeSlip;

    /* v216 — «الفرع اللي بتستلم منه» (بحث الفرع في شاشة الاستلام)
       اتنقل لـ js/screens/receiving-branch-search.js زي ما هو. */

    /* ============================================================
       v109 — قرار المراجعة من جدول «الأكواد اللي ليها مستند»:
       قبول أو رفض بسبب من نفس السطر، من غير كارت المراجعة.
       نفس المسار القديم بالحرف: cashDecide هي اللي بتسجّل القرار،
       والرفض بيروح شيت أخطاء الفروع بالسبب زي ما كان.
       ============================================================ */
    function cashRowRejectRow(item) {
      if (!item) return "";
      const code = cashDigits(item.code);
      if (!cashState.rowRejectCode || String(cashState.rowRejectCode) !== String(code)) return "";
      const jsCode = escapeHtml(String(item.code).replace(/'/g, "\\'"));
      return '<tr class="cash-reject-row"><td colspan="5">' +
        '<div class="cash-reject-inline">' +
          '<span class="cash-reject-lbl">سبب رفض ' + escapeHtml(cashDisplayCode(item.code)) + ' — هيظهر في شيت أخطاء الفروع</span>' +
          '<input type="text" id="cashRowRejectReason" list="cashReasonsDatalist" autocomplete="off" placeholder="اكتب سبب الرفض..." value="' + escapeHtml(cashState.rowRejectDraft || "") + '" />' +
          '<button type="button" class="btn-danger cash-mini-btn" data-onclick="cashRowRejectConfirm(\'' + jsCode + '\')">تأكيد الرفض</button>' +
          '<button type="button" class="btn-light cash-mini-btn" data-onclick="cashRowRejectCancel()">إلغاء</button>' +
        '</div></td></tr>';
    }

    window.cashRowApprove = function (code) {
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      cashDecide(code, "ok", "");
    };

    window.cashRowRejectOpen = function (code) {
      cashState.rowRejectCode = cashDigits(code);
      cashState.rowRejectDraft = "";
      cashState.rowRejectFocus = true;
      renderCashScreen();
    };

    window.cashRowRejectCancel = function () {
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      renderCashScreen();
    };

    window.cashRowRejectConfirm = function (code) {
      const el = document.getElementById("cashRowRejectReason");
      const reason = String((el ? el.value : "") || "").trim();
      /* v171 — نفس القاعدة في جدول المراجعة: الرفض مبيتقفش على النص */
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      cashDecide(code, "rejected", reason);
    };

    function cashBindRowRejectInput() {
      const el = document.getElementById("cashRowRejectReason");
      if (!el || el.dataset.bound === "1") return;
      el.dataset.bound = "1";
      el.addEventListener("input", boundGuard(function () { cashState.rowRejectDraft = el.value; }));
      if (cashState.rowRejectFocus) {
        cashState.rowRejectFocus = false;
        el.focus();
      }
    }

    /* ============================================================
       v110 — بيانات الكود من تقرير اليوم تتنقل مع أي إجراء:
       الاسم والشركة بس. المبلغ ممنوع يتنقل أو يتخزن.
       المصدر هو نفس lookup عمود «بيانات الكود من التقرير».
       v112 — التعبئة مرتبطة بالكود: لما الكود يتغيّر، اللي اتعبّى
       للكود القديم بيتشال قبل ما نعبّي للجديد. اللي المستخدم كتبه
       بإيده مش بنلمسه.
       ============================================================ */
    let errorProfileCode = "";
    let errorProfilePrefill = { name: "", contract: "" };

    /* v162 — اسم المريض والشركة لسطر التحويل للعرض: من السطر نفسه، وبعده من
       تقرير الأسعار المحمّل، وبعده من سجل الخطأ بنفس الكود. */
    /* v162 — تعبئة للعرض بس، وبتتنادى مع كل رسم: سطر تحويل قديم اتكتب من غير
       اسم وشركة بياخدهم من تقرير الأسعار المحمّل، وبعده من سجل الخطأ بنفس
       الكود. السطور المحفوظة مش بتتعدّل. */
    function backfillTransferProfiles() {
      (state.transfers || []).forEach(function (t) {
        if (t.patientName && t.contract) return;
        const p = transferDisplayProfile(t);
        if (!t.patientName) t.patientName = p.patientName;
        if (!t.contract) t.contract = p.contract;
      });
      /* v162 — شاشة إرسال الفروع كانت بتعرض اسم المريض والشركة فاضيين دايمًا
         (كانت بتتقرا "" وقت التحميل). بتاخدهم من سطر التحويل المرتبط، ولو
         مفيش من تقرير الأسعار. */
      (state.dispatches || []).forEach(function (d) {
        if (d.patientName && d.contractName) return;
        const linked = (state.transfers || []).find(function (x) {
          return (d.transferId && sameId(x.id, d.transferId)) || (d.barcode && x.barcode === d.barcode);
        });
        const p = linked
          ? { patientName: String(linked.patientName || "").trim(), contract: String(linked.contract || "").trim() }
          : transferDisplayProfile({ barcode: d.barcode });
        if (!d.patientName) d.patientName = p.patientName;
        if (!d.contractName) d.contractName = p.contract;
      });
    }

    function transferDisplayProfile(t) {
      const row = t || {};
      let name = String(row.patientName || "").trim();
      let contract = String(row.contract || "").trim();
      if (name && contract) return { patientName: name, contract: contract };
      const digits = cashDigits(row.barcode || "");
      if (digits) {
        let found = null;
        try { found = (typeof cashLookupInReports === "function") ? cashLookupInReports(digits) : null; } catch (e) { found = null; }
        if (!name && found && found.name) name = String(found.name).trim();
        if (!contract && found) contract = String(found.payer || found.contract || "").trim();
        if (!name || !contract) {
          const err = (state.errors || []).find(function (e) {
            return cashDigits(e.accN || "") === digits && (String(e.patientName || "").trim() || String(e.contract || "").trim());
          });
          if (err) {
            if (!name) name = String(err.patientName || "").trim();
            if (!contract) contract = String(err.contract || "").trim();
          }
        }
      }
      return { patientName: name, contract: contract };
    }

    function reportProfileForCode(code) {
      const digits = cashDigits(code);
      if (!digits) return null;
      const found = cashLookupInReports(digits);
      if (!found) return null;
      const patientName = String(found.name || "").trim();
      /* الشركة = جهة التعاقد (payer) زي ما بتظهر في العمود؛ ولو مفيش، بناخد نص التعاقد */
      const company = String(found.payer || "").trim() || String(found.contract || "").trim();
      if (!patientName && !company) return null;
      return { patientName: patientName, company: company };
    }

    /* بنشيل اللي إحنا اللي كتبناه بس: لو المستخدم غيّر الخانة بإيده، سايبينها */
    function clearErrorProfilePrefill() {
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl && errorProfilePrefill.name && String(nameEl.value || "") === errorProfilePrefill.name) nameEl.value = "";
      if (contractEl && errorProfilePrefill.contract && String(contractEl.value || "") === errorProfilePrefill.contract) contractEl.value = "";
      errorProfilePrefill = { name: "", contract: "" };
    }

    /* كود جديد جاي من شاشة الاستلام: الخانتين بيتفضوا خالص قبل أي تعبئة،
       عشان بيانات الكود القديم ما تروحش مع الكود الجديد */
    function clearErrorProfileFields() {
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl) nameEl.value = "";
      if (contractEl) contractEl.value = "";
      errorProfilePrefill = { name: "", contract: "" };
    }

    /* الكود اللي جاي من التقرير بيوصل شاشة الأخطاء باسم المريض والشركة متعبّيين.
       ولما الكود يتغيّر، تعبئة الكود القديم بتتشال الأول:
       force = كود جاي من شاشة الاستلام → الخانتين يتفضوا.
       من غير force (المستخدم بيعدّل الكود بإيده) → بنشيل اللي إحنا كتبناه بس. */
    function prefillErrorReportProfile(code, options) {
      const force = Boolean(options && options.force);
      const key = String(code == null ? "" : code).trim();
      if (key !== errorProfileCode) {
        if (force) clearErrorProfileFields(); else clearErrorProfilePrefill();
        errorProfileCode = key;
      }
      const profile = reportProfileForCode(key);
      if (!profile) return;
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl && profile.patientName && !String(nameEl.value || "").trim()) {
        nameEl.value = profile.patientName;
        errorProfilePrefill.name = profile.patientName;
      }
      if (contractEl && profile.company && !String(contractEl.value || "").trim()) {
        contractEl.value = profile.company;
        errorProfilePrefill.contract = profile.company;
      }
    }

    /* ============================================================
       v111 — التقارير المرفوعة بتفضل بعد إعادة تحميل الصفحة.
       بتتخزن في IndexedDB على الجهاز ده بس: الملف الخام + الاسم +
       التاريخ. مفيش أي رفع لأي سيرفر.
       أول ما الصفحة تفتح بنقراها ونعيد تحليلها بنفس AlfaReport.readReport
       ونبني reports / activeReport / فرع الاستلام زي ما كانوا.
       وقرارات القبول/الرفض بتاعة نفس اليوم بتتخزن معاها، وبتتمسح
       بنفس زرار المسح. قرار يوم قديم مش بيظهر خالص.
       ============================================================ */
    const CASH_IDB_NAME = "alfa-cash-reports";
    const CASH_IDB_REPORTS = "reports";
    const CASH_IDB_DECISIONS = "decisions";
    /* v168 — مخزن مقابض الفولدرات المختارة (FileSystemDirectoryHandle) */
    const CASH_IDB_FOLDERS = "folders";
    let cashSavedReportsCount = 0;
    /* v111 — عدد القرارات اللي رجعت من الجهاز ولسه محتاجة مطابقة عشان تظهر على الأكواد */
    let cashRestoredDecisionCount = 0;

    function cashIdbOpen() {
      return new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error("IndexedDB مش متاح في المتصفح ده")); return; }
        /* v115 — النسخة 2: اتضاف مخزن عدّادات المراجعين
           v168 — النسخة 3: اتضاف مخزن الفولدرات المحفوظة */
        const req = indexedDB.open(CASH_IDB_NAME, 3);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(CASH_IDB_REPORTS)) db.createObjectStore(CASH_IDB_REPORTS, { keyPath: "id" });
          if (!db.objectStoreNames.contains(CASH_IDB_DECISIONS)) db.createObjectStore(CASH_IDB_DECISIONS, { keyPath: "day" });
          if (!db.objectStoreNames.contains("reviewCounts")) db.createObjectStore("reviewCounts", { keyPath: "day" });
          if (!db.objectStoreNames.contains(CASH_IDB_FOLDERS)) db.createObjectStore(CASH_IDB_FOLDERS, { keyPath: "key" });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error("تعذر فتح تخزين الجهاز")); };
      });
    }

    function cashIdbAll(storeName) {
      return cashIdbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(storeName, "readonly");
          const req = tx.objectStore(storeName).getAll();
          req.onsuccess = function () { resolve(req.result || []); };
          req.onerror = function () { reject(req.error); };
          tx.oncomplete = function () { db.close(); };
        });
      });
    }

    function cashIdbPut(storeName, value) {
      /* v140 — محتوى تقرير الأسعار مش بيتحفظ على الجهاز: بيتقرا ويتستخدم وبس */
      if (storeName === CASH_IDB_REPORTS) return Promise.resolve(false);
      return cashIdbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).put(value);
          tx.oncomplete = function () { db.close(); resolve(true); };
          tx.onerror = function () { db.close(); reject(tx.error); };
          tx.onabort = function () { db.close(); reject(tx.error); };
        });
      });
    }

    function cashIdbDelete(storeName, key) {
      return cashIdbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).delete(key);
          tx.oncomplete = function () { db.close(); resolve(true); };
          tx.onerror = function () { db.close(); reject(tx.error); };
        });
      });
    }

    function cashIdbClear(storeName) {
      return cashIdbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).clear();
          tx.oncomplete = function () { db.close(); resolve(true); };
          tx.onerror = function () { db.close(); reject(tx.error); };
        });
      });
    }

    function cashUpdateSavedUi() {
      const btn = document.getElementById("cashClearSavedBtn");
      const note = document.getElementById("cashSavedNote");
      const n = Number(cashSavedReportsCount || 0);
      if (btn) {
        btn.hidden = n <= 0;
        btn.textContent = "امسح التقارير المحفوظة (" + n + ")";
      }
      if (note) note.hidden = n <= 0;
    }

    /* بعد كل تقرير بيترفع: بنحفظ الملف الخام نفسه عشان نقدر نعيد تحليله */
    async function cashPersistReport(entry, buffer) {
      if (!entry || !buffer) return;
      try {
        await cashIdbPut(CASH_IDB_REPORTS, {
          id: entry.batchId,
          fileName: entry.fileName || "",
          at: entry.at || nowIso(),
          branchCode: (cashReportBranchOf(entry).code || ""),
          buffer: buffer
        });
        const rows = await cashIdbAll(CASH_IDB_REPORTS);
        cashSavedReportsCount = rows.length;
      } catch (e) {
        /* التخزين مش متاح (وضع خاص أو مساحة ممتلئة): الشغل بيكمل عادي */
      }
      cashUpdateSavedUi();
    }

    function cashTodayKey() {
      try { return String(todayCairoStr() || ""); } catch (e) { return ""; }
    }

    const cashDecisionStore = window.AlfaCashDecisionStore.create({
      put: cashIdbPut, all: cashIdbAll, remove: cashIdbDelete,
      store: CASH_IDB_DECISIONS, day: cashTodayKey,
      now: nowIso, digits: cashDigits
    });
    async function cashPersistDecisions() {
      return cashDecisionStore.save(cashState.decisions || {});
    }

    /* قرارات نفس اليوم بس. أي قرار ليوم فات بيتشال، ومش بيترجع كأنه جديد. */
    async function cashRestoreDecisions() {
      const result = await cashDecisionStore.restore(cashState.reports || []);
      if (!result) return;
      cashState.decisions = result.decisions;
      cashRestoredDecisionCount = result.count;
    }

    /* v113 — الوعد بيتسجل عشان أي رفع تقرير يستنى الرجوع من الجهاز يخلص
       قبل ما يلمس القايمة (وإلا الرفع بيتلغى لو حصل في أول ثانية) */
    let cashRestorePromise = Promise.resolve();

    async function cashRestoreReports() {
      let rows = [];
      try { rows = await cashIdbAll(CASH_IDB_REPORTS); } catch (e) { return; }
      if (!rows.length) { cashSavedReportsCount = 0; cashUpdateSavedUi(); return; }
      rows.sort(function (a, b) { return String(a.at || "").localeCompare(String(b.at || "")); });
      const restored = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        try {
          if (!window.AlfaReport || typeof window.AlfaReport.readReport !== "function" || typeof XLSX === "undefined") break;
          const parsed = window.AlfaReport.readReport(row.buffer, window.XLSX);
          if (!parsed || !parsed.ok) { try { await cashIdbDelete(CASH_IDB_REPORTS, row.id); } catch (e) {} continue; }
          restored.push({ fileName: row.fileName || "تقرير محفوظ", report: parsed, at: row.at || nowIso(), batchId: row.id });
        } catch (e) {
          /* تقرير فشل تحليله بيتشال ومش بيوقف الصفحة */
          try { await cashIdbDelete(CASH_IDB_REPORTS, row.id); } catch (err) {}
        }
      }
      cashSavedReportsCount = restored.length;
      if (restored.length) {
        cashState.reports = restored;
        const last = restored.length - 1;
        cashState.activeReport = last;
        cashState.report = restored[last].report;
        cashState.fileName = restored[last].fileName;
        cashState.batchId = restored[last].batchId;
        const repBranch = cashReportBranchOf(restored[last]).code;
        if (repBranch && !cashState.ajelBranch) cashState.ajelBranch = repBranch;
      }
      /* v202 — تقرير رجع من الجهاز: بنسأل عن أكواده زي مسار القراءة بالظبط،
         عشان ما يطلعش «مش مسجل» لمجرد إن الكود قديم. */
      try { await cashEnsureReceipts((cashState.report && cashState.report.codes || []).map(function (c) { return c.code || c; })); } catch (e) {}
      await cashRestoreDecisions();
      /* v145 — الفرع المحفوظ بيتطبّق بعد ما التقارير ترجع، وقبل أول رسم */
      cashApplyRememberedBranch();
      renderCashScreen();
      cashUpdateSavedUi();
    }

    window.cashClearSavedReports = async function () {
      const n = Number(cashSavedReportsCount || 0);
      if (n > 0 && typeof window.confirm === "function") {
        const ok = window.confirm("تمسح " + n + " تقرير محفوظ على الجهاز؟ هتحتاج ترفعهم تاني.");
        if (!ok) return;
      }
      try {
        await cashIdbClear(CASH_IDB_REPORTS);
        await cashIdbClear(CASH_IDB_DECISIONS);
      } catch (e) {}
      cashSavedReportsCount = 0;
      cashRestoredDecisionCount = 0;
      cashState.reports = [];
      cashState.activeReport = -1;
      cashState.report = null;
      cashState.fileName = "";
      cashState.match = null;
      cashState.decisions = {};
      cashState.reviewIdx = -1;
      cashState.reportError = "";
      cashState.matchNote = "";
      renderCashScreen();
      cashUpdateSavedUi();
      showToast(n ? "اتمسح " + n + " تقرير محفوظ من الجهاز" : "مفيش تقارير محفوظة");
    };

    function bindCashSavedUi() {
      const btn = document.getElementById("cashClearSavedBtn");
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", boundGuard(function () { window.cashClearSavedReports(); }));
      }
      cashUpdateSavedUi();
    }

    /* ============================================================
       v113 — اختيار أكتر من تقرير مرة واحدة:
       كل ملف بيتحلل لوحده، والنشط = آخر ملف ناجح، وفرع الاستلام يتبعه.
       ملف فاشل بيتقال اسمه وسببه ومش بيوقف الباقي.
       نفس اسم الملف لو اترفع تاني بيستبدل القديم (في القايمة وفي التخزين).
       ============================================================ */
    function cashArabicCount(n, one, two, many) {
      if (n === 1) return one;
      if (n === 2) return two;
      return n + " " + many;
    }

    /* v175 — اختيار ملف التقرير بمقبض ملف، عشان يتفضل محفوظ على الجهاز */
    async function cashPickReport() {
      const fileInput = document.getElementById("cashReportFile");
      if (!window.showOpenFilePicker) { if (fileInput) fileInput.click(); return; }
      let handles = [];
      try {
        handles = await window.showOpenFilePicker({
          id: "alfaCashReport",
          multiple: true,
          excludeAcceptAllOption: false,
          types: [{
            description: "Excel",
            accept: {
              "application/vnd.ms-excel": [".xls"],
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"]
            }
          }]
        });
      } catch (e) {
        if (e && e.name === "AbortError") return;
        cashSetStatus("تعذّر فتح ملف التقرير: " + ((e && e.message) ? e.message : String(e)), "bad");
        renderCashScreen();
        return;
      }
      if (!handles || !handles.length) return;
      const files = [];
      for (let i = 0; i < handles.length; i++) {
        try { files.push(await handles[i].getFile()); } catch (e) {}
      }
      if (!files.length) {
        cashSetStatus("الملف المختار مقروش — جرّب تختاره تاني.", "bad");
        renderCashScreen();
        return;
      }
      await cashOnReportFiles(files);
      /* بنحفظ المقبض بس لو الملف اتقرأ فعلًا */
      const lastName = String((files[files.length - 1] || {}).name || "");
      const got = (cashState.reports || []).some(function (r) { return r.fileName === lastName; });
      if (got) await cashRememberReport(handles[handles.length - 1], lastName, nowIso());
    }

    async function cashOnReportFiles(files) {
      /* استنى الرجوع من التخزين يخلص الأول، وإلا الرفع ممكن يتلغى */
      try { await cashRestorePromise; } catch (e) {}
      const list = Array.prototype.slice.call(files || []);
      cashState.fileName = "";
      cashState.report = null;
      cashState.reportError = "";
      cashState.reportsNote = "";
      cashState.branchManual = "";
      cashState.match = null;
      cashState.decisions = {};
      cashState.reviewIdx = -1;
      cashState.matchNote = "";
      /* v111 — تقرير جديد = قرارات جديدة، فالمحفوظ بيتفضى معاه */
      cashPersistDecisions();
      if (!list.length) { renderCashScreen(); return; }

      if (!Array.isArray(cashState.reports)) cashState.reports = [];
      const failed = [];
      const okNames = [];
      let okCount = 0;
      let lastEntry = null;

      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        const name = (file && file.name) || "ملف بدون اسم";
        const res = await cashParseOneReport(file);
        if (!res.ok) {
          failed.push({ name: name, error: res.error });
          if (res.fatal) break;
          continue;
        }
        const entry = { fileName: name, report: res.parsed, at: nowIso(), batchId: uuid() };
        const idx = cashState.reports.findIndex(function (r) { return r.fileName === name; });
        const old = idx >= 0 ? cashState.reports[idx] : null;
        if (idx >= 0) cashState.reports[idx] = entry; else cashState.reports.push(entry);
        /* نفس اسم الملف: بنكتب الجديد الأول وبعدين نشيل القديم من التخزين،
           عشان الترتيب يبقى مضمون حتى لو الكتابة اتأخرت */
        await cashPersistReport(entry, res.buffer);
        if (old && old.batchId && old.batchId !== entry.batchId) {
          try { await cashIdbDelete(CASH_IDB_REPORTS, old.batchId); } catch (e) {}
          try {
            const left = await cashIdbAll(CASH_IDB_REPORTS);
            cashSavedReportsCount = left.length;
            cashUpdateSavedUi();
          } catch (e) {}
        }
        okCount++;
        okNames.push(name);
        lastEntry = entry;
      }

      /* النشط = آخر ملف اتحلل بنجاح، وفرع الاستلام يتبعه */
      /* v151 — كل تقرير اتقرأ بيتسجل في سجل النشاط (الملفات اللي ما اتقرتش مش حركة) */
      if (okCount) {
        addAuditLog("الحصر النقدي", "رفع تقرير: " + okNames.join(" · ") + " (" + okCount + " مقروء)", "-", "-");
      }
      if (lastEntry) {
        cashState.activeReport = cashState.reports.indexOf(lastEntry);
        cashState.report = lastEntry.report;
        cashState.fileName = lastEntry.fileName;
        cashState.batchId = lastEntry.batchId;
        const repBranch = cashReportBranchOf(lastEntry).code;
        if (repBranch) cashState.ajelBranch = repBranch;
        cashState.ajelWarning = null;
      }

      const total = list.length;
      if (failed.length) {
        const summary = "اتقرأ " + cashArabicCount(okCount, "تقرير واحد", "تقريرين", "تقارير") + " من " + total +
          " — " + cashArabicCount(failed.length, "ملف واحد", "ملفين", "ملفات") + " مش مقروءة";
        const details = failed.map(function (f) {
          return escapeHtml(f.name) + " — " + escapeHtml(f.error);
        }).join("<br>");
        cashState.reportsNote = escapeHtml(summary) +
          '<div style="margin-top:6px;font-size:11px;line-height:1.9;">' + details + "</div>";
        showToast(summary);
      } else if (total > 1) {
        showToast("اتقرأ " + cashArabicCount(okCount, "تقرير واحد", "تقريرين", "تقارير") + " من " + total);
      }

      renderCashScreen();
      if (cashState.report && cashState.dirNames.length) await cashAutoPickBranchFolder();
    }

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

    /* ============================================================
       v175 — نسخة من قائمة المستثنى على الجهاز (IndexedDB) كخطة بديلة.
       الحفظ الرسمي زي ما هو في جدول cash_excluded_codes (سطر واحد،
       scope = all، لكل الفروع). النسخة دي بتتحفظ مع كل حفظ، وبترجع
       بس لو الداتابيز مش متاحة وقت فتح الصفحة — عشان القايمة ما تختفيش
       من قدامه أبدًا، وما تتغيرش من نفسها.
       ============================================================ */
    const CASH_EXCLUDED_MIRROR_KEY = "excluded:all";

    async function cashExcludedMirrorSave(codes, at) {
      try {
        await cashIdbPut(CASH_IDB_FOLDERS, {
          key: CASH_EXCLUDED_MIRROR_KEY,
          codes: (codes || []).slice(),
          at: at || nowIso()
        });
      } catch (e) {}
    }

    async function cashExcludedMirrorLoad() {
      try {
        const rows = await cashIdbAll(CASH_IDB_FOLDERS);
        const rec = rows.filter(function (r) { return r.key === CASH_EXCLUDED_MIRROR_KEY; })[0] || null;
        if (!rec || !Array.isArray(rec.codes)) return null;
        return rec;
      } catch (e) { return null; }
    }

    /* بترجع true لو قدرت تعرض نسخة الجهاز */
    async function cashExcludedUseMirror(reason) {
      const rec = await cashExcludedMirrorLoad();
      if (!rec) return false;
      if (!cashExcludedState.dirty) {
        cashExcludedSetText((rec.codes || []).join("\n"));
        cashExcludedState.dirty = false;
      }
      cashExcludedState.loaded = true;
      cashExcludedState.savedInfo = "نسخة الجهاز: " + (rec.codes || []).length + " سطر" +
        (rec.at ? (" · آخر حفظ " + cashExcludedWhen(rec.at)) : "") +
        " — " + (reason || "الداتابيز مش متاحة دلوقتي");
      cashExcludedPaintCurrent();
      return true;
    }

    function cashExcludedPaintNote(text) {
      if (typeof text === "string") cashExcludedState.note = text;
      const el = document.getElementById("cashExcludedNote");
      if (!el) return;
      /* v138 — الملاحظة بقت أكتر من سطر (الشركات + المستثنى + التنبيهات) */
      const raw = String(cashExcludedState.note || "");
      el.innerHTML = raw
        ? raw.split("\n").map(function (line) { return escapeHtml(line); }).join("<br>")
        : "";
    }

    function cashExcludedWhen(iso) {
      const d = iso ? new Date(iso) : new Date();
      if (isNaN(d.getTime())) return "";
      const pad = function (n) { return String(n).padStart(2, "0"); };
      return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
    }

    function cashExcludedSetText(text) {
      const box = document.getElementById("cashExcluded");
      if (box) box.value = text || "";
      cashState.excludedText = text || "";
      cashParseExcluded();
      /* v135 — مش بنصفّر المطابقة: شيت الأخطاء والعدادات بيفلتروا على
         المستثنى وهم بيتحسبوا، فالقايمة بتتظبط على طول */
      cashState.reviewIdx = -1;
    }

    /* v135 — بعد أي تغيير في المستثنى: إعادة بناء الشيت من نفس الملفات
       المقروءة، من غير قراءة فولدر ولا مطابقة من الأول */
    function cashExcludedRebuild() {
      cashState.reviewIdx = -1;
      cashState.presentIdx = null;
      if (cashState.report && (cashState.files || []).length) {
        cashApplyMatch().catch(function () { renderCashScreen(); });
        return;
      }
      renderCashScreen();
    }

    /* v131 — الخانة بتاخد أكواد بس: بنشيل أي كلام، وبنوري الأكواد اللي هتتحفظ */
    /* v135 — وبقت تقبل الكود بأي شكل: 72261234896 أو 72-26-12-34896 أو
       أرقام عربي. قبل كده الكود بالفواصل كان بيتشال من الخانة في سكوت،
       وأحمد يفتكر إنه استثناه وهو ماوصلش للقايمة أصلًا. */
    function cashExcludedCleanText(raw) {
      const out = [];
      const seen = {};
      let dropped = 0;
      String(raw == null ? "" : raw).split(/\r?\n/).forEach(function (line) {
        const text = String(line).replace(/\s+/g, " ").trim();
        if (!text) return;
        /* v139 — سطر أرقام بس: بنشيل الفواصل والأصفار زي الأول.
           سطر فيه حروف (اسم شركة) بيفضل زي ما هو. مفيش قاعدة طول. */
        const onlyDigits = !/[A-Za-z\u0600-\u06FF]/.test(text);
        const value = onlyDigits ? cashDigits(text).replace(/^0+/, "") : text;
        if (!value) { dropped += 1; return; }
        const key = onlyDigits ? ("d:" + value) : ("n:" + cashNormPayerName(value));
        if (seen[key]) return;
        seen[key] = true;
        out.push(value);
      });
      return { text: out.join("\n"), codes: out, dropped: dropped, rejected: [] };
    }

    function cashExcludedApplyClean(showNote) {
      const res = cashExcludedCleanText(cashState.excludedText);
      const box = document.getElementById("cashExcluded");
      const changed = res.text !== String(cashState.excludedText || "");
      if (changed) {
        if (box) box.value = res.text;
        cashState.excludedText = res.text;
        cashParseExcluded();
        cashState.reviewIdx = -1;
      }
      if (showNote) {
        cashExcludedState.lastIssue = res.dropped ? ("اتشال " + res.dropped + " سطر فاضي") : "";
        cashExcludedPaintCurrent();
      }
      return res;
    }

    /* v139 — شركات التقرير: كود الشركة (لو موجود في الصف) واسمها وعدد أكوادها */
    function cashReportPayers() {
      const r = cashState.report;
      const codes = (r && Array.isArray(r.codes)) ? r.codes : [];
      const list = [];
      const byKey = Object.create(null);
      let withId = 0;
      codes.forEach(function (c) {
        const p = cashPayerOf(c);
        if (p.id) withId += 1;
        const key = p.id ? ("id:" + p.id) : (p.name ? ("name:" + cashNormPayerName(p.name)) : "none");
        if (!byKey[key]) {
          byKey[key] = { id: p.id, name: p.name, count: 0 };
          list.push(byKey[key]);
        }
        byKey[key].count += 1;
      });
      list.sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        return String(a.name).localeCompare(String(b.name), "ar");
      });
      return { list: list, codesWithId: withId, total: codes.length };
    }

    function cashPayerLabel(p) {
      const name = p && p.name ? p.name : "بدون شركة";
      return p && p.id ? (p.id + " " + name) : name;
    }

    /* اللي اتكتب في الخانة: أنهي شركات في التقرير اتصابت، وأنهي لأ */
    function cashExcludedAnalysis() {
      const lines = cashExcludedLines();
      const payers = cashReportPayers();
      const matched = [];
      const unknown = [];
      lines.forEach(function (line) {
        /* v148 — نفس قاعدة الفلتر بالحرف: الأرقام كود بس لو في أول السطر،
           والمطابقة بالاسم كامل (مفيش مطابقة بالبادئة) عشان الملاحظة تقول
           اللي الفلتر عمله فعلًا. */
        const p = cashExcludedLineParts(line);
        const digits = p.digits;
        const nameKey = cashNormPayerName(p.rest);
        let hit = null;
        if (digits) {
          hit = payers.list.filter(function (x) { return x.id && x.id === digits; })[0] || null;
        }
        if (!hit && nameKey) {
          hit = payers.list.filter(function (x) { return cashNormPayerName(x.name) === nameKey; })[0] || null;
        }
        for (let pi = 0; pi < p.parts.length && !hit; pi++) {
          hit = payers.list.filter(function (x) { return cashNormPayerName(x.name) === p.parts[pi]; })[0] || null;
        }
        if (hit) {
          if (matched.indexOf(hit) === -1) matched.push(hit);
          return;
        }
        unknown.push({ line: line, digits: digits });
      });
      return { lines: lines, payers: payers, matched: matched, unknown: unknown };
    }

    /* النص اللي بيتكتب تحت الخانة: شركات التقرير بأكوادها، واللي المستثنى
       بيعمله، وأي سطر مش شركة في التقرير — بكلام صريح مش بسكوت. */
    function cashExcludedSummaryText() {
      const a = cashExcludedAnalysis();
      const lines = [];
      if (a.payers.list.length) {
        lines.push("الشركات في التقرير: " + a.payers.list.map(function (p) {
          return cashPayerLabel(p) + " (" + p.count + " كود)";
        }).join(" · "));
      }
      if (a.matched.length) {
        lines.push("مستثنى: " + a.matched.map(function (p) {
          return cashPayerLabel(p) + " (" + p.count + " كود)";
        }).join(" · "));
      }
      a.unknown.forEach(function (x) { lines.push(x.line + " مش شركة في التقرير"); });
      if (!a.payers.codesWithId && a.unknown.some(function (x) { return Boolean(x.digits); })) {
        lines.push("التقرير مفيهوش أكواد شركات — اكتب اسم الشركة زي ما هو في عمود «الشركة»");
      }
      if (!a.payers.total && a.lines.length) lines.push("ارفع التقرير عشان الاستثناء يتطبق");
      return lines.join("\n");
    }

    /* كل سطر في الملاحظة بيتجمع هنا: المحفوظ، اللي المستثنى بيعمله،
       أي سطر مش مقبول، وهل فيه تعديلات مش محفوظة */
    function cashExcludedNoteText() {
      /* v169 — بنقول بس لما يحصل حاجة: محفوظ، أو فيه تعديل مش محفوظ، أو مشكلة */
      const parts = [];
      const saved = String(cashExcludedState.savedInfo || "");
      if (saved && saved.indexOf("محفوظ لكل الفروع") !== -1) parts.push(saved);
      if (cashExcludedState.lastIssue) parts.push(cashExcludedState.lastIssue);
      if (cashExcludedState.dirty) parts.push("فيه تعديلات مش محفوظة — اضغط «حفظ المستثنى»");
      return parts.join("\n");
    }

    function cashExcludedPaintCurrent() {
      cashExcludedPaintNote(cashExcludedNoteText());
    }


    async function cashExcludedLoad(force) {
      const key = cashExcludedKey();
      if (!force && cashExcludedState.loaded) return;
      if (typeof sb === "undefined" || !sb) {
        await cashExcludedUseMirror("مفيش اتصال بقاعدة البيانات");
        return;
      }
      cashExcludedState.branch = key;
      cashExcludedState.loading = true;
      cashExcludedPaintNote("بقرأ المستثنى المحفوظ…");
      try {
        const res = await sb.from(CASH_EXCLUDED_TABLE)
          .select("scope,codes,updated_at")
          .eq("scope", key)
          .limit(1);
        if (res && res.error) throw res.error;
        const row = (res && res.data && res.data[0]) || null;
        const list = (row && Array.isArray(row.codes)) ? row.codes : [];
        /* v135 — لو أحمد بيكتب في الخانة، القراءة من الداتابيز ما تمسحش
           كلامه (ده كان بيضيّع الكود اللي هو لسه كاتبه) */
        if (!cashExcludedState.dirty) {
          cashExcludedSetText(list.join("\n"));
          cashExcludedState.dirty = false;
        }
        cashExcludedState.loaded = true;
        cashExcludedState.updatedAt = row ? String(row.updated_at || "") : "";
        cashExcludedState.savedInfo = list.length
          ? ("محفوظ لكل الفروع: " + list.length + " سطر" + (cashExcludedState.updatedAt ? " · آخر تحديث " + cashExcludedWhen(cashExcludedState.updatedAt) : ""))
          : "مفيش مستثنى محفوظ — اكتب كود الشركة واضغط «حفظ المستثنى»";
        /* v175 — نسخة على الجهاز مع كل قراءة ناجحة */
        await cashExcludedMirrorSave(list, cashExcludedState.updatedAt || nowIso());
        renderCashScreen();
      } catch (e) {
        cashExcludedState.loaded = false;
        const usedMirror = await cashExcludedUseMirror("مش قادر أقرا المستثنى من الداتابيز: " + pgErrorText(e));
        if (!usedMirror) {
          cashExcludedState.savedInfo = "مش قادر أقرا المستثنى من الداتابيز: " + pgErrorText(e) + " — ومفيش نسخة على الجهاز.";
          cashExcludedPaintCurrent();
        }
      } finally {
        cashExcludedState.loading = false;
      }
    }

    async function cashExcludedSave() {
      const key = cashExcludedKey();
      if (typeof sb === "undefined" || !sb) { showToast("مفيش اتصال بقاعدة البيانات"); return; }
      if (cashExcludedState.saving) return;
      const clean = cashExcludedApplyClean(false);
      const list = clean.codes;
      cashExcludedState.saving = true;
      cashExcludedPaintNote("بحفظ…");
      try {
        const me = getCurrentUser() || {};
        const stamp = nowIso();
        const res = await sb.from(CASH_EXCLUDED_TABLE).upsert({
          scope: key,
          codes: list,
          updated_by: me.id || null,
          updated_at: stamp
        }, { onConflict: "scope" });   /* v131 — المفتاح اسمه scope مش branch_code */
        if (res && res.error) throw res.error;
        cashExcludedState.branch = key;
        cashExcludedState.loaded = true;
        cashExcludedState.dirty = false;
        cashExcludedState.updatedAt = stamp;
        cashExcludedState.savedInfo = "اتحفظ لكل الفروع: " + list.length + " سطر · " + cashExcludedWhen(stamp);
        cashExcludedState.lastIssue = "";
        /* v175 — نسخة الجهاز بتتحدث مع الحفظ */
        await cashExcludedMirrorSave(list, stamp);
        showToast("اتحفظ المستثنى (" + list.length + " كود) — بيتطبق على كل الفروع");
        addAuditLog("الحصر النقدي", "حفظ قائمة المستثنى (" + list.length + " كود)", "-", key);
        /* v135 — بنعيد بناء الشيت على طول بالقايمة الجديدة، من غير قراءة
           فولدر تاني (ده كان بيأخر التحديث ولو الفولدر مقفول مايحصلش خالص) */
        cashExcludedRebuild();
      } catch (e) {
        const code = (e && e.code) ? (" [" + e.code + "]") : "";
        cashExcludedState.savedInfo = "مش اتحفظ: " + pgErrorText(e) + code + " — الجدول " + CASH_EXCLUDED_TABLE;
        cashExcludedPaintCurrent();
        showToast("المستثنى ما اتحفظش — شوف الرسالة تحت الخانة");
      } finally {
        cashExcludedState.saving = false;
      }
    }

    function bindCashExcluded() {
      const btn = document.getElementById("cashExcludedSave");
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", boundGuard(function () { cashExcludedSave(); }));
      }
      const box = document.getElementById("cashExcluded");
      if (box && !box.dataset.boundExcluded) {
        box.dataset.boundExcluded = "1";
        box.addEventListener("input", boundGuard(function () {
          cashExcludedState.dirty = true;
          cashExcludedState.lastIssue = "";
          cashExcludedPaintCurrent();
          /* v135 — الشيت بيتظبط على طول وانت بتكتب، مش بعد المطابقة */
          cashState.excludedText = box.value;
          cashParseExcluded();
          cashState.reviewIdx = -1;
          cashState.presentIdx = null;
          cashRenderResults();
          cashRenderPlan();
          /* v131 — بعد ما يبطّل كتابة، بنشيل الكلام ونسيب الأكواد بس */
          if (box.__cleanTimer) clearTimeout(box.__cleanTimer);
          box.__cleanTimer = setTimeout(function () { cashExcludedApplyClean(true); cashExcludedRebuild(); }, 400);
        }));
        box.addEventListener("blur", boundGuard(function () { cashExcludedApplyClean(true); cashExcludedRebuild(); }));
      }
      cashExcludedPaintNote(cashExcludedState.note || "");
      /* v130 — بنجيب القايمة المحفوظة مرة واحدة أول ما الشاشة تفتح */
      try { cashExcludedLoad(); } catch (e) { /* الشبكة ما تمنعش الشاشة */ }
    }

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
