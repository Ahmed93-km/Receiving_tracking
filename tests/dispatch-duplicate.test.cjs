/* اختبار — تكرار الإنزال وسطر الخطأ: مفيش سطر إنزال تاني
   السيناريو الحرج التالت في docs/تجربة-السيناريوهات-الحرجة.md (الإنزال؛
   تكرار الاستثناء متغطي في tests/exception-duplicate.test.cjs).
   بيحمّل js/core/atomic-writes.js و js/screens/errors-status-edit.js الحقيقيين
   وبيتأكد من:
     ١) أول إنزال: نداء واحد لـalfa_error_dispatch بمفتاح العملية، ومفيش كتابة
        مباشرة في branch_dispatches، وسجل الخطأ بيتقفل
     ٢) سجل مقفول: الزرار مايفتحش من الأصل ومفيش نداء تاني
     ٣) القاعدة قالت reused: سطر الإنزال الموجود هو اللي بيتستخدم، مفيش سطر تاني
     ٤) الدالة مش موجودة (سكربت 03 ما اتشغّلش): بيدوّر على سطر إنزال مطابق قبل
        أي كتابة، فلو موجود مابيكتبش تاني
     ٥) تغيير الفرع المستهدف محتاج صلاحية dispatch.change_branch
   NOT CHECKED: دالة alfa_error_dispatch نفسها على قاعدة حقيقية (التجربة اليدوية). */
const assert = require("node:assert/strict");
const path = require("node:path");

globalThis.window = globalThis;
globalThis.AlfaBoundary = { scope: function () { return function (fn) { return fn; }; } };

const els = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id: id, innerHTML: "", textContent: "", value: "", hidden: false, checked: false,
      disabled: false, style: {}, dataset: {}, className: "",
      classList: { add: function () {}, remove: function () {}, contains: function () { return false; } },
      addEventListener: function () {}, setAttribute: function () {}, focus: function () {},
      querySelectorAll: function () { return []; }, appendChild: function () {}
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
  documentElement: { style: { setProperty: function () {} } },
  activeElement: null, readyState: "complete", contains: function () { return true; }
};
const store = {};
globalThis.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; }
};

/* ---------- حالة البرنامج ---------- */
function freshState() {
  return {
    errors: [{ id: 901, accN: "197261200001", branch: "الفرع 197", transferId: 77, resolved: false, archived: false }],
    transfers: [{ id: 77, barcode: "197261200001", status: "pending_error", branchCode: 197, branchName: "الفرع 197", archived: false }],
    dispatches: [], lifecycle: [], users: [], auditLogs: []
  };
}
globalThis.state = freshState();
globalThis.BRANCHES = [{ code: 197, name: "الفرع 197" }, { code: 199, name: "الفرع 199" }];
globalThis.STATUS_LABELS = { pending_error: { text: "معلق خطأ" }, pending_relations: { text: "معلق علاقات" } };
globalThis.lookupIds = { contracts: {}, mistakes: {} };

const TOASTS = [];
globalThis.showToast = function (t) { TOASTS.push(String(t)); };
globalThis.showWriteIssue = function () {};
globalThis.renderAll = function () {};
globalThis.saveState = function () {};
globalThis.addLifecycleEvent = function () {};
globalThis.addAuditLog = function () {};
globalThis.stateStore = { update: function (key, fn) { return fn(); } };
globalThis.requirePerm = function () { return true; };
let hasChangeBranch = true;
globalThis.hasPerm = function (key) { return key === "dispatch.change_branch" ? hasChangeBranch : true; };
globalThis.sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };
globalThis.errorIsClosed = function (err) { return Boolean(err && err.resolved); };
globalThis.getCurrentUser = function () { return { id: "11111111-1111-4111-8111-111111111111", fullName: "أحمد" }; };
globalThis.nowIso = function () { return "2026-12-26T12:00:00.000Z"; };
globalThis.nowFormatted = function () { return "26/12/2026 14:00"; };
globalThis.formatBranch3 = function (c) { return String(c); };
globalThis.formatTimestamp = function () { return "26/12/2026 14:00"; };
globalThis.escapeHtml = function (v) { return String(v == null ? "" : v); };
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
globalThis.writeIssueText = function (label, e) { return label + ": " + globalThis.pgErrorText(e); };
globalThis.lastMovementText = function () { return ""; };
globalThis.bindTransferCaseKeys = function () {};
let uuidSeq = 0;
globalThis.uuid = function () { uuidSeq++; return "00000000-0000-4000-8000-" + String(uuidSeq).padStart(12, "0"); };
/* الطابور في البرنامج بيشتغل في الخلفية ومش بيتستنى، فالاختبار بيحتفظ بوعد آخر مهمة */
let QUEUE_LAST = Promise.resolve();
globalThis.enqueueWrite = function (label, fn) { QUEUE_LAST = Promise.resolve(fn()); return QUEUE_LAST; };

const DB_INSERTS = [];
const DB_UPDATES = [];
globalThis.dbInsert = async function (table, row) { DB_INSERTS.push({ table: table, row: row }); return row; };
globalThis.dbUpdate = async function (table, id, patch) { DB_UPDATES.push({ table: table, id: id, patch: patch }); return patch; };
globalThis.dbInsertMany = async function () { return { ok: true }; };

const RPC_CALLS = [];
let rpcHandler = null;
globalThis.sb = {
  rpc: async function (name, args) {
    RPC_CALLS.push({ name: name, args: args });
    return rpcHandler(name, args);
  },
  from: function () {
    const chain = {
      select: function () { return chain; }, eq: function () { return chain; },
      limit: async function () { return { data: [], error: null }; },
      in: async function () { return { data: [], error: null }; },
      update: function () { return chain; }
    };
    return chain;
  }
};

