/* اختبار v233 — السطور المؤرشفة لوحدها (orphan) في شاشة الأرشيف
   المشكلة: سطور اتعملت أرشيف لوحدها كانت بتتعرض «سطر من غير كود مؤرشف»
   ومن غير أي إجراء، والمستخدم مش عارف يتصرف فيها.
   الاختبار ده بيحمّل data-loading.js و admin-perms.js و admin-panel.js
   الحقيقيين وبيتأكد من:
     ١) السطر الأورفان بيتعرض بكوده الحقيقي (acc_n / barcode) مش بوصف
     ٢) لو الكود نفسه مش موجود، بتظهر ملاحظة قصيرة واضحة
     ٣) عليه زرار حذف (بنفس نافذة التأكيد) و«إخراج من الأرشيف» مقفول عليه
     ٤) بيدخل في التحديد المتعدد زي أي سجل
     ٥) حذفه بيتم بتأكيد واحد وبيشيله من الجدول */
const assert = require("node:assert/strict");
const path = require("node:path");

globalThis.window = globalThis;
globalThis.AlfaBoundary = { scope: function () { return function (fn) { return fn; }; } };
globalThis.addEventListener = function () {};

const els = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id: id, innerHTML: "", textContent: "", value: "", hidden: false, checked: false,
      disabled: false, indeterminate: false, style: {}, dataset: {}, className: "",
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
  activeElement: null, readyState: "complete"
};

/* ---------- حالة فيها سطرين مؤرشفين لوحدهم ---------- */
globalThis.STATUS_LABELS = { pending_error: { text: "معلق خطأ" } };
globalThis.state = {
  transfers: [], errors: [], relationsCases: [], dispatches: [], lifecycle: [], users: [], auditLogs: [],
  currentUser: { id: "u1", fullName: "مدير", role: "admin", active: true },
  archivedItems: [],
  errors: [
    { id: 901, accN: "27261286455", branchCode: 27, branchName: "فرع 27", archived: true,
      archiveReason: "قديم", archivedByName: "أحمد", archivedAtText: "26/12/2026 10:00", archivedAt: "2026-12-26T08:00:00.000Z" },
    { id: 902, accN: "", branchCode: 27, branchName: "فرع 27", archived: true,
      archiveReason: "قديم", archivedByName: "أحمد", archivedAtText: "25/12/2026 09:00", archivedAt: "2026-12-25T07:00:00.000Z" }
  ],
  exceptions: [
    { id: 903, barcode: "27261286456", archived: true, archiveReason: "مكرر", archivedByName: "منى",
      archivedAtText: "24/12/2026 12:00", archivedAt: "2026-12-24T10:00:00.000Z" }
  ]
};
globalThis.scopeRows = function (list) { return list || []; };
globalThis.codeChildren = function () { return []; };
globalThis.childrenSummary = function () { return ""; };
globalThis.escapeHtml = function (v) { return String(v == null ? "" : v); };
globalThis.sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };
globalThis.isActiveAdmin = function () { return true; };
globalThis.hasPerm = function () { return true; };
globalThis.getCurrentUser = function () { return globalThis.state.currentUser; };
globalThis.showToast = function () {};
globalThis.showWriteIssue = function () {};
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
globalThis.saveState = function () {};
globalThis.renderAll = function () {};
globalThis.addAuditLog = function () {};
globalThis.stateStore = { update: function (label, fn) { if (typeof fn === "function") fn(); } };
globalThis.enqueueWrite = function (label, fn) { return Promise.resolve().then(fn); };
globalThis.__deleted = [];
globalThis.dbDeleteIds = async function (table, ids) { globalThis.__deleted.push({ table: table, ids: ids }); };
globalThis.dbDeleteWhere = async function (table) { globalThis.__deleted.push({ table: table }); };
globalThis.__confirm = null;
globalThis.alfaConfirm = function (o) { globalThis.__confirm = o; return Promise.resolve(true); };
globalThis.formatTimestamp = function (v) { return v ? String(v) : "-"; };
globalThis.uuid = function () { return "id-" + Math.random(); };
globalThis.BRANCHES = [];
globalThis.lookupIds = { mistakes: {}, relationsReps: {}, contracts: {}, authorities: {} };

require(path.join(__dirname, "..", "js", "core", "data-loading.js"));
require(path.join(__dirname, "..", "js", "core", "admin-panel.js"));
require(path.join(__dirname, "..", "js", "core", "admin-perms.js"));

