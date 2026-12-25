/* ===== app.js part 12 (from inline <script> #13) ===== */
/* v177 — كل الزراير في البرنامج تتنقل بالأسهم، واللي عليه التركيز ينفّذ بـEnter.
   طلب أحمد (17/12 11:19م): «كل الأزرار أقدر أتحرك بينها بالأسهم، واللي أقف عليه
   لو دوس إنتر يشتغل».

   القواعد:
   - الأسهم بتتنقل بين زراير الشاشة اللي انت فيها (أو النافذة المفتوحة لو فيه نافذة).
   - الترتيب بصري: من فوق لتحت، وجوه الصف من اليمين للشمال (عربي).
     يعني ← رايح للي بعده، و→ راجع للي قبله، و↓ زي ← و↑ زي →.
   - Enter بينفّذ الزرار اللي عليه التركيز (المتصفح بيعملها لوحده للـbutton).
   - جوه أي خانة كتابة أو قائمة الأسهم بتفضل الأسهم للكتابة/الاختيار زي ما هي،
     فكتابة سبب الرفض وتصحيحها مش بتتأثر.
   - التركيز بيبان بإطار برتقالي واضح (كلاس alfa-kbnav-focus). */
(function () {
  /* v216 — حارس الأخطاء: أي فشل في مدخل تنفيذ بيتسجل بالملف والدالة والسطر */
  const guard = window.AlfaBoundary.scope('12-keyboard-navigation.js', function () { try { return (typeof activeScreen !== 'undefined') ? activeScreen : ''; } catch (e) { return ''; } }, function () {
    var a = document.activeElement;
    return { focus: a ? (a.id || a.tagName || '') : '' };
  });
  if (window.__alfaKeyNavInstalled) return;
  window.__alfaKeyNavInstalled = true;

  var BTN_SEL = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]';
  var FOCUS_CLASS = "alfa-kbnav-focus";
  var lastFocusKey = "";

  function isTextField(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    var tag = String(el.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "OPTION") return true;
    try { if (el.closest && el.closest('[contenteditable="true"]')) return true; } catch (e) {}
    return false;
  }

  function isShown(el) {
    if (!el || el.disabled) return false;
    if (el.getAttribute && el.getAttribute("aria-hidden") === "true") return false;
    if (el.hidden) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var cs = window.getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    return true;
  }

  /* النافذة المفتوحة (آخر واحدة مفتوحة في الصفحة) — التنقل يفضل جواها */
  function openDialog() {
    var els = document.querySelectorAll(".modal-backdrop");
    var top = null;
    for (var i = 0; i < els.length; i++) {
      if (els[i].classList && els[i].classList.contains("open") && isShown(els[i])) top = els[i];
    }
    return top;
  }

  function activeScreenEl() {
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) {
      if (window.getComputedStyle(screens[i]).display !== "none") return screens[i];
    }
    return null;
  }

  function keyOf(el) {
    if (!el) return "";
    if (el.id) return "#" + el.id;
    var oc = el.getAttribute ? el.getAttribute("data-onclick") : "";
    if (oc) return "@" + oc;
    return (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
  }

  /* ترتيب بصري: صفوف من فوق لتحت، وجوه الصف من اليمين للشمال */
  function sortVisual(list) {
    var items = list.map(function (el) {
      var r = el.getBoundingClientRect();
      return { el: el, top: Math.round(r.top), right: Math.round(r.right), left: Math.round(r.left) };
    });
    items.sort(function (a, b) { return a.top - b.top || b.right - a.right; });
    var rows = [];
    items.forEach(function (it) {
      var row = rows.length ? rows[rows.length - 1] : null;
      if (row && Math.abs(it.top - row.top) <= 14) row.items.push(it);
      else rows.push({ top: it.top, items: [it] });
    });
    var out = [];
    rows.forEach(function (row) {
      row.items.sort(function (a, b) { return b.right - a.right || a.left - b.left; });
      row.items.forEach(function (it) { out.push(it.el); });
    });
    return out;
  }

  function candidates() {
    var root = openDialog() || activeScreenEl() || document.body;
    var list = Array.prototype.slice.call(root.querySelectorAll(BTN_SEL)).filter(isShown);
    if (!list.length && root !== document.body) {
      list = Array.prototype.slice.call(document.body.querySelectorAll(BTN_SEL)).filter(isShown);
    }
    return sortVisual(list);
  }

  function focusButton(el) {
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { return; } }
    el.classList.add(FOCUS_CLASS);
    lastFocusKey = keyOf(el);
    try { el.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
  }

  document.addEventListener("blur", guard(function (e) {
    if (e.target && e.target.classList) e.target.classList.remove(FOCUS_CLASS);
  }), true);

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    /* خانة كتابة أو قائمة: الأسهم والإنتر ملكها زي ما هي */
    if (isTextField(t)) return;

    if (e.key === "Enter") {
      var a = document.activeElement;
      if (a && a !== document.body && a.matches && a.matches(BTN_SEL) && isShown(a)) {
        /* الزرار هيتضغط لوحده من المتصفح؛ بنمنع إنتر التاني اللي في الشاشة
           إنه ينفّذ حاجة تانية في نفس الضغطة */
        e.stopPropagation();
        if (String(a.tagName).toUpperCase() !== "BUTTON") {
          e.preventDefault();
          try { a.click(); } catch (err) {}
        }
      }
      return;
    }

    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    if (e.shiftKey) return;

    var list = candidates();
    if (!list.length) return;
    e.preventDefault();
    e.stopPropagation();
    /* عربي (RTL): ← و↓ رايحين للي بعده، → و↑ راجعين للي قبله */
    var step = (e.key === "ArrowLeft" || e.key === "ArrowDown") ? 1 : -1;
    var cur = list.indexOf(document.activeElement);
    if (cur === -1) {
      var resume = -1;
      if (lastFocusKey) {
        for (var i = 0; i < list.length; i++) {
          if (keyOf(list[i]) === lastFocusKey) { resume = i; break; }
        }
      }
      if (resume !== -1) focusButton(list[(resume + step + list.length) % list.length]);
      else focusButton(step > 0 ? list[0] : list[list.length - 1]);
      return;
    }
    focusButton(list[(cur + step + list.length) % list.length]);
  }

  document.addEventListener("keydown", guard(onKey), true);
})();
;
