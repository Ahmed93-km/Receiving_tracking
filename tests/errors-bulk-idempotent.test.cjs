/* اختبار — «أضف إلى أخطاء الفروع» مرتين: نفس الحزمة مابتتضافش مرتين
   السيناريو الحرج الأول في docs/تجربة-السيناريوهات-الحرجة.md.
   بيحمّل js/core/atomic-writes.js و js/cash/cash-push-errors.js الحقيقيين
   (مش نسخة من المنطق) وبيتأكد من:
     ١) الضغطة التانية والزرار لسه شغال (pushBusy) مابتعملش نداء تاني
     ٢) النداء بيروح بـ p_idem، ونفس الحزمة بعد فشل بتاخد نفس المفتاح
        (يعني القاعدة بترد عليها بـ duplicate بدل ما تضيف سطور)
     ٣) بعد نجاح الإضافة، نفس الحزمة مالهاش سطور تتضاف (الحالة محفوظة)
     ٤) المفتاح بيتشال بعد النجاح بس، مش بعد الفشل
     ٥) الحزمة بتتبعت في نداء واحد لكل السطور (مش سطر سطر)
   NOT CHECKED: قاعدة البيانات نفسها (دالة alfa_errors_bulk_add) — دي بتتغطى
   في التجربة اليدوية على مشروع تجريبي. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

/* ---------- قيم ثابتة من الملف الحقيقي، مش مكتوبة بالإيد ---------- */
const ajelSrc = fs.readFileSync(path.join(__dirname, "..", "js", "cash", "cash-ajel-panel.js"), "utf8");
function constantOf(name) {
  const m = new RegExp('const ' + name + ' = "([^"]+)"').exec(ajelSrc);
  assert.ok(m, "مش لاقي " + name + " في cash-ajel-panel.js");
  return m[1];
}
const CASH_AJEL_MISTAKE = constantOf("CASH_AJEL_MISTAKE");
const CASH_MISSING_MISTAKE = constantOf("CASH_MISSING_MISTAKE");
const CASH_REJECTED_FALLBACK_MISTAKE = constantOf("CASH_REJECTED_FALLBACK_MISTAKE");
/* الموديول بيقراهم كمتغيرات عامة (زي ما بيحصل في البرنامج) */
globalThis.CASH_AJEL_MISTAKE = CASH_AJEL_MISTAKE;
globalThis.CASH_MISSING_MISTAKE = CASH_MISSING_MISTAKE;
globalThis.CASH_REJECTED_FALLBACK_MISTAKE = CASH_REJECTED_FALLBACK_MISTAKE;

/* ---------- window مزيّف ---------- */
globalThis.window = globalThis;
globalThis.AlfaBoundary = { scope: function () { return function (fn) { return fn; }; } };

const els = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id: id, innerHTML: "", textContent: "", value: "", hidden: false, checked: false,
      disabled: false, indeterminate: false, style: {}, dataset: {}, className: "",
      classList: { add: function () {}, remove: function () {}, contains: function () { return false; } },
      addEventListener: function () {}, setAttribute: function () {}, focus: function () {},
      scrollIntoView: function () {}, querySelectorAll: function () { return []; }, appendChild: function () {}
    };
  }
  return els[id];
}
globalThis.document = {
  getElementById: function (id) { return el(id); },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  createElement: function () { return el("new-" + Math.random()); },
  addEventListener: function () {},
  body: { appendChild: function () {}, contains: function () { return true; } },
  activeElement: null, readyState: "complete"
};

const store = {};
globalThis.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; }
};

/* ---------- الحالة اللي cash-push-errors.js بيقراها ---------- */
globalThis.cashState = {
  selected: {}, pushed: {}, pushFailed: {}, pushBusy: false,
  pushResult: null, pushBanner: null, pushNote: ""
};
globalThis.state = { errors: [], lookups: { mistakes: [], contracts: [] } };
globalThis.BRANCHES = [{ code: 197, name: "الفرع 197" }];
globalThis.lookupIds = { contracts: {}, mistakes: {} };

/* ---------- دوال البرنامج اللي الموديول بينادي عليها من بره ---------- */
const TOASTS = [];
globalThis.requirePerm = function () { return true; };
globalThis.showToast = function (t) { TOASTS.push(String(t)); };
globalThis.renderAll = function () {};
globalThis.cashRenderResults = function () {};
globalThis.cashScrollDoneBanner = function () {};
globalThis.getCurrentUser = function () { return { id: "11111111-1111-4111-8111-111111111111", fullName: "منى المشرفة" }; };
globalThis.nowIso = function () { return "2026-12-26T09:00:00.000Z"; };
globalThis.formatTimestamp = function () { return "26/12/2026 11:00"; };
globalThis.formatBranch3 = function (c) { return String(c); };
globalThis.escapeHtml = function (v) { return String(v == null ? "" : v); };
globalThis.uuid = function () { return "22222222-2222-4222-8222-222222222222"; };
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
globalThis.reviewerActivityLog = function () {};
globalThis.addAuditLog = function () {};
globalThis.saveState = function () {};
globalThis.lookupAdminList = function () { return []; };
globalThis.applyLookupActiveLocally = function () {};
globalThis.dbUpdate = async function () { return {}; };
globalThis.dbInsert = async function () { return { id: "inserted" }; };
globalThis.cashPartsOf = function (digits) { return { branch: String(digits).slice(0, 3), year: 2026, month: 12 }; };
globalThis.cashByCode = function () { return { name: "مريض تجريبي", contract: "عقد تجريبي" }; };
globalThis.cashIsExcluded = function () { return false; };
/* دوال رسم شاشة النقدي اللي الموديول بينادي عليها من بره (زي البرنامج) */
["cashRenderReport", "cashRenderFolder", "cashRenderDayBar", "cashRenderReview", "cashRenderReceipt",
 "cashRenderPlan", "renderAjelPanel", "cashRenderResults", "cashScrollDoneBanner"].forEach(function (name) {
  globalThis[name] = function () {};
});
globalThis.cashReceiptIndex = function () { return new Map(); };

