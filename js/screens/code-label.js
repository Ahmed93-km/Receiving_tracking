/* ===== v216 — طباعة ورقة الكود (ليبل) =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 3389–3533 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('code-label.js', 'receiving');

    /* ============================================================
       v194 — «طباعة ورقة الكود»: ليبل صغير للكود اللي على الشاشة،
       للحالة اللي المستند نفسه فيها ناقص. فيها تلات حاجات بس:
       الكود، اسم المريض، وتاريخ دخول الأوردر.

       تاريخ دخول الأوردر = عمود Reg. Date في تقرير اليوم (نفس العمود
       اللي الشاشة بتسميه «تاريخ التسجيل»)، والكود نفسه مفيهوش يوم —
       فيه سنة وشهر بس. لو الكود مش في تقرير محمّل، بنطبع «-» بدل ما
       نخمّن تاريخ.

       الطباعة من iframe مخفي: الورقة بس هي اللي بتتطبع، مش الشاشة.
       ============================================================ */
    function slipTr(text) {
      try {
        if (window.AlfaI18n && typeof window.AlfaI18n.t === "function") return window.AlfaI18n.t(text);
      } catch (e) { /* الترجمة ما تمنعش الطباعة */ }
      return text;
    }

    function slipLangIsEnglish() {
      try { return Boolean(window.AlfaI18n && window.AlfaI18n.lang === "en"); } catch (e) { return false; }
    }

    function slipDateText(iso) {
      const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!m) return "";
      return slipLangIsEnglish() ? (m[1] + "-" + m[2] + "-" + m[3]) : (m[3] + "/" + m[2] + "/" + m[1]);
    }

    function slipDataFor(rawCode) {
      const digits = cashDigits(rawCode);
      const out = { code: digits, name: "", orderDate: "" };
      if (!digits) return out;
      let found = null;
      try { found = cashLookupInReports(digits); } catch (e) { found = null; }
      if (found) {
        out.name = String(found.name || "");
        out.orderDate = slipDateText(found.day);
      }
      if (!out.name) {
        const row = (state.transfers || []).find(function (t) { return String(t.barcode || "") === digits; });
        if (row) out.name = String(row.patientName || "");
      }
      return out;
    }

    /* v196 — الباركود على الليبل: Code 128 من نفس الكود، SVG (مش صورة)
       عشان يطلع نضيف في الطباعة. المكتبة متحمّلة مع الصفحة (vendor) مش
       من نت، وشغالة من غير إنترنت. */
    function slipBarcodeSvg(code) {
      const digits = String(code || "");
      if (!digits) return "";
      if (typeof window.JsBarcode !== "function") return "";
      try {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        window.JsBarcode(svg, digits, {
          format: "CODE128",
          width: 2,
          height: 40,
          displayValue: false,
          margin: 0,
          background: "#ffffff",
          lineColor: "#000000"
        });
        return new XMLSerializer().serializeToString(svg);
      } catch (e) {
        console.warn("barcode failed", e);
        return "";
      }
    }

    function slipCodeSize(code) {
      const n = String(code || "").length;
      if (n > 13) return "5mm";
      if (n > 11) return "6mm";
      return "6.6mm";
    }

    function slipHtml(data) {
      const esc = escapeHtml;
      const dash = "-";
      const dir = slipLangIsEnglish() ? "ltr" : "rtl";
      /* v195 — ليبل 50×25 مم: @page بالمقاس وهامش صفر، و2 مم أمان جوّه
         الليبل. v196 — باركود Code 128 فوق (38×10 مم)، وتحته الكود صغير،
         واسم المريض، وتاريخ دخول الأوردر. */
      const css = [
        "*{box-sizing:border-box;}",
        "html,body{margin:0;padding:0;background:#fff;color:#000;height:25mm;overflow:hidden;}",
        "body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;}",
        "@page{size:50mm 25mm;margin:0;}",
        ".label{width:50mm;height:24.6mm;padding:2mm;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;overflow:hidden;}",
        ".bar{width:38mm;height:10mm;flex:0 0 auto;}",
        ".bar svg{width:38mm;height:10mm;display:block;}",
        ".code{font-size:2.9mm;line-height:1;font-weight:700;letter-spacing:.1mm;direction:ltr;unicode-bidi:isolate;white-space:nowrap;max-width:46mm;overflow:hidden;margin-top:.5mm;}",
        ".name{font-size:3mm;line-height:1.05;font-weight:700;width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.5mm;}",
        ".date{font-size:2.8mm;line-height:1;font-weight:600;direction:ltr;unicode-bidi:isolate;margin-top:.5mm;}"
      ].join("");
      const bar = slipBarcodeSvg(data.code);
      return '<!DOCTYPE html><html lang="' + (dir === "ltr" ? "en" : "ar") + '" dir="' + dir + '"><head><meta charset="utf-8">' +
        "<title>" + esc(slipTr("ورقة الكود")) + "</title><style>" + css + "</style></head><body>" +
        '<div class="label">' +
          (bar ? '<div class="bar">' + bar + "</div>" : "") +
          '<div class="code" dir="ltr">' + esc(data.code || dash) + "</div>" +
          '<div class="name">' + esc(data.name || dash) + "</div>" +
          '<div class="date" dir="ltr">' + esc(data.orderDate || dash) + "</div>" +
        "</div></body></html>";
    }

    function printCodeSlip() {
      const input = document.getElementById("barcodeInput");
      const raw = String((input && input.value) || "").trim();
      if (!cashDigits(raw)) {
        showToast("اكتب أو امسح الكود الأول");
        try { input.focus(); } catch (e) {}
        return;
      }
      const data = slipDataFor(raw);
      let frame = document.getElementById("slipPrintFrame");
      if (!frame) {
        frame = document.createElement("iframe");
        frame.id = "slipPrintFrame";
        frame.setAttribute("aria-hidden", "true");
        frame.setAttribute("tabindex", "-1");
        frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
        document.body.appendChild(frame);
      }
      try {
        const doc = frame.contentWindow.document;
        doc.open();
        doc.write(slipHtml(data));
        doc.close();
      } catch (e) {
        showToast("مش قادر أجهّز الورقة");
        return;
      }
      setTimeout(function () {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch (e) {
          showToast("المتصفح منع الطباعة");
        }
      }, 80);
    }
    window.printCodeSlip = printCodeSlip;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.printCodeSlip = printCodeSlip;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.printCodeSlip = printCodeSlip;
})(window);