/* الملفات دي بتعرّف hasPerm/isActiveAdmin بنسختها؛ بنرجّع النسخة المبسّطة بتاعتنا */
globalThis.hasPerm = function () { return true; };
globalThis.isActiveAdmin = function () { return true; };
globalThis.getCurrentUser = function () { return globalThis.state.currentUser; };

globalThis.state.archivedItems = globalThis.buildArchiveList();

/* ---------- ١) القايمة بتطلّع الكود الحقيقي ---------- */
const withCode = globalThis.state.archivedItems.find(function (a) { return a.rawId === 901; });
const noCode = globalThis.state.archivedItems.find(function (a) { return a.rawId === 902; });
const exc = globalThis.state.archivedItems.find(function (a) { return a.rawId === 903; });
assert.ok(withCode, "سطر الخطأ المؤرشف ظهر في القايمة");
assert.equal(withCode.ref, "27261286455", "بيتعرض بكوده الحقيقي");
assert.equal(withCode.orphan, true);
assert.equal(withCode.codeMissing, false);
assert.equal(withCode.kind, "خطأ", "النوع اسمه بس، مش «سطر من غير كود مؤرشف»");
assert.ok(/من غير كود مؤرشف/.test(withCode.note), "والملاحظة تحت الكود");
assert.ok(exc && exc.ref === "27261286456", "سطر الاستثناء بيتعرض بكوده كمان");
assert.equal(noCode.ref, "—", "سطر مالوش كود: شرطة");
assert.equal(noCode.codeMissing, true);
assert.ok(/مالوش كود مسجل/.test(noCode.note), "وملاحظة قصيرة توضح السبب");

/* ---------- ٢) الجدول المرسوم ---------- */
globalThis.renderArchiveTable();
const html = el("archiveTableBody").innerHTML;
assert.ok(html.indexOf("27261286455") !== -1, "الكود ظاهر في الجدول");
assert.ok(html.indexOf("27261286456") !== -1, "وكود الاستثناء");
assert.equal(html.indexOf("بيتصحح بسكربت المطابقة"), -1, "مفيش «بيتصحح بسكربت المطابقة» بدل الإجراءات");
assert.ok(/data-onclick="deleteArchived\(\d+\)"/.test(html), "فيه زرار حذف");
assert.ok(/data-onchange="archiveTogglePick\(this\)"/.test(html), "وفيه خانة تحديد");
/* «إخراج من الأرشيف» موجود بس مقفول على الأورفان */
const rows = html.split("</tr>");
const orphanRow = rows.find(function (r) { return r.indexOf("27261286455") !== -1; });
assert.ok(orphanRow.indexOf("restoreArchived") !== -1, "زرار الإخراج من الأرشيف موجود");
assert.ok(/data-onclick="restoreArchived\(\d+\)" disabled/.test(orphanRow), "ومقفول على السطر الأورفان");

/* ---------- ٣) بيتحدد ويتحذف بتأكيد واحد ---------- */
const idx = globalThis.state.archivedItems.indexOf(withCode);
globalThis.archiveTogglePick({ checked: true, dataset: { archiveKey: globalThis.archiveKeyOf(withCode) } });
assert.deepEqual(globalThis.archivePickedKeys(), ["transfer_errors:901"], "السطر الأورفان بيتحدد");
/* إعادة الرسم لازم تحافظ على علامة التحديد */
globalThis.renderArchiveTable();
const afterRerender = el("archiveTableBody").innerHTML.split("</tr>").find(function (r) { return r.indexOf("27261286455") !== -1; });
assert.ok(/data-archive-key="transfer_errors:901"[^>]*checked/.test(afterRerender), "العلامة بتفضل بعد إعادة رسم الجدول");

(async function () {
  await globalThis.deleteArchived(idx);
  assert.ok(globalThis.__confirm, "نافذة التأكيد اتفتحت");
  assert.ok(globalThis.__confirm.text.indexOf("27261286455") !== -1, "وفيها الكود");
  assert.ok(globalThis.__confirm.text.indexOf("نهائي") !== -1, "وبتقول إن الحذف نهائي");
  assert.ok(globalThis.__deleted.some(function (d) { return d.table === "transfer_errors"; }),
    "اتحذف من جدول الأخطاء");
  assert.equal(globalThis.state.archivedItems.some(function (a) { return a.rawId === 901; }), false,
    "واختفى من قايمة الأرشيف");
  console.log("PASS archive-orphan: الكود الحقيقي + حذف بتأكيد واحد + إخراج مقفول");
})().catch(function (e) { console.error(e); process.exit(1); });