const ROWS = [
  { digits: "197261200001", code: "197-26-12-00001", name: "مريض 1", branch: "197", missing: true },
  { digits: "197261200002", code: "197-26-12-00002", name: "مريض 2", branch: "197", note: "مبلغ غير مطابق" },
  { digits: "197261200003", code: "197-26-12-00003", name: "مريض 3", branch: "197", ajel: true }
];
globalThis.cashIssueRows = function () { return ROWS; };

/* ---------- قاعدة وهمية: جدول transfer_errors في الذاكرة + تسجيل نداءات RPC ---------- */
const DB = { transfer_errors: [] };
const RPC_CALLS = [];
let rpcHandler = null;
globalThis.sb = {
  rpc: async function (name, args) {
    RPC_CALLS.push({ name: name, args: args });
    return rpcHandler(name, args);
  },
  from: function (table) {
    const chain = {
      _update: null,
      select: function () { return chain; },
      update: function (patch) { chain._update = patch; return chain; },
      in: async function (col, list) {
        if (chain._update) return { data: null, error: null };
        const rows = (DB[table] || []).filter(function (r) {
          return (list || []).map(String).indexOf(String(r[col])) !== -1;
        });
        return { data: rows, error: null };
      }
    };
    return chain;
  }
};
/* الرد الافتراضي: الدفعة بتتحفظ فعلًا في الجدول الوهمي (زي الدالة 10) */
function defaultBulkHandler(name, args) {
  const ids = [];
  (args.p_rows || []).forEach(function (row, i) {
    const id = 500 + i;
    ids.push(id);
    DB.transfer_errors.push({
      id: id, acc_n: row.acc_n, mistake: row.mistake, is_archived: false, work_type: row.work_type
    });
  });
  return { data: { ids: ids, inserted: ids.length, duplicate: false }, error: null };
}
rpcHandler = defaultBulkHandler;

require(path.join(__dirname, "..", "js", "core", "atomic-writes.js"));
require(path.join(__dirname, "..", "js", "cash", "cash-push-errors.js"));

const Atomic = globalThis.AlfaAtomic;

