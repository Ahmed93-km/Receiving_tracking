/* ===== v250 — «افتح الأوردر في LDM» =====
   ملف مستقل عشان أي شغل على شاشة الاستلام ما يلمسوش.
   زرار جانب خانة الباركود في شاشة الاستلام: بياخد الكود اللي في الخانة،
   بيفتح صفحة بحث LDM بالكود في اللينك، وبينسخ الكود كمان — فلو البحث ما
   عبّاش خانة Acc. No. لوحده، الصقه بـCtrl+V.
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
    var url = LDM_SEARCH_URL + "?AccNo=" + encodeURIComponent(code);
    var win = null;
    try { win = window.open(url, "_blank", "noopener"); } catch (e) { win = null; }
    copyText(code).then(function () {
      toast(win
        ? "فتحت بحث LDM بالكود " + code + " — ولو الخانة ما اتعبّتش لوحدها، الكود متنسخ الصقه بـCtrl+V"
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
    btn.title = "بيفتح بحث LDM بكود التحويل اللي في الخانة";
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
