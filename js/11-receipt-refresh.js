/* ===== app.js part 11 (from inline <script> #12) ===== */
/* v145 — ضمان إن السطر يظهر في الجدول بعد الحفظ من غير ريفريش.
   الفورم والسجل بيتحدّثوا في مسار الحفظ نفسه؛ الملف ده شبكة أمان بس:
   لو الحفظ نجح والسطر لسه مش في الذاكرة، بيُعاد التحميل والرسم مرة واحدة. */
(function () {
  var busy = false;
  function digits(v) { return String(v == null ? "" : v).replace(/\D/g, ""); }
  function appState() {
    try { return (typeof state !== "undefined" && state) ? state : null; } catch (e) { return null; }
  }
  function inState(kind, code) {
    try {
      var st = appState() || {};
      if (kind === "transfers") {
        return (st.transfers || []).some(function (t) { return !t.archived && digits(t.barcode) === code; });
      }
      return (st.errors || []).some(function (e) { return digits(e.accN) === code; });
    } catch (e) { return true; }
  }
  function refresh() {
    if (busy) return;
    if (typeof loadEverything !== "function" || typeof renderAll !== "function") return;
    busy = true;
    Promise.resolve()
      .then(function () { return loadEverything(); })
      .then(function () { renderAll(); })
      .catch(function (e) { try { console.warn("v145: reload after save failed", e && e.message); } catch (_) {} })
      .then(function () { setTimeout(function () { busy = false; }, 400); });
  }
  function hook() {
    if (typeof window.dbInsert !== "function" || window.dbInsert.__save145) return false;
    var orig = window.dbInsert;
    var wrapped = async function (table, row) {
      var out = await orig.apply(this, arguments);   /* لو رمى، مفيش أي تحديث */
      try {
        if (table === "transfers") {
          var code = digits(row && (row.barcode_full || row.barcode));
          if (code && !inState("transfers", code)) setTimeout(refresh, 350);
        } else if (table === "transfer_errors") {
          var code2 = digits(row && (row.acc_n || row.barcode));
          if (code2 && !inState("errors", code2)) setTimeout(refresh, 350);
        }
      } catch (e) {}
      return out;
    };
    wrapped.__save145 = true;
    window.dbInsert = wrapped;
    return true;
  }
  var n = 0;
  var iv = setInterval(function () { if (hook()) clearInterval(iv); else if (++n > 120) clearInterval(iv); }, 400);
})();
;