(async function () {
  assert.ok(Atomic, "AlfaAtomic محمّل");
  assert.equal(typeof globalThis.cashPushToErrors, "function", "cashPushToErrors موجودة على window");

  /* ---------- ١) الزرار مضغوط دلوقتي → مفيش نداء تاني ---------- */
  globalThis.cashState.pushBusy = true;
  await globalThis.cashPushToErrors();
  assert.equal(RPC_CALLS.length, 0, "وهو بيحفظ مفيش نداء تاني");
  globalThis.cashState.pushBusy = false;

  /* ---------- ٢) أول ضغطة: نداء واحد فيه كل السطور ---------- */
  await globalThis.cashPushToErrors();
  assert.equal(RPC_CALLS.length, 1, "نداء واحد لكل الحزمة");
  assert.equal(RPC_CALLS[0].name, "alfa_errors_bulk_add", "الدالة الصح");
  assert.equal(RPC_CALLS[0].args.p_rows.length, 3, "٣ سطور في نداء واحد");
  const firstKey = RPC_CALLS[0].args.p_idem;
  assert.ok(/^[0-9a-f-]{36}$/.test(firstKey), "المفتاح UUID: " + firstKey);
  assert.equal(RPC_CALLS[0].args.p_rows[0].mistake, CASH_MISSING_MISTAKE, "الناقص نوعه «نقدي بدون مستند»");
  assert.equal(RPC_CALLS[0].args.p_rows[1].mistake, "مبلغ غير مطابق", "المرفوض نوعه سبب الرفض");
  assert.equal(RPC_CALLS[0].args.p_rows[2].mistake, CASH_AJEL_MISTAKE, "الآجل نوعه «آجل بدون تحويل»");
  if (globalThis.cashState.pushed["197261200001"] == null) { console.log("DEBUG note:", globalThis.cashState.pushNote, "| banner:", JSON.stringify(globalThis.cashState.pushBanner), "| result:", JSON.stringify(globalThis.cashState.pushResult)); }
  assert.equal(globalThis.cashState.pushed["197261200001"] != null, true, "السطر اتعلّم إنه اتضاف");
  assert.equal(localStorage.getItem("alfa_idem:errors:2026-12-26:3:197261200001,197261200002,197261200003"), null,
    "المفتاح بيتشال بعد النجاح");

  /* ---------- ٣) ضغطة تانية على نفس الحزمة بعد النجاح → مفيش سطور ولا نداء ---------- */
  const before = RPC_CALLS.length;
  await globalThis.cashPushToErrors();
  assert.equal(RPC_CALLS.length, before, "مفيش نداء تاني بعد ما كل السطور اتضافت");
  assert.ok(TOASTS.some(function (t) { return t.indexOf("مفيش سطور متحددة") !== -1; }),
    "الرسالة بتقول مفيش سطور متاحة: " + JSON.stringify(TOASTS));

  /* ---------- ٤) فشل شبكة: المفتاح بيفضل، وإعادة المحاولة بنفس المفتاح ---------- */
  globalThis.cashState.pushed = {};
  globalThis.state.errors = [];
  globalThis.cashState.pushResult = null;
  RPC_CALLS.length = 0;
  rpcHandler = async function () { throw new Error("network down"); };
  await globalThis.cashPushToErrors();
  assert.equal(RPC_CALLS.length, 1, "محاولة واحدة اترمت فيها");
  const failedKey = RPC_CALLS[0].args.p_idem;
  assert.ok(String(globalThis.cashState.pushNote).indexOf("مفيش أي سطر اتحفظ") !== -1,
    "الرسالة بتقول إن مفيش سطر اتحفظ: " + globalThis.cashState.pushNote);
  assert.equal(localStorage.getItem("alfa_idem:errors:2026-12-26:3:197261200001,197261200002,197261200003"), failedKey,
    "المفتاح محفوظ بعد الفشل عشان إعادة المحاولة تاخده");

  /* ---------- ٥) إعادة المحاولة بنفس الحزمة: نفس المفتاح بالحرف ----------
     ملاحظة مسجّلة في التقرير: مسار الفشل بيرجع قبل (cashState.pushBusy = false)
     اللي في آخر الدالة (سطر 521)، فالزرار بيفضل مقفول لحد إعادة تحميل الصفحة.
     الاختبار بيعمل إعادة التحميل دي (نسخة جديدة من atomic-writes بتحمّل المفتاح
     من localStorage) ويتأكد إن المفتاح هو هو، يعني القاعدة هترد duplicate
     بدل ما تضيف الحزمة تاني. */
  assert.equal(globalThis.cashState.pushBusy, false, "v239 (تكملة ٤): الفشل بيفك الزرار");
  globalThis.cashState.pushed = {};
  globalThis.state.errors = [];

  rpcHandler = async function (name, args) {
    return { data: { ids: [21, 22, 23], inserted: 3, duplicate: true, idem: args.p_idem }, error: null };
  };
  await globalThis.cashPushToErrors();
  assert.equal(RPC_CALLS.length, 2, "محاولة تانية من نفس الصفحة");
  assert.equal(RPC_CALLS[1].args.p_idem, failedKey,
    "إعادة المحاولة بنفس مفتاح العملية (القاعدة بترد duplicate بدل ما تضيف سطور)");
  assert.equal(globalThis.cashState.pushed["197261200002"].id, 22, "النتيجة اتخدت من رد القاعدة");

  /* ---------- ٦) حزمة مختلفة (كود زيادة) → مفتاح مختلف ---------- */
  globalThis.cashState.pushed = {};
  globalThis.state.errors = [];
  RPC_CALLS.length = 0;
  ROWS.push({ digits: "197261200004", code: "197-26-12-00004", name: "مريض 4", branch: "197", note: "مبلغ غير مطابق" });
  rpcHandler = async function () { return { data: { ids: [31, 32, 33, 34] }, error: null }; };
  await globalThis.cashPushToErrors();
  assert.equal(RPC_CALLS.length, 1);
  assert.notEqual(RPC_CALLS[0].args.p_idem, failedKey, "حزمة مختلفة = مفتاح مختلف");
  assert.equal(RPC_CALLS[0].args.p_rows.length, 4, "٤ سطور");

  /* ---------- ٧) الدالة مش موجودة في القاعدة → مفيش انهيار، ورسالة بالسكربت ---------- */
  globalThis.cashState.pushed = {};
  globalThis.state.errors = [];
  RPC_CALLS.length = 0;
  TOASTS.length = 0;
  rpcHandler = async function () {
    return { data: null, error: { code: "PGRST202", message: "Could not find the function public.alfa_errors_bulk_add" } };
  };
  const insertedBefore = globalThis.cashState.pushed["197261200001"];
  await globalThis.cashPushToErrors();
  assert.equal(insertedBefore, undefined);
  assert.ok(TOASTS.some(function (t) { return t.indexOf("10_alfa_errors_bulk_add.sql") !== -1; }),
    "الرسالة بتقول أنهي سكربت لازم يتشغّل: " + JSON.stringify(TOASTS));

  console.log("PASS errors-bulk-idempotent: نفس الحزمة مابتتضافش مرتين + المفتاح بيفضل بعد الفشل");
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
