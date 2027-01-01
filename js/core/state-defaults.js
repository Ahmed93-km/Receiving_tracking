/* ===== v216 — مفاتيح الصلاحيات والقائمة الافتراضية والحالة =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 69–537 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('state-defaults.js', 'receiving');

    /* ============================================================
       v26 — مفاتيح الصلاحيات الحقيقية كما هي في جدول public.permissions
       لا يوجد في هذه القائمة أي مفتاح مخترع من الواجهة: كل مفتاح موجود
       فعلًا في جدول permissions، وكل فحص في الواجهة يستخدم نفس المفتاح
       الذي تتحقق به سياسات RLS في قاعدة البيانات.
       ============================================================ */
    const DB_PERM_CATALOG = [
      { group: "نطاق البيانات", perms: [
        { key: "data.read_all", label: "يشوف كل السجلات" }
      ]},
      { group: "الشاشات", perms: [
        { key: "screen.receiving", label: "فتح شاشة الاستلام" },
        { key: "screen.cashreview", label: "فتح شاشة مراجعة النقدي" },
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
        { key: "branch_receipts.cancel", label: "إلغاء استلام فرع خلال 24 ساعة" },
        { key: "branch_receipts.dept_contact", label: "استلام فرع في قسم التواصل" },
        { key: "branch_receipts.dept_accounts", label: "استلام فرع في قسم الحسابات" }
      ]},
      { group: "الاستلام والتحويلات", perms: [
        { key: "transfer.receive", label: "تسجيل استلام تحويل جديد" },
        { key: "transfer.edit_same_day", label: "تعديل التحويل في نفس اليوم" },
        { key: "records.edit_anytime_override", label: "تعديل السجل بعد يومه" },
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
        { key: "report.exceptions", label: "سجل / تقرير الاستثناءات" },
        { key: "report.barcode_status", label: "تقرير حالة الكود" }
      ]},
      { group: "الأرشيف والسجلات", perms: [
        { key: "archive.add", label: "أرشفة سجل" },
        { key: "archive.restore", label: "استرداد سجل من الأرشيف" },
        { key: "archive.delete", label: "حذف نهائي من الأرشيف" },
        { key: "records.unarchive", label: "استرداد سجل من الأرشيف (مفتاح قديم — نفس archive.restore)" },
        { key: "records.archive", label: "أرشفة السجلات" },
        { key: "records.delete_hard", label: "حذف نهائي لسجل" }
      ]},
      { group: "الإنزال", perms: [
        { key: "dispatch.create", label: "إنزال تحويل للفرع" },
        { key: "dispatch.change_branch", label: "تغيير الفرع المستهدف" },
        { key: "dispatch.deliver", label: "تسليم التحويلات للفرع وطباعة الكشف" }
      ]},
      { group: "الإدارة", perms: [
        { key: "users.view", label: "عرض قائمة المستخدمين" },
        { key: "admin.users", label: "إدارة المستخدمين" },
        { key: "admin.manage_roles", label: "إدارة الأدوار والصلاحيات" },
        { key: "admin.manage_ui", label: "إعدادات الواجهة والقوائم" },
        { key: "lookups.manage", label: "تعديل قوائم الفروع والشركات والمندوبين وجهات الاستثناء" },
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
      "report.branch_errors": "screen.reports",
      "report.relations": "screen.reports",
      "records.unarchive": "archive.restore",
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
        "screen.receiving", "screen.cashreview", "screen.reviewers",
        "screen.errors", "screen.relations", "report.exceptions", "screen.dispatch", "screen.reports",
        "transfer.receive", "transfer.edit_same_day", "transfer.cancel", "transfer.resolve_pending",
        "records.edit_anytime_override",
        "errors.add", "errors.edit", "errors.copy", "errors.export_sheet", "errors.export_branch",
        "errors.manage_types",
        "relations.receive_to_sorting",
        "dispatch.create", "dispatch.change_branch", "screen.dispatch_delivery", "dispatch.deliver",
        "reports.export", "report.barcode_status",
        "records.archive", "archive.restore", "archive.add", "admin.audit"
      ],
      reviewer: [
        "screen.receiving", "screen.cashreview",
        "screen.errors", "screen.relations", "report.exceptions", "screen.dispatch", "screen.reports",
        "transfer.receive", "transfer.edit_same_day", "transfer.resolve_pending",
        "errors.add", "errors.edit", "errors.export_sheet", "errors.export_branch", "errors.copy",
        "errors.manage_types",
        "relations.receive_to_sorting",
        "dispatch.create", "dispatch.change_branch",
        "reports.export", "report.barcode_status",
        "records.archive"
      ],
      relations: [
        "screen.relations", "report.exceptions", "screen.reports",
        "relations.receive_to_sorting",
        "reports.export"
      ],
      /* v263 — دور «مستلم الفروع»: استلام الفروع وبس */
      branch_receiver: [
        "screen.branch_receipts", "branch_receipts.add", "branch_receipts.cancel",
        "branch_receipts.dept_contact", "branch_receipts.dept_accounts"
      ]
    };

    const ROLE_LABELS = {
      admin: "مدير النظام (Admin)",
      supervisor: "مشرف مراجعة",
      reviewer: "مراجع استقبال",
      relations: "مسؤول علاقات عامة",
      branch_receiver: "مستلم الفروع"
    };

    const STATUS_LABELS = {
      delivered_to_sorting: { text: "مستلم صحيح", cls: "b-green" },
      pending_error: { text: "معلق خطأ", cls: "b-red" },
      pending_relations: { text: "معلق علاقات", cls: "b-amber" },
      accepted_exception: { text: "مقبول كاستثناء", cls: "b-blue" },
      dispatched_to_branch: { text: "تم الإنزال للفرع", cls: "b-purple" },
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
    const SCREEN_KEYS = ["receiving", "branchreceipt", "cashreview", "reviewers", "errors", "errorlog", "relations", "exceptions", "dispatch", "reports", "volume", "admin"];

    function defaultNavItems() {
      return [
        { key: "receiving", label: "استلام التحويلات", perm: "screen.receiving", visible: true },
        /* v197 — شاشة استلام الفروع بقت جوه البرنامج بدل الإكستنشن المنفصلة */
        { key: "branchreceipt", label: "استلام الفروع", perm: "screen.branch_receipts", visible: true },
        { key: "cashreview", label: "مراجعة النقدي (Work amount)", perm: "screen.cashreview", visible: true },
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
        /* v234 — شاشة تغيّر حجم العمل: كل فرع مقارنة بمتوسطه. نفس صلاحية التقارير،
           والبيانات نفسها محجوبة في القاعدة على المدير والمشرف زي تبويب حجم العمل. */
        { key: "volume", label: "تغيّر حجم العمل", perm: "screen.reports", visible: true },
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
      /* v234 — الشاشة الجديدة بتتقري جنب التقارير لحد ما يبقى لها صف مخزّن */
      const unstoredVolumeIdx = merged.findIndex(function (x) { return x.key === "volume" && !x.id; });
      if (unstoredVolumeIdx !== -1) {
        const movedVolume = merged.splice(unstoredVolumeIdx, 1)[0];
        const reportsAnchor = merged.findIndex(function (x) { return x.key === "reports"; });
        merged.splice(reportsAnchor === -1 ? merged.length : reportsAnchor + 1, 0, movedVolume);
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

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.ALL_PERMS = ALL_PERMS;
  root.DEFAULT_LOOKUPS = DEFAULT_LOOKUPS;
  root.DEFAULT_ROLE_PERMS = DEFAULT_ROLE_PERMS;
  root.LEGACY_PERM_ALIASES = LEGACY_PERM_ALIASES;
  root.PERM_ALIAS_BACK = PERM_ALIAS_BACK;
  root.PERM_GROUPS = PERM_GROUPS;
  root.REVIEWERS_SCREEN_PERM = REVIEWERS_SCREEN_PERM;
  root.ROLE_LABELS = ROLE_LABELS;
  root.STATUS_LABELS = STATUS_LABELS;
  root.activeReportTab = activeReportTab;
  root.activeScreen = activeScreen;
  root.defaultState = defaultState;
  root.editingTransferId = editingTransferId;
  root.ensureExceptionsNav = ensureExceptionsNav;
  root.escapeHtml = escapeHtml;
  root.eventsBound = eventsBound;
  root.formatBranch3 = formatBranch3;
  root.fullRenderRevision = fullRenderRevision;
  root.mergeNavigation = mergeNavigation;
  root.navLabelFor = navLabelFor;
  root.refreshPermCatalog = refreshPermCatalog;
  root.resolvePermKey = resolvePermKey;
  root.state = state;
  root.stateStore = stateStore;

  /* v216 — PERM_GROUPS وALL_PERMS بيتغيروا وقت التشغيل (تحديث كتالوج الصلاحيات)،
     فبنتصدّرهم كـ getter/setter عشان اللي بره الملف يشوف القيمة الحالية
     مش نسخة قديمة وقت التحميل. */
  Object.defineProperty(root, 'PERM_GROUPS', {
    configurable: true,
    get: function () { return PERM_GROUPS; },
    set: function (v) { PERM_GROUPS = v; }
  });
  Object.defineProperty(root, 'ALL_PERMS', {
    configurable: true,
    get: function () { return ALL_PERMS; },
    set: function (v) { ALL_PERMS = v; }
  });
  Object.defineProperty(root, 'DB_PERM_KEYS', {
    configurable: true,
    get: function () { return DB_PERM_KEYS; }
  });
})(window);
