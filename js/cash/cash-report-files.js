/* ===== cash-report-files.js =====
   ملف التقارير: قراءة التقارير المحفوظة، تذكّرها وفتحها، ومجلد اليوم

   جزء من cash-report-files.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-report-files.js', 'cash');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const cashHandleForPath = (...a) => root.cashHandleForPath(...a);
  const cashLoadFolderTree = (...a) => root.cashLoadFolderTree(...a);
  const cashRenderFolder = (...a) => root.cashRenderFolder(...a);
  const cashRenderReport = (...a) => root.cashRenderReport(...a);
  const cashRunMatch = (...a) => root.cashRunMatch(...a);
  const cashSetStatus = (...a) => root.cashSetStatus(...a);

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

  /* الأسماء اللي بره الملف بينادي عليها */
  root.CASH_REPORT_LAST = CASH_REPORT_LAST;
  root.cashReportReadText = cashReportReadText;
  root.cashRememberReport = cashRememberReport;
  root.cashLoadRememberedReport = cashLoadRememberedReport;
  root.cashAdoptFolder = cashAdoptFolder;
  root.cashFolderProblemText = cashFolderProblemText;
  root.cashResolveScanHandle = cashResolveScanHandle;
  root.cashRefreshScope = cashRefreshScope;
  root.cashIsoDay = cashIsoDay;
  root.cashShortDateInName = cashShortDateInName;
  root.cashDayFolders = cashDayFolders;
  root.cashEditDistance = cashEditDistance;
})(window);