globalThis.fetchTransferByCode = async function () { return null; };
globalThis.markCodeDispatched = async function () { return { ok: true }; };
globalThis.settleCodeAfterStatusChange = async function () { return null; };
globalThis.settleFailureText = function () { return ""; };

require(path.join(__dirname, "..", "js", "core", "atomic-writes.js"));
require(path.join(__dirname, "..", "js", "screens", "errors-status-edit.js"));

async function openAndConfirm(errorId, targetCode) {
  await globalThis.openTransferCaseModal(errorId);
  el("transferCaseBranch").value = String(targetCode);
  el("transferCaseNotes").value = "";
  await globalThis.confirmTransferCase();
  await QUEUE_LAST;
  await new Promise(function (r) { setTimeout(r, 0); });
}

(async function () {
  assert.equal(typeof globalThis.openTransferCaseModal, "function", "openTransferCaseModal موجودة");
  assert.equal(typeof globalThis.confirmTransferCase, "function", "confirmTransferCase موجودة");

  /* ---------- ١) أول إنزال: نداء واحد، ومفيش كتابة مباشرة ---------- */
  rpcHandler = async function () { return { data: { dispatch_id: 555, reused: false, closed_relations: 0 }, error: null }; };
  await openAndConfirm(901, 199);
  assert.equal(RPC_CALLS.length, 1, "نداء واحد للإنزال");
  assert.equal(RPC_CALLS[0].name, "alfa_error_dispatch", "الدالة الصح");
  assert.equal(RPC_CALLS[0].args.p_error_id, 901, "سجل الخطأ");
  assert.equal(RPC_CALLS[0].args.p_dispatch.target_branch_code, "199", "الفرع المستهدف");
  assert.equal(RPC_CALLS[0].args.p_dispatch.branch_was_modified, true, "الفرع اتغيّر");
  assert.ok(/^[0-9a-f-]{36}$/.test(RPC_CALLS[0].args.p_idem), "مفتاح العملية UUID");
  assert.equal(DB_INSERTS.filter(function (x) { return x.table === "branch_dispatches"; }).length, 0,
    "مفيش كتابة مباشرة في branch_dispatches");
  assert.equal(globalThis.state.dispatches.length, 1, "سطر إنزال واحد على الشاشة");
  assert.equal(globalThis.state.dispatches[0].id, 555, "بمعرّف السطر اللي القاعدة رجعتها");
  assert.equal(globalThis.state.errors[0].resolved, true, "سجل الخطأ اتقفل");
  assert.ok(TOASTS.some(function (t) { return t.indexOf("تم تحويل الحالة") !== -1; }),
    "رسالة النجاح: " + JSON.stringify(TOASTS));

  /* ---------- ٢) نفس السجل تاني: الزرار مايفتحش، ومفيش نداء ---------- */
  TOASTS.length = 0;
  const callsBefore = RPC_CALLS.length;
  await globalThis.openTransferCaseModal(901);
  assert.equal(RPC_CALLS.length, callsBefore, "مفيش نداء تاني");
  assert.ok(TOASTS.some(function (t) { return t.indexOf("مقفول خلاص") !== -1; }),
    "الرسالة بتقول إن السجل مقفول: " + JSON.stringify(TOASTS));

  /* ---------- ٣) القاعدة قالت reused: مفيش سطر إنزال تاني ---------- */
  globalThis.state = freshState();
  DB_INSERTS.length = 0;
  RPC_CALLS.length = 0;
  TOASTS.length = 0;
  rpcHandler = async function () { return { data: { dispatch_id: 777, reused: true }, error: null }; };
  await openAndConfirm(901, 199);
  assert.equal(DB_INSERTS.filter(function (x) { return x.table === "branch_dispatches"; }).length, 0,
    "مفيش كتابة لما القاعدة قالت السطر موجود");
  assert.equal(globalThis.state.dispatches.length, 0, "مفيش سطر محلي مكرر");
  assert.ok(TOASTS.some(function (t) { return t.indexOf("كان مسجل قبل كده") !== -1; }),
    "الرسالة بتقول إن الإنزال كان مسجل: " + JSON.stringify(TOASTS));

  /* ---------- ٤) الدالة مش موجودة: بيدوّر قبل ما يكتب ---------- */
  globalThis.state = freshState();
  globalThis.state.dispatches = [{
    id: 888, barcode: "197261200001", targetBranchCode: "199", archived: false
  }];
  DB_INSERTS.length = 0;
  RPC_CALLS.length = 0;
  rpcHandler = async function () {
    return { data: null, error: { code: "PGRST202", message: "Could not find the function public.alfa_error_dispatch" } };
  };
  await openAndConfirm(901, 199);
  assert.equal(DB_INSERTS.filter(function (x) { return x.table === "branch_dispatches"; }).length, 0,
    "سطر إنزال مطابق موجود، فمفيش كتابة تانية");
  assert.equal(globalThis.state.dispatches.length, 1, "سطر واحد بس على الشاشة");

  /* ---------- ٥) تغيير الفرع محتاج صلاحية ---------- */
  globalThis.state = freshState();
  DB_INSERTS.length = 0;
  RPC_CALLS.length = 0;
  TOASTS.length = 0;
  hasChangeBranch = false;
  await openAndConfirm(901, 199);
  assert.equal(RPC_CALLS.length, 0, "من غير صلاحية تغيير الفرع مفيش إنزال");
  assert.equal(el("transferCaseIssue").textContent.indexOf("تغيير الفرع") !== -1, true,
    "الرسالة بتشرح الصلاحية الناقصة: " + el("transferCaseIssue").textContent);
  hasChangeBranch = true;

  console.log("PASS dispatch-duplicate: نداء واحد + مفيش سطر إنزال تاني + البحث قبل الكتابة");
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
