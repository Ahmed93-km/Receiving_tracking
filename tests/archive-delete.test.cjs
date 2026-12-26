/* اختبار v233 — حذف نهائي من الأرشيف بتأكيد واحد + تحديد متعدد
   بيحمّل js/core/admin-panel.js الحقيقي على window مزيّف وبيتأكد من:
     ١) تأكيد واحد بس (موافق/إلغاء) — مفيش كتابة كلمة «حذف» ولا prompt
     ٢) إلغاء = مفيش أي حذف ولا تغيير في الحالة
     ٣) موافق = الحذف بيتم فعلاً (كل الجداول المرتبطة للكود)
     ٤) تحديد ٣ سجلات → نافذة واحدة فيها العدد والأكواد → حذفهم مرة واحدة
     ٥) سجل واحد مش مسموح في المحدد → العملية كلها بتتلغي وبيتسمّى
     ٦) «تحديد الكل» بياخد المسموح المعروض بس، والتحديد مابيتأثرش بالترتيب
     ٧) نافذة التأكيد: Enter = موافق، Esc = إلغاء، التركيز على موافق */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

globalThis.window = globalThis;
globalThis.AlfaBoundary = { scope: function () { return function (fn) { return fn; }; } };

/* ---------- DOM مزيّف ---------- */
const els = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id: id, innerHTML: "", textContent: "", value: "", hidden: false, checked: false,
      disabled: false, style: {}, dataset: {}, indeterminate: false, className: "",
      classList: { add: function () {}, remove: function () {}, contains: function () { return false; } },
      addEventListener: function () {}, setAttribute: function () {}, focus: function () {},
      querySelectorAll: function () { return []; }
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

/* ---------- حالة ومسجلات ---------- */
globalThis.__deletes = [];
globalThis.__toasts = [];
globalThis.__audit = [];
globalThis.__confirmCalls = [];
globalThis.__confirmAnswer = true;

globalThis.state = {
  transfers: [], errors: [], exceptions: [], relationsCases: [], dispatches: [], lifecycle: [],
  archivedItems: []
};
globalThis.stateStore = { update: function (label, fn) { if (typeof fn === "function") fn(); } };
globalThis.isActiveAdmin = function () { return true; };
globalThis.hasPerm = function () { return true; };
globalThis.showToast = function (t) { globalThis.__toasts.push(String(t)); };
globalThis.showWriteIssue = function () {};
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
globalThis.sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };
globalThis.addAuditLog = function (screen, action, code, branch) { globalThis.__audit.push({ screen: screen, action: action, code: code, branch: branch }); };
globalThis.saveState = function () {};
globalThis.renderAll = function () {};
globalThis.renderAdminPanels = function () {};
globalThis.buildArchiveList = function () { return globalThis.state.archivedItems.slice(); };
globalThis.enqueueWrite = function (label, fn) { return Promise.resolve().then(fn); };
globalThis.dbDeleteWhere = async function (table, col, values) { globalThis.__deletes.push({ kind: "where", table: table, col: col, values: values }); };
globalThis.dbDeleteIds = async function (table, ids) { globalThis.__deletes.push({ kind: "ids", table: table, ids: ids }); };
globalThis.escapeHtml = function (v) { return String(v == null ? "" : v); };
globalThis.uuid = function () { return "id-" + Math.random().toString(16).slice(2); };
globalThis.alfaConfirm = function (options) {
  globalThis.__confirmCalls.push(options || {});
  return Promise.resolve(globalThis.__confirmAnswer);
};

require(path.join(__dirname, "..", "js", "core", "admin-panel.js"));

function reset() {
  globalThis.__deletes = [];
  globalThis.__toasts = [];
  globalThis.__audit = [];
  globalThis.__confirmCalls = [];
  globalThis.__confirmAnswer = true;
  globalThis.archiveClearPicked();
}
function entry(over) {
  return Object.assign({
    table: "transfers", kind: "كود", ref: "27261286455", reason: "قديم",
    by: "أحمد", at: "26/12/2026 10:00", atIso: "2026-12-26T08:00:00.000Z",
    rawId: 77, withRows: "خطأ + إنزال"
  }, over || {});
}

