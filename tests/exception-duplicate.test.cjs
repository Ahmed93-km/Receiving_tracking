/* اختبار v233 — منع تكرار سطر الاستثناء لنفس الكود
   المشكلة: نفس الكود اتسجل ٣ مرات في سجل الاستثناءات وكلهم مفتوحين، لأن
   البرنامج كان بيسمح بقبول الكود كاستثناء تاني وهو لسه استثناء مفتوح.
   الاختبار ده بيحمّل js/screens/receiving-actions.js الحقيقي وبيتأكد من:
     ١) كود ليه سطر استثناء مفتوح وتحويله لسه accepted_exception → ممنوع
     ٢) كود اتقفل استثناءه (التحويل اتحرك) → مسموح
     ٣) سطر استثناء مالوش تحويل → بيمنع كمان (أأمن)
     ٤) الرسالة بتقول الكود ومانح الاستثناء والتاريخ، وبتقترح تعديل السطر الموجود
     ٥) لو القاعدة ما رجعتش رد، بنرفض بدل ما نسمح بتكرار محتمل
     ٦) المسارات التلاتة (استلام / من سطر خطأ / تعديل حالة) بتسأل قبل الكتابة */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

globalThis.window = globalThis;
globalThis.AlfaBoundary = { scope: function () { return function (fn) { return fn; }; } };

const els = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id: id, innerHTML: "", textContent: "", value: "", hidden: false, checked: false,
      style: {}, dataset: {}, disabled: false,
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
  addEventListener: function () {}, body: { appendChild: function () {}, contains: function () { return true; } },
  activeElement: null, readyState: "complete"
};

globalThis.state = { transfers: [], errors: [], exceptions: [], relationsCases: [], dispatches: [], lifecycle: [] };
globalThis.profileNames = { "u-1": "منى المشرفة" };
globalThis.formatTimestamp = function (v) { return v ? "26/12/2026 14:30" : "-"; };
globalThis.pgErrorText = function (e) { return String((e && e.message) || e || ""); };
globalThis.showToast = function () {};
globalThis.showWriteIssue = function () {};
globalThis.sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };
globalThis.nowIso = function () { return "2026-12-26T12:00:00.000Z"; };
globalThis.escapeHtml = function (v) { return String(v == null ? "" : v); };
globalThis.uuid = function () { return "id-" + Math.random().toString(16).slice(2); };
globalThis.isActiveAdmin = function () { return false; };
globalThis.hasPerm = function () { return true; };
globalThis.getCurrentUser = function () { return { id: "u-1", fullName: "منى المشرفة", active: true }; };

require(path.join(__dirname, "..", "js", "screens", "receiving-actions.js"));

/* قاعدة وهمية: كل جدول بيرجع صفوفه من غير فلترة (الفلترة بتاعت الكود نفسها) */
function fakeSb(tables, failWith) {
  return {
    from: function (table) {
      const chain = {
        select: function () { return chain; },
        eq: function () { return chain; },
        order: function () { return chain; },
        limit: async function () {
          if (failWith) return { data: null, error: failWith };
          return { data: (tables[table] || []), error: null };
        }
      };
      return chain;
    }
  };
}

const OPEN_ROW = {
  id: 501, transfer_id: 77, barcode_full: "27261286455",
  granted_by_name: "د. سامي", approved_by: "u-1",
  approved_at: "2026-12-26T12:30:00.000Z", is_archived: false
};

