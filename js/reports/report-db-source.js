/* ===== v218 — التقارير بتقرا من قاعدة البيانات =====
   قبل كده الأربع تقارير كانت بتتحسب من الشرائح المحمّلة (500 مفتوح + 200 محلول،
   والاستثناءات والإنزال من الشهر الحالي بس)، فشهر قديم كان بيطلع أرقام أقل من
   الحقيقة أو صفر، وسطر «مطابق X من X» كان بيوحي إن القايمة كاملة وهي مش كاملة.

   دلوقتي: كل تقرير بيسأل القاعدة بالفلتر اللي على الشاشة، والإجمالي بييجي من
   count على نفس الاستعلام، والصفوف اللي بتتعرض هي صفحة واحدة (PAGE_LIMIT).
   لو الاستعلام فشل بنقول على الشاشة بالعربي بدل ما نعرض أصفار. */
(function (root) {
  'use strict';

  const PAGE_LIMIT = 300;           /* السقف القديم — بقى مرجع للتصدير بس */
  /* v238 — الصفحة الافتراضية ٢٠ صف، والمستخدم بيختار ٢٠/٥٠/١٠٠.
     الهدف تقليل اللي بيتحمّل من القاعدة في المرة الواحدة. */
  const PAGE_SIZES = [20, 50, 100];
  let pageSize = 20;
  function currentPageSize() { return pageSize; }
  function setPageSize(n) {
    const v = Number(n);
    if (PAGE_SIZES.indexOf(v) === -1) return pageSize;
    if (v === pageSize) return pageSize;
    pageSize = v;
    /* أي تغيير في الحجم بيرجّع لأول صفحة وبيلغي الكاش */
    Object.keys(cache).forEach(function (k) {
      if (cache[k]) { cache[k].page = 0; cache[k].sig = ""; }
    });
    return pageSize;
  }

  const SOURCES = {
    r_barcode: { table: "transfers", dateCol: "received_at", ownerCol: "received_by", order: "received_at",
      search: ["barcode_full", "patient_name", "branch_name", "contract"] },
    r_errors: { table: "transfer_errors", dateCol: "created_at", ownerCol: "created_by", order: "created_at",
      search: ["acc_n", "patient_name", "branch", "mistake", "contract"] },
    r_relations: { table: "relations_cases", dateCol: "opened_at", ownerCol: "opened_by", order: "opened_at",
      search: ["barcode_full", "rep_name", "follow_up_notes", "branch_name"] },
    r_exceptions: { table: "transfer_exceptions", dateCol: "approved_at", ownerCol: "approved_by", order: "approved_at",
      search: ["barcode_full", "granted_by_name", "internal_responsible_name", "exception_notes", "branch_name"] }
  };

  const cache = Object.create(null);   /* key -> { sig, rows, total, error, at } */
  const inflight = Object.create(null);

  function el(id) { return document.getElementById(id); }

  function cairoOffsetMinutes(day) {
    try {
      const probe = new Date(day + "T12:00:00Z");
      const shown = new Date(probe.toLocaleString("en-US", { timeZone: "Africa/Cairo", hour12: false }).replace(",", ""));
      return Math.round((shown.getTime() - probe.getTime()) / 60000);
    } catch (e) { return 120; }
  }

  function cairoStartIso(day) {
    return new Date(Date.parse(day + "T00:00:00Z") - cairoOffsetMinutes(day) * 60000).toISOString();
  }
  function cairoEndIso(day) {
    return new Date(Date.parse(day + "T00:00:00Z") - cairoOffsetMinutes(day) * 60000 + 86399999).toISOString();
  }

  function filtersFor(key) {
    const fromEl = el("reportDateFrom"), toEl = el("reportDateTo");
    const from = (fromEl && fromEl.value || "").trim();
    const to = (toEl && toEl.value || "").trim();
    const statusEl = el("reportStatusFilter");
    const status = statusEl ? String(statusEl.value || "") : "";
    const searchEl = el("reportSearchInput");
    const search = String(searchEl && searchEl.value || "").trim();
    const archEl = el("reportShowArchived");
    const showArchived = Boolean(archEl && archEl.checked);
    const ownOnly = typeof root.myDataScope === "function" ? root.myDataScope() !== "all" : false;
    /* v221 — فلتر الفرع لتقرير الأخطاء بس؛ باقي التقارير بتتجاهله */
    const branch = (key === "r_errors" && typeof root.reportBranchValue === "function") ? String(root.reportBranchValue() || "") : "";
    const me = (typeof root.getCurrentUser === "function" ? root.getCurrentUser() : null) || {};
    return { from, to, status, search, showArchived, ownOnly, userId: me.id || "", branch: branch };
  }

  function signatureOf(key, f) {
    return JSON.stringify([key, f.from, f.to, f.status, f.search, f.showArchived, f.ownOnly, f.userId, f.branch]);
  }

  function buildQuery(key, f, page) {
    const from = Math.max(0, Number(page) || 0) * pageSize;
    const src = SOURCES[key];
    let q = root.sb.from(src.table).select("*", { count: "exact" });
    if (f.from) q = q.gte(src.dateCol, cairoStartIso(f.from));
    if (f.to) q = q.lte(src.dateCol, cairoEndIso(f.to));
    if (!f.showArchived) q = q.eq("is_archived", false);
    if (f.ownOnly && f.userId) q = q.eq(src.ownerCol, f.userId);
    if (key === "r_barcode" && f.status) q = q.eq("status", f.status);
    if (key === "r_errors" && f.status) q = q.eq("is_resolved", f.status === "resolved");
    /* v221 — نفس مطابقة الدالة: كود الفرع الرقمي أو اسم الفرع */
    if (key === "r_errors" && f.branch) {
      const code = String(f.branch).replace(/[^0-9]/g, "");
      const picked = (typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES))
        ? BRANCHES.find(function (b) { return String(b.code) === String(f.branch); }) : null;
      const name = picked ? String(picked.name || "").replace(/["%,()]/g, " ").trim() : "";
      const parts = [];
      if (code) parts.push("branch_code.eq." + Number(code));
      if (name) parts.push('branch.eq."' + name + '"');
      if (parts.length) q = q.or(parts.join(","));
    }
    if (key === "r_relations" && f.status) q = q.eq("case_status", f.status === "received" ? "received_for_sorting" : "pending");
    if (f.search) {
      const like = "%" + f.search.replace(/[%,()]/g, " ").trim() + "%";
      q = q.or(src.search.map(function (c) { return c + ".ilike." + like; }).join(","));
    }
    return q.order(src.order, { ascending: false }).range(from, from + pageSize - 1);
  }

  function mapperFor(key) {
    if (key === "r_barcode") return root.mapTransferRow;
    if (key === "r_errors") return root.mapErrorRow;
    if (key === "r_relations") return root.mapRelationRow;
    return function (r) {
      const nameOf = function (id) { return id ? (root.profileNames || {})[id] || "" : ""; };
      return {
        id: r.id,
        barcode: r.barcode_full || "",
        branchName: r.branch_name || "",
        grantedBy: r.granted_by_name || "",
        internalResp: r.internal_responsible_name || "",
        notes: r.exception_notes || "",
        approvedBy: r.approved_by || "",
        approvedByName: nameOf(r.approved_by) || "-",
        createdAt: r.approved_at || "",
        approvedAtText: typeof root.formatTimestamp === "function" ? root.formatTimestamp(r.approved_at) : "",
        archived: Boolean(r.is_archived)
      };
    };
  }


  /* v220 — نفس فلاتر الشاشة بالظبط، بنفس ترتيب بارامترات الدالة:
     p_from, p_to, p_branch, p_search, p_status, p_own, p_archived */
  async function loadBranchSummary(f) {
    try {
      const res = await root.sb.rpc("alfa_error_branch_summary", {
        p_from: f.from ? cairoStartIso(f.from) : null,
        p_to: f.to ? cairoEndIso(f.to) : null,
        p_branch: f.branch || null,
        p_search: f.search || null,
        p_status: f.status || null,
        p_own: Boolean(f.ownOnly),
        p_archived: Boolean(f.showArchived)
      });
      if (res && res.error) {
        const missing = String(res.error.code || "") === "PGRST202" || /could not find the function|schema cache/i.test(String(res.error.message || ""));
        return { rows: [], error: missing ? "دالة ملخص الفروع (08) مش متعملة في القاعدة — شغّل 08_alfa_error_branch_summary.sql." : (root.pgErrorText ? root.pgErrorText(res.error) : String(res.error.message || res.error)) };
      }
      return { rows: Array.isArray(res.data) ? res.data : [], error: "" };
    } catch (error) {
      return { rows: [], error: (root.pgErrorText ? root.pgErrorText(error) : String(error && error.message || error)) };
    }
  }

  /* v239 — نسبة الأخطاء من حجم العمل لكل فرع (سكربت 20)، نفس فلاتر الشاشة */
  async function loadErrorRates(f) {
    try {
      const res = await root.sb.rpc("alfa_error_rate_by_branch", {
        p_from: f.from ? cairoStartIso(f.from) : null,
        p_to: f.to ? cairoEndIso(f.to) : null,
        p_branch: f.branch || null,
        p_search: f.search || null,
        p_status: f.status || null,
        p_own: Boolean(f.ownOnly),
        p_archived: Boolean(f.showArchived)
      });
      if (res && res.error) {
        const missing = String(res.error.code || "") === "PGRST202"
          || /could not find the function|schema cache/i.test(String(res.error.message || ""));
        return { rows: [], error: missing ? "دالة النسب (20) مش متعملة في القاعدة — شغّل 20_alfa_error_work_type.sql." : (root.pgErrorText ? root.pgErrorText(res.error) : String(res.error.message || res.error)) };
      }
      return { rows: Array.isArray(res.data) ? res.data : [], error: "" };
    } catch (error) {
      return { rows: [], error: (root.pgErrorText ? root.pgErrorText(error) : String(error && error.message || error)) };
    }
  }

  function metaFor(key) { return cache[key] || null; }
  function rowsFor(key) { const c = cache[key]; return c && c.rows ? c.rows : []; }

  async function load(key) {
    const src = SOURCES[key];
    if (!src || key === "r_workvolume") return null;
    const f = filtersFor(key);
    const sig = signatureOf(key, f);
    const page = cache[key] ? (cache[key].page || 0) : 0;
    const cur = cache[key];
    if (cur && cur.sig === sig && !cur.error && cur.page === page && !cur.loading) return cur;
    if (inflight[key] === sig + "|" + page) return null;
    inflight[key] = sig + "|" + page;
    cache[key] = { sig: sig, page: page, rows: [], total: null, error: "", loading: true };
    try {
      const res = await buildQuery(key, f, page);
      if (res && res.error) throw res.error;
      /* v220 — ملخص الفروع بيتحسب في القاعدة بـ group by (سكربت 08)، مش من الصفحة */
      let summary = null;
      let rates = null;
      if (key === "r_errors") {
        summary = await loadBranchSummary(f);
        /* النسب اختيارية: لو السكربت 20 لسه ما اتشغّلش، التقرير بيكمل من غيرها */
        rates = await loadErrorRates(f);
      }
      const map = mapperFor(key);
      const rows = (res.data || []).map(function (r) { try { return map(r); } catch (e) { return null; } }).filter(Boolean);
      cache[key] = { sig: sig, page: page, rows: rows, total: typeof res.count === "number" ? res.count : rows.length, error: "", loading: false, summary: summary, rates: rates };
    } catch (error) {
      cache[key] = { sig: sig, page: page, rows: [], total: null, error: (typeof root.pgErrorText === "function" ? root.pgErrorText(error) : String(error && error.message || error)), loading: false };
    } finally {
      if (inflight[key] === sig + "|" + page) delete inflight[key];
    }
    if (typeof root.renderReports === "function") { try { root.renderReports(); } catch (e) { /* الرسم نفسه بيتحمّل */ } }
    return cache[key];
  }

  function ensure(key) {
    if (!SOURCES[key]) return;
    const f = filtersFor(key);
    const sig = signatureOf(key, f);
    const cur = cache[key];
    if (cur && cur.sig === sig && !cur.loading) return;
    load(key);
  }

  function noteText(key) {
    const m = cache[key];
    if (!m) return "";
    if (m.error) return "تعذر قراءة التقرير من قاعدة البيانات: " + m.error + " — الأرقام مش معروضة لحد ما الاتصال يرجع.";
    if (m.summary && m.summary.error) return "ملخص الفروع مش متاح دلوقتي: " + m.summary.error;
    if (m.total !== null && m.total > m.rows.length) {
      const first = (m.page || 0) * pageSize + 1;
      const last = (m.page || 0) * pageSize + m.rows.length;
      return "بيظهر " + first.toLocaleString("en-US") + "–" + last.toLocaleString("en-US") + " من " + m.total.toLocaleString("en-US") + " سجل مطابق. استخدم «الصفحة اللي بعدها» أو ضيّق الفترة.";
    }
    return "";
  }


  /* v218.1 — التصدير بياخد كل الصفوف المطابقة، بصفحات 1000، وبسقف 20000.
     السقف اتزود من 5000 لـ 20000 في 1 يناير 2027.
     لو العدّاد أكبر من السقف بنقول ونمتنع عن إنشاء الملف بدل ما نصدّر جزء ناقص. */
  const EXPORT_PAGE = 1000;
  const EXPORT_CEILING = 20000;
  let exportMode = false;
  let busy = false;

  async function fetchAllFor(keys) {
    const out = { error: "", truncated: false, counts: {} };
    for (const key of keys) {
      if (!SOURCES[key]) continue;
      const f = filtersFor(key);
      const map = mapperFor(key);
      const rows = [];
      let total = null;
      let from = 0;
      while (from < EXPORT_CEILING) {
        const to = Math.min(from + EXPORT_PAGE, EXPORT_CEILING) - 1;
        let res;
        try {
          const q = buildQuery(key, f).range(from, to);
          res = await q;
        } catch (error) { out.error = (root.pgErrorText ? root.pgErrorText(error) : String(error)); return out; }
        if (res && res.error) { out.error = (root.pgErrorText ? root.pgErrorText(res.error) : String(res.error)); return out; }
        const batch = res.data || [];
        if (typeof res.count === "number") total = res.count;
        batch.forEach(function (r) { try { const m = map(r); if (m) rows.push(m); } catch (e) {} });
        if (batch.length < EXPORT_PAGE) break;
        from += EXPORT_PAGE;
        if (total !== null && rows.length >= total) break;
      }
      if (total !== null && total > EXPORT_CEILING) { out.truncated = true; out.counts[key] = total; return out; }
      out.counts[key] = total;
      cache[key] = Object.assign({}, cache[key] || {}, { allRows: rows });
    }
    return out;
  }

  function useAll(on) { exportMode = Boolean(on); }
  function allRowsFor(key) { const c = cache[key]; return exportMode && c && c.allRows ? c.allRows : null; }
  function setBusy(v) { busy = Boolean(v); }
  function isBusy() { return busy; }


  /* ===== v239 — حالات فرع واحد من تقرير الأخطاء =====
     نفس فلاتر الشاشة بالظبط (buildQuery فوق)، بزيادة مطابقة الفرع، وصفحة
     واحدة كل مرة بحجم الترقيم المشترك (٢٠/٥٠/١٠٠). قراءة بس. */
  function errorCasesQuery(f) {
    const src = SOURCES.r_errors;
    let q = root.sb.from(src.table).select("*", { count: "exact" });
    if (f.from) q = q.gte(src.dateCol, cairoStartIso(f.from));
    if (f.to) q = q.lte(src.dateCol, cairoEndIso(f.to));
    if (!f.showArchived) q = q.eq("is_archived", false);
    if (f.ownOnly && f.userId) q = q.eq(src.ownerCol, f.userId);
    if (f.status) q = q.eq("is_resolved", f.status === "resolved");
    if (f.search) {
      const like = "%" + f.search.replace(/[%,()]/g, " ").trim() + "%";
      q = q.or(src.search.map(function (c) { return c + ".ilike." + like; }).join(","));
    }
    return q;
  }

  /* اسم الفرع زي ما الدالة 08 بترجّعه (coalesce(btrim(branch), '-')) */
  function withBranch(q, name) {
    const nm = String(name == null ? "" : name).trim();
    if (!nm || nm === "-") return q.or('branch.is.null,branch.eq.""');
    return q.eq("branch", nm);
  }

  async function branchCases(name, page) {
    const f = filtersFor("r_errors");
    const size = (root.AlfaPager && typeof root.AlfaPager.size === "function")
      ? (Number(root.AlfaPager.size()) || 20) : 20;
    const p = Math.max(0, Number(page) || 0);
    try {
      const res = await withBranch(errorCasesQuery(f), name)
        .order("created_at", { ascending: false })
        .range(p * size, p * size + size - 1);
      if (res && res.error) throw res.error;
      const map = mapperFor("r_errors");
      const rows = (res.data || []).map(function (r) { try { return map(r); } catch (e) { return null; } }).filter(Boolean);
      return { rows: rows, total: typeof res.count === "number" ? res.count : rows.length, page: p, size: size, error: "" };
    } catch (error) {
      return { rows: [], total: 0, page: p, size: size,
        error: (root.pgErrorText ? root.pgErrorText(error) : String(error && error.message || error)) };
    }
  }

  /* تصدير: كل الحالات المطابقة (مش التجميع)، بنفس سقف التصدير ٥٠٠٠ */
  async function allErrorCases() {
    const f = filtersFor("r_errors");
    const map = mapperFor("r_errors");
    const rows = [];
    let total = null;
    let from = 0;
    while (from < EXPORT_CEILING) {
      const to = Math.min(from + EXPORT_PAGE, EXPORT_CEILING) - 1;
      let res;
      try { res = await errorCasesQuery(f).order("created_at", { ascending: false }).range(from, to); }
      catch (error) { return { rows: [], total: null, truncated: false,
        error: (root.pgErrorText ? root.pgErrorText(error) : String(error && error.message || error)) }; }
      if (res && res.error) return { rows: [], total: null, truncated: false,
        error: (root.pgErrorText ? root.pgErrorText(res.error) : String(res.error)) };
      const batch = res.data || [];
      if (typeof res.count === "number") total = res.count;
      batch.forEach(function (r) { try { const m = map(r); if (m) rows.push(m); } catch (e) {} });
      if (batch.length < EXPORT_PAGE) break;
      from += EXPORT_PAGE;
      if (total !== null && rows.length >= total) break;
    }
    if (total !== null && total > EXPORT_CEILING) return { rows: [], total: total, truncated: true, error: "" };
    return { rows: rows, total: total === null ? rows.length : total, truncated: false, error: "" };
  }

  /* v239 — كل حالات فرع واحد (مش صفحة): للطباعة، بنفس سقف التصدير ٥٠٠٠. */
  async function branchCasesAll(name) {
    const f = filtersFor("r_errors");
    const map = mapperFor("r_errors");
    const rows = [];
    let total = null;
    let from = 0;
    while (from < EXPORT_CEILING) {
      const to = Math.min(from + EXPORT_PAGE, EXPORT_CEILING) - 1;
      let res;
      try { res = await withBranch(errorCasesQuery(f), name).order("created_at", { ascending: false }).range(from, to); }
      catch (error) { return { rows: [], total: null, truncated: false,
        error: (root.pgErrorText ? root.pgErrorText(error) : String(error && error.message || error)) }; }
      if (res && res.error) return { rows: [], total: null, truncated: false,
        error: (root.pgErrorText ? root.pgErrorText(res.error) : String(res.error)) };
      const batch = res.data || [];
      if (typeof res.count === "number") total = res.count;
      batch.forEach(function (r) { try { const m = map(r); if (m) rows.push(m); } catch (e) {} });
      if (batch.length < EXPORT_PAGE) break;
      from += EXPORT_PAGE;
      if (total !== null && rows.length >= total) break;
    }
    if (total !== null && total > EXPORT_CEILING) return { rows: [], total: total, truncated: true, error: "" };
    return { rows: rows, total: total === null ? rows.length : total, truncated: false, error: "" };
  }

  /* v219 — التنقل بين الصفحات: نفس الاستعلام، نفس الترتيب، الإجمالي من count. */
  function pageFor(key) { const c = cache[key]; return c ? (c.page || 0) : 0; }
  function pageCount(key) {
    const c = cache[key];
    if (!c || c.total === null || c.error) return 1;
    return Math.max(1, Math.ceil(c.total / pageSize));
  }
  function setPage(key, page) {
    if (!SOURCES[key]) return;
    const p = Math.max(0, Math.min(Number(page) || 0, pageCount(key) - 1));
    if (cache[key]) { cache[key].page = p; cache[key].sig = ""; }
    else { cache[key] = { sig: "", page: p, rows: [], total: null, error: "", loading: true }; }
    load(key);
  }
  root.AlfaReportDb = {
    PAGE_LIMIT: PAGE_LIMIT,
    PAGE_SIZES: PAGE_SIZES,
    pageSize: currentPageSize,
    setPageSize: setPageSize,
    ensure: ensure,
    reload: function (key) { if (cache[key]) delete cache[key]; return load(key); },
    rowsFor: rowsFor,
    metaFor: metaFor,
    noteText: noteText,
    isDbReport: function (key) { return Boolean(SOURCES[key]); },
    pageFor: pageFor,
    pageCount: pageCount,
    setPage: setPage,
    fetchAllFor: fetchAllFor,
    useAll: useAll,
    allRowsFor: allRowsFor,
    setBusy: setBusy,
    isBusy: isBusy,
    EXPORT_CEILING: EXPORT_CEILING,
    branchCases: branchCases,
    allErrorCases: allErrorCases,
    branchCasesAll: branchCasesAll,
    clearAll: function () { Object.keys(cache).forEach(function (k) { delete cache[k]; }); }
  };
})(window);
