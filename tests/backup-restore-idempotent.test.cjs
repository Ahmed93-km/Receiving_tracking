/* اختبار — استعادة نسخة احتياطية كبيرة: المعاملة واحدة، والمحاولة التانية آمنة
   السيناريو الحرج التاني في docs/تجربة-السيناريوهات-الحرجة.md.
   بيحمّل js/core/atomic-writes.js و js/screens/storage-backup-ui.js الحقيقيين
   (ومعاهم js/core/scope-lifecycle.js لدالة قراءة فترة الكود) وبيتأكد من:
     ١) النسخة الكبيرة بتتحوّل لحمولة كاملة: كل سطر في مكانه، والمعرّفات UUID،
        وربط الخطأ والاستثناء بتحويلهم بيفضل صح
     ٢) الاستعادة بتروح لنداء واحد (alfa_restore_backup)، ومفيش كتابة سطر سطر
     ٣) فشل النداء (timeout): مفيش أي كتابة، والرسالة بتقول إن مفيش حاجة اتحفظت،
        والمفتاح بيفضل عشان المحاولة التانية ترد عليها القاعدة duplicate
     ٤) بعد النجاح المفتاح بيتشال
     ٥) كلمة التأكيد «استرداد» لازمة، والملف اللي مش نسخة بيترفض
   ملاحظة مسجّلة في التقرير (مش بتتفصل هنا): مفتاح العملية بيتبني من
   selectedRestoreBackup.state.createdAt، والملف بيحط createdAt فوق الـstate،
   فالمفتاح دايمًا «restore:manual» لكل الملفات. الحالة (٤-ب) بتوريك ده.
   NOT CHECKED: دالة alfa_restore_backup نفسها على قاعدة حقيقية (التجربة اليدوية). */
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
  activeElement: null, readyState: "complete"
};
const store = {};
globalThis.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; }
};

/* ---------- حالة البرنامج ---------- */
globalThis.state = { transfers: [], errors: [], branches: [], lookups: { contracts: [], mistakes: [] } };
globalThis.BRANCHES = [{ code: 197, name: "الفرع 197" }];
globalThis.lookupIds = { contracts: {}, mistakes: {}, relationsReps: {}, authorities: {} };
globalThis.lookupSpec = function (type, value) { return { table: "ui_lookup_lists", row: { list_type: type, item_value: value } }; };
globalThis.ROLE_LABELS = { admin: "مدير النظام (Admin)", supervisor: "مشرف مراجعة", reviewer: "مراجع استقبال", relations: "مسؤول علاقات عامة" };
/* نفس الجداول اللي في ARCHIVE_UI_POLICY في js/screens/receiving-actions.js */
globalThis.ARCHIVE_UI_POLICY = {
  transfers: { table: "transfers" },
  errors: { table: "transfer_errors" },
  dispatches: { table: "branch_dispatches" },
  exceptions: { table: "transfer_exceptions" }
};
globalThis.cleanArchiveReason = function (r) { return String(r || "").trim(); };

const TOASTS = [];
globalThis.showToast = function (t) { TOASTS.push(String(t)); };
globalThis.requirePerm = function () { return true; };
globalThis.loadEverything = async function () {};
globalThis.populateSelects = function () {};
globalThis.renderAll = function () {};
globalThis.loadStorageStats = function () {};
globalThis.addAuditLog = function () {};
globalThis.enqueueWrite = function (label, fn) { return fn(); };
globalThis.getCurrentUser = function () { return { id: "11111111-1111-4111-8111-111111111111", fullName: "أحمد" }; };
globalThis.nowIso = function () { return "2026-12-26T12:00:00.000Z"; };
globalThis.formatTimestamp = function () { return "26/12/2026 14:00"; };
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
let uuidSeq = 0;
globalThis.uuid = function () {
  uuidSeq++;
  return "00000000-0000-4000-8000-" + String(uuidSeq).padStart(12, "0");
};

const INSERT_MANY = [];
globalThis.dbInsertMany = async function (table, rows) { INSERT_MANY.push({ table: table, rows: rows }); return { ok: true }; };
globalThis.dbInsert = async function (table, row) { INSERT_MANY.push({ table: table, rows: [row] }); return row; };
globalThis.dbUpdate = async function () { return {}; };

const RPC_CALLS = [];
let rpcHandler = null;
globalThis.sb = {
  rpc: async function (name, args) {
    RPC_CALLS.push({ name: name, args: args });
    return rpcHandler(name, args);
  },
  from: function () {
    const chain = {
      select: function () { return chain; }, update: function () { return chain; },
      in: async function () { return { data: [], error: null }; }, eq: function () { return chain; }
    };
    return chain;
  }
};