(async function () {
  /* ---------- ١) سطر مفتوح + التحويل لسه استثناء → ممنوع ---------- */
  globalThis.sb = fakeSb({
    transfer_exceptions: [OPEN_ROW],
    transfers: [{ id: 77, status: "accepted_exception" }]
  });
  const blocked = await globalThis.fetchOpenException("27261286455");
  assert.ok(blocked, "الكود ده لازم يتمنع");
  assert.equal(blocked.barcode, "27261286455");
  assert.equal(blocked.grantedBy, "د. سامي", "مانح الاستثناء");
  assert.equal(blocked.approvedBy, "منى المشرفة", "اللي سجّله");
  assert.equal(blocked.openCount, 1);

  const msg = globalThis.openExceptionMessage(blocked);
  assert.ok(msg.indexOf("مقبول كاستثناء بالفعل") !== -1, "الرسالة بتقول إنه مقبول بالفعل");
  assert.ok(msg.indexOf("27261286455") !== -1, "وفيها الكود");
  assert.ok(msg.indexOf("د. سامي") !== -1, "وفيها مانح الاستثناء");
  assert.ok(msg.indexOf("26/12/2026 14:30") !== -1, "وفيها وقت القبول");
  assert.ok(msg.indexOf("منى المشرفة") !== -1, "وفيها اللي سجّله");
  assert.ok(msg.indexOf("عدّل السطر الموجود") !== -1, "وبتقترح تعديل السطر الموجود");

  /* ---------- ٢) الاستثناء اتقفل (التحويل اتحرك) → مسموح ---------- */
  globalThis.sb = fakeSb({
    transfer_exceptions: [OPEN_ROW],
    transfers: [{ id: 77, status: "delivered_to_sorting" }]
  });
  assert.equal(await globalThis.fetchOpenException("27261286455"), null,
    "سطر مفتوح لكن التحويل اتحرك: مفيش منع");

  /* ---------- ٣) مفيش سطور مفتوحة → مسموح ---------- */
  globalThis.sb = fakeSb({ transfer_exceptions: [], transfers: [] });
  assert.equal(await globalThis.fetchOpenException("27261286455"), null);

  /* ---------- ٤) سطر مفتوح مالوش تحويل → بيمنع ---------- */
  globalThis.sb = fakeSb({
    transfer_exceptions: [Object.assign({}, OPEN_ROW, { transfer_id: null })],
    transfers: []
  });
  const orphan = await globalThis.fetchOpenException("27261286455");
  assert.ok(orphan, "سطر استثناء مالوش تحويل بيمنع كمان");

  /* ---------- ٥) أكتر من سطر مفتوح → الرسالة بتقول العدد ---------- */
  globalThis.sb = fakeSb({
    transfer_exceptions: [OPEN_ROW, Object.assign({}, OPEN_ROW, { id: 502, granted_by_name: "د. هدى" })],
    transfers: [{ id: 77, status: "accepted_exception" }]
  });
  const many = await globalThis.fetchOpenException("27261286455");
  assert.equal(many.openCount, 2);
  assert.ok(globalThis.openExceptionMessage(many).indexOf("2 سطور مفتوحة") !== -1,
    "الرسالة بتنبّه إن فيه أكتر من سطر مفتوح");

  /* ---------- ٦) القاعدة ما رجعتش رد → استثناء (المسار بيرفض) ---------- */
  globalThis.sb = fakeSb({}, { message: "network down" });
  await assert.rejects(function () { return globalThis.fetchOpenException("27261286455"); },
    { message: /network down/ }, "فشل القراءة لازم يظهر كاستثناء عشان المسار يرفض");

  /* ---------- ٧) المسارات التلاتة بتسأل قبل الكتابة ---------- */
  const src = fs.readFileSync(path.join(__dirname, "..", "js", "screens", "receiving-actions.js"), "utf8");
  const calls = (src.match(/fetchOpenException\(/g) || []).length;
  assert.ok(calls >= 4, "الدالة معرّفة + ٣ مسارات بتناديها (لقينا " + calls + ")");
  assert.ok(/status === "accepted_exception"\) \{\s*let openExc = null;/.test(src),
    "مسار الاستلام بيسأل قبل الكتابة");
  assert.ok(/if \(nextStatus === "accepted_exception"\) \{\s*let openExc = null;/.test(src),
    "مسار تغيير الحالة بيسأل قبل الكتابة");
  assert.ok(/fetchOpenException\(err\.accN\)/.test(src),
    "مسار «من سطر خطأ» بيسأل قبل الكتابة");

  console.log("PASS exception-duplicate: المنع + الرسالة + المسارات التلاتة");
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
