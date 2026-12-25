/* ===== v216 — طبقة البيانات ونداءات قاعدة البيانات =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 539–713 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('db-layer.js', 'receiving');

    /* ============================================================
       v24 — طبقة البيانات: Supabase بدل localStorage
       ============================================================ */

    let sb = null;
    let session = null;
    let profileRow = null;
    let currentProfileId = null;
    let uiSettingsId = null;
    let uiSettingsRow = null;
    let branchesFallbackUsed = false;
    let lookupsFallbackUsed = [];
    let navIgnoredKeys = [];
    let loadErrors = [];
    let permCatalog = [];
    let roleCatalog = [];
    let rolePermLinks = [];
    const profileNames = {};
    const lookupIds = { mistakes: {}, relationsReps: {}, contracts: {}, authorities: {} };

    /* v42 — أزرار الصفوف بتبعت المعرّف كنص جوه data-onclick="...('${id}')"، بينما id الصف جاي من القاعدة
       رقم (bigint/integer). المقارنة الصارمة === كانت بتفشل (5 !== "5") والدالة كانت بترجع في صمت.
       كل مقارنة معرّف بين زرار وصف لازم تعدي من هنا. */
    function sameId(a, b) {
      return a != null && b != null && String(a) === String(b);
    }

    function uuid() {
      if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
      return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    }

    function nowIso() { return new Date().toISOString(); }

    function formatTimestamp(iso) {
      if (!iso) return "";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "";
      /* v181 — في الإنجليزي التاريخ بأرقام لاتينية وبترتيب إنجليزي (كان بيفضل عربي) */
      try {
        if (window.AlfaI18n && window.AlfaI18n.lang === "en") {
          return d.toLocaleString("en-GB", { timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });
        }
      } catch (e) { /* تجاهل */ }
      return d.toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });
    }

    function uniqueStrings(list) {
      const out = [];
      (list || []).forEach(function (v) {
        const s = String(v == null ? "" : v).trim();
        if (s && out.indexOf(s) < 0) out.push(s);
      });
      return out;
    }

    /* v160 — لو التخزين اتملى، البانر بيقعد فوق شاشة النقدي وشاشة الأخطاء
       لحد ما يتفرّغ مكان أو المستخدم يقفله. */
    const STORAGE_FULL_KEY = "alfa_storage_full";
    let storageFullOn = false;
    function storageFailureOf(error) {
      if (!error) return false;
      const code = String(error.code || "");
      const msg = String(error.message || error || "");
      return code === "STORAGE_FULL" || code === "STORAGE_WRITE_FAILED" || /مساحة تخزين|QuotaExceeded|quota|storage/i.test(msg);
    }
    let storageFlagLoaded = false;
    function renderStorageBanner() {
      if (!storageFlagLoaded) {
        storageFlagLoaded = true;
        try { storageFullOn = localStorage.getItem(STORAGE_FULL_KEY) === "1"; } catch (e) {}
        /* العلم نفسه ممكن مايتكتبش وقت الامتلاء، فبنسأل التخزين بنفسه: لو حتى
           كيلوبايتين مش بيتكتبوا، يبقى لسه مليان. */
        if (!storageFullOn) {
          try {
            localStorage.setItem("alfa_storage_probe", "x".repeat(2048));
            localStorage.removeItem("alfa_storage_probe");
          } catch (e) { storageFullOn = true; }
        }
      }
      ["storageFullBannerCash", "storageFullBannerErrors"].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        if (!storageFullOn) { el.hidden = true; el.innerHTML = ""; return; }
        el.hidden = false;
        el.innerHTML = escapeHtml("مساحة تخزين النسخة التجريبية في المتصفح اتملت — أي حفظ جديد مش هيتكتب، وآخر سطور ممكن تكون ضاعت.") +
          '<span class="storage-full-sub">' +
          escapeHtml("امسح قرارات قديمة أو اقفل تبويبات تانية، وبعدين جرّب تاني. الحل الدايم: تشغيل النسخة على السيرفر، لأنها بتخزّن على السيرفر مش في المتصفح.") +
          '</span><button type="button" class="btn-light storage-full-close" data-onclick="dismissStorageBanner()">إخفاء</button>';
      });
    }
    function markStorageFull() {
      if (storageFullOn) return;
      storageFullOn = true;
      try { localStorage.setItem(STORAGE_FULL_KEY, "1"); } catch (e) {}
      renderStorageBanner();
    }
    function clearStorageFull() {
      if (!storageFullOn) return;
      storageFullOn = false;
      try { localStorage.removeItem(STORAGE_FULL_KEY); } catch (e) {}
      renderStorageBanner();
    }
    window.dismissStorageBanner = function () { clearStorageFull(); };

    function pgErrorText(error) {
      if (!error) return "خطأ غير معروف";
      try { if (storageFailureOf(error)) markStorageFull(); } catch (e) {}
      const code = error.code || "";
      const msg = error.message || String(error);
      const extra = (error.details ? " | " + error.details : "") + (error.hint ? " | " + error.hint : "");
      if (/invalid login credentials/i.test(msg)) return "اسم المستخدم أو كلمة المرور غير صحيحة";
      if (/email not confirmed/i.test(msg)) return "البريد الإلكتروني للحساب غير مؤكد";
      if (code === "42501" || /row-level security|permission denied|not allowed/i.test(msg)) {
        return "غير مسموح لك بهذه العملية بموجب صلاحيات قاعدة البيانات (RLS): " + msg + extra;
      }
      if (code === "42P01" || code === "42703") return "الجدول أو العمود غير موجود في قاعدة البيانات: " + msg + extra;
      if (code === "23505") return "القيمة مكررة ولا يسمح بها الجدول: " + msg + extra;
      if (code === "23503") return "مرجع غير موجود في جدول آخر: " + msg + extra;
      if (code === "PGRST116") return "لم يتم العثور على السجل: " + msg + extra;
      return msg + extra;
    }

    function showWriteIssue(screen, message) {
      const panel = document.getElementById("screen-" + screen);
      if (!panel) return;
      let notice = panel.querySelector(".screen-write-issue");
      if (!notice) {
        notice = document.createElement("p"); notice.className="screen-write-issue receipt-field-issue";
        notice.setAttribute("role","status"); panel.prepend(notice);
      }
      notice.textContent=message || ""; notice.hidden=!message;
    }
    function writeIssueText(label,error) {
      const definite = error?.code && !/^(?:08|PGRST5)/.test(String(error.code));
      return label + ": " + (definite ? "الطلب اترفض. " : "تعذّر تأكيد الحفظ. حدّث السجل قبل التكرار. ") + pgErrorText(error);
    }
    function reportDbError(label, error) {
      const banner = document.getElementById("dbErrorBanner");
      const detail = document.getElementById("dbErrorDetail");
      if (banner && detail) {
        detail.textContent = label + ": " + pgErrorText(error);
        banner.classList.add("show");
      }
      showToast("تعذر حفظ العملية: " + label);
      console.error("[Supabase] " + label, error);
    }

    const writeQueue = [];
    let writeBusy = false;

    function enqueueWrite(label, fn) {
      writeQueue.push({ label: label, fn: fn, screen:activeScreen });
      drainWriteQueue();
    }

    async function drainWriteQueue() {
      if (writeBusy) return;
      writeBusy = true;
      try {
        while (writeQueue.length) {
          const job = writeQueue.shift();
          try { await job.fn(); }
          catch (e) {
            showWriteIssue(job.screen, writeIssueText(job.label,e));
            window.AlfaDiagnostics.report({type:"db",stage:"writeQueue.failed",screen:job.screen,code:e && e.code});
            reportDbError(job.label, e);
          }
        }
      } finally { writeBusy = false; }
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.branchesFallbackUsed = branchesFallbackUsed;
  root.clearStorageFull = clearStorageFull;
  root.currentProfileId = currentProfileId;
  root.enqueueWrite = enqueueWrite;
  root.formatTimestamp = formatTimestamp;
  root.loadErrors = loadErrors;
  root.lookupIds = lookupIds;
  root.lookupsFallbackUsed = lookupsFallbackUsed;
  root.navIgnoredKeys = navIgnoredKeys;
  root.nowIso = nowIso;
  root.permCatalog = permCatalog;
  root.pgErrorText = pgErrorText;
  root.profileNames = profileNames;
  root.profileRow = profileRow;
  root.renderStorageBanner = renderStorageBanner;
  root.reportDbError = reportDbError;
  root.roleCatalog = roleCatalog;
  root.rolePermLinks = rolePermLinks;
  root.sameId = sameId;
  root.sb = sb;
  root.session = session;
  root.showWriteIssue = showWriteIssue;
  root.uiSettingsId = uiSettingsId;
  root.uiSettingsRow = uiSettingsRow;
  root.uniqueStrings = uniqueStrings;
  root.uuid = uuid;
  root.writeIssueText = writeIssueText;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.sb = sb;
  root.session = session;
  root.profileRow = profileRow;
  root.currentProfileId = currentProfileId;
  root.uiSettingsId = uiSettingsId;
  root.uiSettingsRow = uiSettingsRow;
  root.branchesFallbackUsed = branchesFallbackUsed;
  root.lookupsFallbackUsed = lookupsFallbackUsed;
  root.navIgnoredKeys = navIgnoredKeys;
  root.loadErrors = loadErrors;
  root.permCatalog = permCatalog;
  root.roleCatalog = roleCatalog;
  root.rolePermLinks = rolePermLinks;
  root.profileNames = profileNames;
  root.lookupIds = lookupIds;
  root.sameId = sameId;
  root.uuid = uuid;
  root.nowIso = nowIso;
  root.formatTimestamp = formatTimestamp;
  root.uniqueStrings = uniqueStrings;
  root.renderStorageBanner = renderStorageBanner;
  root.clearStorageFull = clearStorageFull;
  root.pgErrorText = pgErrorText;
  root.showWriteIssue = showWriteIssue;
  root.writeIssueText = writeIssueText;
  root.reportDbError = reportDbError;
  root.enqueueWrite = enqueueWrite;
})(window);
