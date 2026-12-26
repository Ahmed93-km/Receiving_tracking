/* اختبار v231 — تسجيل أعداد حجم العمل مابقاش بيسكت
   المشكلة: رفع ملف Work amount في «استلام النقدي» كان بيتقرا صح، وبعدها
   الأعداد ما بتتسجلش في «حجم عمل الفروع» من غير أي رسالة. كان فيه ٣ مسارات
   فشل كلها بتسكت: العد بيرجع فاضي، أو الـRPC بيفشل، أو استثناء.
   الاختبار ده بيحمّل الملفات الحقيقية (work-volume-report / service /
   calculations) على window مزيّف وبيتأكد من:
     ١) الكود اللي فرعه مش مقروء من أرقامه بيتحسب على فرع التقرير بدل ما يتشال
     ٢) النجاح: رسالة فيها عدد الصفوف والفرع واليوم، وشكل البيانات اللي الدالة بتستناها
     ٣) رفض القاعدة: رسالة فيها سبب الرفض + الصفوف بتتحفظ على الجهاز
     ٤) مفيش أكواد / كلها مستثناة: رسالة بتقول السبب
     ٥) إعادة رفع نفس الملف: رسالة «كانت متسجلة قبل كده»
     ٦) الصفوف المحفوظة على الجهاز بتتبعت لوحدها لما التقرير يتفتح */
const assert = require("node:assert/strict");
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

/* ---------- الأسماء اللي الملفات بتنادي عليها ---------- */
globalThis.todayCairoStr = function () { return "2026-12-26"; };
globalThis.escapeHtml = function (v) { return String(v == null ? "" : v); };
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
globalThis.reportEmptyHeadline = function () { return "مفيش بيانات"; };
globalThis.getCurrentUser = function () { return { role: "admin" }; };
globalThis.renderReports = function () {};
globalThis.formatBranch3 = function (c) { return String(c); };
globalThis.BRANCHES = [
  { code: 72, name: "أكتوبر - كايرو ميديكال سنتر" },
  { code: 197, name: "الشروق - تيراس مول" }
];

/* رسائل المستخدم — بنمسكها هنا */
globalThis.__status = null;
globalThis.__toasts = [];
globalThis.__issues = [];
globalThis.cashSetStatus = function (text, kind) { globalThis.__status = { text: String(text || ""), kind: kind || "info" }; };
globalThis.showToast = function (text) { globalThis.__toasts.push(String(text || "")); };
globalThis.showWriteIssue = function (screen, text) { globalThis.__issues.push(String(text || "")); };

/* شاشة المراجعة: الحالة والاستثناءات (بدائل مبسّطة بنفس التوقيع) */
globalThis.cashState = { report: null, excluded: {}, fileName: "work-72.xlsx" };
globalThis.cashParseExcluded = function () {};
globalThis.cashNormPayerName = function (s) { return String(s || "").trim().toLowerCase(); };
globalThis.cashExcludedLoad = async function () {};
globalThis.cashExcludedState = { loaded: true };
globalThis.cashActiveBranch = function () { return ""; };

/* محرّك الأكواد: الفرع من أرقام الكود. «25» مش فرع معروف في البرنامج،
   فالكود اللي بيبدأ بـ25 بيرجع فرع فاضي — ودي الحالة اللي كانت بتضيّع الأعداد. */
globalThis.cashCodeBranchByEngine = function (code) {
  const d = String(code || "").replace(/[^0-9]/g, "");
  if (!d) return "";
  for (const len of [3, 2, 1]) {
    const br = d.slice(0, len);
    const period = d.slice(len, len + 4);
    if (!period || d.length <= len + 4) continue;
    if (Number(period.slice(2, 4)) >= 1 && Number(period.slice(2, 4)) <= 12 &&
        globalThis.BRANCHES.some(function (b) { return String(b.code) === br; })) return br;
  }
  return "";
};
/* نفس أول قاعدة في cashReportBranchOf الحقيقية: بادئة شكل أول سطر */
globalThis.cashReportBranchOf = function (rep) {
  const r = rep && rep.report;
  const first = (r && r.rows && r.rows.length) ? r.rows[0] : null;
  const code = (first && first.formatted && String(first.formatted).indexOf("-") !== -1)
    ? String(first.formatted).split("-")[0] : "";
  return { code: code, name: (r && r.branch) || "" };
};

/* ---------- الملفات الحقيقية ---------- */
const load = function (rel) { require(path.join(__dirname, "..", rel)); };
load("js/core/pure-utils.js");
load("js/cash/work-volume-service.js");
load("js/cash/work-volume-calculations.js");
load("js/cash/work-volume-repository.js");
load("js/cash/work-volume-view-model.js");
load("js/cash/work-volume-report-ui.js");
load("js/reports/work-volume-report.js");

