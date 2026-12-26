/* اختبار v230 — سطر الإنزال بيختفي لما حالة الكود تتغيّر بعده
   بيحمّل js/screens/dispatch-delivery.js نفسه (مش نسخة من المنطق) على window مزيّف،
   وبيتأكد من القاعدة على الحالات اللي بتفرق:
     ١) سطر إنزال حالته اتغيّرت بعده من شاشة الاستلام  → بيختفي
     ٢) سطر قديم (قبل v228) والتحويل ما اتغيّرش بعده  → بيفضل ظاهر
     ٣) التحويل حالته dispatched_to_branch (الإنزال نفسه اللي كتبها) → بيفضل ظاهر
     ٤) التحويل مش في الشريحة المحمّلة → بيفضل ظاهر
     ٥) نفس اللحظة أو مفيش وقت → بيفضل ظاهر
   وكمان بيتأكد إن القايمة المرسومة فعلًا (renderDispatchTable) بتحترم القاعدة. */
const assert = require("node:assert/strict");
const path = require("node:path");

/* ---------- window مزيّف ---------- */
globalThis.window = globalThis;
globalThis.AlfaBoundary = { scope: function () { return function (fn) { return fn; }; } };

const els = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id: id, innerHTML: "", textContent: "", hidden: false, checked: true,
      style: {}, dataset: {}, disabled: false,
      setAttribute: function () {}, addEventListener: function () {},
      querySelectorAll: function () { return []; }, focus: function () {}, select: function () {}
    };
  }
  return els[id];
}
globalThis.document = {
  getElementById: function (id) { return el(id); },
  querySelectorAll: function () { return []; },
  addEventListener: function () {},
  activeElement: null
};
globalThis.localStorage = {
  _v: {},
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._v, k) ? this._v[k] : null; },
  setItem: function (k, v) { this._v[k] = String(v); },
  removeItem: function (k) { delete this._v[k]; }
};

globalThis.STATUS_LABELS = {
  delivered_to_sorting: { text: "مستلم صحيح", cls: "b-green" },
  pending_error: { text: "معلق خطأ", cls: "b-red" },
  pending_relations: { text: "معلق علاقات", cls: "b-amber" },
  accepted_exception: { text: "مقبول كاستثناء", cls: "b-blue" },
  cancelled: { text: "ملغي", cls: "b-gray" },
  dispatched_to_branch: { text: "تم الإنزال للفرع", cls: "b-purple" }
};
globalThis.sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };
globalThis.nowIso = function () { return "2026-12-26T15:00:00.000Z"; };
globalThis.nowFormatted = function () { return "now"; };
globalThis.formatTimestamp = function (v) { return v ? String(v) : "-"; };
globalThis.escapeHtml = function (v) { return String(v == null ? "" : v); };
globalThis.formatBranch3 = function (c) { return String(c); };
globalThis.uuid = function () { return "id-" + Math.random().toString(16).slice(2); };
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
globalThis.showToast = function () {};
globalThis.showWriteIssue = function () {};
globalThis.getCurrentUser = function () { return { id: "u1", fullName: "مسؤول الإنزال", active: true }; };
globalThis.hasPerm = function () { return true; };
globalThis.requirePerm = function () { return true; };
globalThis.isActiveAdmin = function () { return false; };
globalThis.scopeRows = function (list) { return list || []; };
globalThis.screenRows = function (list) { return list || []; };
globalThis.canEditSameDay = function () { return false; };
globalThis.canArchiveRow = function () { return true; };
globalThis.BRANCHES = [{ code: 70, name: "الفرع الرئيسي" }, { code: 72, name: "فرع تاني" }];
globalThis.addLifecycleEvent = function () {};
globalThis.addAuditLog = function () {};
globalThis.saveState = function () {};
globalThis.renderAll = function () {};
globalThis.enqueueWrite = function (label, fn) { return fn(); };
globalThis.dbUpdate = async function () { return {}; };
globalThis.dbInsert = async function () { return { id: "x" }; };

