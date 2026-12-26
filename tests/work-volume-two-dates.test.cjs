/* اختبار v232 — تاريخين في حجم عمل الفروع + التسجيل من التقرير المحفوظ
   بيتحمّل نفس ملفات التشغيل الحقيقية (calculations / service / report /
   repository) على window مزيّف، وبيتأكد من:
     ١) كل صف معاه report_month (شهر التقرير من فترة الأكواد) و upload_day (يوم الرفع)
     ٢) يوم الرفع بيتحسب بتوقيت القاهرة من وقت الملف (at) مش من النهاردة
     ٣) البصمة wv2|branch|report_period|upload_day|... — نفس الملف في نفس اليوم
        = نفس البصمة (مفيش تكرار)، ويوم رفع تاني = بصمة تانية
     ٤) استرجاع التقرير المحفوظ بيسجّل، وإعادة الاسترجاع مابتكررش ولا بتزعّج
     ٥) تقرير مفيهوش فترة: report_month فاضي من غير أي كسر
     ٦) العرض: تاريخين + عدد الباقي، والقراءة بترجع للعمود القديم لو سكربت 18 لسه ما اتشغّلش
     ٧) كل مسارات cashState.report بتنادي workVolumeRecordReport */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

/* ---------- window مزيّف ---------- */
globalThis.window = globalThis;
globalThis.AlfaBoundary = { scope: function () { return function (fn) { return fn; }; } };

const els = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id: id, innerHTML: "", textContent: "", hidden: false, checked: true, value: "",
      style: {}, dataset: {}, disabled: false,
      setAttribute: function () {}, removeAttribute: function () {},
      addEventListener: function () {}, appendChild: function () {}, prepend: function () {},
      querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      focus: function () {}, select: function () {}
    };
  }
  return els[id];
}
globalThis.document = {
  getElementById: function (id) { return el(id); },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  createElement: function () { return el("new-" + Math.random()); },
  addEventListener: function () {}, activeElement: null
};
globalThis.localStorage = {
  _v: {},
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._v, k) ? this._v[k] : null; },
  setItem: function (k, v) { this._v[k] = String(v); },
  removeItem: function (k) { delete this._v[k]; }
};

globalThis.todayCairoStr = function () { return "2026-12-26"; };
/* القاهرة = UTC+2 في الشتا */
globalThis.toCairoDateStr = function (input) {
  const d = (input instanceof Date) ? input : new Date(input);
  if (isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 2 * 3600 * 1000).toISOString().slice(0, 10);
};
globalThis.escapeHtml = function (v) { return String(v == null ? "" : v); };
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
globalThis.reportEmptyHeadline = function () { return "مفيش بيانات"; };
globalThis.getCurrentUser = function () { return { role: "admin" }; };
globalThis.renderReports = function () {};
globalThis.formatBranch3 = function (c) { return String(c); };
globalThis.BRANCHES = [{ code: 72, name: "أكتوبر" }, { code: 197, name: "الشروق" }];

globalThis.__status = null;
globalThis.__toasts = [];
globalThis.cashSetStatus = function (text, kind) { globalThis.__status = { text: String(text || ""), kind: kind || "info" }; };
globalThis.showToast = function (text) { globalThis.__toasts.push(String(text || "")); };
globalThis.showWriteIssue = function () {};

globalThis.cashState = { report: null, excluded: {}, fileName: "work-72.xlsx" };
globalThis.cashParseExcluded = function () {};
globalThis.cashNormPayerName = function (s) { return String(s || "").trim().toLowerCase(); };
globalThis.cashExcludedLoad = async function () {};
globalThis.cashExcludedState = { loaded: true };
globalThis.cashActiveBranch = function () { return ""; };
globalThis.cashCodeBranchByEngine = function (code) {
  const d = String(code || "").replace(/[^0-9]/g, "");
  for (const len of [3, 2, 1]) {
    const br = d.slice(0, len);
    const period = d.slice(len, len + 4);
    if (!period || d.length <= len + 4) continue;
    const m = Number(period.slice(2, 4));
    if (m >= 1 && m <= 12 && globalThis.BRANCHES.some(function (b) { return String(b.code) === br; })) return br;
  }
  return "";
};
globalThis.cashReportBranchOf = function (rep) {
  const r = rep && rep.report;
  const first = (r && r.rows && r.rows.length) ? r.rows[0] : null;
  const code = (first && first.formatted && String(first.formatted).indexOf("-") !== -1)
    ? String(first.formatted).split("-")[0] : "";
  return { code: code, name: (r && r.branch) || "" };
};

