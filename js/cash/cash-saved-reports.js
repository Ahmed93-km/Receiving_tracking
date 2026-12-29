/* ===== v216 — التقارير المرفوعة المحفوظة واختيار أكتر من تقرير =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 4391–4740 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-saved-reports.js', 'cashreview');

    /* ============================================================
       v111 — التقارير المرفوعة بتفضل بعد إعادة تحميل الصفحة.
       بتتخزن في IndexedDB على الجهاز ده بس: الملف الخام + الاسم +
       التاريخ. مفيش أي رفع لأي سيرفر.
       أول ما الصفحة تفتح بنقراها ونعيد تحليلها بنفس AlfaReport.readReport
       ونبني reports / activeReport / فرع الاستلام زي ما كانوا.
       وقرارات القبول/الرفض بتاعة نفس اليوم بتتخزن معاها، وبتتمسح
       بنفس زرار المسح. قرار يوم قديم مش بيظهر خالص.
       ============================================================ */
    const CASH_IDB_NAME = "alfa-cash-reports";
    const CASH_IDB_REPORTS = "reports";
    const CASH_IDB_DECISIONS = "decisions";
    /* v168 — مخزن مقابض الفولدرات المختارة (FileSystemDirectoryHandle) */
    const CASH_IDB_FOLDERS = "folders";
    let cashSavedReportsCount = 0;
    /* v111 — عدد القرارات اللي رجعت من الجهاز ولسه محتاجة مطابقة عشان تظهر على الأكواد */
    let cashRestoredDecisionCount = 0;

    function cashIdbOpen() {
      return new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error("IndexedDB مش متاح في المتصفح ده")); return; }
        /* v115 — النسخة 2: اتضاف مخزن عدّادات المراجعين
           v168 — النسخة 3: اتضاف مخزن الفولدرات المحفوظة */
        const req = indexedDB.open(CASH_IDB_NAME, 3);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(CASH_IDB_REPORTS)) db.createObjectStore(CASH_IDB_REPORTS, { keyPath: "id" });
          if (!db.objectStoreNames.contains(CASH_IDB_DECISIONS)) db.createObjectStore(CASH_IDB_DECISIONS, { keyPath: "day" });
          if (!db.objectStoreNames.contains("reviewCounts")) db.createObjectStore("reviewCounts", { keyPath: "day" });
          if (!db.objectStoreNames.contains(CASH_IDB_FOLDERS)) db.createObjectStore(CASH_IDB_FOLDERS, { keyPath: "key" });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error("تعذر فتح تخزين الجهاز")); };
      });
    }

    function cashIdbAll(storeName) {
      return cashIdbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(storeName, "readonly");
          const req = tx.objectStore(storeName).getAll();
          req.onsuccess = function () { resolve(req.result || []); };
          req.onerror = function () { reject(req.error); };
          tx.oncomplete = function () { db.close(); };
        });
      });
    }

    function cashIdbPut(storeName, value) {
      /* v249 — ملف التقرير بيرجع يتخزن على الجهاز (كان ممنوع من v140)، عشان
         التقرير يفضل مقروء بعد الريفريش من غير ما تختاره من جديد.
         الحجم بيتحكم فيه cashPersistReport: آخر ٥ تقارير بس. */
      return cashIdbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).put(value);
          tx.oncomplete = function () { db.close(); resolve(true); };
          tx.onerror = function () { db.close(); reject(tx.error); };
          tx.onabort = function () { db.close(); reject(tx.error); };
        });
      });
    }

    function cashIdbDelete(storeName, key) {
      return cashIdbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).delete(key);
          tx.oncomplete = function () { db.close(); resolve(true); };
          tx.onerror = function () { db.close(); reject(tx.error); };
        });
      });
    }

    function cashIdbClear(storeName) {
      return cashIdbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).clear();
          tx.oncomplete = function () { db.close(); resolve(true); };
          tx.onerror = function () { db.close(); reject(tx.error); };
        });
      });
    }

    function cashUpdateSavedUi() {
      const btn = document.getElementById("cashClearSavedBtn");
      const note = document.getElementById("cashSavedNote");
      const n = Number(cashSavedReportsCount || 0);
      if (btn) {
        btn.hidden = n <= 0;
        btn.textContent = "امسح التقارير المحفوظة (" + n + ")";
      }
      if (note) note.hidden = n <= 0;
    }

    /* بعد كل تقرير بيترفع: بنحفظ الملف الخام نفسه عشان نقدر نعيد تحليله */
    async function cashPersistReport(entry, buffer) {
      if (!entry || !buffer) return;
      try {
        await cashIdbPut(CASH_IDB_REPORTS, {
          id: entry.batchId,
          fileName: entry.fileName || "",
          at: entry.at || nowIso(),
          branchCode: (cashReportBranchOf(entry).code || ""),
          buffer: buffer
        });
        let rows = await cashIdbAll(CASH_IDB_REPORTS);
        /* v249 — آخر ٥ تقارير بس: الأقدم بيتشال عشان مساحة الجهاز تفضل صغيرة */
        if (rows.length > 5) {
          rows.sort(function (a, b) { return String(a.at || "").localeCompare(String(b.at || "")); });
          const extra = rows.slice(0, rows.length - 5);
          for (let i = 0; i < extra.length; i++) {
            try { await cashIdbDelete(CASH_IDB_REPORTS, extra[i].id); } catch (e2) {}
          }
          rows = await cashIdbAll(CASH_IDB_REPORTS);
        }
        cashSavedReportsCount = rows.length;
      } catch (e) {
        /* التخزين مش متاح (وضع خاص أو مساحة ممتلئة): الشغل بيكمل عادي */
      }
      cashUpdateSavedUi();
    }

    function cashTodayKey() {
      try { return String(todayCairoStr() || ""); } catch (e) { return ""; }
    }

    const cashDecisionStore = window.AlfaCashDecisionStore.create({
      put: cashIdbPut, all: cashIdbAll, remove: cashIdbDelete,
      store: CASH_IDB_DECISIONS, day: cashTodayKey,
      now: nowIso, digits: cashDigits
    });
    async function cashPersistDecisions() {
      return cashDecisionStore.save(cashState.decisions || {});
    }

    /* قرارات نفس اليوم بس. أي قرار ليوم فات بيتشال، ومش بيترجع كأنه جديد. */
    async function cashRestoreDecisions() {
      const result = await cashDecisionStore.restore(cashState.reports || []);
      if (!result) return;
      cashState.decisions = result.decisions;
      cashRestoredDecisionCount = result.count;
    }

    /* v113 — الوعد بيتسجل عشان أي رفع تقرير يستنى الرجوع من الجهاز يخلص
       قبل ما يلمس القايمة (وإلا الرفع بيتلغى لو حصل في أول ثانية) */
    let cashRestorePromise = Promise.resolve();

    async function cashRestoreReports() {
      let rows = [];
      try { rows = await cashIdbAll(CASH_IDB_REPORTS); } catch (e) { return; }
      if (!rows.length) { cashSavedReportsCount = 0; cashUpdateSavedUi(); return; }
      rows.sort(function (a, b) { return String(a.at || "").localeCompare(String(b.at || "")); });
      const restored = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        try {
          if (!window.AlfaReport || typeof window.AlfaReport.readReport !== "function" || typeof XLSX === "undefined") break;
          const parsed = window.AlfaReport.readReport(row.buffer, window.XLSX);
          if (!parsed || !parsed.ok) { try { await cashIdbDelete(CASH_IDB_REPORTS, row.id); } catch (e) {} continue; }
          restored.push({ fileName: row.fileName || "تقرير محفوظ", report: parsed, at: row.at || nowIso(), batchId: row.id });
        } catch (e) {
          /* تقرير فشل تحليله بيتشال ومش بيوقف الصفحة */
          try { await cashIdbDelete(CASH_IDB_REPORTS, row.id); } catch (err) {}
        }
      }
      cashSavedReportsCount = restored.length;
      if (restored.length) {
        cashState.reports = restored;
        const last = restored.length - 1;
        cashState.activeReport = last;
        cashState.report = restored[last].report;
        cashState.fileName = restored[last].fileName;
        cashState.batchId = restored[last].batchId;
        const repBranch = cashReportBranchOf(restored[last]).code;
        if (repBranch && !cashState.ajelBranch) cashState.ajelBranch = repBranch;
        /* v232 — التقرير اللي بيرجع من الجهاز هو المسار اللي أحمد بيفتحه في
           الغالب، وكان بيحط cashState.report من غير ما يسجّل الأعداد خالص.
           بنسجّل كل تقرير رجع، والبصمة بتمنع التكرار (نفس الملف = نفس البصمة)،
           وبناخد يوم الرفع من تاريخ الملف الأصلي (at) مش من النهاردة. */
        if (typeof workVolumeRecordReport === "function") {
          for (let i = 0; i < restored.length; i++) {
            try {
              workVolumeRecordReport(restored[i].report, restored[i].fileName,
                { at: restored[i].at, quiet: true });
            } catch (e) {}
          }
        }
      }
      /* v202 — تقرير رجع من الجهاز: بنسأل عن أكواده زي مسار القراءة بالظبط،
         عشان ما يطلعش «مش مسجل» لمجرد إن الكود قديم. */
      try {
        const codes = (typeof cashReportCodesForReceipts === "function")
          ? cashReportCodesForReceipts()
          : (cashState.report && cashState.report.codes || []).map(function (c) { return c.code || c; });
        await cashEnsureReceipts(codes);
      } catch (e) {}
      await cashRestoreDecisions();
      /* v145 — الفرع المحفوظ بيتطبّق بعد ما التقارير ترجع، وقبل أول رسم */
      cashApplyRememberedBranch();
      renderCashScreen();
      cashUpdateSavedUi();
    }

    window.cashClearSavedReports = async function () {
      const n = Number(cashSavedReportsCount || 0);
      if (n > 0 && typeof window.confirm === "function") {
        const ok = window.confirm("تمسح " + n + " تقرير محفوظ على الجهاز؟ هتحتاج ترفعهم تاني.");
        if (!ok) return;
      }
      try {
        await cashIdbClear(CASH_IDB_REPORTS);
        await cashIdbClear(CASH_IDB_DECISIONS);
      } catch (e) {}
      cashSavedReportsCount = 0;
      cashRestoredDecisionCount = 0;
      cashState.reports = [];
      cashState.activeReport = -1;
      cashState.report = null;
      cashState.fileName = "";
      cashState.match = null;
      cashState.decisions = {};
      cashState.reviewIdx = -1;
      cashState.reportError = "";
      cashState.matchNote = "";
      renderCashScreen();
      cashUpdateSavedUi();
      showToast(n ? "اتمسح " + n + " تقرير محفوظ من الجهاز" : "مفيش تقارير محفوظة");
    };

    function bindCashSavedUi() {
      const btn = document.getElementById("cashClearSavedBtn");
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", guard(function () { window.cashClearSavedReports(); }));
      }
      cashUpdateSavedUi();
    }

    /* ============================================================
       v113 — اختيار أكتر من تقرير مرة واحدة:
       كل ملف بيتحلل لوحده، والنشط = آخر ملف ناجح، وفرع الاستلام يتبعه.
       ملف فاشل بيتقال اسمه وسببه ومش بيوقف الباقي.
       نفس اسم الملف لو اترفع تاني بيستبدل القديم (في القايمة وفي التخزين).
       ============================================================ */
    function cashArabicCount(n, one, two, many) {
      if (n === 1) return one;
      if (n === 2) return two;
      return n + " " + many;
    }

    /* v175 — اختيار ملف التقرير بمقبض ملف، عشان يتفضل محفوظ على الجهاز */
    async function cashPickReport() {
      const fileInput = document.getElementById("cashReportFile");
      if (!window.showOpenFilePicker) { if (fileInput) fileInput.click(); return; }
      let handles = [];
      try {
        handles = await window.showOpenFilePicker({
          id: "alfaCashReport",
          multiple: true,
          excludeAcceptAllOption: false,
          types: [{
            description: "Excel",
            accept: {
              "application/vnd.ms-excel": [".xls"],
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"]
            }
          }]
        });
      } catch (e) {
        if (e && e.name === "AbortError") return;
        cashSetStatus("تعذّر فتح ملف التقرير: " + ((e && e.message) ? e.message : String(e)), "bad");
        renderCashScreen();
        return;
      }
      if (!handles || !handles.length) return;
      const files = [];
      for (let i = 0; i < handles.length; i++) {
        try { files.push(await handles[i].getFile()); } catch (e) {}
      }
      if (!files.length) {
        cashSetStatus("الملف المختار مقروش — جرّب تختاره تاني.", "bad");
        renderCashScreen();
        return;
      }
      await cashOnReportFiles(files);
      /* بنحفظ المقبض بس لو الملف اتقرأ فعلًا */
      const lastName = String((files[files.length - 1] || {}).name || "");
      const got = (cashState.reports || []).some(function (r) { return r.fileName === lastName; });
      if (got) await cashRememberReport(handles[handles.length - 1], lastName, nowIso());
    }

    async function cashOnReportFiles(files) {
      /* استنى الرجوع من التخزين يخلص الأول، وإلا الرفع ممكن يتلغى */
      try { await cashRestorePromise; } catch (e) {}
      const list = Array.prototype.slice.call(files || []);
      cashState.fileName = "";
      cashState.report = null;
      cashState.reportError = "";
      cashState.reportsNote = "";
      cashState.branchManual = "";
      cashState.match = null;
      cashState.decisions = {};
      cashState.reviewIdx = -1;
      cashState.matchNote = "";
      /* v111 — تقرير جديد = قرارات جديدة، فالمحفوظ بيتفضى معاه */
      cashPersistDecisions();
      if (!list.length) { renderCashScreen(); return; }

      if (!Array.isArray(cashState.reports)) cashState.reports = [];
      const failed = [];
      const okNames = [];
      const okEntries = [];
      let okCount = 0;
      let lastEntry = null;

      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        const name = (file && file.name) || "ملف بدون اسم";
        const res = await cashParseOneReport(file);
        if (!res.ok) {
          failed.push({ name: name, error: res.error });
          if (res.fatal) break;
          continue;
        }
        const entry = { fileName: name, report: res.parsed, at: nowIso(), batchId: uuid() };
        const idx = cashState.reports.findIndex(function (r) { return r.fileName === name; });
        const old = idx >= 0 ? cashState.reports[idx] : null;
        if (idx >= 0) cashState.reports[idx] = entry; else cashState.reports.push(entry);
        /* نفس اسم الملف: بنكتب الجديد الأول وبعدين نشيل القديم من التخزين،
           عشان الترتيب يبقى مضمون حتى لو الكتابة اتأخرت */
        await cashPersistReport(entry, res.buffer);
        if (old && old.batchId && old.batchId !== entry.batchId) {
          try { await cashIdbDelete(CASH_IDB_REPORTS, old.batchId); } catch (e) {}
          try {
            const left = await cashIdbAll(CASH_IDB_REPORTS);
            cashSavedReportsCount = left.length;
            cashUpdateSavedUi();
          } catch (e) {}
        }
        okCount++;
        okNames.push(name);
        lastEntry = entry;
        okEntries.push(entry);
      }

      /* النشط = آخر ملف اتحلل بنجاح، وفرع الاستلام يتبعه */
      /* v151 — كل تقرير اتقرأ بيتسجل في سجل النشاط (الملفات اللي ما اتقرتش مش حركة) */
      if (okCount) {
        addAuditLog("الحصر النقدي", "رفع تقرير: " + okNames.join(" · ") + " (" + okCount + " مقروء)", "-", "-");
      }
      if (lastEntry) {
        cashState.activeReport = cashState.reports.indexOf(lastEntry);
        cashState.report = lastEntry.report;
        cashState.fileName = lastEntry.fileName;
        cashState.batchId = lastEntry.batchId;
        const repBranch = cashReportBranchOf(lastEntry).code;
        if (repBranch) cashState.ajelBranch = repBranch;
        cashState.ajelWarning = null;
      }

      /* v232 — كل ملف اتقرأ في الدفعة بيتسجل في «حجم عمل الفروع»، مش الأخير
         بس. ورا بعض في الخلفية من غير ما يوقف الرفع، والبصمة بتمنع التكرار. */
      if (okEntries.length && typeof workVolumeRecordReport === "function") {
        (async function () {
          for (let i = 0; i < okEntries.length; i++) {
            try {
              await workVolumeRecordReport(okEntries[i].report, okEntries[i].fileName,
                { at: okEntries[i].at, quiet: okEntries.length > 1 });
            } catch (e) {}
          }
        })();
      }

      const total = list.length;
      if (failed.length) {
        const summary = "اتقرأ " + cashArabicCount(okCount, "تقرير واحد", "تقريرين", "تقارير") + " من " + total +
          " — " + cashArabicCount(failed.length, "ملف واحد", "ملفين", "ملفات") + " مش مقروءة";
        const details = failed.map(function (f) {
          return escapeHtml(f.name) + " — " + escapeHtml(f.error);
        }).join("<br>");
        cashState.reportsNote = escapeHtml(summary) +
          '<div style="margin-top:6px;font-size:11px;line-height:1.9;">' + details + "</div>";
        showToast(summary);
      } else if (total > 1) {
        showToast("اتقرأ " + cashArabicCount(okCount, "تقرير واحد", "تقريرين", "تقارير") + " من " + total);
      }

      /* v244 — ده المسار اللي بيشتغل لما ترفع تقرير (v113)، وكان بيعدّي من غير
         ما يسأل الداتابيز عن حالة الاستلام خالص، فعدّاد «مستلم / ناقص» كان
         بيفضل صفر على أي تقرير مرفوع. بقى بيسأل زي مسار الرجوع من الجهاز. */
      try {
        const codes = (typeof cashReportCodesForReceipts === "function")
          ? cashReportCodesForReceipts()
          : (cashState.report && cashState.report.codes || []).map(function (c) { return c.code || c; });
        await cashEnsureReceipts(codes);
      } catch (e) {}
      renderCashScreen();
      if (cashState.report && cashState.dirNames.length) await cashAutoPickBranchFolder();
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.CASH_IDB_FOLDERS = CASH_IDB_FOLDERS;
  root.bindCashSavedUi = bindCashSavedUi;
  root.cashIdbAll = cashIdbAll;
  root.cashIdbDelete = cashIdbDelete;
  root.cashIdbPut = cashIdbPut;
  root.cashRestorePromise = cashRestorePromise;
  root.cashTodayKey = cashTodayKey;
  root.cashUpdateSavedUi = cashUpdateSavedUi;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.cashPersistReport = cashPersistReport;
  root.cashPersistDecisions = cashPersistDecisions;
  root.cashRestoreReports = cashRestoreReports;
  root.cashPickReport = cashPickReport;
  root.cashOnReportFiles = cashOnReportFiles;
})(window);
