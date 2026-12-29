/* ===== v252 — «انسخ كود LDM» =====
   ملف مستقل عشان أي شغل على شاشة الاستلام ما يلمسوش.
   زرار جانب خانة الباركود في شاشة الاستلام: بياخد الكود اللي في الخانة
   وينسخه على الكليبورد، تروح لـLDM وتلصقه في خانة Acc. No. بـCtrl+V.
   ليه مش بيفتح صفحة LDM: صفحة البحث ما بتفتحش من لينك مباشر — السيرفر
   بيرجّع محتوى متشفّر بدل الصفحة، فالفتح يدوي والكود جاهز على الكليبورد. */
(function (root) {
  'use strict';
  var guard = (root.AlfaBoundary && typeof root.AlfaBoundary.scope === "function")
    ? root.AlfaBoundary.scope('ldm-open-button.js', 'receiving')
    : function (fn) { return fn; };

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

  function copyLdmCode() {
    var code = codeNow();
    if (!code) { toast("اكتب أو امسح كود التحويل الأول"); return; }
    copyText(code).then(function () {
      toast("الكود " + code + " متنسخ — الصقه في خانة Acc. No. في LDM بـCtrl+V");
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
    btn.addEventListener("click", guard(function () { copyLdmCode(); }));
    f.parentNode.insertBefore(btn, f.nextSibling);
  }

  root.copyLdmCode = copyLdmCode;
  root.openOrderInLdm = copyLdmCode;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", guard(placeButton));
  } else {
    guard(placeButton)();
  }
  /* لو الشاشة اترسمت بعدين بأي شكل، بنتأكد إن الزرار مكانه */
  document.addEventListener("alfa:screen", guard(placeButton));
})(window);
