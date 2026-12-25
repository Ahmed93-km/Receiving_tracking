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
    errorDispatch: "03_rpc_error_dispatch.sql"
  };

  const RPCS = {
    receive: "alfa_receive_atomic",
    errorDispatch: "alfa_error_dispatch"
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
    missingText: missingText,
    scriptOf: scriptOf,
    isMissingFunction: isMissingFunction
  };
})(window);
