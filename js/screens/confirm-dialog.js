/* ===== v233 — نافذة تأكيد واحدة لكل عملية حذف نهائي =====
   نفس سلوك نافذة «تم الحل»: موافق / إلغاء، Enter = موافق، Esc = إلغاء،
   Tab بين الزرارين، التركيز بيبدأ على موافق، والضغط على الخلفية يلغي.
   الاستخدام: await alfaConfirm({ title, text, badge, okText, cancelText })
   بترجع true لو المستخدم دوس موافق، وfalse لأي حاجة تانية. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('confirm-dialog.js', 'admin');

  let pending = null;
  let opener = null;

  function modalEl() { return document.getElementById("alfaConfirmModal"); }
  function byId(id) { return document.getElementById(id); }

  function finish(result) {
    const modal = modalEl();
    if (!modal || !modal.classList.contains("open")) return;
    modal.classList.remove("open");
    const resolve = pending;
    pending = null;
    const back = opener;
    opener = null;
    try { if (back && typeof back.focus === "function" && document.body.contains(back)) back.focus(); } catch (e) {}
    if (resolve) resolve(Boolean(result));
  }

  function ask(options) {
    const opts = options || {};
    const modal = modalEl();
    /* لو الملف مش محمّل في الصفحة، منقفلش الباب: بنرجع تأكيد المتصفح العادي */
    if (!modal) {
      return Promise.resolve(typeof window.confirm === "function" ? window.confirm(String(opts.text || "")) : false);
    }
    if (pending) finish(false);
    const title = byId("alfaConfirmTitle");
    const text = byId("alfaConfirmText");
    const badge = byId("alfaConfirmBadge");
    const ok = byId("btnAlfaConfirmOk");
    const cancel = byId("btnAlfaConfirmCancel");
    if (title) title.textContent = String(opts.title || "تأكيد");
    if (text) text.textContent = String(opts.text || "");
    if (badge) {
      const label = String(opts.badge || "");
      badge.textContent = label;
      badge.hidden = !label;
    }
    if (ok) {
      ok.textContent = String(opts.okText || "موافق");
      ok.className = opts.danger === false ? "btn-accent" : "btn-danger";
    }
    if (cancel) cancel.textContent = String(opts.cancelText || "إلغاء");
    opener = document.activeElement;
    modal.classList.add("open");
    if (ok) { try { ok.focus(); } catch (e) {} }
    return new Promise(function (resolve) { pending = resolve; });
  }

  function bind() {
    const modal = modalEl();
    if (!modal || modal.dataset.keysBound) return;
    modal.dataset.keysBound = "1";
    document.addEventListener("keydown", guard(function (e) {
      if (!modal.classList.contains("open")) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(false); return; }
      if (e.key === "Enter") {
        const el = document.activeElement;
        /* التركيز على زرار جوه النافذة: المتصفح نفسه هيضغطه */
        if (el && el.tagName === "BUTTON" && modal.contains(el)) return;
        e.preventDefault();
        e.stopPropagation();
        finish(true);
        return;
      }
      if (e.key === "Tab") {
        const ok = byId("btnAlfaConfirmOk");
        const cancel = byId("btnAlfaConfirmCancel");
        const btns = [ok, cancel].filter(Boolean);
        if (btns.length < 2) return;
        if (e.shiftKey && document.activeElement === btns[0]) { e.preventDefault(); btns[btns.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === btns[btns.length - 1]) { e.preventDefault(); btns[0].focus(); }
      }
    }));
    modal.addEventListener("click", guard(function (e) {
      if (e.target === modal) finish(false);
    }));
    const ok = byId("btnAlfaConfirmOk");
    const cancel = byId("btnAlfaConfirmCancel");
    if (ok) ok.addEventListener("click", guard(function () { finish(true); }));
    if (cancel) cancel.addEventListener("click", guard(function () { finish(false); }));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { try { bind(); } catch (e) {} });
  } else {
    try { bind(); } catch (e) {}
  }

  root.alfaConfirm = ask;
  root.alfaConfirmClose = finish;
  root.alfaConfirmIsOpen = function () {
    const modal = modalEl();
    return Boolean(modal && modal.classList.contains("open"));
  };
})(window);