const load = function (rel) { require(path.join(__dirname, "..", rel)); };
load("js/core/pure-utils.js");
load("js/cash/work-volume-service.js");
load("js/cash/work-volume-calculations.js");
load("js/cash/work-volume-repository.js");
load("js/cash/work-volume-view-model.js");
load("js/cash/work-volume-report-ui.js");
load("js/reports/work-volume-report.js");

/* ---------- تقرير تجريبي ---------- */
function makeReport(codes, ajelCodes, opts) {
  opts = opts || {};
  const all = codes.concat(ajelCodes);
  const byCode = Object.create(null);
  const rows = all.map(function (c, i) {
    const formatted = opts.formatted ? opts.formatted(c) : c;
    byCode[c] = { name: "مريض " + i, payer: "", payerId: "", contract: "C1", formatted: formatted, branchName: "" };
    return { accNo: c, cash: 10, payer: 0, total: 10, day: opts.day || "2026-12-24", formatted: formatted,
      name: "مريض " + i, contract: "C1", payerName: "", payerId: "" };
  });
  return {
    ok: true,
    branch: opts.branch === undefined ? "72 - أكتوبر" : opts.branch,
    codes: codes, ajelCodes: ajelCodes, rows: rows, byCode: byCode,
    dayMin: { iso: "2026-12-24" }, dayMax: { iso: "2026-12-24" },
    stats: { uniqueCodes: all.length }
  };
}
function reset() {
  globalThis.__status = null;
  globalThis.__toasts = [];
  globalThis.localStorage._v = {};
  globalThis.workVolumeState.lastNote = "";
  globalThis.workVolumeState.loaded = false;
  globalThis.workVolumeState.rows = [];
  globalThis.workVolumeState.datesMissing = false;
}

/* الدالة الوهمية: نفس منطق القاعدة — بصمة متكررة = صفر إضافات */
function makeDb(store) {
  const seen = store || new Set();
  return {
    seen: seen,
    rpc: async function (name, args) {
      let inserted = 0;
      args.p_rows.forEach(function (r) {
        if (seen.has(r.fingerprint)) return;
        seen.add(r.fingerprint);
        inserted += 1;
      });
      return { data: inserted, error: null };
    }
  };
}

const REP = makeReport(["7226120001", "7226120002"], ["7226120003"], {
  formatted: function (c) { return "72-26-12-" + c.slice(-4); }
});

