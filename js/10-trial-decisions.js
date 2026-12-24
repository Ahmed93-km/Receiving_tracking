/* ===== app.js part 10 (from inline <script> #11) ===== */
/* كل قرار مراجعة بيتحفظ على الجهاز بكل بياناته — من غير محتوى تقرير الأسعار */
(function () {
  var KEY = "alfa_decisions";

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  /* v160 — كل قرار كان بيتحفظ بكل الخانات (~470 حرف) والحد 5000، يعني لحد 2.3 ميجا
     من أصل 5 ميجا المتاحة للمتصفح. الخانات الفاضية والمكررة بتتشال، والحد بقى 1200
     قرار (يساوي شغل كام يوم فرع كامل) — القرارات لسه بتفضل على الجهاز بعد التحميل. */
  var CAP = 1200;
  function compact(rec) {
    var out = {};
    Object.keys(rec).forEach(function (k) {
      var v = rec[k];
      if (v === "" || v === null || v === undefined) return;
      if (k === "patientName" && rec.codeName === v) return;
      if (k === "amountTotal" && Number(rec.amountCash || 0) + Number(rec.amountAjel || 0) === Number(v)) return;
      out[k] = v;
    });
    return out;
  }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-CAP).map(compact))); } catch (e) {} }
  function reviewer() {
    try { return (window.state && state.currentUser && state.currentUser.fullName) || "نسخة تجريبية"; } catch (e) { return "نسخة تجريبية"; }
  }
  function todayKey() {
    try { return String(cashTodayKey() || ""); } catch (e) { return ""; }
  }

  function record(code, state, reason) {
    var digits = String(code || "").replace(/\D/g, "");
    if (!digits) return null;
    var info = {}, row = {}, disp = digits;
    try { info = (window.cashByCode ? cashByCode(code) : null) || {}; } catch (e) {}
    try { row = (window.cashRowOf ? cashRowOf(code) : null) || {}; } catch (e) {}
    try { disp = window.cashDisplayCode ? cashDisplayCode(code) : digits; } catch (e) {}
    var branch = String(info.branch || (info.formatted ? String(info.formatted).split("-")[0] : "") || "");
    return {
      id: reviewer() + ":" + todayKey() + ":" + digits,
      code: digits,
      codeDisplay: String(disp || digits),
      codeName: String(info.name || ""),
      patientName: String(info.name || ""),
      payerName: String(info.payer || ""),
      payerCode: String(info.payerId || info.payerCode || ""),
      contract: String(info.contract || ""),
      amountCash: Number(row.cash || 0) || 0,
      amountAjel: Number(row.payer || 0) || 0,
      amountTotal: Number(row.total || 0) || ((Number(row.cash || 0) || 0) + (Number(row.payer || 0) || 0)),
      rowCount: Number(row.rowCount || 1),
      type: Number(row.payer || 0) > 0 ? (Number(row.cash || 0) > 0 ? "نقدي وآجل" : "آجل") : "نقدي",
      branchCode: branch,
      branchName: String(info.branchName || ""),
      day: todayKey(),
      at: new Date().toISOString(),
      reviewer: reviewer(),
      status: state === "rejected" ? "مرفوض" : "مقبول",
      note: state === "rejected" ? String(reason || "").trim() : ""
    };
  }

  function upsert(rec) {
    if (!rec) return;
    var list = load();
    var i = -1;
    for (var k = 0; k < list.length; k++) { if (list[k].id === rec.id) { i = k; break; } }
    if (i >= 0) list[i] = rec; else list.push(rec);
    save(list);
  }

  function hook() {
    if (typeof window.cashDecide !== "function" || window.cashDecide.__rec) return false;
    var orig = window.cashDecide;
    var wrapped = function (code, state, reason) {
      var out = orig.apply(this, arguments);
      try { upsert(record(code, state, reason)); } catch (e) { console.warn("record failed", e); }
      return out;
    };
    wrapped.__rec = true;
    window.cashDecide = wrapped;
    return true;
  }

  /* قرارات موجودة قبل التحديث: تتسجل باللي متاح */
  function backfill() {
    try {
      var d = (window.cashState && cashState.decisions) || {};
      Object.keys(d).forEach(function (code) {
        var x = d[code];
        if (x) upsert(record(code, x.state, x.reason));
      });
    } catch (e) {}
  }

  var n = 0;
  var iv = setInterval(function () {
    if (hook()) { clearInterval(iv); setTimeout(backfill, 3000); }
    else if (++n > 60) clearInterval(iv);
  }, 500);

  window.TrialDecisions = { list: load, record: record };
})();
;
