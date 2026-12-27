/* ===== v216 — ملف التقرير المختار وحفظه على الجهاز (Work amount) =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 8549–10181 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-report-files.js', 'cashreview');

    /* ============================================================
       v175 — ملف التقرير اللي اختاره بيفضل محفوظ على الجهاز.
       مقبض الملف (FileSystemFileHandle) بيتخزن في IndexedDB جنب مقابض
       الفولدرات، ومعاه اسم الملف ووقت آخر قراءة.
       مش بيتمسح لوحده: لا مع إعادة التحميل، ولا مع تغيير الفولدر،
       ولا مع نسخة جديدة من البرنامج. بيتغيّر بس لما يختار ملف تاني
       أو يدوس «امسح التقرير المحفوظ».
       ============================================================ */
    const CASH_REPORT_LAST = "report:last";

    /* وقت القراءة بالشكل اللي هو متعوّد عليه: 17/12 3:20 م */
    function cashReportReadText(iso) {
      const d = iso ? new Date(iso) : null;
      if (!d || isNaN(d.getTime())) return "";
      try {
        const parts = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit",
          hour: "2-digit", minute: "2-digit", hour12: true
        }).formatToParts(d);
        const g = function (t) { const p = parts.filter(function (x) { return x.type === t; })[0]; return p ? p.value : ""; };
        const hh = String(g("hour") || "").replace(/^0+/, "") || "12";
        const mm = g("minute") || "00";
        const pm = String(g("dayPeriod") || "").toUpperCase().indexOf("P") >= 0;
        /* v181 — نفس السطر بالإنجليزي: 17/12 4:03 PM بدل «م» */
        let en = false;
        try { en = Boolean(window.AlfaI18n && window.AlfaI18n.lang === "en"); } catch (e) {}
        const mark = en ? (pm ? "PM" : "AM") : (pm ? "م" : "ص");
        return g("day") + "/" + g("month") + " " + hh + ":" + mm + " " + mark;
      } catch (e) { return ""; }
    }

    async function cashRememberReport(handle, fileName, atIso) {
      if (!handle) return;
      const rec = {
        key: CASH_REPORT_LAST,
        name: String(handle.name || fileName || ""),
        fileName: String(fileName || handle.name || ""),
        handle: handle,
        at: atIso || nowIso()
      };
      try { await cashIdbPut(CASH_IDB_FOLDERS, rec); } catch (e) {}
      cashState.rememberedReport = { name: rec.name, fileName: rec.fileName, handle: handle, at: rec.at };
      try { cashRenderReport(); } catch (e) {}
    }

    async function cashLoadRememberedReport() {
      let rows = [];
      try { rows = await cashIdbAll(CASH_IDB_FOLDERS); } catch (e) { rows = []; }
      const rec = rows.filter(function (r) { return r.key === CASH_REPORT_LAST; })[0] || null;
      if (!rec || !rec.handle) {
        cashState.rememberedReport = null;
        try { cashRenderReport(); } catch (e) {}
        return;
      }
      cashState.rememberedReport = {
        name: String(rec.name || (rec.handle && rec.handle.name) || ""),
        fileName: String(rec.fileName || rec.name || (rec.handle && rec.handle.name) || ""),
        handle: rec.handle,
        at: String(rec.at || "")
      };
      try { cashRenderReport(); } catch (e) {}
    }

    /* زرار «افتح التقرير المحفوظ»: طلب الإذن جوه الضغطة، وبعدها قراءة
       نفس الملف وتمريره على نفس مسار الاختيار العادي بالظبط */
    window.cashOpenRememberedReport = async function () {
      const rec = cashState.rememberedReport;
      if (!rec || !rec.handle) { showToast("مفيش تقرير محفوظ على الجهاز"); return; }
      const name = String(rec.fileName || rec.name || "");
      const btn = document.getElementById("cashReportRememberedOpen");
      const textEl = document.getElementById("cashReportRememberedText");
      const sayText = function (t) { if (textEl) textEl.textContent = t; };
      let perm = "denied";
      try { perm = await rec.handle.queryPermission({ mode: "read" }); } catch (e) { perm = "denied"; }
      if (perm !== "granted") {
        sayText("بطلب إذن المتصفح على «" + name + "»…");
        if (btn) btn.disabled = true;
        try { perm = await rec.handle.requestPermission({ mode: "read" }); } catch (e) { perm = "denied"; }
        if (btn) btn.disabled = false;
      }
      if (perm !== "granted") {
        cashSetStatus("الإذن على التقرير المحفوظ «" + name + "» مرفوض — دوس «افتح التقرير المحفوظ» تاني واختار «السماح».", "bad");
        renderCashScreen();
        return;
      }
      let file = null;
      try { file = await rec.handle.getFile(); } catch (e) {
        const missing = e && (e.name === "NotFoundError" || e.name === "NotAllowedError");
        cashSetStatus(missing
          ? ("التقرير المحفوظ «" + name + "» مش في مكانه — الملف اتنقل أو اتغير اسمه. اختَر ملف التقرير من جديد، أو امسح المحفوظ.")
          : ("تعذّر فتح التقرير المحفوظ «" + name + "»: " + ((e && e.message) ? e.message : String(e))), "bad");
        renderCashScreen();
        return;
      }
      const realName = String((file && file.name) || name);
      /* وقت القراءة بيتحدث، والمقبض بيفضل هو هو */
      await cashRememberReport(rec.handle, realName, nowIso());
      await cashOnReportFiles([file]);
      if (cashState.report) showToast("اتقرأ التقرير المحفوظ «" + realName + "»");
    };

    window.cashForgetRememberedReport = async function () {
      const rec = cashState.rememberedReport;
      const name = rec ? String(rec.fileName || rec.name || "") : "";
      try { await cashIdbDelete(CASH_IDB_FOLDERS, CASH_REPORT_LAST); } catch (e) {}
      cashState.rememberedReport = null;
      cashSetStatus(name
        ? ("مسحت التقرير المحفوظ «" + name + "» من الجهاز — اختَر ملف التقرير من جديد.")
        : "مفيش تقرير محفوظ على الجهاز.", "info");
      renderCashScreen();
    };

    window.cashForgetRemembered = async function () {
      const rec = cashState.remembered;
      const name = rec ? String(rec.name || "") : "";
      try { await cashIdbDelete(CASH_IDB_FOLDERS, CASH_FOLDER_LAST); } catch (e) {}
      if (rec && rec.branch) { try { await cashIdbDelete(CASH_IDB_FOLDERS, cashFolderBranchKey(rec.branch)); } catch (e) {} }
      cashState.remembered = null;
      cashSetStatus(name
        ? ("مسحت الفولدر المحفوظ «" + name + "» من الجهاز — اختَر الفولدر من جديد.")
        : "مفيش فولدر محفوظ على الجهاز.", "info");
      renderCashScreen();
    };

    window.cashOpenRemembered = async function () {
      const rec = cashState.remembered;
      if (!rec || !rec.handle) { showToast("مفيش فولدر محفوظ على الجهاز"); return; }
      const name = String(rec.name || "");
      const btn = document.getElementById("cashRememberedOpen");
      const textEl = document.getElementById("cashRememberedText");
      const sayText = function (t) { if (textEl) textEl.textContent = t; };
      let perm = "denied";
      try { perm = await rec.handle.queryPermission({ mode: "read" }); } catch (e) { perm = "denied"; }
      if (perm !== "granted") {
        sayText("بطلب إذن المتصفح على «" + name + "»…");
        if (btn) btn.disabled = true;
        try { perm = await rec.handle.requestPermission({ mode: "read" }); } catch (e) { perm = "denied"; }
        if (btn) btn.disabled = false;
      }
      if (perm !== "granted") {
        cashSetStatus("الإذن على الفولدر المحفوظ «" + name + "» مرفوض — دوس «افتح الفولدر المحفوظ» تاني واختار «السماح».", "bad");
        renderCashScreen();
        return;
      }
      const ok = await cashAdoptFolder(rec.handle, { match: true });
      if (ok) showToast("اتفتح الفولدر المحفوظ «" + name + "»");
    };

    /* فولدر واحد بيتبنى هنا: من الاختيار العادي أو من الفولدر المحفوظ */
    async function cashAdoptFolder(handle, opts) {
      opts = opts || {};
      if (!handle) return false;
      const branchAtOpen = String(cashActiveBranch() || "");
      cashState.mainHandle = handle;
      cashState.branchDirName = "";
      cashState.dayDirName = "";
      cashState.branchResolved = null;
      /* v134 — فولدر جديد = الفرع التلقائي من جديد */
      cashState.branchManual = "";
      cashState.match = null;
      cashState.matchNote = "";
      cashState.reviewIdx = -1;
      cashState.prescan = null;
      cashState.scopeNote = "";
      cashState.scopeKind = "";
      cashState.folderNote = "";
      cashState.folderError = "";
      cashState.subfolderCount = 0;
      cashState.treeIsBranchFolder = false;
      /* v165 — الفولدر اتفتح خلاص: أي غلط في المشي بيتقال في الملاحظة
         والشاشة بتترسم، بدل ما تفضل فاضية كأنه ما اتختارش. */
      try {
        await cashLoadFolderTree();
      } catch (e) {
        cashState.dirNames = [];
        cashState.days = [];
        cashState.daySkipped = [];
        cashState.dayTree = null;
        cashSetStatus(cashFolderProblemText(handle, e && (e.name + ": " + e.message)), "bad");
        console.warn("cashLoadFolderTree failed", e);
        renderCashScreen();
        return false;
      }
      /* v168 — الفولدر اللي اتمسح أو اتنقل بيرجع غلط في قراءة أول مستوى */
      if (cashState.folderError) {
        cashSetStatus(cashFolderProblemText(handle, cashState.folderError), "bad");
        renderCashScreen();
        return false;
      }
      await cashRememberFolder(handle, branchAtOpen);
      await cashRefreshScope();
      /* v170 — المطابقة التلقائية بتحصل بس لما يكون فيه فولدر فرع معروف،
         عشان فولدر رئيسي جواه 40 فرع ما يتقراش كله من غير داعي */
      const canMatch = Boolean(cashState.branchDirName) || Boolean(cashState.treeIsBranchFolder) ||
        (!cashState.dirNames.length && (cashState.days || []).length > 0);
      if (opts.match && cashState.report && canMatch) {
        await cashRunMatch();
      } else {
        if (opts.match && cashState.report && !canMatch) {
          cashSetStatus("اتفتح الفولدر «" + String(handle.name || "") + "» — اختَر فولدر الفرع عشان المطابقة تبدأ.", "info");
        }
        renderCashScreen();
      }
      return true;
    }

    /* رسالة لكل حالة: الفولدر اتمسح/اتنقل، الإذن مرفوض، أو أي غلط تاني */
    function cashFolderProblemText(handle, message) {
      const name = String((handle && handle.name) || "");
      const msg = String(message || "");
      if (/NotFoundError/i.test(msg)) {
        /* الفولدر مش موجود: الشاشة مش بتدّعي إنه مفتوح */
        cashState.mainHandle = null;
        cashState.dirNames = [];
        cashState.days = [];
        cashState.dayDirName = "";
        cashState.branchDirName = "";
        cashState.scopeNote = "";
        cashState.remembered = null;
        try { cashIdbDelete(CASH_IDB_FOLDERS, CASH_FOLDER_LAST); } catch (e) {}
        return "الفولدر المحفوظ «" + name + "» مش موجود على الجهاز — يمكن اتنقل أو اتغيّر اسمه. اختَر الفولدر من جديد من «اختَر فولدر المستندات».";
      }
      if (/NotAllowedError|SecurityError/i.test(msg)) {
        cashState.mainHandle = null;
        cashState.dirNames = [];
        cashState.days = [];
        cashState.scopeNote = "";
        return "المتصفح مش سايب البرنامج يقرا «" + name + "» — الإذن مرفوض، جرّب تاني واختار «السماح».";
      }
      return "الفولدر اتفتح (" + name + ") بس تعذّر قراءة اللي جواه: " + (msg || "خطأ غير معروف") +
        " — جرّب تاني، أو اختَر فولدر الفرع بنفسه.";
    }

    /* المقبض اللي المطابقة هتقرا منه + وصفه، عشان الشاشة تقول النطاق قبل الضغط */
    async function cashResolveScanHandle() {
      if (!cashState.mainHandle) return null;
      let scanHandle = cashState.mainHandle;
      let scope = { kind: "main", branch: "", day: "" };
      if (cashState.branchDirName) {
        const branchDir = await cashChildDir(cashState.mainHandle, cashState.branchDirName);
        scanHandle = branchDir || null;
        scope = { kind: "branch", branch: cashState.branchDirName, day: "" };
        if (cashState.dayDirName && branchDir) {
          /* v164 — اليوم ممكن يكون أعمق من مستوى: بنفتحه بمساره */
          const picked = (cashState.days || []).filter(function (d) { return d.name === cashState.dayDirName; })[0];
          let dayDir = null;
          if (picked && picked.path && picked.path.length) dayDir = await cashHandleForPath(branchDir, picked.path);
          if (!dayDir) dayDir = await cashChildDir(branchDir, cashState.dayDirName);
          if (dayDir) {
            scanHandle = dayDir;
            scope = { kind: "day", branch: cashState.branchDirName, day: cashState.dayDirName };
          }
        }
      } else if (cashState.dayDirName) {
        /* v132 — الفولدر المفتوح هو فولدر الفرع: اليوم بيتقرا منه على طول */
        const dayDir = await cashChildDir(cashState.mainHandle, cashState.dayDirName);
        if (dayDir) {
          scanHandle = dayDir;
          scope = { kind: "day", branch: "", day: cashState.dayDirName };
        }
      }
      if (!scanHandle) return null;
      scope.handle = scanHandle;
      scope.key = [String(cashState.mainHandle.name || ""), scope.kind, scope.branch, scope.day].join("|");
      return scope;
    }

    /* v168 — قبل «مطابقة الأكواد»: الشاشة بتقول بتقرا منين وكام ملف،
       والقراءة نفسها بتتخزن وتستخدم في المطابقة فمفيش قراءة مرتين */
    async function cashRefreshScope() {
      const scope = await cashResolveScanHandle();
      cashState.scopeNote = "";
      cashState.scopeKind = "";
      cashState.prescan = null;
      if (!scope) { try { cashRenderFolder(); } catch (e) {} return; }
      const code = String(cashActiveBranch() || "");
      if (scope.kind === "main") {
        const n = (cashState.dirNames || []).length;
        cashState.scopeKind = "main";
        cashState.scopeNote = cashTr("الفولدر الرئيسي") + ": " + n + " " + cashTr("فولدر فرعي") +
          (n ? " (" + (cashState.dirNames || []).slice(0, 3).join(" · ") + (n > 3 ? " و" + (n - 3) + " غيرهم" : "") + ")" : "") +
          " — المطابقة كده هتقرا اللي جوه الفولدر كله. اختَر فولدر الفرع من خانة «فولدر الفرع» عشان تقرا أيام الفرع بس وتخلص أسرع.";
        try { cashRenderFolder(); } catch (e) {}
        return;
      }
      cashState.scopeKind = scope.kind;
      const head = scope.kind === "day"
        ? ("اليوم المختار «" + scope.day + "» في فولدر الفرع «" + scope.branch + "»")
        : ("فولدر الفرع «" + scope.branch + "»" + (code ? " — الفرع " + code : ""));
      cashState.scopeNote = cashTr(head) + " — " + cashTr("بعدّ الملفات اللي هتتقرا…");
      try { cashRenderFolder(); } catch (e) {}
      const token = ++cashState.scopeToken;
      let res = null;
      try {
        res = await window.AlfaCore.scanDirectory(scope.handle, {
          shouldStop: function () { return token !== cashState.scopeToken; }
        });
      } catch (e) { res = null; }
      if (token !== cashState.scopeToken) return;
      if (!res || res.stopped) {
        cashState.scopeNote = cashTr(head) + " — " + cashTr("تعذّر عدّ الملفات دلوقتي؛ المطابقة هتعدهم لما تدوس «مطابقة الأكواد».");
        try { cashRenderFolder(); } catch (e) {}
        return;
      }
      cashState.prescan = { key: scope.key, res: res };
      const files = (res.files || []).length;
      const days = (cashState.days || []).length;
      const scopeParts = [head];
      if (scope.kind === "branch") scopeParts.push("هيتقرا أيامه بس (" + days + " فولدر يوم)");
      scopeParts.push(files + " ملف هما اللي هيتقروا");
      if (res.noExt) scopeParts.push("منهم " + res.noExt + " من غير امتداد");
      if (res.unsupported) scopeParts.push(res.unsupported + " ملف اسمه مفيهوش أرقام مش هيتقرا");
      scopeParts.push("القراءة جاهزة");
      cashState.scopeNote = scopeParts.map(cashTr).join(" · ");
      try { cashRenderFolder(); } catch (e) {}
    }

    /* v132 — تاريخ فولدر اليوم: الشكل الكامل بيتقرا من محرّك الإضافة،
       والشكل الناقص (15/12) بيتقرا هنا ويوم الأول دايمًا، والسنة الحالية. */
    function cashIsoDay(y, m, d) {
      y = parseInt(y, 10); m = parseInt(m, 10); d = parseInt(d, 10);
      if (!(y >= 2000 && y <= 2100) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return "";
      const dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return "";
      return y + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
    }

    function cashShortDateInName(name) {
      const raw = String(name == null ? "" : name);
      const s = window.AlfaCore.toAsciiDigits ? window.AlfaCore.toAsciiDigits(raw) : raw;
      /* رقمين + فاصل + رقمين، ومش جزء من تاريخ تلات أجزاء */
      const re = /(^|\D)(\d{1,2})\s*([-_.\/])\s*(\d{1,2})(?!\s*[-_.\/]\s*\d)(?!\d)/g;
      let m;
      while ((m = re.exec(s)) !== null) {
        let a = parseInt(m[2], 10), b = parseInt(m[4], 10);
        let d = a, mo = b;
        if (a > 12 && b <= 12) { d = a; mo = b; }            /* 15/12 — يوم الأول */
        else if (b > 12 && a <= 12) { d = b; mo = a; }       /* 12/15 — الشكل التاني */
        else if (a <= 12 && b <= 12) { d = a; mo = b; }      /* 15/12 دايمًا يوم/شهر */
        else { continue; }
        const now = new Date();
        let iso = cashIsoDay(now.getFullYear(), mo, d);
        if (!iso) continue;
        /* فولدر بتاريخ لسه بعيد عن النهارده (أكتر من 45 يوم) يبقى سنة فاتت */
        const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        const t = Date.parse(iso + "T00:00:00Z");
        if (t - todayUtc > 45 * 86400000) iso = cashIsoDay(now.getFullYear() - 1, mo, d) || iso;
        return iso;
      }
      return "";
    }

    function cashDayFolders(names) {
      const out = [];
      (names || []).forEach(function (name) {
        const full = window.AlfaCore.detectDateInName ? window.AlfaCore.detectDateInName(name) : null;
        const day = full || cashShortDateInName(name);
        if (day) out.push({ name: name, date: day, shortYear: !full });
      });
      out.sort(function (a, b) {
        if (a.date === b.date) return a.name < b.name ? -1 : 1;
        return a.date < b.date ? 1 : -1;
      });
      return out;
    }

    /* v166 — ليه الكود ده مش لاقي ملف؟ بنقيس مسافة التعديل بين أرقام الاسم
       وأرقام الكود، وبنطلّع أقرب الأسماء بالمسار، وعدد الملفات اللي ملهاش
       أرقام خالص — عشان السبب يبان بدل ما يفضل تخمين. */
    function cashEditDistance(a, b) {
      const s1 = String(a || ""), s2 = String(b || "");
      if (!s1.length) return s2.length;
      if (!s2.length) return s1.length;
      let prev = new Array(s2.length + 1);
      let cur = new Array(s2.length + 1);
      for (let j = 0; j <= s2.length; j++) prev[j] = j;
      for (let i = 1; i <= s1.length; i++) {
        cur[0] = i;
        for (let j = 1; j <= s2.length; j++) {
          const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        }
        const t = prev; prev = cur; cur = t;
      }
      return prev[s2.length];
    }

    function cashMissingDiagnostics(code) {
      const digits = cashDigits(code);
      const files = cashState.files || [];
      const out = {
        code: digits, total: files.length, withDigits: 0, noDigits: 0,
        exact: 0, near8: 0, near6: 0, candidates: [], noDigitSamples: []
      };
      const p8 = digits.slice(0, 8), p6 = digits.slice(0, 6);
      files.forEach(function (f) {
        let concat = "";
        try { concat = String((window.AlfaCodes && window.AlfaCodes.fileDigitKeys) ? window.AlfaCodes.fileDigitKeys(f.name).concat : ""); } catch (e) { concat = ""; }
        if (!concat) {
          out.noDigits++;
          if (out.noDigitSamples.length < 6) out.noDigitSamples.push(f.name);
          return;
        }
        out.withDigits++;
        if (concat === digits) { out.exact++; return; }
        const hit8 = p8 && concat.indexOf(p8) !== -1;
        const hit6 = p6 && concat.indexOf(p6) !== -1;
        if (!hit8 && !hit6) return;
        if (hit8) out.near8++; else out.near6++;
        out.candidates.push({
          name: f.name,
          path: f.path || f.name,
          digits: concat,
          why: hit8 ? "فيه أول 8 أرقام من الكود" : "فيه أول 6 أرقام من الكود",
          dist: cashEditDistance(concat, digits)
        });
      });
      out.candidates.sort(function (a, b) { return a.dist - b.dist; });
      out.candidates = out.candidates.slice(0, 8);
      return out;
    }

    function cashMissingList() {
      return ((cashState.match || {}).missing || []).slice();
    }

    /* v166 — لوحة «ليه؟» في شاشة المراجعة */
    window.cashShowDiagnostics = function (code) {
      const panel = document.getElementById("cashDiagPanel");
      if (!panel) return;
      /* v169 — التفاصيل كلها هنا: شكل الفولدر اللي اتقرا، مصدر الفرع، والعدّادات */
      const summary = [cashState.scopeNote, cashState.matchNote, cashState.folderNote, cashState.reportDetail]
        .filter(function (t) { return String(t || "").trim(); });
      const summaryHtml = summary.length
        ? '<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">' + summary.map(escapeHtml).join("<br>") + "</p>"
        : "";
      const closeBtn = '<button type="button" class="btn-light" style="padding:6px 12px;font-size:12px;" data-onclick="cashCloseDiagnostics()">إغلاق</button>';
      if (!code) {
        panel.hidden = false;
        panel.innerHTML =
          '<div class="card-title" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
            "<span>ملخص قراءة الفولدر والمطابقة</span>" +
            '<span style="display:flex;gap:8px;">' + closeBtn + "</span>" +
          "</div>" +
          (summaryHtml || '<p style="margin:0;font-size:12px;color:var(--muted);">لسه مفيش قراءة.</p>') +
          '<p style="margin:6px 0 0;font-size:12px;color:var(--muted);">افتح «ليه؟» جنب أي كود ناقص تشوف أقرب الملفات ليه.</p>';
        try { panel.scrollIntoView({ block: "center" }); } catch (e) {}
        return;
      }
      const d = cashMissingDiagnostics(code);
      const rows = d.candidates.length
        ? d.candidates.map(function (c) {
          return '<tr><td dir="ltr" style="text-align:center;">' + escapeHtml(cashFileLabel(c.name)) + "</td>" +
            '<td dir="ltr" style="font-size:11px;">' + escapeHtml(c.path) + "</td>" +
            "<td>" + escapeHtml(c.why) + "</td>" +
            '<td dir="ltr" style="text-align:center;">' + c.dist + "</td></tr>";
        }).join("")
        : '<tr><td colspan="4" class="cash-empty">مفيش أي ملف قريب من الأرقام دي في اللي اتقرا.</td></tr>';
      panel.hidden = false;
      panel.innerHTML =
        '<div class="card-title" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
          "<span>ليه الكود " + escapeHtml(d.code) + " مش لاقي ملف؟</span>" +
          '<span style="display:flex;gap:8px;">' +
            '<button type="button" class="btn-light" style="padding:6px 12px;font-size:12px;" data-onclick="cashCopyMissing()">نسخ الناقص</button>' +
            '<button type="button" class="btn-light" style="padding:6px 12px;font-size:12px;" data-onclick="cashCloseDiagnostics()">إغلاق</button>' +
          "</span>" +
        "</div>" +
        summaryHtml +
        '<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">' +
          escapeHtml("الملفات اللي اتقرت: " + d.total + " · منها " + d.withDigits + " باسم فيه أرقام، و" + d.noDigits + " باسم مفيهوش أي رقم" +
            (d.noDigitSamples.length ? " (زي: " + d.noDigitSamples.join(" · ") + ")" : "") +
            " · مطابق بالظبط للأرقام: " + d.exact + " · فيه أول 8 أرقام: " + d.near8 + " · فيه أول 6 أرقام: " + d.near6) +
        "</p>" +
        '<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">' +
          escapeHtml("اترفض في القراءة: " + ((cashState.scanRejected || {}).count || 0) + " ملف لأن اسمه مفيهوش أي أرقام" +
            (((cashState.scanRejected || {}).samples || []).length ? " (زي: " + cashState.scanRejected.samples.join(" · ") + ")" : "") +
            " · ملفات من غير امتداد اتقرت: " + ((cashState.scanRejected || {}).noExt || 0) +
            " · ملفات أرقامها أقل من 6 (مش ممكن تطابق كود): " + ((cashState.scanRejected || {}).shortDigits || 0)) +
        "</p>" +
        '<div class="table-wrap"><table><thead><tr><th style="width:26%;">الملف</th><th style="width:44%;">المسار جوه الفولدر</th><th style="width:20%;">ليه قريب</th><th style="width:10%;">فرق الأرقام</th></tr></thead><tbody>' +
        rows + "</tbody></table></div>";
      try { panel.scrollIntoView({ block: "center" }); } catch (e) {}
    };
    window.cashCloseDiagnostics = function () {
      const panel = document.getElementById("cashDiagPanel");
      if (panel) { panel.hidden = true; panel.innerHTML = ""; }
    };
    window.cashCopyMissing = guard(function () {
      const list = cashMissingList();
      if (!list.length) { showToast("مفيش أكواد ناقصة في المطابقة الحالية"); return; }
      const text = list.join("\n");
      const done = function () { showToast("اتنسخ " + list.length + " كود ناقص"); };
      const fallback = function () {
        try {
          const ta = document.createElement("textarea");
          ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta); done();
        } catch (e) { showToast("النسخ مش متاح في المتصفح ده"); }
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(fallback); return; }
      } catch (e) {}
      fallback();
    });

    /* v164 — فولدرات الأيام بتتلقى على أي عمق. شكله الحقيقي:
       main / «فرع ...» / «12-2026» / «16-12-2026» / صور بأسماء الأكواد.
       «12-2026» فولدر شهر مش يوم، وقبل كده كان بيتحسب غلاف والباقي يتوه.
       بنمشي: أي فولدر اسمه تاريخ (كامل أو ناقص) = فولدر يوم وبنقف عنده،
       وأي فولدر تاني (شهر/سنة/غلاف) بنعدّيه وننزل جواه. */
    async function cashCollectDayFolders(rootHandle, opts) {
      const options = opts || {};
      const out = [];
      let wrappers = 0;
      let looseFiles = 0;
      const wrapperNames = [];
      const readErrors = [];
      const queue = [{ handle: rootHandle, path: [], isRoot: true }];
      /* v166 — الحد عالي جدًا وبنقول لو اتوقفنا، عشان مايتوهش فولدر بسكوت */
      const guard = 20000;
      let steps = 0;
      let truncated = false;
      while (queue.length && steps < guard) {
        steps++;
        if (steps === guard && queue.length) truncated = true;
        const cur = queue.shift();
        if (!cur.isRoot) {
          const day = cashDayFolders([cur.handle.name || ""])[0];
          if (day) {
            out.push({ name: cur.handle.name, date: day.date, shortYear: day.shortYear, path: cur.path.slice(), depth: cur.path.length });
            continue;
          }
          wrappers++;
          if (cur.path.length === 1 && wrapperNames.length < 6) wrapperNames.push(cur.handle.name);
        }
        let kids;
        try { kids = await window.AlfaCore.listChildren(cur.handle); } catch (e) { readErrors.push({ dir: cur.handle && cur.handle.name, message: (e && e.message) ? e.message : String(e) }); continue; }
        if (kids && kids.errors && kids.errors.length) kids.errors.forEach(function (er) { readErrors.push({ dir: (cur.handle && cur.handle.name) || "", message: er.message || "مقدرتش أقرا الفولدر" }); });
        looseFiles += (kids.files || []).filter(function (f) { return cashSupportedName(f.name); }).length;
        (kids.dirs || []).forEach(function (d) {
          queue.push({ handle: d.handle || d, path: cur.path.concat([d.name]), isRoot: false });
        });
      }
      out.sort(function (a, b) {
        if (a.date === b.date) return a.name < b.name ? -1 : 1;
        return a.date < b.date ? 1 : -1;
      });
      return { days: out, wrappers: wrappers, wrapperNames: wrapperNames, looseFiles: looseFiles, readErrors: readErrors, steps: steps, truncated: truncated };
    }

    /* v164 — مسار فولدر اليوم من جوه فولدر الفرع، عشان نفتحه للقراءة */
    async function cashHandleForPath(rootHandle, path) {
      let handle = rootHandle;
      const parts = path || [];
      for (let i = 0; i < parts.length; i++) {
        if (!handle) return null;
        const next = await cashChildDir(handle, parts[i]);
        if (!next) return null;
        handle = next;
      }
      return handle;
    }

    /* v170 — اسم فولدر غلاف (شهر زي «12-2026» أو يوم زي «16-12-2026»)
       مش اسم فرع. الفرق ده هو اللي بيمنع قايمة فولدرات الفرع إنها تتفضّى. */
    function cashLooksLikeWrapperName(name) {
      const n = String(name == null ? "" : name).trim();
      if (!n) return false;
      if (cashDayFolders([n])[0]) return true;
      return /^\d{1,2}\s*[-_/.]\s*\d{4}$/.test(n) ||
        /^\d{4}\s*[-_/.]\s*\d{1,2}$/.test(n) ||
        /^\d{1,2}\s*[-_/.]\s*\d{1,2}\s*[-_/.]\s*\d{4}$/.test(n);
    }

    async function cashLoadFolderTree() {
      const main = cashState.mainHandle;
      cashState.dirNames = [];
      cashState.days = [];
      cashState.daySkipped = [];
      if (!main) { renderCashScreen(); return; }
      if (!window.AlfaCore || typeof window.AlfaCore.listChildren !== "function") {
        cashSetStatus("محرّك قراءة الفولدرات مش محمّل في الصفحة — أعد تحميل الصفحة وجرّب تاني.", "bad");
        renderCashScreen();
        return;
      }
      const kids = await window.AlfaCore.listChildren(main);
      /* v168 — غلط في قراءة أول مستوى (فولدر اتمسح/اتنقل أو إذن اتسحب)
         بيتقال في رسالته، مش بيتساب كأن الفولدر فاضي */
      cashState.folderError = (kids.errors && kids.errors.length)
        ? String((kids.errors[0] && kids.errors[0].message) || "")
        : "";
      const hasFilesHere = kids.files.some(function (f) { return cashSupportedName(f.name); });
      cashState.dirNames = kids.dirs.map(function (d) { return d.name; });
      if (hasFilesHere && !cashState.dirNames.length) {
        /* الفولدر اللي اتفتح هو فولدر المستندات نفسه */
        cashState.folderNote = "الفولدر اللي اخترته فيه الملفات على طول.";
      } else {
        cashState.folderNote = "الفولدر فيه " + cashState.dirNames.length + " فولدر فرعي" +
          (hasFilesHere ? " و" + kids.files.length + " ملف في الجذر." : ".");
      }
      cashState.dayTree = null;
      cashState.subfolderCount = cashState.dirNames.length;
      cashState.treeIsBranchFolder = false;
      renderCashScreen();
      await cashAutoPickBranchFolder();
      /* v132 — لو الفولدر اللي اتفتح هو فولدر الفرع نفسه (جواه فولدرات أيام)،
         الأيام بتظهر في «اليوم» على طول بدل ما تفضل مخفية.
         v170 — المشي ده بيتعمل بس لما اللي جوه يبان شهر/يوم. لو جوه الفولدر
         فولدرات فروع (زي «072 - …»)، القايمة بتفضل زي ما هي والمشي مايتعملش:
         قبل كده المشي كان بيلاقي أيام جوه الفروع ويفضّي القايمة، فخانة
         «فولدر الفرع» كانت تفضل فاضية ومايقدرش يختار فرع (الفولدر المحفوظ
         «AMG - Alfa Medical Group» طلع كده). */
      const onlyWrappers = cashState.dirNames.length > 0 && cashState.dirNames.every(cashLooksLikeWrapperName);
      if (!cashState.branchDirName && !cashState.days.length && onlyWrappers) {
        /* v164 — نفس المشي هنا كمان: الشكل ممكن يكون فولدر فرع جواه شهر جواه يوم */
        const tree = await cashCollectDayFolders(main);
        if (tree.days.length) {
          cashState.treeIsBranchFolder = true;
          cashState.daySkipped = tree.wrapperNames.slice();
          cashState.dirNames = [];
          cashState.days = tree.days;
          cashState.dayTree = { wrappers: tree.wrappers, looseFiles: tree.looseFiles, days: tree.days.length, branch: "" };
          cashState.folderNote = "الفولدر اللي اخترته هو فولدر الفرع — " + tree.days.length + " فولدر يوم جواه" +
            (tree.wrappers ? " (" + tree.wrappers + " فولدر غلاف/شهر اتعدّى)" : "") + "، وبيظهروا في «اليوم».";
          renderCashScreen();
        }
      }
      /* v170 — حارس: الفولدر جواه فولدرات بس خانة «فولدر الفرع» طلعت فاضية
         يبقى فيه حاجة غلط — بنقولها بدل ما يسيب القايمة فاضية */
      if (cashState.subfolderCount > 0 && !cashState.dirNames.length &&
          !cashState.treeIsBranchFolder && !cashState.days.length) {
        cashSetStatus("مش قادر أعرض فولدرات الفرع اللي جوه «" + String(main.name || "") + "» — جرّب تختار الفولدر تاني.", "bad");
      }
    }

    async function cashAutoPickBranchFolder() {
      if (!cashState.dirNames.length) {
        await cashSelectBranchFolder("");
        return;
      }
      const info = cashReportBranchInfo();
      const picked = window.AlfaCore.pickBranchFolder(cashState.dirNames, { code: info.code, label: info.label });
      if (picked && picked.best) {
        await cashSelectBranchFolder(picked.best);
        return;
      }
      cashState.branchDirName = "";
      cashState.days = [];
      cashState.dayDirName = "";
      renderCashScreen();
    }

    async function cashSelectBranchFolder(name) {
      cashState.branchDirName = name || "";
      cashState.branchResolved = null;
      /* v134 — اختيار فولدر فرع جديد بيرجّع الفرع التلقائي */
      cashState.branchManual = "";
      cashState.dayDirName = "";
      cashState.days = [];
      cashState.daySkipped = [];
      cashState.match = null;
      cashState.reviewIdx = -1;
      if (!name) { renderCashScreen(); return; }
      const dir = await cashChildDir(cashState.mainHandle, name);
      if (dir) {
        try {
          const tree = await cashCollectDayFolders(dir);
          cashState.days = tree.days;
          cashState.daySkipped = tree.wrapperNames.slice();
          cashState.dayTree = { wrappers: tree.wrappers, looseFiles: tree.looseFiles, days: tree.days.length, branch: name,
            steps: tree.steps, truncated: tree.truncated, readErrors: (tree.readErrors || []).length };
          /* v165 — لو فولدر جوه الفرع ما اتقراش (صلاحيات مثلًا)، بنقول كده */
          if (tree.readErrors && tree.readErrors.length) {
            cashState.folderNote = "مقدرتش أقرا " + tree.readErrors.length + " فولدر جوه «" + name + "»: " +
              tree.readErrors[0].message + " — الباقي اتقرا عادي.";
            cashSetStatus("مقدرتش أقرا " + tree.readErrors.length + " فولدر جوه «" + name + "» — الباقي اتقرا عادي.", "bad");
          }
        } catch (e) {
          /* v165 — الفولدر الفرعي مش مقروء: بنقول كده بدل ما اليوم يفضل فاضي بسكوت */
          cashState.days = [];
          cashState.daySkipped = [];
          cashState.dayTree = null;
          cashState.folderNote = "فولدر الفرع «" + name + "» اتفتح بس تعذّر قراءة اللي جواه: " +
            ((e && e.message) ? e.message : String(e)) + " — المطابقة هتقرا الفولدر زي ما هو.";
          cashSetStatus("تعذّر قراءة فولدر الفرع «" + name + "» — المطابقة هتقرا الفولدر زي ما هو.", "bad");
          console.warn("cashCollectDayFolders failed", e);
        }
      }
      renderCashScreen();
    }

    async function cashRunMatch() {
      const r = cashState.report;
      if (!r) { showToast("اختَر تقرير الـ Work amount الأول"); return; }
      /* v168 — نفس نطاق القراءة اللي الشاشة عرضته، والقراءة اللي فوق بتتستخدم */
      const scope = await cashResolveScanHandle();
      const scanHandle = scope ? scope.handle : null;
      if (!scanHandle) { showToast("اختَر فولدر المستندات الأول"); return; }
      if (!window.AlfaCore) { showToast("محرّك المطابقة مش محمّل في الصفحة. أعد تحميل الصفحة."); return; }

      cashState.scanToken++;
      const token = cashState.scanToken;
      cashState.pushBanner = null;
      cashState.doneScrollKey = "";
      let res = null;
      if (cashState.prescan && cashState.prescan.key === scope.key) {
        res = cashState.prescan.res;
        cashState.prescan = null;
        cashState.matchNote = "بستخدم قراءة الفولدر اللي فوق (" + ((res.files || []).length) + " ملف) — مش بقرا تاني.";
        cashSetStatus("بستخدم قراءة الفولدر اللي فوق (" + ((res.files || []).length) + " ملف)…", "info");
      } else {
        cashState.matchNote = "بقرأ أسماء الملفات…";
        cashSetStatus("بقرأ أسماء الملفات…", "info");
      }
      renderCashScreen();
      if (!res) try {
        res = await window.AlfaCore.scanDirectory(scanHandle, {
          onProgress: function (n) {
            if (token !== cashState.scanToken) return;
            cashSetStatus("بقرأ أسماء الملفات… " + n + " ملف", "info");
          },
          shouldStop: function () { return token !== cashState.scanToken; }
        });
      } catch (e) {
        cashState.matchNote = "تعذر قراءة الفولدر: " + ((e && e.message) ? e.message : String(e));
        cashSetStatus("تعذّر قراءة الفولدر: " + ((e && e.message) ? e.message : String(e)) + " — اختَر الفولدر من جديد.", "bad");
        renderCashScreen();
        return;
      }
      if (token !== cashState.scanToken) return;
      cashState.files = res.files || [];
      cashState.unreadable = res.unsupported || 0;
      cashState.scanErrors = res.errors || [];
      /* v164 — سطر الفولدر بيقول الشكل اللي اتقرا بالظبط، عشان أي اختلاف في
         الترتيب يبان بدل ما يعدّي بسكوت. */
      cashState.scanRejected = { count: res.unsupported || 0, samples: res.noDigitSamples || [], noExt: res.noExt || 0, shortDigits: res.shortDigits || 0 };
      const tree = cashState.dayTree;
      if (tree) {
        const pickedDay = (cashState.days || []).filter(function (d) { return d.name === cashState.dayDirName; })[0];
        cashState.folderNote = "الشكل اللي اتقرا: " + (tree.branch ? "فولدر فرع «" + tree.branch + "» · " : "") +
          tree.days + " فولدر يوم" +
          (tree.wrappers ? " · " + tree.wrappers + " فولدر غلاف/شهر اتعدّى" : "") +
          (pickedDay
            ? " · بيتقرا دلوقتي يوم " + cashOneDayText(pickedDay.date) + ": " + (res.files || []).length + " ملف"
            : " · " + (res.files || []).length + " ملف اتقرا" +
              (tree.looseFiles ? " (منهم " + tree.looseFiles + " ملف على طول جوه فولدر الشهر/الفرع)" : "") +
              " · " + (res.dirs || 0) + " فولدر اتفتح من " + ((tree.days || 0) + (tree.wrappers || 0) + 1) + " في الشكل" +
              " · " + (res.unsupported || 0) + " ملف مرفوض (اسمه مفيهوش أرقام)" +
              (res.shortDigits ? " · " + res.shortDigits + " ملف باسمه أرقام أقل من 6 (مش ممكن يطابق كود)" : "") +
              (res.noExt ? " · " + res.noExt + " ملف من غير امتداد اتقرا عادي" : "")) +
          (tree.truncated ? " · المشي اتوقف عند الحد قبل ما يخلص — فيه فولدرات ما اتقريتش" : "") +
          (tree.readErrors ? " · " + tree.readErrors + " فولدر ما اتقراش (صلاحيات؟)" : "");
      }
      /* v134 — المطابقة نفسها بقت في cashApplyMatch، عشان تغيير الفرع
         يعيد المطابقة على نفس الملفات من غير قراءة الفولدر تاني */
      await cashApplyMatch();
      /* v168 — الفولدر بيتحفظ مع الفرع اللي المراجعة عليه */
      cashRememberFolder().catch(function () {});
      /* v151 — المطابقة حركة: بتتسجل بمين وامتى والفرع ونتيجتها */
      const matchNow = cashState.match || { present: [], missing: [] };
      addAuditLog("الحصر النقدي",
        "مطابقة فولدر: " + (matchNow.present || []).length + " مطابق / " + (matchNow.missing || []).length + " ناقص",
        "-", cashActiveBranchLabel() || "-");
    }

    /* v134 — المطابقة على الملفات المقروءة: الفرع إما اختيار أحمد أو اللي
       اتحدد من الفولدر (اسم الفولدر، وإلا أكواد الملفات، وإلا التقرير) */
    async function cashApplyMatch() {
      /* v126 — الفرع بيتحدد قبل المطابقة */
      cashState.branchResolved = cashResolveBranch(cashState.files);
      /* v130 — المستثنى المحفوظ قايمة واحدة لكل الفروع: بنتأكد إنها محمّلة */
      try { await cashExcludedLoad(); } catch (e) { /* تجاهل */ }
      /* v128 — لو فيه ملفات ومش عارفين فرعها، مابنطابقش خالص: أحسن من إننا
         نحسب أكواد فروع تانية «ناقص» وتطلع أخطاء غلط */
      /* v134 — لو أحمد اختار الفرع بنفسه، المطابقة بتكمل حتى لو اسم الفولدر
         مش مقروء: هو اللي قال على الفرع */
      if (!cashActiveBranch() && (cashState.files || []).length) {
        cashState.match = { present: [], missing: [] };
        cashState.presentIdx = null;
        cashState.matchNote = "مش قادر أقرا فرع الفولدر من أسماء الملفات" +
          (cashState.branchResolved.unreadable ? " (" + cashState.branchResolved.unreadable + " ملف)" : "") +
          (cashState.branchResolved.samples && cashState.branchResolved.samples.length ? " — زي: " + cashState.branchResolved.samples.join(" · ") : "") +
          " — مفيش مطابقة. اتأكد إن اسم الملف فيه الكود، أو اختَر فولدر الفرع من القائمة.";
        cashSetStatus("مش قادر أحدد فرع المراجعة — اختَر الفرع من خانة «الفرع» أو من فولدر الفرع.", "bad");
        renderCashScreen();
        return;
      }
      /* المطابقة بمحرّك الإضافة v1.9 نفسه: codes.js بيفهرس الأرقام الموصولة
         في اسم الملف، فـ 197-26-12-00125.jpg و 197261200125.jpg و
         197 26 12 00125 (1).jpg كلهم يتطابقوا مع نفس الكود. */
      cashState.match = window.AlfaCashMatcher.match({
        files: cashState.files,
        codes: cashCodes(),
        digits: cashDigits,
        codeApi: window.AlfaCodes
      });
      cashState.reviewIdx = -1;
      /* v120 — شاشة المراجعة تبدأ من أول كود لسه ما اتقررش */
      cashState.presentIdx = null;
      /* v125 — الشاشة بتقول بوضوح بتشتغل على فرع إيه، ولو الفولدر فيه فروع تانية */
      const activeBr = cashActiveBranch();
      const label = cashActiveBranchLabel();
      const bits = [];
      const resBr = cashState.branchResolved || cashResolveBranch(cashState.files || []);
      const srcText = resBr.from === "name" ? "الفرع اتحدد من اسم الفولدر"
        : resBr.from === "files" ? ("الفرع اتحدد من الأكواد اللي جوه الفولدر" + (resBr.count ? " (" + resBr.count + " ملف)" : ""))
        : resBr.from === "report" ? "الفرع اتحدد من التقرير (أول سطر)"
        : "مش قادر أقرا فرع الفولدر من الأسماء";
      /* v134 — لما يكون الفرع اختيار أحمد، السطر بيقول كده بوضوح */
      /* v174 — كل جزء لوحده عشان يترجم لوحده */
      if (label) bits.push("المراجعة على فرع " + label);
      if (label && cashState.branchManual) bits.push("اختيارك");
      if (!cashState.branchManual) bits.push(srcText);
      if (resBr.unreadable) {
        bits.push("مش قادر أقرا كود " + resBr.unreadable + " ملف من أسمائهم" +
          (resBr.samples && resBr.samples.length ? " (زي: " + resBr.samples.join(" · ") + ")" : ""));
      }
      if (!cashState.branchDirName) {
        const dayPick2 = (cashState.days || []).filter(function (d) { return d.name === cashState.dayDirName; })[0];
        bits.push(dayPick2
          ? ("الفولدر المفتوح هو فولدر الفرع · بيتقرا يوم " + cashOneDayText(dayPick2.date) + " بس")
          : "الفولدر المفتوح هو اللي بيتقرا كله");
      }
      const branchCodeCount = cashCodes().length;
      if (activeBr && branchCodeCount === 0) {
        bits.push("التقرير المحمّل مفيهوش أي كود للفرع ده — اتأكد إن التقرير والفولدر على نفس الفرع");
      }
      const otherBranchFiles = activeBr ? (cashState.files || []).filter(function (f) {
        const b = cashCodeFromFileName(f && f.name).branch;
        return b && b !== activeBr;
      }).length : 0;
      if (otherBranchFiles) {
        bits.push("فيه " + otherBranchFiles + " ملف لكود فرع تاني في نفس الفولدر — اتشالوا من المطابقة");
      }
      bits.push("اتقري " + cashState.files.length + " ملف");
      bits.push("موجود " + cashState.match.present.length + " · ناقص " + cashState.match.missing.length);
      if (!cashState.match.present.length && cashState.match.missing.length) {
        bits.push("مفيش أي مستند في الفولدر ده يطابق أكواد الفرع");
      }
      if (cashState.unreadable) bits.push("ملفات مش مدعومة: " + cashState.unreadable);
      cashState.matchNote = bits.map(cashTr).join(" · ") + ".";
      /* v169 — رسالة واحدة قصيرة بدل الفقرة */
      cashSetStatus("المطابقة خلصت: موجود " + cashState.match.present.length + " · ناقص " + cashState.match.missing.length +
        (cashState.unreadable ? " · " + cashState.unreadable + " ملف اسمه مفيهوش أرقام اتخطى" : ""), "ok");
      /* v115 — إجمالي الفرع (كام كود في التقرير) بيتسجل مع المطابقة، عشان شاشة
         متابعة المراجعين تعرف «راجع كام من كام». أرقام أكواد بس، مفيش مبالغ. */
      try { reviewCountSetTotalsForActiveReport(); } catch (e) { /* الإجمالي ما يمنعش المطابقة */ }
      renderCashScreen();
    }

    /* قايمة المراجعة: الأكواد اللي ليها مستند، بترتيب التقرير */
    /* v239 — تغيير الفرع أو التقرير بيلغي اختيار اليوم (ممكن مايكونش موجود) */
    function cashResetDayFilter() {
      try { cashState.dayFilter = ""; } catch (e) {}
    }

    function cashReviewList() {
      const m = cashState.match;
      if (!m || !Array.isArray(m.present)) return [];
      const active = cashActiveBranch();
      return m.present.filter(function (item) {
        if (cashIsExcluded(item.code)) return false;
        /* v133 — كود فرع تاني مايظهرش في مراجعة الفرع ده */
        if (!cashCodeInBranch(item.code, active)) return false;
        return true;
      });
    }

    function cashReviewCurrent() {
      const list = cashReviewList();
      if (!list.length) return null;
      if (cashState.reviewIdx < 0 || cashState.reviewIdx >= list.length) return list[0];
      return list[cashState.reviewIdx];
    }

    async function cashDecide(code, decisionState, reason) {
      const draft = window.AlfaCashDecisions.prepare({
        code: code, state: decisionState, reason: reason,
        digits: cashDigits, decisions: cashState.decisions,
        reviewList: (typeof cashReviewListForDay === "function" ? cashReviewListForDay() : cashReviewList()),
        reviewIdx: cashState.reviewIdx,
        now: nowIso
      });
      if (!draft) return;
      const d = draft.code;
      const previousDecision = cashState.decisions[d];
      cashState.decisions[d] = draft.decision;
      cashState.reviewIdx = draft.nextIndex;
      /* v111 — القرار بيتحفظ على الجهاز عشان يفضل بعد إعادة التحميل (نفس اليوم بس) */
      const saved = await cashPersistDecisions();
      if (!saved) {
        if (previousDecision) cashState.decisions[d] = previousDecision;
        else delete cashState.decisions[d];
        renderCashScreen();
        showToast("فشل حفظ قرار النقدي على الجهاز. لم يتم تأكيد القرار، حاول مرة أخرى.");
        console.error('[ALFA_CASH_IDB_SAVE_FAILED]');
        return false;
      }
      /* v114 — عدّاد المراجع: كل كود بيتحسب مرة واحدة في اليوم لكل فرع،
         ومفيش أي سطر في الداتابيز لكل كود. التفريغ بيحصل على دفعات. */
      try { reviewCountDecision(code); } catch (e) { /* العدّاد ما يمنعش القرار */ }
      /* v176 — سطر حركة في سجل المراجعين لكل قرار */
      try {
        reviewerActivityLog(decisionState === "rejected" ? "rejected" : "approved", d,
          { reason: decisionState === "rejected" ? String(reason || "").trim() : "" });
      } catch (e) {}
      renderCashScreen();
      if (decisionState === "ok") showToast("اتسجل مستند صحيح نقدي — " + cashDisplayCode(d));
      else showToast("اترفض — " + cashDisplayCode(d));
      return true;
    }

    /* ---------------- ٣) الرسم ---------------- */

    const cashMoney = window.AlfaPureUtils.cashMoney;

    function cashFact(label, value) {
      return '<div class="cash-fact">' + escapeHtml(label) + "<b>" + escapeHtml(String(value)) + "</b></div>";
    }

    function cashRenderReport() {
      const pill = document.getElementById("cashReportPill");
      const nameEl = document.getElementById("cashReportName");
      const box = document.getElementById("cashReportInfo");
      if (!box) return;
      if (nameEl) nameEl.textContent = cashState.fileName || "";
      cashUpdateSavedUi();
      /* v175 — سطر آخر تقرير محفوظ على الجهاز */
      const remRepBox = document.getElementById("cashReportRemembered");
      const remRepText = document.getElementById("cashReportRememberedText");
      if (remRepBox && remRepText) {
        const rem = cashState.rememberedReport;
        if (rem && rem.handle) {
          const when = cashReportReadText(rem.at);
          remRepBox.hidden = false;
          remRepBox.style.display = "flex";
          remRepText.textContent = "آخر تقرير: " + String(rem.fileName || rem.name || "") + (when ? " — اتقرا " + when : "");
        } else {
          remRepBox.hidden = true;
          remRepBox.style.display = "none";
          remRepText.textContent = "";
        }
      }
      /* v113 — رسالة نتيجة قراءة مجموعة الملفات (المقروء والفاشل) */
      const reportsNoteEl = document.getElementById("cashReportsNote");
      if (reportsNoteEl) {
        const msg = cashState.reportsNote || "";
        reportsNoteEl.hidden = !msg;
        reportsNoteEl.innerHTML = msg ? '<div class="cash-warn-box">' + msg + "</div>" : "";
      }
      const repSel = document.getElementById("cashReportSel");
      if (repSel) {
        const list = cashState.reports || [];
        repSel.innerHTML = list.length
          ? list.map(function (rep, idx) {
            const br = cashReportBranchOf(rep);
            const label = (rep.fileName || "تقرير") + (br.code ? " · فرع " + br.code : "");
            return '<option value="' + idx + '"' + (idx === cashState.activeReport ? " selected" : "") + ">" + escapeHtml(label) + "</option>";
          }).join("")
          : '<option value="">مفيش تقارير مرفوعة</option>';
        repSel.disabled = !list.length;
      }
      if (cashState.reportError) {
        if (pill) { pill.textContent = "التقرير مقروءش"; pill.className = "pill"; }
        box.innerHTML = '<div class="cash-warn-box">' + escapeHtml(cashState.reportError) + "</div>";
        return;
      }
      const r = cashState.report;
      if (!r) {
        if (pill) pill.textContent = "مفيش تقرير";
        box.innerHTML = '<div class="cash-empty">لسه مفيش تقرير.</div>';
        return;
      }
      if (pill) pill.textContent = "التقرير مقروء";
      const s = r.stats || {};
      const t = r.totals || {};
      const periodText = (r.dateFrom && r.dateFrom.text ? r.dateFrom.text : "؟") + " → " +
        (r.dateTo && r.dateTo.text ? r.dateTo.text : "؟");
      const invalid = Number(s.invalidCodeRows || 0);
      const autoDropped = Number(s.payerIdRows || 0) + Number(s.headerLikeRows || 0);
      const grandLine = r.grandTotal
        ? (r.grandMatches
          ? "الإجمالي مطابق لإجمالي التقرير"
          : "فرق عن إجمالي التقرير: نقدي " + cashMoney(r.grandDiff ? r.grandDiff.cash : 0) +
            " · آجل " + cashMoney(r.grandDiff ? r.grandDiff.payer : 0))
        : "التقرير مفيهوش صف إجمالي عام";
      let html = '<div class="cash-facts">';
      html += cashFact("الفرع في التقرير", r.branch || "مفيش اسم فرع");
      html += cashFact("فترة التسجيل", periodText);
      html += cashFact("سطور التفاصيل", s.detailRows || 0);
      html += cashFact("أكواد النقدي", (r.codes || []).length);
      html += cashFact("أكواد الآجل", (r.ajelCodes || []).length);
      html += cashFact("إجمالي النقدي", cashMoney(t.cash));
      html += cashFact("إجمالي الآجل", cashMoney(t.payer));
      html += cashFact("الإجمالي", cashMoney(t.total));
      html += "</div>";
      /* v169 — مفيش فقرة شرح تحت التقرير: لو فيه صفوف اتشالت بنقولها في سطر */
      box.innerHTML = html;
      cashState.reportDetail = [grandLine, invalid ? ("صفوف مش كود صحيح اتشالت: " + invalid) : "",
        autoDropped ? ("صفوف مستثناة تلقائيًا: " + autoDropped) : "",
        s.removedAsAjel ? ("أكواد نقدي وآجل في نفس التقرير اتشالت من النقدي: " + s.removedAsAjel) : "",
        s.duplicateCodes ? ("أكواد متكررة: " + s.duplicateCodes) : "",
        r.sheet ? ("الشيت: " + r.sheet) : ""].filter(Boolean).join(" · ");
      /* v169 — التنبيه بيتقال مرة واحدة لكل تقرير، مش مع كل رسم */
      const warnKey = String(r.batchId || "") + "|" + String(cashState.fileName || "") + "|" + invalid + "|" + autoDropped;
      if ((invalid || autoDropped) && cashState.reportWarnKey !== warnKey) {
        cashState.reportWarnKey = warnKey;
        cashSetStatus("التقرير فيه " + (invalid + autoDropped) + " صف مش كود صحيح اتشال من المطابقة.", "bad");
      }
    }

    /* v169 — الصفحة ساكتة: مفيش شرح ثابت. سطر واحد بيظهر لما يحصل حاجة
       (مطابقة خلصت، فولدر ما اتقراش، إذن مرفوض، فرع مش معروف…)،
       وكل التفاصيل ورا زرار «ليه؟». */
    function cashPaintStatus() {
      const el = document.getElementById("cashStatusLine");
      if (!el) return;
      const st = cashState.status;
      el.hidden = !st;
      el.style.display = st ? "block" : "none";
      el.className = "cash-status-line" + (st && st.kind === "bad" ? " is-bad" : st && st.kind === "ok" ? " is-ok" : "");
      el.textContent = st ? String(st.text || "") : "";
    }

    function cashSetStatus(text, kind) {
      const t = String(text == null ? "" : text).trim();
      cashState.status = t ? { text: t, kind: kind || "info" } : null;
      cashPaintStatus();
    }

    function cashRenderFolder() {
      const pill = document.getElementById("cashFolderPill");
      const branchSel = document.getElementById("cashBranchFolderSel");
      const daySel = document.getElementById("cashDayFolderSel");
      if (!branchSel || !daySel) return;
      if (pill) pill.textContent = cashState.mainHandle ? ("اتفتح: " + cashState.mainHandle.name) : "مفيش فولدر";

      let opts = '<option value="">— الفولدر نفسه —</option>';
      cashState.dirNames.forEach(function (n) {
        opts += '<option value="' + escapeHtml(n) + '"' + (n === cashState.branchDirName ? " selected" : "") + ">" + escapeHtml(n) + "</option>";
      });
      branchSel.innerHTML = opts;
      branchSel.disabled = !cashState.dirNames.length;

      let dayOpts = '<option value="">كل الأيام</option>';
      cashState.days.forEach(function (d) {
        dayOpts += '<option value="' + escapeHtml(d.name) + '"' + (d.name === cashState.dayDirName ? " selected" : "") + ">" +
          escapeHtml(d.name) + " (" + escapeHtml(d.date) + ")</option>";
      });
      daySel.innerHTML = dayOpts;
      daySel.disabled = !cashState.days.length;

      /* v134 — خانة «الفرع»: الافتراضي هو الفرع اللي البرنامج استنتجه،
         وأحمد يقدر يغيّره، واختياره هو اللي المطابقة بتمشي عليه */
      const pick = document.getElementById("cashBranchPick");
      const autoBtn = document.getElementById("cashBranchAuto");
      const activePick = cashActiveBranch();
      if (pick) {
        const choices = cashReportBranches();
        let pickHtml = "";
        if (!cashState.report) {
          pickHtml = '<option value="">— ارفع تقرير الأول —</option>';
        } else if (!choices.length) {
          pickHtml = '<option value="">التقرير مفيهوش أكواد</option>';
        } else {
          choices.forEach(function (b) {
            pickHtml += '<option value="' + escapeHtml(b.code) + '"' + (b.code === activePick ? " selected" : "") + ">" +
              escapeHtml(b.label) + "</option>";
          });
        }
        pick.innerHTML = pickHtml;
        pick.value = activePick || "";
        pick.disabled = !choices.length;
      }
      if (autoBtn) {
        /* زرار «تلقائي» بيظهر بس لما يكون الفرع مختار بالإيد —
           وبنخفي بـ style لأن CSS الأزرار بيغلب خاصية hidden */
        autoBtn.hidden = !cashState.branchManual;
        autoBtn.style.display = cashState.branchManual ? "" : "none";
      }
      /* v138 — تحت الخانة: الشركات اللي في التقرير وعدّاد كل واحدة */
      cashExcludedPaintCurrent();

      /* v168 — سطر الفولدر المحفوظ (v169: بيفضل لأنه زرار شغل، مش شرح) */
      const remBox = document.getElementById("cashRemembered");
      const remText = document.getElementById("cashRememberedText");
      if (remBox && remText) {
        const rem = cashState.remembered;
        if (rem && rem.handle) {
          remBox.hidden = false;
          remBox.style.display = "flex";
          remText.textContent = (rem.perBranch ? "آخر فولدر محفوظ لفرع " + (rem.branch || "") + ": " : "آخر فولدر: ") +
            "«" + String(rem.name || "") + "»" +
            (rem.openNow
              ? " — هو الفولدر المفتوح دلوقتي."
              : " — دوس «افتح الفولدر المحفوظ» ووافق على إذن المتصفح، وبيقرا الفولدر ويطابق لوحده.");
        } else {
          remBox.hidden = true;
          remBox.style.display = "none";
          remText.textContent = "";
        }
      }

      cashPaintStatus();
    }

    /* صفوف جدول الإيميل: النواقص الأول (بترتيب التقرير) وبعدهم المرفوض */
    function cashIssueRows() {
      const rows = [];
      const m = cashState.match;
      if (!m) return rows;
      const missingSet = cashMissingSet();
      /* v133 — أكواد فرع المراجعة بس (cashCodes مفلترة بالفرع وبالمستثنى) */
      cashCodes().forEach(function (code) {
        /* v135 — حزام أمان: الكود المستثنى مايدخلش الشيت بأي حال */
        if (cashIsExcluded(code)) return;
        if (!missingSet[cashDigits(code)]) return;
        const info = cashByCode(code) || {};
        rows.push({
          digits: cashDigits(code),
          branch: cashBranchOf(code),
          code: cashDisplayCode(code),
          name: info.name || "",
          payer: info.payer || "",
          note: "",
          missing: true
        });
      });
      cashReviewList().forEach(function (item) {
        /* v135 — حزام أمان تاني للكود المستثنى */
        if (cashIsExcluded(item.code)) return;
        const dec = cashDecision(item.code);
        if (!dec || dec.state !== "rejected") return;
        if (!cashCodeInBranch(item.code, cashActiveBranch())) return;
        const info = cashByCode(item.code) || {};
        rows.push({
          digits: cashDigits(item.code),
          branch: cashBranchOf(item.code),
          code: cashDisplayCode(item.code),
          name: info.name || "",
          payer: info.payer || "",
          note: dec.reason || ""
        });
      });
      /* v157 — أكواد الآجل اللي المراجع قرر يحطها في الأخطاء من شاشة الاستلام:
         بقت سطور حقيقية في الجدول، زي النواقص، وتترفع بنوع «آجل بدون تحويل». */
      Object.keys(cashState.ajelDecisions || {}).forEach(function (code) {
        if (cashState.ajelDecisions[code] !== "error") return;
        if (cashIsExcluded(code)) return;
        /* v161 — قرار آجل لفرع تاني مايدخلش قايمة الفرع المفتوح */
        const activeBr = String(cashActiveBranch() || "");
        const codeBr = String(cashAjelBranchOf(code) || "");
        if (activeBr && codeBr && codeBr !== activeBr) return;
        const info = cashAjelInfo(code, activeBr);
        if (!info) return;
        rows.push({
          digits: cashDigits(code),
          branch: cashBranchOf(code),
          code: info.display || code,
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          note: CASH_AJEL_NOTE,
          ajel: true
        });
      });
      return rows;
    }

    /* v133 — بانر نهاية المراجعة ونتيجة الإضافة لشيت أخطاء الفروع */
    function cashPaintDoneBanner() {
      const el = document.getElementById("cashDoneBanner");
      if (!el) return;
      const pb = cashState.pushBanner;
      const m = cashState.match;
      const list = cashReviewList();
      const undecided = list.filter(function (it) { return !cashDecision(it.code); }).length;
      const okN = list.filter(function (it) { const d = cashDecision(it.code); return d && d.state === "ok"; }).length;
      const badN = list.filter(function (it) { const d = cashDecision(it.code); return d && d.state === "rejected"; }).length;
      const excN = cashCodesAll().filter(function (c) { return cashIsExcluded(c); }).length;
      const brLabel = cashActiveBranchLabel();

      if (pb && pb.text) {
        el.hidden = false;
        el.className = "cash-done-banner" + (pb.kind === "bad" ? " is-bad" : pb.kind === "info" ? " is-info" : "");
        el.innerHTML = escapeHtml(pb.text) +
          '<span class="cash-done-sub">' +
          escapeHtml("فرع " + (brLabel || "-") + " · " + okN + " صحيح نقدي · " + badN + " مرفوض" + (excN ? " · " + excN + " مستثنى" : "")) +
          "</span>";
        return;
      }

      if (m && list.length && undecided === 0) {
        el.hidden = false;
        el.className = "cash-done-banner";
        const dayLabel = (cashState.dayFilter && typeof root.cashDayLabel === "function") ? root.cashDayLabel(cashState.dayFilter) : "";
        el.innerHTML = escapeHtml("خلصت مراجعة " + (brLabel ? "فرع " + brLabel + (dayLabel ? " — يوم " + dayLabel : "") + " — " : "") + list.length + " كود: صحيح نقدي " + okN + " · مرفوض " + badN + (excN ? " · مستثنى " + excN : "")) +
          '<span class="cash-done-sub">' +
          escapeHtml("الخطوة الجاية: علّم على السطور اللي عايزها تحت واضغط «أضف إلى أخطاء الفروع».") +
          "</span>";
        const key = String(cashActiveBranch()) + "|" + list.length + "|" + okN + "|" + badN;
        if (cashState.doneScrollKey !== key) {
          cashState.doneScrollKey = key;
          try { el.scrollIntoView({ block: "center" }); } catch (e) { /* مش مشكلة لو مش مدعوم */ }
        }
        return;
      }

      el.hidden = true;
      el.className = "cash-done-banner";
      el.innerHTML = "";
    }

    const cashResultsUI = window.AlfaCashResultsUI.create({
      cashState: cashState,
      cashCodesAll: cashCodesAll,
      cashIsExcluded: cashIsExcluded,
      cashReviewList: (typeof cashReviewListForDay === "function" ? cashReviewListForDay : cashReviewList),
      cashMissingSet: cashMissingSet,
      cashDecision: cashDecision,
      cashIssueRows: cashIssueRows,
      cashRowPushed: cashRowPushed,
      cashByCode: cashByCode,
      cashDisplayCode: cashDisplayCode,
      cashMoney: cashMoney,
      cashDigits: cashDigits,
      cashReportBranchOf: cashReportBranchOf,
      cashSyncPushControls: cashSyncPushControls,
      cashPaintDoneBanner: cashPaintDoneBanner,
      cashBindRowRejectInput: cashBindRowRejectInput,
      cashIsSelected: cashIsSelected,
      escapeHtml: escapeHtml,
      cashReviewCurrent: cashReviewCurrent,
      cashLoadPreview: cashLoadPreview
    });
    const cashRenderResults = cashResultsUI.renderResults;

    function cashReleasePreview() {
      if (cashState.objectUrl) {
        try { URL.revokeObjectURL(cashState.objectUrl); } catch (e) { /* تجاهل */ }
        cashState.objectUrl = "";
      }
    }

    async function cashLoadPreview(fileEntry, force) {
      const box = document.getElementById("cashPreviewBox");
      if (!box || !fileEntry) return;
      const key = String(fileEntry.name || "") + ":" + String(fileEntry.path || "");
      if (!force && cashState.previewKey === key && cashState.objectUrl) return;
      cashState.previewKey = key;
      cashReleasePreview();
      box.innerHTML = '<span class="cash-mini">بفتح الملف…</span>';
      let file = null;
      try {
        file = await fileEntry.handle.getFile();
      } catch (e) {
        box.innerHTML = '<span class="cash-bad">تعذر فتح الملف: ' + escapeHtml((e && e.message) ? e.message : String(e)) + "</span>";
        return;
      }
      if (!file) return;
      /* v167 — النوع من المحتوى: ملف من غير امتداد بيتعرض زي أي صورة */
      const kind = await cashSniffKind(file);
      const isPdf = kind === "pdf";
      const url = URL.createObjectURL(file);
      cashState.objectUrl = url;
      const liveBox = document.getElementById("cashPreviewBox");
      if (!liveBox) return;
      if (isPdf) {
        liveBox.innerHTML = '<iframe src="' + url + '" title="' + escapeHtml(fileEntry.name) + '"></iframe>';
      } else if (kind === "unknown") {
        liveBox.innerHTML = '<span class="cash-bad">مش قادر أتعرّف على نوع الملف من محتواه: ' + escapeHtml(fileEntry.name) + "</span>";
      } else {
        liveBox.innerHTML = '<img alt="' + escapeHtml(fileEntry.name) + '" src="' + url + '">';
      }
    }

    const cashReviewUI = window.AlfaCashReviewUI.create({
      cashState: cashState, state: state,
      cashReviewList: cashReviewList, cashReviewCurrent: cashReviewCurrent,
      cashByCode: cashByCode, cashRowOf: cashRowOf,
      cashDecision: cashDecision, cashFileLabel: cashFileLabel,
      cashMoney: cashMoney, cashDisplayCode: cashDisplayCode,
      escapeHtml: escapeHtml, cashLoadPreview: cashLoadPreview
    });
    const cashRenderReview = cashReviewUI.renderReview;

    /* ---------------- ٥) مطابقة سجل الاستلام ---------------- */

    function cashRenderReceipt() {
      const body = document.getElementById("cashReceiptBody");
      const counters = document.getElementById("cashReceiptCounters");
      if (!body) return;
      const r = cashState.report;
      if (!r) {
        body.innerHTML = '<tr><td colspan="5" class="cash-empty">لسه مفيش تقرير.</td></tr>';
        if (counters) counters.innerHTML = "";
        return;
      }
      const index = cashReceiptIndex();
      let registered = 0;
      const rows = (r.codes || []).filter(function (c) { return !cashIsExcluded(c); }).map(function (code) {
        const info = cashByCode(code) || {};
        const t = index.get(cashDigits(code)) || null;
        if (t) registered++;
        const statusCell = t
          ? '<span class="badge ' + ((STATUS_LABELS[t.status] || {}).cls || "b-gray") + '">' + escapeHtml(cashReceiptLabel(t)) + "</span>"
          : '<span class="cash-bad">مش مسجل</span>';
        return "<tr>" +
          '<td dir="ltr" style="text-align:center;">' + escapeHtml(cashDisplayCode(code)) + "</td>" +
          "<td>" + escapeHtml(info.name || "") + "</td>" +
          "<td>" + statusCell + "</td>" +
          "<td>" + escapeHtml(t ? (t.receivedByName || "-") : "-") + "</td>" +
          '<td class="cash-mini">' + escapeHtml(t ? (t.createdAtText || "-") : "-") + "</td>" +
          "</tr>";
      });
      const total = rows.length;
      if (counters) {
        counters.innerHTML = "<span>مسجل في البرنامج: " + registered + "</span>" +
          '<span class="cash-bad">مش مسجل: ' + (total - registered) + "</span>";
      }
      body.innerHTML = rows.length ? rows.join("") : '<tr><td colspan="5" class="cash-empty">مفيش أكواد نقدي في التقرير.</td></tr>';
    }

    /* ---------------- ٦) معاينة ما سيُكتب ---------------- */

    function cashPartsOf(code) {
      const out = { branch: "", branchName: "", year: null, month: null, seq: "" };
      const info = cashByCode(code);
      if (info && info.formatted) {
        const p = String(info.formatted).split("-");
        if (p.length === 4) {
          out.branch = p[0];
          out.year = 2000 + Number(p[1]);
          out.month = Number(p[2]);
          out.seq = p[3];
          out.branchName = info.branchName || "";
          return out;
        }
      }
      const d = cashDigits(code);
      const hit = matchBranchPrefixFromDigits(d);
      const len = hit ? hit.matchedLen : 3;
      out.branch = d.slice(0, len);
      out.branchName = hit ? hit.branch.name : "";
      const period = d.slice(len, len + 4);
      out.year = period.length === 4 ? 2000 + Number(period.slice(0, 2)) : null;
      out.month = period.length === 4 ? Number(period.slice(2)) : null;
      out.seq = d.slice(len + 4);
      return out;
    }

    function cashOutcomeOf(code, missingSet) {
      const d = cashDigits(code);
      const dec = cashState.decisions[d];
      if (dec) return dec.state === "ok" ? "correct_cash" : "error";
      if (missingSet[d]) return "missing";
      return "unreviewed";
    }

    function cashWritePlan() {
      const plan = { transfers: [], errors: [], reviews: [], flags: [], pushedCount: 0 };
      const r = cashState.report;
      if (!r) return plan;
      const receipt = cashReceiptIndex();
      const missingSet = cashMissingSet();
      const toggle = document.getElementById("cashMissingAsErrors");
      const includeMissing = toggle ? Boolean(toggle.checked) : true;
      const me = getCurrentUser() || {};
      const now = nowIso();

      /* v133 — اللي بيتكتب لشيت أخطاء الفروع أكواد فرع المراجعة بس */
      cashCodes().forEach(function (code) {
        /* v135 — الكود المستثنى مايتكتبش في خطة الكتابة ولا في الداتابيز */
        if (cashIsExcluded(code)) return;
        const d = cashDigits(code);
        const info = cashByCode(code) || {};
        const row = cashRowOf(d) || {};
        const parts = cashPartsOf(d);
        const existing = receipt.get(d) || null;
        const dec = cashDecision(d);
        const outcome = cashOutcomeOf(d, missingSet);
        const base = {
          code: cashDisplayCode(d),
          digits: d,
          branch: parts.branch,
          branchName: parts.branchName,
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          cash: Number(row.cash || 0),
          ajel: Number(row.payer || 0),
          existing: existing
        };

        if (outcome === "correct_cash") {
          if (!existing) {
            plan.transfers.push(Object.assign({}, base, {
              payload: {
                barcode_full: d,
                entry_method: "barcode",
                branch_code: parts.branch || null,
                branch_name: parts.branchName || null,
                code_year: parts.year,
                code_month: parts.month,
                sequence_no: parts.seq || null,
                status: "delivered_to_sorting",
                received_by: me.id || null,
                received_at: now,
                is_archived: false
              }
            }));
          } else if (existing.status !== "delivered_to_sorting") {
            plan.flags.push({
              code: base.code,
              why: "المستند صحيح نقدي، لكن الكود مسجل في البرنامج بحالة «" + cashReceiptLabel(existing) + "» — محتاج قرارك قبل ما حالته تتغير."
            });
          }
        }

        const alreadyPushed = Boolean(cashState.pushed[d]) ||
          Boolean(cashAlreadyInSheet(d, outcome === "error" ? ((dec && dec.reason) || "") : "", outcome === "missing"));
        if (alreadyPushed && (outcome === "error" || outcome === "missing")) {
          plan.pushedCount = (plan.pushedCount || 0) + 1;
        }

        if (outcome === "error" && !alreadyPushed) {
          plan.errors.push(Object.assign({}, base, {
            mistake: (dec && dec.reason) || CASH_REJECTED_FALLBACK_MISTAKE,
            payload: {
              transfer_id: existing ? existing.id : null,
              is_manual_entry: !existing,
              branch_code: parts.branch || null,
              branch: parts.branch || "-",
              acc_n: d,
              patient_name: info.name || null,
              contract: info.contract || info.payer || null,
              mistake: (dec && dec.reason) || CASH_REJECTED_FALLBACK_MISTAKE,
              notes: null,
              code_year: parts.year,
              code_month: parts.month,
              is_resolved: false,
              created_by: me.id || null,
              created_at: now,
              is_archived: false
            }
          }));
          if (existing && existing.status === "delivered_to_sorting") {
            plan.flags.push({
              code: base.code,
              why: "الكود مستلم صحيح في البرنامج، والمستند مرفوض — الخطأ هيتسجل عليه، وحالته مش هتتغير من غير قرارك."
            });
          }
        }

        if (outcome === "missing" && includeMissing && !alreadyPushed) {
          plan.errors.push(Object.assign({}, base, {
            mistake: CASH_MISSING_MISTAKE,
            missing: true,
            payload: {
              transfer_id: existing ? existing.id : null,
              is_manual_entry: !existing,
              branch_code: parts.branch || null,
              branch: parts.branch || "-",
              acc_n: d,
              patient_name: info.name || null,
              contract: info.contract || info.payer || null,
              mistake: CASH_MISSING_MISTAKE,
              error_catalog_id: (lookupIds.mistakes && lookupIds.mistakes[CASH_MISSING_MISTAKE]) || null,
              notes: null,
              code_year: parts.year,
              code_month: parts.month,
              is_resolved: false,
              created_by: me.id || null,
              created_at: now,
              is_archived: false
            }
          }));
        }

        if (outcome !== "unreviewed") {
          plan.reviews.push(Object.assign({}, base, {
            outcome: outcome,
            reason: outcome === "error" ? ((dec && dec.reason) || "") : "",
            payload: {
              batch_id: cashState.batchId || null,
              report_file: cashState.fileName || null,
              report_from: (r.dateFrom && r.dateFrom.iso) || null,
              report_to: (r.dateTo && r.dateTo.iso) || null,
              branch_code: parts.branch || null,
              branch_name: parts.branchName || (r.branch || null),
              acc_n: d,
              barcode_full: cashDisplayCode(d),
              patient_name: info.name || null,
              payer_name: info.payer || null,
              contract: info.contract || null,
              outcome: outcome,
              reason: outcome === "error" ? ((dec && dec.reason) || null) : null,
              transfer_id: existing ? existing.id : null,
              reviewed_by: me.id || null,
              reviewed_by_name: me.fullName || null,
              reviewed_at: now
            }
          }));
        }
      });
      /* أكواد الآجل اللي المراجع قرر يضيفها في الأخطاء من شاشة الاستلام */
      Object.keys(cashState.ajelDecisions || {}).forEach(function (code) {
        if (cashState.ajelDecisions[code] !== "error") return;
        /* v161 — نفس الحد: خطة الفرع المفتوح بس */
        const activeBr = String(cashActiveBranch() || "");
        const codeBr = String(cashAjelBranchOf(code) || "");
        if (activeBr && codeBr && codeBr !== activeBr) return;
        const info = cashAjelInfo(code, activeBr);
        if (!info) return;
        const parts = { branch: cashDigits(code).slice(0, 3), branchName: "" };
        const hit = matchBranchPrefixFromDigits(cashDigits(code));
        if (hit) { parts.branch = String(hit.branch.code); parts.branchName = hit.branch.name; }
        plan.errors.push({
          code: info.display || code,
          digits: code,
          branch: parts.branch,
          branchName: parts.branchName,
          name: info.name,
          payer: info.payer,
          contract: info.contract,
          cash: 0,
          ajel: info.amount,
          existing: null,
          mistake: CASH_AJEL_MISTAKE,
          payload: {
            transfer_id: null,
            is_manual_entry: true,
            branch_code: parts.branch || null,
            branch: parts.branch || "-",
            acc_n: cashDigits(code),
            patient_name: info.name || null,
            contract: info.contract || info.payer || null,
            mistake: CASH_AJEL_MISTAKE,
            error_catalog_id: (lookupIds.mistakes && lookupIds.mistakes[CASH_AJEL_MISTAKE]) || null,
            notes: null,
            code_year: null,
            code_month: null,
            is_resolved: false,
            created_by: me.id || null,
            created_at: now,
            is_archived: false
          }
        });
      });

      return plan;
    }

    function cashRenderPlan() {
      const box = document.getElementById("cashPlanBody");
      const counters = document.getElementById("cashPlanCounters");
      if (!box) return;
      const plan = cashWritePlan();
      cashState.plan = plan;
      if (counters) {
        counters.innerHTML = "<span>استلام: " + plan.transfers.length + "</span>" +
          '<span class="cash-bad">أخطاء: ' + plan.errors.length + "</span>" +
          "<span>سجل المراجعة: " + plan.reviews.length + "</span>" +
          (plan.flags.length ? '<span class="cash-miss">محتاج قرارك: ' + plan.flags.length + "</span>" : "");
      }
      const r = cashState.report;
      if (!r) { box.innerHTML = '<div class="cash-empty">لسه مفيش تقرير.</div>'; return; }

      function table(title, head, rows, emptyText) {
        let html = '<div class="card-title" style="margin-top:14px;"><span>' + escapeHtml(title) + "</span><span class=\"pill\">" + rows.length + "</span></div>";
        html += '<div class="table-wrap"><table><thead><tr>' + head.map(function (h) {
          return "<th>" + escapeHtml(h) + "</th>";
        }).join("") + "</tr></thead><tbody>";
        html += rows.length
          ? rows.map(function (cells) {
            return "<tr>" + cells.map(function (c, i) {
              return i === 0 ? '<td dir="ltr" style="text-align:center;">' + escapeHtml(c) + "</td>" : "<td>" + escapeHtml(c) + "</td>";
            }).join("") + "</tr>";
          }).join("")
          : '<tr><td colspan="' + head.length + '" class="cash-empty">' + escapeHtml(emptyText) + "</td></tr>";
        html += "</tbody></table></div>";
        return html;
      }

      let html = "";
      html += table("استلام جديد في جدول transfers (status = delivered_to_sorting)",
        ["الكود", "الفرع", "الاسم", "الشركة"],
        plan.transfers.map(function (x) { return [x.code, x.branch, x.name, x.payer]; }),
        "مفيش استلام جديد — كل كود صحيح مسجل بالفعل أو لسه ما اتقررش.");

      html += table("سطور في شيت الأخطاء (transfer_errors)",
        ["الكود", "الفرع", "الاسم", "نوع الخطأ"],
        plan.errors.map(function (x) { return [x.code, x.branch, x.name, x.mistake]; }),
        "مفيش أخطاء ولا نواقص داخلة الشيت.");

      html += table("سجل مراجعة النقدي (cash_doc_reviews) — بعد تشغيل ملف SQL",
        ["الكود", "الفرع", "الاسم", "النتيجة", "السبب"],
        plan.reviews.map(function (x) {
          const label = x.outcome === "correct_cash" ? "مستند صحيح نقدي" : (x.outcome === "error" ? "مرفوض" : "نقدي بدون مستند");
          return [x.code, x.branch, x.name, label, x.reason || ""];
        }),
        "مفيش سطور مراجعة — ابدأ المراجعة الأول.");

      if (plan.flags.length) {
        html += '<div class="cash-warn-box"><b>محتاج قرارك قبل أي كتابة (' + plan.flags.length + "):</b><br>" +
          plan.flags.map(function (f) { return escapeHtml(f.code + " — " + f.why); }).join("<br>") + "</div>";
      }
      if (plan.pushedCount) {
        html += '<p class="cash-note" style="margin-top:10px;">' + plan.pushedCount + ' سطر اتضاف خلاص لشيت أخطاء الفروع، فمش داخل المعاينة تاني.</p>';
      }
      html += '<p class="cash-note" style="margin-top:10px;">سجل المراجعة محتاج ملف الـ SQL يتشغل الأول. لحد ساعتها المعاينة دي بتقرا البيانات المحمّلة في الصفحة بس، ومفيش أي كتابة.</p>';
      box.innerHTML = html;
    }

    /* ---------------- نسخ ---------------- */

    async function cashCopyRich(html, plain, btn, okText) {
      let ok = false;
      if (navigator.clipboard && window.ClipboardItem) {
        try {
          await navigator.clipboard.write([new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([plain], { type: "text/plain" })
          })]);
          ok = true;
        } catch (e) { ok = false; }
      }
      if (!ok) {
        try {
          await navigator.clipboard.writeText(plain);
          ok = true;
        } catch (e) { ok = false; }
      }
      if (btn) {
        const old = btn.textContent;
        btn.textContent = ok ? (okText || "✅ تم النسخ") : "⚠️ فشل النسخ — انسخ من الشاشة";
        setTimeout(function () { btn.textContent = old; }, 2200);
      }
      return ok;
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.cashIssueRows = cashIssueRows;
  root.cashMoney = cashMoney;
  root.cashPaintDoneBanner = cashPaintDoneBanner;
  root.cashPartsOf = cashPartsOf;
  root.cashRenderFolder = cashRenderFolder;
  root.cashRenderPlan = cashRenderPlan;
  root.cashRenderReceipt = cashRenderReceipt;
  root.cashRenderReport = cashRenderReport;
  root.cashRenderResults = cashRenderResults;
  root.cashRenderReview = cashRenderReview;
  root.cashReviewCurrent = cashReviewCurrent;
  root.cashReviewList = cashReviewList;
  root.cashSetStatus = cashSetStatus;
  root.cashWritePlan = cashWritePlan;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.cashRememberReport = cashRememberReport;
  root.cashLoadRememberedReport = cashLoadRememberedReport;
  root.cashAdoptFolder = cashAdoptFolder;
  root.cashRefreshScope = cashRefreshScope;
  root.cashAutoPickBranchFolder = cashAutoPickBranchFolder;
  root.cashSelectBranchFolder = cashSelectBranchFolder;
  root.cashRunMatch = cashRunMatch;
  root.cashApplyMatch = cashApplyMatch;
  root.cashReviewList = cashReviewList;
  root.cashReviewCurrent = cashReviewCurrent;
  root.cashDecide = cashDecide;
  root.cashMoney = cashMoney;
  root.cashRenderReport = cashRenderReport;
  root.cashSetStatus = cashSetStatus;
  root.cashRenderFolder = cashRenderFolder;
  root.cashIssueRows = cashIssueRows;
  root.cashPaintDoneBanner = cashPaintDoneBanner;
  root.cashRenderResults = cashRenderResults;
  root.cashLoadPreview = cashLoadPreview;
  root.cashRenderReview = cashRenderReview;
  root.cashRenderReceipt = cashRenderReceipt;
  root.cashPartsOf = cashPartsOf;
  root.cashWritePlan = cashWritePlan;
  root.cashRenderPlan = cashRenderPlan;
  root.cashCopyRich = cashCopyRich;
})(window);
