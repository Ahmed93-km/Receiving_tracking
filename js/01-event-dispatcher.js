/* ===== app.js part 1 (from inline <script> #1) ===== */
/* مشغّل أوامر الأزرار (بدل onclick المضمّن، لأن كروم بيمنعه في الإكستنشن) */
(function () {
  var EVENTS = ["click", "change", "input"];

  function splitTop(src, sep) {
    var out = [], cur = "", depth = 0, q = null;
    for (var i = 0; i < src.length; i++) {
      var c = src[i];
      if (q) {
        cur += c;
        if (c === "\\") { cur += src[++i] || ""; continue; }
        if (c === q) q = null;
        continue;
      }
      if (c === "'" || c === '"') { q = c; cur += c; continue; }
      if (c === "(" || c === "[" || c === "{") depth++;
      if (c === ")" || c === "]" || c === "}") depth--;
      if (c === sep && depth === 0) { out.push(cur); cur = ""; continue; }
      cur += c;
    }
    out.push(cur);
    return out;
  }

  function evaluate(src, el, ev) {
    var s = String(src || ""), i = 0;
    function ws() { while (i < s.length && /\s/.test(s[i])) i++; }
    function ident() { var st = i; while (i < s.length && /[A-Za-z0-9_$]/.test(s[i])) i++; return s.slice(st, i); }
    function str() {
      var q = s[i++], out = "";
      while (i < s.length && s[i] !== q) {
        if (s[i] === "\\") { i++; var c = s[i++]; out += c === "n" ? "\n" : c; }
        else out += s[i++];
      }
      i++;
      return out;
    }
    function num() { var st = i; if (s[i] === "-") i++; while (i < s.length && /[0-9.]/.test(s[i])) i++; return Number(s.slice(st, i)); }
    function args() {
      var a = [];
      ws();
      if (s[i] === ")") { i++; return a; }
      while (i < s.length) {
        a.push(expr());
        ws();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === ")") { i++; break; }
        break;
      }
      return a;
    }
    function primary() {
      ws();
      var c = s[i];
      if (c === "'" || c === '"') return { v: str() };
      if (/[0-9]/.test(c) || (c === "-" && /[0-9]/.test(s[i + 1]))) return { v: num() };
      if (/[A-Za-z_$]/.test(c)) {
        var id = ident();
        if (id === "true") return { v: true };
        if (id === "false") return { v: false };
        if (id === "null") return { v: null };
        if (id === "undefined") return { v: undefined };
        if (id === "this") return { v: el, base: el };
        if (id === "window") return { v: window, base: window };
        if (id === "document") return { v: document, base: document };
        if (id === "location") return { v: location, base: location };
        if (id === "event") return { v: ev };
        return { v: window[id], base: window };
      }
      throw new Error("تعبير غير معروف: " + s);
    }
    function postfix() {
      var cur = primary();
      for (;;) {
        ws();
        if (s[i] === ".") {
          i++;
          var prop = ident();
          var baseObj = cur.v;
          cur = { v: baseObj == null ? undefined : baseObj[prop], base: baseObj };
          continue;
        }
        if (s[i] === "(") {
          i++;
          var a = args();
          var fn = cur.v, self = cur.base;
          if (typeof fn !== "function") throw new Error("مش دالة: " + s);
          /* v146 — args() بيرجّع القيم نفسها مش الأغلفة، فكانت كل الأزرار بتوصلها
             undefined (يعني مفيش زرار صف في البرنامج كان شغال). */
          cur = { v: fn.apply(self, a), base: self };
          continue;
        }
        break;
      }
      return cur.v;
    }
    function expr() { return postfix(); }
    return expr();
  }

  function run(attr, el, ev) {
    var src = el.getAttribute(attr);
    if (!src) return;
    var parts = splitTop(src, ";");
    for (var k = 0; k < parts.length; k++) {
      var one = parts[k].trim();
      if (!one) continue;
      try { evaluate(one, el, ev); }
      catch (e) {
        /* v146 — مفيش فشل صامت: لو الأمر اتكسر، السبب يظهر على الشاشة */
        console.warn("handler failed:", one, e && e.message);
        try {
          if (typeof window.showToast === "function") window.showToast("تعذّر تنفيذ الأمر: " + String((e && e.message) || e));
        } catch (_) {}
      }
    }
  }

  EVENTS.forEach(function (type) {
    document.addEventListener(type, function (ev) {
      var attr = "data-on" + type;
      var node = ev.target;
      while (node && node !== document) {
        if (node.getAttribute && node.getAttribute(attr)) { run(attr, node, ev); return; }
        node = node.parentNode;
      }
    }, true);
  });

  window.__onpremRun = run;
})();
;