(async function () {
  /* ============ ١) التاريخين على كل صف ============ */
  reset();
  globalThis.cashState.report = REP;
  const at = "2026-12-26T22:30:00.000Z";           /* القاهرة: 27/12/2026 */
  const det = globalThis.workVolumeCountsDetailed(REP, "work-72.xlsx", { uploadDay: globalThis.toCairoDateStr(new Date(at)) });
  assert.ok(det.rows.length >= 1);
  det.rows.forEach(function (r) {
    assert.equal(r.report_month, "2026-12", "شهر التقرير من فترة الأكواد");
    assert.equal(r.upload_day, "2026-12-27", "يوم الرفع بتوقيت القاهرة");
    assert.deepEqual(Object.keys(r).sort(),
      ["ajel_count", "branch_code", "cash_count", "file_name", "fingerprint", "report_month", "upload_day", "work_day"].sort(),
      "مفاتيح الصف زي ما دالة القاعدة بتقراها");
    assert.match(r.fingerprint, /^wv2\|72\|2026-12\|2026-12-27\|[0-9a-f]{16}\|\d+$/,
      "البصمة wv2 مربوطة بالتاريخين");
  });

  /* ============ ٢) نفس الملف في نفس اليوم = نفس البصمة ============ */
  const same = globalThis.workVolumeCountsDetailed(REP, "work-72.xlsx", { uploadDay: "2026-12-27" });
  assert.deepEqual(same.rows.map(function (r) { return r.fingerprint; }),
    det.rows.map(function (r) { return r.fingerprint; }),
    "نفس الملف ونفس يوم الرفع = نفس البصمة (مفيش تكرار)");
  const otherDay = globalThis.workVolumeCountsDetailed(REP, "work-72.xlsx", { uploadDay: "2026-12-28" });
  assert.notEqual(otherDay.rows[0].fingerprint, det.rows[0].fingerprint,
    "نفس الملف في يوم رفع تاني = بصمة تانية (بيتسجل بتاريخه)");

  /* ============ ٣) استرجاع التقرير المحفوظ بيسجّل، وإعادة الاسترجاع مابتكررش ============ */
  reset();
  const db = makeDb();
  globalThis.sb = db;
  const first = await globalThis.workVolumeRecordReport(REP, "work-72.xlsx", { at: at, quiet: true });
  assert.equal(first.ok, true, "استرجاع التقرير المحفوظ بيسجّل");
  assert.equal(first.inserted, det.rows.length, "كل الصفوف اتسجلت أول مرة");
  assert.ok(globalThis.__status && /اتسجل/.test(globalThis.__status.text),
    "لما الاسترجاع بيسجل جديد، بيقول إنه اتسجل");

  globalThis.__status = null;
  const again = await globalThis.workVolumeRecordReport(REP, "work-72.xlsx", { at: at, quiet: true });
  assert.equal(again.ok, true);
  assert.equal(again.inserted, 0, "إعادة الاسترجاع مابتضيفش صفوف");
  assert.equal(globalThis.__status, null, "ولا بتطلع رسالة تاني");
  assert.equal(globalThis.workVolumeQueueRead().length, 0, "ومفيش طابور معلّق");

  /* رفع طازج لنفس الملف: بيقول «كانت متسجلة قبل كده» */
  const fresh = await globalThis.workVolumeRecordReport(REP, "work-72.xlsx", { at: at });
  assert.equal(fresh.inserted, 0);
  assert.ok(globalThis.__status && /كانت متسجلة قبل كده/.test(globalThis.__status.text),
    "الرفع الطازج بيقول إن الأعداد متسجلة قبل كده");

  /* ============ ٤) تقرير مفيهوش فترة ============ */
  reset();
  const noPeriod = makeReport(["7226120001"], [], { formatted: function (c) { return c; } });
  globalThis.cashState.report = noPeriod;
  const noPeriodRows = globalThis.workVolumeCountsDetailed(noPeriod, "x.xlsx", { uploadDay: "2026-12-27" });
  assert.ok(noPeriodRows.rows.length >= 1, "العد لسه شغال");
  assert.equal(noPeriodRows.rows[0].report_month, null, "شهر التقرير فاضي بدل ما يتخترع");
  assert.match(noPeriodRows.rows[0].fingerprint, /^wv2\|72\|-\|2026-12-27\|/, "البصمة بتفضل سليمة");

  /* ============ ٥) العرض: التاريخين + عدد الباقي ============ */
  const agg = globalThis.workVolumeAggregate([
    { branchCode: "72", branchName: "أكتوبر", cash: 5, ajel: 1, day: "2026-12-24", reportMonth: "2026-11", uploadDay: "2026-12-24" },
    { branchCode: "72", branchName: "أكتوبر", cash: 3, ajel: 0, day: "2026-12-25", reportMonth: "2026-12", uploadDay: "2026-12-26" }
  ]);
  assert.equal(agg[0].reportMonthText, "12/2026 (+1)", "أحدث شهر + عدد الباقي");
  assert.equal(agg[0].uploadDayText, "26/12/2026 (+1)", "أحدث يوم رفع + عدد الباقي");
  assert.equal(agg[0].reportMonth, "2026-12");
  assert.equal(agg[0].uploadDay, "2026-12-26");

  globalThis.workVolumeState.rows = [
    { branch_code: "72", work_day: "2026-12-24", cash_count: 5, ajel_count: 1, report_month: "2026-12", upload_day: "2026-12-24", file_name: "a.xlsx" }
  ];
  const rows = globalThis.workVolumeReportRows();
  assert.equal(rows[0].reportMonth, "2026-12");
  assert.equal(rows[0].uploadDay, "2026-12-24");

  /* ============ ٦) القراءة: عمودين جداد، ورجوع للقديم لو السكربت ما اتشغّلش ============ */
  reset();
  const columnsSeen = [];
  let failNew = true;
  const fakeDb = {
    from: function () {
      const q = {
        select: function (cols) { columnsSeen.push(cols); return q; },
        order: function () { return q; },
        range: async function () {
          if (failNew && columnsSeen[columnsSeen.length - 1].indexOf("report_month") !== -1) {
            return { data: null, error: { message: 'column branch_work_counts.report_month does not exist', code: "42703" } };
          }
          return { data: [{ id: 1, branch_code: "72", work_day: "2026-12-24", cash_count: 1, ajel_count: 0, file_name: "a" }], error: null };
        }
      };
      return q;
    }
  };
  const repo = globalThis.AlfaWorkVolumeRepository.create({ db: fakeDb, table: "branch_work_counts", maxRows: 5000 });
  const legacyOut = await repo.loadRows();
  assert.equal(legacyOut.legacy, true, "سكربت 18 ما اتشغّلش: القراءة رجعت للعمود القديم");
  assert.equal(legacyOut.rows.length, 1, "والصفوف لسه بتوصل");
  assert.ok(columnsSeen[0].indexOf("report_month") !== -1, "أول محاولة بتسأل على العمودين الجداد");

  /* ============ ٧) كل مسار بيحط cashState.report بينادي التسجيل ============ */
  const read = function (rel) { return fs.readFileSync(path.join(__dirname, "..", rel), "utf8"); };
  const saved = read("js/cash/cash-saved-reports.js");
  const core = read("js/cash/cash-review-core.js");
  const push = read("js/cash/cash-push-errors.js");
  assert.ok(/cashState\.report = restored\[last\]\.report;[\s\S]{0,1500}workVolumeRecordReport\(/.test(saved),
    "استرجاع التقارير المحفوظة بينادي التسجيل");
  assert.ok(/cashState\.report = lastEntry\.report;[\s\S]{0,1500}workVolumeRecordReport\(/.test(saved),
    "رفع كذا ملف بيسجل كل ملف");
  assert.ok(/cashState\.report = parsed;[\s\S]{0,200}workVolumeRecordReport\(parsed, cashState\.fileName, \{ at:/.test(core),
    "الرفع الطازج بيمرر وقت الملف");
  assert.ok(/cashState\.report = rep\.report;[\s\S]{0,500}workVolumeRecordReport\(/.test(push),
    "اختيار تقرير من سجل التقارير بيسجل كمان");

  /* ============ ٨) السكربت 18 موجود وفيه العمودين والدالة ============ */
  const sql = read("docs/sql/18_branch_work_counts_report_dates.sql");
  assert.ok(/add column if not exists report_month text/.test(sql), "العمود report_month");
  assert.ok(/add column if not exists upload_day\s+date/.test(sql), "العمود upload_day");
  assert.ok(/create or replace function public\.alfa_work_volume_add/.test(sql), "الدالة متحدّثة في نفس السكربت");
  assert.ok(/report_month, upload_day\)/.test(sql), "الدالة بتكتب العمودين");

  console.log("PASS work-volume-two-dates: التاريخين + البصمة + التقرير المحفوظ + الرجوع القديم");
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