/* ---------- تقرير تجريبي بنفس شكل اللي قارئ الإكسل بيرجّعه ---------- */
function makeReport(codes, ajelCodes, opts) {
  opts = opts || {};
  const all = codes.concat(ajelCodes);
  const byCode = Object.create(null);
  const rows = all.map(function (c, i) {
    const info = { name: "مريض " + i, payer: opts.payer || "", payerId: opts.payerId || "", contract: "C1",
      formatted: (opts.formatted ? opts.formatted(c) : c), branchName: "" };
    byCode[c] = info;
    return { accNo: c, cash: 10, payer: 0, total: 10, day: "2026-12-26", formatted: info.formatted,
      name: info.name, contract: "C1", payerName: info.payer, payerId: info.payerId };
  });
  return {
    ok: true,
    branch: opts.branch === undefined ? "72 - أكتوبر" : opts.branch,
    codes: codes, ajelCodes: ajelCodes, rows: rows, byCode: byCode,
    dayMin: opts.noDay ? null : { iso: "2026-12-26" },
    dayMax: opts.noDay ? null : { iso: "2026-12-26" },
    stats: { uniqueCodes: all.length }
  };
}

function reset() {
  globalThis.__status = null;
  globalThis.__toasts = [];
  globalThis.__issues = [];
  globalThis.localStorage._v = {};
  globalThis.workVolumeState.lastNote = "";
  globalThis.workVolumeState.loaded = false;
  globalThis.workVolumeState.rows = [];
  globalThis.workVolumeState.error = "";
}
function queue() { return globalThis.workVolumeQueueRead(); }

