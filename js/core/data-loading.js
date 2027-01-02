/* ===== v216 — تحميل البيانات على قد الشاشة وقراءة الجداول =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 999–1809 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('data-loading.js', 'receiving');

    /* ============================================================
       v202 — تحميل على قد الشاشة
       قبل كده كان البرنامج بيجيب كل جدول كامل في أول فتحة. عند 150 ألف
       تحويل في الشهر ده معناه مئات الصفحات ومئات الآلاف من الصفوف في
       الذاكرة، والتجربة أثبتت إن الصفحة بتموت قبل ما تفتح. دلوقتي كل شاشة
       بتجيب اللي هي محتاجاه بس، والصفحة بتتنقل بين الشاشات تجيب شريحة جديدة.
       ============================================================ */
    const SCREEN_PAGE = 500;
    const SCREEN_MAX_ROWS = 5000;   /* سقف شريحة الشاشة الواحدة، ومكتوب على الشاشة */

    /* نصيب اليوم بتوقيت القاهرة بالضبط، محسوب صح في الصيف والشتاء */
    function cairoMidnightIso(dateStr) {
      const p = String(dateStr || "").split("-").map(Number);
      if (p.length !== 3 || !p[0]) return new Date().toISOString();
      const y = p[0], mo = p[1], d = p[2];
      let t = Date.UTC(y, mo - 1, d, 0, 0, 0);
      const fmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo", hour12: false,
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
      });
      for (let i = 0; i < 3; i++) {
        const parts = fmt.format(new Date(t)).match(/(\d{4})-(\d{2})-(\d{2})[,\s]+(\d{2}):(\d{2})/);
        if (!parts) break;
        const dayDiff = (Date.UTC(+parts[1], +parts[2] - 1, +parts[3]) - Date.UTC(y, mo - 1, d)) / 86400000;
        const delta = (dayDiff * 1440 + (+parts[4]) * 60 + (+parts[5])) * 60000;
        t -= delta;
        if (Math.abs(delta) < 60000) break;
      }
      return new Date(t).toISOString();
    }
    function cairoDayEndIso(dateStr) {
      const next = new Date(cairoMidnightIso(dateStr));
      next.setUTCDate(next.getUTCDate() + 1);
      return new Date(next.getTime() - 1).toISOString();
    }
    function reportRangeValues() {
      return {
        from: String((document.getElementById("reportDateFrom") || {}).value || "").trim(),
        to: String((document.getElementById("reportDateTo") || {}).value || "").trim()
      };
    }

    /* الشريحة المطلوبة لكل شاشة */
    function screenTransferScope() {
      if (activeScreen === "reports") return "period";
      if (typeof operationalArchiveShown !== "undefined" && operationalArchiveShown.has("transfer")) return "archived";
      if (activeScreen === "admin" && /archive|أرشيف/i.test(String((document.querySelector(".admin-tab.active") || {}).textContent || ""))) return "archived";
      return "day";
    }

    let loadedTransferScope = "";
    let loadedTransferNote = "";
    function transferScopeNote() { return loadedTransferNote; }

    async function fetchTransfersFor(scope) {
      const rows = [];
      let total = null;
      const base = function () {
        let q = sb.from("transfers").select("*", { count: "exact" });
        if (scope === "day") {
          q = q.gte("received_at", cairoMidnightIso(todayCairoStr()));
        } else if (scope === "period") {
          const r = reportRangeValues();
          if (r.from) q = q.gte("received_at", cairoMidnightIso(r.from));
          if (r.to) q = q.lte("received_at", cairoDayEndIso(r.to));
        } else if (scope === "archived") {
          q = q.eq("is_archived", true);
        }
        return q.order("received_at", { ascending: false });
      };
      for (let from = 0; from < SCREEN_MAX_ROWS; from += SCREEN_PAGE) {
        const res = await base().range(from, from + SCREEN_PAGE - 1);
        if (res.error) throw res.error;
        const batch = res.data || [];
        if (typeof res.count === "number") total = res.count;
        for (let i = 0; i < batch.length; i++) rows.push(batch[i]);
        if (batch.length < SCREEN_PAGE) break;
      }
      return { rows: rows, total: total };
    }

    /* بيتنادى قبل رسم أي شاشة: بيجيب شريحة الشاشة لو الشريحة اتغيّرت */
    async function ensureScreenData(force) {
      const scope = screenTransferScope();
      const r = reportRangeValues();
      const key = scope === "period" ? "period:" + r.from + ":" + r.to : scope;
      if (!force && key === loadedTransferScope) return;
      loadedTransferScope = key;
      try {
        const res = await fetchTransfersFor(scope);
        state.transfers = res.rows.map(mapTransferRow);
        window.__v202Slice = { got: res.rows.length, total: res.total };
        loadedTransferNote = (res.total !== null && res.total > res.rows.length)
          ? ("بيتم عرض " + res.rows.length.toLocaleString("en-US") + " من " + res.total.toLocaleString("en-US") +
             " سجل. اختَر فترة أضيق أو استخدم التصدير لبقية السجلات.")
          : "";
      } catch (e) {
        loadedTransferNote = "تعذر تحميل سجلات الشاشة: " + pgErrorText(e);
      }
      /* v202 — الشاشات اللي فيها تبويب «محلول / تم الاستلام» بتجيب آخر ٢٠٠
         مغلق لما الشاشة تفتح، مرة واحدة، عشان التبويب يفضل شغال زي الأول. */
      try {
        if (activeScreen === "errors" && !closedTailLoaded.errors) {
          closedTailLoaded.errors = true;
          const res = await sb.from("transfer_errors").select("*")
            .eq("is_resolved", true).order("created_at", { ascending: false }).range(0, 199);
          if (!res.error && res.data) state.errors = state.errors.concat(res.data.map(mapErrorRow));
        }
        if (activeScreen === "relations" && !closedTailLoaded.relations) {
          closedTailLoaded.relations = true;
          const res = await sb.from("relations_cases").select("*")
            .neq("case_status", "pending").order("opened_at", { ascending: false }).range(0, 199);
          if (!res.error && res.data) state.relationsCases = state.relationsCases.concat(res.data.map(mapRelationRow));
        }
      } catch (e) { /* ما نمنعش الشاشة */ }
    }
    const closedTailLoaded = { errors: false, relations: false };

    /* v202 — نفس إضافة بيانات الأرشفة لأي سطر، بقت على مستوى الموديول عشان
       mapTransferRow يستخدمها في التحميل الأول وفي شرائح التقارير. */
    function withArchivedFields(obj, r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      obj.archiveReason = r.archive_reason || "";
      obj.archivedAt = r.archived_at || "";
      obj.archivedAtText = formatTimestamp(r.archived_at);
      obj.archivedByName = nameOf(r.archived_by);
      obj.unarchiveReason = r.unarchive_reason || "";
      obj.unarchivedAt = r.unarchived_at || "";
      obj.unarchivedByName = nameOf(r.unarchived_by);
      return obj;
    }

    function mapErrorRow(r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      return withArchivedFields({
          id: r.id,
          transferId: r.transfer_id || null,
          branchCode: r.branch_code,
          branch: r.branch || (r.branch_code == null ? "-" : String(r.branch_code)),
          accN: r.acc_n || "",
          codeYear: r.code_year,
          codeMonth: r.code_month,
          patientName: r.patient_name || "",
          contract: r.contract || "",
          mistake: r.mistake || "",
          notes: r.notes || "",
          workType: r.work_type || "",
          resolved: Boolean(r.is_resolved),
          resolvedAt: r.resolved_at || "",
          deliveredStatus: r.is_resolved ? "تم التسليم" : "معلق",
          createdBy: r.created_by || "",
          createdByName: nameOf(r.created_by) || "-",
          createdAt: r.created_at || "",
          createdAtText: formatTimestamp(r.created_at),
          archived: Boolean(r.is_archived),
          isManualEntry: r.is_manual_entry !== false
        }, r);
    }

    /* v237 — خريطة صف الاستثناء بقت دالة باسم عشان شاشة الاستثناءات
       تقدر تجيب شهر تاني عند الطلب بنفس الشكل */
    function mapExceptionRow(r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      return withArchivedFields({
        id: r.id,
        transferId: r.transfer_id || null,
        barcode: r.barcode_full || "",
        branchName: r.branch_name || "",
        grantedBy: r.granted_by_name || "",
        codeYear: r.code_year,
        codeMonth: r.code_month,
        internalResp: r.internal_responsible_name || "",
        notes: r.exception_notes || "",
        approvedBy: r.approved_by || "",
        approvedByName: nameOf(r.approved_by) || "-",
        createdAt: r.approved_at || "",
        approvedAtText: formatTimestamp(r.approved_at),
        archived: Boolean(r.is_archived)
      }, r);
    }

    /* v237 — مدى شهر كامل بتوقيت القاهرة: [بداية الشهر، بداية الشهر اللي بعده) */
    function cairoMonthRangeIso(ym) {
      const m = String(ym || "").slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(m)) return null;
      const y = Number(m.slice(0, 4)), mo = Number(m.slice(5, 7));
      const nextY = mo === 12 ? y + 1 : y, nextM = mo === 12 ? 1 : mo + 1;
      return {
        start: cairoMidnightIso(m + "-01"),
        end: cairoMidnightIso(nextY + "-" + String(nextM).padStart(2, "0") + "-01")
      };
    }

    function mapRelationRow(r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      return withArchivedFields({
          id: r.id,
          transferId: r.transfer_id || null,
          barcode: r.barcode_full || "",
          branchName: r.branch_name || "",
          repName: r.rep_name || "",
          codeYear: r.code_year,
          codeMonth: r.code_month,
          notes: r.follow_up_notes || "",
          status: r.case_status || "pending",
          openedBy: r.opened_by || "",
          openedByName: nameOf(r.opened_by) || "-",
          createdAt: r.opened_at || "",
          openedAtText: formatTimestamp(r.opened_at),
          receivedAtText: formatTimestamp(r.received_at),
          receivedBy: r.received_by || "",
          receivedByName: nameOf(r.received_by),
          resolutionNotes: r.resolution_notes || "",
          archived: Boolean(r.is_archived)
        }, r);
    }

    /* v202 — نفس تحويل صف قاعدة البيانات لسطر الشاشة، مستخدم في التحميل
       الأول وفي تحميل شرائح التقارير، عشان الشكل يفضل واحد. */
    function mapTransferRow(r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      return withArchivedFields({
          id: r.id,
          barcode: r.barcode_full || "",
          method: r.entry_method || "barcode",
          branchCode: r.branch_code,
          branchName: r.branch_name || "",
          year: r.code_year == null ? "--" : String(r.code_year),
          month: r.code_month == null ? "--" : String(r.code_month),
          seq: r.sequence_no == null ? "-" : String(r.sequence_no),
          status: r.status || "delivered_to_sorting",
          receivedBy: r.received_by || "",
          receivedByName: nameOf(r.received_by) || "-",
          createdAt: r.received_at || "",
          createdAtText: formatTimestamp(r.received_at),
          /* v230 — وقت آخر تحديث للصف في القاعدة. بيحكم على سطر الإنزال:
             لو التحويل اتحدّث بعد الإنزال، السطر مش شغل حالي. */
          updatedAt: r.updated_at || "",
          archived: Boolean(r.is_archived),
          cancelReason: r.cancel_reason || "",
          deliveredAtText: formatTimestamp(r.delivered_to_sorting_at),
          cancelledAtText: formatTimestamp(r.cancelled_at),
          cancelledByName: nameOf(r.cancelled_by),
          relationsRepName: r.relations_rep_name || "",
          relationsNotes: r.relations_notes || "",
          receiptNotes: r.receipt_notes || "",
          /* v110 — اسم المريض والشركة من صف التحويل (لو العمودين موجودين) */
          patientName: r.patient_name || "",
          contract: r.contract || "",
          exceptionGrantedBy: r.exception_granted_by || "",
          exceptionNotes: r.exception_notes || ""
        }, r);
    }

    /* ---------------- تحميل كل البيانات من Supabase ---------------- */

    async function loadEverything() {
      loadErrors = [];
      /* v201 — التحميل بقى بصفحات لحد آخر صف.
         قبل كده كان select("*") من غير paging، وPostgREST بيرجّع أول صفحة بس
         (1000 صف افتراضيًا) من غير أي خطأ، فالصفوف الأقدم كانت بتختفي من السجل
         والتقارير من غير ما حد يعرف. دلوقتي: صفحة ورا صفحة بترتيب ثابت (العمود
         اللي الشاشة بتترتب بيه + id ككسر تعادل)، وبنقارن اللي وصل بالعدد الحقيقي
         اللي القاعدة بترجعه؛ أي فرق بيظهر في شريط تحذير — مفيش قص صامت. */
      const PAGE_SIZE = 1000;
      const grab = async function (table, configure, opts) {
        opts = opts || {};
        const capped = {};
        const rows = [];
        let from = 0;
        let total = null;
        /* v214 — جداول مفتاحها الأساسي مركّب ومفيهاش عمود id:
           role_permissions (role_id, permission_id) و
           user_permission_overrides (user_id, permission_id).
           أي order=id عليهم بيرجع 400 من PostgREST، فمابنبعتهوش خالص. */
        const NO_ID_TABLES = { role_permissions: true, user_permission_overrides: true };
        let useTiebreak = opts.tiebreak !== false && !NO_ID_TABLES[table];
        const page = async function (start) {
          // Wildcard expands only to columns actually installed on this project.
          let q = sb.from(table).select("*", { count: "exact" });
          if (configure) q = configure(q) || q;
          if (useTiebreak) q = q.order("id", { ascending: true });
          return await q.range(start, start + PAGE_SIZE - 1);
        };
        try {
          for (let guard = 0; guard < 20000; guard++) {
            let res = await page(from);
            if (res.error && useTiebreak && from === 0) {
              /* مفيش عمود id في الجدول ده — نكمل من غير كسر التعادل */
              useTiebreak = false;
              res = await page(0);
            }
            if (res.error) throw res.error;
            const batch = res.data || [];
            if (typeof res.count === "number") total = res.count;
            for (let k = 0; k < batch.length; k++) rows.push(batch[k]);
            loadProgress(table, rows.length);
            if (batch.length < PAGE_SIZE) break;
            if (opts.max && rows.length >= opts.max) { capped.table = table; capped.total = total; break; }
            from += PAGE_SIZE;
          }
          if (!opts.limited && !opts.max && total !== null && rows.length < total) {
            loadErrors.push({
              table: table,
              message: "اتقرأ " + rows.length + " صف من " + total + " — الصفحات مش مكتملة",
              raw: null
            });
          }
          return rows;
        } catch (e) {
          loadErrors.push({ table: table, message: pgErrorText(e), raw: e });
          return null;
        }
      };

      /* v239 (تكملة ٦) — سطر التحميل بقى جملة حالة من غير أي رقم أو عدّاد:
         كان بيقول «تم تحميل X من Y جدول — N صف»، والعدّاد ده هو اللي اتشال. */
      const LOAD_NOTES = {
        transfers: "بنجيب التحويلات…",
        transfer_errors: "بنراجع أخطاء الفروع…",
        relations_cases: "بنظّبط ملفات العلاقات…",
        transfer_exceptions: "بنقرا سجل الاستثناءات…",
        branch_dispatches: "بنتابع إنزال التحويلات…",
        transfer_lifecycle_events: "بنجمع تاريخ الأكواد…",
        branches: "بنحدّث الفروع…",
        contracts: "بنحدّث العقود…",
        error_catalog: "بنحدّث أنواع الأخطاء…",
        relations_reps: "بنحدّث مسؤولي العلاقات…",
        exception_authorities: "بنحدّث جهات الاستثناء…",
        permissions: "بنشوف صلاحياتك…",
        roles: "بنشوف صلاحياتك…",
        role_permissions: "بنشوف صلاحياتك…",
        profiles: "بنقرا ملفك…",
        ui_settings: "بنظّبط الواجهة…",
        ui_navigation_items: "بنظّبط الواجهة…",
        ui_lookup_lists: "بنحدّث القوايم…"
      };
      const loadProgress = function (table) {
        const el = document.getElementById("bootLoadNote");
        if (el) el.textContent = LOAD_NOTES[table] || "بنجهز بياناتك…";
      };
      loadProgress._last = Object.create(null);
      let LOAD_DEFS_COUNT = 0;

      /* v202 — الجداول الكبيرة بقيت بشرائح: اليوم للشغل اليومي، المفتوح
         للأخطاء والعلاقات، الشهر الحالي للاستثناءات والإنزال. الجداول
         المرجعية (فروع، عقود، صلاحيات...) تفضل كاملة لأنها صغيرة. */
      const todayStartIso = cairoMidnightIso(todayCairoStr());
      const monthStartIso = cairoMidnightIso(firstDayOfCairoMonthStr());
      /* v237 — بداية الشهر اللي فات: «آخر شهرين» لشاشة العلاقات */
      const twoMonthsStartIso = (function () {
        const base = String(firstDayOfCairoMonthStr() || "");
        if (!/^\d{4}-\d{2}/.test(base)) return monthStartIso;
        let y = Number(base.slice(0, 4)), m = Number(base.slice(5, 7)) - 1;
        if (m < 1) { m = 12; y -= 1; }
        return cairoMidnightIso(y + "-" + String(m).padStart(2, "0") + "-01");
      })();
      const defs = [
        ["profiles", function (q) { return q.order("created_at", { ascending: true }); }],
        ["roles", null],
        ["permissions", null],
        /* v214 — ترتيب صريح على أعمدة موجودة، وكسر التعادل بالـ id مقفول عليهم */
        ["role_permissions", function (q) { return q.order("role_id", { ascending: true }).order("permission_id", { ascending: true }); }, { tiebreak: false }],
        ["user_permission_overrides", function (q) { return q.order("user_id", { ascending: true }).order("permission_id", { ascending: true }); }, { tiebreak: false }],
        ["branches", function (q) { return q.order("branch_code", { ascending: true }); }],
        ["contracts", function (q) { return q.order("contract_name", { ascending: true }); }],
        ["exception_authorities", function (q) { return q.order("person_name", { ascending: true }); }],
        ["relations_reps", function (q) { return q.order("rep_name", { ascending: true }); }],
        ["error_catalog", function (q) { return q.order("mistake_title", { ascending: true }); }],
        ["ui_lookup_lists", function (q) { return q.order("sort_order", { ascending: true }); }],
        ["ui_settings", function (q) { return q.order("updated_at", { ascending: false }).limit(1); }, { limited: true, tiebreak: false }],
        ["ui_navigation_items", function (q) { return q.order("sort_order", { ascending: true }); }],
        /* الشريحة اليومية بتيجي من ensureScreenData، فمفيش تحميل كامل هنا */
        ["transfers", function (q) { return q.gte("received_at", todayStartIso).order("received_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["transfer_errors", function (q) { return q.eq("is_resolved", false).order("created_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        /* v237 — شاشة العلاقات بتحمّل آخر شهرين بس (المعلّق والمستلَم)،
           والأقدم مكانه التقارير */
        ["relations_cases", function (q) { return q.gte("opened_at", twoMonthsStartIso).order("opened_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["transfer_exceptions", function (q) { return q.gte("approved_at", monthStartIso).order("approved_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["branch_dispatches", function (q) { return q.gte("dispatched_at", monthStartIso).order("dispatched_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        /* تاريخ الكود بقى من الدالة المخصصة، فمش محتاجين الجدول كله في الذاكرة */
        ["transfer_lifecycle_events", function (q) { return q.order("occurred_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["audit_logs", function (q) { return q.order("created_at", { ascending: false }).limit(500); }, { limited: true }]
      ];
      LOAD_DEFS_COUNT = defs.length;

      /* v202 — الشاشات بتحمّل المفتوح بس؛ فلتر «تم الحل» / «تم الاستلام» محتاج
         آخر السطور المغلقة كمان، عشان الشاشة تفضل زي ما هي. شريحة صغيرة، ومرة واحدة. */
      const closedTail = async function (table, col, val, n) {
        try {
          const res = await sb.from(table).select("*", { count: "exact" })
            .eq(col, val).order("created_at", { ascending: false }).range(0, n - 1);
          if (res.error) throw res.error;
          return res.data || [];
        } catch (e) { return []; }
      };

      const loaded = await Promise.all(defs.map(function (d) {
        return grab(d[0], d[1], d[2]).then(function (r) { loadProgress(d[0], null); return r; });
      }));
      const T = {};
      defs.forEach(function (d, i) { T[d[0]] = loaded[i] || []; });

      /* آخر 200 خطأ تم حله، وآخر 200 ملف علاقات تم استلامه */
      T.transfer_errors = T.transfer_errors.concat(await closedTail("transfer_errors", "is_resolved", true, 200));
      /* v237 — المستلَم بقى داخل نطاق الشهرين، فمفيش قراءة زيادة لهنا */

      if (loaded[0] === null) {
        const err = loadErrors.find(function (e) { return e.table === "profiles"; });
        throw (err && err.raw) || new Error("تعذر قراءة جدول profiles");
      }

      /* ---------- أسماء المستخدمين ---------- */
      Object.keys(profileNames).forEach(function (k) { delete profileNames[k]; });
      T.profiles.forEach(function (p) { profileNames[p.id] = p.full_name || p.username || "مستخدم"; });
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };

      /* ---------- الأدوار والصلاحيات ---------- */
      permCatalog = T.permissions;
      refreshPermCatalog();
      roleCatalog = T.roles;
      rolePermLinks = T.role_permissions;
      const permById = {};
      permCatalog.forEach(function (p) { permById[p.id] = p; });
      const permsByRole = {};
      rolePermLinks.forEach(function (rp) { (permsByRole[rp.role_id] = permsByRole[rp.role_id] || []).push(rp.permission_id); });
      const overridesByUser = {};
      T.user_permission_overrides.forEach(function (o) { (overridesByUser[o.user_id] = overridesByUser[o.user_id] || []).push(o); });
      const permsTableEmpty = permCatalog.length === 0;

      function roleOfProfile(p) {
        return p.role_id
          ? roleCatalog.find(function (r) { return r.id === p.role_id; })
          : roleCatalog.find(function (r) { return r.role_key === p.role; });
      }
      function permsForProfile(p) {
        const role = roleOfProfile(p);
        const roleKey = (role && role.role_key) || p.role || "";
        if (roleKey === "admin") return ["*"];
        const keys = new Set();
        if (permsTableEmpty) {
          (DEFAULT_ROLE_PERMS[p.role] || DEFAULT_ROLE_PERMS.reviewer).forEach(function (k) { keys.add(k); });
        } else if (role) {
          (permsByRole[role.id] || []).forEach(function (pid) {
            const perm = permById[pid];
            if (perm && perm.perm_key) keys.add(perm.perm_key);
          });
        }
        (overridesByUser[p.id] || []).forEach(function (o) {
          const perm = permById[o.permission_id];
          if (!perm || !perm.perm_key) return;
          if (o.is_granted) keys.add(perm.perm_key);
          else keys.delete(perm.perm_key);
        });
        return Array.from(keys);
      }

      state.users = T.profiles.map(function (p) {
        const role = roleOfProfile(p);
        const roleKey = (role && role.role_key) || p.role || "reviewer";
        const profilePerms = permsForProfile(p);
        return {
          id: p.id,
          username: p.username || "",
          fullName: p.full_name || p.username || "مستخدم",
          role: roleKey,
          roleId: p.role_id || null,
          active: p.is_active !== false,
          dataScope: scopeFor(roleKey, profilePerms),
          permissions: profilePerms
        };
      });
      profileRow = T.profiles.find(function (p) { return p.id === currentProfileId; }) || null;
      state.currentUser = profileRow ? (state.users.find(function (u) { return u.id === profileRow.id; }) || null) : null;

      /* ---------- الفروع ---------- */
      branchesFallbackUsed = false;
      BRANCHES = T.branches
        .filter(function (b) { return b.is_active !== false; })
        .map(function (b) { return { code: b.branch_code, name: b.branch_name, id: b.id }; });
      if (!BRANCHES.length) {
        BRANCHES = DEFAULT_BRANCHES.map(function (b) { return { code: b.code, name: b.name }; });
        branchesFallbackUsed = true;
      }
      /* v155 — محرّك الأكواد يقرا أسماء الفروع من نفس القايمة اللي على الشاشة */
      syncParserBranches();
      state.branches = BRANCHES.map(function (b) { return { code: b.code, name: b.name }; });

      /* ---------- القوائم المرجعية ---------- */
      const listOf = function (type) {
        return T.ui_lookup_lists
          .filter(function (x) { return String(x.list_type || "").toLowerCase() === type && x.is_active !== false; })
          .map(function (x) { return x.item_value; });
      };
      lookupIds.mistakes = {};
      lookupIds.relationsReps = {};
      lookupIds.contracts = {};
      lookupIds.authorities = {};
      const catalogRows = T.error_catalog.filter(function (x) { return x.is_active !== false; });
      catalogRows.forEach(function (x) { if (x.mistake_title) lookupIds.mistakes[x.mistake_title] = x.id; });
      const repRows = T.relations_reps.filter(function (x) { return x.is_active !== false; });
      repRows.forEach(function (x) { if (x.rep_name) lookupIds.relationsReps[x.rep_name] = x.id; });
      const contractRows = T.contracts.filter(function (x) { return x.is_active !== false; });
      contractRows.forEach(function (x) { if (x.contract_name) lookupIds.contracts[x.contract_name] = x.id; });
      const authorityRows = T.exception_authorities.filter(function (x) { return x.is_active !== false; });
      authorityRows.forEach(function (x) { if (x.person_name) lookupIds.authorities[x.person_name] = x.id; });

      state.lookups = {
        mistakes: uniqueStrings(catalogRows.map(function (x) { return x.mistake_title; }).concat(listOf("mistake"))),
        relationsReps: uniqueStrings(repRows.map(function (x) { return x.rep_name; }).concat(listOf("relations_rep"))),
        contracts: uniqueStrings(contractRows.map(function (x) { return x.contract_name; }).concat(listOf("contract"))),
        authorities: uniqueStrings(authorityRows.map(function (x) { return x.person_name; }).concat(listOf("authority")))
      };
      lookupsFallbackUsed = [];
      Object.keys(DEFAULT_LOOKUPS).forEach(function (k) {
        if (!state.lookups[k].length) {
          state.lookups[k] = DEFAULT_LOOKUPS[k].slice();
          lookupsFallbackUsed.push(k);
        }
      });

      /* v153 — نسخة إدارية من كل القوائم المرجعية، بالمعطّل والمفعّل،
         عشان شاشة الإدارة تقدر تعطّل عنصر غلط وترجّعه. */
      state.lookupAdmin = {
        branch: T.branches.map(function (b) {
          return { id: b.id, value: b.branch_name, code: String(b.branch_code), active: b.is_active !== false };
        }),
        mistake: T.error_catalog.map(function (x) {
          return { id: x.id, value: x.mistake_title, code: "", active: x.is_active !== false };
        }),
        relations_rep: T.relations_reps.map(function (x) {
          return { id: x.id, value: x.rep_name, code: "", active: x.is_active !== false };
        }),
        contract: T.contracts.map(function (x) {
          return { id: x.id, value: x.contract_name, code: "", active: x.is_active !== false };
        }),
        authority: T.exception_authorities.map(function (x) {
          return { id: x.id, value: x.person_name, code: "", active: x.is_active !== false };
        })
      };

      /* ---------- إعدادات الواجهة والقائمة ---------- */
      uiSettingsRow = T.ui_settings.length ? T.ui_settings[0] : null;
      uiSettingsId = uiSettingsRow ? uiSettingsRow.id : null;
      const mergedNav = mergeNavigation(T.ui_navigation_items);
      navIgnoredKeys = mergedNav.ignored;
      const nav = mergedNav.nav;
      state.ui = {
        appTitle: (uiSettingsRow && uiSettingsRow.app_title) || "نظام استلام ومتابعة التحويلات",
        companyName: (uiSettingsRow && uiSettingsRow.company_name) || "إدارة المراجعة والفرز",
        primaryColor: (uiSettingsRow && uiSettingsRow.primary_color) || "#0f4c81",
        darkMode: String((uiSettingsRow && uiSettingsRow.theme_mode) || "light").toLowerCase() === "dark",
        bannerActive: Boolean(uiSettingsRow && uiSettingsRow.is_banner_active),
        bannerText: (uiSettingsRow && uiSettingsRow.announcement_banner) || "",
        nav: nav
      };

      /* ---------- السجلات ---------- */
      state.transfers = T.transfers.map(mapTransferRow);

      state.errors = T.transfer_errors.map(mapErrorRow);

      backfillTransferProfiles();

      state.relationsCases = T.relations_cases.map(mapRelationRow);

      state.exceptions = T.transfer_exceptions.map(mapExceptionRow);

      state.dispatches = T.branch_dispatches.map(function (r) {
        return withArchivedFields({
          id: r.id,
          transferId: r.transfer_id || null,
          barcode: r.barcode_full || "",
          patientName: "",
          contractName: "",
          originalBranchCode: r.original_branch_code,
          originalBranchName: r.original_branch_name || "",
          targetBranchCode: r.target_branch_code,
          targetBranchName: r.target_branch_name || "",
          notes: r.notes || "",
          dispatchedBy: r.dispatched_by || "",
          dispatchedByName: nameOf(r.dispatched_by) || "-",
          createdAt: r.dispatched_at || "",
          dispatchedAtText: formatTimestamp(r.dispatched_at),
          deliveredAt: r.delivered_at || "",
          deliveredAtText: formatTimestamp(r.delivered_at),
          deliveredBy: r.delivered_by || "",
          deliveredByName: nameOf(r.delivered_by) || "-",
          archived: Boolean(r.is_archived),
          hasRestoreMetadata: Object.prototype.hasOwnProperty.call(r,"unarchive_reason")
            && Object.prototype.hasOwnProperty.call(r,"unarchived_at")
            && Object.prototype.hasOwnProperty.call(r,"unarchived_by")
        }, r);
      });

      state.lifecycle = T.transfer_lifecycle_events.map(function (r) {
        return {
          id: r.id,
          barcode: r.barcode_full || "",
          transferId: r.transfer_id || null,
          type: r.event_type || "",
          title: r.event_title_ar || "",
          details: r.event_details || "",
          fromStatus: r.from_status || "",
          toStatus: r.to_status || "",
          branchName: r.branch_name || "",
          actorName: r.actor_name || "",
          actorId: r.actor_id || "",
          createdAt: r.occurred_at || "",
          at: formatTimestamp(r.occurred_at)
        };
      });

      state.auditLogs = T.audit_logs.map(function (r) {
        const d = r.new_data && typeof r.new_data === "object" ? r.new_data : {};
        return {
          id: r.id,
          at: d.at || formatTimestamp(r.created_at),
          actorId: r.actor_id || "",
          /* v243 — الاسم من القاعدة الأول. العمود actor_name بيتكتب
             بتريجر من profiles وقت الإدخال، فأي اسم في new_data جاي
             من المتصفح مش موثوق: المستخدم يقدر يكتب اسم زميله. */
          actorName: r.actor_name || nameOf(r.actor_id) || "غير معروف",
          actorRole: r.actor_role || d.actor_role || "",
          screen: d.screen || r.entity_type || "",
          actionTitle: r.action || "",
          barcode: d.barcode || r.entity_id || "-",
          branchName: d.branch_name || "-",
          createdAt: r.created_at || ""
        };
      });

      state.archivedItems = buildArchiveList();
      refreshStoredBranchNames();
    }

    /* v155 — الأسماء القديمة اللي اتخزنت وقت الاستلام (زي «فرع 081» أو فاضية)
       بتتعرض باسم الفرع الحقيقي من جدول الفروع. البيانات نفسها ما بتتغيّرش. */
    function refreshStoredBranchNames() {
      const placeholder = /^\s*فرع\s*0*\d+\s*$/;
      const nameOf = function (code) {
        const b = (BRANCHES || []).find(function (x) { return String(x.code) === String(code); });
        return b && String(b.name || '').trim() ? b.name : '';
      };
      const fix = function (row, codeField, nameField) {
        if (!row) return;
        const real = nameOf(row[codeField]);
        if (!real) return;
        row[nameField] = real;   /* v155 — الاسم المعروض دايمًا من جدول الفروع */
      };
      (state.transfers || []).forEach(function (t) { fix(t, 'branchCode', 'branchName'); });
      (state.errors || []).forEach(function (e) { fix(e, 'branchCode', 'branch'); });
      (state.relationsCases || []).forEach(function (r) { fix(r, 'branchCode', 'branchName'); });
      (state.dispatches || []).forEach(function (d) {
        const real = nameOf(d.targetBranchCode);
        if (real) d.targetBranchName = real;
      });
      (state.lifecycle || []).forEach(function (ev) {
        const real = nameOf(ev.branchCode);
        if (real) ev.branchName = real;
      });
    }

    /* v151 — الحركة اللي بتتكتب من المخزن (تريجر الاستلام/الأرشفة/حل الخطأ)
       بتوصل هنا فورًا، عشان سجل النشاط يعرضها من غير ما الصفحة تتحدّث. */
    window.addEventListener("alfa:audit-row", guard(function (ev) {
      const r = ev && ev.detail;
      if (!r || !Array.isArray(state.auditLogs)) return;
      const d = r.new_data && typeof r.new_data === "object" ? r.new_data : {};
      /* v243 — نفس القاعدة هنا: اسم الفاعل من العمود اللي التريجر كتبه،
         مش من الحقل اللي جاي من المتصفح. */
      const nameOfActor = function (id) { return id ? (root.profileNames || {})[id] || "" : ""; };
      const entry = {
        id: r.id, at: d.at || formatTimestamp(r.created_at), actorId: r.actor_id || "",
        actorName: r.actor_name || nameOfActor(r.actor_id) || "غير معروف",
        actorRole: r.actor_role || d.actor_role || "",
        screen: d.screen || r.entity_type || "", actionTitle: r.action || "",
        barcode: d.barcode || r.entity_id || "-", branchName: d.branch_name || "-",
        createdAt: r.created_at || ""
      };
      if (state.auditLogs.some(function (x) { return sameId(x.id, entry.id); })) return;
      state.auditLogs.unshift(entry);
      try { if (activeScreen === "admin") renderAdminPanels(); } catch (e) {}
    }));
    window.addEventListener("alfa:life-event", guard(function (ev) {
      const r = ev && ev.detail;
      if (!r || !Array.isArray(state.lifecycle)) return;
      if (state.lifecycle.some(function (x) { return sameId(x.id, r.id); })) return;
      state.lifecycle.push({
        id: r.id, barcode: r.barcode_full, transferId: r.transfer_id, type: r.event_type,
        title: r.event_title_ar || "", details: r.event_details || "",
        branchName: r.branch_name || "", actorName: r.actor_name || "", actorId: r.actor_id || "",
        createdAt: r.occurred_at || "", at: formatTimestamp(r.occurred_at)
      });
    }));

    function buildArchiveList() {
      const list = [];
      const archivedTransfers = scopeRows(state.transfers, "receivedBy").filter(function (t) { return t.archived; });
      archivedTransfers.forEach(function (t) {
        list.push({
          table: "transfers", kind: "كود", ref: t.barcode,
          statusLabel: (STATUS_LABELS[t.status] || {}).text || t.status,
          reason: t.archiveReason || "بدون سبب", by: t.archivedByName || "-",
          at: t.archivedAtText || "-", atIso: t.archivedAt || "", rawId: t.id,
          withRows: childrenSummary(codeChildren(t.barcode))
        });
      });
      /* سطور اتعملت أرشيف لوحدها قبل قاعدة «الكود كله»: بتتعرض عشان ما تختفيش.
         v233 — بتتعرض بكودها الحقيقي وبزرار حذف نهائي (بنفس نافذة التأكيد)،
         والإخراج من الأرشيف بيفضل مقفول عليها لأن مفيش تحويل مؤرشف ترجع له. */
      const orphanSpecs = [
        { table: "transfer_errors", kind: "خطأ", rows: scopeRows(state.errors || [], "createdBy"), ref: function (e) { return e.accN; } },
        { table: "relations_cases", kind: "ملف علاقات", rows: scopeRows(state.relationsCases || [], "openedBy"), ref: function (r) { return r.barcode; } },
        { table: "transfer_exceptions", kind: "استثناء", rows: scopeRows(state.exceptions || [], "approvedBy"), ref: function (x) { return x.barcode; } },
        { table: "branch_dispatches", kind: "إنزال", rows: scopeRows(state.dispatches || [], "dispatchedBy"), ref: function (d) { return d.barcode; } }
      ];
      orphanSpecs.forEach(function (spec) {
        spec.rows.filter(function (row) {
          return row.archived && !archivedTransfers.some(function (t) { return String(t.barcode) === String(spec.ref(row) || ""); });
        }).forEach(function (row) {
          const rowCode = String(spec.ref(row) || "").trim();
          list.push({
            table: spec.table, kind: spec.kind, ref: rowCode || "—",
            codeMissing: !rowCode,
            /* v233 — الكود هو اللي بيتعرض في عمود المرجع، والملاحظة تحتيه */
            note: rowCode ? "سطر مؤرشف لوحده — من غير كود مؤرشف" : "السطر ده مالوش كود مسجل في القاعدة",
            statusLabel: "", orphan: true,
            reason: row.archiveReason || "بدون سبب", by: row.archivedByName || "-",
            at: row.archivedAtText || "-", atIso: row.archivedAt || "", rawId: row.id
          });
        });
      });
      list.sort(function (a, b) { return String(b.atIso).localeCompare(String(a.atIso)); });
      return list;
    }

    function buildArchiveListRowLevelLegacy() {
      const list = [];
      scopeRows(state.transfers, "receivedBy").filter(function (t) { return t.archived; }).forEach(function (t) {
        list.push({
          table: "transfers", kind: "تحويل", ref: t.barcode,
          statusLabel: (STATUS_LABELS[t.status] || {}).text || t.status,
          reason: t.archiveReason || "بدون سبب", by: t.archivedByName || "-",
          at: t.archivedAtText || "-", atIso: t.archivedAt || "", rawId: t.id
        });
      });
      scopeRows(state.errors, "createdBy").filter(function (e) { return e.archived; }).forEach(function (e) {
        list.push({
          table: "transfer_errors", kind: "خطأ", ref: e.accN + " - " + e.branch,
          statusLabel: e.resolved ? "تم التسليم" : "معلق",
          reason: e.archiveReason || "بدون سبب", by: e.archivedByName || "-",
          at: e.archivedAtText || "-", atIso: e.archivedAt || "", rawId: e.id
        });
      });
      scopeRows(state.dispatches, "dispatchedBy").filter(function (d) { return d.archived; }).forEach(function (d) {
        list.push({
          table: "branch_dispatches", kind: "إنزال فرع", ref: d.barcode + " -> " + d.targetBranchName,
          statusLabel: "تم الإنزال",
          reason: d.archiveReason || "بدون سبب", by: d.archivedByName || "-",
          at: d.archivedAtText || "-", atIso: d.archivedAt || "", rawId: d.id
        });
      });
      scopeRows(state.exceptions || [], "approvedBy").filter(function (x) { return x.archived; }).forEach(function (x) {
        list.push({
          table: "transfer_exceptions", kind: "استثناء", ref: (x.barcode || "-") + " - " + (x.branchName || "-"),
          statusLabel: "التحويل مستلم",
          reason: x.archiveReason || "بدون سبب", by: x.archivedByName || "-",
          at: x.archivedAtText || "-", atIso: x.archivedAt || "", rawId: x.id
        });
      });
      list.sort(function (a, b) { return String(b.atIso).localeCompare(String(a.atIso)); });
      return list;
    }

    /* الحفظ يتم الآن لكل عملية على حدة داخل جداول Supabase، لذلك لم يعد هناك حفظ عام للحالة */
    /* الحفظ يتم الآن لكل عملية على حدة داخل جداول Supabase، لذلك لم يعد هناك حفظ عام للحالة */
    function saveState() {}

    function showToast(msg) {
      const el = document.getElementById("toast");
      if (!el) return;
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
    }

    function getCurrentUser() {
      if (state && state.currentUser) return state.currentUser;
      return { id: "", fullName: "-", role: "", active: false, permissions: [], dataScope: "own" };
    }

    function isActiveAdmin() {
      const user = getCurrentUser();
      return Boolean(user && user.active && user.role === "admin");
    }

    /* كل الفحوص في الواجهة تمر من هنا بمفتاح قاعدة البيانات.
       - المدير النشط يملك "*" فيرى ويعمل كل شيء كما كان.
       - إذا لم تصل أي صلاحية لهذا المستخدم (قائمة فارغة أو غير موجودة) نرجع
         إلى صلاحيات الدور المضمنة حتى تظل الشاشات تعمل.
       - الأسماء القديمة غير الموجودة في جدول permissions تُترجم إلى مفتاحها. */
    function hasPerm(perm) {
      const user = getCurrentUser();
      if (!user || !user.active) return false;
      const perms = Array.isArray(user.permissions) && user.permissions.length
        ? user.permissions
        : (DEFAULT_ROLE_PERMS[user.role] || DEFAULT_ROLE_PERMS.reviewer || []);
      if (perms.includes("*")) return true;
      const wanted = resolvePermKey(perm);
      if (!wanted) return false;
      if (perms.includes(wanted)) return true;
      const legacy = PERM_ALIAS_BACK[wanted] || [];
      for (let i = 0; i < legacy.length; i++) {
        if (perms.includes(legacy[i])) return true;
      }
      return false;
    }

    function requirePerm(perm, message) {
      if (hasPerm(perm)) return true;
      showToast(message || "ليس لديك صلاحية لهذا الإجراء");
      return false;
    }

    /* النطاق بقى بيحدده مفتاح الصلاحية data.read_all («يشوف كل السجلات»)،
       زي دالة can_read_all() في القاعدة بالظبط. اللي معاه المفتاح = كل
       البيانات، وغيره = بياناته هو بس. لو الصلاحيات لسه ما وصلتش من القاعدة
       بنرجع لسلوك الأدوار القديم (أدمن/مشرف) لحد ما توصل. */
    function hasReadAllIn(perms) {
      if (!Array.isArray(perms) || !perms.length) return null;
      if (perms.includes("*")) return true;
      return perms.includes("data.read_all");
    }

    function scopeFor(roleKey, perms) {
      const readAll = hasReadAllIn(perms);
      if (readAll === null) return roleKey === "admin" || roleKey === "supervisor" ? "all" : "own";
      return readAll ? "all" : "own";
    }

    function scopeOfUser(u) {
      if (!u || !u.active) return "own";
      return scopeFor(u.role, u.permissions);
    }

    function myDataScope() {
      return scopeOfUser(getCurrentUser());
    }

    /* هل الكود ده تابع لسجل يخص المستخدم الحالي؟ (للأدمن والمشرف: دايمًا آه) */
    function ownsRelationCase(r) {
      const uid = String(getCurrentUser().id || "");
      return Boolean(uid) && (String(r.openedBy || "") === uid || String(r.receivedBy || "") === uid);
    }

    function scopeRelations(list) {
      const arr = Array.isArray(list) ? list : [];
      return myDataScope() === "all" ? arr : arr.filter(ownsRelationCase);
    }

    function codeInMyScope(code) {
      if (myDataScope() === "all") return true;
      const c = String(code || "");
      if (!c) return false;
      const uid = String(getCurrentUser().id || "");
      if (!uid) return false;
      return state.transfers.some((t) => t.barcode === c && String(t.receivedBy || "") === uid) ||
        state.errors.some((e) => e.accN === c && String(e.createdBy || "") === uid) ||
        state.dispatches.some((d) => d.barcode === c && String(d.dispatchedBy || "") === uid) ||
        state.exceptions.some((x) => x.barcode === c && String(x.approvedBy || "") === uid) ||
        state.relationsCases.some((r) => r.barcode === c && ownsRelationCase(r));
    }

    function scopeRows(list, ownerField) {
      const arr = Array.isArray(list) ? list : [];
      if (myDataScope() === "all") return arr;
      const uid = String(getCurrentUser().id);
      return arr.filter((x) => String(x[ownerField] || "") === uid);
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.buildArchiveList = buildArchiveList;
  root.codeInMyScope = codeInMyScope;
  root.getCurrentUser = getCurrentUser;
  root.hasPerm = hasPerm;
  root.isActiveAdmin = isActiveAdmin;
  root.mapTransferRow = mapTransferRow;
  root.mapExceptionRow = mapExceptionRow;
  root.cairoMonthRangeIso = cairoMonthRangeIso;
  root.mapErrorRow = mapErrorRow;
  root.mapRelationRow = mapRelationRow;
  root.myDataScope = myDataScope;
  root.ownsRelationCase = ownsRelationCase;
  root.requirePerm = requirePerm;
  root.saveState = saveState;
  root.scopeOfUser = scopeOfUser;
  root.scopeRelations = scopeRelations;
  root.scopeRows = scopeRows;
  root.showToast = showToast;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.ensureScreenData = ensureScreenData;
  root.loadEverything = loadEverything;
})(window);
