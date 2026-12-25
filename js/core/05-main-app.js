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

    /* v216 — طبقة البيانات ونداءات قاعدة البيانات اتنقل لـ js/core/db-layer.js زي ما هو. */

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

    /* v216 — ترتيب القائمة الجانبية من الشاشة اتنقل لـ js/core/admin-panel.js زي ما هو. */

    /* v216 — مطابقة أنواع الأخطاء المكتوبة بالايد اتنقل لـ js/core/mistake-types.js زي ما هو. */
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