require(path.join(__dirname, "..", "js", "core", "scope-lifecycle.js"));
assert.equal(typeof globalThis.backupBarcodePeriod, "function", "دالة فترة الكود محمّلة من الملف الحقيقي");
/* الملف ده بيعرّف addAuditLog بنسخته اللي بتكتب في القاعدة؛ الاختبار مش محتاج الكتابة دي */
globalThis.addAuditLog = function () {};
globalThis.enqueueWrite = function (label, fn) { return fn(); };
require(path.join(__dirname, "..", "js", "core", "atomic-writes.js"));
require(path.join(__dirname, "..", "js", "screens", "storage-backup-ui.js"));

/* ---------- نسخة احتياطية كبيرة: ١٢٠٠ تحويل و٣٠٠ خطأ و٤٠ استثناء ---------- */
function bigBackup(createdAt) {
  const transfers = [], errors = [], exceptions = [];
  for (let i = 1; i <= 1200; i++) {
    transfers.push({
      id: "t" + i, barcode: "1972612" + String(i).padStart(5, "0"), method: "barcode",
      branchCode: 197, branchName: "الفرع 197", codeYear: 26, codeMonth: 12,
      seq: String(i).padStart(5, "0"), status: "delivered_to_sorting",
      receivedBy: "u1", createdAt: "2026-12-20T08:00:00.000Z", archived: false
    });
  }
  for (let i = 1; i <= 300; i++) {
    errors.push({
      id: "e" + i, transferId: "t" + i, branchCode: 197, branch: "الفرع 197",
      accN: "1972612" + String(i).padStart(5, "0"), mistake: "مبلغ غير مطابق",
      createdBy: "u1", createdAt: "2026-12-20T09:00:00.000Z", resolved: false, archived: false
    });
  }
  for (let i = 1; i <= 40; i++) {
    exceptions.push({
      id: "x" + i, transferId: "t" + i, barcode: "1972612" + String(i).padStart(5, "0"),
      branchName: "الفرع 197", grantedBy: "د. سامي", approvedBy: "u1",
      createdAt: "2026-12-20T10:00:00.000Z", archived: false
    });
  }
  return {
    app: "TransferManagement", version: 1, createdAt: createdAt,
    state: {
      transfers: transfers, users: [{ id: "u1", fullName: "أحمد" }],
      errors: errors, relationsCases: [], exceptions: exceptions,
      dispatches: [], lifecycle: [], auditLogs: [], lookups: {}, branches: []
    }
  };
}

function fakeFile(name, data) {
  return { name: name, text: async function () { return JSON.stringify(data); } };
}

