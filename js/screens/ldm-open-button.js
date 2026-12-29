/* ===== v255 — «افتح بحث LDM» =====
   ملف مستقل عشان أي شغل على شاشة الاستلام ما يلمسوش.
   زرار جانب خانة الباركود في شاشة الاستلام: بياخد الكود اللي في الخانة،
   بيفتح صفحة بحث LDM في تاب جديد، وبينسخ الكود كمان — فالصقه في خانة
   Acc. No. بـCtrl+V.
   الصفحة الصح SearchRegistrations.aspx — من غير أي متغيرات في اللينك.
   الفتح بيتم من لينك <a> بـreferrerPolicy = unsafe-url، لأن التطبيق على
   https وLDM على http، والمتصفح بيمنع الـReferer في الحالة دي، وسيرفر
   LDM بيرجّع محتوى متشفّر لما الطلب ييجي من غيره.
   الأوردر نفسه (RegistrationDetails.aspx?RegId=) مالوش طريق من الكود،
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
    var opened = false;
    try {
      var a = document.createElement("a");
      a.href = LDM_SEARCH_URL;
      a.target = "_blank";
      a.rel = "noopener";
      try { a.referrerPolicy = "unsafe-url"; } catch (e) {}
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      opened = true;
    } catch (e) { opened = false; }
    copyText(code).then(function () {
      toast(opened
        ? "فتحت بحث LDM — الكود " + code + " متنسخ، الصقه في خانة Acc. No. بـCtrl+V"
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
    btn.textContent = "افتح بحث LDM";
    btn.title = "بيفتح بحث LDM وبينسخ كود التحويل للصقه في خانة Acc. No.";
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