/* ============ ١) الكود اللي فرعه مش مقروء: بيتحسب على فرع التقرير ============ */
(async function () {
  reset();
  const rep = makeReport(["2526120001", "2526120002"], ["2526120003"], {
    branch: "25 - فرع مش في القايمة",
    formatted: function (c) { return "25-26-12-" + c.slice(-4); }
  });
  globalThis.cashState.report = rep;
  assert.equal(globalThis.cashCodeBranchByEngine("2526120001"), "", "الكود ده فرعه مش مقروء من أرقامه");
  assert.equal(globalThis.workVolumeBranchOf("2526120001"), "", "ومفيش فرع من أرقام الكود نفسه");

  /* نفس الحساب من غير فرع التقرير = سلوك ما قبل v231: صفر صفوف وبس */
  const noFallback = globalThis.AlfaWorkVolumeCalculations.create({
    parseExcluded: globalThis.cashParseExcluded,
    digits: globalThis.AlfaPureUtils.cashDigits,
    today: globalThis.todayCairoStr,
    branchOf: globalThis.workVolumeBranchOf,
    isExcluded: globalThis.workVolumeIsExcluded,
    hash: globalThis.AlfaPureUtils.workVolumeHash,
    reportBranchOf: function () { return ""; }
  });
  assert.equal(noFallback.countsOfReport(rep, "w.xlsx").length, 0,
    "من غير فرع التقرير الأعداد بتضيع كلها (ده اللي كان بيحصل قبل v231)");

  const after = globalThis.workVolumeCountsDetailed(rep, "w.xlsx");
  assert.ok(after.rows.length >= 1, "بعد v231 الأعداد بتتحسب على فرع التقرير");
  assert.equal(after.rows[0].branch_code, "25", "الفرع هو نفسه اللي الشاشة بتعرضه");
  assert.equal(after.stats.noBranch, 0, "مفيش كود اتشال");
  assert.equal(after.stats.codes, 3, "عدد الأكواد كلها");

  /* ============ ٢) النجاح: رسالة + شكل البيانات ============ */
  reset();
  let sent = null;
  globalThis.sb = {
    rpc: async function (name, args) {
      sent = { name: name, args: args };
      return { data: args.p_rows.length, error: null };
    }
  };
  const res = await globalThis.workVolumeRecordReport(rep, "w.xlsx");
  assert.equal(res.ok, true);
  assert.equal(sent.name, "alfa_work_volume_add", "اسم الدالة زي ما هي");
  assert.ok(Array.isArray(sent.args.p_rows), "الباراميتر p_rows بمصفوفة");
  sent.args.p_rows.forEach(function (r) {
    assert.deepEqual(Object.keys(r).sort(),
      ["ajel_count", "branch_code", "file_name", "fingerprint", "work_day", "cash_count", "report_month", "upload_day"].sort(),
      "مفاتيح الصف زي ما دالة القاعدة بتقراها");
    assert.match(r.work_day, /^\d{4}-\d{2}-\d{2}$/, "work_day لازم YYYY-MM-DD");
    assert.match(String(r.upload_day), /^\d{4}-\d{2}-\d{2}$/, "upload_day يوم الرفع (v232)");
  });
  assert.ok(globalThis.__status && globalThis.__status.kind === "ok", "رسالة نجاح للمستخدم");
  assert.ok(/اتسجل/.test(globalThis.__status.text), "الرسالة بتقول إنه اتسجل");
  assert.ok(globalThis.__status.text.indexOf("25") !== -1, "الرسالة فيها الفرع");
  assert.ok(globalThis.__status.text.indexOf("26/12/2026") !== -1, "الرسالة فيها اليوم");
  assert.ok(globalThis.workVolumeState.lastNote.indexOf("اتسجل") !== -1, "نفس الرسالة بتفضل في تقرير حجم العمل");
  assert.equal(queue().length, 0, "نجح: مفيش صفوف على الجهاز");

  /* ============ ٣) رفض القاعدة: رسالة بالسبب + طابور على الجهاز ============ */
  reset();
  globalThis.sb = {
    rpc: async function () {
      return { data: null, error: { message: "permission denied for function alfa_work_volume_add", code: "42501" } };
    }
  };
  const refused = await globalThis.workVolumeRecordReport(rep, "w.xlsx");
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, "refused");
  assert.ok(globalThis.__status && globalThis.__status.kind === "bad", "رسالة فشل واضحة");
  assert.ok(globalThis.__status.text.indexOf("permission denied") !== -1, "الرسالة فيها سبب الرفض من القاعدة");
  assert.ok(globalThis.__issues.length >= 1, "الفشل بيظهر كملاحظة ثابتة في شاشة المراجعة");
  assert.ok(globalThis.__toasts.length >= 1, "وفيه تنبيه فوري");
  assert.equal(queue().length, sent.args.p_rows.length, "الصفوف اتحفظت على الجهاز للتحاولة الجاية");

  /* ============ ٤) مفيش أكواد / كلها مستثناة ============ */
  reset();
  const emptyRep = makeReport([], []);
  const emptyRes = await globalThis.workVolumeRecordReport(emptyRep, "w.xlsx");
  assert.equal(emptyRes.reason, "empty");
  assert.ok(/مفيش أكواد/.test(globalThis.__status.text), "رسالة: مفيش أكواد في الملف");

  reset();
  globalThis.cashState.excluded = { "id:12723": true };
  const exRep = makeReport(["7226120001"], [], { payer: "نادي 6 اكتوبر", payerId: "12723" });
  const exRes = await globalThis.workVolumeRecordReport(exRep, "w.xlsx");
  globalThis.cashState.excluded = {};
  assert.equal(exRes.reason, "empty");
  assert.ok(/مستثناة/.test(globalThis.__status.text), "رسالة: كل الأكواد شركات مستثناة");

  /* ============ ٤-ب) فرع التقرير نفسه مش معروف ============ */
  reset();
  const noBranchRep = makeReport(["2526120001"], [], { branch: "", noDay: true, formatted: function (c) { return c; } });
  const noBranchRes = await globalThis.workVolumeRecordReport(noBranchRep, "w.xlsx");
  assert.equal(noBranchRes.reason, "empty");
  assert.ok(/مش قادر أحدد فرع التقرير/.test(globalThis.__status.text), "رسالة: الفرع مش معروف");

  /* ============ ٥) إعادة رفع نفس الملف ============ */
  reset();
  globalThis.sb = { rpc: async function () { return { data: 0, error: null }; } };
  const again = await globalThis.workVolumeRecordReport(rep, "w.xlsx");
  assert.equal(again.ok, true);
  assert.ok(/كانت متسجلة قبل كده/.test(globalThis.__status.text), "رسالة: مفيش جديد، كانت متسجلة");

  /* ============ ٦) الطابور بيتبعت لما التقرير يتفتح ============ */
  reset();
  globalThis.sb = { rpc: async function () { return { data: null, error: { message: "network" } }; } };
  await globalThis.workVolumeRecordReport(rep, "w.xlsx");
  assert.ok(queue().length > 0, "فيه صفوف محفوظة على الجهاز");
  let flushed = 0;
  globalThis.sb = {
    rpc: async function (name, args) { flushed += args.p_rows.length; return { data: args.p_rows.length, error: null }; },
    from: function () {
      return {
        select: function () { return this; },
        order: function () { return this; },
        range: async function () { return { data: [], error: null }; }
      };
    }
  };
  await globalThis.workVolumeLoad(true);
  assert.ok(flushed > 0, "الصفوف المحفوظة اتبعتت لوحدها");
  assert.equal(queue().length, 0, "الطابور اتفضى بعد النجاح");

  console.log("PASS work-volume-visible: الفرع + رسالة النجاح + رفض القاعدة + الطابور + إعادة الرفع");
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
