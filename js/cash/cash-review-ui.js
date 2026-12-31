/* ===== واجهة المراجعة واحدة واحدة (معاينة، PDF، لف) — v216 ===== */
/* اتنقلت من js/05-main-app.js زي ما هي (كانت سطور 14497–15428 قبل النقل).
   الكود جوه ما اتغيرش حرف. الأسماء القديمة كلها لسه شغالة على window بنفس
   الاسم، عشان باقي البرنامج بينادي عليها زي ما هو:
   cashTr، cashFileLabel، cashOneDayText، cashPreviewPaint، cashPreviewIsSelected،
   bindCashPreviewPanel، وباقي دوال الواجهة. الحالة الداخلية (cashPreviewState
   وغيرها) بتتقرا من بره زي الأول من غير نسخ. */
(function (root) {
  /* v216 — كل مدخل في الملف ده بيتلف بـguard: أي خطأ بيتسجل بمكانه. */
  const guard = window.AlfaBoundary.scope('cash-preview-ui.js', 'cashreview', function () {
    /* ملخص آمن: الكود اللي على الشاشة ونوع الملف المعروض، من غير أي مسار أو بيانات مريض */
    var st = (typeof cashPreviewState !== 'undefined' && cashPreviewState) ? cashPreviewState : null;
    return { code: st ? st.digits : '', fileIndex: st ? st.fileIdx : '', full: st ? st.full : '' };
  });

  /* مفيش 'use strict' هنا عن قصد: الكود ده كان جوه سكربت عادي،
     وسيبه زي ما هو عشان الدلالات تفضل مطابقة. */

    /* ============================================================
       v120 — مراجعة النقدي واحدة واحدة: كود واحد كبير في نص الكارت،
       تقبل أو ترفض، ويروح على اللي بعده اللي لسه ما اتقررش.
       الملف بيتقرا من نفس فولدر المستندات (مفيش رفع ولا نت).
       القايمة الكاملة والجدول القديم مخفيين ورا زرار.
       ============================================================ */
    /* v189 — rot: زاوية كل ملف (اسم|مسار → درجات)، rotKey: الملف المعروض دلوقتي */
    let cashPreviewState = { digits: "", fileIdx: 0, zoom: 1, url: "", key: "", full: false, rejectOpen: false, pdfToken: 0, choice: "ok", rot: null, rotKey: "" };

    function cashPreviewList() {
      /* v239 — المراجعة واحدة واحدة بتمشي على يوم الفرع المختار بس (لو مختار) */
      return (typeof root.cashReviewListForDay === "function") ? root.cashReviewListForDay() : cashReviewList();
    }

    function cashPreviewIndexOf(digits) {
      const want = cashDigits(digits);
      const list = cashPreviewList();
      for (let i = 0; i < list.length; i++) {
        if (cashDigits(list[i].code) === want) return i;
      }
      return -1;
    }

    function cashOneUndecidedIndexes() {
      const list = cashPreviewList();
      const out = [];
      for (let i = 0; i < list.length; i++) {
        if (!cashDecision(list[i].code)) out.push(i);
      }
      return out;
    }

    function cashOneNextUndecided(from, includeSelf) {
      const list = cashPreviewList();
      if (!list.length) return -1;
      const start = Number.isInteger(from) ? from : 0;
      for (let k = includeSelf ? 0 : 1; k <= list.length; k++) {
        const i = (start + k) % list.length;
        if (!cashDecision(list[i].code)) return i;
      }
      return -1;
    }

    function cashPreviewCurrent() {
      const list = cashPreviewList();
      if (!list.length) return null;
      let idx = Number.isInteger(cashState.presentIdx) ? cashState.presentIdx : -1;
      if (idx < 0 || idx >= list.length) {
        /* أول كود لسه ما اتقررش هو اللي يظهر لوحده */
        const firstOpen = cashOneNextUndecided(-1, false);
        idx = firstOpen === -1 ? 0 : firstOpen;
      }
      cashState.presentIdx = idx;
      return list[idx];
    }

    function cashPreviewIsSelected(digits) {
      const current = cashPreviewCurrent();
      return Boolean(current) && cashDigits(current.code) === cashDigits(digits);
    }

    function cashPreviewReleaseUrl() {
      if (cashPreviewState.url) {
        try { URL.revokeObjectURL(cashPreviewState.url); } catch (e) { /* تجاهل */ }
        cashPreviewState.url = "";
      }
    }

    function cashPreviewMarkRows() {
      const body = document.getElementById("cashPresentBody");
      if (!body) return;
      const current = cashPreviewCurrent();
      const want = current ? cashDigits(current.code) : "";
      Array.prototype.forEach.call(body.querySelectorAll("tr[data-cash-sel]"), function (tr) {
        if (tr.dataset.cashSel === want) tr.classList.add("is-sel");
        else tr.classList.remove("is-sel");
      });
    }

    function cashPreviewScrollRowIntoView() {
      const body = document.getElementById("cashPresentBody");
      if (!body || body.closest("[hidden]")) return;
      const current = cashPreviewCurrent();
      if (!current) return;
      const tr = body.querySelector('tr[data-cash-sel="' + cashDigits(current.code) + '"]');
      if (tr && tr.scrollIntoView) tr.scrollIntoView({ block: "nearest" });
    }

    function cashPreviewSelect(digits) {
      const idx = cashPreviewIndexOf(digits);
      if (idx === -1) return;
      cashState.presentIdx = idx;
      cashPreviewState.rejectOpen = false;
      cashPreviewState.choice = "ok";
      cashPreviewMarkRows();
      cashPreviewScrollRowIntoView();
      cashPreviewPaint(true);
    }

    function cashPreviewStep(step) {
      const list = cashPreviewList();
      if (!list.length) return;
      let idx = (Number.isInteger(cashState.presentIdx) ? cashState.presentIdx : 0) + step;
      if (idx < 0) idx = list.length - 1;
      if (idx >= list.length) idx = 0;
      cashState.presentIdx = idx;
      cashPreviewState.rejectOpen = false;
      cashPreviewState.choice = "ok";
      cashPreviewMarkRows();
      cashPreviewScrollRowIntoView();
      cashPreviewPaint(true);
    }

    /* بعد القرار: نروح على اللي بعده اللي لسه ما اتقررش، ولو خلصوا نفضل مكاننا */
    function cashOneAfterDecision() {
      const list = cashPreviewList();
      const cur = Number.isInteger(cashState.presentIdx) ? cashState.presentIdx : 0;
      const next = cashOneNextUndecided(cur, false);
      if (next !== -1 && list.length) cashState.presentIdx = next;
      cashPreviewState.rejectOpen = false;
      cashPreviewState.choice = "ok";
      cashPreviewMarkRows();
      cashPreviewScrollRowIntoView();
      cashPreviewPaint(true);
      /* v172 — الفوكس يفضل على «موافق» بعد أي إعادة رسم متأخرة */
      setTimeout(function () { try { cashOneFocusApprove(); } catch (e) {} }, 120);
    }

    async function cashOneDecide(state, reason) {
      const cur = cashPreviewCurrent();
      if (!cur) return false;
      const saved = await cashDecide(cur.code, state, reason || "");
      if (saved !== true) return false;
      cashOneAfterDecision();
      return true;
    }

    function cashOneOpenReject() {
      const cur = cashPreviewCurrent();
      if (!cur) return;
      cashPreviewState.rejectOpen = true;
      const box = document.getElementById("cashOneRejectBox");
      const input = document.getElementById("cashOneReason");
      const head = document.getElementById("cashOneRejectHead");
      if (head) {
        const info = cashByCode(cur.code) || {};
        head.innerHTML = '<b dir="ltr">' + escapeHtml(cashDisplayCode(cur.code)) + "</b>" +
          (info.name ? " <span>" + escapeHtml(info.name) + "</span>" : "");
      }
      if (box) box.hidden = false;
      /* v172 — الخانة تبان في الشاشة والكيريت جواها */
      if (box) { try { box.scrollIntoView({ block: "nearest" }); } catch (e) {} }
      if (input) {
        input.value = "";
        try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
        try { input.select(); } catch (e) {}
      }
    }

    function cashOneCancelReject() {
      cashPreviewState.rejectOpen = false;
      const box = document.getElementById("cashOneRejectBox");
      if (box) box.hidden = true;
      cashOneFocusApprove();
    }

    /* v173 — الرفض بيتسجل مرة واحدة بس مهما اتنده أكتر من مسار
       (Enter من الخانة، Enter من المستند، زرار التأكيد، أو اختيار من القايمة) */
    let cashRejectSaving = false;
    let cashRejectPendingEnter = false;

    function cashOneEnterSave(ev) {
      if (cashRejectSaving) return;
      const input = document.getElementById("cashOneReason");
      /* لو المتصفح في نص تكوين (IME عربي: 229 أو isComposing)، بنستنى
         compositionend وبنسجل بعدها — ولو مفيش compositionend بنسجل بعد لحظة */
      const composing = Boolean(ev && (ev.isComposing || ev.keyCode === 229));
      if (input && (input.isComposing || composing || cashRejectPendingEnter)) {
        cashRejectPendingEnter = true;
        setTimeout(function () {
          if (cashRejectPendingEnter) { cashRejectPendingEnter = false; cashOneConfirmReject(); }
        }, 220);
        return;
      }
      cashOneConfirmReject();
    }

    async function cashOneConfirmReject() {
      if (cashRejectSaving) return;
      cashRejectSaving = true;
      try {
        await cashOneRejectSave();
      } finally {
        cashRejectSaving = false;
        cashRejectPendingEnter = false;
      }
    }

    async function cashOneRejectSave() {
      const input = document.getElementById("cashOneReason");
      const reason = String((input ? input.value : "") || "").trim();
      if (input) input.blur();
      /* v171 — Enter بيسجل الرفض حتى لو الخانة فاضية */
      /* v191 — الرفض بيتسجل في نتيجة المراجعة بس. مفيش أي سطر بيتكتب في
         شيت أخطاء الفروع هنا: الإضافة بتحصل لما هو يعلّم على السطور
         ويضغط «أضف إلى أخطاء الفروع» بنفسه. (v172 كان بيضيف على طول،
         وv190 كان بيرجع على شاشة الاستلام بعدها.)
         المستند اللي بعده والفوكس على «موافق» بيتظبطوا جوه cashOneDecide. */
      await cashOneDecide("rejected", reason);
    }

    /* ============================================================
       v189 — لف صورة المستند يمين/شمال في «مراجعة النقدي».
       المستندات الممسوحة بتيجي مقلوبة أو نايمة على جنب، فالمراجع مش
       قادر يقراها. اللف عرض بس: الملف نفسه ما بيتفتحش للكتابة ولا
       بيتغير ولا بيتحفظ منه نسخة. الزاوية بتتحفظ لكل ملف على حدة،
       فبترجع زي ما هي لما نفس المستند يظهر تاني وبعد الـRefresh.
       التخزين في localStorage مش في IndexedDB: قاعدة الجهاز فيها
       التقارير والقرارات والفولدرات، ومش عايزين نرفع نسختها عشان
       زاوية صورة.
       ============================================================ */
    const CASH_ROT_STORE_KEY = "alfa_cash_doc_rotation";
    const CASH_ROT_MAX = 400;

    function cashRotMap() {
      if (cashPreviewState.rot) return cashPreviewState.rot;
      let map = {};
      try {
        const raw = localStorage.getItem(CASH_ROT_STORE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) map = parsed;
      } catch (e) { map = {}; }
      cashPreviewState.rot = map;
      return map;
    }

    function cashRotSave() {
      try {
        const map = cashRotMap();
        const keys = Object.keys(map);
        /* سقف بسيط: أقدم الملفات بتتشال الأول عشان التخزين ما يكبرش بلا حدود */
        if (keys.length > CASH_ROT_MAX) {
          keys.slice(0, keys.length - CASH_ROT_MAX).forEach(function (k) { delete map[k]; });
        }
        localStorage.setItem(CASH_ROT_STORE_KEY, JSON.stringify(map));
      } catch (e) { /* التخزين مقفول: اللف شغال للجلسة الحالية بس */ }
    }

    function cashRotKeyOf(entry) {
      if (!entry) return "";
      return String(entry.name || "") + "|" + String(entry.path || "");
    }

    function cashRotDeg() {
      const map = cashRotMap();
      const deg = Number(map[cashPreviewState.rotKey] || 0);
      return isFinite(deg) ? (((deg % 360) + 360) % 360) : 0;
    }

    /* اللف بيتطبق على صورة المستند أو صورة أول صفحة من الـPDF.
       عارض الـPDF المدمج (iframe) وعارض المتصفح مش بيتلفوا،
       فالشريط بيختفي وقتها بدل ما يبقى زرار ما بيعملش حاجة. */
    function cashRotApply() {
      const img = document.getElementById("cashPreviewImg");
      const bar = document.getElementById("cashPreviewRotBar");
      if (bar) bar.hidden = !img;
      if (!img) return;
      const deg = cashRotDeg();
      img.style.transformOrigin = "center center";
      img.style.transform = deg ? ("rotate(" + deg + "deg)") : "";
      /* المكبّر بيمسك مقاسه بنفسه، والتمرير بيوصّل لباقي الصورة */
      if (cashPreviewState.zoom > 1) return;
      if (deg % 180 === 0) {
        img.style.maxWidth = "100%";
        img.style.maxHeight = "100%";
      } else {
        /* 90/270: العرض والطول بيتبدلوا بعد اللف، فالمقاس بيتحسب بالمقلوب
           عشان الصورة تفضل جوه المستند من غير ما تتقطع */
        const box = document.getElementById("cashPreviewBody");
        const w = Math.max(80, ((box && box.clientWidth) || 600) - 24);
        const hh = Math.max(80, ((box && box.clientHeight) || 400) - 24);
        img.style.maxWidth = hh + "px";
        img.style.maxHeight = w + "px";
      }
      img.style.width = "auto";
      img.style.height = "auto";
    }

    window.cashRotateDoc = guard(function (step) {
      const key = cashPreviewState.rotKey;
      if (!key) return;
      const map = cashRotMap();
      const deg = (((Number(map[key] || 0) + Number(step || 0)) % 360) + 360) % 360;
      if (deg) map[key] = deg;
      else delete map[key];
      cashRotSave();
      cashRotApply();
      /* الكيريت بيرجع لـ«موافق» زي ما كان: لوحة المفاتيح ما بتتغيّرش */
      try { cashOneFocusApprove(); } catch (e) { /* الشاشة مش مفتوحة */ }
    });

    function cashPreviewZoomApply() {
      const img = document.getElementById("cashPreviewImg");
      if (img) {
        if (cashPreviewState.zoom > 1) {
          img.style.maxWidth = "none";
          img.style.maxHeight = "none";
          img.style.width = (cashPreviewState.zoom * 100) + "%";
          img.style.height = "auto";
        } else {
          img.style.maxWidth = "100%";
          img.style.maxHeight = "100%";
          img.style.width = "auto";
          img.style.height = "auto";
        }
      }
      const hint = document.getElementById("cashPreviewHint");
      const isPdfNow = !!document.querySelector("#cashPreviewBody iframe");
      const isPdfImg = !!document.querySelector("#cashPreviewBody .cash-preview-pdfimg");
      if (hint && !isPdfNow) {
        const base = isPdfImg
          ? (cashPreviewState.full
              ? "صورة أول صفحة PDF · ← → تنقّل بين الزراير · Enter تنفيذ · Esc يرجّع للكارت"
              : "أول صفحة PDF · ← → تنقّل بين الزراير · Enter تنفيذ")
          : (cashPreviewState.full
              ? "← → تنقّل بين الزراير · Enter تنفيذ · F تصغير · Esc يرجّع"
              : "← → تنقّل بين الزراير · Enter تنفيذ · F تكبير");
        hint.textContent = cashPreviewState.zoom === 1
          ? base
          : ("تكبير " + Math.round(cashPreviewState.zoom * 100) + "% · Esc يرجّع الحجم · " + (cashPreviewState.full ? "F تصغير" : "F تكبير"));
      }
      /* v189 — الزوم بيعيد حساب مقاس الصورة، فالزاوية بتتطبق تاني */
      cashRotApply();
    }

    function cashPreviewZoom(next) {
      cashPreviewState.zoom = Math.min(4, Math.max(1, Math.round(next * 100) / 100));
      cashPreviewZoomApply();
    }

    function cashPreviewZoomCycle() {
      const steps = cashPreviewState.full ? [1, 2, 3, 4] : [1, 2];
      const cur = steps.indexOf(cashPreviewState.zoom);
      cashPreviewZoom(steps[(cur === -1 ? 0 : cur + 1) % steps.length]);
    }

    function cashPreviewSetFull(on) {
      const panel = document.getElementById("cashPreviewPanel");
      cashPreviewState.full = Boolean(on);
      if (panel) {
        if (cashPreviewState.full) panel.classList.add("is-full");
        else panel.classList.remove("is-full");
        const banner = document.querySelector(".db-error-banner");
        const bannerOn = banner && window.getComputedStyle(banner).display !== "none";
        const bh = bannerOn ? Math.round(banner.getBoundingClientRect().height) : 0;
        panel.style.top = cashPreviewState.full && bh ? bh + "px" : "";
        panel.style.height = cashPreviewState.full && bh ? "calc(100vh - " + bh + "px)" : "";
      }
      document.body.style.overflow = cashPreviewState.full ? "hidden" : "";
      const btn = document.getElementById("cashPreviewFullBtn");
      if (btn) btn.textContent = cashPreviewState.full ? "تصغير" : "تكبير";
      if (!cashPreviewState.full) {
        cashPreviewZoom(1);
        cashOneFitViewport();
        /* v121 — بعد Esc الصفحة بترجع لكارت المراجعة بدل ما تفضل متنزّلة تحت */
        if (panel && typeof panel.scrollIntoView === "function") {
          try { panel.scrollIntoView({ block: "start" }); } catch (e) { panel.scrollIntoView(); }
        }
      }
      cashPreviewZoomApply();
      /* v263 — بعد التكبير/التصغير الفوكس يرجعلنا على «موافق»، عشان الأسهم
         وEnter يشتغلوا على طول من غير ما تدوّر على الزرار. */
      try { cashOneFocusApprove(); } catch (e) {}
    }

    /* v168 — امتداد الملف بيبان جنب اسمه في كل مكان بيتكتب فيه اسم ملف،
       والملف اللي من غير امتداد بيقول «بدون امتداد» بدل ما يبان ناقص. */
    function cashFileExt(name) {
      const m = String(name == null ? "" : name).match(/\.([A-Za-z0-9]{1,8})$/);
      return m ? ("." + m[1].toLowerCase()) : "";
    }
    function cashFileLabel(name) {
      const ext = cashFileExt(name);
      return String(name == null ? "" : name) + (ext ? (" · " + ext) : " · بدون امتداد");
    }

    function cashPreviewPaintFiles(item) {
      const box = document.getElementById("cashPreviewFiles");
      if (!box) return;
      const files = (item && item.files) || [];
      if (files.length <= 1) { box.innerHTML = ""; return; }
      box.innerHTML = files.map(function (f, i) {
        return '<button type="button" class="btn-light cash-mini-btn' + (i === cashPreviewState.fileIdx ? " is-on" : "") +
          '" data-cash-prev-file="' + i + '">' + escapeHtml(cashFileLabel(f.name)) + "</button>";
      }).join("");
      box.querySelectorAll("[data-cash-prev-file]").forEach(function (b) {
        b.addEventListener("click", guard(function () {
          cashPreviewState.fileIdx = Number(b.dataset.cashPrevFile) || 0;
          cashPreviewState.key = "";
          cashPreviewPaint(true);
        }));
      });
    }

    function cashPreviewMissing(entry) {
      const body = document.getElementById("cashPreviewBody");
      if (!body) return;
      body.innerHTML =
        '<div class="cash-preview-msg">' +
          '<div class="cash-preview-msg-title">الملف مش موجود على الجهاز</div>' +
          '<p class="cash-mini">مفيش وصول للملف <b dir="ltr">' + escapeHtml(entry ? entry.name : "") + "</b> دلوقتي — يا إما الفولدر اتغيّر، أو الصفحة اتعملها Refresh، أو الملف اتنقل/اتشال.</p>" +
          '<button type="button" class="btn-primary cash-mini-btn" id="cashPreviewPickAgain">اختَر فولدر المستندات تاني</button>' +
        "</div>";
      const btn = document.getElementById("cashPreviewPickAgain");
      if (btn) btn.addEventListener("click", guard(function () {
        if (typeof cashPickFolder === "function") cashPickFolder();
      }));
    }

    /* ============================================================
       v122 — الـPDF بيتعرض كصورة لأول صفحة (pdf.js من CDN).
       كده الشاشة ما تبقاش فاضية لو المتصفح مش عارض الـPDF بنفسه.
       لو المكتبة نفسها مش راضية تحمّل (نت مقطوع)، بنرجع لعارض المتصفح
       القديم وبنقول للمستخدم يستخدم «فتح في تاب».
       ============================================================ */
    const CASH_PDF_SRC = "vendor/pdf.min.js";
    const CASH_PDF_WORKER_SRC = "vendor/pdf.worker.min.js";
    let cashPdfLibPromise = null;

    function cashPdfLibLoad() {
      if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
      if (cashPdfLibPromise) return cashPdfLibPromise;
      cashPdfLibPromise = new Promise(function (resolve, reject) {
        const tag = document.createElement("script");
        tag.src = window.CASH_PDF_SRC || CASH_PDF_SRC;
        tag.async = true;
        tag.onload = function () {
          if (!window.pdfjsLib) { cashPdfLibPromise = null; reject(new Error("pdf lib missing")); return; }
          try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = window.CASH_PDF_WORKER_SRC || CASH_PDF_WORKER_SRC; } catch (e) { /* تجاهل */ }
          resolve(window.pdfjsLib);
        };
        tag.onerror = function () { cashPdfLibPromise = null; reject(new Error("pdf lib load failed")); };
        document.head.appendChild(tag);
      });
      return cashPdfLibPromise;
    }

    /* رجوع لعارض المتصفح لو الصورة مش ممكن تتجهّز */
    function cashPdfEmbedFallback(box, name) {
      if (!box) return;
      box.innerHTML = '<iframe class="cash-preview-pdf" src="' + cashPreviewState.url + '" title="' + escapeHtml(name || "") + '"></iframe>';
      const hint = document.getElementById("cashPreviewHint");
      if (hint) hint.textContent = "PDF في عارض المتصفح · ← → تنقّل بين الزراير · Enter تنفيذ";
    }

    /* الصورة بتتجهّز في دالة جوه، وبيراقبها مؤقت: لو pdf.js اتأخر أو
       وقف لأي سبب، بنرجع لعارض المتصفح على طول — مفيش شاشة فاضية. */
    async function cashRenderPdfFirstInner(box, file, entry, token) {
      const lib = await cashPdfLibLoad();
      const data = await file.arrayBuffer();
      const doc = await lib.getDocument({ data: data }).promise;
      const page = await doc.getPage(1);
      const first = page.getViewport({ scale: 1 });
      const wide = Math.max(520, Math.min(1600, (box.clientWidth || 700) - 24));
      const scale = Math.min(3, Math.max(0.6, wide / first.width));
      const viewport = page.getViewport({ scale: scale });
      const canvas = document.createElement("canvas");
      canvas.className = "cash-preview-img cash-preview-pdfimg";
      canvas.id = "cashPreviewImg";
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvasContext: canvas.getContext("2d"), viewport: viewport }).promise;
      if (token !== cashPreviewState.pdfToken) return;
      const live = document.getElementById("cashPreviewBody");
      if (!live) return;
      live.innerHTML = "";
      live.appendChild(canvas);
      canvas.addEventListener("click", guard(function () { cashPreviewZoomCycle(); }));
      const hint = document.getElementById("cashPreviewHint");
      if (hint) hint.textContent = "أول صفحة PDF · ← → تنقّل بين الزراير · Enter تنفيذ · F تكبير";
      cashPreviewZoomApply();
    }

    async function cashRenderPdfFirst(box, file, entry) {
      const token = ++cashPreviewState.pdfToken;
      let timer = 0;
      try {
        await Promise.race([
          cashRenderPdfFirstInner(box, file, entry, token),
          new Promise(function (_, reject) {
            timer = setTimeout(function () { reject(new Error("pdf timeout")); }, 9000);
          })
        ]);
      } catch (e) {
        if (token !== cashPreviewState.pdfToken) return;
        cashPdfEmbedFallback(document.getElementById("cashPreviewBody"), entry && entry.name);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    /* v122 — «موافق» هو الزرار الافتراضي: الفوكس عليه أول ما الشاشة تفتح وبعد كل قرار،
       فدوسة Enter واحدة (أو كليك واحدة) بتوافق على الكود وتنقل للي بعده. */
    /* v123 — الاختيار بين «موافق» و«رفض»: الأسهم يمين/شمال بتنقّل الاختيار،
       وEnter بينفّذ اللي واقف عليه. الافتراضي «موافق» وبيرجع له بعد كل كود. */
    function cashOneChoice() {
      return cashPreviewState.choice === "no" ? "no" : "ok";
    }

    function cashOneChoiceSet(pick) {
      cashPreviewState.choice = (pick === "no") ? "no" : "ok";
      cashOneSyncChoice();
      cashOneFocusApprove();
    }

    function cashOneSyncChoice() {
      const okBtn = document.getElementById("cashPreviewApprove");
      const noBtn = document.getElementById("cashPreviewReject");
      const pick = cashOneChoice();
      if (okBtn) okBtn.classList.toggle("is-default", pick === "ok");
      if (noBtn) noBtn.classList.toggle("is-default", pick === "no");
    }

    function cashOneFocusApprove() {
      if (typeof activeScreen !== "undefined" && activeScreen !== "cashreview") return;
      if (cashPreviewState.rejectOpen) return;
      const panel = document.getElementById("cashPreviewPanel");
      if (!panel || (panel.closest && panel.closest("[hidden]"))) return;
      const act = document.activeElement;
      if (act && act !== document.body) {
        const tag = String(act.tagName || "").toUpperCase();
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || act.isContentEditable) return;
      }
      cashOneSyncChoice();
      const btn = document.getElementById(cashOneChoice() === "no" ? "cashPreviewReject" : "cashPreviewApprove");
      if (!btn || btn.disabled) return;
      try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); }
    }

    /* v123 — المستند بياخد طول الشاشة: من تحت الشريط لآخر النافذة */
    function cashOneFitViewport() {
      const panel = document.getElementById("cashPreviewPanel");
      if (!panel) return;
      if (cashPreviewState.full) { panel.style.height = ""; return; }
      if (typeof activeScreen !== "undefined" && activeScreen !== "cashreview") { panel.style.height = ""; return; }
      /* طول ثابت = الشاشة من غير شريط البرنامج، فالمراجعة وهي في النص بتاخد الشاشة كلها */
      const bar = document.querySelector(".topbar");
      const barH = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
      const h = Math.max(420, Math.round(window.innerHeight - barH - 10));
      panel.style.height = h + "px";
      cashRotApply();
    }

    /* v121 — يوم التقرير بصيغة DD/MM/YYYY زي شيت البرنامج */
    function cashOneDayText(iso) {
      const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return "";
      return m[3] + "/" + m[2] + "/" + m[1];
    }

    /* v121 — إجمالي الفرع في اليوم: من التقرير المطابَق لو موجود، وإلا من عدّادات المراجعين */
    function cashOneBranchTotal(branch) {
      const rep = cashState.report || {};
      if (Array.isArray(rep.codes) && rep.codes.length) return rep.codes.length;
      const t = (reviewCountState && reviewCountState.pendingTotals) ? reviewCountState.pendingTotals[String(branch || "")] : null;
      if (t) return Number(t.cash || 0) + Number(t.ajel || 0);
      return 0;
    }

    /* v174 — أي سطر تركيبته أجزاء بيتترجم جزء جزء */
    function cashTr(text) {
      const raw = String(text == null ? "" : text);
      try {
        if (window.AlfaI18n && window.AlfaI18n.lang === "en") return window.AlfaI18n.t(raw);
      } catch (e) { /* القاموس مش محمّل */ }
      return raw;
    }

    function cashOnePaintMeta(item) {
      const nameEl = document.getElementById("cashOneName");
      const compEl = document.getElementById("cashOneCompany");
      const amtEl = document.getElementById("cashOneAmount");
      const insEl = document.getElementById("cashOneInsurance");
      const progEl = document.getElementById("cashOneProgress");
      const leftEl = document.getElementById("cashOneLeft");
      const decEl = document.getElementById("cashOneDecided");
      const doneEl = document.getElementById("cashOneDone");
      const list = cashPreviewList();
      const info = item ? (cashByCode(item.code) || {}) : {};
      const row = item ? (cashRowOf(item.code) || {}) : {};
      /* البيانات من صف التقرير لنفس الكود — للعرض بس، مفيش أي مبلغ بيتخزن */
      if (nameEl) nameEl.textContent = item ? (info.name || "-") : "-";
      if (compEl) compEl.textContent = item ? (info.contract || "-") : "-";
      if (insEl) insEl.textContent = item ? (info.payer || "-") : "-";
      if (amtEl) {
        let amount = "";
        if (item) {
          const cashN = Number(row.cash || 0);
          const ajelN = Number(row.payer || 0);
          if (cashN > 0) amount = cashMoney(row.cash);
          else if (ajelN > 0) amount = cashMoney(row.payer);
        }
        amtEl.textContent = amount || "-";
      }
      /* v121 — بانل البيانات على اليمين: الفرع واليوم، المبلغ والتأمين، عدد المحولين، الملفات، عدد المراجعين */
      const bdEl = document.getElementById("cashOneBranchDay");
      const trEl = document.getElementById("cashOneTransfers");
      const flEl = document.getElementById("cashOneFiles");
      const rvEl = document.getElementById("cashOneReviewers");
      const rep = cashState.report || {};
      if (bdEl) {
        if (!item) {
          bdEl.textContent = "-";
        } else {
          /* v129 — اسم الفرع من الكود نفسه الأول، مش من قراءة التقرير */
          const brName = cashBranchNameOf(cashBranchOf(item.code)) || info.branchName || rep.branch || "";
          const dayPick = (cashState.days || []).filter(function (d) { return d.name === cashState.dayDirName; })[0];
          const dayText = cashOneDayText(row.day) ||
            cashOneDayText(dayPick ? dayPick.date : "") ||
            cashOneDayText(cashState.dayDirName) ||
            cashOneDayText(rep.dateTo && (rep.dateTo.iso || rep.dateTo)) ||
            cashOneDayText(rep.dateFrom && (rep.dateFrom.iso || rep.dateFrom)) ||
            cashOneDayText(cashTodayKey());
          bdEl.innerHTML = "<b>" + escapeHtml(brName || "-") + "</b>" +
            '<span class="cash-one-sub">' + escapeHtml(cashTr("النقدي") + (dayText ? " · " + dayText : "")) + "</span>";
        }
      }
      /* v179-site — «العائد» مش بيتعرض في بانل المراجع خلاص؛ المبلغ والتأمين زي v176. */
      if (trEl) {
        const n = item ? cashCodes().length : 0;
        trEl.textContent = item && n ? String(n) : "-";
      }
      if (flEl) {
        const filesNow = item ? (item.files || []) : [];
        const nf = filesNow.length;
        /* v168 — أكتر من ملف: الامتدادات بتظهر جنب العدد */
        flEl.textContent = item
          ? (nf > 1
            ? String(nf) + " · " + filesNow.map(function (f) { return cashFileExt(f.name) || "بدون امتداد"; }).join(" · ")
            : String(nf))
          : "-";
      }
      if (rvEl) {
        /* عدد المراجعين = اللي اتراجع من إجمالي الفرع في اليوم */
        const listR = cashPreviewList();
        const doneN = listR.filter(function (x) { return Boolean(cashDecision(x.code)); }).length;
        const totalN = item ? cashCodes().length : 0;
        rvEl.textContent = item ? (doneN + " من " + (totalN || listR.length)) : "-";
      }
      const undecided = cashOneUndecidedIndexes().length;
      const pos = item ? (Number(cashState.presentIdx) + 1) : 0;
      if (progEl) progEl.textContent = pos + " من " + list.length;
      if (leftEl) leftEl.textContent = undecided ? ("فاضل " + undecided) : "كلهم اتقرروا";
      const dec = item ? cashDecision(item.code) : null;
      if (decEl) {
        if (!dec) {
          decEl.hidden = true;
          decEl.className = "cash-one-decided";
          decEl.textContent = "";
        } else {
          decEl.hidden = false;
          decEl.className = "cash-one-decided " + (dec.state === "ok" ? "is-ok" : "is-no");
          decEl.textContent = dec.state === "ok"
            ? "قرارك: مستند صحيح نقدي"
            : ("قرارك: مرفوض — " + (dec.reason || "من غير سبب"));
        }
      }
      if (doneEl) {
        if (list.length && undecided === 0) {
          const okN = list.filter(function (x) { const d = cashDecision(x.code); return d && d.state === "ok"; }).length;
          doneEl.hidden = false;
          doneEl.innerHTML = "كل الأكواد اتقررت (" + list.length + " كود): صحيح نقدي " + okN + " · مرفوض " + (list.length - okN);
        } else {
          doneEl.hidden = true;
          doneEl.innerHTML = "";
        }
      }
      const reasons = (state.lookups && state.lookups.mistakes) ? state.lookups.mistakes : [];
      const dl = document.getElementById("cashOneReasons");
      if (dl) {
        dl.innerHTML = reasons.map(function (r) { return '<option value="' + escapeHtml(r) + '"></option>'; }).join("");
      }
      const box = document.getElementById("cashOneRejectBox");
      if (box) box.hidden = !cashPreviewState.rejectOpen;
    }

    async function cashPreviewPaint(force) {
      const body = document.getElementById("cashPreviewBody");
      const codeEl = document.getElementById("cashPreviewCode");
      const fileEl = document.getElementById("cashPreviewFile");
      if (!body) return;
      const item = cashPreviewCurrent();
      cashOnePaintMeta(item);
      cashOneFocusApprove();
      /* v172 — لو خانة سبب الخطأ مفتوحة، الكيريت بيفضل فيها بعد أي إعادة رسم */
      if (cashPreviewState.rejectOpen) {
        const reasonBox = document.getElementById("cashOneReason");
        if (reasonBox && document.activeElement !== reasonBox) {
          try { reasonBox.focus({ preventScroll: true }); } catch (e) { try { reasonBox.focus(); } catch (e2) {} }
        }
      }
      if (!item) {
        cashPreviewReleaseUrl();
        cashPreviewState.key = "";
        if (codeEl) codeEl.textContent = "—";
        cashPreviewPaintFiles(null);
        cashPreviewState.rotKey = "";
        body.innerHTML = '<span class="cash-mini">مفيش أكواد ليها مستند لسه.</span>';
        cashRotApply();
        return;
      }
      const digits = cashDigits(item.code);
      if (digits !== cashPreviewState.digits) {
        cashPreviewState.digits = digits;
        cashPreviewState.fileIdx = 0;
        cashPreviewState.zoom = 1;
        cashPreviewState.key = "";
      }
      const files = item.files || [];
      if (cashPreviewState.fileIdx >= files.length) cashPreviewState.fileIdx = 0;
      const entry = files[cashPreviewState.fileIdx] || null;
      if (codeEl) codeEl.textContent = cashDisplayCode(item.code);
      if (fileEl) fileEl.textContent = entry ? ("الملف: " + cashFileLabel(entry.name)) : "";
      cashPreviewPaintFiles(item);
      const key = digits + "|" + cashPreviewState.fileIdx + "|" + (entry ? entry.name : "");
      /* v189 — زاوية اللف بتاعة الملف المعروض، مش الكود */
      cashPreviewState.rotKey = cashRotKeyOf(entry);
      if (!force && key === cashPreviewState.key && cashPreviewState.url) {
        cashPreviewZoomApply();
        cashOneFitViewport();
        return;
      }
      cashPreviewReleaseUrl();
      cashPreviewState.key = key;
      if (!entry) {
        body.innerHTML = '<span class="cash-mini">مفيش ملف مرتبط بالكود ده.</span>';
        cashRotApply();
        const tb0 = document.getElementById("cashPreviewNewTab");
        if (tb0) tb0.hidden = true;
        return;
      }
      body.innerHTML = '<span class="cash-mini">بفتح الملف…</span>';
      let file = null;
      try {
        if (!entry.handle || typeof entry.handle.getFile !== "function") throw new Error("no handle");
        file = await entry.handle.getFile();
      } catch (e) {
        cashPreviewState.key = "";
        const tb1 = document.getElementById("cashPreviewNewTab");
        if (tb1) tb1.hidden = true;
        cashPreviewMissing(entry);
        return;
      }
      if (!file) { cashPreviewMissing(entry); return; }
      /* v167 — النوع من محتوى الملف مش من امتداده */
      const kind = await cashSniffKind(file);
      const isPdf = kind === "pdf";
      const url = URL.createObjectURL(file);
      cashPreviewState.url = url;
      const live = document.getElementById("cashPreviewBody");
      if (!live) return;
      const tabBtn = document.getElementById("cashPreviewNewTab");
      if (tabBtn) tabBtn.hidden = !isPdf;
      if (isPdf) {
        /* v122 — صورة أول صفحة بدل عارض المتصفح، عشان المستند يبان على طول */
        live.innerHTML = '<span class="cash-mini">بجهّز صورة المستند…</span>';
        cashRenderPdfFirst(live, file, entry);
      } else if (kind === "unknown") {
        live.innerHTML = '<span class="cash-bad">مفتوح بس مش قادر أتعرّف على نوعه من محتواه — نزّله أو افتحه من برّه.</span>';
        return;
      } else {
        live.innerHTML = '<img class="cash-preview-img" id="cashPreviewImg" alt="' + escapeHtml(entry.name) + '" src="' + url + '">';
        const img = document.getElementById("cashPreviewImg");
        if (img) {
          img.addEventListener("click", guard(function () { cashPreviewZoomCycle(); }));
        }
      }
      cashPreviewZoomApply();
      cashOneFitViewport();
    }

    function cashOneToggleList(on) {
      const wrap = document.getElementById("cashPresentWrap");
      const btn = document.getElementById("cashPresentToggle");
      if (!wrap) return;
      const show = typeof on === "boolean" ? on : wrap.hidden;
      wrap.hidden = !show;
      if (btn) btn.textContent = show ? "إخفاء القائمة" : "عرض كل الأكواد";
      if (show) cashPreviewMarkRows();
    }

    function cashPreviewHandleKey(ev) {
      if (activeScreen !== "cashreview") return;
      const t = ev.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) {
        /* v173 — Enter/Esc في خانة سبب الرفض بيتصرفوا هنا كمان، عشان يشتغلوا
           حتى لو الخانة اتعملها رسم جديد وضاع منها الربط */
        if (t.id === "cashOneReason" && cashPreviewState.rejectOpen) {
          if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); cashOneEnterSave(ev); return; }
          if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); cashOneCancelReject(); return; }
        }
        return;
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const list = cashPreviewList();
      if (!list.length) return;
      const current = cashPreviewCurrent();
      if (!current) return;
      const key = ev.key;
      if (key === "ArrowDown" || key === "ArrowUp") {
        ev.preventDefault();
        cashPreviewStep(key === "ArrowDown" ? 1 : -1);
      } else if (key === "ArrowLeft" || key === "ArrowRight") {
        ev.preventDefault();
        cashOneChoiceSet(key === "ArrowLeft" ? "no" : "ok");
      } else if (key === "Enter") {
        const okBtn = document.getElementById("cashPreviewApprove");
        const noBtn = document.getElementById("cashPreviewReject");
        if ((okBtn && document.activeElement === okBtn) || (noBtn && document.activeElement === noBtn)) return;  /* الزرار بيعمل كليك لوحده */
        ev.preventDefault();
        if (cashOneChoice() === "no") cashOneOpenReject();
        else cashOneDecide("ok", "");
      } else if (key === "a" || key === "A") {
        ev.preventDefault();
        cashOneDecide("ok", "");
      } else if (key === "r" || key === "R") {
        ev.preventDefault();
        cashOneOpenReject();
      } else if (key === "f" || key === "F") {
        ev.preventDefault();
        cashPreviewSetFull(!cashPreviewState.full);
      } else if (key === "Escape") {
        if (cashPreviewState.rejectOpen) { ev.preventDefault(); cashOneCancelReject(); }
        else if (cashPreviewState.zoom !== 1) { ev.preventDefault(); cashPreviewZoom(1); }
        else if (cashPreviewState.full) { ev.preventDefault(); cashPreviewSetFull(false); }
      }
    }

    function bindCashPreviewPanel() {
      if (!window.__cashOneResizeBound) {
        window.__cashOneResizeBound = true;
        window.addEventListener("resize", guard(function () { cashOneFitViewport(); }));
      }
      const fullBtn = document.getElementById("cashPreviewFullBtn");
      if (fullBtn && !fullBtn.dataset.bound) {
        fullBtn.dataset.bound = "1";
        fullBtn.addEventListener("click", guard(function () { cashPreviewSetFull(!cashPreviewState.full); }));
      }
      /* v189 — لف المستند يمين/شمال 90 درجة */
      const rotRight = document.getElementById("cashPreviewRotRight");
      if (rotRight && !rotRight.dataset.bound) {
        rotRight.dataset.bound = "1";
        rotRight.addEventListener("click", guard(function () { window.cashRotateDoc(90); }));
      }
      const rotLeft = document.getElementById("cashPreviewRotLeft");
      if (rotLeft && !rotLeft.dataset.bound) {
        rotLeft.dataset.bound = "1";
        rotLeft.addEventListener("click", guard(function () { window.cashRotateDoc(-90); }));
      }
      const okBtn = document.getElementById("cashPreviewApprove");
      if (okBtn && !okBtn.dataset.bound) {
        okBtn.dataset.bound = "1";
        okBtn.addEventListener("click", guard(function () { cashOneDecide("ok", ""); }));
      }
      const noBtn = document.getElementById("cashPreviewReject");
      if (noBtn && !noBtn.dataset.bound) {
        noBtn.dataset.bound = "1";
        noBtn.addEventListener("click", guard(function () { cashOneOpenReject(); }));
      }
      const prevBtn = document.getElementById("cashOnePrev");
      if (prevBtn && !prevBtn.dataset.bound) {
        prevBtn.dataset.bound = "1";
        prevBtn.addEventListener("click", guard(function () { cashPreviewStep(-1); }));
      }
      const nextBtn = document.getElementById("cashOneNext");
      if (nextBtn && !nextBtn.dataset.bound) {
        nextBtn.dataset.bound = "1";
        nextBtn.addEventListener("click", guard(function () { cashPreviewStep(1); }));
      }
      const confBtn = document.getElementById("cashOneRejectConfirm");
      if (confBtn && !confBtn.dataset.bound) {
        confBtn.dataset.bound = "1";
        confBtn.addEventListener("click", guard(function () { cashOneConfirmReject(); }));
      }
      const cancBtn = document.getElementById("cashOneRejectCancel");
      if (cancBtn && !cancBtn.dataset.bound) {
        cancBtn.dataset.bound = "1";
        cancBtn.addEventListener("click", guard(function () { cashOneCancelReject(); }));
      }
      /* v171 — Enter في خانة السبب بيسجل الرفض، وEsc بيلغي ويسيب الكود من غير قرار */
      const reasonInput = document.getElementById("cashOneReason");
      if (reasonInput && !reasonInput.dataset.bound) {
        reasonInput.dataset.bound = "1";
        reasonInput.addEventListener("keydown", guard(function (ev) {
          if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); cashOneEnterSave(ev); }
          else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); cashOneCancelReject(); }
        }));
        /* v173 — اختيار من قايمة الاقتراحات بيسجل على طول، من غير ضغطة تانية */
        reasonInput.addEventListener("change", guard(function () {
          if (!cashPreviewState.rejectOpen) return;
          if (cashRejectSaving) return;
          if (!String(reasonInput.value || "").trim()) return;
          if (document.activeElement !== reasonInput) return;
          cashOneConfirmReject();
        }));
        reasonInput.addEventListener("compositionend", guard(function () {
          if (cashRejectPendingEnter) { cashRejectPendingEnter = false; cashOneConfirmReject(); }
        }));
      }
      const togBtn = document.getElementById("cashPresentToggle");
      if (togBtn && !togBtn.dataset.bound) {
        togBtn.dataset.bound = "1";
        togBtn.addEventListener("click", guard(function () { cashOneToggleList(); }));
      }
      const tabBtn = document.getElementById("cashPreviewNewTab");
      if (tabBtn && !tabBtn.dataset.bound) {
        tabBtn.dataset.bound = "1";
        tabBtn.addEventListener("click", guard(function () {
          if (cashPreviewState.url) window.open(cashPreviewState.url, "_blank", "noopener");
        }));
      }
      const body = document.getElementById("cashPresentBody");
      if (body && !body.dataset.selBound) {
        body.dataset.selBound = "1";
        body.addEventListener("click", guard(function (ev) {
          const tr = ev.target.closest ? ev.target.closest("tr[data-cash-sel]") : null;
          if (!tr) return;
          if (ev.target.closest("button, input, a, select, textarea")) return;
          cashPreviewSelect(tr.dataset.cashSel);
        }));
      }
      if (!document.body.dataset.cashPreviewKeys) {
        document.body.dataset.cashPreviewKeys = "1";
        document.addEventListener("keydown", guard(cashPreviewHandleKey));
      }
    }

  /* ---- الأسماء اللي باقي البرنامج بينادي عليها ---- */
  root.AlfaCashPreview = Object.freeze({
    bindCashPreviewPanel: bindCashPreviewPanel,
    cashFileExt: cashFileExt,
    cashFileLabel: cashFileLabel,
    cashOneAfterDecision: cashOneAfterDecision,
    cashOneBranchTotal: cashOneBranchTotal,
    cashOneCancelReject: cashOneCancelReject,
    cashOneChoice: cashOneChoice,
    cashOneChoiceSet: cashOneChoiceSet,
    cashOneConfirmReject: cashOneConfirmReject,
    cashOneDayText: cashOneDayText,
    cashOneDecide: cashOneDecide,
    cashOneEnterSave: cashOneEnterSave,
    cashOneFitViewport: cashOneFitViewport,
    cashOneFocusApprove: cashOneFocusApprove,
    cashOneNextUndecided: cashOneNextUndecided,
    cashOneOpenReject: cashOneOpenReject,
    cashOnePaintMeta: cashOnePaintMeta,
    cashOneRejectSave: cashOneRejectSave,
    cashOneSyncChoice: cashOneSyncChoice,
    cashOneToggleList: cashOneToggleList,
    cashOneUndecidedIndexes: cashOneUndecidedIndexes,
    cashPdfEmbedFallback: cashPdfEmbedFallback,
    cashPdfLibLoad: cashPdfLibLoad,
    cashPreviewCurrent: cashPreviewCurrent,
    cashPreviewHandleKey: cashPreviewHandleKey,
    cashPreviewIndexOf: cashPreviewIndexOf,
    cashPreviewIsSelected: cashPreviewIsSelected,
    cashPreviewList: cashPreviewList,
    cashPreviewMarkRows: cashPreviewMarkRows,
    cashPreviewMissing: cashPreviewMissing,
    cashPreviewPaint: cashPreviewPaint,
    cashPreviewPaintFiles: cashPreviewPaintFiles,
    cashPreviewReleaseUrl: cashPreviewReleaseUrl,
    cashPreviewScrollRowIntoView: cashPreviewScrollRowIntoView,
    cashPreviewSelect: cashPreviewSelect,
    cashPreviewSetFull: cashPreviewSetFull,
    cashPreviewStep: cashPreviewStep,
    cashPreviewZoom: cashPreviewZoom,
    cashPreviewZoomApply: cashPreviewZoomApply,
    cashPreviewZoomCycle: cashPreviewZoomCycle,
    cashRenderPdfFirst: cashRenderPdfFirst,
    cashRenderPdfFirstInner: cashRenderPdfFirstInner,
    cashRotApply: cashRotApply,
    cashRotDeg: cashRotDeg,
    cashRotKeyOf: cashRotKeyOf,
    cashRotMap: cashRotMap,
    cashRotSave: cashRotSave,
    cashRotateDoc: cashRotateDoc,
    cashTr: cashTr
  });
  root.bindCashPreviewPanel = bindCashPreviewPanel;
  root.cashFileExt = cashFileExt;
  root.cashFileLabel = cashFileLabel;
  root.cashOneAfterDecision = cashOneAfterDecision;
  root.cashOneBranchTotal = cashOneBranchTotal;
  root.cashOneCancelReject = cashOneCancelReject;
  root.cashOneChoice = cashOneChoice;
  root.cashOneChoiceSet = cashOneChoiceSet;
  root.cashOneConfirmReject = cashOneConfirmReject;
  root.cashOneDayText = cashOneDayText;
  root.cashOneDecide = cashOneDecide;
  root.cashOneEnterSave = cashOneEnterSave;
  root.cashOneFitViewport = cashOneFitViewport;
  root.cashOneFocusApprove = cashOneFocusApprove;
  root.cashOneNextUndecided = cashOneNextUndecided;
  root.cashOneOpenReject = cashOneOpenReject;
  root.cashOnePaintMeta = cashOnePaintMeta;
  root.cashOneRejectSave = cashOneRejectSave;
  root.cashOneSyncChoice = cashOneSyncChoice;
  root.cashOneToggleList = cashOneToggleList;
  root.cashOneUndecidedIndexes = cashOneUndecidedIndexes;
  root.cashPdfEmbedFallback = cashPdfEmbedFallback;
  root.cashPdfLibLoad = cashPdfLibLoad;
  root.cashPreviewCurrent = cashPreviewCurrent;
  root.cashPreviewHandleKey = cashPreviewHandleKey;
  root.cashPreviewIndexOf = cashPreviewIndexOf;
  root.cashPreviewIsSelected = cashPreviewIsSelected;
  root.cashPreviewList = cashPreviewList;
  root.cashPreviewMarkRows = cashPreviewMarkRows;
  root.cashPreviewMissing = cashPreviewMissing;
  root.cashPreviewPaint = cashPreviewPaint;
  root.cashPreviewPaintFiles = cashPreviewPaintFiles;
  root.cashPreviewReleaseUrl = cashPreviewReleaseUrl;
  root.cashPreviewScrollRowIntoView = cashPreviewScrollRowIntoView;
  root.cashPreviewSelect = cashPreviewSelect;
  root.cashPreviewSetFull = cashPreviewSetFull;
  root.cashPreviewStep = cashPreviewStep;
  root.cashPreviewZoom = cashPreviewZoom;
  root.cashPreviewZoomApply = cashPreviewZoomApply;
  root.cashPreviewZoomCycle = cashPreviewZoomCycle;
  root.cashRenderPdfFirst = cashRenderPdfFirst;
  root.cashRenderPdfFirstInner = cashRenderPdfFirstInner;
  root.cashRotApply = cashRotApply;
  root.cashRotDeg = cashRotDeg;
  root.cashRotKeyOf = cashRotKeyOf;
  root.cashRotMap = cashRotMap;
  root.cashRotSave = cashRotSave;
  root.cashTr = cashTr;
  root.CASH_PDF_SRC = CASH_PDF_SRC;
  root.CASH_PDF_WORKER_SRC = CASH_PDF_WORKER_SRC;
  root.CASH_ROT_MAX = CASH_ROT_MAX;
  root.CASH_ROT_STORE_KEY = CASH_ROT_STORE_KEY;
  Object.defineProperty(root, "cashPdfLibPromise", { get: function () { return cashPdfLibPromise; }, configurable: true });
  Object.defineProperty(root, "cashPreviewState", { get: function () { return cashPreviewState; }, configurable: true });
  Object.defineProperty(root, "cashRejectPendingEnter", { get: function () { return cashRejectPendingEnter; }, configurable: true });
  Object.defineProperty(root, "cashRejectSaving", { get: function () { return cashRejectSaving; }, configurable: true });
  /* cashRotateDoc بيتعرّف على window جوه الكود نفسه، فبيفضل زي ما هو */
})(window);
