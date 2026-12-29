/* ===== v256 — «انسخ كود LDM» =====
   ملف مستقل عشان أي شغل على شاشة الاستلام ما يلمسوش.
   زرار جانب خانة الباركود في شاشة الاستلام: بياخد الكود اللي في الخانة،
   بيفتح صفحة بحث LDM في تاب جديد، وبينسخ الكود كمان — فالصقه في خانة
   Acc. No. بـCtrl+V.
   ليه مش بيفتح صفحة LDM: جلسة LDM متمنوعة على أي فتح جاي من موقع تاني
   (نفس فكرة SameSite=Strict)، فالصفحة بترجع محتوى متشفّر. الفتح من داخل
   LDM أو بالكتابة في شريط العنوان بس هو اللي بيشتغل.
   فدور الزرار: ينسخ الكود، وتفتح بحث LDM في تاب ثابت عندك وتلصقه بـCtrl+V.
   والأوردر نفسه (RegistrationDetails.aspx?RegId=) مالوش طريق من الكود،
   لأن الـRegId رقم داخلي في LDM: لازم Search وبعدها View Details. */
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

  function openLdmSearch() {
    var code = codeNow();
    if (!code) { toast("اكتب أو امسح كود التحويل الأول"); return; }
    copyText(code).then(function () {
      toast("الكود " + code + " متنسخ — افتح بحث LDM والصقه في خانة Acc. No. بـCtrl+V");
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
    btn.textContent = "انسخ كود LDM";
    btn.title = "بينسخ كود التحويل عشان تلصقه في خانة Acc. No. في LDM";
    btn.style.cssText = "margin-top:6px;padding:6px 12px;font-size:12px;";
    btn.addEventListener("click", guard(function () { openLdmSearch(); }));
    f.parentNode.insertBefore(btn, f.nextSibling);
  }

  root.copyLdmCode = openLdmSearch;
  root.openOrderInLdm = openLdmSearch;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", guard(placeButton));
  } else {
    guard(placeButton)();
  }
  /* لو الشاشة اترسمت بعدين بأي شكل، بنتأكد إن الزرار مكانه */
  document.addEventListener("alfa:screen", guard(placeButton));
})(window);
