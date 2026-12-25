/* ===== v216 — تدفق الكيبورد في شاشة الاستلام =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 1026–1091 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('receiving-keyboard.js', 'receiving');

    /* ============================================================
       v81 — تدفق الكيبورد في شاشة الاستلام:
       المؤشر بيرجع لخانة الباركود في الأوقات اللي المفروض يكون فيها فيها،
       وأول ما الكود يتقرأ بينط على أزرار الحالة من غير ما يختار حاجة.
       مفيش سحب للتركيز من أي خانة المستخدم بيكتب فيها.
       ============================================================ */
    const BARCODE_JUMP_DELAY_MS = 250;
    /* v86 — النطة على الأزرار بتحصل بس لو الكود دخل دفعة واحدة زي الماسح.
       الكتابة بالإيد مابتتقاطعش أبدًا، ومهما طال الوقت مش هينط لوحده. */
    const BARCODE_BURST_MAX_GAP_MS = 60;    // أقصى فاصل بين رقم ورقم في مسح واحد
    const BARCODE_BURST_MAX_TOTAL_MS = 400; // أقصى مدة لدخول الكود كله
    let barcodeBurst = { fast: true, firstAt: 0, lastAt: 0 };
    let barcodePrevValue = "";
    function barcodeEntryIsManual() {
      const sel = document.getElementById("entryMethodSelect");
      if (!sel) return false;
      return String(sel.value || "").toLowerCase() !== "barcode";
    }
    function noteBarcodeBurst(now) {
      const field = document.getElementById("barcodeInput");
      const value = field ? String(field.value || "") : "";
      const prev = barcodePrevValue;
      barcodePrevValue = value;
      /* الخانة اتفضت = استعداد لكود جديد */
      if (!value) { barcodeBurst = { fast: true, firstAt: 0, lastAt: 0 }; return; }
      /* الحرف اللي دخل مش زيادة واحدة على آخر القيمة (لصق، أو استبدال الكود كله،
         أو أول رقم بعد تفريغ الخانة) = دفعة واحدة، زي الماسح. */
      const appendedOne = value.length === prev.length + 1 && value.slice(0, prev.length) === prev;
      if (!appendedOne || !prev) { barcodeBurst = { fast: true, firstAt: now, lastAt: now }; return; }
      const gap = now - barcodeBurst.lastAt;
      if (gap > BARCODE_BURST_MAX_GAP_MS || (now - barcodeBurst.firstAt) > BARCODE_BURST_MAX_TOTAL_MS) {
        barcodeBurst.fast = false;
      }
      barcodeBurst.lastAt = now;
    }
    function barcodeShouldJump() {
      if (barcodeEntryIsManual()) return false;
      return Boolean(barcodeBurst && barcodeBurst.fast);
    }
    let barcodeJumpTimer = null;

    function focusBarcodeField(force) {
      if (activeScreen !== "receiving") return;
      const field = document.getElementById("barcodeInput");
      if (!field || field.disabled) return;
      const el = document.activeElement;
      const tag = (el && el.tagName) || "";
      const typing = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
      if (!force && typing && el !== field) return;
      try { field.focus({ preventScroll: true }); } catch (_) { field.focus(); }
    }

    function jumpToReceiptActions() {
      if (activeScreen !== "receiving") return;
      const btn = document.getElementById("btnValidSorting");
      if (!btn || btn.disabled) return;
      try { btn.focus({ preventScroll: true }); } catch (_) { btn.focus(); }
    }

    /* v216 — إجراءات صف الاستلام (تأكيد، تعليق، إضافة تانية) اتنقل لـ js/screens/receiving-actions.js زي ما هو. */

    /* v216 — صفحة إدارة الأخطاء وقاعدة التعديل وتحديد النسخ اتنقل لـ js/screens/errors-page.js زي ما هو. */

    /* v216 — «تم تحويل الحالة» ونافذة تعديل الخطأ اتنقل لـ js/screens/errors-status-edit.js زي ما هو. */

    let dispatchDeliveredShown = false;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.BARCODE_JUMP_DELAY_MS = BARCODE_JUMP_DELAY_MS;
  root.barcodeJumpTimer = barcodeJumpTimer;
  root.barcodeShouldJump = barcodeShouldJump;
  root.dispatchDeliveredShown = dispatchDeliveredShown;
  root.focusBarcodeField = focusBarcodeField;
  root.jumpToReceiptActions = jumpToReceiptActions;
  root.noteBarcodeBurst = noteBarcodeBurst;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.BARCODE_JUMP_DELAY_MS = BARCODE_JUMP_DELAY_MS;
  root.noteBarcodeBurst = noteBarcodeBurst;
  root.barcodeShouldJump = barcodeShouldJump;
  root.barcodeJumpTimer = barcodeJumpTimer;
  root.focusBarcodeField = focusBarcodeField;
  root.jumpToReceiptActions = jumpToReceiptActions;
  root.dispatchDeliveredShown = dispatchDeliveredShown;
})(window);