/* الحالة: ٤ سطور إنزال + التحويلات المرتبطة */
globalThis.state = {
  dispatches: [
    /* ١) اتنزل، وبعدها حالته اتغيّرت لمعلق علاقات */
    { id: "d1", barcode: "700001", transferId: 1, targetBranchCode: 70, targetBranchName: "الفرع الرئيسي",
      dispatchedBy: "u1", dispatchedByName: "مسؤول", createdAt: "2026-12-26T10:00:00+00:00", archived: false },
    /* ٢) سطر قديم (قبل v228) والتحويل ما اتغيّرش بعده */
    { id: "d2", barcode: "700002", transferId: 2, targetBranchCode: 70, targetBranchName: "الفرع الرئيسي",
      dispatchedBy: "u1", dispatchedByName: "مسؤول", createdAt: "2026-12-26T11:00:00+00:00", archived: false },
    /* ٣) الحالة اللي الإنزال نفسه كتبها */
    { id: "d3", barcode: "700003", transferId: 3, targetBranchCode: 72, targetBranchName: "فرع تاني",
      dispatchedBy: "u1", dispatchedByName: "مسؤول", createdAt: "2026-12-26T12:00:00+00:00", archived: false },
    /* ٤) التحويل مش في الشريحة */
    { id: "d4", barcode: "700004", transferId: 99, targetBranchCode: 70, targetBranchName: "الفرع الرئيسي",
      dispatchedBy: "u1", dispatchedByName: "مسؤول", createdAt: "2026-12-26T12:30:00+00:00", archived: false }
  ],
  transfers: [
    { id: 1, barcode: "700001", status: "pending_relations", updatedAt: "2026-12-26T13:00:00+00:00" },
    { id: 2, barcode: "700002", status: "pending_error", updatedAt: "2026-12-26T09:00:00+00:00" },
    { id: 3, barcode: "700003", status: "dispatched_to_branch", updatedAt: "2026-12-26T12:00:05+00:00" }
  ],
  lifecycle: []
};

/* تحميل الملف نفسه */
require(path.join(__dirname, "..", "js", "screens", "dispatch-delivery.js"));

/* ---------- ١) القاعدة نفسها ---------- */
const stale = globalThis.dispatchRowIsStale;
assert.equal(typeof stale, "function", "dispatchRowIsStale must be exported for the screen and the test");
const byId = function (id) { return globalThis.state.dispatches.find(function (d) { return d.id === id; }); };
const tr = function (id) { return globalThis.state.transfers.find(function (t) { return t.id === id; }); };

assert.equal(stale(byId("d1"), tr(1)), true, "حالة اتغيّرت بعد الإنزال: السطر لازم يختفي");
assert.equal(stale(byId("d2"), tr(2)), false, "سطر قديم والتحويل ما اتغيّرش بعده: بيفضل ظاهر");
assert.equal(stale(byId("d3"), tr(3)), false, "حالة الإنزال نفسه (dispatched_to_branch): بيفضل ظاهر");
assert.equal(stale(byId("d4"), null), false, "التحويل مش في الشريحة: بيفضل ظاهر");

/* ٦) الحالة بقت مستلم صحيح من غير ما updated_at يتحرّك (تريجر العلاقات في القاعدة) */
assert.equal(stale({ id: "w", barcode: "700008", createdAt: "2026-12-26T10:00:00+00:00" },
  { id: 8, status: "delivered_to_sorting", updatedAt: "2026-12-26T09:00:00+00:00" }), true,
  "كود بقى مستلم صحيح وسطر إنزاله لسه ما اتسلّمش: لازم يختفي");
assert.equal(stale({ id: "v", barcode: "700009", createdAt: "2026-12-26T10:00:00+00:00" },
  { id: 9, status: "accepted_exception", updatedAt: "2026-12-26T09:00:00+00:00" }), true,
  "كود بقى مقبول كاستثناء وسطر إنزاله لسه ما اتسلّمش: لازم يختفي");

