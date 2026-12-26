/* اختبار v228 — حالة «تم الإنزال للفرع»
   بيتأكد إن الحالة الجديدة موجودة في كل مكان لازم تظهر فيه، وإن الكود اللي
   حالته كده مش بيتحسب «مفتوح» في أي قايمة.
   الاختبار ده ساكن على الملفات نفسها (مفيش نسخة من المنطق)، والشكل الحقيقي
   للقيد والتريجر اتجرب على PostgreSQL في نفس الباتش. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const STATUS = "dispatched_to_branch";

/* ١) التسمية والشارة */
const defaults = read("js/core/state-defaults.js");
assert.ok(defaults.includes(STATUS + ': { text: "تم الإنزال للفرع", cls: "b-purple" }'),
  "STATUS_LABELS must carry the new status with its Arabic label");
assert.ok(read("app.css").includes(".b-purple"), "the badge colour must exist");

/* ٢) فلتر الحالة في تقرير الباركود */
assert.ok(read("js/reports/report-search.js").includes('"dispatched_to_branch"'),
  "the barcode report status filter must list the new status");

/* ٣) شاشة التنضيف ونافذة تغيير الحالة */
const html = read("index.html");
assert.ok(html.includes('<option value="dispatched_to_branch">تم الإنزال للفرع</option>'),
  "the cleanup screen status filter must list it");
assert.ok(html.includes('<option value="dispatched_to_branch">تم الإنزال للفرع (بيسجلها الإنزال نفسه)</option>'),
  "the status modal must show it so a dispatched code displays its real state");

/* ٤) الإنزال بيحوّل الحالة، والشاشتين بيسيبوا الكود بره القوايم */
assert.ok(read("js/screens/receiving-actions.js").includes("async function markCodeDispatched"),
  "markCodeDispatched must exist");
assert.ok(read("js/screens/receiving-actions.js").includes('status: "dispatched_to_branch"'),
  "the status write must use the new value");
assert.ok(read("js/screens/dispatch-delivery.js").includes("markCodeDispatched"),
  "the dispatch screen must mark the code");
assert.ok(read("js/screens/errors-status-edit.js").includes("markCodeDispatched"),
  "«تم تحويل الحالة» must mark the code the same way");

/* ٥) سطر الحالة في سجل الاستلام */
assert.ok(read("js/screens/receiving-actions.js").includes('case "dispatched_to_branch"'),
  "the receiving log note must have a line for the new status");

/* ٦) السكربتات */
const sql16 = read("docs/sql/16_alfa_dispatched_status.sql");
assert.ok(sql16.includes("transfers_status_check") && sql16.includes("dispatched_to_branch"),
  "script 16 must widen the status check");
assert.ok(sql16.includes("dispatch.create") && sql16.includes("branch_dispatches"),
  "the new status must be gated by dispatch.create + a recorded dispatch");
assert.ok(read("docs/sql/17_dispatched_status_audit_repair.sql").includes("dispatched_but_not_marked"),
  "script 17 must start with a read-only count");

/* ٧) سلوكي: الكود اللي حالته «تم الإنزال للفرع» مش «مفتوح» في الاستثناءات
      (نفس قاعدة v227: القايمة المفتوحة = الكود حالته «مقبول كاستثناء») */
globalThis.window = globalThis;
globalThis.AlfaBoundary = { scope: function () { return function (fn) { return fn; }; } };
globalThis.document = { getElementById: function () { return null; }, addEventListener: function () {}, contains: function () { return false; }, querySelectorAll: function () { return []; } };
globalThis.STATUS_LABELS = {};
globalThis.sameId = function (a, b) { return String(a) === String(b); };
require(path.join(root, "js", "screens", "errors-status-edit.js"));

const exceptionRow = { id: 1, barcode: "722612345", archived: false, createdAt: "2026-12-26T10:00:00Z" };
assert.equal(window.exceptionRowIsOpen(exceptionRow, { status: "dispatched_to_branch" }, ""), false,
  "a dispatched code must not keep an exception row open");
assert.equal(window.exceptionRowIsOpen(exceptionRow, { status: "accepted_exception" }, ""), true,
  "an exception-state code keeps its row open");
assert.equal(window.exceptionRowIsOpen(exceptionRow, { status: "delivered_to_sorting" }, ""), false,
  "a delivered code does not");

console.log("Dispatched status tests OK");
