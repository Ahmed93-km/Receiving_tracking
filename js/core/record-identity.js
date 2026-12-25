/* ===== v216 — الهوية الحقيقية للسجلات ونداءات الكتابة =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 73–246 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('record-identity.js', 'receiving');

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

    window.__bootSignOut = guard(function () { doSignOut(); });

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

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.hideBoot = hideBoot;
  root.isPositiveDbInteger = isPositiveDbInteger;
  root.realIdOf = realIdOf;
  root.rememberRealId = rememberRealId;
  root.setLoginError = setLoginError;
  root.showBootPanel = showBootPanel;
  root.showLoadErrors = showLoadErrors;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.realIdOf = realIdOf;
  root.isPositiveDbInteger = isPositiveDbInteger;
  root.rememberRealId = rememberRealId;
  root.dbInsert = dbInsert;
  root.dbInsertMany = dbInsertMany;
  root.dbUpdate = dbUpdate;
  root.dbUpdateWhere = dbUpdateWhere;
  root.dbDeleteIds = dbDeleteIds;
  root.dbDeleteWhere = dbDeleteWhere;
  root.doSignOut = doSignOut;
  root.showBootPanel = showBootPanel;
  root.hideBoot = hideBoot;
  root.setLoginError = setLoginError;
  root.showLoadErrors = showLoadErrors;
})(window);
