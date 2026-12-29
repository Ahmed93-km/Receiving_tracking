/* ===== v251 — «افتح الأوردر في LDM» =====
   ملف مستقل عشان أي شغل على شاشة الاستلام ما يلمسوش.
   زرار جانب خانة الباركود في شاشة الاستلام: بياخد الكود اللي في الخانة،
   بيفتح صفحة بحث LDM، وبينسخ الكود — فالصقه في خانة Acc. No. بـCtrl+V
   ودوس Search.
   ليه مش بنبعت الكود في اللينك: صفحة البحث ما بتاخدش ?AccNo=، وردّت مرة
   بمحتوى متشفّر بدل الصفحة، فبنفتح الصفحة نضيفة والكود على الكليبورد.
   العنوان من شبكة الشركة الداخلية. */
(function (root) {
  'use strict';
  var guard = (root.AlfaBoundary && typeof root.AlfaBoundary.scope === "function")
    ? root.AlfaBoundary.scope('ldm-open-button.js', 'receiving')
    : function (fn) { return fn; };

  var LDM_SEARCH_URL = "http://192.9.200.74/ldm/Pages/Registration/SearchRegistrations.aspx";

  function field() { return document.getElementById("barcodeInput"); }

  function codeNow() {
    var f = field();
    return String((f && f.value) || "").replace(/\D/g, "");
  }

  function toast(msg) {
    try { if (typeof root.showToast === "function") { root.showToast(msg); return; } } catch (e) {}
    console.log(msg);
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    } catch (e) {}
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) {}
    return Promise.resolve();
  }

  function openOrderInLdm() {
    var code = codeNow();
    if (!code) { toast("اكتب أو امسح كود التحويل الأول"); return; }
    var win = null;
    try { win = window.open(LDM_SEARCH_URL, "_blank", "noopener"); } catch (e) { win = null; }
    copyText(code).then(function () {
      toast(win
        ? "فتحت بحث LDM — الكود " + code + " متنسخ، الصقه في خانة Acc. No. بـCtrl+V ودوس Search"
        : "المتصفح منع فتح تاب جديد — اسمح بالنوافذ المنبثقة، والكود اتنسخ على أي حال");
    });
  }

  function placeButton() {
    var f = field();
    if (!f || !f.parentNode) return;
    if (document.getElementById("btnOpenInLdm")) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btnOpenInLdm";
    btn.className = "btn-outline";
    btn.textContent = "افتح الأوردر في LDM";
    btn.title = "بيفتح بحث LDM وبينسخ الكود للصقه في خانة Acc. No.";
    btn.style.cssText = "margin-top:6px;padding:6px 12px;font-size:12px;";
    btn.addEventListener("click", guard(function () { openOrderInLdm(); }));
    f.parentNode.insertBefore(btn, f.nextSibling);
  }

  root.openOrderInLdm = openOrderInLdm;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", guard(placeButton));
  } else {
    guard(placeButton)();
  }
  /* لو الشاشة اترسمت بعدين بأي شكل، بنتأكد إن الزرار مكانه */
  document.addEventListener("alfa:screen", guard(placeButton));
})(window);