(async function () {
  /* ---------- ١) مفتاح التحديد ثابت مهما كان الترتيب ---------- */
  const a = entry({ ref: "111", rawId: 1 });
  const b = entry({ ref: "222", rawId: 2 });
  assert.equal(globalThis.archiveKeyOf(a), "transfers:1");
  assert.equal(globalThis.archiveKeyOf(b), "transfers:2");
  assert.equal(globalThis.archiveKeyOf(a), globalThis.archiveKeyOf(entry({ ref: "111", rawId: 1 })),
    "نفس السجل = نفس المفتاح مهما كان ترتيبه في القايمة");

  /* ---------- ٢) مين ينفع يتحدد ---------- */
  assert.equal(globalThis.archiveCanDelete(a), true, "سجل عادي بصلاحية = ينفع");
  assert.equal(globalThis.archiveCanDelete(entry({ orphan: true })), true, "السطر المؤرشف لوحده بيتحذف (v233)");
  assert.equal(globalThis.archiveCanDelete(entry({ rawId: null })), false, "سجل من غير معرّف = ماينفعش");
  globalThis.isActiveAdmin = function () { return false; };
  globalThis.hasPerm = function (k) { return k === "archive.restore"; };
  assert.equal(globalThis.archiveCanDelete(a), false, "من غير archive.delete ماينفعش");
  globalThis.isActiveAdmin = function () { return true; };
  globalThis.hasPerm = function () { return true; };

  /* ---------- ٣) إلغاء النافذة = مفيش حذف ---------- */
  reset();
  globalThis.state.archivedItems = [a, b];
  globalThis.__confirmAnswer = false;
  await globalThis.deleteArchived(0);
  assert.equal(globalThis.__confirmCalls.length, 1, "نافذة تأكيد واحدة");
  assert.equal(globalThis.__deletes.length, 0, "الإلغاء مابيحذفش حاجة");
  assert.equal(globalThis.state.archivedItems.length, 2, "والسجلات زي ما هي");
  assert.ok(globalThis.__confirmCalls[0].text.indexOf("نهائي") !== -1, "النافذة بتقول إن الحذف نهائي");
  assert.ok(globalThis.__confirmCalls[0].text.indexOf("111") !== -1, "وفيها كود السجل");
  assert.ok(globalThis.__confirmCalls[0].text.indexOf("مش هينفع يترجع") !== -1, "وبتقول إنه مش هيرجع");

  /* ---------- ٤) موافق = حذف فعلي للكود مع سطوره ---------- */
  reset();
  globalThis.state.archivedItems = [a];
  await globalThis.deleteArchived(0);
  assert.equal(globalThis.__confirmCalls.length, 1);
  const tables = globalThis.__deletes.filter(function (d) { return d.kind === "where"; }).map(function (d) { return d.table; });
  assert.ok(tables.indexOf("transfer_errors") !== -1, "حذف سطور الأخطاء");
  assert.ok(tables.indexOf("transfer_exceptions") !== -1, "حذف سطور الاستثناءات");
  assert.ok(globalThis.__deletes.some(function (d) { return d.kind === "ids" && d.table === "transfers"; }), "حذف التحويل نفسه");
  assert.equal(globalThis.__audit.length, 1, "حركة في سجل النشاط");
  assert.ok(globalThis.__toasts.some(function (t) { return t.indexOf("اتحذف") !== -1; }), "رسالة نجاح");

  /* ---------- ٥) تحديد ٣ وحذفهم بنافذة واحدة ---------- */
  reset();
  const three = [entry({ ref: "A1", rawId: 11 }), entry({ ref: "A2", rawId: 12 }), entry({ ref: "A3", rawId: 13 })];
  globalThis.state.archivedItems = three;
  three.forEach(function (e) { globalThis.archiveTogglePick({ checked: true, dataset: { archiveKey: globalThis.archiveKeyOf(e) } }); });
  assert.deepEqual(globalThis.archivePickedKeys().sort(), ["transfers:11", "transfers:12", "transfers:13"]);
  await globalThis.archiveDeleteSelected();
  assert.equal(globalThis.__confirmCalls.length, 1, "نافذة واحدة للثلاثة");
  assert.ok(globalThis.__confirmCalls[0].text.indexOf("3 سجل") !== -1, "النافذة بتقول العدد");
  assert.ok(globalThis.__confirmCalls[0].text.indexOf("A1") !== -1 && globalThis.__confirmCalls[0].text.indexOf("A3") !== -1,
    "وفيها الأكواد");
  assert.equal(globalThis.__deletes.filter(function (d) { return d.kind === "ids"; }).length, 3, "اتحذفوا التلاتة");
  assert.equal(globalThis.archivePickedKeys().length, 0, "التحديد اتفضّى بعد الحذف");

  /* ---------- ٦) إلغاء الحذف الجماعي ---------- */
  reset();
  globalThis.state.archivedItems = three;
  three.forEach(function (e) { globalThis.archiveTogglePick({ checked: true, dataset: { archiveKey: globalThis.archiveKeyOf(e) } }); });
  globalThis.__confirmAnswer = false;
  await globalThis.archiveDeleteSelected();
  assert.equal(globalThis.__deletes.length, 0, "الإلغاء مابيحذفش");
  assert.equal(globalThis.archivePickedKeys().length, 3, "والتحديد بيفضل زي ما هو");

  /* ---------- ٧) سجل واحد مش مسموح = العملية كلها تتلغي ---------- */
  reset();
  const bad = entry({ ref: "BADID", rawId: null });
  globalThis.state.archivedItems = [three[0], bad];
  globalThis.archiveTogglePick({ checked: true, dataset: { archiveKey: globalThis.archiveKeyOf(three[0]) } });
  globalThis.archiveTogglePick({ checked: true, dataset: { archiveKey: globalThis.archiveKeyOf(bad) } });
  await globalThis.archiveDeleteSelected();
  assert.equal(globalThis.__confirmCalls.length, 0, "مفيش نافذة تأكيد");
  assert.equal(globalThis.__deletes.length, 0, "ومفيش أي حذف");
  assert.ok(globalThis.__toasts.some(function (t) { return t.indexOf("BADID") !== -1; }), "وبيقول أنهي سجل مش مسموح");

  /* ---------- ٨) تحديد الكل = المسموح المعروض بس ---------- */
  reset();
  const orphan = entry({ ref: "ORPH", rawId: 99, orphan: true, table: "transfer_errors" });
  globalThis.state.archivedItems = [three[0], orphan, three[1]];
  globalThis.archiveToggleAll({ checked: true });
  assert.deepEqual(globalThis.archivePickedKeys().sort(), ["transfer_errors:99", "transfers:11", "transfers:12"],
    "«تحديد الكل» بياخد السجلات المسموحة المعروضة (بما فيها السطور المؤرشفة لوحدها)");
  globalThis.archiveToggleAll({ checked: false });
  assert.equal(globalThis.archivePickedKeys().length, 0, "وإلغاء التحديد بيفضّي");

  /* ---------- ٩) التحديد بيترتبط بالسجل مش بالترتيب ---------- */
  reset();
  globalThis.state.archivedItems = [three[0], three[1]];
  globalThis.archiveTogglePick({ checked: true, dataset: { archiveKey: globalThis.archiveKeyOf(three[1]) } });
  globalThis.state.archivedItems = [three[1], three[0]];      /* نفس السجلات بترتيب تاني */
  assert.deepEqual(globalThis.archivePickedKeys(), ["transfers:12"], "الترتيب مالوش تأثير");

  /* ---------- ١٠) نافذة التأكيد نفسها ---------- */
  const dlg = fs.readFileSync(path.join(__dirname, "..", "js", "screens", "confirm-dialog.js"), "utf8");
  assert.ok(/e\.key === "Escape"/.test(dlg) && /finish\(false\)/.test(dlg), "Esc = إلغاء");
  assert.ok(/e\.key === "Enter"/.test(dlg) && /finish\(true\)/.test(dlg), "Enter = موافق");
  assert.ok(/ok\.focus\(\)/.test(dlg), "التركيز بيبدأ على موافق");
  const panel = fs.readFileSync(path.join(__dirname, "..", "js", "core", "admin-panel.js"), "utf8");
  assert.equal(/اكتب كلمة حذف/.test(panel), false, "مفيش كتابة كلمة «حذف» في مسار الأرشيف");
  assert.equal(/prompt\("اكتب سبب حذف السجل من الأرشيف/.test(panel), false, "ومفيش خانة سبب في مسار الأرشيف");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.ok(html.indexOf('id="alfaConfirmModal"') !== -1, "النافذة موجودة في الصفحة");
  assert.ok(html.indexOf('id="btnArchiveDeleteSelected"') !== -1, "وزرار حذف المحدد موجود");
  assert.ok(html.indexOf('id="archivePickAll"') !== -1, "وخانة تحديد الكل");

  console.log("PASS archive-delete: تأكيد واحد + تحديد متعدد + إلغاء آمن");
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
