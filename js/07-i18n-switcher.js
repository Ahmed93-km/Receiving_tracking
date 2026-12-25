/* ===== app.js part 7 (from inline <script> #8) ===== */
/* ============================================================
   v174 — تبديل اللغة: عربي / English.
   قاموس واحد (i18n-dict.js) بمفاتيح = النص العربي زي ما هو في الصفحة،
   وقيمة = النص الإنجليزي. أي نص مش في القاموس بيفضل زي ما هو،
   والاختبار بيلقطه — فالناقص بيبان مش بيتخبى.
   البيانات (أسماء فروع، أسماء مرضى، شركات، أكواد، أسماء ملفات،
   وأي حاجة المستخدم كتبها) مش في القاموس، فمبتتترجمش أبدًا.
   ============================================================ */
(function () {
  /* v216 — حارس الأخطاء: أي فشل في مدخل تنفيذ بيتسجل بالملف والدالة والسطر */
  const guard = window.AlfaBoundary.scope('07-i18n-switcher.js', function () { try { return (typeof activeScreen !== 'undefined') ? activeScreen : ''; } catch (e) { return ''; } }, function () {
    var a = document.activeElement;
    return { focus: a ? (a.id || a.tagName || '') : '' };
  });
  var LANG_KEY = "alfa_lang";
  var AR = /[\u0600-\u06FF]/;
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 0 };
  var ATTRS = ["placeholder", "title", "aria-label", "alt", "data-placeholder"];
  var dict = window.ALFA_I18N_DICT || {};
  var lang = "ar";
  var observer = null;
  var scheduled = false;
  var pending = [];

  function norm(s) {
    return String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  }

  var rules = [];
  function buildRules() {
    rules = (window.ALFA_I18N_RULES || []).map(function (r) {
      try { return { re: new RegExp(r.re), en: r.en }; } catch (e) { return null; }
    }).filter(Boolean);
  }
  buildRules();

  function lookup(s) {
    var k = norm(s);
    if (!k) return "";
    if (Object.prototype.hasOwnProperty.call(dict, k)) return dict[k];
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].re.test(k)) return k.replace(rules[i].re, rules[i].en);
    }
    return "";
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    var parent = node.parentNode;
    if (!parent || SKIP_TAGS[parent.tagName]) return;
    if (parent.closest && parent.closest("[data-i18n-skip]")) return;
    var raw = node.nodeValue || "";
    if (!AR.test(raw)) return;
    if (node.__alfaOrig == null) node.__alfaOrig = raw;
    var en = lookup(raw);
    if (!en) return;
    var lead = raw.match(/^\s*/)[0];
    var trail = raw.match(/\s*$/)[0];
    node.nodeValue = lead + en + trail;
  }

  function translateAttrs(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest && el.closest("[data-i18n-skip]")) return;
    ATTRS.forEach(function (name) {
      var v = el.getAttribute(name);
      if (!v || !AR.test(v)) return;
      if (!el.__alfaOrigAttr) el.__alfaOrigAttr = {};
      if (el.__alfaOrigAttr[name] == null) el.__alfaOrigAttr[name] = v;
      var en = lookup(v);
      if (en) el.setAttribute(name, en);
    });
    if (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type || "") && el.value && AR.test(el.value)) {
      if (!el.__alfaOrigAttr) el.__alfaOrigAttr = {};
      if (el.__alfaOrigAttr.value == null) el.__alfaOrigAttr.value = el.value;
      var en2 = lookup(el.value);
      if (en2) el.setAttribute("value", en2);
    }
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateTextNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) translateAttrs(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    var n = walker.nextNode();
    while (n) {
      if (n.nodeType === 3) translateTextNode(n);
      else translateAttrs(n);
      n = walker.nextNode();
    }
  }

  function restore(root) {
    if (!root) return;
    var apply = function (node) {
      if (node.nodeType === 3) {
        if (node.__alfaOrig != null) node.nodeValue = node.__alfaOrig;
        return;
      }
      if (node.nodeType === 1) {
        if (node.__alfaOrigAttr) {
          Object.keys(node.__alfaOrigAttr).forEach(function (k) {
            if (k === "value") node.value = node.__alfaOrigAttr[k];
            else node.setAttribute(k, node.__alfaOrigAttr[k]);
          });
        }
      }
    };
    apply(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    var n = walker.nextNode();
    while (n) { apply(n); n = walker.nextNode(); }
  }

  function scheduleTranslate(nodes) {
    for (var i = 0; i < nodes.length; i++) pending.push(nodes[i]);
    if (scheduled) return;
    scheduled = true;
    var run = function () {
      scheduled = false;
      var list = pending;
      pending = [];
      if (lang !== "en") return;
      list.forEach(function (node) {
        if (node && node.isConnected) walk(node);
      });
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run);
    else setTimeout(run, 16);
  }

  function startObserver() {
    if (observer || typeof MutationObserver === "undefined") return;
    observer = new MutationObserver(function (muts) {
      if (lang !== "en") return;
      var roots = [];
      muts.forEach(function (m) {
        if (m.type === "childList") {
          Array.prototype.forEach.call(m.addedNodes || [], function (n) { roots.push(n); });
        } else if (m.type === "characterData") {
          roots.push(m.target);
        } else if (m.type === "attributes") {
          roots.push(m.target);
        }
      });
      if (roots.length) scheduleTranslate(roots);
    });
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }

  function applyDir() {
    var html = document.documentElement;
    html.setAttribute("lang", lang === "en" ? "en" : "ar");
    html.setAttribute("dir", lang === "en" ? "ltr" : "rtl");
    document.body.classList.toggle("lang-en", lang === "en");
  }

  function paintSwitch() {
    var box = document.getElementById("langSwitch");
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll("[data-lang]"), function (b) {
      var on = b.getAttribute("data-lang") === lang;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function apply(next) {
    lang = next === "en" ? "en" : "ar";
    try { window.AlfaPreferences.write(LANG_KEY, lang); } catch (e) { /* التخزين مقفول */ }
    if (lang === "en") {
      applyDir();
      walk(document.body);
      startObserver();
    } else {
      if (observer) { observer.disconnect(); observer = null; }
      restore(document.body);
      applyDir();
    }
    paintSwitch();
    try { document.dispatchEvent(new CustomEvent("alfa:lang", { detail: { lang: lang } })); } catch (e) {}
  }

  function current() { return lang; }

  window.AlfaI18n = {
    get lang() { return lang; },
    current: current,
    set: apply,
    t: function (s) { return lang === "en" ? (lookup(s) || s) : s; },
    has: function (s) { return Boolean(lookup(s)); },
    translateNow: function (root) { if (lang === "en") walk(root || document.body); },
    dictSize: function () { return Object.keys(dict).length; }
  };

  /* نافذة المتصفح (تأكيد/تنبيه) بتتترجم برضه */
  var nativeConfirm = window.confirm;
  var nativeAlert = window.alert;
  var nativePrompt = window.prompt;
  window.confirm = function (msg) { return nativeConfirm.call(window, lang === "en" ? (lookup(msg) || msg) : msg); };
  window.alert = function (msg) { return nativeAlert.call(window, lang === "en" ? (lookup(msg) || msg) : msg); };
  window.prompt = function (msg, def) { return nativePrompt.call(window, lang === "en" ? (lookup(msg) || msg) : msg, def); };

  function boot() {
    var saved = "ar";
    try { saved = window.AlfaPreferences.read(LANG_KEY, null) || "ar"; } catch (e) { saved = "ar"; }
    applyDir();
    var box = document.getElementById("langSwitch");
    if (box && !box.dataset.bound) {
      box.dataset.bound = "1";
      box.addEventListener("click", guard(function (ev) {
        var btn = ev.target.closest ? ev.target.closest("[data-lang]") : null;
        if (!btn) return;
        apply(btn.getAttribute("data-lang"));
      }));
    }
    if (saved === "en") apply("en");
    else { lang = "ar"; paintSwitch(); }
    /* أي رسم جديد بعد كده بيتترجم لوحده عن طريق المراقب */
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", guard(boot));
  else boot();
})();
;
