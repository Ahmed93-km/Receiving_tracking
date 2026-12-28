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
  /* v243 — «حول البرنامج»: الضغط على رقم النسخة بيفتح بطاقة صغيرة فيها اسم البرنامج
     والإصدار ومين أعدّه. مفيش أي قراءة من الداتابيز ومفيش تنقل بين الشاشات. */
  var aboutWired = false;
  function aboutLabels() {
    var en = String(document.documentElement.getAttribute("lang") || "ar").toLowerCase().indexOf("en") === 0;
    return en
      ? { title: "About", tagline: "RECEIVE. REVIEW. TRACE.", desc: "Transfers receiving and review system",
          version: "Version", author: "Prepared by", name: "Ahmed Khaled", close: "Close" }
      : { title: "حول البرنامج", tagline: "RECEIVE. REVIEW. TRACE.", desc: "نظام استلام ومراجعة التحويلات",
          version: "الإصدار", author: "إعداد", name: "أحمد خالد", close: "إغلاق" };
  }

  function openAbout() {
    var oldDlg = document.getElementById("aboutDialog");
    if (oldDlg) oldDlg.remove();
    var L = aboutLabels();
    var wrap = document.createElement("div");
    wrap.id = "aboutDialog";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", L.title);
    wrap.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(6,10,18,.62);padding:16px;";
    wrap.innerHTML =
      '<div style="width:min(420px,92vw);background:#111a2b;color:#e8eefb;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:26px 26px 20px;box-shadow:0 24px 60px rgba(0,0,0,.45);text-align:center;font-family:inherit;">' +
        '<div style="font-size:20px;font-weight:800;">AuditTrace</div>' +
        '<div style="margin-top:6px;font-size:11px;letter-spacing:.14em;opacity:.75;">' + L.tagline + '</div>' +
        '<div style="margin-top:16px;font-size:13px;opacity:.9;">' + L.desc + '</div>' +
        '<div style="margin-top:12px;font-size:12px;opacity:.7;">' + L.version + ": " + (label() || "") + '</div>' +
        '<div style="margin-top:18px;padding-top:16px;border-top:1px solid rgba(255,255,255,.12);font-size:14px;font-weight:700;">' + L.author + ": " + L.name + '</div>' +
        '<button type="button" id="aboutClose" class="btn-primary" style="margin-top:20px;min-width:120px;">' + L.close + '</button>' +
      '</div>';
    document.body.appendChild(wrap);
    var btn = document.getElementById("aboutClose");
    function onKey(ev) {
      if (ev.key === "Escape" || ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); close(); }
    }
    function close() {
      document.removeEventListener("keydown", onKey, true);
      wrap.remove();
    }
    wrap.addEventListener("click", function (ev) { if (ev.target === wrap) close(); });
    if (btn) { btn.addEventListener("click", close); btn.focus(); }
    document.addEventListener("keydown", onKey, true);
  }

  function wireAbout() {
    var pill = document.getElementById("appBuildTag");
    if (pill) {
      pill.style.cursor = "pointer";
      pill.setAttribute("title", aboutLabels().title);
    }
    if (aboutWired) return;
    aboutWired = true;
    /* تفويض على المستند: لو الشارة اتعملها إعادة رسم، الضغط بيفضل شغال */
    document.addEventListener("click", function (ev) {
      var t = ev.target;
      var tag = (t && t.closest) ? t.closest("#appBuildTag") : null;
      if (!tag) return;
      ev.preventDefault();
      ev.stopPropagation();
      guard(openAbout)();
    }, true);
  }

  fix();
  wireAbout();
  var k = 0, iv = setInterval(function () { fix(); wireAbout(); if (++k > 30) clearInterval(iv); }, 500);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", guard(function () { fix(); wireAbout(); }));
})();
;