(async function () {
  assert.equal(typeof globalThis.chooseRestoreBackup, "function", "chooseRestoreBackup موجودة");
  assert.equal(typeof globalThis.restoreFullBackup, "function", "restoreFullBackup موجودة");
  globalThis.prompt = function () { return "استرداد"; };

  /* ---------- ١) النسخة الكبيرة بتتحوّل لحمولة كاملة في نداء واحد ---------- */
  const backup = bigBackup("2026-12-26T10:00:00.000Z");
  await globalThis.chooseRestoreBackup(fakeFile("backup-2026-12-26.json", backup));
  assert.ok(el("backupFileInfo").textContent.indexOf("تم اختيار") !== -1, "الملف اتقبل");

  rpcHandler = async function (name, args) {
    return { data: { inserted: (args.p_payload.transfers || []).length, duplicate: false }, error: null };
  };
  await globalThis.restoreFullBackup();

  assert.equal(RPC_CALLS.length, 1, "نداء واحد للاستعادة");
  assert.equal(RPC_CALLS[0].name, "alfa_restore_backup", "الدالة الصح");
  const payload = RPC_CALLS[0].args.p_payload;
  assert.equal(payload.transfers.length, 1200, "١٢٠٠ تحويل");
  assert.equal(payload.transfer_errors.length, 300, "٣٠٠ خطأ");
  assert.equal(payload.transfer_exceptions.length, 40, "٤٠ استثناء");
  assert.ok(/^[0-9a-f-]{36}$/.test(payload.transfers[0].id), "معرّف التحويل UUID");
  assert.equal(payload.transfer_errors[0].transfer_id, payload.transfers[0].id,
    "الخطأ مربوط بالتحويل اللي اتحوّل لنفس المعرّف");
  assert.equal(payload.transfer_exceptions[0].transfer_id, payload.transfers[0].id, "الاستثناء كذلك");
  assert.equal(payload.transfers[0].code_year, 2026, "سنة الكود من بيانات السطر");
  assert.equal(INSERT_MANY.length, 0, "مفيش كتابة سطر سطر لما المعاملة نجحت");
  assert.ok(el("backupFileInfo").textContent.indexOf("1200") !== -1,
    "الرسالة بتقول عدد السجلات: " + el("backupFileInfo").textContent);

  /* ---------- ٢) فشل النداء (timeout): مفيش كتابة، والمفتاح بيفضل ---------- */
  RPC_CALLS.length = 0;
  INSERT_MANY.length = 0;
  await globalThis.chooseRestoreBackup(fakeFile("backup-2026-12-26.json", backup));
  rpcHandler = async function () { throw new Error("canceling statement due to statement timeout"); };
  await globalThis.restoreFullBackup();
  assert.equal(INSERT_MANY.length, 0, "فشل المعاملة مابيعملش كتابة سطر سطر");
  assert.ok(el("backupFileInfo").textContent.indexOf("مفيش أي حاجة اتحفظت") !== -1,
    "الرسالة بتقول إن مفيش حاجة اتحفظت: " + el("backupFileInfo").textContent);
  const failedKey = RPC_CALLS[0].args.p_idem;
  assert.ok(/^[0-9a-f-]{36}$/.test(failedKey), "المفتاح UUID: " + failedKey);
  const restoreKeyNames = Object.keys(store);
  assert.equal(restoreKeyNames.length, 1, "مفتاح واحد في التخزين: " + restoreKeyNames.join(","));
  const restoreKeyName = restoreKeyNames[0];
  assert.ok(/^alfa_idem:restore:/.test(restoreKeyName), "اسم العملية بيبدأ بـrestore: " + restoreKeyName);
  assert.equal(store[restoreKeyName], failedKey, "المفتاح فضل في التخزين بعد الفشل");

  /* ---------- ٣) إعادة المحاولة بنفس المفتاح: القاعدة بترد duplicate ---------- */
  RPC_CALLS.length = 0;
  INSERT_MANY.length = 0;
  await globalThis.chooseRestoreBackup(fakeFile("backup-2026-12-26.json", backup));
  rpcHandler = async function (name, args) {
    return { data: { inserted: 0, duplicate: true }, error: null };
  };
  await globalThis.restoreFullBackup();
  assert.equal(RPC_CALLS.length, 1, "المحاولة التانية اترمت");
  assert.equal(RPC_CALLS[0].args.p_idem, failedKey,
    "نفس مفتاح العملية، فالقاعدة بترد duplicate بدل ما تضيف السجلات تاني");
  assert.equal(INSERT_MANY.length, 0, "مفيش أي كتابة بعد رد duplicate");

  /* ---------- ٤) بعد النجاح المفتاح بيتشال ---------- */
  assert.equal(store[restoreKeyName], undefined, "المفتاح بيتشال بعد النجاح");

  /* ---------- ٤-ب) ملف تاني (تاريخ مختلف) = نفس اسم العملية ----------
     المفتاح بيتبني من state.createdAt، والملف بيحط createdAt فوق الـstate،
     فكل الملفات بتشترك في «restore:manual». مسجّل في التقرير. */
  RPC_CALLS.length = 0;
  const other = bigBackup("2026-12-25T10:00:00.000Z");
  await globalThis.chooseRestoreBackup(fakeFile("backup-2026-12-25.json", other));
  rpcHandler = async function () { throw new Error("network down"); };
  await globalThis.restoreFullBackup();
  const otherKeyNames = Object.keys(store);
  assert.equal(otherKeyNames.length, 1, "مفتاح واحد برضه: " + otherKeyNames.join(","));
  assert.notEqual(otherKeyNames[0], restoreKeyName, "v239 (تكملة ٤): ملف تاني = اسم عملية تاني");
  assert.equal(store[otherKeyNames[0]], RPC_CALLS[0].args.p_idem, "والمفتاح بتاع المحاولة دي");

  /* ---------- ٥) كلمة التأكيد لازمة ---------- */
  RPC_CALLS.length = 0;
  Object.keys(store).forEach(function (k) { delete store[k]; });
  await globalThis.chooseRestoreBackup(fakeFile("backup-2026-12-26.json", backup));
  globalThis.prompt = function () { return "استعادة"; };
  await globalThis.restoreFullBackup();
  assert.equal(RPC_CALLS.length, 0, "من غير كلمة «استرداد» مفيش استعادة");

  /* ---------- ٦) ملف مش نسخة → مرفوض ---------- */
  globalThis.prompt = function () { return "استرداد"; };
  await globalThis.chooseRestoreBackup(fakeFile("not-a-backup.json", { hello: "world" }));
  RPC_CALLS.length = 0;
  await globalThis.restoreFullBackup();
  assert.equal(RPC_CALLS.length, 0, "ملف مش نسخة مايتستعادش");

  console.log("PASS backup-restore-idempotent: ١٢٠٠ سطر في معاملة واحدة + نفس المفتاح بعد الفشل + مفيش كتابة سطر سطر");
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
