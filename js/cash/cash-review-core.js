/* ===== v216 — مراجعة النقدي (Work amount): الشاشة والقراءة والمطابقة =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 7829–8499 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-review-core.js', 'cashreview');
  /* v216 — نفس الأسماء اللي 05-main-app.js كان بيعرّفها من AlfaPureUtils قبل النقل */
  const cashDigits = window.AlfaPureUtils.cashDigits;
  const cashMoney = window.AlfaPureUtils.cashMoney;
  const workVolumeHash = window.AlfaPureUtils.workVolumeHash;

    /* ============================================================
       v102 — مراجعة النقدي (Work amount) جوه البرنامج.

       الشاشة دي بتاخد تقرير الـ Work amount اللي الفرع بيبعته، وتطابق
       أكواد النقدي بتاعته مع فولدر المستندات على الجهاز (نفس محرّك
       الإضافة: codes.js + report.js + core.js — من غير أي تعديل فيهم)،
       وتخلي المراجع يوافق أو يرفض كل كود بسببه.

       النسخة دي معاينة بس: مفيش أي كتابة في قاعدة البيانات.
       ============================================================ */
    const CASH_SCREEN_KEY = "cashreview";
    /* v133 — «نواقص النقدي» بتتسجل من غير أي كلام في الملاحظات (بطلب أحمد) */
    const CASH_MISSING_NOTE = "";
    const CASH_HEADERS = ["كود الفرع", "Acc.N", "الاسم", "الشركة", "ملاحظات"];

    const cashState = {
      fileName: "",
      report: null,
      reports: [],
      activeReport: -1,
      reportError: "",
      ajelBranch: "",
      ajelDecisions: {},
      ajelWarning: null,
      selected: {},
      pushed: {},
      pushFailed: {},
      pushBusy: false,
      pushNote: "",
      pushResult: null,
      mainHandle: null,
      branchDirName: "",
      dayDirName: "",
      dirNames: [],
      days: [],
      daySkipped: [],
      files: [],
      match: null,
      branchResolved: null,
      branchManual: "",          /* v134 — الفرع اللي أحمد اختاره بنفسه (فاضي = التلقائي من الفولدر) */
      decisions: {},
      /* v239 — مراجعة يوم: اليوم المختار من الأيام اللي جوه التقارير المرفوعة
         (فاضي = كل الأيام). بيأثر على المراجعة والجداول، مش على شيت الأخطاء. */
      dayFilter: "",
      excludedText: "",
      excluded: {},
      reviewIdx: -1,
      objectUrl: "",
      scanToken: 0,
      matchNote: "",
      folderNote: "",
      unreadable: 0,
      scanErrors: [],
      /* v168 — الفولدر المحفوظ ونطاق القراءة قبل المطابقة */
      remembered: null,
      /* v175 — آخر تقرير محفوظ على الجهاز (مقبض الملف + وقت القراءة) */
      rememberedReport: null,
      scopeNote: "",
      scopeKind: "",
      scopeToken: 0,
      prescan: null,
      folderError: "",
      status: null,
      reportDetail: "",
      reportWarnKey: "",
      subfolderCount: 0,
      treeIsBranchFolder: false
    };

    function cashByCode(code) {
      const r = cashState.report;
      return (r && r.byCode && r.byCode[code]) || null;
    }

    /* الكود المعروض على الشاشة: أرقام بس زي باقي البرنامج (197261200125).
       الشكل بالشرطات (197-26-12-00125) بيفضل داخلي بس: في قراءة التقرير
       وفي المطابقة مع أسماء الملفات. أحمد طلب 11:06م إن مفيش فواصل تظهر. */
    function cashDisplayCode(code) {
      return cashDigits(code);
    }

    function cashBranchOf(code) {
      /* v129 — الفرع من محرّك الأكواد الأول: هو اللي بيعرف إن 72 فرع من رقمين
         و197 من تلاتة. أول 3 أرقام كانت بتطلّع «722» لفرع 72. */
      const byEngine = cashBranchFromDigits(code);
      if (byEngine) return byEngine;
      const info = cashByCode(code);
      if (info && info.formatted && info.formatted.indexOf("-") !== -1) {
        const f = info.formatted.split("-")[0];
        const known = (window.AlfaCodes && window.AlfaCodes.BRANCHES && window.AlfaCodes.BRANCHES[f]);
        if (known) return f;
      }
      const parsed = parseCode(cashDigits(code));
      if (parsed && parsed.valid) return String(parsed.branchCode);
      return "";
    }

    /* v135 — شكل واحد للكود على الناحيتين: أرقام إنجليزي، من غير فواصل،
       ومن غير أصفار في الأول. قبل كده كان الحفظ والقراءة والمقارنة كل واحد
       بيشوف الكود بشكل مختلف، فالكود المستثنى كان بيفضل ظاهر في الشيت. */
    function cashCodeKey(value) {
      let s = String(value == null ? "" : value);
      if (window.AlfaCore && typeof window.AlfaCore.toAsciiDigits === "function") {
        s = window.AlfaCore.toAsciiDigits(s);
      } else {
        s = s.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
             .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
      }
      return s.replace(/[^0-9]/g, "").replace(/^0+/, "");
    }

    /* سطر في خانة المستثنى: لو فيه حروف بناخد أول رقم فيه، ولو أرقام
       وفواصل بس بنشيل الفواصل وناخد الكود كله (72-26-12-34896) */
    function cashCodeFromLine(line) {
      let s = String(line == null ? "" : line);
      if (window.AlfaCore && typeof window.AlfaCore.toAsciiDigits === "function") {
        s = window.AlfaCore.toAsciiDigits(s);
      } else {
        s = s.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
             .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
      }
      if (/[A-Za-z\u0600-\u06FF]/.test(s)) {
        const m = s.match(/\d+/);
        return m ? m[0].replace(/^0+/, "") : "";
      }
      return s.replace(/[^0-9]/g, "").replace(/^0+/, "");
    }

    /* v137 — فرع الكود بيتحسب مرة واحدة لكل تقرير: الاستثناء بالشركة
       بيسأل على فرع كل كود، وده كان هيتكرر مع كل رسم */
    let cashBranchMemo = { ref: null, map: Object.create(null) };

    /* v168 — الكود بيتبع الفرع المختار لو فرعه معروف ومطابق، أو لو رقمه
       نفسه مش مقروء كفرع أصلًا (زي 252612128357). قبل كده الأكواد دي كانت
       بتتشال من المراجعة كلها لما يكون فيه فرع مختار، والمطابقة ترجع صفر. */
    function cashCodeInBranch(code, active) {
      if (!active) return true;
      const cb = String(cashCodeBranchCached(code) || "");
      return !cb || cb === String(active);
    }

    function cashCodeBranchCached(code) {
      const key = cashCodeKey(code);
      if (!key) return "";
      /* v161 — قبل كده لو اتندهت و«report» لسه null، الـmemo كان بيفضل map=null
         والنداء يرمي استثناء ويوقف رسم الشاشة. */
      if (!cashBranchMemo || !cashBranchMemo.map || cashBranchMemo.ref !== cashState.report) {
        cashBranchMemo = { ref: cashState.report, map: Object.create(null) };
      }
      const hit = cashBranchMemo.map[key];
      if (hit !== undefined) return hit;
      const br = String(cashCodeBranchByEngine(code) || "");
      cashBranchMemo.map[key] = br;
      return br;
    }

    /* v139 — الاستثناء على «الشركة» (payer) اللي في عمود «الشركة»:
       ليها كود زي 500111 واسم زي «قائمه 2025»، والخانة بتقبل الاتنين.
       فرع الكود (72 / 197) مبقاش له علاقة بالاستثناء. */

    const cashExclusions = window.AlfaCashExclusions.create({ digits: cashDigits });
    const cashNormPayerName = cashExclusions.normPayerName;
    const cashExcludedLineParts = cashExclusions.lineParts;
    function cashExcludedLines() { return cashExclusions.excludedLines(cashState.excludedText); }

    /* شركة الكود: الكود والاسم من صف التقرير نفسه */
    function cashPayerOf(code) {
      const info = cashByCode(code) || {};
      const id = cashDigits(info.payerId || "").replace(/^0+/, "");
      const name = String(info.payer || "").trim();
      return { id: id, name: name };
    }

    /* نتيجة الاستثناء لكل كود بتتحسب مرة واحدة لكل (تقرير + خانة) */
    let cashExcludedMemo = { ref: null, sig: "", map: null };

    function cashIsExcluded(code) {
      const k = cashCodeKey(code);
      if (!k) return false;
      const sig = String(cashState.excludedSig || "");
      if (!cashExcludedMemo || cashExcludedMemo.ref !== cashState.report || cashExcludedMemo.sig !== sig) {
        cashExcludedMemo = { ref: cashState.report, sig: sig, map: Object.create(null) };
      }
      const hit = cashExcludedMemo.map[k];
      if (hit !== undefined) return hit;
      const payer = cashPayerOf(code);
      let val = false;
      if (payer.id && cashState.excluded["id:" + payer.id]) val = true;
      else if (payer.name && cashState.excluded["name:" + cashNormPayerName(payer.name)]) val = true;
      cashExcludedMemo.map[k] = val;
      return val;
    }

    /* سطور الخانة زي ما هي (كود شركة أو اسم شركة) */

    /* v148 — قاعدة السطر واحدة في التحليل وفي الملاحظة:
       الأرقام كود بس لو هي في أول السطر. «قائمه 2025» سطر اسم كامل،
       مش كود 2025 + اسم «قائمه» (ده كان بيطابق شركة بالغلط في الملاحظة
       وهو مش مستثنى فعلًا). */

    function cashParseExcluded() {
      cashState.excluded = cashExclusions.parseExcluded(cashState.excludedText);
      cashState.excludedSig = String(cashState.excludedText || "");
    }

    /* v126 — ترتيب تحديد فرع الفولدر:
       1) أول 3 أرقام في اسم الفولدر  2) أكواد الملفات اللي جوه الفولدر
       3) أول سطر في التقرير المحمّل. والملاحظة بتقول الفرع جاي منين. */
    /* v127 — فرع الملف بيتقرا بمحرّك الأكواد نفسه (parseTransferCode)، مش بأول
       3 أرقام: فرع 72 كوده 11 رقم (72261234826)، فأول 3 أرقام بتدّي 722 غلط. */
    function cashBranchFromDigits(digits) {
      const d = cashDigits(digits);
      if (!d || d.length < 6) return "";
      const api = window.AlfaCodes;
      if (api && typeof api.parseTransferCode === "function") {
        const p = api.parseTransferCode(d);
        /* بنقبل الفرع بس لو المحرّك عارفه — عشان ما نطلعش «فرع 722» وهمي */
        if (p && p.ok && p.branch && p.branchKnown) {
          /* v134 — بنقبل قراية المحرّك بس لو شهرها 1..12. من غير الشرط ده
             «15926125870» كانت بتتحسب فرع «1» بفترة «5926»، فأكواد الفروع
             1xx (159 و117 و135 و197 …) كانت بتختفي من المراجعة */
          const per = String(p.period || "");
          const month = per.length === 4 ? Number(per.slice(2, 4)) : NaN;
          if (month >= 1 && month <= 12) return String(p.branch);
        }
        /* v128 — لو فيه أكتر من قراءة (زي 197261200125: ممكن «1» أو «197»)،
           بنختار اللي شهره صح (01..12)، وبعدها الأطول. */
        const tries = [];
        for (let len = 1; len <= 3; len++) {
          if (d.length <= len + 4) continue;
          const branchText = d.slice(0, len);
          const period = d.slice(len, len + 4);
          const seq = d.slice(len + 4);
          if (!seq) continue;
          const month = Number(period.slice(2, 4));
          /* v134 — الفرع المعروف بييجي من قايمة المحرّك أو من جدول الفروع
             في البرنامج (159 و117 و135 مش في قايمة المحرّك الثابتة) */
          const knownBranch = (api.BRANCHES && api.BRANCHES[branchText]) ||
            ((typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES)) &&
              BRANCHES.some(function (b) { return String(b.code) === branchText; }));
          if (knownBranch && month >= 1 && month <= 12) tries.push(branchText);
        }
        if (tries.length) {
          tries.sort(function (a, b) { return b.length - a.length; });
          return tries[0];
        }
      }
      return "";
    }

    const cashFileReader = window.AlfaCashFileReader.create({ branchFromDigits: cashBranchFromDigits });
    const cashCodeFromFileName = cashFileReader.codeFromFileName;
    const cashParseOneReport = cashFileReader.parseOneReport;

    /* v128 — قراءة كود من اسم الملف بأكتر من شكل:
       فرع-فترة-تسلسل (197-26-12-00125 أو 197261200125)،
       أو التسلسل الأول والفرع في الآخر (00125-12-26-197). */
    /* اسم فولدر زي «72 أكتوبر…» أو «197 الشروق…»: بنجرب الأرقام اللي في أوله
       على قايمة الفروع، ولو مش معروفة بنقص رقم ونعيد. */
    function cashBranchFromLabel(name) {
      const m = String(name || "").match(/^(\d{1,3})/);
      if (!m) return "";
      const run = m[1];
      const known = function (b) {
        if (window.AlfaCodes && window.AlfaCodes.BRANCHES && window.AlfaCodes.BRANCHES[b]) return true;
        if (typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES)) {
          return BRANCHES.some(function (x) { return String(x.code) === b; });
        }
        return false;
      };
      if (known(run)) return run;
      for (let len = run.length - 1; len >= 1; len--) {
        if (known(run.slice(0, len))) return run.slice(0, len);
      }
      return "";
    }

    function cashBranchFromFileNames(files) {
      const counts = {};
      let unreadable = 0;
      const samples = [];
      (files || []).forEach(function (f) {
        const got = cashCodeFromFileName(f && f.name);
        if (!got.branch) {
          unreadable += 1;
          if (samples.length < 3) samples.push(String(f && f.name || ""));
          return;
        }
        counts[got.branch] = (counts[got.branch] || 0) + 1;
      });
      let best = "", bestN = 0;
      Object.keys(counts).forEach(function (b) {
        if (counts[b] > bestN) { best = b; bestN = counts[b]; }
      });
      return { code: best, count: bestN, unreadable: unreadable, samples: samples, others: Object.keys(counts).filter(function (b) { return b !== best; }) };
    }

    function cashResolveBranch(files) {
      const dir = String(cashState.branchDirName || "");
      const fromName = cashBranchFromLabel(dir);
      if (fromName) return { code: fromName, from: "name" };
      const fromFiles = cashBranchFromFileNames(files || cashState.files || []);
      if (fromFiles.code) return { code: fromFiles.code, from: "files", count: fromFiles.count, others: fromFiles.others, unreadable: fromFiles.unreadable, samples: fromFiles.samples };
      /* v168 — أسماء ملفات زي «R 252612128357» مفيهاش فرع يتقري، ففرع
         التقرير هو اللي يمشي بدل ما المطابقة تقف وتقول «مش قادر أقرا
         فرع الفولدر». عدد الأسماء اللي اتقريت غلط بيفضل معاه للتشخيص. */
      if (typeof cashReportBranchOf === "function") {
        const rep = cashReportBranchOf({ fileName: cashState.fileName, report: cashState.report });
        if (rep && rep.code) return { code: String(rep.code), from: "report", unreadable: fromFiles.unreadable, samples: fromFiles.samples };
      }
      if (fromFiles.unreadable) return { code: "", from: "none", unreadable: fromFiles.unreadable, samples: fromFiles.samples };
      return { code: "", from: "none" };
    }

    function cashActiveBranch() {
      /* v134 — لو أحمد اختار الفرع من خانة «الفرع»، اختياره هو اللي يمشي
         على المطابقة والعدادات وشيت الأخطاء وقايمة المراجعة */
      if (cashState.branchManual) return String(cashState.branchManual);
      const res = cashState.branchResolved;
      if (res && res.code) return String(res.code);
      return cashResolveBranch(cashState.files || []).code;
    }

    /* الفرع اللي الكود بتاعه نفسه بيقول عليه — للمقارنة والتشخيص */
    function cashCodeBranchByEngine(code) {
      const byEngine = cashBranchFromDigits(code);
      if (byEngine) return byEngine;
      return String(cashBranchOf(code) || "");
    }

    function cashCodeBranch(code) {
      return String(cashBranchOf(code) || "");
    }

    /* v125 — اسم الفرع اللي بنشتغل عليه، للعرض وللرسائل */
    function cashActiveBranchName() {
      const code = cashActiveBranch();
      if (!code) return "";
      /* v155 — الاسم من جدول الفروع الأول؛ محرّك الأكواد بديل بس،
         ومفيش اسم مزيف: لو مفيش اسم بنقول «غير معروف». */
      const b = (typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES)) ? BRANCHES.find(function (x) { return String(x.code) === String(code); }) : null;
      if (b && String(b.name || "").trim()) return b.name;
      const engine = (window.AlfaCodes && window.AlfaCodes.BRANCHES) ? window.AlfaCodes.BRANCHES[code] : "";
      if (engine && String(engine).trim()) return engine;
      return "غير معروف";
    }

    function cashActiveBranchLabel() {
      const code = cashActiveBranch();
      if (!code) return "";
      const name = cashActiveBranchName();
      return name ? (code + " — " + name) : code;
    }

    /* v134 — خانة «الفرع» بتعرض الفروع اللي ليها أكواد في التقرير اللي
       اترفع بس (مش كل فروع البرنامج)، وكل سطر فيه كود الفرع واسمه.
       الفرع اللي اتحدد من الفولدر بيتحط كمان عشان يبان مختار من الأول. */
    function cashReportBranches() {
      const r = cashState.report;
      const out = [];
      const seen = {};
      const add = function (code) {
        const c = String(code || "");
        if (!c || seen[c]) return;
        seen[c] = true;
        out.push({ code: c, label: cashBranchNameOf(c) });
      };
      cashReportBranchCodes().forEach(add);
      /* الفرع التلقائي (أو اللي أحمد اختاره) لازم يبقى في القايمة، وإلا
         الخانة مش هتقدر تعرضه وهو مختار */
      add(cashState.branchManual || (cashState.branchResolved && cashState.branchResolved.code) || "");
      out.sort(function (a, b) { return Number(a.code) - Number(b.code); });
      return out;
    }

    /* v134 — فروع التقرير من غير حساب متكرر مع كل رسم */
    function cashReportBranchCodes() {
      const r = cashState.report;
      if (!r || !Array.isArray(r.codes)) return [];
      const cache = cashState.reportBranchesCache;
      if (cache && cache.ref === r && cache.len === r.codes.length) return cache.list;
      const seen = {};
      const list = [];
      r.codes.forEach(function (code) {
        const br = cashBranchFromDigits(code) || cashBranchOf(code);
        if (!br || seen[br]) return;
        seen[br] = true;
        list.push(br);
      });
      cashState.reportBranchesCache = { ref: r, len: r.codes.length, list: list };
      return list;
    }

    /* v134 — أحمد بيختار الفرع بنفسه. القيمة الفاضية = «تلقائي» (اللي
       البرنامج استنتجه من الفولدر). التغيير بيعيد المطابقة على نفس الملفات
       المقروءة، من غير رفع تقرير ولا اختيار فولدر تاني. */
    function cashBranchPickChange(value) {
      const v = String(value || "");
      if (v === String(cashState.branchManual || "")) return;
      cashState.branchManual = v;
      /* v239 — الفرع اتغير: اليوم المختار مالوش لازمة */
      cashState.dayFilter = "";
      /* المراجعة بتبدأ من أول كود في الفرع الجديد */
      cashState.presentIdx = null;
      cashState.reviewIdx = -1;
      cashState.pushBanner = null;
      cashState.doneScrollKey = "";
      /* علامات التحديد بتاعة الفرع القديم مالهاش لازمة في الفرع الجديد */
      cashState.selected = {};
      const hasFiles = (cashState.files || []).length > 0;
      if (cashState.report && (hasFiles || cashState.mainHandle)) {
        if (hasFiles) {
          /* نفس الملفات المقروءة: إعادة مطابقة على طول */
          cashApplyMatch().catch(function () { renderCashScreen(); });
        } else {
          cashRunMatch();
        }
      } else {
        renderCashScreen();
      }
      if (v) showToast("المراجعة على فرع " + cashActiveBranchLabel() + " — اختيارك");
      /* v168 — لكل فرع فولدره المحفوظ، وسطر الفولدر بيتحدث مع الفرع */
      cashLoadRemembered().catch(function () {});
    }

    function cashCodes() {
      const r = cashState.report;
      if (!r || !Array.isArray(r.codes)) return [];
      const active = cashActiveBranch();
      return r.codes.filter(function (code) {
        if (cashIsExcluded(code)) return false;
        if (!cashCodeInBranch(code, active)) return false;
        return true;
      });
    }

    /* v133 — كل أكواد الفرع الحالي (بالمستثنى كمان) — للعدّادات بس */
    function cashCodesAll() {
      const r = cashState.report;
      if (!r || !Array.isArray(r.codes)) return [];
      const active = cashActiveBranch();
      if (!active) return [];
      return r.codes.filter(function (code) { return cashCodeInBranch(code, active); });
    }

    /* صفوف التقرير بتاعة الفرع الحالي (للعائد وإجماليات البانل) */
    function cashRowsOfActiveBranch() {
      const r = cashState.report;
      if (!r || !Array.isArray(r.rows)) return [];
      const active = cashActiveBranch();
      if (!active) return r.rows;
      return r.rows.filter(function (row) {
        /* v134 — الفرع بيتقرا من الكود نفسه بنفس قراءة الشاشة كلها
           (فرع 72 كوده 11 رقم، فأول جزء من الشكل المعروض بيطلّع «722» غلط) */
        const byEngine = cashCodeBranchByEngine(row.accNo || row.formatted || "");
        if (byEngine) return byEngine === active;
        const f = String(row.formatted || row.accNo || "");
        return f.split("-")[0] === active;
      });
    }

    /* v133 — الناقص بيتحسب لفرع المراجعة بس. من غير فرع محدد مفيش «ناقص» خالص،
       عشان مايتسرّبش كود فرع تاني لشيت أخطاء الفروع. */
    function cashMissingSet() {
      const set = {};
      const m = cashState.match;
      const active = cashActiveBranch();
      if (!active || !m || !Array.isArray(m.missing)) return set;
      m.missing.forEach(function (code) {
        if (cashIsExcluded(code)) return;
        if (!cashCodeInBranch(code, active)) return;
        set[cashDigits(code)] = true;
      });
      return set;
    }

    /* ===== v239 — مراجعة يوم: الأيام اللي جوه التقارير المرفوعة =====
       كل كود في تقرير Work amount ليه يوم إدخال (Reg. Date) بيتقرا من الملف
       نفسه. الدوال دي بتجمع الأكواد على أيام، وتخلي المراجع يختار يوم ويشوف
       حالته كاملة — من غير ما يصدّر تقرير النواقص عشان يعرف هو واقف فين. */
    let cashDayMemo = { ref: null, map: Object.create(null) };
    function cashCodeDayMap() {
      const r = cashState.report;
      if (!cashDayMemo || cashDayMemo.ref !== r) {
        const map = Object.create(null);
        ((r && r.rows) || []).forEach(function (row) {
          const k = cashDigits(row && row.accNo);
          if (!k || map[k]) return;
          const d = String((row && row.day) || "").slice(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(d)) map[k] = d;
        });
        cashDayMemo = { ref: r, map: map };
      }
      return cashDayMemo.map;
    }

    function cashCodeDay(code) {
      return cashCodeDayMap()[cashDigits(code)] || "";
    }

    /* أيام الفرع الحالي: كل يوم وكام كود، وحالته (اتقرر / لسه / مستنده ناقص) */
    function cashReportDayList() {
      const active = cashActiveBranch();
      const map = cashCodeDayMap();
      const presentSet = Object.create(null);
      ((cashState.match && cashState.match.present) || []).forEach(function (it) {
        presentSet[cashDigits(it.code)] = true;
      });
      const missingSet = cashMissingSet();
      const byDay = Object.create(null);
      const list = [];
      ((cashState.report && cashState.report.codes) || []).forEach(function (code) {
        if (cashIsExcluded(code)) return;
        if (!cashCodeInBranch(code, active)) return;
        const d = map[cashDigits(code)];
        if (!d) return;
        let g = byDay[d];
        if (!g) { g = byDay[d] = { day: d, codes: 0, present: 0, missing: 0, ok: 0, rejected: 0, open: 0 }; list.push(g); }
        const key = cashDigits(code);
        g.codes += 1;
        if (presentSet[key]) g.present += 1;
        if (missingSet[key]) g.missing += 1;
        const dec = cashDecision(code);
        if (!dec) g.open += 1;
        else if (dec.state === "ok") g.ok += 1;
        else g.rejected += 1;
      });
      list.sort(function (a, b) { return String(b.day).localeCompare(String(a.day)); });
      return list;
    }

    /* قايمة المراجعة محدودة باليوم المختار (فاضي = كل الأيام) */
    function cashReviewListForDay() {
      const list = (typeof root.cashReviewList === "function") ? root.cashReviewList() : [];
      const day = String(cashState.dayFilter || "");
      if (!day) return list;
      const map = cashCodeDayMap();
      return list.filter(function (item) { return map[cashDigits(item.code)] === day; });
    }

    function cashDayPickValue(value) {
      const day = String(value || "");
      cashState.dayFilter = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
      cashState.reviewIdx = -1;
      cashState.presentIdx = null;
      renderCashScreen();
    }

    function cashDayLabel(day) {
      const m = String(day || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
      return m ? (m[3] + "/" + m[2] + "/" + m[1]) : String(day || "");
    }

    /* شريط «مراجعة يوم» فوق المراجعة واحدة واحدة */
    function cashRenderDayBar() {
      const bar = document.getElementById("cashDayBar");
      if (!bar) return;
      const days = cashReportDayList();
      /* v239 — .cash-bar عليها display في الـCSS، فـhidden لوحدها مش بتخفيها */
      if (!days.length) {
        bar.style.display = "none";
        const st0 = document.getElementById("cashDayStats");
        if (st0) st0.textContent = "";
        const nt0 = document.getElementById("cashDayNote");
        if (nt0) nt0.textContent = "";
        return;
      }
      bar.style.display = "";
      const sel = document.getElementById("cashDayPick");
      const stats = document.getElementById("cashDayStats");
      const clearBtn = document.getElementById("cashDayClear");
      const current = String(cashState.dayFilter || "");
      if (sel) {
        const total = days.reduce(function (acc, g) { return acc + g.codes; }, 0);
        const opts = ['<option value="">كل الأيام (' + total.toLocaleString("en-US") + ' كود)</option>'];
        days.forEach(function (g) {
          opts.push('<option value="' + g.day + '">' + cashDayLabel(g.day) + " — " +
            g.codes.toLocaleString("en-US") + " كود" + (g.open ? " · " + g.open.toLocaleString("en-US") + " لسه" : "") +
            "</option>");
        });
        sel.innerHTML = opts.join("");
        sel.value = current && days.some(function (g) { return g.day === current; }) ? current : "";
        if (!sel.value && current) cashState.dayFilter = "";
      }
      if (stats) {
        const g = days.filter(function (x) { return x.day === String(cashState.dayFilter || ""); })[0] || null;
        if (!g) {
          const tot = days.reduce(function (acc, x) {
            acc.codes += x.codes; acc.ok += x.ok; acc.rejected += x.rejected; acc.open += x.open; acc.missing += x.missing;
            return acc;
          }, { codes: 0, ok: 0, rejected: 0, open: 0, missing: 0 });
          stats.textContent = days.length + " يوم · " + tot.codes.toLocaleString("en-US") + " كود · اتراجع " +
            (tot.ok + tot.rejected).toLocaleString("en-US") + " (صحيح " + tot.ok.toLocaleString("en-US") +
            " · مرفوض " + tot.rejected.toLocaleString("en-US") + ") · لسه " + tot.open.toLocaleString("en-US") +
            (tot.missing ? " · نواقص مستند " + tot.missing.toLocaleString("en-US") : "");
        } else {
          stats.textContent = g.codes.toLocaleString("en-US") + " كود · اتراجع " +
            (g.ok + g.rejected).toLocaleString("en-US") + " (صحيح " + g.ok.toLocaleString("en-US") +
            " · مرفوض " + g.rejected.toLocaleString("en-US") + ") · لسه " + g.open.toLocaleString("en-US") +
            (g.missing ? " · نواقص مستند " + g.missing.toLocaleString("en-US") : "");
        }
      }
      if (clearBtn) clearBtn.hidden = !cashState.dayFilter;
      const note = document.getElementById("cashDayNote");
      if (note) note.textContent = cashState.dayFilter ? "الشيت بيتبعت بأيام الفرع كلها" : "";
    }

    function cashDecision(code) {
      return cashState.decisions[cashDigits(code)] || null;
    }

    function cashRowOf(code) {
      /* v140 — الكود ممكن يكون في أكتر من سطر في التقرير: بنجمع النقدي والآجل */
      const r = cashState.report;
      const d = cashDigits(code);
      if (!r || !Array.isArray(r.rows)) return null;
      const seen = Object.create(null);
      let out = null, cash = 0, payer = 0, n = 0;
      for (let i = 0; i < r.rows.length; i++) {
        const row = r.rows[i];
        if (row.accNo !== d) continue;
        const sig = [row.accNo, row.cash, row.payer, row.total, row.day, row.name, row.contract, row.payerId].join("|");
        if (seen[sig]) continue;   /* سطر متكرر حرفيًا في التقرير — بيتحسب مرة واحدة */
        seen[sig] = 1;
        if (!out) out = Object.assign({}, row);
        cash += Number(row.cash || 0);
        payer += Number(row.payer || 0);
        n += 1;
      }
      if (!out) return null;
      out.cash = Math.round(cash * 100) / 100;
      out.payer = Math.round(payer * 100) / 100;
      out.total = Math.round((out.cash + out.payer) * 100) / 100;
      out.rowCount = Math.max(n, Number(out.rowCount || 1));
      return out;
    }

    /* فهرس سجل الاستلام المحمّل: أرقام الكود → التحويل */
    /* v202 — فهرس الاستلام كان بيتبني من الشريحة المحمّلة، فكود قديم كان
       يطلع «مش مسجل» وهو مسجل. دلوقتي بنسأل عن أكواد التقرير نفسها، دفعات
       من 200، وبنخزن النتيجة جانب الفهرس. */
    const cashFetchedReceipts = new Map();
    /* v244 — تشخيص مؤقت على الشاشة: كام كود اتسأل عنه وكام رجع، ومثال من الاتنين.
       بيتشال بعد ما نعرف سبب العدّاد اللي واقف على صفر. */
    const cashReceiptDiag = { asked: 0, found: 0, errors: 0, lastError: "", reason: "", sampleAsked: "", sampleFound: "", at: "" };
    /* v244 — الكود اللي اتسأل عنه ورجع فاضي كان بيفضل متخزن null طول عمر الصفحة،
       فلو استلمت الكود بعد كده العدّاد يفضل يقول ناقص لحد ما تعمل ريفريش كامل.
       بقى كل سؤال جديد بيبدأ من غير السلبيات القديمة، والاستلام بيمسح كوده فورًا. */
    function cashDropReceiptMisses() {
      const drop = [];
      cashFetchedReceipts.forEach(function (v, k) { if (!v) drop.push(k); });
      drop.forEach(function (k) { cashFetchedReceipts.delete(k); });
    }
    function cashForgetReceipt(code) {
      const d = cashDigits(code);
      if (d) cashFetchedReceipts.delete(d);
    }
    async function cashEnsureReceipts(codes) {
      cashDropReceiptMisses();
      cashReceiptDiag.asked = 0;
      cashReceiptDiag.found = 0;
      cashReceiptDiag.errors = 0;
      cashReceiptDiag.lastError = "";
      cashReceiptDiag.reason = "";
      cashReceiptDiag.sampleAsked = "";
      cashReceiptDiag.sampleFound = "";
      cashReceiptDiag.at = new Date().toISOString();
      const loaded = new Set();
      (state.transfers || []).forEach(function (t) { const d = cashDigits(t.barcode); if (d) loaded.add(d); });
      const need = [];
      const seen = new Set();
      (codes || []).forEach(function (c) {
        const d = cashDigits(c);
        if (!d || seen.has(d)) return;
        seen.add(d);
        if (loaded.has(d) || cashFetchedReceipts.has(d)) return;
        need.push(d);
      });
      if (!sb) { cashReceiptDiag.reason = "sb مش موجود"; return; }
      if (!need.length) { cashReceiptDiag.reason = "مفيش أكواد جديدة (كلها متحملة أو متسألة قبل كده)"; return; }
      cashReceiptDiag.asked = need.length;
      cashReceiptDiag.sampleAsked = need[0];
      for (let i = 0; i < need.length; i += 200) {
        const batch = need.slice(i, i + 200);
        try {
          const res = await sb.from("transfers").select("*").in("barcode_full", batch);
          if (res.error) throw res.error;
          const rows = res.data || [];
          cashReceiptDiag.found += rows.length;
          if (!cashReceiptDiag.sampleFound && rows.length) cashReceiptDiag.sampleFound = String(rows[0].barcode_full || "");
          rows.forEach(function (r) {
            const d = cashDigits(r.barcode_full);
            if (!d) return;
            const prev = cashFetchedReceipts.get(d);
            if (prev && prev.archived && !r.is_archived) cashFetchedReceipts.set(d, mapTransferRow(r));
            else if (!prev) cashFetchedReceipts.set(d, mapTransferRow(r));
          });
          /* الأكواد اللي مالهاش سطر: بنسجلها فاضية عشان ما نسألش عنها تاني */
          batch.forEach(function (d) { if (!cashFetchedReceipts.has(d)) cashFetchedReceipts.set(d, null); });
        } catch (e) {
          cashReceiptDiag.errors += 1;
          cashReceiptDiag.lastError = (e && e.message) ? String(e.message) : String(e);
        }
      }
    }

    /* v244 — أكواد التقرير اللي بنسأل عنها في الداتابيز: النقدي والآجل مع بعض.
       قبل كده كنا بنسأل عن أكواد النقدي بس، فعدّاد الآجل («مستلم / ناقص») كان
       بيطلع صفر رغم إن الاستلامات متسجلة في الداتابيز. */
    function cashReportCodesForReceipts(rep) {
      const r = rep || (cashState && cashState.report) || null;
      const out = [];
      const seen = Object.create(null);
      const push = function (c) {
        const d = cashDigits((c && c.code) ? c.code : c);
        if (!d || seen[d]) return;
        seen[d] = 1;
        out.push(d);
      };
      ((r && r.codes) || []).forEach(push);
      ((r && r.ajelCodes) || []).forEach(push);
      return out;
    }

    function cashReceiptIndex() {
      const map = new Map();
      (state.transfers || []).forEach(function (t) {
        const d = cashDigits(t.barcode);
        if (!d) return;
        const prev = map.get(d);
        if (!prev) { map.set(d, t); return; }
        if (prev.archived && !t.archived) { map.set(d, t); return; }
        if (Boolean(prev.archived) === Boolean(t.archived) &&
            String(t.createdAt || "") > String(prev.createdAt || "")) map.set(d, t);
      });
      cashFetchedReceipts.forEach(function (t, d) { if (t && !map.get(d)) map.set(d, t); });
      return map;
    }

    function cashReceiptLabel(t) {
      if (!t) return "مش مسجل";
      const st = STATUS_LABELS[t.status] || null;
      return st ? st.text : (t.status || "-");
    }

    /* ---------------- ١) قراءة التقرير ---------------- */

    async function cashOnReportFile(file) {
      cashState.fileName = file ? file.name : "";
      cashState.report = null;
      cashState.reportError = "";
      cashState.branchManual = "";
      cashState.match = null;
      cashState.decisions = {};
      cashState.reviewIdx = -1;
      cashState.matchNote = "";
      /* v111 — تقرير جديد = قرارات جديدة، فالمحفوظ بيتفضى معاه */
      cashPersistDecisions();
      if (!file) { renderCashScreen(); return; }
      if (!window.AlfaReport || typeof window.AlfaReport.readReport !== "function") {
        cashState.reportError = "محرّك قراءة التقرير مش محمّل في الصفحة. أعد تحميل الصفحة وجرّب تاني.";
        renderCashScreen();
        return;
      }
      if (typeof XLSX === "undefined") {
        cashState.reportError = "قارئ ملفات إكسل مش محمّل (مكتبة Excel من الشبكة). تحقق من الاتصال وأعد تحميل الصفحة.";
        renderCashScreen();
        return;
      }
      try {
        const buf = await file.arrayBuffer();
        const parsed = window.AlfaReport.readReport(buf, window.XLSX);
        if (!parsed || !parsed.ok) {
          cashState.reportError = (parsed && parsed.error) || "مش قادر أقرا التقرير ده.";
        } else {
          cashState.report = parsed;
          /* v232 — يوم الرفع بيتاخد من وقت الملف نفسه (at) */
          workVolumeRecordReport(parsed, cashState.fileName, { at: nowIso() });
          if (!Array.isArray(cashState.reports)) cashState.reports = [];
          cashState.batchId = uuid();
          cashState.reports.push({ fileName: cashState.fileName, report: parsed, at: nowIso(), batchId: cashState.batchId });
          cashState.activeReport = cashState.reports.length - 1;
          /* v111 — بنحفظ الملف نفسه على الجهاز عشان يفضل بعد إعادة التحميل */
          cashPersistReport(cashState.reports[cashState.reports.length - 1], buf);
          /* الفرع الافتراضي في شاشة الاستلام = فرع التقرير */
          const repBranch = cashReportBranchOf({ fileName: cashState.fileName, report: parsed }).code;
          if (repBranch) cashState.ajelBranch = repBranch;
          cashState.ajelWarning = null;
        }
      } catch (e) {
        cashState.reportError = "تعذر قراءة الملف: " + ((e && e.message) ? e.message : String(e));
      }
      try { await cashEnsureReceipts(cashReportCodesForReceipts()); } catch (e) {}
      renderCashScreen();
      if (cashState.report && cashState.dirNames.length) await cashAutoPickBranchFolder();
    }

    function cashReportBranchInfo() {
      const r = cashState.report;
      if (!r) return { code: "", label: "" };
      const first = (r.rows && r.rows.length) ? r.rows[0] : null;
      const code = (first && first.formatted) ? String(first.formatted).split("-")[0] : "";
      return { code: code, label: r.branch || "" };
    }

    /* ---------------- ٢) الفولدر والمطابقة ---------------- */

    /* v167 — مستنداته اسمها «R 252612128357» من غير امتداد: المعيار بقى
       وجود أرقام في الاسم، والنوع بيتعرف من محتوى الملف وقت الفتح. */
    function cashSupportedName(name) {
      if (window.AlfaCore && typeof window.AlfaCore.hasDigitsInName === "function") return window.AlfaCore.hasDigitsInName(name);
      return /[0-9]/.test(String(name == null ? "" : name));
    }

    /* v167 — نوع الملف من أول بايتاته، مش من امتداده */
    async function cashSniffKind(file) {
      try {
        const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
        const b = function (i) { return head[i] || 0; };
        if (b(0) === 0xFF && b(1) === 0xD8 && b(2) === 0xFF) return "jpeg";
        if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4E && b(3) === 0x47) return "png";
        if (b(0) === 0x25 && b(1) === 0x50 && b(2) === 0x44 && b(3) === 0x46) return "pdf";
        if (b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 &&
            b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50) return "webp";
        if (b(0) === 0x47 && b(1) === 0x49 && b(2) === 0x46) return "gif";
        if (b(0) === 0x42 && b(1) === 0x4D) return "bmp";
        return "unknown";
      } catch (e) { return "unknown"; }
    }

    async function cashChildDir(parentHandle, name) {
      if (!parentHandle || !name) return null;
      try {
        for await (const entry of parentHandle.values()) {
          if (entry.kind === "directory" && entry.name === name) return entry;
        }
      } catch (e) { /* تجاهل: الفولدر اتقفل أو الإذن اتسحب */ }
      return null;
    }

    async function cashPickFolder() {
      cashState.folderNote = "";
      if (!window.showDirectoryPicker) {
        cashSetStatus("المتصفح ده مش بيدعم اختيار فولدر من الجهاز — افتح البرنامج من Chrome أو Edge على الكمبيوتر.", "bad");
        renderCashScreen();
        return;
      }
      let handle = null;
      try {
        handle = await window.showDirectoryPicker({ mode: "read", id: "alfaCashDocs" });
      } catch (e) {
        if (e && e.name === "AbortError") return;
        cashSetStatus("تعذّر فتح الفولدر: " + ((e && e.message) ? e.message : String(e)), "bad");
        renderCashScreen();
        return;
      }
      if (!handle) return;
      await cashAdoptFolder(handle);
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.cashActiveBranch = cashActiveBranch;
  root.cashActiveBranchLabel = cashActiveBranchLabel;
  root.cashBranchFromDigits = cashBranchFromDigits;
  root.cashBranchOf = cashBranchOf;
  root.cashBranchPickChange = cashBranchPickChange;
  root.cashByCode = cashByCode;
  root.cashCodeBranchByEngine = cashCodeBranchByEngine;
  root.cashCodeBranchCached = cashCodeBranchCached;
  root.cashCodeFromFileName = cashCodeFromFileName;
  root.cashCodeInBranch = cashCodeInBranch;
  root.cashCodes = cashCodes;
  root.cashCodesAll = cashCodesAll;
  root.cashDecision = cashDecision;
  root.cashDisplayCode = cashDisplayCode;
  root.cashExcludedLineParts = cashExcludedLineParts;
  root.cashExcludedLines = cashExcludedLines;
  root.cashIsExcluded = cashIsExcluded;
  root.cashMissingSet = cashMissingSet;
  root.cashNormPayerName = cashNormPayerName;
  root.cashParseExcluded = cashParseExcluded;
  root.cashParseOneReport = cashParseOneReport;
  root.cashPayerOf = cashPayerOf;
  root.cashReceiptIndex = cashReceiptIndex;
  root.cashReceiptLabel = cashReceiptLabel;
  root.cashReportBranchInfo = cashReportBranchInfo;
  root.cashReportBranches = cashReportBranches;
  root.cashResolveBranch = cashResolveBranch;
  root.cashRowOf = cashRowOf;
  root.cashState = cashState;
  root.cashReviewListForDay = cashReviewListForDay;
  root.cashReportDayList = cashReportDayList;
  root.cashCodeDay = cashCodeDay;
  root.cashDayPickValue = cashDayPickValue;
  root.cashRenderDayBar = cashRenderDayBar;
  root.cashDayLabel = cashDayLabel;
  root.cashSupportedName = cashSupportedName;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.cashEnsureReceipts = cashEnsureReceipts;
  root.cashReportCodesForReceipts = cashReportCodesForReceipts;
  root.cashReceiptDiag = cashReceiptDiag;
  root.cashForgetReceipt = cashForgetReceipt;
  root.cashDropReceiptMisses = cashDropReceiptMisses;
  root.cashSniffKind = cashSniffKind;
  root.cashChildDir = cashChildDir;
  root.cashPickFolder = cashPickFolder;
})(window);