/* ٥) نفس اللحظة / مفيش وقت */
assert.equal(stale({ id: "x", barcode: "700005", createdAt: "2026-12-26T10:00:00+00:00" },
  { id: 5, status: "pending_error", updatedAt: "2026-12-26T10:00:00+00:00" }), false, "نفس اللحظة: بيفضل ظاهر");
assert.equal(stale({ id: "y", barcode: "700006", createdAt: "" },
  { id: 6, status: "pending_error", updatedAt: "2026-12-26T10:00:00+00:00" }), false, "مفيش وقت إنزال: بيفضل ظاهر");
assert.equal(stale({ id: "z", barcode: "700007", createdAt: "2026-12-26T10:00:00+00:00" },
  { id: 7, status: "pending_error", updatedAt: "" }), false, "مفيش وقت تحديث: بيفضل ظاهر");

/* ---------- ٢) القايمة المرسومة ---------- */
globalThis.renderDispatchTable();
const html = document.getElementById("dispatchTableBody").innerHTML;
assert.ok(html.includes("700002"), "السطر القديم لازم يفضل في القايمة");
assert.ok(html.includes("700003"), "سطر الإنزال الجديد لازم يفضل في القايمة");
assert.ok(html.includes("700004"), "سطر التحويل اللي مش في الشريحة لازم يفضل في القايمة");
assert.equal(html.includes("700001"), false, "السطر اللي حالته اتغيّرت بعده مينفعش يظهر في القايمة");

/* ---------- ٣) سجل التسليم: التسليم هو الحد الفاصل، مابيختفيش ---------- */
globalThis.state.dispatches.forEach(function (d) {
  d.deliveredAt = "2026-12-26T14:00:00+00:00";
  d.deliveredAtText = "26/12/2026 14:00";
  d.deliveredByName = "مسؤول التسليم";
});
delete els["dispatchDeliveredPanel"];
delete els["btnDispatchDelivered"];
globalThis.dispatchDeliveredShown = true;   /* متغيّر عام في receiving-keyboard.js */
/* اللوحة بتترسم من renderDispatchTable عن طريق renderDispatchDeliveredPanel */
globalThis.renderDispatchTable();
const panelHtml = document.getElementById("dispatchDeliveredPanel").innerHTML;
assert.ok(panelHtml.includes("700002"), "سجل التسليم لازم يعرض السطر اللي حالته ما اتغيّرتش");
assert.ok(panelHtml.includes("700001"), "سطر اتسلّم للفرع بيفضل في سجل التسليم حتى لو حالته اتغيّرت بعده");

/* ---------- ٤) الملفات اللي بتحدّث الوقت محليًا ---------- */
const fs = require("node:fs");
const read = function (rel) { return fs.readFileSync(path.join(__dirname, "..", rel), "utf8"); };
assert.ok(read("js/core/data-loading.js").includes("updatedAt: r.updated_at"),
  "mapTransferRow لازم يقرا updated_at");
assert.ok(read("js/screens/receiving-actions.js").includes("item.updatedAt = patch.updated_at"),
  "تغيير الحالة لازم يحدّث الوقت محليًا");
assert.ok(read("js/screens/re-add-panel.js").includes("row.updatedAt = now"),
  "الاستلام التاني لازم يحدّث الوقت محليًا");
assert.ok(read("js/screens/errors-status-edit.js").includes("linked.updatedAt=res.data[0].updated_at"),
  "استلام معلق العلاقات لازم يجيب الوقت من القاعدة");
assert.ok(read("js/screens/suspend-confirm.js").includes("linked.updatedAt = res.data[0].updated_at"),
  "قراءة الحالة من القاعدة لازم تجيب الوقت كمان");

console.log("PASS dispatch-stale: القاعدة + القايمة + سجل التسليم + تحديث الوقت محليًا");
