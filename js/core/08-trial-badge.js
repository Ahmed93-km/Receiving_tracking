/* ===== app.js part 8 (from inline <script> #9) ===== */
/* v165 — علامة «تجريبي» جنب رقم النسخة. كانت inline <script> في app.html،
   وكروم بيمنع السكربت المضمّن في الإكستنشن (CSP: script-src 'self')،
   فما كانتش بتشتغل خالص. بقت ملف بيتحمّل بـ<script src>. */
(function () {
  /* v216 — حارس الأخطاء: أي فشل في مدخل تنفيذ بيتسجل بالملف والدالة والسطر */
  const guard = window.AlfaBoundary.scope('08-trial-badge.js', function () { try { return (typeof activeScreen !== 'undefined') ? activeScreen : ''; } catch (e) { return ''; } }, function () {
    var a = document.activeElement;
    return { focus: a ? (a.id || a.tagName || '') : '' };
  });
  var TAG = "site";
  function label() {
    var meta = document.querySelector('meta[name="alfa-ui-build"]');
    var raw = meta ? String(meta.getAttribute("content") || "") : "";
    var version = raw.split("-")[0];
    return version ? version + "-" + TAG : "";
  }
  function fix() {
    var want = label();
    if (!want) return;
    var pill = document.getElementById("cashBuildPill");
    if (pill && pill.textContent !== want) pill.textContent = want;
    try {
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
      var base = want.split("-")[0];
      while ((n = w.nextNode())) {
        var v = String(n.nodeValue || "").trim();
        if (v === base) n.nodeValue = n.nodeValue.replace(base, want);
      }
    } catch (e) {}
  }
  fix();
  var k = 0, iv = setInterval(function () { fix(); if (++k > 30) clearInterval(iv); }, 500);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", guard(fix));
})();
;
