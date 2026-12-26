/* ===== v217 — العمليات المركبة في معاملة واحدة =====
   التحويل وسجل العلاقات/الاستثناء كانوا بيتكتبوا في كتابتين منفصلتين،
   وكذلك إنزال الخطأ وقفله. الدوال في docs/sql بتعمل الاتنين في معاملة واحدة
   بمفتاح تكرار. الملف ده هو الوسيط: بينادي الدالة، ولو الدالة لسه ما اتعملتش
   في القاعدة بيرجّع علامة واضحة بدل ما يرمي خطأ، والواجهة بتكمل بالطريقة
   القديمة وتقول للمستخدم أنهي سكربت لازم يتشغّل. */
(function (root) {
  'use strict';

  const SCRIPTS = {
    receive: "02_rpc_receive_atomic.sql",
    errorDispatch: "03_rpc_error_dispatch.sql",
    receiveDelivered: "09_alfa_receive_delivered.sql",
    errorsBulkAdd: "10_alfa_errors_bulk_add.sql",
    restoreBackup: "11_alfa_restore_backup.sql",
    lookupImport: "13_alfa_lookup_import.sql"
  };

  const RPCS = {
    receive: "alfa_receive_atomic",
    errorDispatch: "alfa_error_dispatch",
    receiveDelivered: "alfa_receive_delivered",
    errorsBulkAdd: "alfa_errors_bulk_add",
    restoreBackup: "alfa_restore_backup",
    lookupImport: "alfa_lookup_import"
  };

  const unavailable = new Set();

  function isMissingFunction(error) {
    if (!error) return false;
    const code = String(error.code || "");
    const msg = String(error.message || error.details || error);
    return code === "PGRST202" || code === "42883" ||
      /could not find the function|function .* does not exist|schema cache/i.test(msg);
  }

  function scriptOf(name) { return SCRIPTS[name] || ""; }

  function missingText(name) {
    const script = scriptOf(name);
    return "العملية دي محتاجة سكربت قاعدة البيانات " + script +
      " — شغّله مرة واحدة في Supabase SQL Editor. اتحفظت دلوقتي بالطريقة القديمة (خطوتين) لحد ما يتشغّل.";
  }

  function newIdemKey() {
    try {
      if (root.crypto && typeof root.crypto.randomUUID === "function") return root.crypto.randomUUID();
    } catch (e) { /* ignore */ }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  /* v217.1 — المفتاح بيخص العملية المعلقة مش الاستدعاء: لو الطلب فشل أو اتقطع،
     إعادة المحاولة بتاخد نفس المفتاح فيترد عليها بنتيجة العملية الأولى.
     المفتاح محفوظ في localStorage كمان، فبيفضل موجود لو الصفحة اتعملها تحديث
     والعملية لسه معلقة. بيتشال بس لما العملية تنجح. */
  const KEYS = new Map();

  function keyFor(name) {
    if (!name) return newIdemKey();
    if (KEYS.has(name)) return KEYS.get(name);
    let stored = null;
    try { stored = root.localStorage ? root.localStorage.getItem("alfa_idem:" + name) : null; } catch (e) { stored = null; }
    if (stored) { KEYS.set(name, stored); return stored; }
    const fresh = newIdemKey();
    KEYS.set(name, fresh);
    try { if (root.localStorage) root.localStorage.setItem("alfa_idem:" + name, fresh); } catch (e) { /* التخزين ممتلئ: المفتاح هيفضل في الذاكرة بس */ }
    return fresh;
  }

  function clearKey(name) {
    if (!name) return;
    KEYS.delete(name);
    try { if (root.localStorage) root.localStorage.removeItem("alfa_idem:" + name); } catch (e) { /* ignore */ }
  }

  /* يرجّع { ok:true, data } أو { ok:false, missing:true } أو يرمي الخطأ الحقيقي */
  async function call(name, args) {
    if (unavailable.has(name)) return { ok: false, missing: true };
    if (!root.sb || typeof root.sb.rpc !== "function") return { ok: false, missing: true };
    const rpc = RPCS[name];
    if (!rpc) return { ok: false, missing: true };
    let res;
    try {
      res = await root.sb.rpc(rpc, args || {});
    } catch (error) {
      if (isMissingFunction(error)) { unavailable.add(name); return { ok: false, missing: true }; }
      throw error;
    }
    if (res && res.error) {
      if (isMissingFunction(res.error)) { unavailable.add(name); return { ok: false, missing: true }; }
      throw res.error;
    }
    return { ok: true, data: res ? res.data : null };
  }

  root.AlfaAtomic = {
    call: call,
    newIdemKey: newIdemKey,
    keyFor: keyFor,
    clearKey: clearKey,
    missingText: missingText,
    scriptOf: scriptOf,
    isMissingFunction: isMissingFunction
  };
})(window);
