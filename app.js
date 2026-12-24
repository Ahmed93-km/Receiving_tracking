/* ===== app.js part 1 (from inline <script> #1) ===== */
/* مشغّل أوامر الأزرار (بدل onclick المضمّن، لأن كروم بيمنعه في الإكستنشن) */
(function () {
  var EVENTS = ["click", "change", "input"];

  function splitTop(src, sep) {
    var out = [], cur = "", depth = 0, q = null;
    for (var i = 0; i < src.length; i++) {
      var c = src[i];
      if (q) {
        cur += c;
        if (c === "\\") { cur += src[++i] || ""; continue; }
        if (c === q) q = null;
        continue;
      }
      if (c === "'" || c === '"') { q = c; cur += c; continue; }
      if (c === "(" || c === "[" || c === "{") depth++;
      if (c === ")" || c === "]" || c === "}") depth--;
      if (c === sep && depth === 0) { out.push(cur); cur = ""; continue; }
      cur += c;
    }
    out.push(cur);
    return out;
  }

  function evaluate(src, el, ev) {
    var s = String(src || ""), i = 0;
    function ws() { while (i < s.length && /\s/.test(s[i])) i++; }
    function ident() { var st = i; while (i < s.length && /[A-Za-z0-9_$]/.test(s[i])) i++; return s.slice(st, i); }
    function str() {
      var q = s[i++], out = "";
      while (i < s.length && s[i] !== q) {
        if (s[i] === "\\") { i++; var c = s[i++]; out += c === "n" ? "\n" : c; }
        else out += s[i++];
      }
      i++;
      return out;
    }
    function num() { var st = i; if (s[i] === "-") i++; while (i < s.length && /[0-9.]/.test(s[i])) i++; return Number(s.slice(st, i)); }
    function args() {
      var a = [];
      ws();
      if (s[i] === ")") { i++; return a; }
      while (i < s.length) {
        a.push(expr());
        ws();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === ")") { i++; break; }
        break;
      }
      return a;
    }
    function primary() {
      ws();
      var c = s[i];
      if (c === "'" || c === '"') return { v: str() };
      if (/[0-9]/.test(c) || (c === "-" && /[0-9]/.test(s[i + 1]))) return { v: num() };
      if (/[A-Za-z_$]/.test(c)) {
        var id = ident();
        if (id === "true") return { v: true };
        if (id === "false") return { v: false };
        if (id === "null") return { v: null };
        if (id === "undefined") return { v: undefined };
        if (id === "this") return { v: el, base: el };
        if (id === "window") return { v: window, base: window };
        if (id === "document") return { v: document, base: document };
        if (id === "location") return { v: location, base: location };
        if (id === "event") return { v: ev };
        return { v: window[id], base: window };
      }
      throw new Error("تعبير غير معروف: " + s);
    }
    function postfix() {
      var cur = primary();
      for (;;) {
        ws();
        if (s[i] === ".") {
          i++;
          var prop = ident();
          var baseObj = cur.v;
          cur = { v: baseObj == null ? undefined : baseObj[prop], base: baseObj };
          continue;
        }
        if (s[i] === "(") {
          i++;
          var a = args();
          var fn = cur.v, self = cur.base;
          if (typeof fn !== "function") throw new Error("مش دالة: " + s);
          /* v146 — args() بيرجّع القيم نفسها مش الأغلفة، فكانت كل الأزرار بتوصلها
             undefined (يعني مفيش زرار صف في البرنامج كان شغال). */
          cur = { v: fn.apply(self, a), base: self };
          continue;
        }
        break;
      }
      return cur.v;
    }
    function expr() { return postfix(); }
    return expr();
  }

  function run(attr, el, ev) {
    var src = el.getAttribute(attr);
    if (!src) return;
    var parts = splitTop(src, ";");
    for (var k = 0; k < parts.length; k++) {
      var one = parts[k].trim();
      if (!one) continue;
      try { evaluate(one, el, ev); }
      catch (e) {
        /* v146 — مفيش فشل صامت: لو الأمر اتكسر، السبب يظهر على الشاشة */
        console.warn("handler failed:", one, e && e.message);
        try {
          if (typeof window.showToast === "function") window.showToast("تعذّر تنفيذ الأمر: " + String((e && e.message) || e));
        } catch (_) {}
      }
    }
  }

  EVENTS.forEach(function (type) {
    document.addEventListener(type, function (ev) {
      var attr = "data-on" + type;
      var node = ev.target;
      while (node && node !== document) {
        if (node.getAttribute && node.getAttribute(attr)) { run(attr, node, ev); return; }
        node = node.parentNode;
      }
    }, true);
  });

  window.__onpremRun = run;
})();
;
/* ===== app.js part 2 (from inline <script> #2) ===== */
/* نسخة مولّدة من v139 — ماتعدّلش هنا، عدّل في المصدر */
/* =========================================================================
   codes.js — قراءة وتحقّق كود التحويل بنفس قواعد برنامج الترحيلات.

   القواعد (من parseCode في index.html بتاع البرنامج):
     - الكود أرقام بس، وممنوع يبدأ بصفر.
     - أول 1 إلى 3 أرقام = كود الفرع، اللي بعدهم 4 أرقام = الفترة YYMM،
       والباقي = التسلسل (لازم يكون فيه تسلسل).
     - الفترة لازم تكون من الفترات المسموحة: الشهر الحالي و11 شهر قبله
       بتوقيت القاهرة (receiptBarcodePeriods)، وبنضيف عليها فترة التقرير
       نفسه عشان تقرير قديم يفضل يتقري.
     - الفرع بيتطابق مع قايمة فروع البرنامج؛ ولو الكود سليم بنيويًا والفرع
       مش في القايمة، الكود بيتقبل ويتكتب «غير معروف» (مش بيتشال).
   الملف ده من غير DOM ومن غير chrome.* — يشتغل في الإضافة وفي Node.
   ========================================================================= */
(function (root) {
  'use strict';

  /* قايمة فروع البرنامج: DEFAULT_BRANCHES من index.html (v101) حرفيًا.
     البرنامج في التشغيل بيجيب الفروع من جدول branches في Supabase،
     فالقايمة دي إرشادية: الكود السليم بنيويًا مبيتشالش لو فرعه مش فيها. */
  var UNKNOWN_BRANCH_PLACEHOLDER = 'غير معروف';
  var BRANCH_LIST = [
    { code: 70, name: "التجمع الخامس كونكورد بلازا" },
    { code: 4, name: "الميرغنى" },
    { code: 1, name: "برج الصفا" },
    { code: 21, name: UNKNOWN_BRANCH_PLACEHOLDER },
    { code: 81, name: UNKNOWN_BRANCH_PLACEHOLDER },
    { code: 90, name: UNKNOWN_BRANCH_PLACEHOLDER },
    { code: 162, name: UNKNOWN_BRANCH_PLACEHOLDER },
    { code: 198, name: "الشيخ زايد -إسبانيا مول" },
    { code: 203, name: "فونتانا المعادي" },
    { code: 72, name: "أكتوبر - كـــــــايرو ميديكال سنتر" },
    { code: 48, name: "الشيخ زايد - أركــــــان بلازا" },
    { code: 197, name: "الشروق - تيراس مول" },
    { code: 140, name: "التجمع الخامس - سبوت مول" },
    { code: 139, name: "التجمع الاول -نيو كايرو كلينك مول" },
    { code: 39, name: "مكرم عبيد" },
    { code: 58, name: "الفيوم - ميدان المسلة" },
    { code: 239, name: "الصحفيين" },
    { code: 57, name: "بني سويف احمد عرابي" },
    { code: 238, name: "فيصل 10" },
    { code: 107, name: "كفر الشيخ" },
    { code: 17, name: "المعادى - الكورنيش" },
    { code: 200, name: "الدقي- المغربي" },
    { code: 49, name: "حلوان" },
    { code: 199, name: "التجمع الثالث - أرابيــــــلا التجاري" }
  ];

  var BRANCHES = {};
  BRANCH_LIST.forEach(function (b) { BRANCHES[String(b.code)] = b.name; });

  /* v155 — مصدر الحقيقة اسمه جدول branches اللي المستخدم بيحافظ عليه.
     البرنامج بيبعت القايمة الحقيقية هنا عند التحميل، فأسماء الفروع اللي
     بتتقرا من الكود بتيجي من الجدول مش من القايمة المضمنة. */
  function setBranches(list) {
    if (!Array.isArray(list) || !list.length) return false;
    var map = {};
    list.forEach(function (b) {
      if (!b) return;
      var code = String(b.code == null ? '' : b.code).replace(/\D/g, '');
      if (!code) return;
      var name = String(b.name == null ? '' : b.name).trim();
      map[code] = name || UNKNOWN_BRANCH;
    });
    BRANCHES = map;
    api.BRANCHES = map;
    return true;
  }

  /* كود الفرع بالشكل اللي البرنامج بيعرضه: 3 أرقام (70 → 070) */
  function formatBranch3(code) {
    return String(code == null ? '' : code).replace(/\D/g, '').padStart(3, '0');
  }

  var UNKNOWN_BRANCH = 'غير معروف';

  function digitsOnly(s) {
    return String(s == null ? '' : s).replace(/[^0-9]/g, '');
  }

  /* v184 — الفترات المقبولة: الشهر الحالي و11 شهر قبله بتوقيت القاهرة، بصيغة YYMM.
     قبل كده كانوا شهرين بس (الحالي والسابق)، فكود من 3 أو 4 شهور كان
     بيترفض وهو سليم. الرقم في مكان واحد عشان يتغيّر من هنا. */
  var PERIOD_MONTHS = 12;

  function cairoPeriods(now) {
    var d = now || new Date();
    var parts;
    try {
      parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit'
      }).formatToParts(d);
    } catch (e) {
      parts = [];
    }
    var y = 0, m = 0;
    parts.forEach(function (p) {
      if (p.type === 'year') y = parseInt(p.value, 10);
      if (p.type === 'month') m = parseInt(p.value, 10);
    });
    if (!y || !m) {
      y = d.getFullYear();
      m = d.getMonth() + 1;
    }
    var list = [];
    for (var back = 0; back < PERIOD_MONTHS; back++) {
      var mm = m - back, yy = y;
      while (mm <= 0) { mm += 12; yy -= 1; }
      list.push(String(yy % 100).padStart(2, '0') + String(mm).padStart(2, '0'));
    }
    return list;
  }

  /* 'YYYY-MM-DD' → 'YYMM' */
  function isoToPeriod(iso) {
    var m = /^(\d{4})-(\d{2})/.exec(String(iso || ''));
    if (!m) return null;
    return m[1].slice(2) + m[2];
  }

  /**
   * الفترات المقبولة: الشهر الحالي والسابق (القاهرة) + كل شهر داخل
   * نطاق التقرير (من تاريخ لتاريخ).
   */
  function allowedPeriods(opts) {
    opts = opts || {};
    var list = cairoPeriods(opts.now);
    var from = opts.from ? isoToPeriod(opts.from) : null;
    var to = opts.to ? isoToPeriod(opts.to) : null;

    if (from && to) {
      var y = parseInt(from.slice(0, 2), 10);
      var mo = parseInt(from.slice(2), 10);
      var ty = parseInt(to.slice(0, 2), 10);
      var tmo = parseInt(to.slice(2), 10);
      var guard = 0;
      while (guard++ < 36) {
        var p = String(y).padStart(2, '0') + String(mo).padStart(2, '0');
        if (list.indexOf(p) === -1) list.push(p);
        if (y === ty && mo === tmo) break;
        mo++;
        if (mo > 12) { mo = 1; y = (y + 1) % 100; }
      }
    }

    return list;
  }

  function formatPeriod(p) {
    return p.length === 4 ? p.slice(0, 2) + '-' + p.slice(2) : p;
  }

  /**
   * تحليل كود التحويل.
   * @param {string|number} raw
   * @param {{periods?: string[], branches?: object}} [opts]
   * @returns {{ok:boolean, reason?:string, digits?:string, branch?:string,
   *            period?:string, seq?:string, formatted?:string, branchName?:string}}
   */
  function parseTransferCode(raw, opts) {
    opts = opts || {};
    var periods = opts.periods && opts.periods.length ? opts.periods : null;
    var branches = opts.branches || BRANCHES;

    var text = String(raw == null ? '' : raw).trim();
    if (!text) return { ok: false, reason: 'لم يتم إدخال كود' };

    /* الكود ممكن ييجي بالشكل المعروض 70-26-12-00125 */
    var digits = /^[0-9]+$/.test(text) ? text : text.replace(/[\s\-_.\/]/g, '');
    if (!/^[0-9]+$/.test(digits)) return { ok: false, reason: 'الباركود يجب أن يحتوي على أرقام فقط' };
    if (digits.charAt(0) === '0') return { ok: false, reason: 'الباركود غير صحيح لأنه يبدأ بصفر' };

    var candidates = [];
    var structural = [];
    for (var len = 1; len <= 3; len++) {
      if (digits.length <= len + 4) continue;      /* لازم تسلسل بعد الفترة */
      var branchText = digits.slice(0, len);
      var period = digits.slice(len, len + 4);
      var sequence = digits.slice(len + 4);
      if (!sequence) continue;
      if (periods && periods.indexOf(period) === -1) continue;

      var known = branches[branchText] || branches[String(parseInt(branchText, 10))] || '';
      var cand = { branchText: branchText, period: period, sequence: sequence, known: known };
      structural.push(cand);
      if (known) candidates.push(cand);
    }

    /* كود سليم بنيويًا وفرعه مش في القايمة: بنقبله ونكتب «غير معروف» */
    if (!candidates.length) {
      if (structural.length === 1) {
        var s1 = structural[0];
        return {
          ok: true,
          digits: digits,
          branch: s1.branchText,
          branchKnown: false,
          period: s1.period,
          seq: s1.sequence,
          formatted: s1.branchText + '-' + formatPeriod(s1.period) + '-' + s1.sequence,
          branchName: UNKNOWN_BRANCH
        };
      }
      if (structural.length > 1) {
        return { ok: false, reason: 'أكثر من قراءة محتملة للكود (فروع مش مسجلة) — راجع الكود' };
      }
      return {
        ok: false,
        reason: 'تعذر قراءة الكود: لازم يبدأ بكود فرع، ثم الفترة (شهر/سنة)، ثم رقم تسلسلي'
      };
    }

    if (candidates.length > 1) {
      return { ok: false, reason: 'أكثر من قراءة محتملة للكود — راجع أكواد الفروع' };
    }

    var m = candidates[0];
    return {
      ok: true,
      digits: digits,
      branch: m.branchText,
      branchKnown: true,
      period: m.period,
      seq: m.sequence,
      formatted: m.branchText + '-' + formatPeriod(m.period) + '-' + m.sequence,
      branchName: m.known
    };
  }

  /* ---------------------------------------------------------------
     المطابقة مع أسماء الملفات: بنشيل كل اللي مش رقم من الاسم ومن الكود.
     فـ 70-26-12-00125.jpg و 70261200125.jpg و 70 26 12 00125 (1).jpg
     كلهم يتطابقوا مع نفس الكود.
     --------------------------------------------------------------- */
  function fileDigitKeys(fileName) {
    var base = String(fileName || '').replace(/\.[^.]+$/, '');
    var keys = Object.create(null);
    var concat = base.replace(/[^0-9]/g, '');
    var runs = base.match(/[0-9]+/g) || [];

    runs.forEach(function (r) { keys[r] = true; });
    if (concat) keys[concat] = true;
    return { keys: Object.keys(keys), concat: concat };
  }

  function buildIndex(files) {
    var index = new Map();

    function push(key, file) {
      var arr = index.get(key);
      if (!arr) { arr = []; index.set(key, arr); }
      if (arr.indexOf(file) === -1) arr.push(file);
    }

    (files || []).forEach(function (file) {
      var info = fileDigitKeys(file.name);
      info.keys.forEach(function (k) { push(k, file); });
      /* بادئة/لاحقة: «70261200125 (1)» أو «scan_70261200125» */
      var c = info.concat;
      for (var L = 8; L <= 16 && L < c.length; L++) {
        push('#' + c.slice(0, L), file);
        push('~' + c.slice(-L), file);
      }
    });

    return index;
  }

  function filesForCode(index, digits) {
    if (!index || !digits) return [];
    var out = (index.get(digits) || []).slice();
    (index.get('#' + digits) || []).forEach(function (f) { if (out.indexOf(f) === -1) out.push(f); });
    (index.get('~' + digits) || []).forEach(function (f) { if (out.indexOf(f) === -1) out.push(f); });
    return out;
  }

  var api = {
    BRANCHES: BRANCHES,
    BRANCH_LIST: BRANCH_LIST,
    setBranches: setBranches,
    formatBranch3: formatBranch3,
    UNKNOWN_BRANCH: UNKNOWN_BRANCH,
    digitsOnly: digitsOnly,
    cairoPeriods: cairoPeriods,
    isoToPeriod: isoToPeriod,
    allowedPeriods: allowedPeriods,
    formatPeriod: formatPeriod,
    parseTransferCode: parseTransferCode,
    fileDigitKeys: fileDigitKeys,
    buildIndex: buildIndex,
    filesForCode: filesForCode
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AlfaCodes = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
;
/* ===== app.js part 3 (from inline <script> #3) ===== */
/* نسخة مولّدة من v139 — ماتعدّلش هنا، عدّل في المصدر */
/* =========================================================================
   report.js — قراءة ملف تقرير «Work amount» (xls أو xlsx) مباشرة.

   الملف ده زي core.js: من غير DOM، من غير chrome.*، من غير تخزين.
   بياخد ArrayBuffer (أو Uint8Array) ومكتبة SheetJS، ويرجّع بيانات.

   الفكرة: منعتمدش على ترتيب الأعمدة، بل على أساميها:
     - بنلاقي صف العنوان اللي فيه «Acc.No.»
     - بنلاقي مجموعة «Total due» وجواها أعمدة Cash / Payer / Total
     - نفس الحكاية لـ Paid و Net (بنقراها لو موجودة، مش شرط)
     - Acc.No. ممكن يكون رقم (72261234825) أو نص فيه «.0»
     - صفوف إجمالي المجموعات (اللي مفيهاش كود حساب) و«Grand Total» بتتخطى
       وبتتحسب: كل صف وليه سبب.
   ========================================================================= */
(function (root) {
  'use strict';

  var Codes = (typeof module !== 'undefined' && module.exports)
    ? require('./codes.js')
    : (root.AlfaCodes || null);

  var ACC_LABEL_RE = /acc\.?\s*no\.?/i;
  var GRAND_TOTAL_RE = /grand\s*total|الاجمالي|الإجمالي/i;

  function cellText(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'string') return v.replace(/\u00A0/g, ' ').trim();
    return String(v).trim();
  }

  function toAscii(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  /* '5,740.00' أو 5740 أو '(120.00)' أو '' → رقم، و null لو مش رقم */
  function toNumber(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = toAscii(v)
      .replace(/[,\s\u00A0\u066C]/g, '')
      .replace(/^\((.*)\)$/, '-$1');
    if (!s) return null;
    if (!/^[-+]?\d+(?:\.\d+)?$/.test(s)) return null;
    return parseFloat(s);
  }

  /* قراءة خلية Acc.No. بأمان: نص زي ما هو، ورقم من غير علامة علمية
     ومن غير .0، مع تعليم أي قيمة فقدت أرقامها (float مش آمن). */
  function readAccountCell(v) {
    if (v === null || v === undefined || v === '') return { digits: null, raw: '', problem: '' };
    if (typeof v === 'number') {
      if (!isFinite(v) || v <= 0) return { digits: null, raw: String(v), problem: 'رقم غير صالح' };
      if (!Number.isSafeInteger(v)) return { digits: null, raw: String(v), problem: 'رقم كبير فقد أرقام (float)' };
      if (Math.floor(v) !== v) return { digits: null, raw: String(v), problem: 'رقم فيه كسر' };
      return { digits: String(v), raw: String(v), problem: '' };
    }
    var raw = String(v).trim();
    var t = toAscii(raw).replace(/[,\s\u00A0]/g, '').replace(/\.0+$/, '');
    return { digits: t, raw: raw, problem: '' };
  }

  function isBlankRow(row) {
    if (!row) return true;
    for (var c = 0; c < row.length; c++) {
      if (cellText(row[c])) return false;
    }
    return true;
  }

  function colByLabel(row, re, from, to) {
    if (!row) return -1;
    var start = typeof from === 'number' ? from : 0;
    var end = typeof to === 'number' ? to : row.length - 1;
    for (var c = start; c <= end && c < row.length; c++) {
      if (re.test(cellText(row[c]))) return c;
    }
    return -1;
  }

  /* صف العنوان = أول صف فيه «Acc.No.» (بندور في أول 80 صف بس) */
  function findHeaderRow(rows) {
    var limit = Math.min(rows.length, 80);
    for (var r = 0; r < limit; r++) {
      var row = rows[r] || [];
      for (var c = 0; c < row.length; c++) {
        if (ACC_LABEL_RE.test(cellText(row[c]))) return r;
      }
    }
    return -1;
  }

  /* تحديد الأعمدة بالاسم. المجموعات (Total due / Paid / Net) ليها امتداد
     في صف العنوان، وأسماء الأعمدة الفرعية (Cash/Payer/Total) في الصف اللي بعده. */
  function locateColumns(rows, headerRow) {
    var head = rows[headerRow] || [];
    var sub = rows[headerRow + 1] || [];

    var cols = {
      accNo: colByLabel(head, ACC_LABEL_RE),
      patient: colByLabel(head, /patient\s*name|اسم\s*المريض/i),
      regDate: colByLabel(head, /reg\.?\s*date/i),
      contract: colByLabel(head, /^contract/i),
      branch: colByLabel(head, /^branch/i),
      totalDue: { cash: -1, payer: -1, total: -1 },
      paid: { cash: -1, payer: -1, total: -1 },
      net: { cash: -1, payer: -1, total: -1 }
    };

    var groups = [];
    for (var c = 0; c < head.length; c++) {
      var t = cellText(head[c]);
      if (/^total\s*due/i.test(t)) groups.push({ key: 'totalDue', col: c });
      else if (/^paid/i.test(t)) groups.push({ key: 'paid', col: c });
      else if (/^net/i.test(t)) groups.push({ key: 'net', col: c });
    }

    var lastCol = Math.max(head.length, sub.length) - 1;
    groups.forEach(function (g, i) {
      var end = (i + 1 < groups.length ? groups[i + 1].col : lastCol + 1) - 1;
      ['cash', 'payer', 'total'].forEach(function (k) {
        var re = new RegExp('^' + k + '\\b', 'i');
        var found = colByLabel(sub, re, g.col, end);
        if (found === -1) found = colByLabel(head, re, g.col, end);
        if (found !== -1) cols[g.key][k] = found;
      });
    });

    /* خطة بديلة لو التقرير مفيهوش صف أعمدة فرعية: Cash/Payer/Total ورا بعض */
    if (cols.totalDue.cash === -1 && cols.totalDue.payer === -1) {
      var due = colByLabel(head, /^total\s*due/i);
      if (due !== -1) {
        cols.totalDue.cash = due;
        cols.totalDue.payer = due + 1;
        cols.totalDue.total = due + 2;
      }
    }

    return cols;
  }

  /* لقطة من بلوك الفلاتر في أول الشيت: الفرع والتواريخ */
  function findLabelValue(rows, headerRow, labelRe) {
    var limit = Math.min(rows.length, headerRow < 0 ? 40 : headerRow);
    for (var r = 0; r < limit; r++) {
      var row = rows[r] || [];
      for (var c = 0; c < row.length; c++) {
        if (!labelRe.test(cellText(row[c]))) continue;
        for (var c2 = c + 1; c2 < Math.min(row.length, c + 6); c2++) {
          var v = cellText(row[c2]);
          if (v) return v;
        }
      }
    }
    return '';
  }

  /* '14/12/2026 00:00' أو 46370.34 → { text: '14/12/2026', iso: '2026-12-14' } */
  function toDay(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') return serialToDay(value);
    var s = toAscii(value).trim();
    var m = /(\d{1,4})\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(\d{1,4})/.exec(s);
    if (!m) return null;
    var g1 = m[1], g2 = m[2], g3 = m[3], y, mo, d;
    if (g1.length === 4) { y = +g1; mo = +g2; d = +g3; }
    else if (g3.length === 4) { d = +g1; mo = +g2; y = +g3; }
    else { d = +g1; mo = +g2; y = 2000 + +g3; }
    var day = makeDay(y, mo, d);
    if (!day) return null;
    return { text: pad2(d) + '/' + pad2(mo) + '/' + y, iso: day };
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function makeDay(y, m, d) {
    y = parseInt(y, 10); m = parseInt(m, 10); d = parseInt(d, 10);
    if (!(y >= 1990 && y <= 2100) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return y + '-' + pad2(m) + '-' + pad2(d);
  }

  /* رقم تاريخ إكسل → يوم (الأساس 1899-12-30) */
  function serialToDay(serial) {
    if (typeof serial !== 'number' || !isFinite(serial) || serial < 20000 || serial > 80000) return null;
    var ms = Math.round((serial - 25569) * 86400000);
    var dt = new Date(ms);
    if (isNaN(dt.getTime())) return null;
    var y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    return { text: pad2(d) + '/' + pad2(m) + '/' + y, iso: makeDay(y, m, d) };
  }

  /**
   * تحليل ورقة واحدة بعد ما تتحول لصفوف.
   * @param {Array<Array>} rows
   * @returns {object} تقرير كامل من غير أي اسم مريض (الأسماء مش بتتخزن في الناتج)
   */
  function parseSheetRows(rows, sheetName) {
    var out = {
      ok: false,
      error: '',
      sheet: sheetName || '',
      branch: '',
      dateFrom: null,
      dateTo: null,
      rows: [],                 // {accNo, cash, payer, total, day}
      codes: [],                // أكواد النقدي بعد استبعاد اللي ظهر آجل
      ajelCodes: [],
      stats: {
        detailRows: 0,
        uniqueCodes: 0,
        cashRows: 0,
        ajelRows: 0,
        cashCodes: 0,
        removedAsAjel: 0,
        zeroRows: 0,
        groupRows: 0,
        blankRows: 0,
        otherRows: 0,
        grandTotalRows: 0,
        duplicateCodes: 0
      },
      totals: { cash: 0, payer: 0, total: 0 },
      grandTotal: null,
      columns: null
    };

    var headerRow = findHeaderRow(rows);
    if (headerRow === -1) {
      out.error = 'مش لاقي صف العنوان اللي فيه «Acc.No.» في الملف ده.';
      return out;
    }
    out.headerRow = headerRow;

    var cols = locateColumns(rows, headerRow);
    out.columns = cols;
    if (cols.accNo === -1) {
      out.error = 'مش لاقي عمود «Acc.No.» في صف العنوان.';
      return out;
    }
    if (cols.totalDue.cash === -1 || cols.totalDue.payer === -1) {
      out.error = 'مش لاقي أعمدة «Total due» (Cash و Payer) في التقرير.';
      return out;
    }

    out.branch = findLabelValue(rows, headerRow, /^branch\s*:?\s*$/i) || findLabelValue(rows, headerRow, /^branch/i);
    var from = toDay(findLabelValue(rows, headerRow, /reg\.?\s*date\s*from/i));
    var to = toDay(findLabelValue(rows, headerRow, /reg\.?\s*date\s*to/i));
    out.dateFrom = from;
    out.dateTo = to;

    var seen = Object.create(null);
    var cashSeen = Object.create(null);
    var ajelSet = Object.create(null);
    var order = [];
    var dayMin = null, dayMax = null;
    /* صف عنوان المجموعة فيه اسم الجهة الدافعة في العمود الأول،
       زي «12723 نادي 6اكتوبر» — الرقم كود الجهة والاسم بعده. */
    var currentPayer = { id: '', name: '' };
    var payerRows = 0;
    var noPayerRows = 0;
    var groupIds = Object.create(null);
    var payerIdRows = 0;
    var headerLikeRows = 0;
    var invalidRows = 0;
    var invalidReasons = Object.create(null);
    var invalidSamples = [];

    /* الفترات المقبولة: الشهر الحالي والسابق (القاهرة) + فترة التقرير */
    var periods = Codes
      ? Codes.allowedPeriods({ from: out.dateFrom ? out.dateFrom.iso : null, to: out.dateTo ? out.dateTo.iso : null })
      : null;
    out.periods = periods;

    for (var r = headerRow + 2; r < rows.length; r++) {
      var row = rows[r] || [];

      if (isBlankRow(row)) { out.stats.blankRows++; continue; }

      /* صف الإجمالي العام */
      var head12 = [];
      for (var h = 0; h < Math.min(row.length, 14); h++) head12.push(cellText(row[h]));
      if (GRAND_TOTAL_RE.test(head12.join(' '))) {
        out.stats.grandTotalRows++;
        out.grandTotal = {
          cash: toNumber(row[cols.totalDue.cash]),
          payer: toNumber(row[cols.totalDue.payer]),
          total: toNumber(row[cols.totalDue.total])
        };
        continue;
      }

      var accCell = readAccountCell(row[cols.accNo]);
      var accText = cellText(row[cols.accNo]);
      /* الخلية دي كود حساب فعلاً؟ لازم تكون أرقام (أو أرقام بفواصل).
         لو فيها كلام (اسم جهة/عقد) يبقى صف عنوان مجموعة مش كود غلط. */
      var looksLikeAccount = /^[\d\s\-_.\/,]+$/.test(accText) && /\d/.test(accText);
      var acc = null;
      var accParsed = null;

      if (accCell.digits && looksLikeAccount) {
        /* كود جهة/قائمة أسعار ظهر في عمود الحساب؟ مش تحويل — بيتشال */
        if (groupIds[accCell.digits]) {
          out.stats.payerIdRows = (out.stats.payerIdRows || 0) + 1;
          payerIdRows++;
          continue;
        }
        accParsed = Codes ? Codes.parseTransferCode(accCell.digits, { periods: periods }) : { ok: true, digits: accCell.digits };
        if (accParsed.ok) {
          acc = accParsed.digits;
        } else {
          invalidRows++;
          var why = accCell.problem || accParsed.reason;
          invalidReasons[why] = (invalidReasons[why] || 0) + 1;
          if (invalidSamples.length < 10) invalidSamples.push({ raw: accCell.raw, reason: why });
          continue;
        }
      }

      if (!acc) {
        /* صف عنوان مجموعة (اسم جهة/عقد) أو صف إجماليها — مفيهوش كود حساب */
        var hasText = false;
        for (var t = 0; t < Math.min(row.length, 10); t++) {
          if (cellText(row[t])) { hasText = true; break; }
        }
        if (hasText) {
          out.stats.groupRows++;
          var gt = '';
          for (var tc = 0; tc < Math.min(row.length, 6); tc++) {
            if (cellText(row[tc])) { gt = cellText(row[tc]); break; }
          }
          if (gt) {
            currentPayer = splitPayer(gt);
            if (currentPayer.id) groupIds[currentPayer.id] = true;
          }
        } else {
          out.stats.otherRows++;
        }
        continue;
      }

      /* كود جهة/قائمة أسعار ظهر في عمود الحساب؟ مش تحويل — بيتشال */
      if (groupIds[acc]) {
        out.stats.payerIdRows = (out.stats.payerIdRows || 0) + 1;
        payerIdRows++;
        continue;
      }

      var cash = toNumber(row[cols.totalDue.cash]);
      var payer = toNumber(row[cols.totalDue.payer]);
      var total = toNumber(row[cols.totalDue.total]);
      if (cash === null && payer === null && total === null) {
        out.stats.otherRows++;
        continue;
      }
      cash = cash || 0;
      payer = payer || 0;
      if (total === null) total = cash + payer;

      var day = cols.regDate !== -1 ? serialToDay(toNumber(row[cols.regDate])) : null;

      /* الاسم والتعاقد من أعمدة الصف، والشركة (الجهة الدافعة) من عنوان
         المجموعة اللي فوقه. كله محلي ومش بيخرج من الجهاز. */
      var patientName = cols.patient !== -1 ? cellText(row[cols.patient]) : '';
      var contractText = cols.contract !== -1 ? cellText(row[cols.contract]) : '';
      /* صف فيه كود ومبالغ بس مفيهوش اسم مريض ولا تاريخ تسجيل = صف
         عنوان/إجمالي جهة اتقرا بالغلط كصف تحويل — بيتشال */
      if (!patientName && !day) {
        out.stats.headerLikeRows = (out.stats.headerLikeRows || 0) + 1;
        headerLikeRows++;
        continue;
      }

      out.stats.detailRows++;
      out.totals.cash += cash;
      out.totals.payer += payer;
      out.totals.total += total;

      if (day) {
        if (!dayMin || day.iso < dayMin.iso) dayMin = day;
        if (!dayMax || day.iso > dayMax.iso) dayMax = day;
      }

      var payerName = currentPayer.name;
      var payerId = currentPayer.id;
      if (payerName || payerId) payerRows++; else noPayerRows++;

      /* v139-تجريبي: كود ليه نقدي وآجل مع بعض — النقدي بيتحول للآجل */
      out.rows.push({
        accNo: acc,
        cash: cash,
        payer: payer,            // المبلغ الآجل
        total: total,
        day: day ? day.iso : null,
        formatted: accParsed && accParsed.formatted ? accParsed.formatted : acc,
        branchName: accParsed && accParsed.branchName ? accParsed.branchName : '',
        name: patientName,
        contract: contractText,
        payerName: payerName,
        payerId: payerId
      });

      if (!seen[acc]) { seen[acc] = 0; order.push(acc); }
      seen[acc]++;

      if (total === 0 && cash === 0 && payer === 0) {
        out.stats.zeroRows++;
        continue;
      }

      if (payer === 0) {
        out.stats.cashRows++;
        if (!cashSeen[acc]) { cashSeen[acc] = true; }
      } else {
        out.stats.ajelRows++;
        ajelSet[acc] = true;
      }
    }

    /* نفس قاعدة النسخة 1.3: الكود اللي ظهر آجل في أي سطر بيتشال من النقدي */
    out.codes = order.filter(function (code) {
      if (!cashSeen[code]) return false;
      if (ajelSet[code]) { out.stats.removedAsAjel++; return false; }
      return true;
    });
    out.ajelCodes = order.filter(function (code) { return !!ajelSet[code]; });

    /* v140 — دمج بالكود لوحده. لو الكود له أي سطر آجل: بياناته من سطور الآجل بس، والنقدي بيتشال خالص */
    (function mergeByCode() {
      var hasAjel = Object.create(null);
      for (var hi = 0; hi < out.rows.length; hi++) {
        if (Number(out.rows[hi].payer || 0) > 0) hasAjel[String(out.rows[hi].accNo || "")] = true;
      }
      var merged = [];
      var byAcc = Object.create(null);
      for (var mi = 0; mi < out.rows.length; mi++) {
        var mr = out.rows[mi];
        var key = String(mr.accNo || "");
        if (!key) { merged.push(mr); continue; }
        var ajelOnly = !!hasAjel[key];
        if (ajelOnly && !(Number(mr.payer || 0) > 0)) continue;   /* سطر نقدي لكود له آجل: بيتشال بالكامل */
        if (!byAcc[key]) {
          byAcc[key] = Object.assign({}, mr, { cash: 0, payer: 0, total: 0, rowCount: 0, _sigs: Object.create(null) });
          merged.push(byAcc[key]);
        }
        var m = byAcc[key];
        var sig = [mr.cash, mr.payer, mr.total, mr.day, mr.contract, mr.payerId].join("|");
        if (m._sigs[sig]) continue;   /* سطر متطابق تمامًا: مرة واحدة */
        m._sigs[sig] = 1;
        m.cash += ajelOnly ? 0 : Number(mr.cash || 0);
        m.payer += Number(mr.payer || 0);
        m.rowCount += 1;
      }
      for (var mj = 0; mj < merged.length; mj++) {
        var mm = merged[mj];
        if (mm._sigs) {
          mm.cash = round2(mm.cash);
          mm.payer = round2(mm.payer);
          mm.total = round2(mm.cash + mm.payer);
          delete mm._sigs;
        }
      }
      out.rows = merged;
    })();

    /* معلومات كل كود: الاسم والشركة (من أول سطر ظهر فيه) */
    out.byCode = Object.create(null);
    for (var ri = 0; ri < out.rows.length; ri++) {
      var rr = out.rows[ri];
      if (!out.byCode[rr.accNo]) {
        out.byCode[rr.accNo] = {
          name: rr.name || '',
          payer: rr.payerName || '',
          payerId: rr.payerId || '',
          contract: rr.contract || '',
          formatted: rr.formatted || rr.accNo,
          branchName: rr.branchName || ''
        };
      }
    }
    out.stats.rowsWithPayer = payerRows;
    out.stats.rowsWithoutPayer = noPayerRows;
    out.stats.payerIdRows = payerIdRows;
    out.stats.headerLikeRows = headerLikeRows;
    out.stats.invalidCodeRows = invalidRows;
    out.invalidReasons = invalidReasons;
    out.invalidSamples = invalidSamples;

    out.stats.uniqueCodes = order.length;
    out.stats.cashCodes = out.codes.length;
    out.stats.duplicateCodes = order.filter(function (c) { return seen[c] > 1; }).length;

    out.totals.cash = round2(out.totals.cash);
    out.totals.payer = round2(out.totals.payer);
    out.totals.total = round2(out.totals.total);
    out.dayMin = dayMin;
    out.dayMax = dayMax;

    /* مطابقة الإجمالي: الفرق بيتحسب، والقرار للمراجع */
    if (out.grandTotal) {
      out.grandDiff = {
        cash: round2(out.totals.cash - (out.grandTotal.cash || 0)),
        payer: round2(out.totals.payer - (out.grandTotal.payer || 0)),
        total: round2(out.totals.total - (out.grandTotal.total || 0))
      };
      out.grandMatches = out.grandDiff.cash === 0 && out.grandDiff.payer === 0 && out.grandDiff.total === 0;
    }

    out.ok = true;
    return out;
  }

  /* «12723 نادي 6اكتوبر» → { id: '12723', name: 'نادي 6اكتوبر' }.
     لو مفيش رقم في الأول، النص كله هو الاسم. */
  function splitPayer(text) {
    var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    var m = /^(\d{2,8})\s*[-–:]?\s*(.+)$/.exec(t);
    if (m && m[2]) return { id: m[1], name: m[2].trim() };
    if (m && !m[2]) return { id: m[1], name: t };
    return { id: '', name: t };
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  /**
   * قراءة ملف التقرير نفسه.
   * @param {ArrayBuffer|Uint8Array} data
   * @param {object} lib مكتبة SheetJS (بنداء مباشر، مش من النت)
   * @returns {object} نفس شكل parseSheetRows + {sheet, sheetsTried}
   */
  function readReport(data, lib) {
    var XLSX = lib || root.XLSX;
    if (!XLSX || typeof XLSX.read !== 'function') {
      return { ok: false, error: 'مكتبة قراءة ملفات إكسل مش محمّلة.' };
    }

    var wb;
    try {
      wb = XLSX.read(data instanceof Uint8Array ? data : new Uint8Array(data), {
        type: 'array',
        cellDates: false,
        cellNF: false,
        cellText: false
      });
    } catch (e) {
      return { ok: false, error: 'مش قادر أفتح الملف: ' + (e && e.message ? e.message : String(e)) };
    }

    var tried = [];
    for (var i = 0; i < wb.SheetNames.length; i++) {
      var name = wb.SheetNames[i];
      var rows;
      try {
        rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '', blankrows: true });
      } catch (e) {
        tried.push(name + ' (فشلت القراءة)');
        continue;
      }
      tried.push(name);
      if (findHeaderRow(rows) === -1) continue;

      var parsed = parseSheetRows(rows, name);
      parsed.sheetsTried = tried;
      return parsed;
    }

    return {
      ok: false,
      error: 'مفيش ورقة في الملف فيها صف عنوان «Acc.No.». اتجرّب: ' + (tried.join(' · ') || 'مفيش أوراق'),
      sheetsTried: tried
    };
  }

  var api = {
    readReport: readReport,
    parseSheetRows: parseSheetRows,
    findHeaderRow: findHeaderRow,
    locateColumns: locateColumns,
    readAccountCell: readAccountCell,
    splitPayer: splitPayer,
    toNumber: toNumber,
    toDay: toDay,
    serialToDay: serialToDay
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AlfaReport = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
;
/* ===== app.js part 4 (from inline <script> #4) ===== */
/* نسخة مولّدة من v139 — ماتعدّلش هنا، عدّل في المصدر */
/* =========================================================================
   core.js — قلب الأداة، من غير أي حاجة خاصة بالإضافة.

   الملف ده مكتوب بحيث يشتغل زي ما هو في:
     - الإضافة (popup.html) عن طريق <script src="core.js">
     - أي صفحة ويب عادية (زي شاشة جوه تطبيق التحويلات) بنفس الطريقة
     - اختبارات Node عن طريق require()

   كل الدوال هنا بتاخد بيانات وترجّع بيانات: مفيش DOM، مفيش chrome.*،
   مفيش أي تخزين. الفولدر بيتاخد كـ FileSystemDirectoryHandle — وهو نفس
   النوع اللي بترجّعه showDirectoryPicker في أي صفحة، فالنقل لصفحة تانية
   بيبقى نسخ الملف ده + واجهة.
   ========================================================================= */
(function (root) {
  'use strict';

  /* ---------------------------------------------------------------
     1) الفروع — إعداد واحد بس.
     النسخة القديمة كان فيها الجدول ده مكتوب مرتين (مرة في الـ popup
     ومرة في كود اللوحة المحقونة)، وأي تعديل كان لازم يتعمل في الاتنين.
     --------------------------------------------------------------- */
  var BRANCHES = {
    '197': 'الشروق - تيراس مول',
    '62': 'حدائق الأهرام - جاردينيا',
    '17': 'المعادى - الكورنيش',
    '54': 'جسر السويس - نادى الشمس',
    '32': 'العباسية',
    '82': 'الطيران',
    '216': 'الاسماعيلية - شبين',
    '280': 'زهراء المعادى - 50',
    '259': 'الشروق - بانوراما مول',
    '191': 'باب الشعرية',
    '276': 'دمياط الجديدة',
    '228': 'حدائق حلوان',
    '263': 'السنبلاوين',
    '116': 'ناهيا',
    '153': 'تريومف',
    '8': 'فيصل 1 - كلية التربية الرياضية',
    '188': 'مستشفى الكلى والمسالك اكتوبر',
    '200': 'الدقى - المغربي',
    '102': 'الرحاب - كورنر مول',
    '206': 'مصدق 2',
    '147': 'الهضبة الوسطى',
    '192': 'اجورا'
  };

  /* الامتدادات المقبولة للصور/المستندات */
  var SUPPORTED_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];

  /* ---------------------------------------------------------------
     2) أرقام تواريخ إكسل.
     النسخة القديمة كان فيها شرط مكتوب بالرقم: أي مبلغ أول بين 44000
     و 49999 بيتشال من غير ما حد يعرف ليه، وكان هيغلط أول ما يجي مبلغ
     حقيقي في المدى ده. هنا بقى في نطاق معلن ومعروف (أرقام تواريخ إكسل
     من 1954 لحد 2119 تقريبًا)، وبيتطبّق بشرطين: الرقم صحيح من غير
     كسر عشري، وفيه أكتر من عمودين مبالغ — وبيتحسب ويتقال للمراجع
     اتشال كام عمود تاريخ، مش بيتشال في السر.
     --------------------------------------------------------------- */
  var EXCEL_SERIAL_MIN = 20000;
  var EXCEL_SERIAL_MAX = 80000;

  var ACCOUNT_RE = /^\d{8,12}$/;
  var NUMBER_RE = /^[-+]?\d+(?:\.\d+)?$/;

  /* أرقام عربية-هندية (٠١٢…) وفارسية (۰۱۲…) تتحول لأرقام إنجليزي */
  function toAsciiDigits(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  /* أطول بادئة أولًا، عشان '82' تسبق '8' */
  var BRANCH_KEYS = Object.keys(BRANCHES).sort(function (a, b) { return b.length - a.length; });

  /* كود الفرع = أطول بادئة معروفة في رقم الحساب، وإلا أول 3 أرقام */
  function getBranchCode(accNo) {
    var s = toAsciiDigits(accNo).trim();
    for (var i = 0; i < BRANCH_KEYS.length; i++) {
      var k = BRANCH_KEYS[i];
      if (s.slice(0, k.length) === k) return k;
    }
    return s.slice(0, 3);
  }

  function getBranchName(accNo) {
    return BRANCHES[getBranchCode(accNo)] || 'فروع أخرى';
  }

  /* ---------------------------------------------------------------
     3) قراءة بيانات LDM الملصوقة واستخراج أكواد النقدي (المسار البديل).

     النسخة 1.3 كان فيها غلطتين خلّوا آجل يتقري نقدي والعكس:

     (أ) عمود «Reg Date» لما بيتلصق من إكسل بيجي رقم زي 46370.58.
         النسخة 1.3 كانت بتشيل الرقم ده بس لو كان صحيح من غير كسور،
         فكان بيفضل في قايمة المبالغ ويقعد في الأول، و«المستحق على
         العميل» كان بياخد عمود Cash بدل عمود Payer. النتيجة: أي سطر
         فيه Cash أو Payer بيتقلب، والنقدي الصافي بيتحسب آجل.

     (ب) أي سطر فيه كلمة «قائمة» كان بيتخطى كأنه عنوان — وبعض أسماء
         الجهات في التقرير فيها «قائم»، فكانت صفوف حقيقية بتضيع.

     الحل هنا:
       - بنقرا كل السطور الأول، وبنشوف عمود المبلغ الأول: لو معظم
         السطور (نصهم أو أكتر) قيمته بين 20000 و 80000 يبقى ده عمود
         تاريخ (أرقام تواريخ إكسل)، وبيتشال. القرار مبني على العمود
         كله مش على سطر واحد، وبيتعرض للمستخدم في الواجهة.
       - الخلية اللي شكلها تاريخ مكتوب (14/12/2026 13:50) بتتشال برضه.
       - بعد كده: Cash = أول عمود مبالغ، Payer = تاني عمود.
       - سطر «قائمة الحالات» بيتخطى لأنه مفيهوش كود حساب، مش بكلمة.
     --------------------------------------------------------------- */

  var DATE_TEXT_RE = /^(\d{1,4})\s*[-\/.](\d{1,2})\s*[-\/.](\d{1,4})(\s+|T)?(\d{1,2}:\d{2}(:\d{2})?)?$/;

  function looksLikeDateText(v) {
    return DATE_TEXT_RE.test(String(v == null ? '' : v).trim());
  }

  function looksLikeDateSerial(value) {
    return typeof value === 'number' && isFinite(value) &&
      value >= EXCEL_SERIAL_MIN && value <= EXCEL_SERIAL_MAX;
  }

  function parseLdmText(text) {
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var hasTab = src.indexOf('\t') !== -1;

    var out = {
      branchesData: {},          // {اسم الفرع: [أكواد]}
      cashCodes: [],             // كل أكواد النقدي بالترتيب
      cashTotal: 0,
      usedTabs: hasTab,
      layout: {                  // إيه الأعمدة اللي اتستخدمت فعلًا
        dateColumn: 'none',      // 'none' | 'serial' | 'text'
        cashIndex: 0,            // ترتيب عمود Cash بين المبالغ (0 = الأول)
        payerIndex: 1,           // ترتيب عمود Payer
        confidence: 0,           // نسبة السطور اللي أكدت وجود عمود التاريخ
        warning: ''
      },
      stats: {
        totalLines: 0,           // سطور فيها محتوى
        blank: 0,
        header: 0,               // سطور عنوان/قائمة
        parsed: 0,               // سطور اتقرأ منها كود + مبالغ
        cash: 0,                 // سطور نقدي
        ajel: 0,                 // سطور آجل
        zero: 0,                 // سطور مستحقها صفر
        removedAsAjel: 0,        // أكواد نقدي اتشالت لأنها ظهرت آجل برضه
        dateSerialDropped: 0,    // سطور اتشال منها عمود تاريخ رقمي
        dateTextDropped: 0,      // سطور اتشال منها تاريخ مكتوب
        skipped: 0               // سطور متقرأتش
      },
      skipReasons: {},           // {السبب: العدد}
      skipSamples: []            // أول 15 سطر متخطى مع السبب
    };

    var ajelSet = Object.create(null);
    var seenCash = Object.create(null);

    function skip(reason, lineNo, raw) {
      out.stats.skipped++;
      out.skipReasons[reason] = (out.skipReasons[reason] || 0) + 1;
      if (out.skipSamples.length < 15) {
        out.skipSamples.push({ line: lineNo, reason: reason, preview: String(raw).slice(0, 90) });
      }
    }

    var lines = src.split('\n');

    /* ---------- المرور الأول: نقرا السطور ونشوف شكل عمود المبلغ الأول ---------- */
    var parsedRows = [];
    var firstAmountSeen = 0;
    var firstAmountDateLike = 0;

    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      var lineNo = i + 1;

      if (!raw.trim()) { out.stats.blank++; continue; }
      out.stats.totalLines++;

      var cols = raw.split(hasTab ? '\t' : /\s{2,}/);

      /* كود الحساب: أول عمود 8 إلى 12 رقم */
      var accNo = null, accIdx = -1;
      for (var c = 0; c < cols.length; c++) {
        var v = toAsciiDigits(cols[c]).trim();
        if (ACCOUNT_RE.test(v)) { accNo = v; accIdx = c; break; }
      }
      if (!accNo) {
        /* سطر عنوان أو اسم جهة أو إجمالي — مفيهوش كود حساب */
        if (/قائم/.test(raw) || /حالات|تقرير|report/i.test(raw)) out.stats.header++;
        skip('مفيش كود حساب (8 إلى 12 رقم) في السطر', lineNo, raw);
        continue;
      }

      /* المبالغ: أي عمود رقمي بعد كود الحساب، بعد شيل الفواصل.
         ولو أول خلية بعد الكود تاريخ مكتوب، بنعلّم عليها. */
      var amounts = [];
      var firstCellIsDateText = false;
      var firstNonEmptyAfterAcc = true;

      for (var c2 = accIdx + 1; c2 < cols.length; c2++) {
        var cell = toAsciiDigits(cols[c2]).trim();
        if (!cell) continue;

        if (firstNonEmptyAfterAcc && looksLikeDateText(cell)) {
          firstCellIsDateText = true;
          firstNonEmptyAfterAcc = false;
          continue;
        }
        firstNonEmptyAfterAcc = false;

        var cleaned = cell.replace(/[,\s\u00A0\u066C]/g, '');
        if (!cleaned || !NUMBER_RE.test(cleaned)) continue;
        amounts.push({ text: cleaned, value: parseFloat(cleaned) });
      }

      if (amounts.length) {
        firstAmountSeen++;
        if (looksLikeDateSerial(amounts[0].value)) firstAmountDateLike++;
      }

      parsedRows.push({
        lineNo: lineNo,
        raw: raw,
        accNo: accNo,
        amounts: amounts,
        firstCellIsDateText: firstCellIsDateText
      });
    }

    /* ---------- قرار: فيه عمود تاريخ رقمي في الأول؟ ---------- */
    var ratio = firstAmountSeen ? firstAmountDateLike / firstAmountSeen : 0;
    var hasSerialDateColumn = firstAmountSeen >= 2 && ratio >= 0.5;
    var hasTextDateColumn = parsedRows.some(function (r) { return r.firstCellIsDateText; });

    out.layout.confidence = Math.round(ratio * 100) / 100;
    if (hasSerialDateColumn) out.layout.dateColumn = 'serial';
    else if (hasTextDateColumn) out.layout.dateColumn = 'text';

    if (hasSerialDateColumn) {
      out.layout.cashIndex = 1;
      out.layout.payerIndex = 2;
    } else {
      out.layout.cashIndex = 0;
      out.layout.payerIndex = 1;
    }

    if (firstAmountSeen < 2 && firstAmountDateLike >= 1) {
      out.layout.warning = 'سطر واحد بس فيه رقم في مدى تواريخ إكسل — مش قادر أتأكد إنه عمود تاريخ. ' +
        'استخدم ملف التقرير لو النقدي والآجل مقلوبين.';
    } else if (ratio > 0 && ratio < 0.5) {
      out.layout.warning = 'فيه سطور أول مبلغ فيها بين 20000 و 80000 (شكل تاريخ إكسل) بس مش أغلبها، ' +
        'فالأداة ما شالتش عمود تاريخ. لو النقدي والآجل طالعين مقلوبين، استخدم ملف التقرير بدل اللصق.';
    }

    /* ---------- المرور التاني: تصنيف كل سطر ---------- */
    for (var p = 0; p < parsedRows.length; p++) {
      var row = parsedRows[p];
      var amounts2 = row.amounts.slice();

      if (row.firstCellIsDateText) out.stats.dateTextDropped++;

      if (hasSerialDateColumn && amounts2.length && looksLikeDateSerial(amounts2[0].value)) {
        amounts2.shift();
        out.stats.dateSerialDropped++;
      }

      if (amounts2.length === 0) { skip('مفيش مبالغ بعد كود الحساب', row.lineNo, row.raw); continue; }
      if (amounts2.length < 2) { skip('عمود مبالغ واحد بس بعد الكود (محتاج عمودين)', row.lineNo, row.raw); continue; }

      out.stats.parsed++;

      /* بعد ما عمود التاريخ (لو موجود) اتشال، Cash أول عمود و Payer تاني */
      var cash = amounts2[0];
      var payer = amounts2[1];
      if (!cash || !payer) {
        skip('مفيش عمود Cash و Payer في السطر', row.lineNo, row.raw);
        continue;
      }

      if (cash.value === 0 && payer.value === 0) {
        out.stats.zero++;
        continue;
      }

      /* Payer صفر = نقدي، أي مبلغ في Payer = آجل (حتى لو جزء منه نقدي) */
      if (payer.value === 0) {
        out.stats.cash++;
        if (seenCash[row.accNo]) continue;
        seenCash[row.accNo] = true;
        out.cashCodes.push(row.accNo);
      } else {
        out.stats.ajel++;
        ajelSet[row.accNo] = true;
      }
    }

    /* استبعاد أي كود ظهر آجل في سطر تاني، وتجميع الباقي على الفروع */
    for (var k = 0; k < out.cashCodes.length; k++) {
      var code = out.cashCodes[k];
      if (ajelSet[code]) { out.stats.removedAsAjel++; continue; }
      var branch = getBranchName(code);
      if (!out.branchesData[branch]) out.branchesData[branch] = [];
      out.branchesData[branch].push(code);
      out.cashTotal++;
    }

    return out;
  }

  /* ---------------------------------------------------------------
     4) فولدر الصور: قراءة أسماء الملفات (بما فيها الفولدرات الفرعية)
     --------------------------------------------------------------- */
  function fileExt(name) {
    var m = /\.([^.]+)$/.exec(String(name));
    return m ? m[1].toLowerCase() : '';
  }

  function isSupportedFile(name) {
    return SUPPORTED_EXTS.indexOf(fileExt(name)) !== -1;
  }

  /* v167 — المستندات الحقيقية في فولدره اسمها «R 252612128357» من غير امتداد
     خالص، ففلتر الامتداد كان بيرمي كل الملفات. المطلوب بقى: أي ملف اسمه فيه
     أرقام بيتقرا، والنوع بيتحدد من محتواه وقت الفتح (sniff)، مش من الاسم. */
  function hasDigitsInName(name) {
    return /\d/.test(toAsciiDigits(String(name == null ? '' : name)));
  }
  function hasExtension(name) {
    return /\.([^.]+)$/.test(String(name == null ? '' : name));
  }

  function isPdfName(name) {
    return fileExt(name) === 'pdf';
  }

  /**
   * يمشي على الفولدر وكل الفولدرات اللي جواه ويرجّع الملفات المدعومة.
   * @param {FileSystemDirectoryHandle} dirHandle
   * @param {{onProgress?: function(number):void, shouldStop?: function():boolean}} [opts]
   * @returns {Promise<{files: Array, unsupported: number, dirs: number, errors: Array, stopped: boolean}>}
   */
  async function scanDirectory(dirHandle, opts) {
    opts = opts || {};
    var onProgress = opts.onProgress || null;
    var shouldStop = opts.shouldStop || null;

    var files = [];
    var unsupported = 0;
    var noDigitSamples = [];
    var noExt = 0;
    var shortDigits = 0;
    var dirs = 0;
    var errors = [];
    var stack = [{ handle: dirHandle, path: '' }];

    while (stack.length) {
      var cur = stack.pop();
      try {
        for await (var entry of cur.handle.values()) {
          if (shouldStop && shouldStop()) {
            return { files: files, unsupported: unsupported, dirs: dirs, errors: errors, stopped: true };
          }
          if (entry.kind === 'directory') {
            dirs++;
            stack.push({ handle: entry, path: cur.path + entry.name + '/' });
            continue;
          }
          /* v167 — مفيش فلتر امتداد: أي اسم فيه أرقام بيتقرا */
          if (hasDigitsInName(entry.name)) {
            if (!hasExtension(entry.name)) noExt++;
            /* أرقام أقل من 6 مش ممكن تطابق أي كود — بنعدّها ونقولها */
            if (toAsciiDigits(String(entry.name || '')).replace(/[^0-9]/g, '').length < 6) shortDigits++;
            files.push({ name: entry.name, path: cur.path + entry.name, handle: entry });
            if (onProgress && files.length % 200 === 0) {
              onProgress(files.length);
              /* نفسح للمتصفح يرسم، عشان فولدر فيه آلاف الملفات ميجمدش الصفحة */
              await new Promise(function (r) { setTimeout(r, 0); });
            }
          } else {
            unsupported++;
            if (noDigitSamples.length < 6) noDigitSamples.push(String(entry.name || ''));
          }
        }
      } catch (e) {
        errors.push({ dir: cur.path || '.', message: (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e)) });
      }
    }

    files.sort(function (a, b) { return a.path < b.path ? -1 : a.path > b.path ? 1 : 0; });
    return { files: files, unsupported: unsupported, noDigitSamples: noDigitSamples, noExt: noExt, shortDigits: shortDigits, dirs: dirs, errors: errors, stopped: false };
  }

  /* ---------------------------------------------------------------
     5) المطابقة: الكود موجود لو ظهر في اسم الملف كرقم كامل.
     مش جزء من رقم أطول: كود 12345678 مش بيتطابق مع ملف اسمه
     123456789.jpg. بنعمل ده بفهرسة كل مجموعات الأرقام في الأسماء،
     فالبحث بيبقى O(1) للكود الواحد مهما كان عدد الملفات.
     --------------------------------------------------------------- */
  function buildFileIndex(files) {
    var index = new Map();
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var base = String(f.name).replace(/\.[^.]+$/, '');
      var runs = base.match(/\d+/g);
      if (!runs) continue;
      for (var r = 0; r < runs.length; r++) {
        var arr = index.get(runs[r]);
        if (!arr) { arr = []; index.set(runs[r], arr); }
        arr.push(f);
      }
    }
    return index;
  }

  /**
   * @param {string[]} codes
   * @param {Map<string, Array>} index ناتج buildFileIndex
   * @returns {{present: Array<{code:string, files:Array}>, missing: string[]}}
   */
  function matchCodes(codes, index) {
    var present = [], missing = [];
    for (var i = 0; i < codes.length; i++) {
      var files = index.get(codes[i]);
      if (files && files.length) present.push({ code: codes[i], files: files });
      else missing.push(codes[i]);
    }
    return { present: present, missing: missing };
  }

  /* ---------------------------------------------------------------
     6) تنظيم الفولدرات: فولدر رئيسي → فولدر لكل فرع → فولدر لكل يوم.
     كل الدوال دي بتشتغل على الأسماء بس (نصوص)، فتنفع تتجرّب من غير
     متصفح، وبتتستخدم جوه أي صفحة.
     --------------------------------------------------------------- */

  var AR_DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g;

  /* توحيد العربي: نشيل التشكيل والتطويل، ونوحّد الألف والياء والتاء المربوطة،
     عشان «الأهرام» و«الاهرام» و«الاهرام» يتطابقوا. */
  function normalizeArabic(s) {
    return toAsciiDigits(String(s == null ? '' : s))
      .replace(AR_DIACRITICS, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0626/g, '\u064A')
      .replace(/[\u200E\u200F\u202A-\u202E]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /* هل الرقم موجود كرقم كامل جوه النص؟ 197 موجود في «فرع 197» ومش موجود
     في «1975» ولا «1197». */
  function wholeNumberIn(text, number) {
    var code = String(number == null ? '' : number).trim();
    if (!code) return false;
    var s = toAsciiDigits(text);
    var re = new RegExp('(^|[^0-9])' + code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^0-9]|$)');
    return re.test(s);
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function makeDay(y, m, d) {
    y = parseInt(y, 10); m = parseInt(m, 10); d = parseInt(d, 10);
    if (!(y >= 1990 && y <= 2100)) return null;
    if (!(m >= 1 && m <= 12)) return null;
    if (!(d >= 1 && d <= 31)) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return y + '-' + pad2(m) + '-' + pad2(d);
  }

  /*
   * تاريخ اليوم من اسم فولدر، بأي شكل متعارف عليه:
   *   2026-12-14 · 2026_12_14 · 2026.12.14 · 14-12-2026 · 14_12_2026
   *   14.12.2026 · 14-12-26 · 20261214 · ولو حواليهم كلام زي «يوم 14-12-2026»
   * بيرجّع 'YYYY-MM-DD' أو null.
   */
  function detectDateInName(name) {
    var s = toAsciiDigits(String(name == null ? '' : name));
    var m, day;

    /* yyyy-mm-dd */
    m = /(19\d{2}|20\d{2})\s*[-_.\/]\s*(\d{1,2})\s*[-_.\/]\s*(\d{1,2})(?!\d)/.exec(s);
    if (m) { day = makeDay(m[1], m[2], m[3]); if (day) return day; }

    /* dd-mm-yyyy */
    m = /(\d{1,2})\s*[-_.\/]\s*(\d{1,2})\s*[-_.\/]\s*(19\d{2}|20\d{2})(?!\d)/.exec(s);
    if (m) { day = makeDay(m[3], m[2], m[1]); if (day) return day; }

    /* dd-mm-yy */
    m = /(\d{1,2})\s*[-_.\/]\s*(\d{1,2})\s*[-_.\/]\s*(\d{2})(?!\d)/.exec(s);
    if (m) { day = makeDay(2000 + parseInt(m[3], 10), m[2], m[1]); if (day) return day; }

    /* yyyymmdd */
    m = /(19\d{2}|20\d{2})(\d{2})(\d{2})/.exec(s);
    if (m) {
      var before = m.index > 0 ? s.charAt(m.index - 1) : '';
      var after = s.charAt(m.index + m[0].length);
      if (!/\d/.test(before) && !/\d/.test(after)) {
        day = makeDay(m[1], m[2], m[3]);
        if (day) return day;
      }
    }

    return null;
  }

  /* كلمات مش بتفرّق فرع عن فرع */
  var BRANCH_STOPWORDS = ['فرع', 'الفرع', 'مركز', 'مركز', 'عياده', 'معمل', 'معامل', 'و', 'branch', 'center', 'centre', 'lab'];

  function labelTokens(label) {
    return normalizeArabic(label)
      .split(/[^0-9a-z\u0600-\u06FF]+/)
      .filter(function (t) {
        if (!t) return false;
        if (t.length < 3) return false;
        return BRANCH_STOPWORDS.indexOf(t) === -1;
      });
  }

  /**
   * تقييم احتمال إن فولدر اسمه folderName هو فولدر الفرع.
   * info: { code: '197', label: 'الشروق - تيراس مول' }
   * بيرجّع رقم: 0 معناها مفيش أي دليل، و200 معناها الاسم مطابق تمامًا.
   */
  function branchFolderScore(folderName, info) {
    info = info || {};
    var nf = normalizeArabic(folderName);
    if (!nf) return 0;

    var score = 0;
    var label = info.label ? normalizeArabic(info.label) : '';

    if (label && nf === label) score += 200;

    if (info.code && wholeNumberIn(folderName, info.code)) {
      /* كود طويل أدق من قصير: 197 أوضح من 8 */
      score += 60 + Math.min(String(info.code).length, 4) * 10;
    }

    var tokens = labelTokens(info.label || '');
    if (tokens.length) {
      var hit = 0;
      for (var i = 0; i < tokens.length; i++) {
        if (nf.indexOf(tokens[i]) !== -1) hit++;
      }
      score += Math.round(90 * hit / tokens.length);
    }

    return score;
  }

  /**
   * اختيار فولدر الفرع من قايمة أسماء فولدرات.
   * بيرجّع { best, score, candidates, confident }
   * confident = فيه مرشح واضح (أعلى من حد أدنى ومش متعادل مع غيره).
   */
  function pickBranchFolder(folderNames, info, minScore) {
    var min = typeof minScore === 'number' ? minScore : 40;
    var candidates = (folderNames || []).map(function (name) {
      return { name: name, score: branchFolderScore(name, info) };
    }).sort(function (a, b) { return b.score - a.score; });

    var best = candidates.length ? candidates[0] : null;
    var tie = !!(candidates[1] && best && candidates[1].score === best.score && best.score >= min);
    var confident = !!(best && best.score >= min && !tie);

    return {
      best: confident ? best.name : null,
      score: best ? best.score : 0,
      confident: confident,
      candidates: candidates
    };
  }

  /* فولدرات الأيام جوه فولدر الفرع: مرتبة من الأحدث للأقدم */
  function dayFolders(folderNames) {
    var out = [];
    (folderNames || []).forEach(function (name) {
      var day = detectDateInName(name);
      if (day) out.push({ name: name, date: day });
    });
    out.sort(function (a, b) {
      if (a.date === b.date) return a.name < b.name ? -1 : 1;
      return a.date < b.date ? 1 : -1;
    });
    return out;
  }

  /* قراءة محتوى فولدر واحد بس (من غير ما تنزل جواه) */
  async function listChildren(dirHandle) {
    var out = { dirs: [], files: [], errors: [] };
    if (!dirHandle) return out;
    try {
      for await (var entry of dirHandle.values()) {
        if (entry.kind === 'directory') out.dirs.push({ name: entry.name, handle: entry });
        else out.files.push({ name: entry.name, handle: entry });
      }
    } catch (e) {
      out.errors.push({ dir: '.', message: (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e)) });
    }
    var byName = function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; };
    out.dirs.sort(byName);
    out.files.sort(byName);
    return out;
  }

  /* ---------------------------------------------------------------
     7) مفاتيح المراجعة: القرار بيتحفظ على الجهاز مربوطًا بالفرع
     والتاريخ والكود + بصمة الملفات، فلو الصورة اتغيرت يرجع «غير مراجع».
     --------------------------------------------------------------- */
  function reviewKey(branch, date, code) {
    return [String(branch || ''), String(date || ''), String(code || '')].join('||');
  }

  function fileSignature(items) {
    return (items || []).map(function (it) {
      var size = typeof it.size === 'number' ? it.size : 0;
      var stamp = typeof it.lastModified === 'number' ? it.lastModified : 0;
      return String(it.name || '') + ':' + size + ':' + stamp;
    }).sort().join('|');
  }

  var api = {
    BRANCHES: BRANCHES,
    SUPPORTED_EXTS: SUPPORTED_EXTS,
    EXCEL_SERIAL_MIN: EXCEL_SERIAL_MIN,
    EXCEL_SERIAL_MAX: EXCEL_SERIAL_MAX,
    toAsciiDigits: toAsciiDigits,
    getBranchCode: getBranchCode,
    getBranchName: getBranchName,
    parseLdmText: parseLdmText,
    fileExt: fileExt,
    isSupportedFile: isSupportedFile,
    hasDigitsInName: hasDigitsInName,
    isPdfName: isPdfName,
    scanDirectory: scanDirectory,
    buildFileIndex: buildFileIndex,
    matchCodes: matchCodes,
    normalizeArabic: normalizeArabic,
    wholeNumberIn: wholeNumberIn,
    detectDateInName: detectDateInName,
    branchFolderScore: branchFolderScore,
    pickBranchFolder: pickBranchFolder,
    dayFolders: dayFolders,
    listChildren: listChildren,
    reviewKey: reviewKey,
    fileSignature: fileSignature
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;          // Node / الاختبارات
  } else {
    root.AlfaCore = api;           // صفحة الإضافة أو أي صفحة ويب
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
;
/* ===== app.js part 5 (from inline <script> #6) ===== */
/* نسخة مولّدة من v139 — ماتعدّلش هنا، عدّل في المصدر */
    /* ============================================================
       CONFIG — إعدادات الاتصال بمشروع Supabase
       ضع هنا Project URL و anon / publishable key من:
       Supabase Dashboard ← Project Settings ← API
       ============================================================ */
    /* v202 — العنوان والمفتاح بقوا في config.js جانب index.html، عشان النقل
       لسيرفر الشركة الداخلي يبقى تعديل ملف واحد مش بناء جديد. القيم دي احتياطية
       لو الملف مش موجود. */
    const SUPABASE_URL = (window.ALFA_CONFIG && window.ALFA_CONFIG.apiUrl) || "https://pnltywdxmeypxtcmeram.supabase.co";
    const SUPABASE_KEY = (window.ALFA_CONFIG && window.ALFA_CONFIG.apiKey) || "sb_publishable_qRNcLnTE7aKwhM_RurgcUw_TuPqdiVP";
    /* ============================================================ */

    const CONFIG_PLACEHOLDERS = ["PASTE_PROJECT_URL", "PASTE_PUBLISHABLE_KEY"];

    function configIsMissing() {
      const url = String(SUPABASE_URL || "").trim();
      const key = String(SUPABASE_KEY || "").trim();
      if (!url || !key) return true;
      if (CONFIG_PLACEHOLDERS.includes(url) || CONFIG_PLACEHOLDERS.includes(key)) return true;
      return !/^https?:\/\//i.test(url);
    }

    let BRANCHES = [];

    /* قائمة الفروع المضمنة — تُستخدم فقط إذا كان جدول branches فارغًا في قاعدة البيانات */
    const DEFAULT_BRANCHES = [
      { code: 70, name: "التجمع الخامس كونكورد بلازا" },
      { code: 4, name: "الميرغنى" },
      { code: 1, name: "برج الصفا" },
      { code: 21, name: "غير معروف" },
      { code: 81, name: "غير معروف" },
      { code: 90, name: "غير معروف" },
      { code: 162, name: "غير معروف" },
      { code: 198, name: "الشيخ زايد -إسبانيا مول" },
      { code: 203, name: "فونتانا المعادي" },
      { code: 72, name: "أكتوبر - كـــــــايرو ميديكال سنتر" },
      { code: 48, name: "الشيخ زايد - أركــــــان بلازا" },
      { code: 197, name: "الشروق - تيراس مول" },
      { code: 140, name: "التجمع الخامس - سبوت مول" },
      { code: 139, name: "التجمع الاول -نيو كايرو كلينك مول" },
      { code: 39, name: "مكرم عبيد" },
      { code: 58, name: "الفيوم - ميدان المسلة" },
      { code: 239, name: "الصحفيين" },
      { code: 57, name: "بني سويف احمد عرابي" },
      { code: 238, name: "فيصل 10" },
      { code: 107, name: "كفر الشيخ" },
      { code: 17, name: "المعادى - الكورنيش" },
      { code: 200, name: "الدقي- المغربي" },
      { code: 49, name: "حلوان" },
      { code: 199, name: "التجمع الثالث - أرابيــــــلا التجاري" }
    ];

    /* ============================================================
       v26 — مفاتيح الصلاحيات الحقيقية كما هي في جدول public.permissions
       لا يوجد في هذه القائمة أي مفتاح مخترع من الواجهة: كل مفتاح موجود
       فعلًا في جدول permissions، وكل فحص في الواجهة يستخدم نفس المفتاح
       الذي تتحقق به سياسات RLS في قاعدة البيانات.
       ============================================================ */
    const DB_PERM_CATALOG = [
      { group: "الشاشات", perms: [
        { key: "screen.receiving", label: "فتح شاشة الاستلام" },
        { key: "screen.errors", label: "فتح شاشة أخطاء الفروع" },
        { key: "screen.relations", label: "فتح شاشة العلاقات" },
        { key: "screen.dispatch", label: "فتح شاشة الإنزال" },
        { key: "screen.reports", label: "فتح التقارير" },
        { key: "screen.reviewers", label: "فتح شاشة متابعة المراجعين" },
        { key: "screen.admin_panel", label: "فتح لوحة الأدمن" }
      ]},
      { group: "استلام الفروع", perms: [
        { key: "screen.branch_receipts", label: "فتح شاشة استلام الفروع" },
        { key: "branch_receipts.add", label: "تسجيل استلام فرع" },
        { key: "branch_receipts.cancel", label: "إلغاء استلام فرع خلال 24 ساعة" }
      ]},
      { group: "الاستلام والتحويلات", perms: [
        { key: "transfer.receive", label: "تسجيل استلام تحويل جديد" },
        { key: "transfer.edit_same_day", label: "تعديل التحويل في نفس اليوم" },
        { key: "transfer.cancel", label: "إلغاء تحويل" },
        { key: "transfer.resolve_pending", label: "حل التحويلات المعلقة (خطأ / علاقات) إلى مستلم صحيح" }
      ]},
      { group: "الأخطاء", perms: [
        { key: "errors.add", label: "تسجيل خطأ" },
        { key: "errors.edit", label: "تعديل بيانات خطأ" },
        { key: "errors.copy", label: "نسخ جدول الأخطاء" },
        { key: "errors.export_sheet", label: "تصدير / طباعة شيت الأخطاء" },
        { key: "errors.export_branch", label: "تصدير أخطاء الفرع" },
        { key: "errors.manage_types", label: "إدارة أنواع الأخطاء" }
      ]},
      { group: "العلاقات", perms: [
        { key: "relations.receive_to_sorting", label: "استلام معلق العلاقات وتسليمه للفرز" }
      ]},
      { group: "التقارير", perms: [
        { key: "reports.export", label: "تصدير وطباعة التقارير (Excel / PDF / CSV)" },
        { key: "report.exceptions", label: "سجل / تقرير الاستثناءات" }
      ]},
      { group: "الأرشيف والسجلات", perms: [
        { key: "archive.add", label: "أرشفة سجل" },
        { key: "archive.restore", label: "استرداد سجل من الأرشيف" },
        { key: "archive.delete", label: "حذف نهائي من الأرشيف" },
        { key: "records.archive", label: "أرشفة السجلات" },
        { key: "records.delete_hard", label: "حذف نهائي لسجل" }
      ]},
      { group: "الإنزال", perms: [
        { key: "dispatch.create", label: "إنزال تحويل للفرع" },
        { key: "dispatch.change_branch", label: "تغيير الفرع المستهدف" }
      ]},
      { group: "الإدارة", perms: [
        { key: "admin.users", label: "إدارة المستخدمين" },
        { key: "admin.manage_roles", label: "إدارة الأدوار والصلاحيات" },
        { key: "admin.manage_ui", label: "إعدادات الواجهة والقوائم" },
        { key: "admin.audit", label: "عرض سجل المراجعة ومراقبة النشاط" },
        { key: "admin.storage_view", label: "عرض استخدام المساحة" },
        { key: "admin.backup_download", label: "تحميل نسخة احتياطية" },
        { key: "admin.backup_restore", label: "استرداد نسخة احتياطية" },
        { key: "admin.cleanup_preview", label: "تنظيف البيانات بفترة (معاينة وتصدير)" },
        { key: "admin.cleanup", label: "تنفيذ تنظيف البيانات" }
      ]}
    ];

    /* أسماء صلاحيات كانت الواجهة تستخدمها قبل المطابقة مع قاعدة البيانات.
       كل اسم هنا غير موجود في جدول permissions، ويُترجم إلى مفتاح قاعدة البيانات
       المقابل حتى لا تضيع صلاحية محفوظة في صف قديم من ui_navigation_items. */
    const LEGACY_PERM_ALIASES = {
      "screen.exceptions": "report.exceptions",
      "receiving.create": "transfer.receive",
      "receiving.edit_status": "transfer.edit_same_day",
      "receiving.edit_notes": "transfer.edit_same_day",
      "receiving.cancel": "transfer.cancel",
      "errors.create": "errors.add",
      "errors.export": "errors.export_branch",
      "errors.print": "errors.export_sheet",
      "exceptions.view_notes": "report.exceptions",
      "exceptions.export": "report.exceptions",
      "relations.open": "screen.relations",
      "relations.resolve": "relations.receive_to_sorting",
      "reports.export_excel": "reports.export",
      "reports.export_csv": "reports.export",
      "reports.export_pdf": "reports.export",
      "reports.lifecycle": "report.barcode_status",
      "archive.view": "records.archive",
      "audit.view": "admin.audit",
      "admin.monitor": "admin.audit",
      "admin.settings": "admin.manage_ui",
      "admin.permissions": "admin.manage_roles",
      "admin.backup": "admin.backup_download",
      /* v32 — مفاتيح اتشالت من جدول الصلاحيات، وكل واحد منها بيترجم للبديل
         اللي بيقوم بنفس الشغل. اللي معاه المفتاح القديم في صف دور قديم أو في
         ui_navigation_items بيفضل شغال، من غير ما نمسح الصلاحية من إيده. */
      "receiving.accept_exception": "transfer.receive",
      "receiving.edit_same_day": "transfer.edit_same_day",
      "receiving.manual_entry": "transfer.receive",
      "receiving.mark_error": "transfer.receive",
      "receiving.mark_relations": "transfer.receive",
      "receiving.mark_valid": "transfer.receive",
      "receiving.resolve_error": "transfer.resolve_pending",
      "receiving.resolve_relations": "transfer.resolve_pending",
      "receiving.scan_barcode": "transfer.receive",
      "errors.add_manual": "errors.add",
      "errors.resolve": "transfer.resolve_pending",
      "report.barcode_status": "screen.reports",
      "report.branch_errors": "screen.reports",
      "report.relations": "screen.reports",
      "records.unarchive": "archive.restore",
      "records.edit_anytime_override": "transfer.edit_same_day",
      "dispatch.edit_target_branch": "dispatch.change_branch",
      "admin.manage_users": "admin.users",
      "admin.storage": "admin.storage_view"
    };

    const PERM_ALIAS_BACK = (function () {
      const map = {};
      Object.keys(LEGACY_PERM_ALIASES).forEach(function (legacy) {
        const target = LEGACY_PERM_ALIASES[legacy];
        (map[target] = map[target] || []).push(legacy);
      });
      return map;
    })();

    /* v32 — أربعة مفاتيح اتشالت من الجدول ومفيش لها بديل (الميزة نفسها مش
       موجودة في البرنامج). أي صف قديم لسه شايلهم بيرجع فاضي، يعني مفيش صلاحية،
       بدل ما يفتح حاجة بالغلط. */
    const RETIRED_PERM_KEYS = {
      "receiving.override_sorting_lock": true,
      "transfer.edit_code": true,
      "errors.export_all": true,
      "admin.branches": true
    };

    function resolvePermKey(key) {
      const raw = String(key == null ? "" : key).trim();
      if (!raw) return "";
      if (LEGACY_PERM_ALIASES[raw]) return LEGACY_PERM_ALIASES[raw];
      if (RETIRED_PERM_KEYS[raw]) return "";
      return raw;
    }

    function staticPermGroups() {
      return DB_PERM_CATALOG.map(function (g) {
        return { group: g.group, perms: g.perms.map(function (p) { return { key: p.key, label: p.label }; }) };
      });
    }

    let PERM_GROUPS = staticPermGroups();
    let ALL_PERMS = PERM_GROUPS.reduce(function (acc, g) { return acc.concat(g.perms); }, []);
    let DB_PERM_KEYS = new Set(ALL_PERMS.map(function (p) { return p.key; }));

    /* v116 — مفتاح شاشة «متابعة المراجعين». مفتاح معروف في البرنامج، فبيتحسب
       حتى لو صف المفتاح لسه ما اتضافش في جدول permissions. */
    const REVIEWERS_SCREEN_PERM = "screen.reviewers";
    DB_PERM_KEYS.add(REVIEWERS_SCREEN_PERM);

    /* قائمة الاختيار في نافذة الصلاحيات تُبنى من جدول permissions نفسه:
       لا تُعرض إلا المفاتيح الموجودة فعلًا في القاعدة، وأي مفتاح جديد هناك
       يظهر تلقائيًا في مجموعة مستقلة حتى لا يفقده مدير النظام. */
    function refreshPermCatalog() {
      const available = (permCatalog || []).map(function (p) { return p && p.perm_key; }).filter(Boolean);
      if (!available.length) {
        PERM_GROUPS = staticPermGroups();
      } else {
        const availableSet = new Set(available);
        const groups = staticPermGroups().map(function (g) {
          return { group: g.group, perms: g.perms.filter(function (p) { return availableSet.has(p.key); }) };
        }).filter(function (g) { return g.perms.length; });
        const known = new Set();
        DB_PERM_CATALOG.forEach(function (g) { g.perms.forEach(function (p) { known.add(p.key); }); });
        const extras = available.filter(function (k) { return !known.has(k); }).sort();
        if (extras.length) {
          groups.push({ group: "صلاحيات أخرى في قاعدة البيانات", perms: extras.map(function (k) { return { key: k, label: k }; }) });
        }
        PERM_GROUPS = groups;
      }
      ALL_PERMS = PERM_GROUPS.reduce(function (acc, g) { return acc.concat(g.perms); }, []);
      DB_PERM_KEYS = new Set(ALL_PERMS.map(function (p) { return p.key; }));
      DB_PERM_KEYS.add(REVIEWERS_SCREEN_PERM);
    }

    /* صلاحيات الأدوار الافتراضية — تُستخدم فقط عندما يكون جدول permissions فارغًا
       أو عندما لا تصل أي صلاحيات لهذا المستخدم. المفاتيح هنا مفاتيح قاعدة البيانات. */
    const DEFAULT_ROLE_PERMS = {
      admin: ["*"],
      supervisor: [
        "screen.receiving", "screen.branch_receipts", "branch_receipts.add", "branch_receipts.cancel",
        "screen.errors", "screen.relations", "report.exceptions", "screen.dispatch", "screen.reports",
        "transfer.receive", "transfer.edit_same_day", "transfer.cancel",
        "errors.add", "errors.copy", "errors.export_sheet", "errors.export_branch",
        "relations.receive_to_sorting",
        "dispatch.create", "dispatch.change_branch",
        "reports.export",
        "records.archive", "archive.restore", "admin.audit"
      ],
      reviewer: [
        "screen.receiving", "screen.branch_receipts", "branch_receipts.add", "branch_receipts.cancel",
        "screen.errors", "screen.relations", "report.exceptions", "screen.dispatch", "screen.reports",
        "transfer.receive", "transfer.edit_same_day",
        "errors.add", "errors.export_sheet", "errors.copy",
        "dispatch.create",
        "reports.export",
        "records.archive"
      ],
      relations: [
        "screen.relations", "report.exceptions", "screen.reports",
        "relations.receive_to_sorting",
        "reports.export"
      ]
    };

    const ROLE_LABELS = {
      admin: "مدير النظام (Admin)",
      supervisor: "مشرف مراجعة",
      reviewer: "مراجع استقبال",
      relations: "مسؤول علاقات عامة"
    };

    const STATUS_LABELS = {
      delivered_to_sorting: { text: "مستلم صحيح", cls: "b-green" },
      pending_error: { text: "معلق خطأ", cls: "b-red" },
      pending_relations: { text: "معلق علاقات", cls: "b-amber" },
      accepted_exception: { text: "مقبول كاستثناء", cls: "b-blue" },
      cancelled: { text: "ملغي", cls: "b-gray" }
    };

    function escapeHtml(val) {
      return String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function padTwoDigits(val) {
      const digits = String(val ?? "").replace(/\D/g, "");
      if (!digits) return "--";
      return digits.slice(-2).padStart(2, "0");
    }

    function formatBranch3(code) {
      return String(code ?? "").replace(/\D/g, "").padStart(3, "0");
    }

    function findBranchByQuery(query) {
      const raw = String(query ?? "").trim();
      if (!raw) return null;

      const exactCodeMatch = raw.match(/\b0*(\d{1,3})\b/) || raw.match(/^0*(\d+)$/);
      if (exactCodeMatch) {
        const num = parseInt(exactCodeMatch[1], 10);
        const byNum = BRANCHES.find((b) => Number(b.code) === num);
        if (byNum) return byNum;
      }

      const lower = raw.toLowerCase();
      return (
        BRANCHES.find(
          (b) =>
            b.name.toLowerCase().includes(lower) ||
            formatBranch3(b.code) === raw ||
            String(b.code) === raw
        ) || null
      );
    }

    /* القوائم المرجعية المضمنة — تُستخدم فقط إذا كان الجدول المعني فارغًا في قاعدة البيانات */
    const DEFAULT_LOOKUPS = {
      mistakes: ["نقص مستندات / مرفقات", "خطأ في اسم المريض", "خطأ في جهة التعاقد (Contract)", "عدم وضوح الباركود", "انتهاء صلاحية الموافقة"],
      relationsReps: ["أستاذ / كريم حسن", "أستاذة / منى عادل", "أستاذ / محمود سمير"],
      contracts: ["شركة التأمين الصحي", "نقابة المهندسين", "بنك مصر", "مجموعة العربي"],
      authorities: ["مدير الفرع", "مدير التعاقدات", "رئيس قطاع الفروع"]
    };

    /* مفاتيح الشاشات الحقيقية في هذا الملف — أي مفتاح آخر في ui_navigation_items لا يقود إلى شاشة */
    const SCREEN_KEYS = ["receiving", "branchreceipt", "cashreview", "reviewers", "errors", "errorlog", "relations", "exceptions", "dispatch", "reports", "admin"];

    function defaultNavItems() {
      return [
        { key: "receiving", label: "استلام التحويلات", perm: "screen.receiving", visible: true },
        /* v197 — شاشة استلام الفروع بقت جوه البرنامج بدل الإكستنشن المنفصلة */
        { key: "branchreceipt", label: "استلام الفروع", perm: "screen.branch_receipts", visible: true },
        { key: "cashreview", label: "مراجعة النقدي (Work amount)", perm: "transfer.receive", visible: true },
        { key: "reviewers", label: "متابعة المراجعين", perm: "screen.reviewers", visible: true },
        { key: "errors", label: "أخطاء الفروع", perm: "screen.errors", visible: true },
        /* v168 — شيلنا بندين من القايمة: «سجل متابعة الأخطاء» و«سجل الاستثناءات».
           v180 — «سجل الاستثناءات» رجع بطلب أحمد: هو المكان اللي بيتشاف فيه مين
           قبل الاستثناء وامتى، وزرار قبول الاستثناء بيسجل فيه. «سجل متابعة
           الأخطاء» لسه بره القايمة (شاشته وكودها زي ما هما). */
        { key: "relations", label: "معلقات العلاقات", perm: "screen.relations", visible: true },
        { key: "exceptions", label: "سجل الاستثناءات", perm: "report.exceptions", visible: true },
        { key: "dispatch", label: "إنزال التحويلات للفروع", perm: "screen.dispatch", visible: true },
        { key: "reports", label: "التقارير وتاريخ الكود", perm: "screen.reports", visible: true },
        { key: "admin", label: "لوحة الأدمن والواجهة", perm: "screen.admin_panel", visible: true }
      ];
    }

    /* v182 — اسم البند في القايمة الجانبية حسب اللغة:
       - عربي: اسمه اللي كتبه هو في «إدارة المستخدمين والواجهة» زي ما هو.
       - إنجليزي: الاسم الإنجليزي المدمج للشاشة المعروفة، مش الاسم المخزّن.
       - مفتاح مش معروف للبناء: الاسم المخزّن زي ما هو (ومفيش شاشة له أصلًا). */
    function navLabelFor(item) {
      const key = String((item && item.key) || "");
      const stored = String((item && item.label) || "");
      const builtin = defaultNavItems().find(function (d) { return d.key === key; });
      if (!builtin) return stored || key;
      let en = false;
      try { en = Boolean(window.AlfaI18n && window.AlfaI18n.lang === "en"); } catch (e) {}
      if (!en) return stored || builtin.label;
      try {
        const t = window.AlfaI18n.t(builtin.label);
        if (t && t !== builtin.label) return t;
      } catch (e) { /* القاموس مش محمّل */ }
      return builtin.label;
    }

    /* مفتاح الشاشة القادم من ui_navigation_items قد يكون اسمًا قديمًا غير موجود في
       جدول permissions؛ نترجمه إلى مفتاح قاعدة البيانات، وإذا لم يكن معروفًا نرجع
       لمفتاح الشاشة الافتراضي حتى لا تختفي شاشة بسبب صف قديم في القاعدة. */
    function normalizeNavPerm(requiredPermKey, navKey) {
      /* v116 — بند «متابعة المراجعين» مربوط بمفتاحه هو: صف قديم في
         ui_navigation_items بمفتاح تاني ميفتحهوش لمراجع. */
      if (navKey === "reviewers") return REVIEWERS_SCREEN_PERM;
      const fallbackItem = defaultNavItems().find(function (d) { return d.key === navKey; });
      const fallback = fallbackItem ? fallbackItem.perm : "";
      const raw = String(requiredPermKey == null ? "" : requiredPermKey).trim();
      if (!raw) return fallback;
      const resolved = resolvePermKey(raw);
      return DB_PERM_KEYS.has(resolved) ? resolved : fallback;
    }

    /* دمج قائمة التنقل القادمة من قاعدة البيانات مع قائمة الشاشات المضمنة.
       الصفوف ذات المفتاح غير المعروف تُتجاهل بدل أن تُفرغ الشاشة كلها. */
    function mergeNavigation(rows) {
      const merged = defaultNavItems().map(function (item) { return { ...item }; });
      const byKey = {};
      merged.forEach(function (item) { byKey[item.key] = item; });
      const ignored = [];
      (rows || []).forEach(function (row) {
        const key = row && row.nav_key ? String(row.nav_key) : "";
        const target = byKey[key];
        if (!target) {
          /* v180 — مفتاح شاشة حقيقية مخفي بالسكربت (زي «سجل متابعة الأخطاء») مش صف
             غلط في القاعدة، فمش بنشتكي منه. التحذير بيفضل للمفاتيح اللي مالهاش شاشة خالص. */
          if (key && SCREEN_KEYS.indexOf(key) === -1) ignored.push(key);
          return;
        }
        target.id = row.id;
        if (row.label_ar) target.label = row.label_ar;
        if (row.required_perm_key) target.perm = normalizeNavPerm(row.required_perm_key, target.key);
        target.visible = row.is_visible !== false;
        if (row.sort_order != null) target.sortOrder = Number(row.sort_order);
      });
      merged.forEach(function (item, idx) {
        if (item.sortOrder == null) item.sortOrder = 1000 + idx;
        if (!item.perm) item.perm = defaultNavItems().find(function (d) { return d.key === item.key; }).perm;
      });
      merged.sort(function (a, b) { return a.sortOrder - b.sortOrder; });
      /* v38 — أي بند لسه مالوش صف مخزّن في ui_navigation_items بيتحط جنب جاره
         المنطقي بدل ما يروح آخر القائمة لما يكون فيه ترتيب مخزّن. */
      const unstoredCashIdx = merged.findIndex(function (x) { return x.key === "cashreview" && !x.id; });
      if (unstoredCashIdx !== -1) {
        const movedCash = merged.splice(unstoredCashIdx, 1)[0];
        const receiveIdx = merged.findIndex(function (x) { return x.key === "receiving"; });
        merged.splice(receiveIdx === -1 ? 0 : receiveIdx + 1, 0, movedCash);
      }
      const unstoredBranchRecIdx = merged.findIndex(function (x) { return x.key === "branchreceipt" && !x.id; });
      if (unstoredBranchRecIdx !== -1) {
        const movedRec = merged.splice(unstoredBranchRecIdx, 1)[0];
        const recvAnchor = merged.findIndex(function (x) { return x.key === "receiving"; });
        merged.splice(recvAnchor === -1 ? 0 : recvAnchor + 1, 0, movedRec);
      }
      const unstoredLogIdx = merged.findIndex(function (x) { return x.key === "errorlog" && !x.id; });
      if (unstoredLogIdx !== -1) {
        const moved = merged.splice(unstoredLogIdx, 1)[0];
        const errorsIdx = merged.findIndex(function (x) { return x.key === "errors"; });
        merged.splice(errorsIdx === -1 ? merged.length : errorsIdx + 1, 0, moved);
      }
      return { nav: merged, ignored: ignored };
    }

    function defaultState() {
      return {
        currentUser: null,
        ui: {
          appTitle: "نظام استلام ومتابعة التحويلات",
          companyName: "إدارة المراجعة والفرز",
          primaryColor: "#0f4c81",
          darkMode: false,
          bannerActive: false,
          bannerText: "",
          nav: defaultNavItems()
        },
        users: [],
        branches: [],
        lookups: { mistakes: [], relationsReps: [], contracts: [], authorities: [] },
        lookupAdmin: { branch: [], mistake: [], relations_rep: [], contract: [], authority: [] },
        transfers: [],
        errors: [],
        relationsCases: [],
        exceptions: [],
        dispatches: [],
        lifecycle: [],
        auditLogs: [],
        archivedItems: []
      };
    }

    let state = defaultState();
    let eventsBound = false;
    let activeScreen = "receiving";
    let activeReportTab = "r_barcode";
    let editingTransferId = null;

    /* ترقية: إضافة شاشة سجل الاستثناءات للقائمة والصلاحيات في النسخ المحفوظة سابقًا */
    function ensureExceptionsNav() {
      if (!state.ui) state.ui = {};
      if (!Array.isArray(state.ui.nav)) state.ui.nav = [];
      /* v168 — بند «سجل الاستثناءات» اتشال من القايمة (شاشته لسه موجودة،
         والبيانات بتتعرض في تبويب «الاستثناءات» جوه التقارير) */
      // Keep the exact permissions selected by the administrator.
      // Opening a screen must never grant the actions inside it.
      (state.users || []).forEach(u => { if (!Array.isArray(u.permissions)) u.permissions = []; });
      if (state.currentUser && !Array.isArray(state.currentUser.permissions)) state.currentUser.permissions = [];
      const applyScope = (u) => {
        if (!u) return;
        u.dataScope = scopeOfUser(u);
      };
      (state.users || []).forEach(applyScope);
      applyScope(state.currentUser);
      saveState();
    }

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
            reportDbError(job.label, e);
          }
        }
      } finally { writeBusy = false; }
    }

    /* ============================================================
       v27 — الهوية الحقيقية للسجلات
       أعمدة id في هذه الجداول من نوع bigint/integer وتتولد داخل قاعدة
       البيانات، لذلك لا ترسل الواجهة أي id عند الإدراج إطلاقًا، وتأخذ
       المعرّف الحقيقي من الصف الذي ترجعه القاعدة، وتحفظ خريطة من المعرّف
       المحلي (المؤقت) إلى المعرّف الحقيقي حتى تظل الصفوف المرتبطة
       والواجهة التي رسمت الصف قبل انتهاء الحفظ تعمل.
       الاستثناء الوحيد: profiles.id وهو uuid مطابق لحساب الدخول.
       ============================================================ */
    const DB_GENERATED_ID_TABLES = [
      "transfers", "transfer_errors", "relations_cases", "transfer_exceptions",
      "branch_dispatches", "transfer_lifecycle_events", "audit_logs",
      "error_catalog", "contracts", "relations_reps", "exception_authorities",
      "branches", "ui_settings", "ui_navigation_items", "ui_lookup_lists"
    ];

    /* أعمدة مرتبطة بجداول أخرى قد تحمل معرّفًا محليًا مؤقتًا وقت الإدراج */
    const FK_COLUMNS = {
      transfer_errors: ["transfer_id", "error_catalog_id", "contract_id"],
      relations_cases: ["transfer_id", "rep_id"],
      transfer_exceptions: ["transfer_id"],
      branch_dispatches: ["transfer_id"],
      transfer_lifecycle_events: ["transfer_id"]
    };

    const localIdMap = new Map();

    /* يحوّل معرّفًا محليًا (مؤقتًا) إلى المعرّف الحقيقي في قاعدة البيانات */
    function realIdOf(value) {
      if (value == null) return value;
      const key = String(value);
      return localIdMap.has(key) ? localIdMap.get(key) : value;
    }

    // Supabase-generated primary/foreign keys in these tables are integers, not user UUIDs.
    function isPositiveDbInteger(value) {
      if (typeof value === "number") return Number.isSafeInteger(value) && value > 0;
      if (typeof value !== "string" || !/^[1-9][0-9]{0,18}$/.test(value)) return false;
      return value.length < 19 || value <= "9223372036854775807";
    }

    function prepareRowForInsert(table, row) {
      const payload = Object.assign({}, row);
      const localId = payload.id;
      /* لا نرسل id إلا للجداول التي لا يتولد معرّفها في القاعدة (profiles) */
      if (DB_GENERATED_ID_TABLES.indexOf(table) !== -1) delete payload.id;
      (FK_COLUMNS[table] || []).forEach(function (col) {
        if (payload[col] == null) return;
        const resolved = realIdOf(payload[col]);
        if (!isPositiveDbInteger(resolved)) throw new Error("تعذر تأكيد رقم السجل المرتبط من قاعدة البيانات (" + table + "." + col + ")");
        payload[col] = resolved;
      });
      return { payload: payload, localId: localId };
    }

    function rememberRealId(localId, saved) {
      if (localId == null || !saved || saved.id == null) return;
      localIdMap.set(String(localId), saved.id);
    }

    /* جداول لا نقرأ الصف بعد إدراجه: لا تحتاج معرّفًا، وسياسة القراءة عليها
       مقيّدة (audit_logs SELECT يحتاج admin.audit) فيرجع الإدراج بلا صف. */
    const INSERT_WITHOUT_READBACK = ["audit_logs"];

    async function dbInsert(table, row) {
      const prepared = prepareRowForInsert(table, row);
      if (INSERT_WITHOUT_READBACK.indexOf(table) !== -1) {
        const res = await sb.from(table).insert(prepared.payload);
        if (res.error) throw res.error;
        clearStorageFull();
        return null;
      }
      const res = await sb.from(table).insert(prepared.payload).select("id");
      if (res.error) throw res.error;
      clearStorageFull();
      if (!res.data || !res.data.length) throw new Error("لم تُحفظ البيانات في جدول " + table + " (لم يرجع السجل المحفوظ)");
      const saved = res.data[0];
      rememberRealId(prepared.localId, saved);
      return saved;
    }

    async function dbInsertMany(table, rows) {
      if (!rows || !rows.length) return [];
      const prepared = rows.map(function (r) { return prepareRowForInsert(table, r); });
      const res = await sb.from(table).insert(prepared.map(function (p) { return p.payload; })).select("id");
      if (res.error) throw res.error;
      if (!res.data || res.data.length !== rows.length) {
        throw new Error("لم تُحفظ كل الصفوف في جدول " + table + " (" + ((res.data && res.data.length) || 0) + " من " + rows.length + ")");
      }
      prepared.forEach(function (p, i) { rememberRealId(p.localId, res.data[i]); });
      return res.data;
    }

    async function dbUpdate(table, id, patch) {
      const res = await sb.from(table).update(patch).eq("id", realIdOf(id)).select("id");
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw new Error("لم يتم تحديث أي سجل في جدول " + table + " — السجل غير موجود أو صلاحيات RLS تمنع التعديل");
      clearStorageFull();
      return res.data[0];
    }

    async function dbUpdateWhere(table, column, values, patch) {
      const list = (values || []).filter(function (v) { return v != null && v !== ""; }).map(realIdOf);
      if (!list.length) return;
      const res = await sb.from(table).update(patch).in(column, list);
      if (res.error) throw res.error;
      clearStorageFull();
    }

    async function dbDeleteIds(table, ids) {
      const list = (ids || []).filter(Boolean).map(realIdOf);
      if (!list.length) return;
      const res = await sb.from(table).delete().in("id", list).select("id");
      if (res.error) throw res.error;
      clearStorageFull();
      if (!res.data || !res.data.length) throw new Error("لم يتم حذف أي سجل من جدول " + table + " — قد تكون صلاحيات RLS تمنع الحذف");
    }

    async function dbDeleteWhere(table, column, values) {
      const list = (values || []).filter(Boolean).map(realIdOf);
      if (!list.length) return;
      const res = await sb.from(table).delete().in(column, list);
      if (res.error) throw res.error;
      clearStorageFull();
    }

    /* ---------------- شاشات الإقلاع ---------------- */

    window.__bootSignOut = function () { doSignOut(); };

    async function doSignOut() {
      try { if (sb) await sb.auth.signOut(); } catch (e) { console.warn(e); }
      session = null;
      profileRow = null;
      currentProfileId = null;
      storageStats = null;
      storageStatsAt = null;
      lastActiveAdminTab = null;
      state = defaultState();
      setLoginError("");
      showBootPanel("bootLogin");
    }

    function showBootPanel(id) {
      ["bootConfig", "bootLogin", "bootLoading", "bootNoProfile", "bootFatal"].forEach(function (p) {
        const el = document.getElementById(p);
        if (el) el.style.display = p === id ? "block" : "none";
      });
      const overlay = document.getElementById("bootOverlay");
      if (overlay) overlay.style.display = "flex";
      document.body.classList.add("booting");
    }

    function hideBoot() {
      const overlay = document.getElementById("bootOverlay");
      if (overlay) overlay.style.display = "none";
      document.body.classList.remove("booting");
    }

    function setLoginError(message) {
      const el = document.getElementById("loginError");
      if (!el) return;
      if (message) { el.textContent = message; el.classList.add("show"); }
      else { el.textContent = ""; el.classList.remove("show"); }
    }

    function showLoadErrors() {
      const banner = document.getElementById("dbErrorBanner");
      const detail = document.getElementById("dbErrorDetail");
      if (!banner || !detail) return;
      detail.textContent = "تعذر تحميل " + loadErrors.length + " جدول: " +
        loadErrors.map(function (e) { return "[" + e.table + "] " + e.message; }).join(" • ");
      banner.classList.add("show");
    }

    async function boot() {
      if (configIsMissing()) { showBootPanel("bootConfig"); return; }
      if (!window.supabase || typeof window.supabase.createClient !== "function") {
        showBootPanel("bootFatal");
        document.getElementById("bootFatalText").textContent = "تعذر تحميل مكتبة Supabase من الشبكة (CDN). تحقق من الاتصال بالإنترنت ثم أعد تحميل الصفحة.";
        return;
      }
      sb = window.supabase.createClient(String(SUPABASE_URL).trim(), String(SUPABASE_KEY).trim(), {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "transfers_supabase_auth" }
      });

      const loginForm = document.getElementById("bootLogin");
      if (loginForm) {
        loginForm.addEventListener("submit", async function (ev) {
          ev.preventDefault();
          const username = String(document.getElementById("loginUsername").value || "").trim();
          const password = String(document.getElementById("loginPassword").value || "");
          setLoginError("");
          if (!username || !password) { setLoginError("أدخل اسم المستخدم وكلمة المرور"); return; }
          const btn = document.getElementById("btnLogin");
          if (btn) { btn.disabled = true; btn.textContent = "جارٍ الدخول..."; }
          try {
            const loginEmail = username.indexOf("@") !== -1 ? username.trim().toLowerCase() : username.toLowerCase() + "@transfers.local";
            const res = await sb.auth.signInWithPassword({ email: loginEmail, password: password });
            if (res.error) throw res.error;
            session = res.data.session;
            document.getElementById("loginPassword").value = "";
            await startApp();
          } catch (e) {
            setLoginError(pgErrorText(e));
            showBootPanel("bootLogin");
          } finally {
            if (btn) { btn.disabled = false; btn.textContent = "دخول"; }
          }
        });
      }

      showBootPanel("bootLoading");
      try {
        const res = await sb.auth.getSession();
        if (res.error) throw res.error;
        session = res.data.session || null;
      } catch (e) {
        showBootPanel("bootFatal");
        document.getElementById("bootFatalText").textContent = pgErrorText(e);
        return;
      }

      if (!session) { showBootPanel("bootLogin"); return; }

      sb.auth.onAuthStateChange(function (event, s) {
        if (event === "SIGNED_OUT") { session = null; showBootPanel("bootLogin"); }
        else if (s) { session = s; }
      });

      await startApp();
    }

    async function startApp() {
      showBootPanel("bootLoading");
      currentProfileId = session && session.user ? session.user.id : null;
      try {
        await loadEverything();
      } catch (e) {
        showBootPanel("bootFatal");
        document.getElementById("bootFatalText").textContent = pgErrorText(e);
        return;
      }
      if (!profileRow) {
        showBootPanel("bootNoProfile");
        document.getElementById("bootNoProfileText").textContent =
          "لا يوجد ملف مستخدم في جدول profiles مطابق لحساب الدخول (" + ((session.user && session.user.email) || "") +
          "). تواصل مع مدير النظام لإضافة الملف ثم أعد المحاولة.";
        return;
      }
      ensureExceptionsNav();
      hideBoot();
      if (!eventsBound) { bindEvents(); eventsBound = true; }
      renderAll();
      if (activeScreen === "receiving") focusBarcodeField(true);
      if (loadErrors.length) showLoadErrors();
      if (branchesFallbackUsed) showToast("جدول الفروع في قاعدة البيانات فارغ — يتم استخدام قائمة الفروع المضمنة مؤقتًا");
      if (lookupsFallbackUsed.length) {
        const banner = document.getElementById("dbErrorBanner");
        const detail = document.getElementById("dbErrorDetail");
        if (banner && detail) {
          detail.textContent = "جداول القوائم المرجعية فارغة (error_catalog / contracts / relations_reps / exception_authorities) — يتم استخدام القوائم المضمنة مؤقتًا: " + lookupsFallbackUsed.join(", ");
          banner.classList.add("show");
        }
      }
      if (navIgnoredKeys.length) {
        const banner = document.getElementById("dbErrorBanner");
        const detail = document.getElementById("dbErrorDetail");
        if (banner && detail) {
          detail.textContent = "توجد صفوف في ui_navigation_items بمفاتيح لا تقابل أي شاشة في البرنامج وتم تجاهلها: " + navIgnoredKeys.join(", ");
          banner.classList.add("show");
        }
      }
      const me = state.currentUser;
      if (me && me.active && Array.isArray(me.permissions) && me.permissions.length === 0) {
        const banner = document.getElementById("dbErrorBanner");
        const detail = document.getElementById("dbErrorDetail");
        if (banner && detail) {
          detail.textContent = "لا توجد صلاحيات مسجلة لهذا المستخدم في قاعدة البيانات (role_permissions / user_permission_overrides) — يعمل البرنامج الآن بصلاحيات الدور الافتراضية المضمنة: " + ((DEFAULT_ROLE_PERMS[me.role] || []).join(", ") || "لا شيء") + ". راجع صلاحيات الدور أو امنح المستخدم صلاحية screen.* من لوحة الأدمن.";
          banner.classList.add("show");
        }
      }
    }


    /* ============================================================
       v202 — تحميل على قد الشاشة
       قبل كده كان البرنامج بيجيب كل جدول كامل في أول فتحة. عند 150 ألف
       تحويل في الشهر ده معناه مئات الصفحات ومئات الآلاف من الصفوف في
       الذاكرة، والتجربة أثبتت إن الصفحة بتموت قبل ما تفتح. دلوقتي كل شاشة
       بتجيب اللي هي محتاجاه بس، والصفحة بتتنقل بين الشاشات تجيب شريحة جديدة.
       ============================================================ */
    const SCREEN_PAGE = 500;
    const SCREEN_MAX_ROWS = 5000;   /* سقف شريحة الشاشة الواحدة، ومكتوب على الشاشة */

    /* نصيب اليوم بتوقيت القاهرة بالضبط، محسوب صح في الصيف والشتاء */
    function cairoMidnightIso(dateStr) {
      const p = String(dateStr || "").split("-").map(Number);
      if (p.length !== 3 || !p[0]) return new Date().toISOString();
      const y = p[0], mo = p[1], d = p[2];
      let t = Date.UTC(y, mo - 1, d, 0, 0, 0);
      const fmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo", hour12: false,
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
      });
      for (let i = 0; i < 3; i++) {
        const parts = fmt.format(new Date(t)).match(/(\d{4})-(\d{2})-(\d{2})[,\s]+(\d{2}):(\d{2})/);
        if (!parts) break;
        const dayDiff = (Date.UTC(+parts[1], +parts[2] - 1, +parts[3]) - Date.UTC(y, mo - 1, d)) / 86400000;
        const delta = (dayDiff * 1440 + (+parts[4]) * 60 + (+parts[5])) * 60000;
        t -= delta;
        if (Math.abs(delta) < 60000) break;
      }
      return new Date(t).toISOString();
    }
    function cairoDayEndIso(dateStr) {
      const next = new Date(cairoMidnightIso(dateStr));
      next.setUTCDate(next.getUTCDate() + 1);
      return new Date(next.getTime() - 1).toISOString();
    }
    function reportRangeValues() {
      return {
        from: String((document.getElementById("reportDateFrom") || {}).value || "").trim(),
        to: String((document.getElementById("reportDateTo") || {}).value || "").trim()
      };
    }

    /* الشريحة المطلوبة لكل شاشة */
    function screenTransferScope() {
      if (activeScreen === "reports") return "period";
      if (typeof operationalArchiveShown !== "undefined" && operationalArchiveShown.has("transfer")) return "archived";
      if (activeScreen === "admin" && /archive|أرشيف/i.test(String((document.querySelector(".admin-tab.active") || {}).textContent || ""))) return "archived";
      return "day";
    }

    let loadedTransferScope = "";
    let loadedTransferNote = "";
    function transferScopeNote() { return loadedTransferNote; }

    async function fetchTransfersFor(scope) {
      const rows = [];
      let total = null;
      const base = function () {
        let q = sb.from("transfers").select("*", { count: "exact" });
        if (scope === "day") {
          q = q.gte("received_at", cairoMidnightIso(todayCairoStr()));
        } else if (scope === "period") {
          const r = reportRangeValues();
          if (r.from) q = q.gte("received_at", cairoMidnightIso(r.from));
          if (r.to) q = q.lte("received_at", cairoDayEndIso(r.to));
        } else if (scope === "archived") {
          q = q.eq("is_archived", true);
        }
        return q.order("received_at", { ascending: false });
      };
      for (let from = 0; from < SCREEN_MAX_ROWS; from += SCREEN_PAGE) {
        const res = await base().range(from, from + SCREEN_PAGE - 1);
        if (res.error) throw res.error;
        const batch = res.data || [];
        if (typeof res.count === "number") total = res.count;
        for (let i = 0; i < batch.length; i++) rows.push(batch[i]);
        if (batch.length < SCREEN_PAGE) break;
      }
      return { rows: rows, total: total };
    }

    /* بيتنادى قبل رسم أي شاشة: بيجيب شريحة الشاشة لو الشريحة اتغيّرت */
    async function ensureScreenData(force) {
      const scope = screenTransferScope();
      const r = reportRangeValues();
      const key = scope === "period" ? "period:" + r.from + ":" + r.to : scope;
      if (!force && key === loadedTransferScope) return;
      loadedTransferScope = key;
      try {
        const res = await fetchTransfersFor(scope);
        state.transfers = res.rows.map(mapTransferRow);
        window.__v202Slice = { got: res.rows.length, total: res.total };
        loadedTransferNote = (res.total !== null && res.total > res.rows.length)
          ? ("بيتم عرض " + res.rows.length.toLocaleString("en-US") + " من " + res.total.toLocaleString("en-US") +
             " سجل. اختَر فترة أضيق أو استخدم التصدير لبقية السجلات.")
          : "";
      } catch (e) {
        loadedTransferNote = "تعذر تحميل سجلات الشاشة: " + pgErrorText(e);
      }
      /* v202 — الشاشات اللي فيها تبويب «محلول / تم الاستلام» بتجيب آخر ٢٠٠
         مغلق لما الشاشة تفتح، مرة واحدة، عشان التبويب يفضل شغال زي الأول. */
      try {
        if (activeScreen === "errors" && !closedTailLoaded.errors) {
          closedTailLoaded.errors = true;
          const res = await sb.from("transfer_errors").select("*")
            .eq("is_resolved", true).order("created_at", { ascending: false }).range(0, 199);
          if (!res.error && res.data) state.errors = state.errors.concat(res.data.map(mapErrorRow));
        }
        if (activeScreen === "relations" && !closedTailLoaded.relations) {
          closedTailLoaded.relations = true;
          const res = await sb.from("relations_cases").select("*")
            .neq("case_status", "pending").order("opened_at", { ascending: false }).range(0, 199);
          if (!res.error && res.data) state.relationsCases = state.relationsCases.concat(res.data.map(mapRelationRow));
        }
      } catch (e) { /* ما نمنعش الشاشة */ }
    }
    const closedTailLoaded = { errors: false, relations: false };

    /* v202 — نفس إضافة بيانات الأرشفة لأي سطر، بقت على مستوى الموديول عشان
       mapTransferRow يستخدمها في التحميل الأول وفي شرائح التقارير. */
    function withArchivedFields(obj, r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      obj.archiveReason = r.archive_reason || "";
      obj.archivedAt = r.archived_at || "";
      obj.archivedAtText = formatTimestamp(r.archived_at);
      obj.archivedByName = nameOf(r.archived_by);
      obj.unarchiveReason = r.unarchive_reason || "";
      obj.unarchivedAt = r.unarchived_at || "";
      obj.unarchivedByName = nameOf(r.unarchived_by);
      return obj;
    }

    function mapErrorRow(r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      return withArchivedFields({
          id: r.id,
          transferId: r.transfer_id || null,
          branchCode: r.branch_code,
          branch: r.branch || (r.branch_code == null ? "-" : String(r.branch_code)),
          accN: r.acc_n || "",
          codeYear: r.code_year,
          codeMonth: r.code_month,
          patientName: r.patient_name || "",
          contract: r.contract || "",
          mistake: r.mistake || "",
          notes: r.notes || "",
          resolved: Boolean(r.is_resolved),
          resolvedAt: r.resolved_at || "",
          deliveredStatus: r.is_resolved ? "تم التسليم" : "معلق",
          createdBy: r.created_by || "",
          createdByName: nameOf(r.created_by) || "-",
          createdAt: r.created_at || "",
          createdAtText: formatTimestamp(r.created_at),
          archived: Boolean(r.is_archived),
          isManualEntry: r.is_manual_entry !== false
        }, r);
    }

    function mapRelationRow(r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      return withArchivedFields({
          id: r.id,
          transferId: r.transfer_id || null,
          barcode: r.barcode_full || "",
          branchName: r.branch_name || "",
          repName: r.rep_name || "",
          codeYear: r.code_year,
          codeMonth: r.code_month,
          notes: r.follow_up_notes || "",
          status: r.case_status || "pending",
          openedBy: r.opened_by || "",
          openedByName: nameOf(r.opened_by) || "-",
          createdAt: r.opened_at || "",
          openedAtText: formatTimestamp(r.opened_at),
          receivedAtText: formatTimestamp(r.received_at),
          receivedBy: r.received_by || "",
          receivedByName: nameOf(r.received_by),
          resolutionNotes: r.resolution_notes || "",
          archived: Boolean(r.is_archived)
        }, r);
    }

    /* v202 — نفس تحويل صف قاعدة البيانات لسطر الشاشة، مستخدم في التحميل
       الأول وفي تحميل شرائح التقارير، عشان الشكل يفضل واحد. */
    function mapTransferRow(r) {
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };
      return withArchivedFields({
          id: r.id,
          barcode: r.barcode_full || "",
          method: r.entry_method || "barcode",
          branchCode: r.branch_code,
          branchName: r.branch_name || "",
          year: r.code_year == null ? "--" : String(r.code_year),
          month: r.code_month == null ? "--" : String(r.code_month),
          seq: r.sequence_no == null ? "-" : String(r.sequence_no),
          status: r.status || "delivered_to_sorting",
          receivedBy: r.received_by || "",
          receivedByName: nameOf(r.received_by) || "-",
          createdAt: r.received_at || "",
          createdAtText: formatTimestamp(r.received_at),
          archived: Boolean(r.is_archived),
          cancelReason: r.cancel_reason || "",
          deliveredAtText: formatTimestamp(r.delivered_to_sorting_at),
          cancelledAtText: formatTimestamp(r.cancelled_at),
          cancelledByName: nameOf(r.cancelled_by),
          relationsRepName: r.relations_rep_name || "",
          relationsNotes: r.relations_notes || "",
          receiptNotes: r.receipt_notes || "",
          /* v110 — اسم المريض والشركة من صف التحويل (لو العمودين موجودين) */
          patientName: r.patient_name || "",
          contract: r.contract || "",
          exceptionGrantedBy: r.exception_granted_by || "",
          exceptionNotes: r.exception_notes || ""
        }, r);
    }

    /* ---------------- تحميل كل البيانات من Supabase ---------------- */

    async function loadEverything() {
      loadErrors = [];
      /* v201 — التحميل بقى بصفحات لحد آخر صف.
         قبل كده كان select("*") من غير paging، وPostgREST بيرجّع أول صفحة بس
         (1000 صف افتراضيًا) من غير أي خطأ، فالصفوف الأقدم كانت بتختفي من السجل
         والتقارير من غير ما حد يعرف. دلوقتي: صفحة ورا صفحة بترتيب ثابت (العمود
         اللي الشاشة بتترتب بيه + id ككسر تعادل)، وبنقارن اللي وصل بالعدد الحقيقي
         اللي القاعدة بترجعه؛ أي فرق بيظهر في شريط تحذير — مفيش قص صامت. */
      const PAGE_SIZE = 1000;
      const grab = async function (table, configure, opts) {
        opts = opts || {};
        const capped = {};
        const rows = [];
        let from = 0;
        let total = null;
        let useTiebreak = opts.tiebreak !== false;
        const page = async function (start) {
          // Wildcard expands only to columns actually installed on this project.
          let q = sb.from(table).select("*", { count: "exact" });
          if (configure) q = configure(q) || q;
          if (useTiebreak) q = q.order("id", { ascending: true });
          return await q.range(start, start + PAGE_SIZE - 1);
        };
        try {
          for (let guard = 0; guard < 20000; guard++) {
            let res = await page(from);
            if (res.error && useTiebreak && from === 0) {
              /* مفيش عمود id في الجدول ده — نكمل من غير كسر التعادل */
              useTiebreak = false;
              res = await page(0);
            }
            if (res.error) throw res.error;
            const batch = res.data || [];
            if (typeof res.count === "number") total = res.count;
            for (let k = 0; k < batch.length; k++) rows.push(batch[k]);
            loadProgress(table, rows.length);
            if (batch.length < PAGE_SIZE) break;
            if (opts.max && rows.length >= opts.max) { capped.table = table; capped.total = total; break; }
            from += PAGE_SIZE;
          }
          if (!opts.limited && !opts.max && total !== null && rows.length < total) {
            loadErrors.push({
              table: table,
              message: "اتقرأ " + rows.length + " صف من " + total + " — الصفحات مش مكتملة",
              raw: null
            });
          }
          return rows;
        } catch (e) {
          loadErrors.push({ table: table, message: pgErrorText(e), raw: e });
          return null;
        }
      };

      /* سطر التقدّم تحت السبينر: بيقول كام جدول وكام صف وصلوا فعلًا */
      let tablesDone = 0;
      let rowsSeen = 0;
      const loadProgress = function (table, count) {
        if (typeof count === "number") rowsSeen = rowsSeen + (count - (loadProgress._last[table] || 0));
        loadProgress._last[table] = typeof count === "number" ? count : 0;
        const el = document.getElementById("bootLoadNote");
        if (el) el.textContent = "تم تحميل " + tablesDone + " من " + LOAD_DEFS_COUNT + " جدول — " + rowsSeen.toLocaleString("en-US") + " صف";
      };
      loadProgress._last = Object.create(null);
      let LOAD_DEFS_COUNT = 0;

      /* v202 — الجداول الكبيرة بقيت بشرائح: اليوم للشغل اليومي، المفتوح
         للأخطاء والعلاقات، الشهر الحالي للاستثناءات والإنزال. الجداول
         المرجعية (فروع، عقود، صلاحيات...) تفضل كاملة لأنها صغيرة. */
      const todayStartIso = cairoMidnightIso(todayCairoStr());
      const monthStartIso = cairoMidnightIso(firstDayOfCairoMonthStr());
      const defs = [
        ["profiles", function (q) { return q.order("created_at", { ascending: true }); }],
        ["roles", null],
        ["permissions", null],
        ["role_permissions", null],
        ["user_permission_overrides", null],
        ["branches", function (q) { return q.order("branch_code", { ascending: true }); }],
        ["contracts", function (q) { return q.order("contract_name", { ascending: true }); }],
        ["exception_authorities", function (q) { return q.order("person_name", { ascending: true }); }],
        ["relations_reps", function (q) { return q.order("rep_name", { ascending: true }); }],
        ["error_catalog", function (q) { return q.order("mistake_title", { ascending: true }); }],
        ["ui_lookup_lists", function (q) { return q.order("sort_order", { ascending: true }); }],
        ["ui_settings", function (q) { return q.order("updated_at", { ascending: false }).limit(1); }, { limited: true, tiebreak: false }],
        ["ui_navigation_items", function (q) { return q.order("sort_order", { ascending: true }); }],
        /* الشريحة اليومية بتيجي من ensureScreenData، فمفيش تحميل كامل هنا */
        ["transfers", function (q) { return q.gte("received_at", todayStartIso).order("received_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["transfer_errors", function (q) { return q.eq("is_resolved", false).order("created_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["relations_cases", function (q) { return q.eq("case_status", "pending").order("opened_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["transfer_exceptions", function (q) { return q.gte("approved_at", monthStartIso).order("approved_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["branch_dispatches", function (q) { return q.gte("dispatched_at", monthStartIso).order("dispatched_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        /* تاريخ الكود بقى من الدالة المخصصة، فمش محتاجين الجدول كله في الذاكرة */
        ["transfer_lifecycle_events", function (q) { return q.order("occurred_at", { ascending: false }); }, { max: SCREEN_PAGE }],
        ["audit_logs", function (q) { return q.order("created_at", { ascending: false }).limit(500); }, { limited: true }]
      ];
      LOAD_DEFS_COUNT = defs.length;
      LOAD_DEFS_COUNT = defs.length;

      /* v202 — الشاشات بتحمّل المفتوح بس؛ فلتر «تم الحل» / «تم الاستلام» محتاج
         آخر السطور المغلقة كمان، عشان الشاشة تفضل زي ما هي. شريحة صغيرة، ومرة واحدة. */
      const closedTail = async function (table, col, val, n) {
        try {
          const res = await sb.from(table).select("*", { count: "exact" })
            .eq(col, val).order("created_at", { ascending: false }).range(0, n - 1);
          if (res.error) throw res.error;
          return res.data || [];
        } catch (e) { return []; }
      };

      const loaded = await Promise.all(defs.map(function (d) {
        return grab(d[0], d[1], d[2]).then(function (r) { tablesDone += 1; loadProgress(d[0], null); return r; });
      }));
      const T = {};
      defs.forEach(function (d, i) { T[d[0]] = loaded[i] || []; });

      /* آخر 200 خطأ تم حله، وآخر 200 ملف علاقات تم استلامه */
      T.transfer_errors = T.transfer_errors.concat(await closedTail("transfer_errors", "is_resolved", true, 200));
      try {
        const relRes = await sb.from("relations_cases").select("*", { count: "exact" })
          .neq("case_status", "pending").order("opened_at", { ascending: false }).range(0, 199);
        if (!relRes.error) T.relations_cases = T.relations_cases.concat(relRes.data || []);
      } catch (e) {}

      if (loaded[0] === null) {
        const err = loadErrors.find(function (e) { return e.table === "profiles"; });
        throw (err && err.raw) || new Error("تعذر قراءة جدول profiles");
      }

      /* ---------- أسماء المستخدمين ---------- */
      Object.keys(profileNames).forEach(function (k) { delete profileNames[k]; });
      T.profiles.forEach(function (p) { profileNames[p.id] = p.full_name || p.username || "مستخدم"; });
      const nameOf = function (id) { return id ? profileNames[id] || "" : ""; };

      /* ---------- الأدوار والصلاحيات ---------- */
      permCatalog = T.permissions;
      refreshPermCatalog();
      roleCatalog = T.roles;
      rolePermLinks = T.role_permissions;
      const permById = {};
      permCatalog.forEach(function (p) { permById[p.id] = p; });
      const permsByRole = {};
      rolePermLinks.forEach(function (rp) { (permsByRole[rp.role_id] = permsByRole[rp.role_id] || []).push(rp.permission_id); });
      const overridesByUser = {};
      T.user_permission_overrides.forEach(function (o) { (overridesByUser[o.user_id] = overridesByUser[o.user_id] || []).push(o); });
      const permsTableEmpty = permCatalog.length === 0;

      function roleOfProfile(p) {
        return p.role_id
          ? roleCatalog.find(function (r) { return r.id === p.role_id; })
          : roleCatalog.find(function (r) { return r.role_key === p.role; });
      }
      function permsForProfile(p) {
        const role = roleOfProfile(p);
        const roleKey = (role && role.role_key) || p.role || "";
        if (roleKey === "admin") return ["*"];
        const keys = new Set();
        if (permsTableEmpty) {
          (DEFAULT_ROLE_PERMS[p.role] || DEFAULT_ROLE_PERMS.reviewer).forEach(function (k) { keys.add(k); });
        } else if (role) {
          (permsByRole[role.id] || []).forEach(function (pid) {
            const perm = permById[pid];
            if (perm && perm.perm_key) keys.add(perm.perm_key);
          });
        }
        (overridesByUser[p.id] || []).forEach(function (o) {
          const perm = permById[o.permission_id];
          if (!perm || !perm.perm_key) return;
          if (o.is_granted) keys.add(perm.perm_key);
          else keys.delete(perm.perm_key);
        });
        return Array.from(keys);
      }

      state.users = T.profiles.map(function (p) {
        const role = roleOfProfile(p);
        const roleKey = (role && role.role_key) || p.role || "reviewer";
        return {
          id: p.id,
          username: p.username || "",
          fullName: p.full_name || p.username || "مستخدم",
          role: roleKey,
          roleId: p.role_id || null,
          active: p.is_active !== false,
          dataScope: roleKey === "admin" || roleKey === "supervisor" ? "all" : "own",
          permissions: permsForProfile(p)
        };
      });
      profileRow = T.profiles.find(function (p) { return p.id === currentProfileId; }) || null;
      state.currentUser = profileRow ? (state.users.find(function (u) { return u.id === profileRow.id; }) || null) : null;

      /* ---------- الفروع ---------- */
      branchesFallbackUsed = false;
      BRANCHES = T.branches
        .filter(function (b) { return b.is_active !== false; })
        .map(function (b) { return { code: b.branch_code, name: b.branch_name, id: b.id }; });
      if (!BRANCHES.length) {
        BRANCHES = DEFAULT_BRANCHES.map(function (b) { return { code: b.code, name: b.name }; });
        branchesFallbackUsed = true;
      }
      /* v155 — محرّك الأكواد يقرا أسماء الفروع من نفس القايمة اللي على الشاشة */
      syncParserBranches();
      state.branches = BRANCHES.map(function (b) { return { code: b.code, name: b.name }; });

      /* ---------- القوائم المرجعية ---------- */
      const listOf = function (type) {
        return T.ui_lookup_lists
          .filter(function (x) { return String(x.list_type || "").toLowerCase() === type && x.is_active !== false; })
          .map(function (x) { return x.item_value; });
      };
      lookupIds.mistakes = {};
      lookupIds.relationsReps = {};
      lookupIds.contracts = {};
      lookupIds.authorities = {};
      const catalogRows = T.error_catalog.filter(function (x) { return x.is_active !== false; });
      catalogRows.forEach(function (x) { if (x.mistake_title) lookupIds.mistakes[x.mistake_title] = x.id; });
      const repRows = T.relations_reps.filter(function (x) { return x.is_active !== false; });
      repRows.forEach(function (x) { if (x.rep_name) lookupIds.relationsReps[x.rep_name] = x.id; });
      const contractRows = T.contracts.filter(function (x) { return x.is_active !== false; });
      contractRows.forEach(function (x) { if (x.contract_name) lookupIds.contracts[x.contract_name] = x.id; });
      const authorityRows = T.exception_authorities.filter(function (x) { return x.is_active !== false; });
      authorityRows.forEach(function (x) { if (x.person_name) lookupIds.authorities[x.person_name] = x.id; });

      state.lookups = {
        mistakes: uniqueStrings(catalogRows.map(function (x) { return x.mistake_title; }).concat(listOf("mistake"))),
        relationsReps: uniqueStrings(repRows.map(function (x) { return x.rep_name; }).concat(listOf("relations_rep"))),
        contracts: uniqueStrings(contractRows.map(function (x) { return x.contract_name; }).concat(listOf("contract"))),
        authorities: uniqueStrings(authorityRows.map(function (x) { return x.person_name; }).concat(listOf("authority")))
      };
      lookupsFallbackUsed = [];
      Object.keys(DEFAULT_LOOKUPS).forEach(function (k) {
        if (!state.lookups[k].length) {
          state.lookups[k] = DEFAULT_LOOKUPS[k].slice();
          lookupsFallbackUsed.push(k);
        }
      });

      /* v153 — نسخة إدارية من كل القوائم المرجعية، بالمعطّل والمفعّل،
         عشان شاشة الإدارة تقدر تعطّل عنصر غلط وترجّعه. */
      state.lookupAdmin = {
        branch: T.branches.map(function (b) {
          return { id: b.id, value: b.branch_name, code: String(b.branch_code), active: b.is_active !== false };
        }),
        mistake: T.error_catalog.map(function (x) {
          return { id: x.id, value: x.mistake_title, code: "", active: x.is_active !== false };
        }),
        relations_rep: T.relations_reps.map(function (x) {
          return { id: x.id, value: x.rep_name, code: "", active: x.is_active !== false };
        }),
        contract: T.contracts.map(function (x) {
          return { id: x.id, value: x.contract_name, code: "", active: x.is_active !== false };
        }),
        authority: T.exception_authorities.map(function (x) {
          return { id: x.id, value: x.person_name, code: "", active: x.is_active !== false };
        })
      };

      /* ---------- إعدادات الواجهة والقائمة ---------- */
      uiSettingsRow = T.ui_settings.length ? T.ui_settings[0] : null;
      uiSettingsId = uiSettingsRow ? uiSettingsRow.id : null;
      const mergedNav = mergeNavigation(T.ui_navigation_items);
      navIgnoredKeys = mergedNav.ignored;
      const nav = mergedNav.nav;
      state.ui = {
        appTitle: (uiSettingsRow && uiSettingsRow.app_title) || "نظام استلام ومتابعة التحويلات",
        companyName: (uiSettingsRow && uiSettingsRow.company_name) || "إدارة المراجعة والفرز",
        primaryColor: (uiSettingsRow && uiSettingsRow.primary_color) || "#0f4c81",
        darkMode: String((uiSettingsRow && uiSettingsRow.theme_mode) || "light").toLowerCase() === "dark",
        bannerActive: Boolean(uiSettingsRow && uiSettingsRow.is_banner_active),
        bannerText: (uiSettingsRow && uiSettingsRow.announcement_banner) || "",
        nav: nav
      };

      /* ---------- السجلات ---------- */
      state.transfers = T.transfers.map(mapTransferRow);

      state.errors = T.transfer_errors.map(mapErrorRow);

      backfillTransferProfiles();

      state.relationsCases = T.relations_cases.map(mapRelationRow);

      state.exceptions = T.transfer_exceptions.map(function (r) {
        return withArchivedFields({
          id: r.id,
          transferId: r.transfer_id || null,
          barcode: r.barcode_full || "",
          branchName: r.branch_name || "",
          grantedBy: r.granted_by_name || "",
          codeYear: r.code_year,
          codeMonth: r.code_month,
          internalResp: r.internal_responsible_name || "",
          notes: r.exception_notes || "",
          approvedBy: r.approved_by || "",
          approvedByName: nameOf(r.approved_by) || "-",
          createdAt: r.approved_at || "",
          approvedAtText: formatTimestamp(r.approved_at),
          archived: Boolean(r.is_archived)
        }, r);
      });

      state.dispatches = T.branch_dispatches.map(function (r) {
        return withArchivedFields({
          id: r.id,
          transferId: r.transfer_id || null,
          barcode: r.barcode_full || "",
          patientName: "",
          contractName: "",
          originalBranchCode: r.original_branch_code,
          originalBranchName: r.original_branch_name || "",
          targetBranchCode: r.target_branch_code,
          targetBranchName: r.target_branch_name || "",
          notes: r.notes || "",
          dispatchedBy: r.dispatched_by || "",
          dispatchedByName: nameOf(r.dispatched_by) || "-",
          createdAt: r.dispatched_at || "",
          dispatchedAtText: formatTimestamp(r.dispatched_at),
          archived: Boolean(r.is_archived),
          hasRestoreMetadata: Object.prototype.hasOwnProperty.call(r,"unarchive_reason")
            && Object.prototype.hasOwnProperty.call(r,"unarchived_at")
            && Object.prototype.hasOwnProperty.call(r,"unarchived_by")
        }, r);
      });

      state.lifecycle = T.transfer_lifecycle_events.map(function (r) {
        return {
          id: r.id,
          barcode: r.barcode_full || "",
          transferId: r.transfer_id || null,
          type: r.event_type || "",
          title: r.event_title_ar || "",
          details: r.event_details || "",
          fromStatus: r.from_status || "",
          toStatus: r.to_status || "",
          branchName: r.branch_name || "",
          actorName: r.actor_name || "",
          actorId: r.actor_id || "",
          createdAt: r.occurred_at || "",
          at: formatTimestamp(r.occurred_at)
        };
      });

      state.auditLogs = T.audit_logs.map(function (r) {
        const d = r.new_data && typeof r.new_data === "object" ? r.new_data : {};
        return {
          id: r.id,
          at: d.at || formatTimestamp(r.created_at),
          actorId: r.actor_id || "",
          actorName: d.actor_name || nameOf(r.actor_id) || "غير معروف",
          actorRole: d.actor_role || "",
          screen: d.screen || r.entity_type || "",
          actionTitle: r.action || "",
          barcode: d.barcode || r.entity_id || "-",
          branchName: d.branch_name || "-",
          createdAt: r.created_at || ""
        };
      });

      state.archivedItems = buildArchiveList();
      refreshStoredBranchNames();
    }

    /* v155 — الأسماء القديمة اللي اتخزنت وقت الاستلام (زي «فرع 081» أو فاضية)
       بتتعرض باسم الفرع الحقيقي من جدول الفروع. البيانات نفسها ما بتتغيّرش. */
    function refreshStoredBranchNames() {
      const placeholder = /^\s*فرع\s*0*\d+\s*$/;
      const nameOf = function (code) {
        const b = (BRANCHES || []).find(function (x) { return String(x.code) === String(code); });
        return b && String(b.name || '').trim() ? b.name : '';
      };
      const fix = function (row, codeField, nameField) {
        if (!row) return;
        const real = nameOf(row[codeField]);
        if (!real) return;
        row[nameField] = real;   /* v155 — الاسم المعروض دايمًا من جدول الفروع */
      };
      (state.transfers || []).forEach(function (t) { fix(t, 'branchCode', 'branchName'); });
      (state.errors || []).forEach(function (e) { fix(e, 'branchCode', 'branch'); });
      (state.relationsCases || []).forEach(function (r) { fix(r, 'branchCode', 'branchName'); });
      (state.dispatches || []).forEach(function (d) {
        const real = nameOf(d.targetBranchCode);
        if (real) d.targetBranchName = real;
      });
      (state.lifecycle || []).forEach(function (ev) {
        const real = nameOf(ev.branchCode);
        if (real) ev.branchName = real;
      });
    }

    /* v151 — الحركة اللي بتتكتب من المخزن (تريجر الاستلام/الأرشفة/حل الخطأ)
       بتوصل هنا فورًا، عشان سجل النشاط يعرضها من غير ما الصفحة تتحدّث. */
    window.addEventListener("alfa:audit-row", function (ev) {
      const r = ev && ev.detail;
      if (!r || !Array.isArray(state.auditLogs)) return;
      const d = r.new_data && typeof r.new_data === "object" ? r.new_data : {};
      const entry = {
        id: r.id, at: d.at || formatTimestamp(r.created_at), actorId: r.actor_id || "",
        actorName: d.actor_name || "غير معروف", actorRole: d.actor_role || "",
        screen: d.screen || r.entity_type || "", actionTitle: r.action || "",
        barcode: d.barcode || r.entity_id || "-", branchName: d.branch_name || "-",
        createdAt: r.created_at || ""
      };
      if (state.auditLogs.some(function (x) { return sameId(x.id, entry.id); })) return;
      state.auditLogs.unshift(entry);
      try { if (activeScreen === "admin") renderAdminPanels(); } catch (e) {}
    });
    window.addEventListener("alfa:life-event", function (ev) {
      const r = ev && ev.detail;
      if (!r || !Array.isArray(state.lifecycle)) return;
      if (state.lifecycle.some(function (x) { return sameId(x.id, r.id); })) return;
      state.lifecycle.push({
        id: r.id, barcode: r.barcode_full, transferId: r.transfer_id, type: r.event_type,
        title: r.event_title_ar || "", details: r.event_details || "",
        branchName: r.branch_name || "", actorName: r.actor_name || "", actorId: r.actor_id || "",
        createdAt: r.occurred_at || "", at: formatTimestamp(r.occurred_at)
      });
    });

    function buildArchiveList() {
      const list = [];
      const archivedTransfers = scopeRows(state.transfers, "receivedBy").filter(function (t) { return t.archived; });
      archivedTransfers.forEach(function (t) {
        list.push({
          table: "transfers", kind: "كود", ref: t.barcode,
          statusLabel: (STATUS_LABELS[t.status] || {}).text || t.status,
          reason: t.archiveReason || "بدون سبب", by: t.archivedByName || "-",
          at: t.archivedAtText || "-", atIso: t.archivedAt || "", rawId: t.id,
          withRows: childrenSummary(codeChildren(t.barcode))
        });
      });
      /* سطور اتعملت أرشيف لوحدها قبل قاعدة «الكود كله»: بتتعرض عشان ما تختفيش،
         ومفيش زرار عليها — بتتصحح بسكربت المطابقة. */
      const orphanSpecs = [
        { table: "transfer_errors", kind: "خطأ", rows: scopeRows(state.errors || [], "createdBy"), ref: function (e) { return e.accN; } },
        { table: "relations_cases", kind: "ملف علاقات", rows: scopeRows(state.relationsCases || [], "openedBy"), ref: function (r) { return r.barcode; } },
        { table: "transfer_exceptions", kind: "استثناء", rows: scopeRows(state.exceptions || [], "approvedBy"), ref: function (x) { return x.barcode; } },
        { table: "branch_dispatches", kind: "إنزال", rows: scopeRows(state.dispatches || [], "dispatchedBy"), ref: function (d) { return d.barcode; } }
      ];
      orphanSpecs.forEach(function (spec) {
        spec.rows.filter(function (row) {
          return row.archived && !archivedTransfers.some(function (t) { return String(t.barcode) === String(spec.ref(row) || ""); });
        }).forEach(function (row) {
          list.push({
            table: spec.table, kind: spec.kind + " — سطر من غير كود مؤرشف", ref: spec.ref(row) || "-",
            statusLabel: "", orphan: true,
            reason: row.archiveReason || "بدون سبب", by: row.archivedByName || "-",
            at: row.archivedAtText || "-", atIso: row.archivedAt || "", rawId: row.id
          });
        });
      });
      list.sort(function (a, b) { return String(b.atIso).localeCompare(String(a.atIso)); });
      return list;
    }

    function buildArchiveListRowLevelLegacy() {
      const list = [];
      scopeRows(state.transfers, "receivedBy").filter(function (t) { return t.archived; }).forEach(function (t) {
        list.push({
          table: "transfers", kind: "تحويل", ref: t.barcode,
          statusLabel: (STATUS_LABELS[t.status] || {}).text || t.status,
          reason: t.archiveReason || "بدون سبب", by: t.archivedByName || "-",
          at: t.archivedAtText || "-", atIso: t.archivedAt || "", rawId: t.id
        });
      });
      scopeRows(state.errors, "createdBy").filter(function (e) { return e.archived; }).forEach(function (e) {
        list.push({
          table: "transfer_errors", kind: "خطأ", ref: e.accN + " - " + e.branch,
          statusLabel: e.resolved ? "تم التسليم" : "معلق",
          reason: e.archiveReason || "بدون سبب", by: e.archivedByName || "-",
          at: e.archivedAtText || "-", atIso: e.archivedAt || "", rawId: e.id
        });
      });
      scopeRows(state.dispatches, "dispatchedBy").filter(function (d) { return d.archived; }).forEach(function (d) {
        list.push({
          table: "branch_dispatches", kind: "إنزال فرع", ref: d.barcode + " -> " + d.targetBranchName,
          statusLabel: "تم الإنزال",
          reason: d.archiveReason || "بدون سبب", by: d.archivedByName || "-",
          at: d.archivedAtText || "-", atIso: d.archivedAt || "", rawId: d.id
        });
      });
      scopeRows(state.exceptions || [], "approvedBy").filter(function (x) { return x.archived; }).forEach(function (x) {
        list.push({
          table: "transfer_exceptions", kind: "استثناء", ref: (x.barcode || "-") + " - " + (x.branchName || "-"),
          statusLabel: "التحويل مستلم",
          reason: x.archiveReason || "بدون سبب", by: x.archivedByName || "-",
          at: x.archivedAtText || "-", atIso: x.archivedAt || "", rawId: x.id
        });
      });
      list.sort(function (a, b) { return String(b.atIso).localeCompare(String(a.atIso)); });
      return list;
    }

    /* الحفظ يتم الآن لكل عملية على حدة داخل جداول Supabase، لذلك لم يعد هناك حفظ عام للحالة */
    /* الحفظ يتم الآن لكل عملية على حدة داخل جداول Supabase، لذلك لم يعد هناك حفظ عام للحالة */
    function saveState() {}

    function showToast(msg) {
      const el = document.getElementById("toast");
      if (!el) return;
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
    }

    function getCurrentUser() {
      if (state && state.currentUser) return state.currentUser;
      return { id: "", fullName: "-", role: "", active: false, permissions: [], dataScope: "own" };
    }

    function isActiveAdmin() {
      const user = getCurrentUser();
      return Boolean(user && user.active && user.role === "admin");
    }

    /* كل الفحوص في الواجهة تمر من هنا بمفتاح قاعدة البيانات.
       - المدير النشط يملك "*" فيرى ويعمل كل شيء كما كان.
       - إذا لم تصل أي صلاحية لهذا المستخدم (قائمة فارغة أو غير موجودة) نرجع
         إلى صلاحيات الدور المضمنة حتى تظل الشاشات تعمل.
       - الأسماء القديمة غير الموجودة في جدول permissions تُترجم إلى مفتاحها. */
    function hasPerm(perm) {
      const user = getCurrentUser();
      if (!user || !user.active) return false;
      const perms = Array.isArray(user.permissions) && user.permissions.length
        ? user.permissions
        : (DEFAULT_ROLE_PERMS[user.role] || DEFAULT_ROLE_PERMS.reviewer || []);
      if (perms.includes("*")) return true;
      const wanted = resolvePermKey(perm);
      if (!wanted) return false;
      if (perms.includes(wanted)) return true;
      const legacy = PERM_ALIAS_BACK[wanted] || [];
      for (let i = 0; i < legacy.length; i++) {
        if (perms.includes(legacy[i])) return true;
      }
      return false;
    }

    function requirePerm(perm, message) {
      if (hasPerm(perm)) return true;
      showToast(message || "ليس لديك صلاحية لهذا الإجراء");
      return false;
    }

    /* v39 — النطاق بيتحدد بالدور بس، زي دالة can_read_all() في القاعدة بالظبط:
       أدمن نشط أو دور supervisor = كل البيانات، أي حد تاني = بياناته فقط. */
    function scopeOfUser(u) {
      if (!u || !u.active) return "own";
      return u.role === "admin" || u.role === "supervisor" ? "all" : "own";
    }

    function myDataScope() {
      return scopeOfUser(getCurrentUser());
    }

    /* هل الكود ده تابع لسجل يخص المستخدم الحالي؟ (للأدمن والمشرف: دايمًا آه) */
    function ownsRelationCase(r) {
      const uid = String(getCurrentUser().id || "");
      return Boolean(uid) && (String(r.openedBy || "") === uid || String(r.receivedBy || "") === uid);
    }

    function scopeRelations(list) {
      const arr = Array.isArray(list) ? list : [];
      return myDataScope() === "all" ? arr : arr.filter(ownsRelationCase);
    }

    function codeInMyScope(code) {
      if (myDataScope() === "all") return true;
      const c = String(code || "");
      if (!c) return false;
      const uid = String(getCurrentUser().id || "");
      if (!uid) return false;
      return state.transfers.some((t) => t.barcode === c && String(t.receivedBy || "") === uid) ||
        state.errors.some((e) => e.accN === c && String(e.createdBy || "") === uid) ||
        state.dispatches.some((d) => d.barcode === c && String(d.dispatchedBy || "") === uid) ||
        state.exceptions.some((x) => x.barcode === c && String(x.approvedBy || "") === uid) ||
        state.relationsCases.some((r) => r.barcode === c && ownsRelationCase(r));
    }

    function scopeRows(list, ownerField) {
      const arr = Array.isArray(list) ? list : [];
      if (myDataScope() === "all") return arr;
      const uid = String(getCurrentUser().id);
      return arr.filter((x) => String(x[ownerField] || "") === uid);
    }

    /* ============================================================
       v89 — شاشات الشغل: سطور المستخدم نفسه بس.
       سجل المراجعة، الأخطاء (والسجل بتاعها)، العلاقات، الاستثناءات:
       كل واحد بيشوف شغله هو بس، حتى الأدمن والمشرف.
       التقارير والبحث بالكود لسه بيستخدموا scopeRows / scopeRelations
       و codeInMyScope زي ما هم، فبيشوفوا كل حاجة من غير أي تغيير.
       ده عرض بس: مفيش أي قراءة أو كتابة في القاعدة اتغيرت.
       ============================================================ */
    function ownRows(list, ownerField) {
      const arr = Array.isArray(list) ? list : [];
      const uid = String(getCurrentUser().id || "");
      if (!uid) return [];
      return arr.filter((x) => String(x[ownerField] || "") === uid);
    }

    function ownRelations(list) {
      const arr = Array.isArray(list) ? list : [];
      return arr.filter(ownsRelationCase);
    }

    /* ============================================================
       v90 — نطاق القائمة: «سجلي» أو «كل السجلات».
       خمس قوائم: سجل المراجعة، شيت الأخطاء (+أرشيفه)، سجل متابعة
       الأخطاء، معلقات العلاقات (+المستلَم)، سجل الاستثناءات (+المكتمل).
       v91 — بقت ستة: اتضاف سجل التحويلات المستلمة في شاشة الاستلام
       (الجدول بس، فورم الاستلام نفسه فضل مشترك زي ما هو).
       كل قائمة ليها اختيار فوقها، بيفتح على «سجلي» دايمًا، ولو المستخدم
       غيّره لـ«كل السجلات» بيفضل كده لنفس المستخدم على نفس الجهاز لحد
       ما يرجّعه. التقارير والبحث بالكود مالهمش اختيار وبيشوفوا كل حاجة.
       ده عرض بس: مفيش أي قراءة أو كتابة في القاعدة اتغيرت.
       ============================================================ */
    const SCOPE_LISTS = ["audit", "errors", "errorlog", "relations", "exceptions", "receiving"];
    const SCOPE_NOTES = {
      audit: {
        own: "الشاشة بتعرض حركاتك إنت بس — شغل باقي المستخدمين موجود في التقارير.",
        all: "الشاشة بتعرض حركات كل المستخدمين."
      },
      errors: {
        own: "الشيت ده بيعرض أخطاءك إنت بس — شغل باقي المراجعين موجود في التقارير.",
        all: "الشيت ده بيعرض كل الأخطاء المسجلة."
      },
      errorlog: {
        own: "السجل بيعرض حركات أخطائك إنت بس — شغل باقي المراجعين موجود في التقارير.",
        all: "السجل بيعرض حركات كل الأخطاء المسجلة."
      },
      relations: {
        own: "الشيت ده بيعرض ملفاتك إنت بس (اللي فتحتها أو استلمتها) — شغل باقي المراجعين موجود في التقارير.",
        all: "الشيت ده بيعرض كل ملفات العلاقات المفتوحة."
      },
      exceptions: {
        own: "السجل ده بيعرض استثناءاتك إنت بس — شغل باقي المراجعين موجود في التقارير.",
        all: "السجل ده بيعرض كل الاستثناءات المسجلة."
      },
      receiving: {
        own: "السجل ده بيعرض التحويلات اللي استلمتها إنت بس، والأخطاء اليدوية اللي سجلتها — شغل باقي المراجعين موجود في التقارير.",
        all: "السجل ده بيعرض كل التحويلات المستلمة عند كل المراجعين."
      }
    };

    /* المفتاح مربوط بالمستخدم والقائمة، فالاختيار ما بينقلش من شاشة لشاشة
       ولا من حساب لحساب على نفس الجهاز. */
    function scopeStoreKey(listKey) {
      const uid = String((getCurrentUser() && getCurrentUser().id) || "anon");
      return "transfers_v90_scope_" + uid + "_" + listKey;
    }

    function scopeChoice(listKey) {
      try {
        return localStorage.getItem(scopeStoreKey(listKey)) === "all" ? "all" : "own";
      } catch (e) {
        return "own"; /* التخزين مقفول في المتصفح: نرجع لـ«سجلي» */
      }
    }

    function setScopeChoice(listKey, value) {
      const v = value === "all" ? "all" : "own";
      try { localStorage.setItem(scopeStoreKey(listKey), v); } catch (e) { /* الجلسة الحالية بس */ }
      syncScopeSwitches();
      renderAll();
    }

    function syncScopeSwitches() {
      SCOPE_LISTS.forEach(function (key) {
        const sel = document.getElementById("scopeSel-" + key);
        const choice = scopeChoice(key);
        if (sel && sel.value !== choice) sel.value = choice;
        const note = document.getElementById("scopeNote-" + key);
        if (note) note.textContent = (SCOPE_NOTES[key] || {})[choice] || "";
      });
    }

    /* سطور القائمة حسب الاختيار.
       «كل السجلات» = كل اللي وصل للصفحة. المراجع لسه بيشوف اللي القاعدة
       بترجّعه له بس، فمفيش أي صلاحية اتوسّعت. */
    function screenRows(list, ownerField, listKey) {
      const arr = Array.isArray(list) ? list : [];
      return scopeChoice(listKey) === "all" ? arr : ownRows(arr, ownerField);
    }

    function screenRelations(list, listKey) {
      const arr = Array.isArray(list) ? list : [];
      return scopeChoice(listKey) === "all" ? arr : ownRelations(arr);
    }

    function toCairoDateStr(input) {
      if (!input) return "";
      const d = new Date(input);
      if (Number.isNaN(d.getTime())) return "";
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
    }

    function todayCairoStr() {
      return toCairoDateStr(new Date());
    }

    function shiftCairoDateStr(daysOffset) {
      const now = new Date();
      now.setDate(now.getDate() + daysOffset);
      return toCairoDateStr(now);
    }

    function firstDayOfCairoMonthStr() {
      const today = todayCairoStr();
      return today ? today.slice(0, 8) + "01" : "";
    }

    function getReportDateRange() {
      const fromVal = (document.getElementById("reportDateFrom")?.value || "").trim();
      const toVal = (document.getElementById("reportDateTo")?.value || "").trim();
      return { fromVal, toVal };
    }

    function isWithinReportPeriod(isoOrDate) {
      const { fromVal, toVal } = getReportDateRange();
      if (!fromVal && !toVal) return true;
      const recDay = toCairoDateStr(isoOrDate);
      if (!recDay) return false;
      if (fromVal && recDay < fromVal) return false;
      if (toVal && recDay > toVal) return false;
      return true;
    }

    function getPeriodLabelText() {
      const { fromVal, toVal } = getReportDateRange();
      if (!fromVal && !toVal) return "الفترة: كل الفترات";
      if (fromVal && toVal) return `الفترة: من ${fromVal} إلى ${toVal}`;
      if (fromVal) return `الفترة: من ${fromVal} حتى الآن`;
      return `الفترة: حتى ${toVal}`;
    }

    function nowFormatted() {
      return new Date().toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });
    }

    function canEditSameDay(createdIso, ownerId) {
      const user = getCurrentUser();
      if (!user || !user.active) return false;
      if (isActiveAdmin()) return true;
      return toCairoDateStr(createdIso) === todayCairoStr() && ownerId === user.id;
    }

    /* v39 — يطابق بالظبط قيد transfer_lifecycle_events_event_type_check في قاعدة البيانات.
       أي نوع حدث بره القائمة دي القاعدة هترفضه. لو القيد اتغير، غيّر القائمة دي معاه. */
    const LIFECYCLE_EVENT_TYPES = [
      "RECEIVED_VALID", "RECEIVED_PENDING_ERROR", "RECEIVED_PENDING_RELATIONS", "RECEIVED_EXCEPTION",
      "STATUS_CHANGED", "DELIVERED_TO_SORTING", "ERROR_LOGGED", "ERROR_UPDATED", "ERROR_RESOLVED",
      "DISPATCHED_TO_BRANCH", "DISPATCH_UPDATED", "ARCHIVED", "UNARCHIVED", "CANCELLED",
      "DELETED_FROM_ARCHIVE", "CODE_CHANGED"
    ];

    let pendingLifecycleAudit = null;
    const INITIAL_TRANSFER_EVENTS = new Set(["RECEIVED_VALID", "RECEIVED_PENDING_RELATIONS", "RECEIVED_EXCEPTION"]);

    async function confirmedLifecycleTransferId(linked, barcode) {
      if (!linked) return null;
      const known = realIdOf(linked.id);
      if (isPositiveDbInteger(known)) return known;
      // Recover only the exact persisted receipt, never an unrelated row sharing its barcode.
      if (!linked.receivedBy || !linked.createdAt) throw new Error("تعذّر تأكيد رقم التحويل. حدّث الصفحة وراجع تاريخ الكود قبل إعادة المحاولة.");
      const res = await sb.from("transfers").select("id").eq("barcode_full", barcode)
        .eq("received_by", linked.receivedBy).eq("received_at", linked.createdAt).limit(2);
      if (res.error) throw res.error;
      if (!Array.isArray(res.data) || res.data.length !== 1 || !isPositiveDbInteger(res.data[0].id)) {
        throw new Error("تعذّر تأكيد حفظ التحويل أو رقمه. حدّث الصفحة وراجع سجل الاستلام وتاريخ الكود قبل تكرار التسجيل.");
      }
      rememberRealId(linked.id, res.data[0]);
      return res.data[0].id;
    }

    async function readExistingReceiptEvent(transferId, type, barcode) {
      const result = await sb.from("transfer_lifecycle_events").select("*")
        .eq("transfer_id", transferId).eq("event_type", type).eq("barcode_full", barcode).limit(1);
      return !result.error && Array.isArray(result.data) ? result.data[0] || null : null;
    }

    function addLifecycleEvent(barcode, type, title, details, branchName, opts) {
      if (LIFECYCLE_EVENT_TYPES.indexOf(type) === -1) {
        console.error("نوع حدث غير مسموح في قاعدة البيانات:", type);
        return;
      }
      const user = getCurrentUser();
      pendingLifecycleAudit = {barcode, actorId:user?.id || "", time:Date.now()};
      const now = nowIso();
      const linked = state.transfers.find((t) => t.barcode === barcode && !t.archived);
      const ev = {
        id: uuid(),
        barcode,
        transferId: linked ? linked.id : null,
        type,
        title,
        details: details || "",
        branchName: branchName || "",
        actorName: user ? user.fullName : "النظام",
        actorId: user ? user.id : "",
        createdAt: now,
        at: nowFormatted()
      };
      enqueueWrite("تسجيل حركة الكود " + barcode, async () => {
        const transferId = await confirmedLifecycleTransferId(linked, barcode);
        ev.transferId = transferId;
        // Some projects already record receipt in the database trigger. Keep that event, not a second copy.
        const present = !(opts && opts.force) && transferId != null && INITIAL_TRANSFER_EVENTS.has(type)
          && await readExistingReceiptEvent(transferId, type, barcode);
        if (!present) {
          await dbInsert("transfer_lifecycle_events", {
            id: ev.id,
            barcode_full: barcode || null,
            transfer_id: transferId,
            event_type: type,
            event_title_ar: title,
            event_details: ev.details || null,
            branch_code: linked && linked.branchCode != null ? String(linked.branchCode) : null,
            branch_name: ev.branchName || null,
            actor_id: ev.actorId || null,
            actor_name: ev.actorName,
            occurred_at: now
          });
        }
        if (!present) {
          state.lifecycle.push(ev);
        } else if (!state.lifecycle.some(x => sameId(x.id, present.id) || (sameId(x.transferId, transferId) && x.type === type && x.barcode === barcode))) {
          state.lifecycle.push({ ...ev, id: present.id, title: present.event_title_ar || title,
            details: present.event_details || "", actorId: present.actor_id || "", actorName: present.actor_name || "-",
            branchName: present.branch_name || branchName || "", createdAt: present.occurred_at,
            at: formatTimestamp(present.occurred_at) });
        }
      });
    }

    function addAuditLog(screen, actionTitle, barcode, branchName) {
      const user = getCurrentUser();
      // Operational events already exist in lifecycle; do not persist them twice.
      // Administrative/security actions must ALWAYS remain in the audit log.
      const operationalScreens = ["الاستلام", "الأخطاء", "الإنزال", "العلاقات العامة", "الاستثناءات"];
      const isSameOperation = pendingLifecycleAudit && operationalScreens.includes(screen) &&
        pendingLifecycleAudit.barcode === barcode && pendingLifecycleAudit.actorId === (user?.id || "") &&
        Date.now() - pendingLifecycleAudit.time < 5000;
      // Consume marker exactly once: a later action on the same code is never suppressed.
      pendingLifecycleAudit = null;
      /* v149 — على المخزن المحلي مفيش تريجر بيكتب الحركة في سجل النشاط، فلو
         شيلناها هنا سجل النشاط بيفضل فاضي. في النسخة السحابية السلوك زي ما هو. */
      if (isSameOperation && !window.__ALFA_LOCAL_STORE) return;
      const now = nowIso();
      const entry = {
        id: uuid(),
        at: nowFormatted(),
        createdAt: now,
        actorId: user ? user.id : "",
        actorName: user ? user.fullName : "غير معروف",
        actorRole: user ? (ROLE_LABELS[user.role] || user.role) : "",
        screen,
        actionTitle,
        barcode: barcode || "-",
        branchName: branchName || "-"
      };
      enqueueWrite("تسجيل سجل المراجعة", async () => {
        await dbInsert("audit_logs", {
        id: entry.id,
        entity_type: screen,
        entity_id: entry.barcode,
        action: actionTitle,
        new_data: {
          actor_name: entry.actorName,
          actor_role: entry.actorRole,
          screen: entry.screen,
          barcode: entry.barcode,
          branch_name: entry.branchName,
          at: entry.at
        },
        actor_id: entry.actorId || null,
        created_at: now
        });
        state.auditLogs.unshift(entry);
      });
    }

    function matchBranchPrefixFromDigits(digits) {
      if (!digits) return null;
      const sorted = [...BRANCHES].sort((a, b) => String(b.code).length - String(a.code).length);
      for (const b of sorted) {
        const strCode = String(b.code);
        const pad3 = formatBranch3(b.code);
        if (digits.startsWith(pad3)) {
          return { branch: b, matchedLen: pad3.length };
        }
        if (digits.startsWith(strCode)) {
          return { branch: b, matchedLen: strCode.length };
        }
      }
      return null;
    }

    /* v184 — الكود بيتقري لو عدّى عليه لحد سنة كاملة: الشهر الحالي و11 شهر قبله
       بتوقيت القاهرة. قبل كده كانوا شهرين بس، فكود من 3 أو 4 شهور كان بيترفض
       بـ«تعذر قراءة الكود» وهو سليم. الرقم في مكان واحد عشان يتغيّر من هنا. */
    const BARCODE_PERIOD_MONTHS = 12;

    function receiptBarcodePeriods(now = new Date()) {
      const cairoNow = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
      const months = [];
      for (let back = 0; back < BARCODE_PERIOD_MONTHS; back++) {
        months.push(new Date(cairoNow.getFullYear(), cairoNow.getMonth() - back, 1));
      }
      return new Map(months.map(d => {
        const year = d.getFullYear(), month = String(d.getMonth() + 1).padStart(2, "0");
        return [String(year).slice(-2) + month, year];
      }));
    }

    function getAllowedBarcodePeriods() { return [...receiptBarcodePeriods().keys()]; }

    function storedBarcodeYear(value) {
      const year = String(value ?? "").trim();
      if (/^[0-9]{1,2}$/.test(year)) return 2000 + Number(year);
      if (/^[1-9][0-9]{3}$/.test(year)) return Number(year);
      return null;
    }

    function backupBarcodePeriod(row, barcode) {
      const year = storedBarcodeYear(row.codeYear ?? row.year);
      const month = String(row.codeMonth ?? row.month ?? "").trim();
      const knownBranch = String(row.branchCode ?? "");
      const code = String(barcode || "").trim();
      if (!year || !/^(?:0?[1-9]|1[0-2])$/.test(month) || !/^[1-9][0-9]{0,2}$/.test(knownBranch) || !/^[0-9]+$/.test(code)) return null;
      const period = String(year).slice(-2) + month.padStart(2,"0");
      return code.startsWith(knownBranch + period) && code.length > knownBranch.length + period.length
        ? {year, month:Number(month)} : null;
    }

    function parseCode(raw) {
      const clean = String(raw || "").trim();
      const empty = (error) => ({ valid:false, error, branchCode:null, branchName:"غير معروف", rawBranchName:"غير محدد", year:"--", month:"--", seq:"-" });
      if (!clean) return empty("لم يتم إدخال كود");
      if (!/^\d+$/.test(clean)) return empty("الباركود يجب أن يحتوي على أرقام فقط");
      if (clean.startsWith("0")) return empty("الباركود غير صحيح لأنه يبدأ بصفر");

      const periodYears = receiptBarcodePeriods();
      const periods = [...periodYears.keys()];
      const candidates = [];
      for (let branchLength = 1; branchLength <= 3; branchLength++) {
        if (clean.length <= branchLength + 4) continue;
        const branchText = clean.slice(0, branchLength);
        const period = clean.slice(branchLength, branchLength + 4);
        const sequence = clean.slice(branchLength + 4);
        if (!periods.includes(period) || !sequence) continue;
        const branch = BRANCHES.find((b) => String(b.code) === branchText);
        if (branch) candidates.push({ branch, branchText, period, sequence });
      }

      if (!candidates.length) {
        /* v184 — الفترات بقت 12، فقايمة «أو أو» ما بقتش تتقري: بنقول الشرط بس */
        return empty(`تعذر قراءة الكود. يجب أن يبدأ بكود فرع مسجل، ثم سنة وشهر الكود خلال آخر ${BARCODE_PERIOD_MONTHS} شهر، ثم الرقم التسلسلي`);
      }
      if (candidates.length > 1) {
        return empty("تم العثور على أكثر من قراءة محتملة للكود. راجع أكواد الفروع");
      }
      const match = candidates[0];
      return {
        valid:true,
        error:"",
        branchCode:match.branch.code,
        branchName:`${match.branch.name} (${formatBranch3(match.branch.code)})`,
        rawBranchName:match.branch.name,
        year:periodYears.get(match.period),
        month:match.period.slice(2,4),
        seq:match.sequence
      };
    }

    function applyUiTheme() {
      document.documentElement.style.setProperty("--primary", state.ui.primaryColor || "#0f4c81");
      document.getElementById("appTitle").textContent = state.ui.appTitle;
      document.getElementById("companyName").textContent = state.ui.companyName;
      paintLogoLetter();
      document.body.classList.toggle("dark-mode", Boolean(state.ui.darkMode));
      document.getElementById("themeToggleBtn").textContent = state.ui.darkMode ? "الوضع النهاري" : "الوضع الليلي";

      const user = getCurrentUser();
      document.getElementById("currentUserPill").textContent = `${user.fullName} | ${ROLE_LABELS[user.role] || user.role}`;

      const banner = document.getElementById("banner");
      if (state.ui.bannerActive && state.ui.bannerText) {
        banner.textContent = state.ui.bannerText;
        banner.classList.add("active");
      } else {
        banner.classList.remove("active");
      }
    }

    /* v181 — حرف اللوجو كان بيفضل عربي في الإنجليزي؛ بقى يتبع لغة الواجهة */
    function paintLogoLetter() {
      const el = document.getElementById("appLogo");
      if (!el) return;
      if (!window.__alfaLangBound) {
        window.__alfaLangBound = true;
        document.addEventListener("alfa:lang", function () {
          try { paintLogoLetter(); } catch (e) {}
          try {
            if (typeof loadEverything === "function") {
              Promise.resolve().then(function () { return loadEverything(); })
                .then(function () { renderAll(); })
                .catch(function () { renderAll(); });
              return;
            }
          } catch (e) { /* تجاهل */ }
          try { renderAll(); } catch (e) {}
        });
      }
      const titleAr = String((state.ui && state.ui.appTitle) || "ت").trim();
      let letter = titleAr.charAt(0);
      try {
        if (window.AlfaI18n && window.AlfaI18n.lang === "en") {
          const en = window.AlfaI18n.t(titleAr);
          if (en && en !== titleAr) letter = String(en).trim().charAt(0).toUpperCase();
        }
      } catch (e) { /* تجاهل */ }
      el.textContent = letter;
    }

    function renderHeaderAndNav() {
      const sidebar = document.getElementById("sidebarNav");
      const visibleNavs = state.ui.nav.filter((n) => n.visible && hasPerm(n.perm));
      const screenExists = (key) => Boolean(document.getElementById(`screen-${key}`));
      /* v116 — شاشة متابعة المراجعين من غير صلاحية: تفضل هي الشاشة المفتوحة
         عشان تظهر رسالة الصلاحية، بدل ما نرجع لشاشة تانية بصمت. */
      const reviewersBlocked = activeScreen === "reviewers" && screenExists("reviewers") && !hasPerm(REVIEWERS_SCREEN_PERM);
      if (!reviewersBlocked && (!visibleNavs.some((n) => n.key === activeScreen) || !screenExists(activeScreen))) {
        const fallbackNav = visibleNavs.find((n) => screenExists(n.key)) || null;
        activeScreen = fallbackNav ? fallbackNav.key : "receiving";
        if (!screenExists(activeScreen)) activeScreen = "receiving";
      }

      /* v173 — رقم النسخة من ميتا الصفحة نفسها، مش من أي بيانات محفوظة */
      const buildTag = document.getElementById("appBuildTag");
      if (buildTag && !buildTag.textContent) {
        const meta = document.querySelector('meta[name="alfa-ui-build"]');
        const tag = meta ? String(meta.getAttribute("content") || "") : "";
        buildTag.textContent = tag ? tag.split("-")[0] : "";
      }
      sidebar.innerHTML = visibleNavs
        .map(
          (n) =>
            `<button type="button" class="nav-btn ${n.key === activeScreen ? "active" : ""}" data-nav="${escapeHtml(n.key)}">${escapeHtml(navLabelFor(n))}</button>`
        )
        .join("");

      sidebar.querySelectorAll(".nav-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          activeScreen = btn.dataset.nav;
          try { await ensureScreenData(); } catch (e) { console.warn("screen load", e); }
          /* v192 — كل مرة تدخل «متابعة المراجعين» بنقرا سجل الحركة من جديد،
             مش بنرسم قايمة الجلسة القديمة (كان الملخص بيفضل ثابت) */
          if (activeScreen === "reviewers") { reviewersCache.day = ""; reviewersCache.rows = null; }
          renderAll();
          if (activeScreen === "receiving") focusBarcodeField(true);
        });
      });

      document.querySelectorAll(".screen").forEach((sec) => {
        sec.style.display = sec.id === `screen-${activeScreen}` ? "block" : "none";
      });
      /* v197 — شاشة استلام الفروع: تقرا يومها أول ما تتفعّل */
      if (window.BRE && typeof window.BRE.onScreenChange === "function") {
        try { window.BRE.onScreenChange(activeScreen); } catch (e) {}
      }
      /* لا تُترك مساحة المحتوى فارغة أبدًا حتى لو كانت القائمة أو الصلاحيات فارغة */
      const anyVisible = Array.prototype.some.call(
        document.querySelectorAll(".screen"),
        (sec) => sec.style.display !== "none"
      );
      if (!anyVisible) {
        const firstScreen = document.getElementById("screen-receiving") || document.querySelector(".screen");
        if (firstScreen) firstScreen.style.display = "block";
      }
    }

    function populateSelects() {
      const branchOptions = BRANCHES.map((b) => `<option value="${b.code}">${formatBranch3(b.code)} - ${escapeHtml(b.name)}</option>`).join("");
      const errBranch = document.getElementById("errBranchSelect");
      const previous = errBranch.value;
      errBranch.innerHTML = '<option value="">اختر الفرع</option>' + branchOptions;
      if (previous && BRANCHES.some(b => String(b.code) === previous)) errBranch.value = previous;
      document.getElementById("dispatchTargetBranch").innerHTML = branchOptions ||
        '<option value="" disabled selected>لا توجد فروع مسجلة — أضفها من لوحة الأدمن</option>';

      const filterErrSel = document.getElementById("filterErrorBranch");
      const prevErrFilter = filterErrSel.value;
      const errorBranchCodes = [...new Set(screenRows(state.errors, "createdBy", "errors").filter(e => !e.archived && !e.resolved).map(e => String(e.branchCode)))];
      const errorBranchOptions = BRANCHES.filter(b => errorBranchCodes.includes(String(b.code))).map(b => `<option value="${b.code}">${formatBranch3(b.code)} - ${escapeHtml(b.name)}</option>`).join("");
      filterErrSel.innerHTML = `<option value="">كل الفروع التي لديها أخطاء</option>` + errorBranchOptions;
      if (errorBranchCodes.includes(prevErrFilter)) filterErrSel.value = prevErrFilter;

      document.getElementById("branchQuickDatalist").innerHTML = BRANCHES.map(
        (b) => `<option value="${formatBranch3(b.code)} - ${escapeHtml(b.name)}">`
      ).join("");

      /* v82 — اسم مسؤول العلاقات بقى كتابة أو اختيار: القائمة المرجعية بتغذّي
         الاقتراحات تحت الخانة، والاسم الجديد بيتسجل زي ما هو من غير ما يتضاف
         للقائمة المرجعية لوحده. */
      document.getElementById("relationsRepsDatalist").innerHTML = state.lookups.relationsReps
        .map((r) => `<option value="${escapeHtml(r)}"></option>`)
        .join("");
      const repPlaceholder = state.lookups.relationsReps.length
        ? "اكتب اسم مسؤول العلاقات أو اختر من الاقتراحات"
        : "لا يوجد مسؤولون مسجلون — اكتب الاسم وهيتسجل زي ما هو";
      ["relRepSelect", "modalRelRep"].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.placeholder = repPlaceholder;
      });

      /* v70 — خانة نوع الخطأ بقت اختيار أو كتابة: القائمة المرجعية بتغذّي الاقتراحات،
         واللي مش موجود بيتضاف لنفس القائمة عند الحفظ لو الحساب معاه صلاحيتها. */
      document.getElementById("editMistakesDatalist").innerHTML = state.lookups.mistakes
        .map((m) => `<option value="${escapeHtml(m)}">`).join("");
      document.getElementById("mistakesDatalist").innerHTML = state.lookups.mistakes
        .map((m) => `<option value="${escapeHtml(m)}">`).join("");
      document.getElementById("errMistakeSelect").placeholder = state.lookups.mistakes.length
        ? "اختر من القائمة أو اكتب نوع خطأ جديد"
        : "لا توجد أنواع مسجلة — اكتب نوع الخطأ وسيتضاف للقائمة";

      document.getElementById("contractsDatalist").innerHTML = state.lookups.contracts
        .map((c) => `<option value="${escapeHtml(c)}">`)
        .join("");

      document.getElementById("authoritiesList").innerHTML = state.lookups.authorities
        .map((a) => `<option value="${escapeHtml(a)}">`)
        .join("");

      syncDispatchBranchPreview();
    }

    function syncDispatchBranchPreview() {
      const codeVal = document.getElementById("dispatchBarcodeInput")?.value || "";
      const parsed = parseCode(codeVal);
      const scannedEl = document.getElementById("dispatchScannedBranch");
      const selectedEl = document.getElementById("dispatchSelectedBranch");

      if (scannedEl) {
        scannedEl.textContent = codeVal.trim() ? parsed.branchName : "-";
      }

      const targetSelect = document.getElementById("dispatchTargetBranch");
      const chosenObj = BRANCHES.find((b) => Number(b.code) === Number(targetSelect?.value));
      if (selectedEl) {
        selectedEl.textContent = chosenObj ? `${chosenObj.name} (${formatBranch3(chosenObj.code)})` : "-";
      }
    }

    let errorBranchContext = {code:"", source:""};
    /* v172 — بعد «معلق خطأ» الكيريت بيروح على مربع نوع الخطأ لوحده:
       بينزل بيه في الشاشة، يفوّكس، ويحدد اللي فيه عشان الكتابة تبدأ على طول */
    function focusErrorMistakeField() {
      const go = function () {
        const el = document.getElementById("errMistakeSelect");
        if (!el) return;
        try { el.scrollIntoView({ block: "center" }); } catch (e) {}
        try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) {} }
        try { el.select(); } catch (e) {}
      };
      go();
      /* الشاشة بتترسم بعد النداء في بعض المسارات، فبنعيد المحاولة مرة واحدة */
      setTimeout(go, 80);
    }

    function prefillErrorForm(code, transfer = null) {
      document.getElementById("errAccN").value = code;
      errorBranchContext = {code:"", source:""};
      handleErrorCodeDetection(transfer);
      /* v110 — لو الكود في تقرير اليوم، اسم المريض والشركة بيوصلوا متعبّيين */
      prefillErrorReportProfile(code, { force: true });
    }

    function handleErrorCodeDetection(knownTransfer = null) {
      const code = (document.getElementById("errAccN")?.value || "").trim();
      const errSelect = document.getElementById("errBranchSelect");
      if (!errSelect || (errorBranchContext.code === code && errorBranchContext.source === "manual")) return;
      const saved = knownTransfer?.barcode === code ? knownTransfer
        : state.transfers.find(t => t.barcode === code && !t.archived);
      const parsed = saved ? null : parseCode(code);
      const candidate = saved ? saved.branchCode : parsed?.valid ? parsed.branchCode : null;
      const found = candidate == null ? null : BRANCHES.find(b => String(b.code) === String(candidate));
      errSelect.value = found ? String(found.code) : "";
      errorBranchContext = {code, source: "default"};
    }

    function handleDispatchCodeDetection() {
      const codeInput = document.getElementById("dispatchBarcodeInput");
      const cleanCode = String(codeInput?.value || "").trim();
      const parsed = parseCode(cleanCode);
      const originalDisplay = document.getElementById("dispatchBranchCodeQuick");
      const targetSelect = document.getElementById("dispatchTargetBranch");
      const scannedEl = document.getElementById("dispatchScannedBranch");
      const scannedRow = document.getElementById("dispatchScannedRow");
      const selectedEl = document.getElementById("dispatchSelectedBranch");
      /* v37 — سطر «فرع الكود عند المسح» بيظهر بس لما يبقى فيه فرع معروف،
         عشان ميبقاش فيه سطر فاضي فوق زرار تأكيد الإنزال. */
      const setScanned = function (text) {
        const known = text && text !== "-" && text !== "غير معروف";
        if (scannedEl) scannedEl.textContent = known ? text : "-";
        if (scannedRow) scannedRow.style.display = known ? "" : "none";
      };
      if (!cleanCode) {
        if (originalDisplay) { originalDisplay.value=""; originalDisplay.dataset.code=""; originalDisplay.dataset.name=""; }
        setScanned("-");
        if (selectedEl) selectedEl.textContent="-";
        if (targetSelect) targetSelect.value="";
        return;
      }
      if (!parsed.valid) {
        if (originalDisplay) { originalDisplay.value=parsed.error || "تعذر تحديد الفرع"; originalDisplay.dataset.code=""; originalDisplay.dataset.name=""; }
        setScanned("غير معروف");
        if (targetSelect) targetSelect.value="";
        if (selectedEl) selectedEl.textContent="-";
        return;
      }
      const branch=BRANCHES.find(b=>String(b.code)===String(parsed.branchCode));
      if(!branch)return;
      const label=`${formatBranch3(branch.code)} - ${branch.name}`;
      // Store original independently. Target changes never touch these values.
      originalDisplay.value=label;
      originalDisplay.dataset.code=String(branch.code);
      originalDisplay.dataset.name=branch.name;
      setScanned(label);
      targetSelect.value=String(branch.code);
      if(selectedEl)selectedEl.textContent=label;
    }

    /* v55 — اسم اللي استلم التحويل ووقت الاستلام، من قاعدة البيانات وقت المحاولة */
    let receiptExistingTimer = null;
    let receiptExistingToken = 0;
    const receiptChecking = new Set();
    function receiptExistingMessage(info, short) {
      const statusText = (STATUS_LABELS[info.status] || {}).text || info.status || "-";
      const when = formatTimestamp(info.receivedAt) || "-";
      const who = String(info.name || "").trim();
      if (info.status === "accepted_exception") {
        return `الكود ده مقبول كاستثناء${who ? " (استلمه " + who + " بتاريخ " + when + ")" : ""}. مش بيتسجل استلام عادي — غيّر حالته من شاشة الاستلام الأول.`;
      }
      if (who) {
        return short
          ? `التحويل ده استلمه ${who} بتاريخ ${when}.`
          : `الكود ده اتستلم قبل كده (حالته الحالية ${statusText}) واستلمه ${who} بتاريخ ${when}. لو عايز تستلمه تاني استخدم «استلام تاني» واكتب السبب، أو غيّر حالته من «تعديل الحالة».`;
      }
      return short
        ? `التحويل ده مسجل بتاريخ ${when}، واسم المستلم مش ظاهر بصلاحياتك الحالية.`
        : `التحويل ده مسجل بالفعل بتاريخ ${when} — حالته الحالية ${statusText}. اسم المستلم مش ظاهر بصلاحياتك الحالية، راجع سجل الاستلام.`;
    }
    function showReceiptExisting(info) {
      const note = document.getElementById("receiptExistingNotice");
      if (!note) return;
      note.textContent = info ? receiptExistingMessage(info, true) : "";
      note.hidden = !info;
    }
    function suppressReceiptExisting() {
      receiptExistingToken++;                       // drop any read still in flight
      if (receiptExistingTimer) clearTimeout(receiptExistingTimer);
      showReceiptExisting(null);
    }

    /* ============================================================
       v84 — إضافة تانية لنفس الكود.
       الكود اللي اتسجل قبل كده (مستلم صحيح) ليه سطر واحد في transfers،
       والقاعدة بترفض سطر تاني لنفس الباركود، فالإضافة التانية بتتسجل على
       نفس السطر: الاستلام بيتجدد بتاريخ النهارده وباسم اللي بيستلم، والسبب
       الإجباري بيتحفظ في receipt_notes وفي حدث الاستلام. الاستلام القديم
       بيفضل في تاريخ الكود، ومفيش حاجة من بياناته بتتمسح.
       ============================================================ */
    let reAddTarget = null;
    /* v151 — «آخر حركة على الكود» بنفس الصيغة في كل نوافذ التأكيد */
    function lastMovementText(code) {
      const evs = (state.lifecycle || []).filter(function (e) { return e.barcode === code; });
      const last = evs.slice().sort(function (a, b) {
        return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
      })[0];
      if (!last) return "";
      return "آخر حركة على الكود: «" + (last.title || last.type || "حركة") + "»" +
        (last.actorName ? " بواسطة " + last.actorName : "") +
        (last.at ? " بتاريخ " + last.at : "") + ".";
    }

    function openReAddPanel(info) {
      if (!info || !info.code) return;
      if (!isPositiveDbInteger(realIdOf(info.id))) {
        receiptIssues({ barcodeInput: receiptExistingMessage(info) });
        return;
      }
      reAddTarget = { id: info.id, code: info.code, status: info.status, receivedAt: info.receivedAt, name: info.name };
      document.getElementById("panelRelations").classList.remove("open");
      document.getElementById("panelException").classList.remove("open");
      document.getElementById("panelReAdd").classList.add("open");
      const statusText = (STATUS_LABELS[info.status] || {}).text || info.status || "-";
      const when = formatTimestamp(info.receivedAt) || "-";
      const who = String(info.name || "").trim();
      /* v151 — آخر حركة على الكود (إيه، مين، إمتى) جنب الحالة الحالية، عشان
         يشوف بعينه إنه كان متسلم/متعمله إنزال قبل ما يأكد الاستلام التاني. */
      document.getElementById("reAddSummary").innerHTML = [
        "الكود " + info.code + " استلمته قبل كده — الحالة الحالية: " + statusText + ".",
        lastMovementText(info.code),
        "الاستلام السابق: " + statusText + " بتاريخ " + when + (who ? " بواسطة " + who : "") + ".",
        "لو عايز تستلمه تاني: أكد الاستلام تاني واكتب السبب — السبب بيتسجل في الحركة، " +
        "والاستلام القديم بيفضل في تاريخ الكود، وسطر التحويل بيتحدّث لاستلام النهارده."
      ].filter(Boolean).map(escapeHtml).join("<br>");
      document.getElementById("reAddReason").value = "";
      receiptIssue("reAddReason", "");
      document.getElementById("reAddReason").focus();
    }
    function closeReAddPanel() {
      reAddTarget = null;
      const panel = document.getElementById("panelReAdd");
      if (panel) panel.classList.remove("open");
      const field = document.getElementById("reAddReason");
      if (field) field.value = "";
      receiptIssue("reAddReason", "");
    }
    function submitReAdd() {
      if (!reAddTarget) return;
      const reasonField = document.getElementById("reAddReason");
      const reason = String(reasonField.value || "").trim().slice(0, 200);
      if (!reason) {
        receiptIssue("reAddReason", "لازم تكتب سبب الاستلام التاني — مفيش حفظ من غير سبب.");
        reasonField.focus();
        return;
      }
      const target = reAddTarget;
      const code = target.code;
      if (receivingInProgress.has(code)) { showToast("الكود ده بيتحفظ، استنى تأكيد الحفظ"); return; }
      receivingInProgress.add(code);
      updateReceiptProgress();
      const user = getCurrentUser();
      const now = nowIso();
      const previous = {
        status: (STATUS_LABELS[target.status] || {}).text || target.status || "-",
        at: formatTimestamp(target.receivedAt) || "-",
        who: String(target.name || "").trim() || "غير محدد"
      };
      const patch = {
        status: "delivered_to_sorting",
        received_by: user.id || null,
        received_at: now,
        delivered_to_sorting_at: now,
        delivered_to_sorting_by: user.id || null,
        updated_by: user.id || null,
        updated_at: now
      };
      if (!receiptNotesUnsupported) patch.receipt_notes = reason;
      const button = document.getElementById("btnConfirmReAdd");
      if (button) button.disabled = true;
      enqueueWrite("تسجيل إضافة تانية للكود " + code, async () => {
        try {
          try {
            await dbUpdate("transfers", target.id, patch);
          } catch (notesError) {
            if (patch.receipt_notes && isMissingReceiptNotesColumn(notesError)) {
              receiptNotesUnsupported = true;
              delete patch.receipt_notes;
              showWriteIssue("receiving", "الاستلام التاني اتسجل، لكن السبب مش هيتحفظ في عمود receipt_notes لأنه مش موجود في قاعدة البيانات. السبب محفوظ في تاريخ الكود.");
              await dbUpdate("transfers", target.id, patch);
            } else throw notesError;
          }
          const row = state.transfers.find((t) => sameId(t.id, target.id));
          if (row) {
            row.status = "delivered_to_sorting";
            row.receivedBy = user.id || "";
            row.receivedByName = user.fullName || row.receivedByName;
            row.createdAt = now;
            row.createdAtText = formatTimestamp(now);
            row.deliveredAtText = formatTimestamp(now);
            row.receiptNotes = reason;
          }
          addLifecycleEvent(code, "RECEIVED_VALID", "استلام تاني لنفس الكود",
            "السبب: " + reason + " | الاستلام السابق: " + previous.status + " بتاريخ " + previous.at + " بواسطة " + previous.who,
            row ? row.branchName : "", { force: true });
          addAuditLog("الاستلام", "استلام تاني لنفس الكود — السبب: " + reason, code, row ? row.branchName : "");
          closeReAddPanel();
          saveState();
          renderAll();
          /* v145 — نفس القاعدة: الخانة تتفضى بعد تأكيد الحفظ بس */
          const reAddField = document.getElementById("barcodeInput");
          if (reAddField && String(reAddField.value || "").trim() === code) { reAddField.value = ""; updateParsedPreview(); }
          focusBarcodeField(true);
          showToast("تم تسجيل استلام تاني للكود " + code);
        } catch (error) {
          showWriteIssue("receiving", "الاستلام التاني ما اتسجلش: " + pgErrorText(error));
          receiptIssue("reAddReason", "الاستلام التاني ما اتسجلش. السبب اللي كتبته لسه موجود، جرّب تاني.");
        } finally {
          receivingInProgress.delete(code);
          updateReceiptProgress();
          if (button) button.disabled = false;
        }
      });
    }
    
    /* ============================================================
       v56 — شرح سبب التعليق على شاشة الاستلام، وتأكيد استلام المعلق
       كتحويل صحيح. التعليق بيتقفل (سجل العلاقات / سجل الخطأ) والرحلة
       بتفضل مسجلة في transfer_lifecycle_events، ومفيش كتابة قبل التأكيد.

       قرار الإسناد (سؤال مفتوح للمستخدم) في سطر واحد صريح:
       "colleague" = التحويل يفضل باسم اللي استلمه أصلاً، والمراجع
                     يتسجل في delivered_to_sorting_by وسجل الحركة.
       "reviewer"  = التحويل يتحول باسم المراجع، وده محتاج تعديل
                     transfers.received_by لغير المستلم الأصلي، والقاعدة
                     الحالية بترفضه بعد نفس اليوم إلا بصلاحية
                     records.edit_anytime_override أو تعديل trigger.
       ============================================================ */
    const RECEIPT_ON_BEHALF_ATTRIBUTION = "colleague";
    let currentReceiptHold = null;
    async function profileNameById(id) {
      if (!id) return "";
      try {
        const res = await sb.from("profiles").select("id,full_name,username").eq("id", id).limit(1);
        if (!res.error && res.data && res.data[0]) return res.data[0].full_name || res.data[0].username || "";
      } catch (_) {}
      return profileNames[id] || "";
    }
    async function readOpenHold(code, status) {
      if (status === "pending_relations") {
        const res = await sb.from("relations_cases")
          .select("id,transfer_id,rep_name,follow_up_notes,case_status,opened_by,opened_at")
          .eq("barcode_full", code).order("opened_at", { ascending: false }).limit(5);
        if (res.error) throw res.error;
        const row = (res.data || []).find(function (r) { return r.case_status !== "received_for_sorting"; });
        if (!row) return null;
        return { kind: "relations", id: row.id, transferId: row.transfer_id, repName: row.rep_name || "",
          notes: row.follow_up_notes || "", openedAt: row.opened_at, openedByName: await profileNameById(row.opened_by) };
      }
      if (status === "pending_error") {
        const res = await sb.from("transfer_errors")
          .select("id,transfer_id,acc_n,mistake,notes,created_by,created_at,is_resolved,is_archived")
          .eq("acc_n", code).order("created_at", { ascending: false }).limit(5);
        if (res.error) throw res.error;
        const row = (res.data || []).find(function (r) { return !r.is_resolved && !r.is_archived; });
        if (!row) return null;
        return { kind: "error", id: row.id, transferId: row.transfer_id, mistake: row.mistake || "",
          notes: row.notes || "", createdAt: row.created_at, createdByName: await profileNameById(row.created_by) };
      }
      return null;
    }
    function receiptHoldLines(hold) {
      if (!hold) return [];
      if (hold.kind === "relations") {
        return [
          "مسؤول العلاقات: " + (hold.repName || "غير محدد"),
          "الشروط / الملاحظات: " + (hold.notes || "لا توجد ملاحظات مسجلة"),
          "فُتح الملف: " + (formatTimestamp(hold.openedAt) || "-") + (hold.openedByName ? " — بواسطة " + hold.openedByName : "")
        ];
      }
      return [
        "نوع الخطأ: " + (hold.mistake || "غير محدد"),
        "المطلوب لحله: " + (hold.notes || "لا يوجد مطلوب مسجل"),
        "سُجل الخطأ: " + (formatTimestamp(hold.createdAt) || "-") + (hold.createdByName ? " — بواسطة " + hold.createdByName : "")
      ];
    }
    function renderReceiptHold(hold) {
      currentReceiptHold = hold || null;
      const box = document.getElementById("receiptHoldBox");
      if (!box) return;
      box.hidden = !hold;
      if (!hold) { document.getElementById("receiptHoldLines").innerHTML = ""; document.getElementById("receiptHoldTitle").textContent = ""; return; }
      document.getElementById("receiptHoldTitle").textContent =
        hold.kind === "relations" ? "التحويل ده معلق علاقات، مش مستلم صحيح" : "التحويل ده معلق خطأ، مش مستلم صحيح";
      document.getElementById("receiptHoldLines").innerHTML = receiptHoldLines(hold)
        .map(function (line) { return "<li>" + escapeHtml(line) + "</li>"; }).join("");
    }
    async function refreshTransferStatusFromDb(transferId, code) {
      const linked = state.transfers.find(function (t) { return (transferId && sameId(t.id, transferId)) || t.barcode === code; });
      if (!linked) return;
      try {
        const res = await sb.from("transfers").select("id,status,received_by,received_at").eq("id", realIdOf(linked.id)).limit(1);
        if (!res.error && res.data && res.data[0]) linked.status = res.data[0].status;
      } catch (_) {}
    }
    window.openReceiveOnBehalf = function () {
      const hold = currentReceiptHold;
      const code = document.getElementById("barcodeInput").value.trim();
      if (!hold || !code) { showToast("امسح كود التحويل المعلق الأول"); return; }
      if (!isActiveAdmin() && !hasPerm("transfer.resolve_pending")) {
        receiptIssues({ barcodeInput: "محتاج صلاحية تحويل المعلق إلى مستلم صحيح." });
        return;
      }
      const who = hold.kind === "relations" ? (hold.repName || "مسؤول غير محدد") : (hold.createdByName || "غير محدد");
      document.getElementById("receiveOnBehalfWho").textContent = code;
      const attribution = RECEIPT_ON_BEHALF_ATTRIBUTION === "colleague"
        ? "هيتسجل إنك أنت اللي قفلت التعليق وسلّمت للفرز، والتحويل بيفضل باسم اللي استلمه أصلاً."
        : "التحويل هيتحول باسمك أنت.";
      document.getElementById("receiveOnBehalfBody").innerHTML =
        "<p style=\"margin:0 0 6px; font-weight:800;\">" +
          escapeHtml(hold.kind === "relations" ? "معلق علاقات عند " + who : "معلق خطأ: " + (hold.mistake || "نوع غير محدد")) +
        "</p><ul class=\"receipt-hold-lines\">" +
          receiptHoldLines(hold).map(function (line) { return "<li>" + escapeHtml(line) + "</li>"; }).join("") +
        "</ul><p style=\"margin:0; color:var(--muted);\">" +
          escapeHtml(attribution) + " التعليق هيتقفل مش هيتشال، ورحلة الكود هتفضل مسجلة في سجل الحركة." +
        "</p>";
      const issue = document.getElementById("receiveOnBehalfIssue");
      issue.textContent = ""; issue.hidden = true;
      document.getElementById("btnConfirmReceiveOnBehalf").disabled = false;
      document.getElementById("receiveOnBehalfModal").classList.add("open");
    };
    window.closeReceiveOnBehalf = function () {
      document.getElementById("receiveOnBehalfModal").classList.remove("open");
    };
    window.confirmReceiveOnBehalf = async function () {
      const hold = currentReceiptHold;
      const code = document.getElementById("barcodeInput").value.trim();
      if (!hold) { window.closeReceiveOnBehalf(); return; }
      const button = document.getElementById("btnConfirmReceiveOnBehalf");
      if (button.disabled) return;
      const issue = document.getElementById("receiveOnBehalfIssue");
      issue.textContent = ""; issue.hidden = true;
      button.disabled = true;
      const user = getCurrentUser();
      const now = nowIso();
      const fail = function (error, label) { issue.textContent = writeIssueText(label, error); issue.hidden = false; };
      try {
        if (hold.kind === "relations") {
          /* كتابة واحدة: القاعدة نفسها بتحدّث التحويل وتكتب حدث الحركة */
          await dbUpdate("relations_cases", hold.id, { case_status: "received_for_sorting", received_at: now, updated_by: user.id || null, updated_at: now });
          const rel = state.relationsCases.find(function (r) { return sameId(r.id, hold.id); });
          if (rel) { rel.status = "received_for_sorting"; rel.receivedAtText = nowFormatted(); rel.receivedByName = user.fullName; rel.receivedBy = user.id || ""; }
          await refreshTransferStatusFromDb(hold.transferId, code);
          /* v149 — بعد القفل بنقرا الحالة الحقيقية من المخزن، عشان الشاشة
             والحركة يبانوا فورًا، ومش بنقول «تم» إلا لو التحويل بقى مستلم صحيح */
          await loadEverything();
        } else {
          const linked=state.transfers.find(t=>(hold.transferId&&sameId(t.id,hold.transferId))||t.barcode===code);
          if(!linked||linked.status!=='pending_error')throw new Error('التحويل المعلق غير موجود');
          await resolvePendingErrorAtomic(linked.id);
        }
        /* v69 — اتشال سطر المراجعة: نفس الحركة متسجلة في مكانين تانيين —
           سطر العلاقات/الخطأ نفسه (مين استلمه وامتى) وحدث دورة الحياة اللي
           بيكتبه التريجر (DELIVERED_TO_SORTING أو ERROR_RESOLVED). */
        saveState(); renderAll();
        renderReceiptHold(null);
        const field = document.getElementById("barcodeInput");
        if (field.value.trim() === code) { field.value = ""; updateParsedPreview(); }
        window.closeReceiveOnBehalf();
        /* v149 — مفيش نجاح من غير دليل: بنتأكد من حالة التحويل بعد القفل */
        const afterRow = state.transfers.find(function (t) {
          return (hold.transferId && sameId(t.id, hold.transferId)) || t.barcode === code;
        });
        const becameReceived = Boolean(afterRow && afterRow.status === "delivered_to_sorting");
        if (becameReceived) {
          showWriteIssue("receiving", "");
          showToast("تم استلام الكود كتحويل صحيح وقفل التعليق");
        } else {
          const nowLabel = (STATUS_LABELS[(afterRow && afterRow.status) || ""] || {}).text || (afterRow && afterRow.status) || "غير معروف";
          const msg = "اتقفل ملف التعليق، لكن التحويل لسه «" + nowLabel + "» مش مستلم صحيح. راجع سجل الاستلام قبل التكرار.";
          showWriteIssue("receiving", msg);
          showToast(msg);
        }
      } catch (error) {
        fail(error, hold.kind === "relations" ? "استلام معلق العلاقات" : "استلام معلق الخطأ");
      } finally { button.disabled = false; }
    };

    async function readExistingReceipt(code) {
      const res = await sb.from("transfers").select("id,status,received_by,received_at,is_archived")
        .eq("barcode_full", code).order("received_at", { ascending: false }).limit(5);
      if (res.error) throw res.error;
      const row = (res.data || []).find(function (r) { return !r.is_archived; }) || null;
      if (!row) return { found: false };
      let name = "";
      if (row.received_by) {
        const person = await sb.from("profiles").select("id,full_name,username").eq("id", row.received_by).limit(1);
        if (!person.error && person.data && person.data[0]) name = person.data[0].full_name || person.data[0].username || "";
        if (!name) name = profileNames[row.received_by] || "";
      }
      return { found: true, id: row.id, status: row.status, receivedAt: row.received_at, receivedBy: row.received_by, name: name };
    }
    async function refreshReceiptExisting(code) {
      const token = ++receiptExistingToken;
      if (!code) { showReceiptExisting(null); renderReceiptHold(null); return; }
      let info = null, hold = null;
      try { info = await readExistingReceipt(code); } catch (_) { info = null; }
      if (info && info.found && (info.status === "pending_relations" || info.status === "pending_error")) {
        hold = await readOpenHold(code, info.status).catch(function () { return null; });
      }
      if (token !== receiptExistingToken) return;  // a newer code replaced this read
      renderReceiptHold(hold);
      showReceiptExisting(info && info.found && !hold ? info : null);
    }

    function updateParsedPreview() {
      const p = parseCode(document.getElementById("barcodeInput").value);
      document.getElementById("parsedBranch").textContent = p.branchName;
      document.getElementById("parsedYear").textContent = p.year;
      document.getElementById("parsedMonth").textContent = p.month;
      document.getElementById("parsedSeq").textContent = p.seq;
      const raw = document.getElementById("barcodeInput").value.trim();
      if (receiptExistingTimer) clearTimeout(receiptExistingTimer);
      if (!p.valid) { receiptExistingToken++; showReceiptExisting(null); return p; }
      receiptExistingTimer = setTimeout(function () { refreshReceiptExisting(raw); }, 350);
      return p;
    }

    const RECEIPT_FIELDS = ["barcodeInput", "reAddReason", "excGrantedBy", "excInternalResp", "excNotes", "relRepSelect",
      "modalNewStatus", "modalRelRep", "modalExcGrantedBy", "modalExcInternalResp", "modalExcNotes", "modalCancelReason"];
    function receiptIssue(id, message) {
      const field = document.getElementById(id), issue = document.getElementById(id + "Issue");
      if (!field || !issue) return;
      issue.textContent = message || "";
      issue.hidden = !message;
      if (message) field.setAttribute("aria-invalid", "true"); else field.removeAttribute("aria-invalid");
    }
    function receiptIssues(issues, fallbackId) {
      Object.entries(issues).forEach(([id,msg]) => receiptIssue(id,msg));
      const id = Object.keys(issues)[0] || fallbackId;
      if (id) document.getElementById(id)?.focus();
      return !Object.keys(issues).length;
    }
    function receiptCodeIssue(raw) {
      if (!raw) return "اكتب كود التحويل.";
      const code = parseCode(raw);
      return code.valid ? "" : (/تعذر قراءة الكود/.test(code.error) ? "راجع كود الفرع وشهر الكود وتسلسله." : code.error);
    }
    function receiptRule(error, modal, values = {}) {
      const msg = String(error?.message || "").trim();
      const target = modal ? "modalNewStatus" : "barcodeInput";
      const make = (id,text) => ({[id]:text});
      if (msg.includes("يجب إدخال اسم من أعطى الاستثناء والملاحظات")) {
        const g = modal ? "modalExcGrantedBy" : "excGrantedBy", n = modal ? "modalExcNotes" : "excNotes";
        const fields = {};
        if (!values.exceptionGrantedBy) fields[g] = "اكتب اسم مانح الاستثناء.";
        if (!values.exceptionNotes) fields[n] = "اكتب ملاحظات الاستثناء.";
        return Object.keys(fields).length ? fields : make(n,"راجع اسم مانح الاستثناء والملاحظات؛ قاعدة البيانات لم تقبل البيانات.");
      }
      if (msg.includes("يجب إدخال اسم مسؤول العلاقات العامة")) return make(modal ? "modalRelRep" : "relRepSelect","اكتب أو اختر مسؤول العلاقات العامة.");
      if (msg.includes("يجب كتابة سبب الإلغاء")) return make("modalCancelReason","اكتب سبب الإلغاء.");
      if (msg.includes("transfers_code_year_check") || msg.includes("transfers_code_month_check")) return make(target,"سنة أو شهر الكود مش مقبول في قاعدة البيانات. راجع السنة والشهر الظاهرين قبل الحفظ.");
      if (error?.code === "23505") return make(target,"السجل موجود بالفعل. راجع سجل الاستلام.");
      if (error?.code === "42501" || error?.code === "PGRST301") return make(target,"الحساب لا يسمح بحفظ الإجراء ده. راجع الصلاحية أو سجّل الدخول تاني.");
      if (/^(?:لا يمكن تسجيل التحويل باسم مستخدم آخر|يجب تسجيل الدخول بحساب نشط|ليست لديك صلاحية تحويل المعلق إلى مستلم صحيح|ليست لديك صلاحية إلغاء التحويل|لا يمكن تعديل هذه الحالة إلا بواسطة المستلم وفي نفس اليوم|غير مسموح بتعديل السجل بعد نهاية اليوم أو لغير المستلم|التحويل موجود في الأرشيف|صلاحية الأرشفة أو الإخراج لا تسمح)/.test(msg)) return make(target,msg);
      if (error?.code === "23502" || error?.code === "23514" || error?.code === "23503" || error?.code === "P0001") return make(target,"قاعدة البيانات رفضت الحفظ: " + (msg || "راجع البيانات المطلوبة"));
      return null;
    }

    let pendingErrorDraft = null;
    async function resolvePendingErrorAtomic(id) {
      const res=await sb.rpc('alfa_resolve_pending_error',{p_transfer_id:Number(realIdOf(id))});
      if(res.error)throw res.error;
      await loadEverything();renderAll();
    }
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

    /* ============================================================
       v83 — الأسهم بتتنقل بين أزرار الصف، وإنتر بينفّذ اللي واقف عليه.
       الصف مرتّب من اليمين للشمال، فالسهم الشمال بيروح للزر اللي على الشمال
       (اللي بعده في الترتيب)، واليمين بيرجع. آخر زر بيرجع لأول زر.
       لو التركيز في خانة كتابة، الأسهم بتتحرك جوه الخانة زي الطبيعي.
       ============================================================ */
    function actionBarButtons(bar) {
      return Array.prototype.slice.call(bar.querySelectorAll("button")).filter(function (b) {
        return !b.disabled && b.offsetParent !== null;
      });
    }
    function installActionBarArrows(bar) {
      if (!bar || bar.dataset.arrowNav === "1") return;
      bar.dataset.arrowNav = "1";
      bar.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        const buttons = actionBarButtons(bar);
        if (buttons.length < 2) return;
        const current = buttons.indexOf(document.activeElement);
        if (current === -1) return;
        e.preventDefault();
        const step = e.key === "ArrowLeft" ? 1 : -1;
        const next = (current + step + buttons.length) % buttons.length;
        buttons[next].focus();
      });
    }

    function scheduleReceiptActionJump() {
      if (barcodeJumpTimer) clearTimeout(barcodeJumpTimer);
      barcodeJumpTimer = setTimeout(function () {
        barcodeJumpTimer = null;
        if (activeScreen !== "receiving") return;
        const field = document.getElementById("barcodeInput");
        if (!field || document.activeElement !== field) return;
        if (!parseCode(field.value).valid) return;
        jumpToReceiptActions();
      }, BARCODE_JUMP_DELAY_MS);
    }

    /* v80 — لو القاعدة ما فيهاش عمود receipt_notes، بنتعلم مرة واحدة وبنبطل
       نبعته، والاستلام بيكمل عادي. */
    let receiptNotesUnsupported = false;
    function isMissingReceiptNotesColumn(error) {
      const code = String((error && error.code) || "");
      const msg = String((error && error.message) || "");
      return (code === "PGRST204" || code === "42703") && /receipt_notes/.test(msg);
    }
    /* v110 — اسم المريض والشركة على صف التحويل: نفس نمط receipt_notes.
       لو العمود مش موجود في القاعدة، بنتعلم مرة واحدة وبنعيد الحفظ من غيره،
       والاستلام بيكمل عادي. الحفظ ما يفشلش عشان عمودين زيادة. */
    const transferProfileUnsupported = { patient_name: false, contract: false };
    function isMissingTransferColumn(error, column) {
      const code = String((error && error.code) || "");
      const msg = String((error && error.message) || "");
      return (code === "PGRST204" || code === "42703") && new RegExp(column).test(msg);
    }
    async function insertTransferRowSafely(transferRow) {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          return await dbInsert("transfers", transferRow);
        } catch (error) {
          if (transferRow.receipt_notes && isMissingReceiptNotesColumn(error)) {
            receiptNotesUnsupported = true;
            delete transferRow.receipt_notes;
            showWriteIssue("receiving", "التحويل هيتسجل عادي، لكن الملاحظة مش هتتحفظ لأن عمود receipt_notes مش موجود في قاعدة البيانات. شغّل ملف إضافة العمود لو محتاج الملاحظة.");
            continue;
          }
          const missing = ["patient_name", "contract"].find(function (col) {
            return Boolean(transferRow[col]) && isMissingTransferColumn(error, col);
          });
          if (missing) {
            transferProfileUnsupported[missing] = true;
            delete transferRow[missing];
            showWriteIssue("receiving", "التحويل هيتسجل عادي، لكن اسم المريض والشركة مش هيتحفظوا لأن الأعمدة دي مش موجودة في قاعدة البيانات. شغّل ملف add-transfers-patient-company.sql مرة واحدة، وبعدها هيبدأوا يتحفظوا.");
            continue;
          }
          throw error;
        }
      }
      throw new Error("تعذر حفظ التحويل بعد أكثر من محاولة");
    }
    const receivingInProgress = new Set();
    const receivingNeedsConfirmation = new Map();
    function updateReceiptProgress() {
      const notice = document.getElementById("receiptProgress");
      if (!notice) return;
      const pending = [...receivingInProgress];
      const uncertain = [...receivingNeedsConfirmation.keys()];
      notice.hidden = !pending.length && !uncertain.length;
      notice.textContent = [pending.length ? "جارٍ تأكيد الحفظ: " + pending.join("، ") : "",
        uncertain.length ? "الحفظ غير مؤكد. حدّث وراجع سجل الاستلام قبل التكرار: " + uncertain.join("، ") : ""].filter(Boolean).join(" | ");
    }
    async function confirmAndAddTransfer(status, extra = {}) {
      if (!hasPerm("screen.receiving")) {
        showToast("ليس لديك صلاحية استلام التحويلات");
        return null;
      }

      if (!requirePerm("transfer.receive", "ليس لديك صلاحية تسجيل استلام تحويل")) {
        return null;
      }

      showWriteIssue("receiving", "");
      const code = document.getElementById("barcodeInput").value.trim();
      const issues = {};
      ["barcodeInput","excGrantedBy","excInternalResp","excNotes","relRepSelect"].forEach(id => receiptIssue(id,""));
      const codeIssue = receiptCodeIssue(code);
      if (codeIssue) issues.barcodeInput = codeIssue;
      if (status === "accepted_exception") {
        if (!extra.exceptionGrantedBy) issues.excGrantedBy = "اكتب اسم مانح الاستثناء.";
        if (!extra.exceptionNotes) issues.excNotes = "اكتب ملاحظات الاستثناء.";
      }
      if (status === "pending_relations" && !extra.relationsRep) issues.relRepSelect = "اكتب أو اختر مسؤول العلاقات العامة.";
      if (!receiptIssues(issues)) return null;

      if (!STATUS_LABELS[status]) {
        showToast("يجب اختيار حالة صحيحة أولاً");
        return null;
      }

      if (receivingInProgress.has(code)) { showToast("الكود ده بيتحفظ، استنى تأكيد الحفظ"); return null; }
      if (receivingNeedsConfirmation.has(code)) { showToast("الحفظ غير مؤكد. راجع سجل الاستلام بعد تحديث الصفحة قبل تكرار التسجيل."); return null; }
      if (receiptChecking.has(code)) { showToast("بيتم التحقق من الكود، لحظة"); return null; }
      receiptChecking.add(code);
      let existingReceipt = null;
      try { existingReceipt = await readExistingReceipt(code); }
      catch (error) {
        receiptChecking.delete(code);
        receiptIssues({ barcodeInput: "تعذّر التأكد من حالة الكود في قاعدة البيانات: " + pgErrorText(error) });
        return null;
      }
      receiptChecking.delete(code);
      if (existingReceipt && existingReceipt.found) {
        const hold = (existingReceipt.status === "pending_relations" || existingReceipt.status === "pending_error")
          ? await readOpenHold(code, existingReceipt.status).catch(function () { return null; })
          : null;
        if (hold) {
          suppressReceiptExisting();
          renderReceiptHold(hold);
          receiptIssues({ barcodeInput: hold.kind === "relations"
            ? "الكود ده معلق علاقات عند " + (hold.repName || "مسؤول غير محدد") + ". استخدم «تأكيد الاستلام كتحويل صحيح» تحت."
            : "الكود ده معلق خطأ: " + (hold.mistake || "نوع غير محدد") + ". استخدم «تأكيد الاستلام كتحويل صحيح» تحت." });
          return null;
        }
        renderReceiptHold(null);
        suppressReceiptExisting();
        /* v151 — أي كود اتستلم قبل كده ينفع يتستلم تاني بسبب (حتى لو كان اتعمله إنزال
           ورجع)، والاستلام القديم بيفضل في تاريخ الكود. الحالة اللي متتستلمش
           بيها هي حالة تانية غير الاستلام (تعليق خطأ/علاقات) — دي ليها مسارها. */
        if (status === "delivered_to_sorting") {
          openReAddPanel({ id: existingReceipt.id, code: code, status: existingReceipt.status,
            receivedAt: existingReceipt.receivedAt, name: existingReceipt.name });
          return null;
        }
        receiptIssues({ barcodeInput: receiptExistingMessage(existingReceipt) });
        showToast("الكود ده مستلم قبل كده: " + (existingReceipt.name || "راجع سجل الاستلام"));
        return null;
      }
      const duplicate = state.transfers.find((t) => t.barcode === code && !t.archived);
      if (duplicate && status === "delivered_to_sorting"
          && isPositiveDbInteger(realIdOf(duplicate.id))) {
        openReAddPanel({ id: duplicate.id, code: code, status: duplicate.status,
          receivedAt: duplicate.createdAt, name: duplicate.receivedByName });
        return null;
      }
      if (duplicate) {
        const localInfo = {
          found: true, status: duplicate.status, receivedAt: duplicate.createdAt, receivedBy: duplicate.receivedBy,
          name: duplicate.receivedByName && duplicate.receivedByName !== "-" ? duplicate.receivedByName : ""
        };
        suppressReceiptExisting();
        receiptIssues({ barcodeInput: receiptExistingMessage(localInfo) + " (من آخر تحميل للصفحة؛ حدّثها للتأكد)" });
        return null;
      }

      const parsed = parseCode(code);
      const user = getCurrentUser();
      const method = document.getElementById("entryMethodSelect").value;
      /* v80 — ملاحظة الاستلام: بتتقرا مرة واحدة قبل أي كتابة، وبتتخزن في
         transfers.receipt_notes (لو العمود موجود) وفي حدث الاستلام كمان. */
      const receiptNotes = String((document.getElementById("receiptNotes") || {}).value || "").trim().slice(0, 200);

      if (status === "pending_error") {
        pendingErrorDraft = {code, parsed, method, actorId:user.id};
        prefillErrorForm(code);
        activeScreen = "errors";
        document.getElementById("barcodeInput").value = "";
        if (receiptNotes) document.getElementById("receiptNotes").value = "";
        updateParsedPreview();
        saveState();
        renderAll();
        focusErrorMistakeField();
        showToast(receiptNotes
          ? "تم نقل الكود إلى قائمة الأخطاء — الملاحظة مش بتتحفظ في المسار ده، اكتبها في خانة المطلوب / ملاحظات هناك"
          : "تم نقل الكود إلى قائمة الأخطاء لإكمال البيانات");
        return null;
      }

      const now = nowIso();
      /* v110 — الاسم والشركة من تقرير اليوم. المبلغ مش بيتنقل ومش بيتخزن. */
      const reportProfile = reportProfileForCode(code);
      const transfer = {
        id: uuid(),
        barcode: code,
        method,
        branchCode: parsed.branchCode,
        branchName: parsed.rawBranchName,
        year: parsed.year,
        month: parsed.month,
        seq: parsed.seq,
        status,
        receivedBy: user.id,
        receivedByName: user.fullName,
        createdAt: now,
        createdAtText: nowFormatted(),
        archived: false,
        receiptNotes: receiptNotes || "",
        /* v162 — الاسم والشركة بيتكتبوا مع كل استلام، بما فيهم «مستلم صحيح».
           قبل كده كانوا بيتسجّلوا لمعلق خطأ/علاقات/استثناء بس، فسطر «مستلم صحيح»
           في سجل التحويلات كان بيطلع باسم وشركة فاضيين. */
        patientName: reportProfile ? reportProfile.patientName : "",
        contract: reportProfile ? reportProfile.company : ""
      };

      const transferRow = {
        id: transfer.id,
        barcode_full: transfer.barcode,
        entry_method: method,
        branch_code: transfer.branchCode == null ? null : String(transfer.branchCode),
        branch_name: transfer.branchName || null,
        code_year: transfer.year || null,
        code_month: Number(transfer.month) || null,
        sequence_no: transfer.seq || null,
        status: transfer.status,
        received_by: user.id || null,
        received_at: now,
        updated_by: user.id || null,
        updated_at: now,
        is_archived: false
      };
      if (status === "delivered_to_sorting") {
        transferRow.delivered_to_sorting_by = user.id || null;
        transferRow.delivered_to_sorting_at = now;
      }
      if (status === "pending_relations") {
        transferRow.relations_rep_name = extra.relationsRep || null;
        transferRow.relations_notes = extra.relationsNotes || null;
      }
      if (status === "accepted_exception") {
        transferRow.exception_granted_by = extra.exceptionGrantedBy.trim();
        transferRow.exception_notes = extra.exceptionNotes.trim();
      }
      /* v80 — العمود receipt_notes مش موجود في النسخ القديمة من القاعدة.
         بنبعته بس لو فيه ملاحظة، ولو القاعدة رفضته بنعيد الحفظ من غيره
         ونقول للمستخدم بصراحة إن الملاحظة مش هتتحفظ. الاستلام نفسه ما يفشلش. */
      if (receiptNotes && !receiptNotesUnsupported) transferRow.receipt_notes = receiptNotes;
      /* v110 — اسم المريض والشركة مع صف التحويل. لو العمود مش موجود، insertTransferRowSafely
         بيشيله ويكمل الحفظ، والرسالة بتقول للمستخدم إنهم مش هيتحفظوا. */
      if (transfer.patientName && !transferProfileUnsupported.patient_name) transferRow.patient_name = transfer.patientName;
      if (transfer.contract && !transferProfileUnsupported.contract) transferRow.contract = transfer.contract;

      receivingInProgress.add(code);
      showToast("جارٍ حفظ التحويل " + code + "…");
      updateReceiptProgress();
      const field = document.getElementById("barcodeInput");
      /* v145 — الخانة مش بتتفضى قبل الحفظ: لو الحفظ فشل، الكود بيفضل مكانه
         والسبب بيظهر تحته. التفريغ بيحصل بعد تأكيد الحفظ بس. */
      enqueueWrite("حفظ التحويل " + code, async () => {
        try {
          let id;
          try {
            let saved;
            saved = await insertTransferRowSafely(transferRow);
            id = isPositiveDbInteger(saved?.id) ? saved.id : await confirmedLifecycleTransferId(transfer, code);
          } catch (saveError) {
            if (saveError && saveError.code === "23505") {
              const info = await readExistingReceipt(code).catch(function () { return null; });
              if (info && info.found) {
                if (!field.value) { field.value = code; updateParsedPreview(); }
                suppressReceiptExisting();
                receiptIssues({ barcodeInput: receiptExistingMessage(info) });
                return;
              }
            }
            const rejection = receiptRule(saveError, false, extra);
            if (rejection) {
              if (!field.value) { field.value = code; updateParsedPreview(); }
              if (status === "accepted_exception") document.getElementById("panelException").classList.add("open");
              if (status === "pending_relations") document.getElementById("panelRelations").classList.add("open");
              receiptIssues(rejection);
              return;
            }
            // A connection/read-back failure can leave commit status unknown.
            try { id = await confirmedLifecycleTransferId(transfer, code); }
            catch (_) {
              receivingNeedsConfirmation.set(code, transfer);
              if (!field.value) { field.value = code; updateParsedPreview(); }
              if (status === "accepted_exception") document.getElementById("panelException").classList.add("open");
              if (status === "pending_relations") document.getElementById("panelRelations").classList.add("open");
              throw new Error("الحفظ غير مؤكد؛ راجع سجل الاستلام بعد تحديث الصفحة. " + pgErrorText(saveError));
            }
          }
          transfer.id = id;
          state.transfers.unshift(transfer);
          showReceiptExisting(null);
          const closeIssues = [];
          if (status === "delivered_to_sorting") {
            try { await closeOpenRelationsForTransfer(transfer.id, code, "أُغلق مع استلام التحويل من شاشة الاستلام"); }
            catch (error) {
              saveState(); renderAll();
              showWriteIssue("receiving", "التحويل اتحفظ مستلم صحيح، لكن ملف العلاقات المفتوح ما اتقفلش. اقفله من شيت العلاقات. " + pgErrorText(error));
              return;
            }
            /* v187 — الاستثناء والخطأ بيتقفلوا مع الاستلام، ولو واحد منهم ما اتقفلش
               بنقوله بعد الحفظ ومش بنمنع الاستلام ولا بنضيّع حدث الاستلام.
               القاعدة هي اللي بتحكم على الصلاحية، فبنحاول بس لو المستخدم معاه
               نفس الصلاحية اللي الشاشات التانية بتطلبها للقفل. */
            if (isActiveAdmin() || hasPerm("archive.add")) {
              try { await closeOpenExceptionsForTransfer(transfer.id, code, "أُغلق مع استلام التحويل كتحويل صحيح"); }
              catch (error) {
                closeIssues.push("سطر الاستثناء المفتوح ما اتقفلش — اقفله من شاشة الاستثناءات. " + pgErrorText(error));
              }
            }
            if (isActiveAdmin() || hasPerm("transfer.resolve_pending")) {
              try { await closeOpenErrorsForTransfer(transfer.id, code, "أُغلق مع استلام التحويل مستلم صحيح"); }
              catch (error) {
                closeIssues.push("سجل الخطأ المفتوح ما اتقفلش — اقفله من شيت الأخطاء. " + pgErrorText(error));
              }
            }
          }
          saveConfirmedReceiptDetails(status, transfer, transferRow, extra, user, method);
          if (closeIssues.length) showWriteIssue("receiving", "التحويل اتحفظ مستلم صحيح. " + closeIssues.join(" "));
          const notesField = document.getElementById("receiptNotes");
          if (notesField && notesField.value.trim() === receiptNotes) notesField.value = "";
          /* v145 — السطر الجديد يظهر في السجل فورًا: لو فيه بحث مخبّيه، بيتشال */
          const recvSearch = document.getElementById("searchTransfersInput");
          if (recvSearch && recvSearch.value && String(code).indexOf(String(recvSearch.value).trim()) < 0) recvSearch.value = "";
          saveState(); renderAll();
          /* v176 — سطر حركة: استلام */
          try {
            reviewerActivityLog("received", code, {
              note: (STATUS_LABELS[status] || {}).text || "",
              branch: transfer.branchCode == null ? "" : String(transfer.branchCode)
            });
          } catch (e) {}
          /* v145 — بعد تأكيد الحفظ: خانة الكود تتفضى والمؤشر يرجع عليها */
          if (field && String(field.value || "").trim() === code) { field.value = ""; updateParsedPreview(); }
          focusBarcodeField(true);
        } finally { receivingInProgress.delete(code); updateReceiptProgress(); }
      });
      return null;
    }

    function saveConfirmedReceiptDetails(status, transfer, transferRow, extra, user, method) {
      const code = transfer.barcode;
      /* v80 — الملاحظة بتتكتب في حدث الاستلام كمان، فبتظهر في تاريخ الكود
         حتى لو عمود القاعدة لسه ما اتضافش. */
      const receiptNote = (transfer && transfer.receiptNotes) || "";
      const noteText = receiptNote ? " | ملاحظة: " + receiptNote : "";
      if (status === "delivered_to_sorting") {
        addLifecycleEvent(code, "RECEIVED_VALID", "استلام تحويل صحيح وتسليمه للفرز", `طريقة الإدخال: ${method}${noteText}`, transfer.branchName);
        addAuditLog("الاستلام", "استلام تحويل وتسليمه للفرز", code, transfer.branchName);
        showToast("تم اعتماد الحالة وإضافة الكود للسجل");
      } else if (status === "pending_relations") {
        const relNow = nowIso();
        const relCase = {
          id: uuid(),
          transferId: transfer.id,
          barcode: code,
          branchName: transfer.branchName,
          repName: extra.relationsRep,
          codeYear: transfer.year,
          codeMonth: transfer.month,
          notes: extra.relationsNotes || "",
          status: "pending",
          openedBy: user.id,
          openedByName: user.fullName,
          createdAt: relNow,
          openedAtText: nowFormatted(),
          archived: false
        };
        enqueueWrite("حفظ معلق العلاقات " + code, async () => {
          let saved;
          try { saved = await insertRelationsCaseWithRep({
          id: relCase.id,
          transfer_id: transfer.id,
          barcode_full: code,
          branch_code: transferRow.branch_code,
          branch_name: transfer.branchName || null,
          code_year: transferRow.code_year,
          code_month: transferRow.code_month,
          rep_id: lookupIds.relationsReps[extra.relationsRep] || null,
          rep_name: extra.relationsRep || null,
          follow_up_notes: extra.relationsNotes || null,
          case_status: "pending",
          opened_by: user.id || null,
          opened_at: relNow,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: relNow
          }); } catch (error) {
            showWriteIssue("receiving", "حالة التحويل اتحفظت، لكن السجل المرتبط ما اتأكدش. راجع السجل قبل إعادة التسجيل. " + pgErrorText(error));
            return;
          }
          relCase.id = saved.id;
          state.relationsCases.unshift(relCase);
        addLifecycleEvent(
          code,
          "RECEIVED_PENDING_RELATIONS",
          "تعليق التحويل للعلاقات العامة",
          `المسؤول: ${extra.relationsRep}${extra.relationsNotes ? " | شروط/ملاحظات: " + extra.relationsNotes : ""}${noteText}`,
          transfer.branchName
        );
        addAuditLog("الاستلام", "تعليق تحويل للعلاقات العامة", code, transfer.branchName);
        document.getElementById("panelRelations").classList.remove("open");
        renderAll(); showToast("تم حفظ التحويل والسجل المرتبط: " + code);
        });
      } else if (status === "accepted_exception") {
        const excNow = nowIso();
        const exception = {
          id: uuid(),
          transferId: transfer.id,
          barcode: code,
          branchName: transfer.branchName,
          grantedBy: extra.exceptionGrantedBy,
          codeYear: transfer.year,
          codeMonth: transfer.month,
          internalResp: extra.exceptionInternalResp,
          notes: extra.exceptionNotes || "",
          approvedBy: user.id,
          approvedByName: user.fullName,
          createdAt: excNow,
          approvedAtText: nowFormatted(),
          archived: false
        };
        enqueueWrite("حفظ الاستثناء " + code, async () => {
          let saved;
          try { saved = await dbInsert("transfer_exceptions", {
          id: exception.id,
          transfer_id: transfer.id,
          barcode_full: code,
          branch_code: transferRow.branch_code,
          branch_name: transfer.branchName || null,
          code_year: transferRow.code_year,
          code_month: transferRow.code_month,
          granted_by_name: extra.exceptionGrantedBy || null,
          internal_responsible_name: extra.exceptionInternalResp || null,
          exception_notes: extra.exceptionNotes || null,
          approved_by: user.id || null,
          approved_at: excNow,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: excNow
          }); } catch (error) {
            showWriteIssue("receiving", "حالة التحويل اتحفظت، لكن السجل المرتبط ما اتأكدش. راجع السجل قبل إعادة التسجيل. " + pgErrorText(error));
            return;
          }
          exception.id = saved.id;
          state.exceptions.unshift(exception);
        addLifecycleEvent(
          code,
          "RECEIVED_EXCEPTION",
          "قبول التحويل كاستثناء وتسليمه للفرز",
          `مانح الاستثناء: ${extra.exceptionGrantedBy} | مسؤول الشركة: ${extra.exceptionInternalResp}${extra.exceptionNotes ? " | شروط: " + extra.exceptionNotes : ""}${noteText}`,
          transfer.branchName
        );
        addAuditLog("الاستلام", "قبول تحويل كاستثناء", code, transfer.branchName);
        document.getElementById("panelException").classList.remove("open");
        renderAll(); showToast("تم حفظ التحويل والسجل المرتبط: " + code);
        });
      }

      // Code input belongs to the next scan; do not clear it after the previous save completes.
    }

    function syncModalConditionalFields() {
      const val = document.getElementById("modalNewStatus").value;
      document.getElementById("modalRelationsFields").classList.toggle("open", val === "pending_relations");
      document.getElementById("modalExceptionFields").classList.toggle("open", val === "accepted_exception");
      document.getElementById("modalCancelFields").classList.toggle("open", val === "cancelled");
    }

    /* v70 — من فين اتفتحت النافذة: شاشة الاستلام (فاضي) أو شيت أخطاء الفروع ("errors").
       اللي بيختلف هو مزامنة سطر الخطأ بعد نجاح تغيير الحالة، مفيش أي قاعدة تانية بتتغيّر. */
    let statusEditOrigin = null;

    window.openStatusEditModal = function (id, origin) {
      const item = state.transfers.find((t) => sameId(t.id, id));
      if (!item || !canEditTransferRow(item)) {
        showToast("التعديل متاح في نفس اليوم، أو لتصحيح الحالات المعلقة حسب الصلاحية");
        return;
      }
      statusEditOrigin = origin || null;
      editingTransferId = id;
      statusEditManualErrorId = null;
      const manualNote = document.getElementById("modalManualNote");
      if (manualNote) manualNote.hidden = true;
      resetStatusModalControls();
      document.getElementById("modalBarcodeLabel").textContent = item.barcode;
      document.getElementById("modalNewStatus").value = item.status;
      document.getElementById("modalRelNotes").value = "";
      const repField = document.getElementById("modalRelRep");
      if (repField) { repField.value = ""; updateRelationsRepHint("modalRelRep"); }
      document.getElementById("modalExcGrantedBy").value = "";
      document.getElementById("modalExcInternalResp").value = "";
      document.getElementById("modalExcNotes").value = "";
      document.getElementById("modalCancelReason").value = "";
      RECEIPT_FIELDS.filter(id => id.startsWith("modal")).forEach(id => receiptIssue(id,""));
      syncModalConditionalFields();
      document.getElementById("statusEditModal").classList.add("open");
    };

    /* v75 — الاعتماد بيقفل كل أزرار النافذة وقت الكتابة؛ لازم ترجع تفتح في كل
       مرة النافذة تفتح، وإلا زرار الاعتماد يفضل مقفول بعد أول تغيير ناجح. */
    function resetStatusModalControls() {
      document.querySelectorAll("#statusEditModal input, #statusEditModal select, #statusEditModal button")
        .forEach(function (el) { el.disabled = false; });
    }

    function closeStatusEditModal() {
      editingTransferId = null;
      statusEditOrigin = null;
      statusEditManualErrorId = null;
      const manualNote = document.getElementById("modalManualNote");
      if (manualNote) manualNote.hidden = true;
      resetStatusModalControls();
      document.getElementById("statusEditModal").classList.remove("open");
    }

    /* v75 — تغيير حالة سطر خطأ مسجل بالايد.
       السطر ده مالوش تحويل، والحالة المطلوبة هي حالة تحويل. فالاختيار المؤكد
       بيعمل استلام للكود (نفس أعمدة الاستلام اللي شاشة الاستلام بتكتبها) ويربط
       سطر الخطأ بيه. مفيش أي كتابة قبل ما يدوس «اعتماد الحالة»، ومفيش أي حاجة
       بتتعمل وقت رسم الشاشة. */
    let statusEditManualErrorId = null;

    window.openManualErrorStatusModal = function (errId) {
      const err = (state.errors || []).find((e) => sameId(e.id, errId));
      if (!err) { showToast("مش لاقي السجل ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (errorIsClosed(err)) { showToast("السجل مقفول خلاص ومينفعش تتغير حالته"); return; }
      if (!hasPerm("transfer.receive")) { showToast("تغيير الحالة بيعمل استلام للكود، ومحتاج صلاحية الاستلام"); return; }
      const parsed = parseCode(err.accN);
      if (!parsed.valid) { showToast("الكود ده مش مقروء (فرع/سنة/شهر/تسلسل)، فمش ممكن يتعمل له تحويل. صحّح الكود الأول."); return; }
      if (String(parsed.branchCode) !== String(err.branchCode)) {
        showToast("فرع الكود (" + parsed.branchCode + ") مختلف عن فرع سطر الخطأ (" + err.branchCode + "). أرشف السطر وأضفه تاني بالفرع الصح.");
        return;
      }
      if (state.transfers.some((t) => t.barcode === err.accN)) {
        showToast("فيه تحويل بنفس الكود على الصفحة. حدّث الصفحة وجرّب تاني");
        return;
      }
      statusEditManualErrorId = err.id;
      editingTransferId = null;
      statusEditOrigin = null;
      resetStatusModalControls();
      document.getElementById("modalBarcodeLabel").textContent = err.accN + " · " + (err.branch || "-");
      document.getElementById("modalNewStatus").value = "pending_error";
      document.getElementById("modalRelNotes").value = "";
      const repField = document.getElementById("modalRelRep");
      if (repField) { repField.value = ""; updateRelationsRepHint("modalRelRep"); }
      document.getElementById("modalExcGrantedBy").value = "";
      document.getElementById("modalExcInternalResp").value = "";
      document.getElementById("modalExcNotes").value = "";
      document.getElementById("modalCancelReason").value = "";
      RECEIPT_FIELDS.filter((fid) => fid.startsWith("modal")).forEach((fid) => receiptIssue(fid, ""));
      const manualNote = document.getElementById("modalManualNote");
      if (manualNote) manualNote.hidden = false;
      syncModalConditionalFields();
      document.getElementById("statusEditModal").classList.add("open");
    };

    /* v70 — بعد تغيير حالة التحويل من شيت أخطاء الفروع، سطر الخطأ يتبع التحويل في
       الحالتين اللي التطبيق بيعرفهم أصلاً (نفس قاعدة زر «تم الحل»):
       تسليم لفرز ← الخطأ مقفول، ورجوع لمعلق خطأ ← الخطأ مفتوح تاني.
       أي حالة تانية بتسيب سطر الخطأ زي ما هو، وحالة التحويل الحقيقية بتظهر تحته في الشيت. */
    async function syncErrorRowForTransfer(transfer, nextStatus) {
      const err = state.errors.find((e) => transfer.id && sameId(e.transferId, transfer.id))
        || state.errors.find((e) => String(e.accN || "") === String(transfer.barcode || ""));
      if (!err) return;
      const shouldResolve = nextStatus === "delivered_to_sorting";
      const shouldReopen = nextStatus === "pending_error";
      if (!shouldResolve && !shouldReopen) return;
      if (Boolean(err.resolved) === shouldResolve) return;
      const user = getCurrentUser();
      const now = nowIso();
      await dbUpdate("transfer_errors", err.id, {
        is_resolved: shouldResolve,
        resolved_at: shouldResolve ? now : null,
        updated_by: user.id || null,
        updated_at: now
      });
      err.resolved = shouldResolve;
      err.resolvedAt = shouldResolve ? now : "";
      err.deliveredStatus = shouldResolve ? "تم التسليم" : "معلق";
    }

    async function confirmManualErrorStatus() {
      const err = (state.errors || []).find((e) => sameId(e.id, statusEditManualErrorId));
      if (!err) { window.closeStatusEditModal(); return; }
      if (errorIsClosed(err)) { receiptIssues({ modalNewStatus: "السجل مقفول خلاص ومينفعش تتغير حالته." }); return; }
      const nextStatus = document.getElementById("modalNewStatus").value;
      if (!STATUS_LABELS[nextStatus]) { receiptIssues({ modalNewStatus: "اختر حالة صحيحة." }); return; }
      if (nextStatus === "pending_error") {
        receiptIssues({ modalNewStatus: "السطر ده مسجل كخطأ بالفعل. اختر حالة مختلفة، أو استخدم «تم الحل»." });
        return;
      }
      if (!hasPerm("transfer.receive")) { receiptIssues({ modalNewStatus: "تغيير الحالة بيعمل استلام للكود، ومحتاج صلاحية الاستلام." }); return; }
      if (nextStatus === "cancelled" && !hasPerm("transfer.cancel")) { receiptIssues({ modalNewStatus: "إلغاء التحويل يتطلب صلاحية مستقلة." }); return; }
      const parsed = parseCode(err.accN);
      if (!parsed.valid) { receiptIssues({ modalNewStatus: "الكود مش مقروء (فرع/سنة/شهر/تسلسل)، فمش ممكن يتعمل له تحويل." }); return; }
      if (String(parsed.branchCode) !== String(err.branchCode)) {
        receiptIssues({ modalNewStatus: "فرع الكود (" + parsed.branchCode + ") مختلف عن فرع سطر الخطأ (" + err.branchCode + "). أرشف السطر وأضفه تاني بالفرع الصح." });
        return;
      }
      if (state.transfers.some((t) => t.barcode === err.accN)) {
        receiptIssues({ modalNewStatus: "فيه تحويل بنفس الكود على الصفحة. حدّث الصفحة وجرّب تاني." });
        return;
      }
      const val = (fid) => document.getElementById(fid).value.trim();
      const issues = {};
      if (nextStatus === "pending_relations" && !val("modalRelRep")) issues.modalRelRep = "اكتب أو اختر مسؤول العلاقات العامة.";
      if (nextStatus === "accepted_exception") {
        if (!val("modalExcGrantedBy")) issues.modalExcGrantedBy = "اكتب اسم مانح الاستثناء.";
        if (!val("modalExcNotes")) issues.modalExcNotes = "اكتب ملاحظات الاستثناء.";
      }
      if (nextStatus === "cancelled" && !val("modalCancelReason")) issues.modalCancelReason = "اكتب سبب الإلغاء.";
      if (!receiptIssues(issues)) return;
      const button = document.getElementById("btnConfirmStatusModal");
      if (button && button.disabled) return;
      const controls = [...document.querySelectorAll("#statusEditModal input, #statusEditModal select, #statusEditModal button")].filter((el) => !el.disabled);
      controls.forEach((el) => { el.disabled = true; });
      const user = getCurrentUser();
      const now = nowIso();
      const closesError = nextStatus === "delivered_to_sorting";
      const transferRow = {
        id: uuid(),
        barcode_full: err.accN,
        entry_method: "manual",
        branch_code: String(err.branchCode),
        branch_name: err.branch || null,
        code_year: parsed.year || null,
        code_month: Number(parsed.month) || null,
        sequence_no: parsed.seq || null,
        status: nextStatus,
        received_by: user.id || null,
        received_at: now,
        updated_by: user.id || null,
        updated_at: now,
        is_archived: false
      };
      if (nextStatus === "delivered_to_sorting") {
        transferRow.delivered_to_sorting_by = user.id || null;
        transferRow.delivered_to_sorting_at = now;
      }
      if (nextStatus === "pending_relations") {
        transferRow.relations_rep_name = val("modalRelRep");
        transferRow.relations_notes = val("modalRelNotes") || null;
      }
      if (nextStatus === "accepted_exception") {
        transferRow.exception_granted_by = val("modalExcGrantedBy");
        transferRow.exception_notes = val("modalExcNotes");
      }
      if (nextStatus === "cancelled") {
        transferRow.cancel_reason = val("modalCancelReason");
        transferRow.cancelled_at = now;
        transferRow.cancelled_by = user.id || null;
      }
      showWriteIssue(activeScreen, "");
      let newId = null;
      try {
        const saved = await dbInsert("transfers", transferRow);
        newId = isPositiveDbInteger(saved && saved.id) ? saved.id : null;
      } catch (error) {
        controls.forEach((el) => { el.disabled = false; });
        receiptIssue("modalNewStatus", writeIssueText("إنشاء استلام من سطر الخطأ", error));
        return;
      }
      if (!newId) {
        try {
          newId = await confirmedLifecycleTransferId({ id: transferRow.id, receivedBy: user.id, createdAt: now }, err.accN);
        } catch (_) { newId = null; }
      }
      try {
        await dbUpdate("transfer_errors", err.id, {
          transfer_id: newId,
          is_resolved: closesError,
          resolved_at: closesError ? now : null,
          updated_by: user.id || null,
          updated_at: now
        });
      } catch (error) {
        controls.forEach((el) => { el.disabled = false; });
        receiptIssue("modalNewStatus", "الاستلام اتعمل، لكن سطر الخطأ ما اتزامنش. عدّله من شيت الأخطاء. " + pgErrorText(error));
        return;
      }
      if (nextStatus === "pending_relations") {
        const repName = resolveRelationsRepName(val("modalRelRep")), relNotes = val("modalRelNotes");
        try {
          const relRow = {
            id: uuid(), transfer_id: newId, barcode_full: err.accN,
            branch_code: String(err.branchCode), branch_name: err.branch || null,
            code_year: parsed.year || null, code_month: Number(parsed.month) || null,
            rep_id: lookupIds.relationsReps[repName] || null, rep_name: repName,
            follow_up_notes: relNotes || null, case_status: "pending",
            opened_by: user.id || null, opened_at: now, is_archived: false,
            updated_by: user.id || null, updated_at: now
          };
          const relSaved = await insertRelationsCaseWithRep(relRow);
          state.relationsCases.unshift({
            id: (relSaved && relSaved.id) || relRow.id, transferId: newId, barcode: err.accN,
            branchName: err.branch || "", repName, notes: relNotes, status: "pending",
            openedAtText: formatTimestamp(now), archived: false
          });
        } catch (error) {
          showWriteIssue(activeScreen, "الاستلام اتعمل، لكن ملف العلاقات ما اتأكدش. راجع شيت العلاقات. " + pgErrorText(error));
        }
      }
      if (nextStatus === "accepted_exception") {
        const grantedBy = val("modalExcGrantedBy"), internalResp = val("modalExcInternalResp"), excNotes = val("modalExcNotes");
        try {
          const excRow = {
            id: uuid(), transfer_id: newId, barcode_full: err.accN,
            branch_code: String(err.branchCode), branch_name: err.branch || null,
            code_year: parsed.year || null, code_month: Number(parsed.month) || null,
            granted_by_name: grantedBy, internal_responsible_name: internalResp || null,
            exception_notes: excNotes || null, approved_by: user.id || null,
            approved_at: now, is_archived: false,
            updated_by: user.id || null, updated_at: now
          };
          const excSaved = await dbInsert("transfer_exceptions", excRow);
          state.exceptions.unshift({
            id: (excSaved && excSaved.id) || excRow.id, transferId: newId, barcode: err.accN,
            branchName: err.branch || "", grantedBy, internalResp, notes: excNotes,
            approvedByName: user.fullName, approvedAtText: formatTimestamp(now), archived: false
          });
        } catch (error) {
          showWriteIssue(activeScreen, "الاستلام اتعمل، لكن سطر الاستثناء ما اتأكدش. راجع سجل الاستثناءات. " + pgErrorText(error));
        }
      }
      const eventByStatus = {
        delivered_to_sorting: ["RECEIVED_VALID", "استلام تحويل صحيح وتسليمه للفرز"],
        pending_relations: ["RECEIVED_PENDING_RELATIONS", "تعليق التحويل للعلاقات العامة"],
        accepted_exception: ["RECEIVED_EXCEPTION", "قبول التحويل كاستثناء وتسليمه للفرز"],
        cancelled: ["CANCELLED", "إلغاء التحويل"]
      };
      /* v176 — سطر حركة: تغيير حالة */
      try {
        reviewerActivityLog("state_change", err.accN, {
          note: (STATUS_LABELS[nextStatus] || {}).text || String(nextStatus || ""),
          branch: String(err.branchCode || "")
        });
      } catch (e) {}
      const ev = eventByStatus[nextStatus];
      if (ev) {
        addLifecycleEvent(err.accN, ev[0], ev[1],
          "من سطر خطأ مسجل بالايد — تصحيح تصنيف (سجّله: " + (err.createdByName || "-") + ")", err.branch);
        addAuditLog("الأخطاء", "تغيير حالة سطر خطأ مسجل بالايد إلى " + STATUS_LABELS[nextStatus].text, err.accN, err.branch);
      }
      const localTransfer = {
        id: newId || transferRow.id,
        barcode: err.accN,
        branchCode: Number(err.branchCode),
        branchName: err.branch || "",
        year: parsed.year,
        month: parsed.month,
        status: nextStatus,
        createdAt: now,
        createdAtText: formatTimestamp(now),
        receivedBy: user.id,
        receivedByName: user.fullName,
        archived: false,
        deliveredAtText: nextStatus === "delivered_to_sorting" ? formatTimestamp(now) : "",
        /* v162 — الاستلام اليدوي من سطر خطأ بياخد الاسم والشركة من السطر */
        patientName: err.patientName || "",
        contract: err.contract || "",
        relationsRepName: nextStatus === "pending_relations" ? resolveRelationsRepName(val("modalRelRep")) : "",
        exceptionGrantedBy: nextStatus === "accepted_exception" ? val("modalExcGrantedBy") : "",
        cancelReason: nextStatus === "cancelled" ? val("modalCancelReason") : "",
        cancelledByName: nextStatus === "cancelled" ? user.fullName : ""
      };
      state.transfers.unshift(localTransfer);
      err.transferId = localTransfer.id;
      err.resolved = closesError;
      err.resolvedAt = closesError ? now : "";
      err.deliveredStatus = closesError ? "تم التسليم" : "معلق";
      saveState();
      renderAll();
      window.closeStatusEditModal();
      showToast("اتعمل استلام للكود بحالة «" + STATUS_LABELS[nextStatus].text + "» وسطر الخطأ اتزامن");
    }

    async function confirmStatusModal() {
      if (statusEditManualErrorId != null) { await confirmManualErrorStatus(); return; }
      if (!editingTransferId) return;
      const item = state.transfers.find((t) => sameId(t.id, editingTransferId));
      const requestedStatus = document.getElementById("modalNewStatus").value;
      /* v59 — لو الحالة المختارة هي نفسها الحالية: مفيش كتابة، ومفيش سجل علاقات
         أو استثناء مكرر لنفس التحويل. */
      if (item && requestedStatus === item.status) {
        receiptIssues({ modalNewStatus: "الحالة الحالية هي «" + ((STATUS_LABELS[item.status] || {}).text || item.status) + "». اختر حالة مختلفة قبل التأكيد." });
        return;
      }
      const resolvingPending = requestedStatus === "delivered_to_sorting" &&
        ["pending_error","pending_relations"].includes(item?.status);
      /* سياسة RLS على جدول transfers تقبل transfer.resolve_pending فقط لحل أي معلق (خطأ أو علاقات) */
      const resolvePermission = "transfer.resolve_pending";
      const cancelling = requestedStatus === "cancelled" && hasPerm("transfer.cancel");
      const receiver = getCurrentUser();
      if (!item || !receiver.active || !receiver.id) {
        receiptIssues({modalNewStatus:"الحالة لم تتغيّر. تعذّر تحديد السجل أو الحساب النشط."}); return;
      }
      if (resolvingPending && !hasPerm(resolvePermission)) {
        receiptIssues({modalNewStatus:"الحالة لم تتغيّر. حل التحويل المعلق يحتاج صلاحية."}); return;
      }
      if (!resolvingPending && !cancelling && requestedStatus !== "cancelled") {
        /* v65 — الأدمن النشط مش شرط يكون هو المستلم ولا يستنى اليوم: القاعدة بتسمح له
           بـrecords.edit_anytime_override، والفحص هنا كان بيوقفه قبل أي كتابة.
           أي حد تاني: نفس القاعدة حرفيًا زي ما هي. */
        if (!isActiveAdmin() && !sameId(item.receivedBy, receiver.id)) {
          receiptIssues({modalNewStatus:"الحالة لم تتغيّر. التعديل العادي للمستلم نفسه فقط."}); return;
        }
        const day = toCairoDateStr(item.createdAt);
        if (!isActiveAdmin() && (!day || day !== todayCairoStr())) {
          const date = day ? `تاريخ استلام التحويل ${day}.` : "تاريخ الاستلام غير متاح.";
          receiptIssues({modalNewStatus:`الحالة لم تتغيّر. ${date} التعديل بيقفل عند منتصف الليل بتوقيت القاهرة.`}); return;
        }
      }

      if (!isActiveAdmin() && !resolvingPending && !hasPerm("transfer.edit_same_day") && requestedStatus !== "cancelled") {
        receiptIssues({modalNewStatus:"ليست لديك صلاحية تعديل حالة الاستلام."}); return;
      }
      if (requestedStatus === "cancelled" && !hasPerm("transfer.cancel")) {
        receiptIssues({modalNewStatus:"إلغاء التحويل يتطلب صلاحية مستقلة."}); return;
      }

      const nextStatus = document.getElementById("modalNewStatus").value;
      RECEIPT_FIELDS.filter(id => id.startsWith("modal")).forEach(id => receiptIssue(id,""));
      const val = (id) => document.getElementById(id).value.trim();
      const issues = {};
      if (nextStatus === "pending_relations" && !val("modalRelRep")) issues.modalRelRep = "اكتب أو اختر مسؤول العلاقات العامة.";
      if (nextStatus === "accepted_exception") {
        if (!val("modalExcGrantedBy")) issues.modalExcGrantedBy = "اكتب اسم مانح الاستثناء.";
        if (!val("modalExcNotes")) issues.modalExcNotes = "اكتب ملاحظات الاستثناء.";
      }
      if (nextStatus === "cancelled" && !val("modalCancelReason")) issues.modalCancelReason = "اكتب سبب الإلغاء.";
      if (!receiptIssues(issues)) return;
      if (item.archived) { receiptIssues({modalNewStatus:"أخرج السجل من الأرشيف قبل تعديل حالته."}); return; }
      // Confirm the main row before changing the UI or creating a related row/event.
      const button = document.getElementById("btnConfirmStatusModal");
      if (button.disabled) return;
      showWriteIssue("receiving", "");
      const patch = {status: nextStatus, updated_by: getCurrentUser().id || null, updated_at: nowIso()};
      if (nextStatus === "pending_relations") Object.assign(patch,{relations_rep_name:val("modalRelRep"),relations_notes:val("modalRelNotes") || null});
      if (nextStatus === "accepted_exception") Object.assign(patch,{exception_granted_by:val("modalExcGrantedBy"),exception_notes:val("modalExcNotes")});
      if (nextStatus === "cancelled") Object.assign(patch,{cancel_reason:val("modalCancelReason"),cancelled_at:patch.updated_at,cancelled_by:patch.updated_by});
      if (nextStatus === "delivered_to_sorting") Object.assign(patch,{delivered_to_sorting_at:patch.updated_at,delivered_to_sorting_by:patch.updated_by});
      const disabledForWrite = [...document.querySelectorAll("#statusEditModal input, #statusEditModal select, #statusEditModal button")].filter(el => !el.disabled);
      disabledForWrite.forEach(el => { el.disabled = true; });
      if (resolvingPending && item.status === "pending_error") {
        try { await resolvePendingErrorAtomic(item.id);closeStatusEditModal();showToast('تم حل المعلق وإغلاق أخطائه معًا'); }
        catch(error){receiptIssue('modalNewStatus',writeIssueText('حل المعلق',error));}
        finally{disabledForWrite.forEach(el=>{el.disabled=false;});}
        return;
      }
      try { await dbUpdate("transfers", item.id, patch); }
      catch (error) {
        const rejection = receiptRule(error, true,{exceptionGrantedBy:val("modalExcGrantedBy"),exceptionNotes:val("modalExcNotes")});
        disabledForWrite.forEach(el => { el.disabled = false; });
        const raw = String(error?.message || pgErrorText(error));
        const definite = rejection || (error?.code && !/^(?:08|PGRST5)/.test(String(error.code)));
        receiptIssue("modalNewStatus", (definite ? "الحالة لم تتغيّر. " : "تعذّر تأكيد تغيير الحالة. راجع سجل الاستلام قبل إعادة المحاولة. ") + raw);
        const fields = Object.fromEntries(Object.entries(rejection || {}).filter(([id]) => id !== "modalNewStatus"));
        receiptIssues(fields, "modalNewStatus");
        return;
      } finally { disabledForWrite.forEach(el => { el.disabled = false; }); }
      if (statusEditOrigin === "errors") {
        try { await syncErrorRowForTransfer(item, nextStatus); }
        catch (error) {
          showWriteIssue("errors", "حالة التحويل اتغيّرت، لكن سطر الخطأ ما اتزامنش. عدّله من شيت الأخطاء. " + pgErrorText(error));
        }
      }
      const user = getCurrentUser();
      const oldStatus = item.status;
      const now = nowIso();

      if (nextStatus === "delivered_to_sorting" && oldStatus === "pending_relations") {
        try { await closeOpenRelationsForTransfer(item.id, item.barcode, "أُغلق مع تحويل الحالة إلى مستلم صحيح"); }
        catch (error) {
          saveState(); renderAll();
          receiptIssues({ modalNewStatus: "الحالة اتغيّرت لمستلم صحيح، لكن ملف العلاقات ما اتقفلش. اقفله من شيت العلاقات. " + pgErrorText(error) });
          return;
        }
      }

      /* v63 — مفيش أرشفة لسطر الاستثناء عند التسجيل: الأرشفة بقت للكود كله،
         وسطر الاستثناء بيفضل مفتوح مع الكود ومكتوب عليه «الاستثناء مكتمل» من حالة التحويل. */

      if (nextStatus === "pending_relations") {
        const repName = resolveRelationsRepName(document.getElementById("modalRelRep").value);
        const notes = document.getElementById("modalRelNotes").value.trim();
        if (!repName) {
          showToast("اكتب أو اختر مسؤول العلاقات العامة");
          return;
        }
        item.status = nextStatus;
        item.relationsRepName = repName;
        const relCase = {
          id: uuid(),
          transferId: item.id,
          barcode: item.barcode,
          branchName: item.branchName,
          repName,
          codeYear: item.year,
          codeMonth: item.month,
          notes,
          status: "pending",
          openedBy: user.id,
          openedByName: user.fullName,
          createdAt: now,
          openedAtText: nowFormatted(),
          archived: false
        };
        closeStatusEditModal(); renderAll();
        enqueueWrite("حفظ معلق العلاقات " + item.barcode, async () => {
          let saved;
          try { saved = await insertRelationsCaseWithRep({
          id: relCase.id,
          transfer_id: item.id,
          barcode_full: item.barcode,
          branch_code: item.branchCode == null ? null : String(item.branchCode),
          branch_name: item.branchName || null,
          code_year: storedBarcodeYear(item.year),
          code_month: Number(item.month) || null,
          rep_id: lookupIds.relationsReps[repName] || null,
          rep_name: repName,
          follow_up_notes: notes || null,
          case_status: "pending",
          opened_by: user.id || null,
          opened_at: now,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: now
          }); } catch (error) {
            showWriteIssue("receiving", "حالة التحويل اتحفظت، لكن السجل المرتبط ما اتأكدش. راجع السجل قبل إعادة التسجيل. " + pgErrorText(error));
            return;
          }
          relCase.id = saved.id;
          state.relationsCases.unshift(relCase);
        addLifecycleEvent(item.barcode, "STATUS_CHANGED", "تعديل الحالة إلى معلق علاقات", `من ${oldStatus} إلى معلق علاقات | المسؤول: ${repName}${notes ? " | شروط: " + notes : ""}`, item.branchName);
        addAuditLog("الاستلام", "تعديل حالة تحويل إلى معلق علاقات", item.barcode, item.branchName);
        saveState();
        renderAll();
        renderAll(); showToast("تم حفظ التحويل والسجل المرتبط: " + item.barcode);
        });
        return;
      }

      if (nextStatus === "accepted_exception") {
        const grantedBy = document.getElementById("modalExcGrantedBy").value.trim();
        const internalResp = document.getElementById("modalExcInternalResp").value.trim();
        const notes = document.getElementById("modalExcNotes").value.trim();
        if (!grantedBy || !notes) {
          showToast("أدخل مانح الاستثناء والملاحظات");
          return;
        }
        item.status = nextStatus;
        const exception = {
          id: uuid(),
          transferId: item.id,
          barcode: item.barcode,
          branchName: item.branchName,
          grantedBy,
          codeYear: item.year,
          codeMonth: item.month,
          internalResp,
          notes,
          approvedBy: user.id,
          approvedByName: user.fullName,
          createdAt: now,
          approvedAtText: nowFormatted(),
          archived: false
        };
        closeStatusEditModal(); renderAll();
        enqueueWrite("حفظ الاستثناء " + item.barcode, async () => {
          let saved;
          try { saved = await dbInsert("transfer_exceptions", {
          id: exception.id,
          transfer_id: item.id,
          barcode_full: item.barcode,
          branch_code: item.branchCode == null ? null : String(item.branchCode),
          branch_name: item.branchName || null,
          code_year: storedBarcodeYear(item.year),
          code_month: Number(item.month) || null,
          granted_by_name: grantedBy,
          internal_responsible_name: internalResp,
          exception_notes: notes || null,
          approved_by: user.id || null,
          approved_at: now,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: now
          }); } catch (error) {
            showWriteIssue("receiving", "حالة التحويل اتحفظت، لكن السجل المرتبط ما اتأكدش. راجع السجل قبل إعادة التسجيل. " + pgErrorText(error));
            return;
          }
          exception.id = saved.id;
          state.exceptions.unshift(exception);
        addLifecycleEvent(item.barcode, "STATUS_CHANGED", "تعديل الحالة إلى مقبول كاستثناء", `مانح الاستثناء: ${grantedBy} | المسؤول: ${internalResp}${notes ? " | شروط: " + notes : ""}`, item.branchName);
        addAuditLog("الاستلام", "تعديل حالة تحويل إلى مقبول كاستثناء", item.barcode, item.branchName);
        saveState();
        renderAll();
        renderAll(); showToast("تم حفظ التحويل والسجل المرتبط: " + item.barcode);
        });
        return;
      }

      if (nextStatus === "pending_error") {
        item.status = nextStatus;
        addLifecycleEvent(item.barcode, "STATUS_CHANGED", "تعديل الحالة إلى معلق خطأ ونقله لقائمة الأخطاء", `من ${oldStatus} إلى معلق خطأ`, item.branchName);
        addAuditLog("الاستلام", "تعديل حالة تحويل إلى معلق خطأ", item.barcode, item.branchName);
        activeScreen = "errors";
        prefillErrorForm(item.barcode, item);
        closeStatusEditModal();
        saveState();
        renderAll();
        focusErrorMistakeField();
        showToast("تم تحديث الحالة إلى معلق خطأ والانتقال لقائمة الأخطاء");
        return;
      }

      if (nextStatus === "cancelled") {
        if (!requirePerm("transfer.cancel", "ليس لديك صلاحية إلغاء التحويل")) {
          closeStatusEditModal();
          return;
        }
        const reason = val("modalCancelReason");
        item.status = nextStatus;
        item.cancelReason = reason.trim();
        item.cancelledAtText = nowFormatted();
        item.cancelledByName = user.fullName;
        addLifecycleEvent(item.barcode, "CANCELLED", "إلغاء التحويل", `السبب: ${reason.trim()}`, item.branchName);
        addAuditLog("الاستلام", "إلغاء تحويل", item.barcode, item.branchName);
        closeStatusEditModal();
        saveState();
        renderAll();
        showToast("تم إلغاء التحويل وتسجيل السبب");
        return;
      }

      item.status = nextStatus;
      addLifecycleEvent(item.barcode, "STATUS_CHANGED", "تعديل حالة التحويل في نفس اليوم", `من ${oldStatus} إلى ${nextStatus}`, item.branchName);
      addAuditLog("الاستلام", "تعديل حالة تحويل في نفس اليوم", item.barcode, item.branchName);
      closeStatusEditModal();
      saveState();
      renderAll();
      showToast("تم تحديث حالة التحويل");
    }

    /* قواعد الوصول الحالية للأرشفة والإخراج. تُراجع هنا كوحدة واحدة بعد تحديد دور المراجع.
       صلاحيات Supabase وقراءة الصف لا تتغيّر لمجرد تغيير هذه الكتلة. */
    const ARCHIVE_REQUIRES_SAME_DAY = false; // قرار اليوم مستقل عن شرط ملكية السجل.
    const ARCHIVE_UI_POLICY = Object.freeze({
      transfer: { table: "transfers", collection: "transfers", owner: "receivedBy", archive: ["archive.add"], restore: ["archive.restore"] },
      error: { table: "transfer_errors", collection: "errors", owner: "createdBy", archive: ["archive.add"], restore: ["archive.restore"] },
      dispatch: { table: "branch_dispatches", collection: "dispatches", owner: "dispatchedBy", archive: ["archive.add"], restore: ["archive.restore"] },
      exception: { table: "transfer_exceptions", collection: "exceptions", owner: "approvedBy", archive: ["archive.add"], restore: ["archive.restore"] }
    });

    /* v63 — الأرشفة بقت للكود كله: أي زرار أرشفة في أي شاشة بيأرشف التحويل
       مع كل سجلاته (أخطاء، علاقات، استثناءات، إنزال) في عملية واحدة على القاعدة.
       السبب والمستخدم والتاريخ بيتكتبوا على الكود نفسه، وكل سجلاته بتاخد نفس السبب. */
    const CODE_ARCHIVE_RPC = "archive_code_v63";
    const ARCHIVE_ENTRY_LABEL = { transfer: "سجل التحويلات", error: "سجل الأخطاء", dispatch: "سجل الإنزال", exception: "سجل الاستثناءات" };

    function codeOfRecord(kind, row) {
      return String((kind === "error" ? row && row.accN : row && row.barcode) || "");
    }

    function transferOfCode(code) {
      return state.transfers.find(function (t) { return String(t.barcode) === String(code); }) || null;
    }

    function codeChildren(code) {
      const same = function (v) { return String(v || "") === String(code || ""); };
      return {
        errors: (state.errors || []).filter(function (e) { return same(e.accN); }),
        relations: (state.relationsCases || []).filter(function (r) { return same(r.barcode); }),
        exceptions: (state.exceptions || []).filter(function (x) { return same(x.barcode); }),
        dispatches: (state.dispatches || []).filter(function (d) { return same(d.barcode); })
      };
    }

    function childrenSummary(c) {
      const parts = [];
      if (c && c.errors && c.errors.length) parts.push("أخطاء " + c.errors.length);
      if (c && c.relations && c.relations.length) parts.push("ملفات علاقات " + c.relations.length);
      if (c && c.exceptions && c.exceptions.length) parts.push("استثناءات " + c.exceptions.length);
      if (c && c.dispatches && c.dispatches.length) parts.push("إنزال " + c.dispatches.length);
      return parts.length ? "معاه: " + parts.join("، ") : "مفيش سجلات مرتبطة";
    }

    function markCodeArchived(transfer, children, reason, restore) {
      const user = getCurrentUser();
      const now = nowIso();
      const stamp = formatTimestamp(now);
      const apply = function (rec) {
        if (!rec) return;
        rec.archived = !restore;
        rec.archiveReason = restore ? "" : reason;
        rec.unarchiveReason = restore ? reason : "";
        rec.archivedAt = restore ? "" : now;
        rec.archivedAtText = restore ? "" : stamp;
        rec.archivedByName = restore ? "" : user.fullName;
      };
      apply(transfer);
      ["errors", "relations", "exceptions", "dispatches"].forEach(function (key) {
        (children[key] || []).forEach(apply);
      });
    }

    function codeArchiveErrorText(error, restore) {
      const code = String((error && error.code) || "");
      if (code === "PGRST202" || code === "42883") {
        return (restore ? "إخراج الكود من الأرشيف" : "أرشفة الكود") +
          " محتاج ترحيل archive-code-v63 على قاعدة البيانات. مفيش أي حاجة اتغيّرت.";
      }
      return writeIssueText(restore ? "إخراج الكود من الأرشيف" : "أرشفة الكود", error);
    }

    /* الأرشفة من أي شاشة: بنحدد الكود من السطر، والكتابة بتحصل على الكود كله. */
    async function archiveWholeCode(kind, row) {
      const code = codeOfRecord(kind, row);
      const transfer = transferOfCode(code);
      if (!code || !transfer) {
        showToast("مفيش تحويل بالكود ده في الصفحة. الأرشفة بقت للكود كله — حدّث الصفحة وجرّب تاني.");
        return;
      }
      if (transfer.archived) { showToast("الكود ده في الأرشيف بالفعل"); return; }
      if (!canArchiveKind("transfer") || !canArchiveRow("transfer", transfer)) {
        showToast("الأرشفة متاحة لسجلاتك فقط، وللكود كله");
        return;
      }
      const note = archiveNoteInput(false);
      if (note === null) return;
      const reason = composeArchiveReason("transfer", transfer, note, false) +
        " | اتأرشف من " + (ARCHIVE_ENTRY_LABEL[kind] || "شاشة") + " مع كل بياناته";
      const children = codeChildren(code);
      const pendingKey = "code:" + code;
      if (archiveWritesPending.has(pendingKey)) return;
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      try {
        const res = await sb.rpc(CODE_ARCHIVE_RPC, { p_barcode: code, p_archive: true, p_reason: reason });
        if (res && res.error) { showWriteIssue(screen, codeArchiveErrorText(res.error, false)); return; }
        markCodeArchived(transfer, children, reason, false);
        /* v69 — اتشال سطر المراجعة: أعمدة الأرشفة على الصف (السبب ومين وامتى)
           + حدث ARCHIVED في دورة الحياة + صف transfer_archive_events. */
        state.archivedItems = buildArchiveList();
        saveState(); renderAll();
        showToast("الكود اتنقل للأرشيف — " + childrenSummary(children));
      } finally { archiveWritesPending.delete(pendingKey); }
    }

    async function restoreWholeCode(entry) {
      if (!entry) return;
      const code = String(entry.ref || "").split(" - ")[0];
      const transfer = transferOfCode(code);
      if (!transfer || !transfer.archived) {
        showToast("السطر ده مش مربوط بكود مؤرشف. بيتصحح بسكربت المطابقة، مش من هنا.");
        return;
      }
      if (!canRestoreArchived({ table: "transfers", rawId: transfer.id })) { showToast("ليست لديك صلاحية إخراج هذا السجل من الأرشيف"); return; }
      const note = archiveNoteInput(true);
      if (note === null) return;
      const reason = composeArchiveReason("transfer", transfer, note, true) + " | رجع للسجل مع كل بياناته";
      const children = codeChildren(code);
      const pendingKey = "code:" + code;
      if (archiveWritesPending.has(pendingKey)) return;
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      try {
        const res = await sb.rpc(CODE_ARCHIVE_RPC, { p_barcode: code, p_archive: false, p_reason: reason });
        if (res && res.error) { showWriteIssue(screen, codeArchiveErrorText(res.error, true)); return; }
        markCodeArchived(transfer, children, reason, true);
        /* v69 — اتشال سطر المراجعة: أعمدة الإخراج على الصف + حدث UNARCHIVED
           في دورة الحياة + صف transfer_archive_events. */
        state.archivedItems = buildArchiveList();
        saveState(); renderAll();
        showToast("الكود رجع للسجل — " + childrenSummary(children));
      } finally { archiveWritesPending.delete(pendingKey); }
    }

    function canArchiveKind(kind) {
      const policy = ARCHIVE_UI_POLICY[kind];
      return !!policy && (isActiveAdmin() || policy.archive.some((key) => hasPerm(key)));
    }

    function canUseArchiveRow(policy, row, archive) {
      const user = getCurrentUser();
      if (!policy || !row || !user.active) return false;
      if (isActiveAdmin()) return true;
      if (!sameId(row[policy.owner], user.id) || !user.id) return false;
      return !archive || !ARCHIVE_REQUIRES_SAME_DAY || toCairoDateStr(row.createdAt) === todayCairoStr();
    }

    function canArchiveRow(kind, row) {
      return canArchiveKind(kind) && canUseArchiveRow(ARCHIVE_UI_POLICY[kind], row, true);
    }

    function cleanArchiveReason(reason) {
      const clean = String(reason ?? "").replace(/^[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]+|[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]+$/g, "");
      return !clean || clean.replace(/[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]/g, "") === "بدونسبب" ? "" : clean;
    }

    /* v62 — سبب الأرشفة يتكتب من حالة السجل الحقيقية وقت العملية،
       + المستخدم + الوقت. المستخدم يقدر يضيف ملاحظة، لكنه ما يقدرش يستبدل الحقيقة. */
    function archiveKindLabel(kind) {
      return { transfer: "تحويل", error: "سجل خطأ", dispatch: "حركة إنزال", exception: "سجل استثناء" }[kind] || "سجل";
    }

    function linkedTransferOf(kind, row) {
      const code = kind === "error" ? row.accN : row.barcode;
      return state.transfers.find(function (t) {
        return (row.transferId && sameId(t.id, row.transferId)) || (code && t.barcode === code);
      }) || null;
    }

    function archiveFactLine(kind, row) {
      const linked = linkedTransferOf(kind, row);
      const statusText = linked
        ? ((STATUS_LABELS[linked.status] || {}).text || linked.status)
        : "التحويل غير موجود في الصفحة";
      const parts = ["حالة التحويل: " + statusText];
      if (kind === "error") {
        parts.push("حالة الخطأ: " + (row.resolved ? "تم التسليم" : "معلق"));
        parts.push("الخطأ: " + (row.mistake || "-"));
      }
      if (kind === "dispatch") parts.push("الفرع المستهدف: " + (row.targetBranchName || "-"));
      if (kind === "transfer") parts.push("الفرع: " + (row.branchName || "-"));
      if (kind === "exception") parts.push("مانح الاستثناء: " + (row.grantedBy || "-"));
      return archiveKindLabel(kind) + " — " + parts.join(" — ");
    }

    function composeArchiveReason(kind, row, note, restore) {
      const user = getCurrentUser();
      const head = restore ? "إخراج من الأرشيف" : "أرشفة";
      const fact = archiveFactLine(kind, row) + " — " + head + " بواسطة " + (user.fullName || "-") + " في " + nowFormatted();
      const clean = String(note == null ? "" : note).trim();
      return clean ? fact + " | ملاحظة: " + clean : fact;
    }

    /* الملاحظة اختيارية. لو رجّع null يبقى المستخدم ألغى العملية. */
    function archiveNoteInput(restore) {
      const head = restore ? "إخراج السجل من الأرشيف" : "أرشفة السجل";
      const note = prompt(head + ": ملاحظة إضافية (اختياري). السبب الحقيقي — حالة السجل والمستخدم والوقت — بيتكتب تلقائيًا.", "");
      return note === null ? null : String(note).trim();
    }

    function archiveReasonInput(restore) {
      const reason = prompt(restore ? "اكتب سبب إخراج السجل من الأرشيف:" : "اكتب سبب الأرشفة (بديل الحذف):");
      if (reason === null) return null;
      const clean = cleanArchiveReason(reason);
      if (!clean) {
        showToast(restore ? "يجب كتابة سبب إخراج السجل من الأرشيف" : "يجب كتابة سبب الأرشفة");
        return null;
      }
      return clean;
    }

    const archiveWritesPending = new Set();

    async function writeArchiveTransition(policy, id, patch) {
      if (policy.table !== "transfer_errors") return dbUpdate(policy.table, id, patch);
      const { data, error } = await sb.rpc("set_own_record_archive_v46", {
        p_kind: "error", p_id: realIdOf(id), p_archive: patch.is_archived,
        p_reason: patch.is_archived ? patch.archive_reason : patch.unarchive_reason
      });
      if (error && (error.code === "PGRST202" || error.code === "42883")) {
        throw new Error("أرشفة وإخراج الأخطاء محتاجين ترحيل الأرشيف v46 على قاعدة البيانات.");
      }
      if (error) throw error;
      return data;
    }

    const operationalArchiveShown = new Set();
    function bindOpenListSwitches() {
      const excBtn = document.getElementById("btnExceptionsCompleted");
      if (excBtn && !excBtn.dataset.bound) {
        excBtn.dataset.bound = "1";
        excBtn.addEventListener("click", function () {
          exceptionsCompletedShown = !exceptionsCompletedShown;
          renderExceptionsTable();
        });
      }
      const relBtn = document.getElementById("btnRelationsReceived");
      if (relBtn && !relBtn.dataset.bound) {
        relBtn.dataset.bound = "1";
        relBtn.addEventListener("click", function () {
          relationsReceivedShown = !relationsReceivedShown;
          renderRelationsTable();
          renderRelationsReceived();
        });
      }
    }

    function renderOperationalArchives() {
      document.querySelectorAll("[data-archive-view]").forEach((btn) => {
        const kind = btn.dataset.archiveView;
        const policy = ARCHIVE_UI_POLICY[kind];
        const panel = document.getElementById("operationalArchive-" + kind);
        const visible = operationalArchiveShown.has(kind);
        btn.setAttribute("aria-expanded", String(visible));
        panel.hidden = !visible;
        if (!visible) return;
        /* v89 — لوحة أرشيف الأخطاء جوه شاشة الأخطاء، فنفس القاعدة: سطورك إنت بس. */
        const sourceRows = kind === "error"
          ? screenRows(state[policy.collection], policy.owner, "errors")
          : scopeRows(state[policy.collection], policy.owner);
        const rows = sourceRows.filter((row) => row.archived || (kind === "error" && row.resolved));
        panel.innerHTML = `<div class="card-title" style="margin-top:14px;">${kind === "error" ? "الأخطاء المحلولة والمؤرشفة" : "السجلات المؤرشفة"}</div><div class="table-wrap"><table>
          <thead><tr><th>الكود</th><th>الحالة</th><th>سبب الأرشفة</th><th>الإجراء</th></tr></thead>
          <tbody>${rows.map((row) => {
            const entry = {table: policy.table, rawId: row.id};
            const label = kind === "error" ? (row.resolved ? "تم الحل" : "معلق") : kind === "transfer" ? (STATUS_LABELS[row.status]?.text || "-") : "تم الإنزال";
            return `<tr><td><strong>${escapeHtml(row.accN || row.barcode)}</strong></td><td>${escapeHtml(label)}</td>
              <td>${escapeHtml(row.archiveReason || "-")}</td><td>${row.archived
              ? `<button type="button" class="btn-accent" data-restore-id="${escapeHtml(row.id)}" ${canRestoreArchived(entry) ? "" : "disabled"}>إخراج من الأرشيف</button>`
              : `<button type="button" class="btn-warning" data-archive-id="${escapeHtml(row.id)}" ${canArchiveRow(kind, row) ? "" : "disabled"}>أرشفة</button>`}</td></tr>`;
          }).join("") || '<tr><td colspan="4">مفيش سجلات مؤرشفة في نطاقك.</td></tr>'}</tbody></table></div>`;
        panel.querySelectorAll("[data-archive-id]").forEach(b => b.addEventListener("click", () => archiveRecord(kind, b.dataset.archiveId)));
        panel.querySelectorAll("[data-restore-id]").forEach(b => b.addEventListener("click", () => {
          const entry = buildArchiveList().find(x => x.table === policy.table && sameId(x.rawId, b.dataset.restoreId));
          restoreArchiveEntry(entry);
        }));
      });
    }

    function archiveRecord(kind, id) {
      const policy = ARCHIVE_UI_POLICY[kind];
      if (!policy) { showToast("نوع السجل غير معروف"); return; }
      const row = state[policy.collection].find((x) => sameId(x.id, id));
      if (!row) { showToast("مش لاقي السجل ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (!canArchiveKind(kind)) { showToast("ليس لديك صلاحية أرشفة هذا النوع من السجلات"); return; }
      if (!canArchiveRow(kind, row)) { showToast(ARCHIVE_REQUIRES_SAME_DAY ? "الأرشفة متاحة لسجلاتك في نفس يوم التسجيل فقط" : "الأرشفة متاحة لسجلاتك فقط"); return; }
      archiveWholeCode(kind, row);
    }

    /* v63 — أرشفة سطر واحد: مش مستخدمة في التطبيق بعد قاعدة «الكود كله».
       موجودة كمرجع للسلوك القديم لو احتاجنا نرجع له. */
    function archiveSingleRowLegacy(kind, id) {
      if (!canArchiveKind(kind)) { showToast("ليس لديك صلاحية أرشفة هذا النوع من السجلات"); return; }
      const policy = ARCHIVE_UI_POLICY[kind];
      const item = state[policy.collection].find((x) => sameId(x.id, id));
      if (!canArchiveRow(kind, item)) { showToast(ARCHIVE_REQUIRES_SAME_DAY ? "الأرشفة متاحة لسجلاتك في نفس يوم التسجيل فقط" : "الأرشفة متاحة لسجلاتك فقط"); return; }
      const pendingKey = policy.table + ":" + item.id;
      if (item.archived || archiveWritesPending.has(pendingKey)) return;
      const note = archiveNoteInput(false);
      if (note === null) return;
      const reason = composeArchiveReason(kind, item, note, false);
      const user = getCurrentUser();
      const now = nowIso();
      const barcode = kind === "error" ? item.accN : item.barcode;
      const branch = kind === "error" ? item.branch : (kind === "dispatch" ? item.targetBranchName : item.branchName);
      const action = kind === "error" ? "أرشفة سجل خطأ" : (kind === "dispatch" ? "أرشفة حركة إنزال" : (kind === "exception" ? "أرشفة استثناء مكتمل" : "أرشفة التحويل"));
      const patch = { is_archived: true, archive_reason: reason, archived_at: now, archived_by: user.id || null,
        updated_by: user.id || null, updated_at: now };
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      enqueueWrite(action + " " + barcode, async () => {
        try {
          await writeArchiveTransition(policy, item.id, patch);
          item.archived = true;
          item.archiveReason = reason;
          item.archivedAt = now;
          item.archivedAtText = formatTimestamp(now);
          item.archivedByName = user.fullName;
          item.unarchiveReason = "";
          /* v69 — اتشال سطر المراجعة: أعمدة الأرشفة على الصف + حدث ARCHIVED
             اللي بيكتبه تريجر الجدول نفسه. */
          state.archivedItems = buildArchiveList();
          saveState(); renderAll(); showToast("تم نقل السجل إلى الأرشيف");
        } catch (error) { showWriteIssue(screen, writeIssueText("أرشفة السجل",error)); }
        finally { archiveWritesPending.delete(pendingKey); }
      });
    }

    /* v71 — السطر التاني تحت شارة الحالة: بيقول نتيجة الحالة بالعربي،
       عشان السطر المستقر أو الملغي أو الاستثناء ما يبانش كأنه استلام مفتوح.
       نفس أسلوب شيت أخطاء الفروع في v70: شارة + سطر صغير تحتها. */
    function transferStatusNote(t) {
      if (!t) return "";
      switch (t.status) {
        case "delivered_to_sorting":
          return t.deliveredAtText ? "سُلم للفرز: " + t.deliveredAtText : "سُلم للفرز";
        case "cancelled":
          return "ملغي" + (t.cancelReason ? ": " + t.cancelReason : "") +
            (t.cancelledByName && t.cancelledByName !== "-" ? " — " + t.cancelledByName : "");
        case "accepted_exception":
          return t.exceptionGrantedBy ? "الاستثناء من: " + t.exceptionGrantedBy : "استثناء مقبول";
        case "pending_relations":
          return t.relationsRepName ? "مسؤول العلاقات: " + t.relationsRepName : "بانتظار العلاقات العامة";
        case "pending_error":
          return "الخطأ مسجل في شيت الأخطاء";
        default:
          return "";
      }
    }

    function renderTransfersTable() {
      const rawQ = (document.getElementById("searchTransfersInput").value || "").trim();
      const q = rawQ.toLowerCase();
      /* v71 — السجل ده مش مقصور على اللي استلمته انت ولا على حالة معينة: كل تحويل
         غير مؤرشف بيظهر هنا بأي حالة ومهما كان اللي استلمه (الاستلام من شاشة الأخطاء
         أو العلاقات أو الاستثناءات كله بيظهر). الأرشيف ليه سجله لوحده،
         والصلاحيات على قراءة الصفوف نفسها بتفضل زي ما هي في قاعدة البيانات. */
      const hits = function (code, branch) {
        return !q || String(code || "").toLowerCase().indexOf(q) !== -1 || String(branch || "").toLowerCase().indexOf(q) !== -1;
      };
      const transferRows = state.transfers
        .filter((t) => !t.archived && hits(t.barcode, t.branchName))
        .map((t) => ({ kind: "transfer", at: t.createdAt || "", row: t }));
      /* v73 — الخطأ المسجل بالايد من غير تحويل مربوط: مفيش له صف في transfers،
         فكان بيغيب عن السجل تمامًا رغم إنه تسجيل عمله المستخدم بنفسه.
         بيتعرض هنا كسطر بحالته الحقيقية، ومن غير أي كتابة على transfers:
         مفيش استلام بيتخترع ومفيش صف بيتعمل من الشاشة. */
      const manualRows = (state.errors || [])
        .filter(function (e) {
          return e && !e.archived && !e.transferId &&
            !state.transfers.some(function (t) { return t.barcode === e.accN; });
        })
        .filter(function (e) { return hits(e.accN, e.branch); })
        .map((e) => ({ kind: "manualError", at: e.createdAt || "", row: e }));
      /* v91 — نفس قاعدة باقي القوائم: «سجلي» = التحويلات اللي استلمتها إنت
         والأخطاء اليدوية اللي سجلتها، و«كل السجلات» = كل اللي وصل للصفحة.
         السطر اليدوي مالوش تحويل، فمالكه هنا هو اللي سجّله. */
      const allRows = transferRows.concat(manualRows)
        .sort((a, b) => String(b.at).localeCompare(String(a.at)));
      const receivingAll = scopeChoice("receiving") === "all";
      const rows = receivingAll
        ? allRows
        : allRows.filter((item) => (item.kind === "manualError"
            ? ownRows([item.row], "createdBy").length === 1
            : ownRows([item.row], "receivedBy").length === 1));

      /* v92 — رسالة الجدول الفاضي بتتكلم عن الجدول ده بالظبط: النطاق الحالي
         والبحث الحالي. ولو البحث مالوش نتيجة في «سجلي» بتقول كام سطر مطابق
         بره النطاق، عشان يبان إن فيه حاجة مستخبية مش إن الجدول بايظ. */
      const scopeLabel = receivingAll ? "كل السجلات" : "سجلي";
      let emptyText;
      if (q) {
        emptyText = `مفيش تحويل مطابق لـ «${rawQ}» في «${scopeLabel}».`;
        if (!receivingAll && allRows.length) {
          const n = allRows.length;
          const nText = n === 1 ? "سطر واحد مطابق" : (n === 2 ? "سطرين مطابقين" : `${n} سطور مطابقة`);
          emptyText += ` فيه ${nText} في «كل السجلات».`;
        }
      } else {
        emptyText = receivingAll
          ? "مفيش أي تحويل مستلم في السجل."
          : "مفيش تحويلات مستلمة باسمك في السجل. حوّل على «كل السجلات» لو عايز تشوف شغل باقي المراجعين.";
      }

      document.getElementById("transfersTableBody").innerHTML =
        rows
          .map((item) => {
            if (item.kind === "manualError") {
              const e = item.row;
              const open = !e.resolved;
              const editable = canEditErrorRecord(e);
              /* v74 — نفس زرار «تم الحل» اللي في شيت الأخطاء: نفس النافذة،
                 نفس فحص الصلاحية، ونفس الكتابة. السطر ده مالوش تحويل،
                 فمفيش زرار حالة تحويل ومفيش أي إيهام بإن فيه. */
              const canResolveError = !errorIsClosed(e) && hasPerm("transfer.resolve_pending");
              /* v75 — الحالة هنا بقت ممكنة: الاعتماد بيعمل استلام للكود بالحالة المختارة. */
              const canChangeStatus = !errorIsClosed(e) && hasPerm("transfer.receive");
              const statusTitle = errorIsClosed(e)
                ? "السجل مقفول خلاص"
                : (canChangeStatus
                    ? "تغيير حالة السطر: بيعمل استلام للكود بالحالة اللي تختارها (مفيش تحويل مربوط بيه دلوقتي)"
                    : "تغيير الحالة بيعمل استلام للكود، ومحتاج صلاحية الاستلام");
              const resolveTitle = errorIsClosed(e)
                ? "السجل مقفول خلاص"
                : (canResolveError ? "قفل سجل الخطأ — نفس زرار «تم الحل» في شيت الأخطاء" : "محتاج صلاحية حل التحويلات المعلقة");
              const editTitle = editable
                ? "تعديل بيانات الخطأ في شيت الأخطاء"
                : "التعديل متاح لتصحيح الخطأ المفتوح حسب الصلاحية، أو في نفس يوم التسجيل وللمسجل نفسه";
              return `
              <tr>
                <td><strong>${escapeHtml(e.accN)}</strong></td>
                <td>${escapeHtml(e.patientName || "")}</td>
                <td>${escapeHtml(e.contract || "")}</td>
                <td>${escapeHtml(e.branch || "-")}</td>
                <td>${e.codeYear ? escapeHtml(e.codeYear) + " / " + escapeHtml(e.codeMonth) : "-"}</td>
                <td><span class="badge ${open ? "b-red" : "b-green"}">خطأ مسجل</span><div style="font-size:10px;color:var(--muted);margin-top:3px;">${open ? "معلق في شيت الأخطاء — مفيش تحويل مربوط" : "اتحل في شيت الأخطاء"}</div></td>
                <td title="${escapeHtml(e.createdByName || "-")}">${escapeHtml(e.createdByName || "-")}</td>
                <td>${escapeHtml(e.createdAtText || "-")}</td>
                <td style="white-space:nowrap;">
                  <button type="button" class="btn-info" style="padding: 4px 8px; font-size: 11px;" title="${statusTitle}" data-onclick="openManualErrorStatusModal('${escapeHtml(e.id)}')" ${canChangeStatus ? "" : "disabled"}>تعديل الحالة</button>
                  <button type="button" class="btn-light" style="padding: 4px 8px; font-size: 11px;" title="${editTitle}" data-onclick="editErrorPrompt('${escapeHtml(e.id)}')" ${editable ? "" : "disabled"}>تعديل الخطأ</button>
                  <button type="button" class="btn-primary" style="padding: 4px 8px; font-size: 11px;" title="${resolveTitle}" data-onclick="markErrorDeliveredAndArchive('${escapeHtml(e.id)}')" ${canResolveError ? "" : "disabled"}>تم الحل</button>
                </td>
              </tr>
            `;
            }
            const t = item.row;
            const st = STATUS_LABELS[t.status] || { text: t.status, cls: "b-gray" };
            const statusNote = transferStatusNote(t);
            const editable = canEditTransferRow(t);
            return `
              <tr>
                <td><strong>${escapeHtml(t.barcode)}</strong></td>
                <td>${escapeHtml(t.patientName || "")}</td>
                <td>${escapeHtml(t.contract || "")}</td>
                <td>${escapeHtml(t.branchName || "-")}</td>
                <td>${escapeHtml(t.year)} / ${escapeHtml(t.month)}</td>
                <td><span class="badge ${st.cls}">${escapeHtml(st.text)}</span>${statusNote ? `<div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(statusNote)}</div>` : ""}${t.receiptNotes ? `<div style="font-size:10px;color:var(--primary);margin-top:3px;">ملاحظة: ${escapeHtml(t.receiptNotes)}</div>` : ""}</td>
                <td title="استلمه ${escapeHtml(t.receivedByName || "-")} بتاريخ ${escapeHtml(t.createdAtText || "-")}">${escapeHtml(t.receivedByName)}</td>
                <td>${escapeHtml(t.createdAtText)}</td>
                <td>
                  <button type="button" class="btn-light" style="padding: 4px 8px; font-size: 11px;" title="${editable ? "تعديل حالة التحويل" : "التعديل متاح لتصحيح التحويل المعلق حسب الصلاحية، أو في نفس يوم التسليم وللمستلم نفسه"}" data-onclick="openStatusEditModal('${escapeHtml(t.id)}')" ${editable ? "" : "disabled"}>تعديل</button>
                  <button type="button" class="btn-warning" style="padding: 4px 8px; font-size: 11px;" data-onclick="archiveRecord('transfer', '${escapeHtml(t.id)}')" ${canArchiveRow("transfer", t) ? "" : "disabled"}>أرشفة</button>
                </td>
              </tr>
            `;
          })
          .join("") || `<tr><td colspan="9" style="text-align:center; color: var(--muted);">${escapeHtml(emptyText)}</td></tr>`;
    }

    function getFilteredErrorsForSelectedBranch() {
      const branchFilter = document.getElementById("filterErrorBranch").value;
      /* v96 — خانة بحث في الشيت. نفس أعمدة الجدول اللي بتهم المستخدم:
         الكود، اسم المريض، التعاقد، نوع الخطأ، المطلوب، الفرع، واللي سجّله. */
      const searchEl = document.getElementById("searchErrorsInput");
      const q = String(searchEl ? searchEl.value : "").trim().toLowerCase();
      const hitSearch = (e) => !q || [
        e.accN, e.patientName, e.contract, e.mistake, e.notes,
        e.branch, e.branchCode, e.createdByName
      ].map((v) => String(v == null ? "" : v)).join(" ").toLowerCase().indexOf(q) !== -1;
      /* الشيت هو شغل مفتوح: اللي اتحل أو اتأرشف مش بيظهر فيه (بيظهر في التقارير) */
      const rows = screenRows(state.errors, "createdBy", "errors")
        .filter((e) => !e.archived && !e.resolved && (!branchFilter || String(e.branchCode) === String(branchFilter)))
        .filter(hitSearch);
      const bObj = BRANCHES.find((b) => Number(b.code) === Number(branchFilter));
      const branchLabel = branchFilter
        ? (bObj ? `${bObj.name} (${formatBranch3(bObj.code)})` : `فرع ${branchFilter}`)
        : "كل الفروع";
      return { rows, branchFilter, branchLabel };
    }

    /* ============================================================
       v33 — صفحة إدارة الأخطاء
       قاعدة واحدة بتحكم التعديل في البرنامج كله: canEditSameDay.
       شاشة الاستلام بتستخدمها على التحويل (createdAt / receivedBy)،
       وصفحة الأخطاء بتستخدمها على سجل الخطأ (createdAt / createdBy)،
       وبنسألها هنا على نفس السجل. مفيش قاعدة تانية للتواريخ.
       السجل بيتقفل لما يتحل: resolved = true أو archived = true.
       ============================================================ */
    function errorIsClosed(err) {
      return !!(err && (err.resolved === true || err.archived === true));
    }

    /* v58 — قاعدة v57 بقت تفتح المعلّق لأي مراجع معاه صلاحية الإغلاق، مهما كان
       مين سجّله وامتى. المستقر (مستلم صحيح/ملغي/مقبول كاستثناء، وخطأ متحل) زي ما هو:
       نفس اليوم وللمستلم/للمسجل نفسه بس. الواجهة لازم تطابق الداتابيز. */
    function canEditPendingTransfer(t) {
      return Boolean(t) && !t.archived && ["pending_error", "pending_relations"].includes(t.status) &&
        (isActiveAdmin() || hasPerm("transfer.resolve_pending"));
    }
    function canEditTransferRow(t) {
      return Boolean(t) && (canEditSameDay(t.createdAt, t.receivedBy) || canEditPendingTransfer(t));
    }
    function canEditOpenError(err) {
      return Boolean(err) && !errorIsClosed(err) &&
        (isActiveAdmin() || hasPerm("transfer.resolve_pending") || hasPerm("errors.edit"));
    }
    function canEditErrorRecord(err) {
      if (!err || errorIsClosed(err)) return false;
      return canEditSameDay(err.createdAt, err.createdBy) || canEditOpenError(err);
    }

    function renderErrorsTable() {
      const { rows } = getFilteredErrorsForSelectedBranch();
      const searchEl = document.getElementById("searchErrorsInput");
      const rawQ = String(searchEl ? searchEl.value : "").trim();
      const q = rawQ.toLowerCase();
      const branchFilter = (document.getElementById("filterErrorBranch") || {}).value || "";
      const canResolve = hasPerm("transfer.resolve_pending");
      const body = rows.map(e => {
        const closed = errorIsClosed(e);
        const editable = canEditErrorRecord(e);
        const status = closed
          ? '<span class="badge b-green">تم الحل</span>'
          : '<span class="badge b-amber">معلق</span>';
        const editTitle = closed
          ? "السجل مقفول: اتحول لمستلم صحيح ومينفعش يتعدل"
          : (editable ? "تعديل بيانات الخطأ" : "التعديل متاح لتصحيح الخطأ المفتوح حسب الصلاحية، أو في نفس يوم التسجيل وللمسجل نفسه");
        const resolveTitle = closed
          ? "السجل مقفول خلاص"
          : (canResolve ? "تحويل التحويل إلى مستلم صحيح وقفل السجل" : "محتاج صلاحية حل التحويلات المعلقة");
        const editBtn = `<button type="button" class="btn-light" style="padding:4px 9px;font-size:11px;" ${editable ? "" : "disabled"} title="${editTitle}" data-onclick="editErrorPrompt('${e.id}')">تعديل</button>`;
        /* v70 — تعديل الحالة من شيت أخطاء الفروع بنفس نافذة حالة التحويل اللي في
           شاشة الاستلام: نفس الصلاحيات، نفس شرط نفس اليوم، نفس استثناء الأدمن،
           نفس منع السجل المؤرشف، ونفس حدث دورة الحياة اللي بيكتبه التريجر. */
        const linkedTransfer = state.transfers.find((t) => e.transferId && sameId(t.id, e.transferId))
          || state.transfers.find((t) => !e.transferId && t.barcode === e.accN)
          || state.transfers.find((t) => t.barcode === e.accN);
        const transferStatusText = linkedTransfer
          ? ((STATUS_LABELS[linkedTransfer.status] || {}).text || linkedTransfer.status) : "";
        const canEditStatus = Boolean(linkedTransfer) && canEditTransferRow(linkedTransfer);
        const statusTitle = !linkedTransfer
          ? "مفيش تحويل مربوط بالخطأ ده في الصفحة — حدّث الصفحة وجرّب تاني"
          : (canEditStatus
              ? "تعديل حالة التحويل المرتبط بالكود — نفس نافذة شاشة الاستلام"
              : "التعديل متاح في نفس اليوم، أو لتصحيح الحالة المعلقة حسب الصلاحية");
        /* v75 — سطر الخطأ اليدوي ملهوش تحويل، فزرار الحالة بيفتح نفس نافذة الحالة
           بس بمسار الاستلام: الاعتماد بيعمل تحويل بالحالة المختارة ويربط السطر بيه.
           نفس الزرار في سجل التحويلات، فالشارة والحالة مش هتختلف بين الشاشتين. */
        const statusBtn = linkedTransfer
          ? `<button type="button" class="btn-info" style="padding:4px 9px;font-size:11px;" ${canEditStatus ? "" : "disabled"} title="${statusTitle}" data-onclick="openStatusEditModal('${escapeHtml(linkedTransfer.id)}','errors')">تعديل الحالة</button>`
          : `<button type="button" class="btn-info" style="padding:4px 9px;font-size:11px;" ${(!closed && hasPerm("transfer.receive")) ? "" : "disabled"} title="${closed ? "السجل مقفول خلاص" : (hasPerm("transfer.receive") ? "تغيير حالة السطر: بيعمل استلام للكود بالحالة اللي تختارها" : "تغيير الحالة بيعمل استلام للكود، ومحتاج صلاحية الاستلام")}" data-onclick="openManualErrorStatusModal('${escapeHtml(e.id)}')">تعديل الحالة</button>`;
        const resolveBtn = `<button type="button" class="btn-primary" style="padding:4px 9px;font-size:11px;" ${(!closed && canResolve) ? "" : "disabled"} title="${resolveTitle}" data-onclick="markErrorDeliveredAndArchive('${e.id}')">تم الحل</button>`;
        /* v97 — مسار تاني جنب «تم الحل»: إنزال الكود للفرع وقفل الخطأ كـ«تم تحويل الحالة». */
        const canTransferCase = !closed && hasPerm("dispatch.create");
        const transferCaseTitle = closed
          ? "السجل مقفول خلاص"
          : (hasPerm("dispatch.create")
              ? "إنزال الكود للفرع وتسجيله في سجل الإنزال، وقفل السجل كـ«تم تحويل الحالة»"
              : "محتاج صلاحية إنزال التحويلات");
        const transferCaseBtn = `<button type="button" class="btn-info" style="padding:4px 9px;font-size:11px;" ${canTransferCase ? "" : "disabled"} title="${transferCaseTitle}" data-onclick="openTransferCaseModal('${e.id}')">تم تحويل الحالة</button>`;
        /* v101 — علامة التحديد أول السطر. كل سطر بيبدأ متحدد مع كل رسم. */
        return `<tr data-error-row="${escapeHtml(e.id)}"><td class="err-tick"><input type="checkbox" data-error-tick="${escapeHtml(e.id)}" checked title="متحدد للنسخ — شيل العلامة لو مش عايز السطر ده في «نسخ الجدول»" aria-label="تحديد السطر للنسخ" /></td><td>${escapeHtml(String(e.branchCode))}</td><td><strong>${escapeHtml(e.accN)}</strong></td>` +
          `<td>${escapeHtml(e.patientName)}</td><td>${escapeHtml(e.contract)}</td><td>${escapeHtml(e.mistake)}</td>` +
          `<td>${escapeHtml(e.notes || "-")}</td><td>${status}` +
          (transferStatusText ? `<div style="font-size:10px;color:var(--muted);margin-top:3px;">حالة التحويل: ${escapeHtml(transferStatusText)}</div>` : "") +
          `</td>` +
          `<td style="white-space:nowrap;">${editBtn} ${resolveBtn} ${transferCaseBtn} ${statusBtn} <button type="button" class="btn-warning" data-error-archive="${escapeHtml(e.id)}" ${canArchiveRow("error", e) ? "" : "disabled"}>أرشفة</button></td></tr>`;
      }).join("");
      /* v93 — نفس قاعدة الطباعة والنسخ: عمود اسم المريض يظهر بس لو فيه
         سطر ظاهر واحد فيه اسم. القرار بيتحسب من جديد مع كل رسم، فالفلتر
         بالفرع أو تغيير النطاق بيعيد حسابه. */
      const errorsHasName = errorSheetShape(rows).hasAnyName;
      const errorsTable = document.getElementById("errorsSheetTable");
      if (errorsTable) errorsTable.classList.toggle("no-patient", !errorsHasName);
      const errorsEmpty = q
        ? `مفيش خطأ مطابق لـ «${rawQ}»${branchFilter ? " في الفرع المختار" : ""}${scopeChoice("errors") === "all" ? "" : " في «سجلي»"}.`
        : "لا توجد أخطاء مسجلة";
      document.getElementById("errorsTableBody").innerHTML = body ||
        `<tr><td colspan="${errorsHasName ? 9 : 8}" style="text-align:center;color:var(--muted);">${escapeHtml(errorsEmpty)}</td></tr>`;
      document.querySelectorAll("#errorsTableBody [data-error-archive]").forEach(b => b.addEventListener("click", () => archiveRecord("error", b.dataset.errorArchive)));
      /* v101 — ربط عمود التحديد بعد كل رسم: علامة السطر، وعلامة العنوان اللي
         بتحدد أو تشيل تحديد كل السطور الظاهرة. مفيش تخزين: الرسم الجديد بيبدأ
         والكل متحدد، فأي فلتر أو بحث بيرجّع السطور اللي بتظهر متحددة. */
      document.querySelectorAll("#errorsTableBody [data-error-tick]").forEach((box) => {
        box.addEventListener("change", () => {
          const row = box.closest("tr");
          if (row) row.classList.toggle("err-unselected", !box.checked);
          syncErrorSelectAll();
        });
      });
      const selectAllBox = document.getElementById("errSelectAll");
      if (selectAllBox && !selectAllBox.dataset.bound) {
        selectAllBox.dataset.bound = "1";
        selectAllBox.addEventListener("change", () => {
          document.querySelectorAll("#errorsTableBody [data-error-tick]").forEach((box) => {
            box.checked = selectAllBox.checked;
            const row = box.closest("tr");
            if (row) row.classList.toggle("err-unselected", !box.checked);
          });
          syncErrorSelectAll();
        });
      }
      syncErrorSelectAll();
    }

    /* v90 — اسم المريض بقى اختياري في تسجيل الأخطاء، فقاعدة الطباعة والنسخ
       والتصدير بقت واحدة: لو كل السطور المعروضة مفيهاش اسم، عمود اسم المريض
       ميتطبعش/ميتنسخش خالص؛ ولو فيه سطر واحد فيه اسم، العمود يفضل والسطور
       اللي مفيهاش اسم تطلع خالية من غير شرطة ولا مسافة. */
    function errorSheetShape(rows) {
      const list = Array.isArray(rows) ? rows : [];
      const hasAnyName = list.some((e) => String((e && e.patientName) || "").trim() !== "");
      const headers = ["Branch", "Acc.N", "Patient Name", "Contract", "mistake", "notes"];
      return { hasAnyName: hasAnyName, headers: hasAnyName ? headers : headers.filter((_, i) => i !== 2) };
    }

    /* v108 — خلية الفرع في «نسخ الجدول»: كود بس (197) من غير اسم الفرع. */
    function errorBranchCellCode(e) {
      const code = Number((e && e.branchCode) || 0);
      if (code) return formatBranch3(code);
      const m = String((e && e.branch) || "").match(/(\d{3})/);
      return m ? m[1] : String((e && e.branch) || "");
    }

    function errorSheetCells(e, hasAnyName, emptyNotes, branchCodeOnly) {
      const cells = [
        branchCodeOnly ? errorBranchCellCode(e) : ((e && e.branch) || ""),
        (e && e.accN) || "",
        (e && e.patientName) || "",
        (e && e.contract) || "",
        (e && e.mistake) || "",
        (e && e.notes) || emptyNotes
      ];
      return hasAnyName ? cells : cells.filter((_, i) => i !== 2);
    }

    function printSelectedBranchErrors() {
      const { rows, branchLabel } = getFilteredErrorsForSelectedBranch();
      const shape = errorSheetShape(rows);
      const headers = shape.headers.concat(["الحالة"]);
      const trs = rows.length
        ? rows
            .map(
              (e) =>
                `<tr>${errorSheetCells(e, shape.hasAnyName, "-").concat([e.resolved ? "تم التسليم" : "معلق"])
                  .map((cell) => `<td>${escapeHtml(cell)}</td>`)
                  .join("")}</tr>`
            )
            .join("")
        : `<tr><td colspan="${headers.length}" style="text-align:center;color:#64748b;">لا توجد أخطاء مسجلة لهذا الفرع</td></tr>`;

      const printWindow = window.open("", "_blank", "width=980,height=720");
      if (!printWindow) {
        showToast("يرجى السماح بالنوافذ المنبثقة (Pop-ups) للطباعة");
        return;
      }

      printWindow.document.open();
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="UTF-8" />
          <title>أخطاء ${escapeHtml(branchLabel)}</title>
          <link rel="stylesheet" href="vendor/fonts.css" />
          <style>
            * { box-sizing: border-box; font-family: 'Cairo', sans-serif; }
            body { margin: 24px; color: #0f172a; background: #fff; direction: rtl; }
            .header { border-bottom: 3px solid #dc2626; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
            .header h1 { font-size: 19px; color: #991b1b; margin: 0; }
            .meta { font-size: 12px; color: #334155; font-weight: 700; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: right; }
            th { background: #f1f5f9; font-weight: 800; color: #0f172a; }
            .print-actions { margin-bottom: 14px; }
            .print-btn { background: #0f4c81; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
            @media print { .print-actions { display: none; } body { margin: 10px; } }
          </style>
        </head>
        <body>
          <div class="print-actions"><button class="print-btn" data-onclick="window.print()">طباعة / حفظ PDF</button></div>
          <div class="header">
            <div>
              <h1>كشف أخطاء التحويلات — ${escapeHtml(branchLabel)}</h1>
              <div class="meta">${escapeHtml(state.ui.appTitle)}</div>
            </div>
            <div class="meta">
              <div>عدد الأخطاء: ${rows.length}</div>
              <div>التاريخ: ${escapeHtml(nowFormatted())}</div>
            </div>
          </div>
          <table>
            <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
            <tbody>${trs}</tbody>
          </table>
        </body>
        </html>
      `);
      printWindow.document.close();
      setTimeout(() => {
        try {
          printWindow.focus();
          printWindow.print();
        } catch {}
      }, 250);

      addAuditLog("الأخطاء", `طباعة أخطاء (${branchLabel})`, "-", String(rows.length));
      saveState();
    }

    /* ============================================================
       v101 — تحديد التحويلات اللي بتتنسخ من شيت أخطاء الفروع.
       التحديد بيخص «نسخ الجدول» بس: النص المنسوخ وجدول HTML المنسوخ.
       الشاشة والطباعة والتصدير بتفضل زي ما هي — كل السطور الظاهرة.
       مفيش تخزين ولا حفظ: كل رسم بيبدأ وكل السطور متحددة، فنسخة اليوم
       الافتراضية هي نفسها قبل التعديل بالحرف.
       ============================================================ */
    function errorTickBoxes() {
      return Array.prototype.slice.call(document.querySelectorAll("#errorsTableBody [data-error-tick]"));
    }

    /* علامة العنوان بتتبع السطور: كلهم متحددين = متحددة، ولا واحد = فاضية،
       وخليط = مربع نص-تحديد. والعداد جنب «نسخ الجدول» بيقول الكام من الكام. */
    function syncErrorSelectAll() {
      const boxes = errorTickBoxes();
      const ticked = boxes.filter((b) => b.checked).length;
      const head = document.getElementById("errSelectAll");
      if (head) {
        head.checked = boxes.length > 0 && ticked === boxes.length;
        head.indeterminate = ticked > 0 && ticked < boxes.length;
        head.disabled = boxes.length === 0;
      }
      const counter = document.getElementById("errTickCount");
      if (counter) counter.textContent = boxes.length ? `متحدد للنسخ: ${ticked} من ${boxes.length}` : "";
    }

    /* بترجع null لما ميكونش فيه عمود تحديد في الصفحة (شيت فاضي)، وساعتها
       النسخ بيمشي على كل السطور زي الأول. */
    function tickedErrorIds() {
      const boxes = errorTickBoxes();
      if (!boxes.length) return null;
      return new Set(boxes.filter((b) => b.checked).map((b) => String(b.getAttribute("data-error-tick"))));
    }

    async function copySelectedBranchErrorsForMail() {
      const { rows, branchLabel } = getFilteredErrorsForSelectedBranch();
      if (!rows.length) {
        showToast(`لا توجد أخطاء لنسخها (${branchLabel})`);
        return;
      }

      /* v101 — بننسخ السطور المتحددة بس. لو مفيش ولا سطر متحدد بنرفض النسخ
         برسالة واضحة بدل ما ننسخ جدول فاضي. */
      const tickedIds = tickedErrorIds();
      const picked = tickedIds === null ? rows : rows.filter((e) => tickedIds.has(String(e.id)));
      if (!picked.length) {
        showToast("مفيش أي تحويل متحدد — علّم على تحويل واحد على الأقل (أو علّم على «تحديد الكل») وبعدين انسخ الجدول");
        return;
      }

      /* أعمدة النسخ بتتحسب من السطور الظاهرة على الشاشة زي قبل كده بالحرف،
         فشيل علامة سطر مش بيغيّر شكل الأعمدة، بيشيل السطر بس. */
      const shape = errorSheetShape(rows);
      const headers = shape.headers;
      const dataRows = picked.map((e) => errorSheetCells(e, shape.hasAnyName, "-", true));

      const plainLines = [
        headers.join("\t"),
        ...dataRows.map((r) => r.map((v) => String(v).replace(/\t|\r?\n/g, " ")).join("\t"))
      ];
      const plainText = plainLines.join("\n");

      const htmlTable = `
        <table dir="rtl" border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-family:Cairo,Tahoma,sans-serif;font-size:12px;text-align:right;">
          <thead>
            <tr style="background:#0f4c81;color:#ffffff;">
              ${headers.map((h) => `<th style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(h)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${dataRows
              .map(
                (r) =>
                  `<tr>${r.map((cell) => `<td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(cell)}</td>`).join("")}</tr>`
              )
              .join("")}
          </tbody>
        </table>
      `;

      let copied = false;
      if (navigator.clipboard && window.ClipboardItem) {
        try {
          const item = new ClipboardItem({
            "text/plain": new Blob([plainText], { type: "text/plain;charset=utf-8" }),
            "text/html": new Blob([htmlTable], { type: "text/html;charset=utf-8" })
          });
          await navigator.clipboard.write([item]);
          copied = true;
        } catch {}
      }

      if (!copied) {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(plainText);
            copied = true;
          }
        } catch {}
      }

      if (!copied) {
        const ta = document.createElement("textarea");
        ta.value = plainText;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          copied = document.execCommand("copy");
        } catch {}
        document.body.removeChild(ta);
      }

      if (copied) {
        addAuditLog("الأخطاء", `نسخ جدول الأخطاء والعناوين للميل (${branchLabel})`, "-", String(picked.length));
        saveState();
        const skipped = rows.length - picked.length;
        showToast(`تم نسخ العناوين وبيانات ${picked.length} خطأ (${branchLabel}) للصق في الميل`
          + (skipped ? ` — ${skipped} سطر مش متحدد اتشال من النسخ` : ""));
      } else {
        showToast("تعذر النسخ التلقائي من المتصفح");
      }
    }

    /* v35 — ضغطة «تم الحل» بتفتح تأكيد بسيط (موافق / إلغاء) وبس.
       الإلغاء مابيعملش أي حاجة ويسيب الصف زي ما هو. */
    let resolveConfirmId = null;
    /* v96 — نافذة تأكيد «تم الحل»: Enter = موافق، Esc = إلغاء، Tab بين الزرارين،
       والضغط على الخلفية يلغي. التركيز بيرجع للزرار اللي فتح النافذة. */
    let resolveConfirmOpener = null;

    function bindResolveConfirmKeys() {
      const modal = document.getElementById("resolveConfirmModal");
      if (!modal || modal.dataset.keysBound) return;
      modal.dataset.keysBound = "1";
      document.addEventListener("keydown", function (e) {
        if (!modal.classList.contains("open")) return;
        if (e.key === "Escape") { e.preventDefault(); window.closeResolveConfirm(); return; }
        if (e.key === "Enter") {
          const el = document.activeElement;
          /* لو التركيز على زرار جوه النافذة، المتصفح نفسه هيضغطه */
          if (el && el.tagName === "BUTTON" && modal.contains(el)) return;
          e.preventDefault();
          window.confirmErrorResolved();
          return;
        }
        if (e.key === "Tab") {
          const ok = document.getElementById("btnConfirmResolve");
          const cancel = document.getElementById("btnCancelResolve");
          const btns = [ok, cancel].filter(Boolean);
          if (btns.length < 2) return;
          if (e.shiftKey && document.activeElement === btns[0]) { e.preventDefault(); btns[btns.length - 1].focus(); }
          else if (!e.shiftKey && document.activeElement === btns[btns.length - 1]) { e.preventDefault(); btns[0].focus(); }
        }
      });
      modal.addEventListener("click", function (e) {
        if (e.target === modal) window.closeResolveConfirm();
      });
    }

    window.markErrorDeliveredAndArchive = function (id) {
      const err = state.errors.find((x) => sameId(x.id, id));
      if (!err) { showToast("مش لاقي سجل الخطأ ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (!requirePerm("transfer.resolve_pending", "ليس لديك صلاحية حل التحويلات المعلقة")) return;
      if (errorIsClosed(err)) { showToast("السجل ده مقفول خلاص ومينفعش يتحل تاني"); return; }
      resolveConfirmId = err.id;
      document.getElementById("resolveConfirmWho").textContent = err.accN + " · " + (err.branch || "-");
      /* v74 — الخطأ المسجل بالايد ملهوش تحويل، فالنافذة ما تدّعيش إن فيه تحويل
         هيتحول لمستلم صحيح. نفس النافذة ونفس الزر، والنص بس بيقول الحقيقة. */
      const linked = state.transfers.find((t) => err.transferId && sameId(t.id, err.transferId))
        || state.transfers.find((t) => t.barcode === err.accN && !t.archived);
      const confirmText = document.getElementById("resolveConfirmText");
      if (confirmText) {
        confirmText.textContent = linked
          ? "الكود ده هيتحول إلى مستلم صحيح، وسجل الخطأ هيتقفل ومش هينفع يتعدل بعد كده."
          : "مفيش تحويل مربوط بالكود ده، فسجل الخطأ هو اللي هيتقفل بس ومش هينفع يتعدل بعده. التحويل نفسه مش هيتغير لأنه مش موجود.";
      }
      resolveConfirmOpener = document.activeElement;
      document.getElementById("resolveConfirmModal").classList.add("open");
      bindResolveConfirmKeys();
      setTimeout(function () {
        const ok = document.getElementById("btnConfirmResolve");
        if (ok) { try { ok.focus(); } catch (e) {} }
      }, 30);
    };

    /* ============================================================
       v97 — «تم تحويل الحالة»: إنزال الكود للفرع + قفل سجل الخطأ في خطوة واحدة.
       نفس مسار شاشة الإنزال بالحرف: نفس الصلاحية (dispatch.create)، نفس شرط
       وجود تحويل غير مؤرشف، نفس الحالات المسموحة، نفس جدول branch_dispatches،
       ونفس حدث دورة الحياة اللي بيظهر في تاريخ الكود. الفرق الوحيد إن
       المستخدم مش لازم يروح للشاشة ويكتب الكود تاني.
       ============================================================ */
    let transferCaseTargetId = null;
    let transferCaseOpener = null;

    function transferCaseIssue(message) {
      const el = document.getElementById("transferCaseIssue");
      if (!el) return;
      el.textContent = message || "";
      el.hidden = !message;
    }

    function linkedTransferForError(err) {
      if (!err) return null;
      return state.transfers.find((t) => err.transferId && sameId(t.id, err.transferId) && !t.archived)
        || state.transfers.find((t) => t.barcode === err.accN && !t.archived)
        || null;
    }

    /* v100 — الإنزال ممكن ينجح والقفل يفشل (أو الشبكة تقطع بعد الإنزال).
       عشان كده قبل أي إنزال جديد بندوّر على سطر إنزال مطابق: محليًا الأول،
       وبعدين في القاعدة نفسها، عشان ما يتكتبش سطرين لنفس الكود ونفس الفرع. */
    async function findExistingDispatch(barcode, targetCode) {
      const local = (state.dispatches || []).find(function (d) {
        return !d.archived && String(d.barcode) === String(barcode) && String(d.targetBranchCode) === String(targetCode);
      });
      if (local) return local;
      try {
        const res = await sb.from("branch_dispatches").select("id")
          .eq("barcode_full", String(barcode))
          .eq("target_branch_code", String(targetCode))
          .eq("is_archived", false)
          .limit(1);
        if (res && !res.error && Array.isArray(res.data) && res.data.length) {
          return { id: res.data[0].id, fromDb: true };
        }
      } catch (e) {
        console.warn("[app] تعذر البحث عن سطر إنزال سابق", e);
      }
      return null;
    }

    function bindTransferCaseKeys() {
      const modal = document.getElementById("transferCaseModal");
      if (!modal || modal.dataset.keysBound) return;
      modal.dataset.keysBound = "1";
      document.addEventListener("keydown", function (e) {
        if (!modal.classList.contains("open")) return;
        if (e.key === "Escape") { e.preventDefault(); window.closeTransferCaseModal(); return; }
        if (e.key === "Enter") {
          const el = document.activeElement;
          if (el && (el.tagName === "BUTTON" || el.tagName === "SELECT") && modal.contains(el)) return;
          e.preventDefault();
          window.confirmTransferCase();
          return;
        }
        if (e.key === "Tab") {
          const ok = document.getElementById("btnConfirmTransferCase");
          const cancel = document.getElementById("btnCancelTransferCase");
          const btns = [ok, cancel].filter(Boolean);
          if (btns.length < 2) return;
          if (e.shiftKey && document.activeElement === btns[0]) { e.preventDefault(); btns[btns.length - 1].focus(); }
          else if (!e.shiftKey && document.activeElement === btns[btns.length - 1]) { e.preventDefault(); btns[0].focus(); }
        }
      });
      modal.addEventListener("click", function (e) {
        if (e.target === modal) window.closeTransferCaseModal();
      });
    }

    window.openTransferCaseModal = function (id) {
      const err = state.errors.find((x) => sameId(x.id, id));
      if (!err) { showToast("مش لاقي سجل الخطأ ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (!requirePerm("dispatch.create", "ليس لديك صلاحية إنزال التحويلات")) return;
      if (errorIsClosed(err)) { showToast("السجل ده مقفول خلاص ومينفعش يتحول تاني"); return; }
      const transfer = linkedTransferForError(err);
      if (!transfer) {
        showToast("السطر ده مش مربوط بتحويل في سجل الاستلام، والإنزال محتاج تحويل موجود — استخدم «تعديل الحالة» الأول.");
        return;
      }
      if (!["cancelled", "pending_error", "pending_relations"].includes(transfer.status)) {
        showToast("الإنزال متاح للتحويل الملغي أو معلق الخطأ أو معلق العلاقات فقط.");
        return;
      }
      transferCaseTargetId = err.id;
      document.getElementById("transferCaseWho").textContent = err.accN + " · " + (err.branch || "-");
      /* v151 — نفس رسالة الإنزال: الكود ده استلمته قبل كده + آخر حركة (السبب اختياري) */
      const tcStatus = (STATUS_LABELS[transfer.status] || {}).text || transfer.status || "-";
      const tcText = document.getElementById("transferCaseText");
      if (tcText) {
        tcText.innerHTML = [
          "الكود " + err.accN + " استلمته قبل كده — الحالة الحالية: " + tcStatus + ".",
          lastMovementText(err.accN),
          "هيتنزل للفرع المختار ويتسجل في «سجل إنزال التحويلات للفروع»، وسجل الخطأ هيتقفل كـ«تم تحويل الحالة». السبب/الملاحظات اختياري."
        ].filter(Boolean).map(escapeHtml).join("<br>");
      }
      const select = document.getElementById("transferCaseBranch");
      select.innerHTML = BRANCHES.map((b) => `<option value="${escapeHtml(String(b.code))}">${escapeHtml(formatBranch3(b.code) + " - " + b.name)}</option>`).join("");
      const originalCode = transfer.branchCode == null ? "" : String(transfer.branchCode);
      if (originalCode && BRANCHES.some((b) => String(b.code) === originalCode)) select.value = originalCode;
      document.getElementById("transferCaseNotes").value = "";
      transferCaseIssue("");
      transferCaseOpener = document.activeElement;
      document.getElementById("transferCaseModal").classList.add("open");
      bindTransferCaseKeys();
      setTimeout(function () {
        const ok = document.getElementById("btnConfirmTransferCase");
        if (ok) { try { ok.focus(); } catch (e) {} }
      }, 30);
    };

    window.closeTransferCaseModal = function () {
      transferCaseTargetId = null;
      const modal = document.getElementById("transferCaseModal");
      if (modal) modal.classList.remove("open");
      const back = transferCaseOpener;
      transferCaseOpener = null;
      if (back && document.contains(back)) { try { back.focus(); } catch (e) {} }
    };

    window.confirmTransferCase = function () {
      const err = state.errors.find((x) => sameId(x.id, transferCaseTargetId));
      if (!err) { window.closeTransferCaseModal(); return; }
      if (!requirePerm("dispatch.create", "ليس لديك صلاحية إنزال التحويلات")) return;
      if (errorIsClosed(err)) { transferCaseIssue("السجل ده مقفول خلاص."); return; }
      const transfer = linkedTransferForError(err);
      if (!transfer) { transferCaseIssue("مفيش تحويل مربوط بالكود ده في سجل الاستلام، فالإنزال مش ممكن من هنا."); return; }
      if (!["cancelled", "pending_error", "pending_relations"].includes(transfer.status)) {
        transferCaseIssue("حالة التحويل الحالية مش بتسمح بالإنزال.");
        return;
      }
      const targetCodeRaw = String(document.getElementById("transferCaseBranch").value || "");
      const targetObj = BRANCHES.find((b) => String(b.code) === targetCodeRaw);
      if (!targetObj) { transferCaseIssue("اختر الفرع المستهدف."); return; }
      const targetCode = targetObj.code;
      const originalBranchCode = transfer.branchCode == null ? "" : String(transfer.branchCode);
      if (String(targetCode) !== String(originalBranchCode) && !hasPerm("dispatch.change_branch")) {
        transferCaseIssue("تغيير الفرع المستهدف محتاج صلاحية تغيير الفرع المستهدف.");
        return;
      }
      const btn = document.getElementById("btnConfirmTransferCase");
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;
      const notes = document.getElementById("transferCaseNotes").value.trim();
      const user = getCurrentUser();
      const now = nowIso();
      const originalBranchName = transfer.branchName
        || ((BRANCHES.find((b) => String(b.code) === originalBranchCode) || {}).name || "");
      const targetBranchName = `${targetObj.name} (${formatBranch3(targetObj.code)})`;
      try {
      enqueueWrite("إنزال التحويل " + err.accN + " للفرع", async () => {
        try {
          /* v100 — لو فيه إنزال مطابق بالفعل، منكتبش واحد تاني ونكمّل القفل */
          const existingDispatch = await findExistingDispatch(err.accN, String(targetCode));
          const saved = existingDispatch ? { id: existingDispatch.id } : await dbInsert("branch_dispatches", {
            id: uuid(),
            transfer_id: transfer.id || null,
            barcode_full: err.accN,
            original_branch_code: originalBranchCode || null,
            original_branch_name: originalBranchName || null,
            target_branch_code: String(targetCode),
            target_branch_name: targetBranchName,
            branch_was_modified: String(targetCode) !== String(originalBranchCode),
            dispatched_by: user.id || null,
            dispatched_at: now,
            notes: notes || null,
            is_archived: false,
            updated_by: user.id || null,
            updated_at: now
          });
          if (!existingDispatch) state.dispatches.unshift({
            id: (saved && saved.id) || uuid(),
            transferId: transfer.id || null,
            barcode: err.accN,
            patientName: err.patientName || "",
            contractName: err.contract || "",
            originalBranchCode,
            originalBranchName,
            targetBranchCode: String(targetCode),
            targetBranchName,
            notes,
            dispatchedBy: user.id || "",
            dispatchedByName: user.fullName || "-",
            createdAt: now,
            dispatchedAtText: nowFormatted(),
            archived: false
          });
          /* الحركة في تاريخ الكود وسجل النشاط مش شرط لنجاح القفل: لو فشلت
             بنكمل ونقفل الخطأ، وأي فشل فيها بيتسجل في الكونسول. */
          try {
            if (!existingDispatch) {
              addLifecycleEvent(
                err.accN,
                "DISPATCHED_TO_BRANCH",
                "تم تحويل الحالة وإنزالها للفرع",
                `الفرع: ${targetBranchName}${notes ? " | ملاحظات: " + notes : ""}`,
                targetBranchName
              );
              addAuditLog("الأخطاء", "تم تحويل الحالة وإنزالها للفرع", err.accN, targetBranchName);
            }
          } catch (historyError) {
            console.warn("[app] تعذر تسجيل حركة التحويل", historyError);
          }
          await dbUpdate("transfer_errors", err.id, {
            is_resolved: true,
            resolved_at: now,
            updated_by: user.id || null,
            updated_at: now
          });
          err.resolved = true;
          err.resolvedAt = now;
          err.deliveredStatus = "تم الحل";
          saveState();
          renderAll();
          window.closeTransferCaseModal();
          /* v193 — بنفضل في «أخطاء الفروع»: السطر بيتقفل والجدول بيتحدث
             مكانه، ومفيش نقلة لشاشة الإنزال. الإنزال وحركة الكود اتسجلوا
             فوق خلاص قبل السطر ده. */
          showToast(existingDispatch
            ? "الإنزال كان مسجل قبل كده — وسجل الخطأ اتقفل"
            : "تم تحويل الحالة وإنزالها للفرع");
        } catch (error) {
          transferCaseIssue(writeIssueText("تم تحويل الحالة", error));
          showWriteIssue("errors", writeIssueText("تم تحويل الحالة", error));
        } finally {
          if (btn) btn.disabled = false;
        }
      });
      } catch (queueError) {
        /* v99 — لو الطابور نفسه رفض المهمة، الزرار مايفضلش مقفول من غير سبب */
        if (btn) btn.disabled = false;
        transferCaseIssue(writeIssueText("تم تحويل الحالة", queueError));
      }
    };

    /* v50: full existing history RPC only for active admin; other roles use RLS-loaded rows. */
    let codeTimelineToken = 0;

    function setCodeTimelineBody(html) {
      document.getElementById("codeTimelineBody").innerHTML = html;
    }

    function codeTimelineMessage(text, tone) {
      return `<p style="margin:8px 0; font-size:13px; line-height:22px; color:${tone === "err" ? "var(--danger, #b3261e)" : "var(--muted)"};">${escapeHtml(text)}</p>`;
    }

    function renderCodeTimelineRows(rows) {
      return `<div class="table-wrap"><table>
        <thead><tr><th>الوقت</th><th>الحركة</th><th>التفاصيل</th><th>من حالة</th><th>إلى حالة</th><th>الفرع</th><th>المسؤول</th></tr></thead>
        <tbody>${rows.map((r) => `<tr>
          <td>${escapeHtml(formatTimestamp(r.occurred_at) || "-")}</td>
          <td>${escapeHtml(r.title || r.event_title_ar || r.event_type || "-")}</td>
          <td>${escapeHtml(r.details || r.event_details || "-")}</td>
          <td>${escapeHtml((STATUS_LABELS[r.from_status] || {}).text || r.from_status || "-")}</td>
          <td>${escapeHtml((STATUS_LABELS[r.to_status] || {}).text || r.to_status || "-")}</td>
          <td>${escapeHtml(r.branch_name || "-")}</td>
          <td>${escapeHtml(r.actor_name || "-")}</td>
        </tr>`).join("")}</tbody></table></div>`;
    }

    window.openCodeTimeline = async function () {
      if (!requirePerm("screen.receiving", "ليس لديك صلاحية فتح تاريخ الكود")) return;
      const code = String(document.getElementById("barcodeInput").value || "").trim();
      if (!code) { showToast("اكتب الكود الأول"); return; }

      const myToken = ++codeTimelineToken;
      document.getElementById("codeTimelineWho").textContent = code;
      document.getElementById("codeTimelineModal").classList.add("open");

      if (!/^[0-9]+$/.test(code)) {
        setCodeTimelineBody(codeTimelineMessage("اكتب كود رقمي صحيح.", "err"));
        return;
      }
      const scopedRows = () => state.lifecycle.filter(e => e.barcode === code).map(e => ({
        title:e.title, details:e.details, event_type:e.type, occurred_at:e.createdAt,
        from_status:e.fromStatus, to_status:e.toStatus, branch_name:e.branchName, actor_name:e.actorName
      }));
      const renderRows = (rows) => rows.length ? renderCodeTimelineRows(rows)
        : codeTimelineMessage("مفيش حركات ظاهرة للكود ده في نطاقك. حدّث الصفحة لو السجل اتسجل حالاً.");
      if (!isActiveAdmin()) {
        setCodeTimelineBody(renderRows(codeInMyScope(code) ? scopedRows() : []));
        return;
      }
      setCodeTimelineBody(codeTimelineMessage("جارٍ قراءة تاريخ الكود..."));
      try {
        if (!sb || typeof sb.rpc !== "function") throw new Error("الاتصال بقاعدة البيانات مش متاح");
        const res = await sb.rpc("get_code_full_history", { p_barcode: code });
        if (myToken !== codeTimelineToken) return;
        if (res.error) throw res.error;
        const history = res.data;
        if (!history || !Array.isArray(history.timeline)) throw new Error("الرد لا يحتوي على قائمة حركات الكود");
        setCodeTimelineBody(renderRows(history.timeline));
      } catch (e) {
        if (myToken !== codeTimelineToken) return;
        const fallback = scopedRows();
        setCodeTimelineBody(codeTimelineMessage("تعذر قراءة تاريخ الكود من القاعدة: " + pgErrorText(e), "err")
          + (fallback.length ? codeTimelineMessage("المعروض أدناه هو التاريخ المتاح في الصفحة الحالية.") + renderRows(fallback) : ""));
      }
    };

    window.closeCodeTimeline = function () {
      codeTimelineToken++;
      document.getElementById("codeTimelineModal").classList.remove("open");
    };

    window.closeResolveConfirm = function () {
      resolveConfirmId = null;
      const modal = document.getElementById("resolveConfirmModal");
      if (modal) modal.classList.remove("open");
      const back = resolveConfirmOpener;
      resolveConfirmOpener = null;
      if (back && document.contains(back)) { try { back.focus(); } catch (e) {} }
    };

    /* v74 — قفل خطأ مسجل بالايد من غير تحويل مربوط.
       نفس بوابة الصلاحية (transfer.resolve_pending) ونفس العمود اللي التريجر
       بيقرأ منه (transfer_errors.is_resolved)، ومفيش تحويل بيتعمل ولا حالة
       تحويل بتتغير. النافذة اللي بتفتح هي نفسها نافذة شيت الأخطاء. */
    async function resolveManualError(err) {
      if (!err) return;
      if (!requirePerm("transfer.resolve_pending", "ليس لديك صلاحية حل التحويلات المعلقة")) return;
      const btn = document.getElementById("btnConfirmResolve");
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;
      const user = getCurrentUser();
      const now = nowIso();
      showWriteIssue(activeScreen, "");
      try {
        await dbUpdate("transfer_errors", err.id, {
          is_resolved: true,
          resolved_at: now,
          updated_by: user.id || null,
          updated_at: now
        });
      } catch (error) {
        showWriteIssue(activeScreen, writeIssueText("حل الخطأ", error));
        if (btn) btn.disabled = false;
        return;
      }
      err.resolved = true;
      err.resolvedAt = now;
      err.deliveredStatus = "تم الحل";
      addAuditLog("الأخطاء", "قفل سجل خطأ", err.accN, err.branch);
      saveState();
      renderAll();
      window.closeResolveConfirm();
      if (btn) btn.disabled = false;
      showToast("تم قفل سجل الخطأ");
    }

    window.confirmErrorResolved = async function () {
      const err=state.errors.find(e=>sameId(e.id,resolveConfirmId));
      if(!err||errorIsClosed(err)){window.closeResolveConfirm();return;}
      if(!requirePerm('transfer.resolve_pending'))return;
      const t=state.transfers.find(x=>sameId(x.id,err.transferId))||state.transfers.find(x=>x.barcode===err.accN&&!x.archived);
      if(!t){ window.closeResolveConfirm(); return resolveManualError(err); }
      if(t.status!=='pending_error'){showWriteIssue('errors','لا يوجد تحويل معلق مرتبط بالخطأ');return;}
      const btn=document.getElementById('btnConfirmResolve');if(btn.disabled)return;btn.disabled=true;
      try{await resolvePendingErrorAtomic(t.id);window.closeResolveConfirm();showToast('تم حل الخطأ والتحويل معًا');}
      catch(e){showWriteIssue('errors',writeIssueText('حل الخطأ',e));}
      finally{btn.disabled=false;}
    };
    /* ============================================================
       v34 — نافذة تعديل الخطأ: نوع الخطأ (mistake + error_catalog_id)
       والمطلوب/الملاحظات (notes). مفيش عمود تالت للمطلوب في
       transfer_errors، فالمطلوب هو notes نفسه اللي بيظهر في الشيت.
       ============================================================ */
    let errorEditTargetId = null;

    function setErrorEditMessage(kind, text) {
      const el = document.getElementById("errorEditMessage");
      if (!el) return;
      el.className = "form-msg" + (text ? " show " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "info") : "");
      el.textContent = text || "";
    }

    window.editErrorPrompt = function (id) {
      const err = state.errors.find((x) => sameId(x.id, id));
      if (!err) { showToast("مش لاقي سجل الخطأ ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (errorIsClosed(err)) {
        showToast("السجل مقفول: اتحول لمستلم صحيح ومينفعش يتعدل");
        return;
      }
      if (!canEditErrorRecord(err)) {
        showToast("غير مسموح بتعديل الخطأ بعد انتهاء نفس اليوم أو لغير منشئ السجل");
        return;
      }
      errorEditTargetId = err.id;
      document.getElementById("errorEditWho").textContent = err.accN + " · " + (err.branch || "-");
      const list = ((state.lookups && state.lookups.mistakes) || []).slice();
      const current = err.mistake || "";
      if (current && list.indexOf(current) === -1) list.unshift(current);
      document.getElementById("editMistakesDatalist").innerHTML = list.map(function (m) {
        return '<option value="' + escapeHtml(m) + '">';
      }).join("");
      document.getElementById("editErrorMistake").value = current;
      document.getElementById("editErrorNotes").value = err.notes || "";
      setErrorEditMessage("info", "");
      document.getElementById("errorEditModal").classList.add("open");
      /* v172 — الكيريت في مربع نوع الخطأ على طول */
      const mistakeEl = document.getElementById("editErrorMistake");
      if (mistakeEl) {
        try { mistakeEl.focus({ preventScroll: true }); } catch (e) { try { mistakeEl.focus(); } catch (e2) {} }
        try { mistakeEl.select(); } catch (e) {}
      }
    };

    window.closeErrorEditModal = function () {
      errorEditTargetId = null;
      const modal = document.getElementById("errorEditModal");
      if (modal) modal.classList.remove("open");
      setErrorEditMessage("info", "");
    };

    window.saveErrorEdit = function () {
      const err = (state.errors || []).find(function (x) { return sameId(x.id, errorEditTargetId); });
      if (!err) { window.closeErrorEditModal(); return; }
      if (!canEditErrorRecord(err)) {
        setErrorEditMessage("err", "السجل مقفول أو انتهى يومه، مينفعش يتعدل.");
        return;
      }
      const mistake = document.getElementById("editErrorMistake").value.trim();
      const notes = document.getElementById("editErrorNotes").value.trim();
      if (!mistake) { setErrorEditMessage("err", "اكتب نوع الخطأ أو اختر من الاقتراحات."); return; }
      if (mistake === (err.mistake || "") && notes === (err.notes || "")) {
        setErrorEditMessage("err", "مفيش أي تغيير في السجل.");
        return;
      }
      const user = getCurrentUser();
      const oldMistake = err.mistake || "";
      const oldNotes = err.notes || "";
      const patch = {
        mistake: mistake,
        error_catalog_id: (lookupIds.mistakes && lookupIds.mistakes[mistake]) || null,
        notes: notes || null,
        updated_by: user.id || null,
        updated_at: nowIso()
      };
      const saveButton = document.getElementById("btnSaveErrorEdit");
      if (saveButton && saveButton.disabled) return;
      if (saveButton) saveButton.disabled = true;
      setErrorEditMessage("info", "جارٍ حفظ التعديل…");
      enqueueWrite("تعديل بيانات الخطأ " + err.accN, async () => {
        try {
          await dbUpdate("transfer_errors", err.id, patch);
        } catch (error) {
          setErrorEditMessage("err", writeIssueText("تعديل بيانات الخطأ", error));
          return;
        } finally { if (saveButton) saveButton.disabled = false; }
        err.mistake = mistake;
        err.notes = notes;
        addLifecycleEvent(err.accN, "ERROR_UPDATED", "تعديل بيانات خطأ",
          "الخطأ: " + oldMistake + " ← " + mistake + " | المطلوب: " + (oldNotes || "-") + " ← " + (notes || "-"), err.branch);
        addAuditLog("الأخطاء", "تعديل بيانات خطأ", err.accN, err.branch);
        saveState();
        renderAll();
        window.closeErrorEditModal();
        showToast("تم تعديل بيانات الخطأ");
      });
    };

    function export6ColSheetCsv() {
      const { rows, branchFilter } = getFilteredErrorsForSelectedBranch();
      const shape = errorSheetShape(rows);
      const headers = shape.headers;
      const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
          errorSheetCells(r, shape.hasAnyName, "")
            .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
            .join(",")
        )
      ];
      const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const suffix = branchFilter ? `branch_${formatBranch3(branchFilter)}` : "all_branches";
      a.download = `branch_errors_6cols_${suffix}_${todayCairoStr()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      addAuditLog("الأخطاء", "تصدير شيت أخطاء الفروع", "-", suffix);
      saveState();
      showToast("تم تصدير شيت الأخطاء");
    }

    function relationPatientName(r) {
      /* معلق العلاقات مالوش عمود اسم مريض، فالاسم بييجي من التحويل المرتبط بيه */
      const t = state.transfers.find((x) => (r.transferId && x.id === r.transferId) || (r.barcode && x.barcode === r.barcode));
      return t ? String(t.patientName || "") : "";
    }

    function renderRelationsTable() {
      /* v64 — الشيت بيعرض الملفات اللي لسه مفتوحة بس. اللي اتسلّم للفرز مكانه
         لوحة «إظهار المستلَم» تحت، زي الأخطاء المحلولة والاستثناءات المكتملة. */
      const all = screenRelations(state.relationsCases, "relations")
        .filter((r) => !r.archived && r.status !== "received_for_sorting");
      const receivedCount = screenRelations(state.relationsCases, "relations")
        .filter((r) => !r.archived && r.status === "received_for_sorting").length;
      const receivedBtn = document.getElementById("btnRelationsReceived");
      if (receivedBtn) {
        receivedBtn.textContent = "إظهار المستلَم (" + receivedCount + ")";
        receivedBtn.setAttribute("aria-expanded", String(relationsReceivedShown));
      }
      const rawQ = String(document.getElementById("searchRelationsInput")?.value || "").trim();
      const q = rawQ.toLowerCase();
      const rows = !q ? all : all.filter((r) => {
        const hay = [r.barcode, r.branchName, r.repName, r.notes, relationPatientName(r)]
          .map((v) => String(v || ""))
          .join(" ")
          .toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      const countEl = document.getElementById("relationsMatchCount");
      if (countEl) countEl.textContent = q ? `مطابق: ${rows.length} من ${all.length}` : `المعلقات: ${all.length}`;
      const emptyRow = q
        ? `<tr><td colspan="9" style="text-align:center; color: var(--muted);">مفيش أي نتيجة مطابقة لـ «${escapeHtml(rawQ)}»</td></tr>`
        : `<tr><td colspan="9" style="text-align:center; color: var(--muted);">لا توجد تحويلات معلقة علاقات</td></tr>`;
      document.getElementById("relationsTableBody").innerHTML =
        rows
          .map((r) => {
            /* v60 — الشيت ما يصدّقش سطره لوحده: لو التحويل نفسه اتقفل، ده بيبان فورًا */
            const linked = state.transfers.find(function (t) {
              return (r.transferId && sameId(t.id, r.transferId)) || (r.barcode && t.barcode === r.barcode);
            });
            const settledElsewhere = Boolean(linked) && linked.status === "delivered_to_sorting" && r.status !== "received_for_sorting";
            const statusBadge = r.status === "received_for_sorting"
              ? '<span class="badge b-green">تم الاستلام / الفرز</span>'
              : settledElsewhere
                ? '<span class="badge b-green">مستلم صحيح</span> <span class="badge b-amber">ملف العلاقات لسه مفتوح</span>'
                : '<span class="badge b-amber">معلق علاقات</span>';
            return `
            <tr>
              <td><strong>${escapeHtml(r.barcode)}</strong></td>
              <td>${escapeHtml(r.branchName || "-")}</td>
              <td>${escapeHtml((linked && linked.patientName) || "-")}</td>
              <td>${escapeHtml((linked && linked.contract) || "-")}</td>
              <td>${escapeHtml(r.repName)}</td>
              <td>${escapeHtml(r.notes || "-")}</td>
              <td>${statusBadge}</td>
              <td>${escapeHtml(r.openedAtText)}</td>
              <td>
                ${
                  r.status !== "received_for_sorting"
                    ? `<button type="button" class="btn-accent" style="padding: 4px 10px; font-size: 11px;" data-onclick="receiveRelationCase('${escapeHtml(r.id)}')">${settledElsewhere ? "قفل ملف العلاقات" : "استلام وتسليم للفرز"}</button>`
                    : `<span style="font-size: 11px; color: var(--muted);">تم التسليم</span>`
                }
              </td>
            </tr>
          `;
          })
          .join("") || emptyRow;
    }

    const relationReceiptsPending = new Set();
    /* v60 — لا يفضل ملف علاقات مفتوح على تحويل اتقفل.
       الإغلاق كتابة حقيقية على relations_cases، والتريجر المثبت هو اللي بيحدّث
       التحويل ويضيف حدث الرحلة لما الملف بيتقفل (مش العكس)، فبنقفل الملف نفسه. */
    async function closeOpenRelationsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("relations_cases")
        .select("id,case_status,barcode_full,transfer_id")
        .eq("barcode_full", code).order("opened_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const open = (res.data || []).filter(function (r) { return r.case_status !== "received_for_sorting"; });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        await dbUpdate("relations_cases", row.id, {
          case_status: "received_for_sorting",
          received_at: now,
          resolution_notes: reasonText || "أُغلق مع استلام التحويل كتحويل صحيح",
          updated_by: user.id || null,
          updated_at: now
        });
        const local = state.relationsCases.find(function (r) { return sameId(r.id, row.id); });
        if (local) {
          local.status = "received_for_sorting";
          local.receivedAtText = nowFormatted();
          local.receivedByName = user.fullName;
          local.receivedBy = user.id || "";
        }
        closed.push(row.id);
      }
      return closed;
    }

    /* v61 — الاستثناء المفتوح على تحويل بيتسجل «مستلم صحيح» لازم يتقفل في نفس العملية.
       مفيش حالة إغلاق غير الأرشفة، والتريجر بيطلب صلاحية archive.add وسبب جديد.
       لو القفل فشل (صلاحية أو رفض من القاعدة) بنرمي خطأ عشان الشاشة تقول الحقيقتين:
       الحالة اتغيّرت، وسطر الاستثناء لسه مفتوح. */
    async function closeOpenExceptionsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("transfer_exceptions")
        .select("id,barcode_full,transfer_id,is_archived")
        .eq("barcode_full", code).order("approved_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const open = (res.data || []).filter(function (r) { return !r.is_archived; });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        const local = state.exceptions.find(function (x) { return sameId(x.id, row.id); });
        if (local && !canArchiveRow("exception", local)) {
          throw new Error("سطر الاستثناء محتاج صلاحية أرشفة (archive.add) عشان يتقفل");
        }
        const reason = (reasonText || "أُغلق مع تسجيل التحويل مستلم صحيح") + " — " + nowFormatted();
        await dbUpdate("transfer_exceptions", row.id, {
          is_archived: true,
          archive_reason: reason,
          updated_by: user.id || null,
          updated_at: now
        });
        if (local) {
          local.archived = true;
          local.archiveReason = reason;
          local.archivedByName = user.fullName;
          local.archivedAtText = nowFormatted();
        }
        closed.push(row.id);
      }
      return closed;
    }

    /* v187 — استلام الكود «مستلم صحيح» بيقفل سجل الخطأ اللي معناه «الكود ملوش تحويل».
       النوعين دول بس: «نقدي بدون مستند» و«آجل بدون تحويل» — دول اللي الاستلام
       بيرد عليهم. أي نوع تاني (نقص مستندات، اسم مريض، جهة تعاقد، باركود، موافقة)
       الاستلام مش بيصلحه، فبيفضل مفتوح زي ما هو.
       نفس نمط العلاقات والاستثناءات: مفيش صلاحية زيادة على الاستلام، والقفل لو
       فشل بنقوله ومش بنمنع الاستلام.
       الكتابة بنفس أعمدة زرار «تم الحل» في شيت الأخطاء (is_resolved / resolved_at)،
       لأن التريجر في القاعدة هو اللي بيحكم على الصلاحية ويوم التسجيل. */
    async function closeOpenErrorsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("transfer_errors")
        .select("id,acc_n,transfer_id,mistake,is_resolved,is_archived,created_at")
        .eq("acc_n", code).order("created_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const closable = [CASH_MISSING_MISTAKE, CASH_AJEL_MISTAKE];
      const open = (res.data || []).filter(function (r) {
        if (r.is_resolved || r.is_archived) return false;
        return closable.indexOf(String(r.mistake || "").trim()) !== -1;
      });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        await dbUpdate("transfer_errors", row.id, {
          is_resolved: true,
          resolved_at: now,
          updated_by: user.id || null,
          updated_at: now
        });
        const local = state.errors.find(function (e) { return sameId(e.id, row.id); });
        if (local) {
          local.resolved = true;
          local.resolvedAt = now;
          local.deliveredStatus = "تم الحل";
        }
        /* العنوان في العمود اللي جنبه بيقول إنه اتقفل مع الاستلام، فالتفاصيل
           بتقول نوع الخطأ بس — عشان صف تاريخ الكود يفضل مقروء. */
        const detail = "نوع الخطأ: " + String(row.mistake || "-");
        addLifecycleEvent(code, "ERROR_RESOLVED", "قفل الخطأ مع استلام التحويل", detail,
          (local && local.branch) || "");
        closed.push(row.id);
      }
      addAuditLog("الأخطاء", "قفل سجل خطأ مع استلام التحويل", code, (state.errors.find(function (e) {
        return sameId(e.id, closed[0]);
      }) || {}).branch || "");
      return closed;
    }

    window.receiveRelationCase = function (id) {
      const rel = state.relationsCases.find((r) => sameId(r.id, id));
      if (!rel) { showToast("مش لاقي حالة العلاقات دي في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      /* تحديث relations_cases يحتاج screen.relations، وتحديث التحويل يحتاج transfer.resolve_pending */
      if (!isActiveAdmin() && !(hasPerm("relations.receive_to_sorting") && hasPerm("screen.relations") && hasPerm("transfer.resolve_pending"))) {
        showToast("ليست لديك صلاحية استلام معلقات العلاقات وتسليمها للفرز");
        return;
      }
      const user = getCurrentUser();
      const now = nowIso();
      if (relationReceiptsPending.has(rel.id) || rel.status === "received_for_sorting") return;
      relationReceiptsPending.add(rel.id);
      showWriteIssue("relations", "");
      enqueueWrite("استلام معلق العلاقات " + rel.barcode, async () => {
        try {
          await dbUpdate("relations_cases", rel.id, {case_status:"received_for_sorting", received_at:now,
            received_by:user.id || null, updated_by:user.id || null, updated_at:now});
          rel.status = "received_for_sorting";
          rel.receivedAtText = nowFormatted(); rel.receivedByName = user.fullName; rel.receivedBy = user.id || "";
          // The verified DB trigger handles the related transfer in the same write. Refresh its status, don't invent it.
          const linked = state.transfers.find(t => sameId(t.id,rel.transferId));
          if (linked) {
            const res=await sb.from("transfers").select("status").eq("id",realIdOf(linked.id)).limit(1);
            if (!res.error && res.data?.[0]?.status) linked.status=res.data[0].status;
          }
          saveState(); renderAll(); showToast("تم حفظ استلام معلق العلاقات");
        } catch (error) { showWriteIssue("relations",writeIssueText("استلام معلق العلاقات",error)); }
        finally { relationReceiptsPending.delete(rel.id); }
      });
    };

    /* تحديث branch_dispatches تقبله RLS عبر screen.dispatch أو archive.add أو archive.restore،
       وتغيير الفرع المستهدف نفسه يحتاج dispatch.change_branch. */
    function canUpdateDispatchRow() {
      return isActiveAdmin() || hasPerm("screen.dispatch") || hasPerm("archive.add") || hasPerm("archive.restore");
    }

    function canChangeDispatchBranch() {
      return isActiveAdmin() || hasPerm("dispatch.change_branch");
    }

    let exceptionsCompletedShown = false;
    let relationsReceivedShown = false;

    function renderExceptionsCompleted() {
      const panel = document.getElementById("exceptionsCompletedPanel");
      if (!panel) return;
      panel.style.display = exceptionsCompletedShown ? "" : "none";
      if (!exceptionsCompletedShown) return;
      const body = document.getElementById("exceptionsCompletedBody");
      const rows = screenRows(state.exceptions || [], "approvedBy", "exceptions").filter(function (x) {
        if (x.archived) return false;
        const linked = state.transfers.find(function (t) {
          return (x.transferId && sameId(t.id, x.transferId)) || (x.barcode && t.barcode === x.barcode);
        });
        return Boolean(linked) && linked.status === "delivered_to_sorting";
      });
      body.innerHTML = rows.length ? rows.map(function (x) {
        const linked = state.transfers.find(function (t) {
          return (x.transferId && sameId(t.id, x.transferId)) || (x.barcode && t.barcode === x.barcode);
        });
        const st = STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" };
        return "<tr><td>" + escapeHtml(x.approvedAtText || "-") + "</td>" +
          "<td><strong>" + escapeHtml(x.barcode || "-") + "</strong></td>" +
          "<td>" + escapeHtml(x.branchName || "-") + "</td>" +
          "<td>" + escapeHtml(x.grantedBy || "-") + "</td>" +
          "<td><span class=\"badge " + st.cls + "\">" + escapeHtml(st.text) + "</span> <span class=\"badge b-amber\">الاستثناء مكتمل</span></td>" +
          "<td>" + escapeHtml(x.notes || "-") + "</td>" +
          "<td><button type=\"button\" class=\"btn-warning\" style=\"padding:4px 9px;font-size:11px;\" onclick=\"archiveRecord('exception','" + escapeHtml(x.id) + "')\">أرشفة الكود</button></td></tr>";
      }).join("") : '<tr><td colspan="7" style="text-align:center;color:var(--muted);">مفيش استثناءات مكتملة في نطاقك.</td></tr>';
    }

    function renderRelationsReceived() {
      const panel = document.getElementById("relationsReceivedPanel");
      if (!panel) return;
      panel.style.display = relationsReceivedShown ? "" : "none";
      if (!relationsReceivedShown) return;
      const body = document.getElementById("relationsReceivedBody");
      const rows = screenRelations(state.relationsCases || [], "relations").filter(function (r) {
        return !r.archived && r.status === "received_for_sorting";
      });
      body.innerHTML = rows.length ? rows.map(function (r) {
        const linked = state.transfers.find(function (t) {
          return (r.transferId && sameId(t.id, r.transferId)) || (r.barcode && t.barcode === r.barcode);
        });
        const st = linked ? (STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" }) : null;
        return "<tr><td><strong>" + escapeHtml(r.barcode || "-") + "</strong></td>" +
          "<td>" + escapeHtml(r.branchName || "-") + "</td>" +
          "<td>" + escapeHtml(r.repName || "-") + "</td>" +
          "<td><span class=\"badge b-green\">اتسلّم للفرز</span>" + (st ? " <span class=\"badge " + st.cls + "\">" + escapeHtml(st.text) + "</span>" : "") + "</td>" +
          "<td>" + escapeHtml(r.openedAtText || "-") + "</td></tr>";
      }).join("") : '<tr><td colspan="5" style="text-align:center;color:var(--muted);">مفيش ملفات علاقات مستلمة في نطاقك.</td></tr>';
    }

    function renderDispatchTable() {
      const rows = scopeRows(state.dispatches, "dispatchedBy").filter((d) => !d.archived);
      const branchSelectHtml = (currentCode, id) =>
        `<select data-onchange="updateDispatchBranch('${escapeHtml(id)}', this.value)" style="padding: 4px 6px; font-size: 11px;">` +
        BRANCHES.map((b) => `<option value="${b.code}" ${Number(b.code) === Number(currentCode) ? "selected" : ""}>${formatBranch3(b.code)} - ${escapeHtml(b.name)}</option>`).join("") +
        `</select>`;

      document.getElementById("dispatchTableBody").innerHTML =
        rows
          .map((d) => {
            const sameDayEditable = canEditSameDay(d.createdAt, d.dispatchedBy) && canUpdateDispatchRow();
            const editable = sameDayEditable && canChangeDispatchBranch();
            return `
              <tr>
                <td><strong>${escapeHtml(d.barcode)}</strong></td>
                <td>${escapeHtml(d.patientName || "-")}</td>
                <td>${escapeHtml(d.contractName || "-")}</td>
                <td>${escapeHtml(d.originalBranchName || "-")}</td>
                <td><strong>${escapeHtml(d.targetBranchName)}</strong></td>
                <td>${editable ? branchSelectHtml(d.targetBranchCode, d.id) : `<span style="font-size:11px; color:var(--muted);">${sameDayEditable ? escapeHtml(d.targetBranchName) : "مغلق بعد اليوم"}</span>`}</td>
                <td>${escapeHtml(d.dispatchedByName)}</td>
                <td>${escapeHtml(d.dispatchedAtText)}</td>
                <td><button type="button" class="btn-warning" style="padding: 4px 8px; font-size: 11px;" data-onclick="archiveRecord('dispatch', '${escapeHtml(d.id)}')" ${canArchiveRow("dispatch", d) ? "" : "disabled"}>أرشفة</button></td>
              </tr>
            `;
          })
          .join("") || `<tr><td colspan="9" style="text-align:center; color: var(--muted);">لا توجد حركات إنزال مسجلة</td></tr>`;
    }

    window.updateDispatchBranch = function (dispatchId, newBranchCode) {
      const d = state.dispatches.find((x) => sameId(x.id, dispatchId));
      if (!d || !canEditSameDay(d.createdAt, d.dispatchedBy)) {
        showToast("غير مسموح بالتعديل بعد انتهاء نفس اليوم");
        return;
      }
      if (!canUpdateDispatchRow()) {
        showToast("ليست لديك صلاحية تعديل حركة الإنزال");
        return;
      }
      if (String(newBranchCode) !== String(d.originalBranchCode) && !canChangeDispatchBranch()) {
        showToast("تغيير الفرع المستهدف يحتاج صلاحية dispatch.change_branch");
        return;
      }
      const b = BRANCHES.find((x) => Number(x.code) === Number(newBranchCode));
      if (!b) return;
      const user = getCurrentUser();
      d.targetBranchCode = b.code;
      d.targetBranchName = `${b.name} (${formatBranch3(b.code)})`;
      const wasModified = String(d.originalBranchCode) !== String(b.code);
      enqueueWrite("تعديل فرع الإنزال " + d.barcode, () => dbUpdate("branch_dispatches", d.id, {
        target_branch_code: String(b.code),
        target_branch_name: d.targetBranchName,
        branch_was_modified: wasModified,
        updated_by: user.id || null,
        updated_at: nowIso()
      }));
      addLifecycleEvent(d.barcode, "DISPATCH_UPDATED", "تعديل فرع الإنزال", `الفرع الجديد: ${d.targetBranchName}`, d.targetBranchName);
      addAuditLog("الإنزال", "تعديل فرع إنزال التحويل", d.barcode, d.targetBranchName);
      saveState();
      renderAll();
      showToast("تم تحديث فرع الإنزال");
    };

    /* v201 — تاريخ الكود من الدالة المخصصة في القاعدة (get_code_full_history)
       بدل ما يتقرا من اللي محمّل في الصفحة. الدالة بترجّع كل حركات الكود من
       غير سقف، فالكود القديم ما بيفقدش حركاته. لو الدالة مش متاحة (شبكة أو
       صلاحية) بنرجع للسجل المحمّل زي الأول. الأحدث فوق. */
    let lifecycleToken = 0;
    function codeHistoryRow(r) {
      return {
        id: r.id || "",
        barcode: r.barcode_full || r.barcode || "",
        type: r.event_type || "",
        title: r.event_title_ar || r.title || "",
        details: r.event_details || r.details || "",
        fromStatus: r.from_status || "",
        toStatus: r.to_status || "",
        branchName: r.branch_name || "",
        actorName: r.actor_name || "",
        createdAt: r.occurred_at || "",
        at: formatTimestamp(r.occurred_at)
      };
    }
    async function codeEventsFor(code) {
      const fromPage = function () { return state.lifecycle.filter(function (ev) { return ev.barcode === code; }); };
      try {
        if (!sb || typeof sb.rpc !== "function") return fromPage();
        const res = await sb.rpc("get_code_full_history", { p_barcode: code });
        if (res.error) throw res.error;
        const hist = res.data;
        if (!hist || !Array.isArray(hist.timeline)) throw new Error("مفيش قائمة حركات");
        const rows = hist.timeline.map(codeHistoryRow);
        rows.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
        return rows;
      } catch (e) {
        return fromPage();
      }
    }

    async function renderLifecycle(codeQuery) {
      const code = (codeQuery || "").trim();
      const box = document.getElementById("lifecycleResultBox");
      if (!code) {
        box.innerHTML = "";
        return;
      }

      if (!codeInMyScope(code)) {
        box.innerHTML = `<p style="font-size: 12px; color: var(--muted); margin-top: 8px;">مفيش نتيجة للكود ده.</p>`;
        return;
      }
      const token = ++lifecycleToken;
      const events = await codeEventsFor(code);
      if (token !== lifecycleToken) return;
      const tr = state.transfers.find((t) => t.barcode === code && !t.archived);

      const summaryHtml = tr
        ? `<div class="parsed-box">
             <div><strong>الكود:</strong> ${escapeHtml(tr.barcode)}</div>
             <div><strong>الفرع:</strong> ${escapeHtml(tr.branchName)}</div>
             <div><strong>الحالة الحالية:</strong> ${escapeHtml((STATUS_LABELS[tr.status] || { text: tr.status }).text)}</div>
             <div><strong>السنة / الشهر:</strong> ${escapeHtml(tr.year)} / ${escapeHtml(tr.month)}</div>
           </div>`
        : `<p style="font-size: 12px; color: var(--warning); margin-top: 8px;">لا يوجد سجل استلام نشط لهذا الكود أو أنه سُجل كخطأ/إنزال/مؤرشف.</p>`;

      const timelineHtml = events.length
        ? `<div class="timeline">` +
          events
            .map(
              (ev) => `
                <div class="tl-item">
                  <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                    <strong>${escapeHtml(ev.title)}</strong>
                    <span style="font-size:11px; color:var(--muted);">${escapeHtml(ev.at)} | بواسطة: ${escapeHtml(ev.actorName)}</span>
                  </div>
                  ${ev.details ? `<div style="font-size:12px; margin-top:4px;">${escapeHtml(ev.details)}</div>` : ""}
                </div>
              `
            )
            .join("") +
          `</div>`
        : `<p style="font-size: 12px; color: var(--muted); margin-top: 8px;">لا توجد أحداث مسجلة لهذا الكود.</p>`;

      box.innerHTML = summaryHtml + timelineHtml;
    }

    /* ============================================================
       v43 — التقارير: بحث، «اعرض المؤرشف»، ونص بيشرح ليه التقرير فاضي.
       كل تقرير بيمشي بنفس الترتيب: النطاق (صاحب السجل) ← المؤرشف ← الفترة ← البحث،
       وكل مرحلة بتتعد، عشان رسالة الفراغ تقول الأرقام الحقيقية.
       ============================================================ */
    function reportSearchText() {
      return String(document.getElementById("reportSearchInput")?.value || "").trim();
    }

    function reportShowArchived() {
      return Boolean(document.getElementById("reportShowArchived")?.checked);
    }

    const REPORT_STATUS_OPTIONS = {
      r_barcode: ["delivered_to_sorting", "accepted_exception", "pending_error", "pending_relations", "cancelled"],
      r_errors: ["open", "resolved"],
      r_relations: ["pending", "received"],
      r_exceptions: []
    };

    function reportStatusKey(reportKey, r) {
      if (reportKey === "r_barcode") return r.status;
      if (reportKey === "r_errors") return r.resolved ? "resolved" : "open";
      if (reportKey === "r_relations") return r.status === "received_for_sorting" ? "received" : "pending";
      return "";
    }

    function reportStatusLabel(reportKey, key) {
      if (reportKey === "r_barcode") return (STATUS_LABELS[key] || { text: key }).text;
      if (reportKey === "r_errors") return key === "resolved" ? "تم الحل" : "معلق";
      if (reportKey === "r_relations") return key === "received" ? "تم الاستلام / الفرز" : "معلق علاقات";
      return key;
    }

    let reportStatusTab = null;
    function syncReportStatusOptions() {
      const sel = document.getElementById("reportStatusFilter");
      const field = document.getElementById("reportStatusField");
      if (!sel) return;
      const keys = REPORT_STATUS_OPTIONS[activeReportTab] || [];
      if (field) field.style.display = keys.length ? "" : "none";
      if (reportStatusTab !== activeReportTab) {
        reportStatusTab = activeReportTab;
        sel.innerHTML = '<option value="">كل الحالات</option>' +
          keys.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(reportStatusLabel(activeReportTab, k))}</option>`).join("");
        sel.value = "";
      }
    }

    function reportStatusFilterValue(reportKey) {
      if (reportKey !== activeReportTab) return "";
      return String(document.getElementById("reportStatusFilter")?.value || "");
    }

    function reportSpec(reportKey) {
      if (reportKey === "r_barcode") {
        return {
          source: scopeRows(state.transfers, "receivedBy"),
          haystack: (t) => [t.barcode, t.branchName, t.patientName, t.receivedByName, (STATUS_LABELS[t.status] || {}).text, t.status]
        };
      }
      if (reportKey === "r_errors") {
        return {
          source: scopeRows(state.errors, "createdBy"),
          haystack: (e) => [e.accN, e.branch, e.patientName, e.contract, e.mistake, e.notes, e.createdByName]
        };
      }
      if (reportKey === "r_relations") {
        return {
          source: scopeRelations(state.relationsCases),
          haystack: (r) => [r.barcode, r.branchName, r.repName, r.notes, relationPatientName(r)]
        };
      }
      return {
        source: scopeRows(state.exceptions, "approvedBy"),
        haystack: (x) => [x.barcode, x.branchName, x.grantedBy, x.internalResp, x.notes, x.approvedByName]
      };
    }

    const NO_REPORT_CODE_MONTH = "missing";
    function reportRowCodeMonth(row) {
      const rawYear = String(row.codeYear ?? row.year ?? "").trim();
      const rawMonth = String(row.codeMonth ?? row.month ?? "").trim();
      if (!/^(?:[0-9]{1,2}|[0-9]{4})$/.test(rawYear) || !/^[0-9]{1,2}$/.test(rawMonth) || Number(rawMonth) < 1 || Number(rawMonth) > 12) return NO_REPORT_CODE_MONTH;
      const year = rawYear.length <= 2 ? 2000 + Number(rawYear) : Number(rawYear);
      if (year < 1000) return NO_REPORT_CODE_MONTH;
      return `${year}-${rawMonth.padStart(2, "0")}`;
    }

    function reportCodeMonthLabel(value) {
      if (value === NO_REPORT_CODE_MONTH) return "شهر الكود غير مسجّل";
      return value.replace(/^(\d{4})-(\d{2})$/, "$2 / $1");
    }

    function reportCodeMonthValue() {
      return document.getElementById("reportCodeMonth")?.value || "";
    }

    function updateReportCodeMonths() {
      const select = document.getElementById("reportCodeMonth");
      if (!select) return;
      const selected = select.value;
      const eligible = reportSpec(activeReportTab).source.filter(row => reportShowArchived() || !row.archived);
      const available = new Set(eligible.map(reportRowCodeMonth));
      const known = [...available].filter(k => k !== NO_REPORT_CODE_MONTH).sort().reverse();
      if (available.has(NO_REPORT_CODE_MONTH)) known.push(NO_REPORT_CODE_MONTH);
      // Preserve an explicit selection across tabs or archive toggles. It can be cleared, but cannot be picked anew where it has no rows.
      if (selected && !available.has(selected)) known.unshift(selected);
      select.replaceChildren(new Option("كل شهور الكود", ""), ...known.map(k => {
        const option = new Option(reportCodeMonthLabel(k) + (!available.has(k) ? " (مفيش سجلات في التبويب ده)" : ""), k);
        option.disabled = !available.has(k);
        return option;
      }));
      select.value = selected;
    }

    function reportDateAndCodeMonthText() {
      const key = reportCodeMonthValue();
      return getPeriodLabelText() + (key ? " | شهر الكود: " + reportCodeMonthLabel(key) : "");
    }

    function reportStages(reportKey) {
      const spec = reportSpec(reportKey);
      const showArchived = reportShowArchived();
      const q = reportSearchText().toLowerCase();
      const matchesSearch = (r) => !q || spec.haystack(r).map((v) => String(v == null ? "" : v)).join(" ").toLowerCase().indexOf(q) !== -1;
      const inScope = spec.source;
      const base = showArchived ? inScope : inScope.filter((r) => !r.archived);
      const codeMonth = reportCodeMonthValue();
      const monthsMatch = r => !codeMonth || reportRowCodeMonth(r) === codeMonth;
      const inMonth = base.filter(monthsMatch);
      const inPeriod = inMonth.filter((r) => isWithinReportPeriod(r.createdAt));
      const statusValue = reportStatusFilterValue(reportKey);
      const inStatus = statusValue ? inPeriod.filter((r) => reportStatusKey(reportKey, r) === statusValue) : inPeriod;
      const matched = inStatus.filter(matchesSearch);
      const archivedExcluded = showArchived ? 0
        : inScope.filter((r) => r.archived && monthsMatch(r) && isWithinReportPeriod(r.createdAt) && (!statusValue || reportStatusKey(reportKey, r) === statusValue) && matchesSearch(r)).length;
      return {
        rows: matched,
        stats: {
          inScope: inScope.length,
          base: base.length,
          inPeriod: inPeriod.length,
          matched: matched.length,
          codeMonth,
          inMonth: inMonth.length,
          outsideCodeMonth: base.length - inMonth.length,
          missingCodeMonth: base.filter(r => reportRowCodeMonth(r) === NO_REPORT_CODE_MONTH).length,
          outsidePeriod: inMonth.length - inPeriod.length,
          outsideStatus: inPeriod.length - inStatus.length,
          outsideSearch: inStatus.length - matched.length,
          statusLabel: statusValue ? reportStatusLabel(reportKey, statusValue) : "",
          archivedExcluded: archivedExcluded,
          showArchived: showArchived,
          query: reportSearchText(),
          ownOnly: myDataScope() !== "all"
        }
      };
    }

    function getFilteredReportData(reportKey) {
      const stage = reportStages(reportKey);
      const stats = stage.stats;
      const rows = stage.rows;

      if (reportKey === "r_barcode") {
        return {
          title: "1) تقرير حالة كل باركود",
          /* v163 — اسم المريض والشركة جنب الكود، بنفس تعبئة العرض اللي في السجل */
          headers: ["الكود", "اسم المريض", "الشركة", "الفرع", "السنة", "الشهر", "الحالة", "المراجع", "التاريخ والوقت"],
          rows: rows.map((t) => {
            const prof = transferDisplayProfile(t);
            return [
              t.barcode,
              prof.patientName || "-",
              prof.contract || "-",
              t.branchName || "-",
              t.year,
              t.month,
              (STATUS_LABELS[t.status] || { text: t.status }).text,
              t.receivedByName,
              t.createdAtText
            ];
          }),
          rawItems: rows,
          stats: stats
        };
      }

      if (reportKey === "r_errors") {
        const byBranch = Object.create(null);
        rows.forEach((e) => {
          const g = byBranch[e.branch] || (byBranch[e.branch] = { total: 0, open: 0, resolved: 0 });
          g.total += 1;
          if (e.resolved) g.resolved += 1; else g.open += 1;
        });
        const ranked = Object.entries(byBranch).sort((a, b) => b[1].total - a[1].total);
        return {
          title: "2) تقرير أخطاء الفروع وتحليل الأداء",
          headers: ["الترتيب", "الفرع", "عدد الأخطاء", "معلق", "تم الحل"],
          rows: ranked.map(([br, g], idx) => [String(idx + 1), br, String(g.total), String(g.open), String(g.resolved)]),
          rawItems: ranked,
          details: rows,
          /* v78 — تفاصيل الأخطاء بقت جزء من بيانات التقرير نفسه، مش الجدول اللي
             تحت على الشاشة بس. الصفوف دي هي نفس الصفوف اللي الملخص بيتحسب منها
             (rows)، فالأرقام والتفاصيل ما يقدروش يختلفوا في أي تصدير. */
          detailsSection: {
            title: "تفاصيل الأخطاء",
            headers: ["الكود", "الفرع", "المريض", "الشركة", "نوع الخطأ", "الحالة", "وقت التسجيل", "وقت الحل"],
            rows: rows.map((e) => [
              e.accN,
              e.branch || "-",
              e.patientName || "-",
              e.contract || "-",
              e.mistake || "-",
              e.resolved ? "تم الحل" : "معلق",
              e.createdAtText || "-",
              e.resolved ? (formatTimestamp(e.resolvedAt) || "-") : "-"
            ])
          },
          stats: stats
        };
      }

      if (reportKey === "r_relations") {
        return {
          title: "3) تقرير تحويلات العلاقات العامة",
          headers: ["الكود", "الفرع", "مسؤول العلاقات", "الشروط / الملاحظات", "الحالة", "وقت الفتح", "وقت الاستلام للفرز"],
          rows: rows.map((r) => [
            r.barcode,
            r.branchName || "-",
            r.repName,
            r.notes || "-",
            r.status === "received_for_sorting" ? "تم الاستلام / الفرز" : "معلق علاقات",
            r.openedAtText,
            r.receivedAtText || "-"
          ]),
          rawItems: rows,
          stats: stats
        };
      }

      return {
        title: "4) تقرير الاستثناءات والمسؤولين",
        headers: ["الكود", "الفرع", "مانح الاستثناء", "المسؤول داخل الشركة", "الشروط / الملاحظات", "المراجع", "التاريخ"],
        rows: rows.map((x) => [
          x.barcode,
          x.branchName || "-",
          x.grantedBy,
          x.internalResp,
          x.notes || "-",
          x.approvedByName,
          x.approvedAtText
        ]),
        rawItems: rows,
        stats: stats
      };
    }

    /* الجملة اللي بتقول الفترة، أو «مفيش بيانات» لو مفيش فترة */
    function reportEmptyHeadline() {
      const { fromVal, toVal } = getReportDateRange();
      let text = "مفيش بيانات";
      if (fromVal && toVal) text += ` في الفترة من ${fromVal} إلى ${toVal}`;
      else if (fromVal) text += ` في الفترة من ${fromVal} حتى الآن`;
      else if (toVal) text += ` في الفترة حتى ${toVal}`;
      return text;
    }

    function reportEmptyRow(colspan, stats) {
      const { fromVal, toVal } = getReportDateRange();
      let headline = reportEmptyHeadline();
      if (stats.codeMonth) headline += stats.codeMonth === NO_REPORT_CODE_MONTH ? " لسجلات شهر الكود غير مسجّل" : ` لشهر الكود «${reportCodeMonthLabel(stats.codeMonth)}»`;
      if (stats.statusLabel) headline += ` بحالة «${stats.statusLabel}»`;
      if (stats.query) headline += ` وتطابق «${stats.query}»`;
      if (stats.showArchived) headline += " (المؤرشف معروض)";
      const lines = [];
      if (stats.ownOnly) lines.push("بتشوف سجلاتك إنت بس.");
      if (stats.codeMonth && !stats.inMonth && stats.base) lines.push("مفيش سجلات مطابقة لشهر الكود في التبويب ده قبل فلتر التاريخ والحالة والبحث.");
      if (stats.codeMonth && stats.outsideCodeMonth > 0) lines.push(`فلتر شهر الكود استبعد ${stats.outsideCodeMonth} سجل${stats.codeMonth !== NO_REPORT_CODE_MONTH && stats.missingCodeMonth ? `، منهم ${stats.missingCodeMonth} من غير شهر كود مسجّل` : ""}.`);
      if (stats.outsidePeriod > 0 && (fromVal || toVal)) lines.push(`فلتر تاريخ التسجيل استبعد ${stats.outsidePeriod} سجل بعد فلتر شهر الكود.`);
      if (stats.query && stats.outsideSearch > 0) lines.push(`البحث استبعد ${stats.outsideSearch} سجل بعد الفلاتر التانية.`);
      if (stats.statusLabel && stats.outsideStatus > 0) lines.push(`فيه ${stats.outsideStatus} سجل بحالات تانية. اختار «كل الحالات» تشوفهم.`);
      if (!stats.showArchived && stats.archivedExcluded > 0) {
        lines.push(`${stats.archivedExcluded} سجل مؤرشف خارج التقرير. فعّل «اعرض المؤرشف» لو عايزهم.`);
      }
      if (stats.codeMonth || stats.missingCodeMonth) lines.push("شهر الكود غير تاريخ التسجيل. اختيار «كل شهور الكود» يشمل السجلات من غير شهر مسجّل.");
      if (!stats.inScope) lines.push(stats.ownOnly ? "مفيش ولا سجل مسجّل باسمك." : "مفيش سجلات في النظام للتقرير ده لسه.");
      const buttons = [];
      if (fromVal || toVal) buttons.push('<button type="button" class="btn-light" style="padding:5px 12px;font-size:12px;" data-onclick="clearReportPeriod()">مسح الفترة</button>');
      if (stats.codeMonth) buttons.push('<button type="button" class="btn-light" style="padding:5px 12px;font-size:12px;" data-onclick="clearReportCodeMonth()">مسح شهر الكود</button>');
      if (stats.query) buttons.push('<button type="button" class="btn-light" style="padding:5px 12px;font-size:12px;" data-onclick="clearReportSearch()">مسح البحث</button>');
      return `<tr><td class="report-empty" colspan="${colspan}" style="text-align:center; color:var(--muted); line-height:26px; padding:18px 8px;">
        <div style="font-weight:700; color:var(--text);">${escapeHtml(headline)}</div>
        ${lines.map((l) => `<div style="font-size:12px;">${escapeHtml(l)}</div>`).join("")}
        ${buttons.length ? `<div style="margin-top:8px; display:flex; gap:8px; justify-content:center;">${buttons.join("")}</div>` : ""}
      </td></tr>`;
    }

    window.clearReportPeriod = function () {
      const fromEl = document.getElementById("reportDateFrom");
      const toEl = document.getElementById("reportDateTo");
      if (fromEl) fromEl.value = "";
      if (toEl) toEl.value = "";
      renderReports();
    };

    window.clearReportCodeMonth = function () {
      document.getElementById("reportCodeMonth").value = "";
      renderReports();
    };

    window.clearReportSearch = function () {
      const el = document.getElementById("reportSearchInput");
      if (el) el.value = "";
      renderReports();
    };

    function renderReports() {
      const summaryEl = document.getElementById("reportPeriodSummary");
      if (summaryEl) {
        summaryEl.textContent = getPeriodLabelText();
      }

      syncReportStatusOptions();
      updateReportCodeMonths();
      const scopePill = document.getElementById("reportScopeLabel");
      if (scopePill) scopePill.textContent = myDataScope() === "all" ? "بتشوف: كل البيانات" : "بياناتك بس";
      const current = getFilteredReportData(activeReportTab);
      const countEl = document.getElementById("reportMatchCount");
      if (countEl) {
        const st = current.stats;
        const _sl = window.__v202Slice || null;
        const _cap = (_sl && _sl.total !== null && _sl.total > _sl.got)
          ? ` (من إجمالي ${_sl.total.toLocaleString("en-US")} في الفترة)` : "";
        countEl.textContent = `مطابق: ${st.matched} من ${st.base}${_cap}`;
      }

      /* v202 — سطر بيقول الشريحة اللي محمّلة والإجمالي في القاعدة، عشان مفيش قص صامت */
      let sliceNote = document.getElementById("v202ScopeNote");
      if (!sliceNote) {
        sliceNote = document.createElement("div");
        sliceNote.id = "v202ScopeNote";
        sliceNote.className = "v202-scope-note";
        const host = document.getElementById("reportOutputBox");
        if (host && host.parentNode) host.parentNode.insertBefore(sliceNote, host);
      }
      if (sliceNote) {
        const sl = window.__v202Slice || null;
        const show = !!(sl && sl.total !== null && sl.total > sl.got);
        sliceNote.style.display = show ? "block" : "none";
        if (show) sliceNote.textContent = "الشريحة المحمّلة: " + sl.got.toLocaleString("en-US") + " من " + sl.total.toLocaleString("en-US") + " سجل في الفترة دي. اختَر فترة أضيق، والتصدير بيحتوي الشريحة كاملة.";
      }

      const box = document.getElementById("reportOutputBox");
      if (activeReportTab === "r_barcode") {
        const data = getFilteredReportData("r_barcode");
        box.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>اسم المريض</th><th>الشركة</th><th>الفرع</th><th>السنة / الشهر</th><th>الحالة</th><th>المراجع</th><th>التاريخ</th><th>تاريخ الحياة</th></tr></thead>
              <tbody>
                ${
                  data.rawItems.slice(0, 300)
                    .map((t) => {
                      const st = STATUS_LABELS[t.status] || { text: t.status, cls: "b-gray" };
                      const prof = transferDisplayProfile(t);
                      return `<tr>
                        <td><strong>${escapeHtml(t.barcode)}</strong></td>
                        <td>${escapeHtml(prof.patientName || "-")}</td>
                        <td>${escapeHtml(prof.contract || "-")}</td>
                        <td>${escapeHtml(t.branchName || "-")}</td>
                        <td>${escapeHtml(t.year)} / ${escapeHtml(t.month)}</td>
                        <td><span class="badge ${st.cls}">${escapeHtml(st.text)}</span></td>
                        <td>${escapeHtml(t.receivedByName)}</td>
                        <td>${escapeHtml(t.createdAtText)}</td>
                        <td><button type="button" class="btn-light" style="padding:3px 8px; font-size:11px;" data-onclick="openBarcodeTimeline('${escapeHtml(t.barcode)}')">عرض التسلسل</button></td>
                      </tr>`;
                    })
                    .join("") || reportEmptyRow(9, data.stats)
                }
              </tbody>
            </table>
          </div>`;
      } else if (activeReportTab === "r_errors") {
        const data = getFilteredReportData("r_errors");
        const statusBadge = (e) => e.resolved
          ? '<span class="badge b-green">تم الحل</span>'
          : '<span class="badge b-amber">معلق</span>';
        const rankTable = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الترتيب</th><th>الفرع</th><th>عدد الأخطاء</th><th>معلق</th><th>تم الحل</th></tr></thead>
              <tbody>
                ${
                  data.rawItems
                    .map(([br, g], idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(br)}</td><td><span class="badge b-red">${g.total}</span></td><td>${g.open}</td><td>${g.resolved}</td></tr>`)
                    .join("") || reportEmptyRow(5, data.stats)
                }
              </tbody>
            </table>
          </div>`;
        const detailTable = data.details.length ? `
          <div style="margin-top:14px; font-weight:700; font-size:13px;">تفاصيل الأخطاء</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الفرع</th><th>المريض</th><th>الشركة</th><th>نوع الخطأ</th><th>الحالة</th><th>وقت التسجيل</th><th>وقت الحل</th></tr></thead>
              <tbody>
                ${data.details.map((e) => `<tr><td><strong>${escapeHtml(e.accN)}</strong></td><td>${escapeHtml(e.branch || "-")}</td><td>${escapeHtml(e.patientName || "-")}</td><td>${escapeHtml(e.contract || "-")}</td><td>${escapeHtml(e.mistake || "-")}</td><td>${statusBadge(e)}</td><td>${escapeHtml(e.createdAtText || "-")}</td><td>${escapeHtml(e.resolved ? (formatTimestamp(e.resolvedAt) || "-") : "-")}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>` : "";
        box.innerHTML = rankTable + detailTable;
      } else if (activeReportTab === "r_relations") {
        const data = getFilteredReportData("r_relations");
        box.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الفرع</th><th>مسؤول العلاقات</th><th>الشروط / الملاحظات</th><th>الحالة</th><th>وقت الفتح</th><th>وقت الاستلام للفرز</th></tr></thead>
              <tbody>
                ${
                  data.rawItems
                    .map((r) => `<tr><td>${escapeHtml(r.barcode)}</td><td>${escapeHtml(r.branchName || "-")}</td><td>${escapeHtml(r.repName)}</td><td>${escapeHtml(r.notes || "-")}</td><td>${escapeHtml(r.status === "received_for_sorting" ? "تم الاستلام / الفرز" : "معلق علاقات")}</td><td>${escapeHtml(r.openedAtText)}</td><td>${escapeHtml(r.receivedAtText || "-")}</td></tr>`)
                    .join("") || reportEmptyRow(7, data.stats)
                }
              </tbody>
            </table>
          </div>`;
      } else if (activeReportTab === "r_exceptions") {
        const data = getFilteredReportData("r_exceptions");
        box.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الفرع</th><th>مانح الاستثناء</th><th>المسؤول داخل الشركة</th><th>الشروط / الملاحظات</th><th>المراجع</th><th>التاريخ</th></tr></thead>
              <tbody>
                ${
                  data.rawItems
                    .map((x) => `<tr><td>${escapeHtml(x.barcode)}</td><td>${escapeHtml(x.branchName || "-")}</td><td>${escapeHtml(x.grantedBy)}</td><td>${escapeHtml(x.internalResp)}</td><td>${escapeHtml(x.notes || "-")}</td><td>${escapeHtml(x.approvedByName)}</td><td>${escapeHtml(x.approvedAtText)}</td></tr>`)
                    .join("") || reportEmptyRow(7, data.stats)
                }
              </tbody>
            </table>
          </div>`;
      }
    }

    function buildPeriodSuffixForFile() {
      const { fromVal, toVal } = getReportDateRange();
      if (fromVal && toVal) return `${fromVal}_to_${toVal}`;
      if (fromVal) return `from_${fromVal}`;
      if (toVal) return `to_${toVal}`;
      return `all_${todayCairoStr()}`;
    }

    function downloadFileBlob(filename, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }

    function formatCsvRow(arr) {
      return arr.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",");
    }

    /* v78 — أقسام التصدير: القسم الأول هو التقرير زي ما هو، وأي قسم إضافي
       بيتبع نفس الفلاتر بالظبط (نفس الصفوف المفلترة)، عشان الأرقام والتفاصيل
       ما يختلفوش في الملف اللي بيطلع. */
    function reportSections(dataset) {
      const sections = [{ title: dataset.title, headers: dataset.headers, rows: dataset.rows }];
      if (dataset.detailsSection && dataset.detailsSection.rows.length) sections.push(dataset.detailsSection);
      return sections;
    }

    function exportCurrentReportCsv() {
      const data = getFilteredReportData(activeReportTab);
      const periodText = reportDateAndCodeMonthText();
      const lines = [formatCsvRow([data.title, periodText])];
      reportSections(data).forEach((sec, idx) => {
        if (idx > 0) {
          lines.push("");
          lines.push(formatCsvRow([sec.title]));
        }
        lines.push(formatCsvRow(sec.headers));
        if (sec.rows.length) sec.rows.forEach((r) => lines.push(formatCsvRow(r)));
        else lines.push(formatCsvRow(["لا توجد بيانات مطابقة للفلاتر المحددة"]));
      });
      downloadFileBlob(`${activeReportTab}_${buildPeriodSuffixForFile()}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8;");
      addAuditLog("التقارير", `تصدير ${data.title} CSV`, "-", periodText);
      saveState();
      showToast("تم تصدير التقرير بصيغة CSV");
    }

    function exportAllReportsCsv() {
      const keys = ["r_barcode", "r_errors", "r_relations", "r_exceptions"];
      const periodText = reportDateAndCodeMonthText();
      const lines = [formatCsvRow(["ملف التقارير الأربعة", periodText])];

      keys.forEach((k) => {
        const d = getFilteredReportData(k);
        reportSections(d).forEach((sec) => {
          lines.push("");
          lines.push(formatCsvRow([sec.title]));
          lines.push(formatCsvRow(sec.headers));
          if (sec.rows.length) sec.rows.forEach((r) => lines.push(formatCsvRow(r)));
          else lines.push(formatCsvRow(["لا توجد بيانات مطابقة للفلاتر المحددة"]));
        });
      });

      downloadFileBlob(`all_reports_${buildPeriodSuffixForFile()}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8;");
      addAuditLog("التقارير", "تصدير جميع التقارير الأربعة CSV", "-", periodText);
      saveState();
      showToast("تم تصدير جميع التقارير بصيغة CSV");
    }

    function buildExcelHtmlTable(datasetList) {
      const periodText = escapeHtml(reportDateAndCodeMonthText());
      const sectionsHtml = datasetList
        .flatMap((d) => reportSections(d))
        .map((sec) => {
          const ths = sec.headers.map((h) => `<th style="background:#0f4c81;color:#ffffff;border:1px solid #cbd5e1;padding:8px;">${escapeHtml(h)}</th>`).join("");
          const trs = sec.rows.length
            ? sec.rows
                .map(
                  (row) =>
                    `<tr>${row.map((cell) => `<td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">${escapeHtml(cell)}</td>`).join("")}</tr>`
                )
                .join("")
            : `<tr><td colspan="${sec.headers.length}" style="border:1px solid #cbd5e1;padding:8px;text-align:center;">لا توجد بيانات مطابقة للفلاتر المحددة</td></tr>`;

          return `
            <h3 style="margin:18px 0 8px;color:#0f4c81;font-family:Cairo,Tahoma,sans-serif;">${escapeHtml(sec.title)}</h3>
            <table style="border-collapse:collapse;width:100%;font-family:Cairo,Tahoma,sans-serif;font-size:12px;">
              <thead><tr>${ths}</tr></thead>
              <tbody>${trs}</tbody>
            </table>
          `;
        })
        .join("");

      return `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="ar">
        <head>
          <meta http-equiv="content-type" content="text/html; charset=UTF-8" />
        </head>
        <body dir="rtl">
          <h2 style="color:#0f4c81;font-family:Cairo,Tahoma,sans-serif;">${escapeHtml(state.ui.appTitle)}</h2>
          <p style="font-weight:bold;font-family:Cairo,Tahoma,sans-serif;">${periodText}</p>
          ${sectionsHtml}
        </body>
        </html>
      `;
    }

    function exportCurrentReportExcel() {
      const data = getFilteredReportData(activeReportTab);
      const html = buildExcelHtmlTable([data]);
      downloadFileBlob(`${activeReportTab}_${buildPeriodSuffixForFile()}.xls`, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
      addAuditLog("التقارير", `تصدير ${data.title} Excel`, "-", getPeriodLabelText());
      saveState();
      showToast("تم تصدير التقرير بصيغة Excel (.xls)");
    }

    function exportAllReportsExcel() {
      const datasets = ["r_barcode", "r_errors", "r_relations", "r_exceptions"].map((k) => getFilteredReportData(k));
      const html = buildExcelHtmlTable(datasets);
      downloadFileBlob(`all_reports_${buildPeriodSuffixForFile()}.xls`, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
      addAuditLog("التقارير", "تصدير جميع التقارير الأربعة Excel", "-", getPeriodLabelText());
      saveState();
      showToast("تم تصدير جميع التقارير بصيغة Excel (.xls)");
    }

    function openPdfPrintView(datasetList, docTitle) {
      const periodText = escapeHtml(reportDateAndCodeMonthText());
      const sectionsHtml = datasetList
        .flatMap((d) => reportSections(d))
        .map((sec) => {
          const ths = sec.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
          const trs = sec.rows.length
            ? sec.rows
                .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`)
                .join("")
            : `<tr><td colspan="${sec.headers.length}" style="text-align:center;color:#64748b;">لا توجد بيانات مطابقة للفلاتر المحددة</td></tr>`;

          return `
            <div class="report-block">
              <h3>${escapeHtml(sec.title)} <span class="count-badge">(${sec.rows.length} سجل)</span></h3>
              <table>
                <thead><tr>${ths}</tr></thead>
                <tbody>${trs}</tbody>
              </table>
            </div>
          `;
        })
        .join("");

      const printWindow = window.open("", "_blank", "width=980,height=720");
      if (!printWindow) {
        showToast("يرجى السماح بالنوافذ المنبثقة (Pop-ups) لتصدير PDF");
        return;
      }

      printWindow.document.open();
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="UTF-8" />
          <title>${escapeHtml(docTitle)}</title>
          <link rel="stylesheet" href="vendor/fonts.css" />
          <style>
            * { box-sizing: border-box; font-family: 'Cairo', sans-serif; }
            body { margin: 24px; color: #0f172a; background: #fff; direction: rtl; }
            .header { border-bottom: 3px solid #0f4c81; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
            .header h1 { font-size: 20px; color: #0f4c81; margin: 0; }
            .meta { font-size: 13px; color: #334155; font-weight: 700; }
            .report-block { margin-bottom: 24px; page-break-inside: avoid; }
            .report-block h3 { font-size: 15px; color: #0f4c81; margin-bottom: 8px; }
            .count-badge { font-size: 12px; color: #64748b; font-weight: 600; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: right; }
            th { background: #f1f5f9; font-weight: 800; color: #0f172a; }
            .print-actions { margin-bottom: 16px; display: flex; gap: 10px; }
            .print-btn { background: #0f4c81; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
            @media print {
              .print-actions { display: none; }
              body { margin: 10px; }
            }
          </style>
        </head>
        <body>
          <div class="print-actions">
            <button class="print-btn" data-onclick="window.print()">حفظ كـ PDF / طباعة</button>
          </div>
          <div class="header">
            <div>
              <h1>${escapeHtml(state.ui.appTitle)} — ${escapeHtml(docTitle)}</h1>
              <div class="meta">${escapeHtml(state.ui.companyName)}</div>
            </div>
            <div class="meta">
              <div>${periodText}</div>
              <div>تاريخ الإصدار: ${escapeHtml(nowFormatted())}</div>
            </div>
          </div>
          ${sectionsHtml}
        </body>
        </html>
      `);
      printWindow.document.close();
      setTimeout(() => {
        try {
          printWindow.focus();
          printWindow.print();
        } catch {}
      }, 300);

      addAuditLog("التقارير", `تصدير/طباعة ${docTitle} PDF`, "-", getPeriodLabelText());
      saveState();
    }

    function exportCurrentReportPdf() {
      const data = getFilteredReportData(activeReportTab);
      openPdfPrintView([data], data.title);
    }

    function exportAllReportsPdf() {
      const datasets = ["r_barcode", "r_errors", "r_relations", "r_exceptions"].map((k) => getFilteredReportData(k));
      openPdfPrintView(datasets, "جميع التقارير الأربعة");
    }

    window.openBarcodeTimeline = function (barcode) {
      document.getElementById("lifecycleSearchInput").value = barcode;
      renderLifecycle(barcode);
      document.getElementById("lifecycleResultBox").scrollIntoView({ behavior: "smooth" });
    };

    /* كل تبويب في لوحة الأدمن مربوط بمفتاح قاعدة البيانات الذي تتحقق به سياسة RLS */
    const ADMIN_TAB_PERMS = {
      adm_ui: function () { return hasPerm("admin.manage_ui"); },
      adm_users: function () { return isActiveAdmin() && hasPerm("admin.manage_roles"); },
      adm_monitor: function () { return hasPerm("admin.audit"); },
      adm_archive: function () { return hasPerm("archive.restore") || hasPerm("archive.delete") || isActiveAdmin(); },
      adm_storage: function () {
        return hasPerm("admin.storage_view") || hasPerm("admin.backup_download") || hasPerm("admin.backup_restore") || hasPerm("admin.cleanup") || isActiveAdmin();
      }
    };

    let lastActiveAdminTab = null;

    function applyAdminTabAccess() {
      const tabs = Array.prototype.slice.call(document.querySelectorAll("[data-admintab]"));
      const panels = Array.prototype.slice.call(document.querySelectorAll(".adm-panel"));
      let firstVisible = null;
      tabs.forEach(function (btn) {
        const check = ADMIN_TAB_PERMS[btn.dataset.admintab];
        const allowed = check ? Boolean(check()) : true;
        btn.style.display = allowed ? "" : "none";
        if (allowed && !firstVisible) firstVisible = btn;
      });
      let active = tabs.find(function (b) { return b.classList.contains("active") && b.style.display !== "none"; });
      if (!active && firstVisible) {
        tabs.forEach(function (b) { b.classList.remove("active"); });
        firstVisible.classList.add("active");
        active = firstVisible;
      }
      if (active) {
        panels.forEach(function (p) { p.style.display = p.id === active.dataset.admintab ? "block" : "none"; });
      } else {
        panels.forEach(function (p) { p.style.display = "none"; });
      }
      const note = document.getElementById("admNoAccess");
      if (note) note.style.display = firstVisible ? "none" : "block";

      /* v28: قراءة إحصائيات المساحة عند فتح تبويب المساحة فقط، وليس مع كل رسم */
      const activeId = active ? active.dataset.admintab : null;
      if (activeId !== lastActiveAdminTab) {
        lastActiveAdminTab = activeId;
        if (activeId === "adm_storage") loadStorageStats();
      }
    }

    function renderAdminPanels() {
      if (!hasPerm("screen.admin_panel")) return;
      applyAdminTabAccess();

      document.getElementById("cfgAppTitle").value = state.ui.appTitle;
      document.getElementById("cfgCompanyName").value = state.ui.companyName;
      document.getElementById("cfgPrimaryColor").value = state.ui.primaryColor;
      document.getElementById("cfgBannerActive").value = String(Boolean(state.ui.bannerActive));
      document.getElementById("cfgBannerText").value = state.ui.bannerText || "";

      document.getElementById("navConfigTableBody").innerHTML = state.ui.nav
        .map(
          (n, idx) => `
            <tr>
              <td style="white-space:nowrap;">
                <button type="button" class="btn-light" style="padding:3px 8px; font-size:12px;" title="تحريك لأعلى" ${idx === 0 ? "disabled" : ""} data-onclick="moveNavRow(${idx}, -1)">▲</button>
                <button type="button" class="btn-light" style="padding:3px 8px; font-size:12px;" title="تحريك لأسفل" ${idx === state.ui.nav.length - 1 ? "disabled" : ""} data-onclick="moveNavRow(${idx}, 1)">▼</button>
              </td>
              <td>${escapeHtml(n.key)}</td>
              <td><input type="text" id="navLabel_${idx}" value="${escapeHtml(n.label)}" style="padding:5px 8px;" /></td>
              <td>
                <select id="navVis_${idx}" style="padding:5px 8px;">
                  <option value="true" ${n.visible ? "selected" : ""}>ظاهر</option>
                  <option value="false" ${!n.visible ? "selected" : ""}>مخفي</option>
                </select>
              </td>
              <td><button type="button" class="btn-primary" style="padding:4px 10px; font-size:11px;" data-onclick="saveNavRow(${idx})">حفظ</button></td>
            </tr>
          `
        )
        .join("");

      document.getElementById("usersTableBody").innerHTML = state.users
        .map((u) => {
          const userPerms = Array.isArray(u.permissions) ? u.permissions : [];
          const permCount = userPerms.includes("*") ? ALL_PERMS.length : ALL_PERMS.filter((p) => userPerms.includes(p.key)).length;
          return `
            <tr>
              <td><strong>${escapeHtml(u.fullName)}</strong></td>
              <td>${escapeHtml(ROLE_LABELS[u.role] || u.role)}</td>
              <td><span class="badge ${u.active ? "b-green" : "b-red"}">${u.active ? "نشط" : "معطل"}</span></td>
              <td>
                <span class="badge b-blue">${permCount} / ${ALL_PERMS.length}</span>
                <span class="badge ${scopeOfUser(u) === "own" ? "b-amber" : "b-gray"}" style="margin-right:4px;">${scopeOfUser(u) === "own" ? "بياناته فقط" : "كل البيانات"}</span>
              </td>
              <td><button type="button" class="btn-primary" style="padding:4px 10px; font-size:11px;" data-onclick="openUserPermsModal('${escapeHtml(u.id)}')">تعديل الصلاحيات</button></td>
              <td><button type="button" class="btn-light" style="padding:4px 10px; font-size:11px;" data-onclick="openResetPasswordModal('${escapeHtml(u.id)}')">تصفير كلمة المرور</button></td>
              <td><button type="button" class="btn-light" style="padding:4px 10px; font-size:11px;" data-onclick="toggleUserActive('${escapeHtml(u.id)}')">${u.active ? "تعطيل" : "تفعيل"}</button></td>
            </tr>
          `;
        })
        .join("");

      const monSel = document.getElementById("monitorUserFilter");
      monSel.innerHTML = `<option value="">كل المستخدمين</option>` + state.users.map((u) => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.fullName)}</option>`).join("");

      const codeFilter = (document.getElementById("monitorCodeFilter").value || "").trim().toLowerCase();
      /* v88 — سجل النشاط بقى يعرض سطور السجل الحقيقي بس.
         حركات الكود (دورة حياة الكود) بتتسجل في «تاريخ الكود» ومابتتكررش هنا،
         فاتشال الدمج واتشال كمان فلتر إخفاء التكرار اللي كان موجود عشان الدمج ده.
         مفيش أي سطر مخزّن بيتشال أو بيتغيّر: ده عرض بس.
         v89 — وكل واحد بيشوف حركاته هو بس، حتى الأدمن والمشرف. فلتر المستخدم
         بقى مالوش لازمة فالخانة بتتخفي؛ التقارير لسه بتشوف كل حاجة. */
      const auditAll = scopeChoice("audit") === "all";
      const meId = String(getCurrentUser().id || "");
      const meName = String(getCurrentUser().fullName || "");
      /* سطور قديمة اتكتبت قبل ما actor_id يتسجل: بنطابقها بالاسم، وبس لو الاسم
         مش مشترك بين أكتر من مستخدم — عشان ما تظهرش حركة حد لحد تاني بالغلط. */
      const meNameUnique = Boolean(meName) &&
        state.users.filter((u) => String(u.fullName || "") === meName).length === 1;
      const logs = state.auditLogs
        .map(l => ({...l, sortTime: Date.parse(l.createdAt || 0) || 0, source: "audit"}))
        .filter(l => (auditAll || (Boolean(meId) && (String(l.actorId || "") === meId ||
           (!l.actorId && meNameUnique && l.actorName === meName)))) &&
           (!codeFilter || (l.barcode || "").toLowerCase().includes(codeFilter)))
        .sort((a,b) => b.sortTime - a.sortTime || (b.at || "").localeCompare(a.at || ""));
      document.getElementById("monitorTableBody").innerHTML =
        logs
          .slice(0, 100)
          .map(
            (l) => `
              <tr>
                <td>${escapeHtml(l.at)}</td>
                <td><strong>${escapeHtml(l.actorName)}</strong></td>
                <td>${escapeHtml(l.actorRole)}</td>
                <td>${escapeHtml(l.screen)}</td>
                <td>${escapeHtml(l.actionTitle)}</td>
                <td>${escapeHtml(l.barcode)}</td>
                <td>${escapeHtml(l.branchName)}</td>
              </tr>
            `
          )
          .join("") || `<tr><td colspan="7" style="text-align:center; color: var(--muted);">لا توجد حركات مسجلة</td></tr>`;

      document.getElementById("archiveTableBody").innerHTML =
        state.archivedItems
          .map(
            (a, idx) => `
              <tr>
                <td>${escapeHtml(a.kind)}</td>
                <td><strong>${escapeHtml(a.ref)}</strong>${a.withRows ? `<div style="font-size:11px;color:var(--muted);margin-top:2px;">${escapeHtml(a.withRows)}</div>` : ""}</td>
                <td>${escapeHtml(a.reason)}</td>
                <td>${escapeHtml(a.by)}</td>
                <td>${escapeHtml(a.at)}</td>
                <td>${a.orphan
                  ? '<span style="font-size:11px;color:var(--muted);">بيتصحح بسكربت المطابقة</span>'
                  : `<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;"><button type="button" class="btn-accent" style="padding:4px 8px;font-size:11px;" data-onclick="restoreArchived(${idx})" ${canRestoreArchived(a) ? "" : "disabled"}>إخراج من الأرشيف</button><button type="button" class="btn-danger" style="padding:4px 8px;font-size:11px;" data-onclick="deleteArchived(${idx})">حذف</button></div>`}</td>
              </tr>
            `
          )
          .join("") || `<tr><td colspan="6" style="text-align:center; color: var(--muted);">الأرشيف فارغ</td></tr>`;
    }

    let permsModalUserId = null;

    function canManagePermissions() {
      /* الكتابة في user_permission_overrides تتطلب admin.manage_roles و is_active_admin() معًا */
      return isActiveAdmin() && hasPerm("admin.manage_roles");
    }

    function activeAdminCount() {
      return state.users.filter(
        (u) => u.active && u.role === "admin" && (Array.isArray(u.permissions) && (u.permissions.includes("*") || u.permissions.includes("admin.users")))
      ).length;
    }

    /* ============================================================
       v30 — إضافة مستخدم من داخل البرنامج
       الحساب والملف بيتعملوا سوا من دالة Edge اسمها admin-create-user،
       والدالة نفسها تتأكد إن اللي بيطلبها أدمن نشط قبل أي خطوة.
       ============================================================ */
    function setNewUserMessage(kind, text) {
      const el = document.getElementById("newUserMessage");
      if (!el) return;
      el.className = "form-msg show " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "info");
      el.textContent = text;
    }

    /* صلاحيات الدور كما هي في قاعدة البيانات، وإلا صلاحيات الدور المضمنة */
    function permsForRoleId(roleId, roleKey) {
      if (roleKey === "admin") return ["*"];
      const keys = new Set();
      (rolePermLinks || []).forEach(function (link) {
        if (String(link.role_id) !== String(roleId)) return;
        const perm = (permCatalog || []).find(function (p) { return String(p.id) === String(link.permission_id); });
        if (perm && perm.perm_key) keys.add(perm.perm_key);
      });
      if (keys.size) return Array.from(keys);
      return [...(DEFAULT_ROLE_PERMS[roleKey] || DEFAULT_ROLE_PERMS.reviewer)];
    }

    async function callAdminUserFunction(payload) {
      if (!sb || !sb.functions || typeof sb.functions.invoke !== "function") {
        throw new Error("مكتبة Supabase المحمّلة قديمة ومفيش فيها استدعاء الدوال. حدّث الصفحة، ولو المشكلة استمرت راجع نسخة المكتبة.");
      }
      let res = null;
      try {
        res = await sb.functions.invoke("admin-create-user", { body: payload });
      } catch (e) {
        throw new Error("تعذر الوصول لدالة إضافة المستخدمين (admin-create-user). اتأكد إنها اتنشرت على Supabase. " + ((e && e.message) || ""));
      }
      let data = res ? res.data : null;
      const error = res ? res.error : null;
      if (error) {
        let parsed = null;
        try {
          if (error.context && typeof error.context.json === "function") parsed = await error.context.json();
        } catch (e) {
          parsed = null;
        }
        const message = (parsed && (parsed.message || parsed.error)) || error.message || "";
        if (!message || /failed to send a request|404|not found/i.test(message)) {
          throw new Error("دالة إضافة المستخدمين (admin-create-user) مش موجودة على Supabase. انشرها من لوحة Supabase ثم جرب تاني.");
        }
        throw new Error(message);
      }
      if (!data || data.ok !== true || !data.user || !data.user.id) {
        throw new Error((data && data.message) || "استجابة غير متوقعة من دالة إضافة المستخدمين.");
      }
      return data;
    }

    /* ============================================================
       v31 — كلمة المرور
       v46: الأرشفة والإخراج على شاشات التحويلات والأخطاء والإنزال، بعد تركيب هجرة v46.
       v45: الأرشفة والإخراج لازم لهم سبب مكتوب. السبب ووقت الإخراج والمستخدم بيتحفظوا مع السجل.
            يلزم مراجعة وتركيب هجرة v45 قبل تشغيل النسخة. المراجع يتعامل مع سجلاته فقط بلا شرط اليوم للأرشيف.
       v44: «تم الحل» مبقاش بيأرشف السجل: بيغيّر الحالة بس (is_resolved + resolved_at) والأرشفة
             بتبقى بإيدك من زرار الأرشيف. شيت الأخطاء لسه شغل مفتوح (المحلول مش بيظهر فيه).
             التقارير بتعرض المحلول والمقبول بحالته، وفيه فلتر حالة جوه التقرير، وتقرير الأخطاء بقى
             فيه معلق/تم الحل لكل فرع وجدول تفاصيل بحالة كل خطأ.
       v43 — التقارير: خانة بحث (كود/فرع/مريض/مسؤول) بتفلتر وانت بتكتب وبتقول «مطابق X من Y»،
             وخانة «اعرض المؤرشف» (مقفولة تلقائي)، وعلامة النطاق «كل البيانات / بياناتك بس».
             والتقرير الفاضي بقى بيقول ليه: الفترة بالتاريخ، وعدد السجلات المؤرشفة والخارجة عن الفترة،
             وإنك بتشوف سجلاتك بس، مع زرار «مسح الفترة» و«مسح البحث».
       v42 — أزرار «تعديل» و«تم الحل» (وأرشفة وتعديل حالة واستلام العلاقات وغيرهم) كانت
             بتتجاهل الضغط في صمت: معرّف الصف رقم من القاعدة والزرار بيبعته نص، والمقارنة
             الصارمة === كانت بتفشل. دلوقتي sameId() بتقارن كنص، وأي سجل مش متلاقي بيطلع
             رسالة، وأي خطأ برمجي بيطلع رسالة عربي بدل الصمت.
       v41 — إصلاح إنشاء صف قائمة جانبية جديد: icon_name و route_path بيتبعتوا "" بدل null
             (عمودين NOT NULL من غير قيمة افتراضية)، من نفس الدالة في الترتيب وفي حفظ البند،
             والترتيب بيكمّل لو صف فشل ويقول مين اللي فشل في الآخر.
       v40 — زرار «تاريخ الكود» جنب خانة الكود في شاشة الاستلام، بيفتح تاريخ الكود
             من دالة القاعدة code_timeline (أحدث 200 حركة) من غير أي قراءة مباشرة
             للجدول، وبنفس صلاحية الشاشة screen.receiving. من غير مفتاح جديد.
       v39 — (1) حدث الحل بقى بيتكتب ERROR_RESOLVED (القيد في القاعدة مش بيقبل
             ERROR_RESOLVED_DELIVERED)، وفيه قائمة بأنواع الأحداث المسموحة ومنع لأي نوع بره القائمة.
             (2) النطاق بيتحدد بالدور زي can_read_all(): أدمن/مشرف = كل البيانات، غيرهم = بياناته،
             واتشال اختيار «كل البيانات / بياناته فقط» من نافذة الصلاحيات. النطاق اتطبق كمان على
             سجل متابعة الأخطاء ومعلقات العلاقات وتقريرها وسجل الاستثناءات والأرشيف وتاريخ الكود.
       v38 — شاشة جديدة «سجل متابعة الأخطاء»: كل حركة على أي خطأ (تسجيل،
             تعديل، حل، أرشفة) بالمسؤول والوقت والتفاصيل، الأحدث فوق، مع
             بحث بالكود أو جزء منه أو اسم المريض أو الفرع. قراءة فقط،
             وبصلاحية شاشة الأخطاء نفسها من غير مفتاح جديد.
       v37 — شاشة تسجيل الخطأ بقى فيها قائمة فرع واحدة (اتشالت خانة
             «كود أو اسم الفرع» الزيادة)، وفرع الخطأ بيتسجل من الاختيار ده
             في العمودين branch_code و branch. وسطر «فرع الكود عند المسح»
             في الإنزال بقى يظهر بس لما يكون فيه فرع معروف. وكمان خانة
             بحث في معلقات العلاقات: بالكود (أي جزء منه) أو اسم المريض
             أو الفرع أو مسؤول العلاقات أو الملاحظات، وبتفلتر وانت بتكتب
             مع عدد النتائج وحالة فاضية لو مفيش مطابقة.
       v36 — ترتيب القائمة الجانبية من الشاشة: سهم فوق وسهم تحت لكل بند،
             والترتيب بيتحفظ في ui_navigation_items.sort_order.
       v35 — «تم الحل» بقى عليه تأكيد بسيط (موافق / إلغاء) من غير أي كتابة.
       v34 — «تم الحل» بقى ضغطة واحدة من غير كلمة تأكيد، و«تعديل» بيفتح نافذة
             فيها نوع الخطأ والمطلوب/الملاحظات بدل الـ prompt.
       v33 — صفحة إدارة الأخطاء: عمود حالة وعمود إجراءات (تعديل / تم الحل)،
             و«تم الحل» بقى بيتحقق بـ transfer.resolve_pending (كان من غير أي فحص)،
             وبيقفل السجل ويحوّل التحويل لمستلم صحيح، وبعدها التعديل بيمشي على
             canEditSameDay بس، يعني نفس يوم التسجيل وبعد كده مقفول.
       v32 — تنضيف مفاتيح الصلاحيات، وفصل تنظيف البيانات:
             الحذف بقى بيتحقق بـ admin.cleanup (المفتاح اللي القاعدة بتفرضه)،
             والمعاينة والتصدير فضلوا على admin.cleanup_preview.
             الأسماء اللي اتشالت من الجدول بقت مترجمة
             للبديل في LEGACY_PERM_ALIASES، والأربعة اللي مفيش لها بديل بترجع
             فاضية، والكتالوج بقى 37 مفتاح. مفيش أي تغيير تاني في البرنامج.
       كل مستخدم يغيّر كلمة مروره لنفسه عبر sb.auth.updateUser، وهي
       عملية على جلسته هو فقط ولا تحتاج أي صلاحية إدارية. تصفير كلمة
       مرور موظف آخر لا يتم إلا من دالة admin-create-user بعد أن
       تتحقق بنفسها أن صاحب الطلب أدمن نشط.
       ============================================================ */
    let passwordModalTargetId = null;

    function setPasswordMessage(kind, text) {
      const el = document.getElementById("passwordMessage");
      if (!el) return;
      el.className = "form-msg show " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "info");
      el.textContent = text;
    }

    function passwordErrorText(error) {
      const msg = String((error && (error.message || error.msg)) || "");
      if (/session|jwt|not authenticated|missing/i.test(msg)) return "الجلسة انتهت. سجّل خروج ودخول تاني ثم أعد المحاولة.";
      if (/different from the old/i.test(msg)) return "كلمة المرور الجديدة لازم تكون مختلفة عن القديمة.";
      if (/password/i.test(msg) && /(short|least|weak|characters|strength)/i.test(msg)) return "كلمة المرور ضعيفة. لازم 8 أحرف على الأقل.";
      if (/rate limit|too many/i.test(msg)) return "محاولات كثيرة في وقت قصير. استنى شوية وجرب تاني.";
      return msg || "تعذر تغيير كلمة المرور.";
    }

    function resetPasswordModalFields() {
      const p1 = document.getElementById("passwordNew");
      const p2 = document.getElementById("passwordConfirm");
      if (p1) p1.value = "";
      if (p2) p2.value = "";
      const msg = document.getElementById("passwordMessage");
      if (msg) { msg.className = "form-msg"; msg.textContent = ""; }
    }

    window.openPasswordModal = function () {
      const user = getCurrentUser();
      if (!user || !user.active) { showToast("لازم تسجل دخول الأول"); return; }
      passwordModalTargetId = null;
      document.getElementById("passwordModalTitle").textContent = "تغيير كلمة المرور";
      document.getElementById("passwordModalWho").textContent = user.fullName || "";
      resetPasswordModalFields();
      document.getElementById("passwordModal").classList.add("open");
    };

    window.openResetPasswordModal = function (userId) {
      if (!isActiveAdmin()) { showToast("تصفير كلمات المرور متاح لمدير النظام فقط"); return; }
      const target = (state.users || []).find(function (u) { return String(u.id) === String(userId); });
      if (!target) { showToast("المستخدم غير موجود في القائمة، حدّث الصفحة"); return; }
      passwordModalTargetId = target.id;
      document.getElementById("passwordModalTitle").textContent = "تصفير كلمة مرور مستخدم";
      document.getElementById("passwordModalWho").textContent = target.fullName;
      resetPasswordModalFields();
      document.getElementById("passwordModal").classList.add("open");
    };

    window.closePasswordModal = function () {
      passwordModalTargetId = null;
      const modal = document.getElementById("passwordModal");
      if (modal) modal.classList.remove("open");
      resetPasswordModalFields();
    };

    window.savePasswordModal = async function () {
      const p1 = document.getElementById("passwordNew").value;
      const p2 = document.getElementById("passwordConfirm").value;
      if (p1.length < 8) { setPasswordMessage("err", "كلمة المرور لازم 8 أحرف على الأقل."); return; }
      if (p1 !== p2) { setPasswordMessage("err", "كلمتا المرور غير متطابقتين."); return; }
      const btn = document.getElementById("btnSavePassword");
      if (btn) btn.disabled = true;
      setPasswordMessage("info", "جارٍ الحفظ...");
      try {
        if (passwordModalTargetId) {
          const target = (state.users || []).find(function (u) { return String(u.id) === String(passwordModalTargetId); });
          await callAdminUserFunction({ action: "reset_password", user_id: passwordModalTargetId, password: p1 });
          addAuditLog("الإدارة", "تصفير كلمة مرور مستخدم", "-", target ? target.fullName : passwordModalTargetId);
          saveState();
          setPasswordMessage("ok", "تم تغيير كلمة مرور " + (target ? target.fullName : "المستخدم") + ". سلّمها له بشكل آمن.");
          showToast("تم تصفير كلمة المرور");
        } else {
          const res = await sb.auth.updateUser({ password: p1 });
          if (res && res.error) throw res.error;
          addAuditLog("الإدارة", "تغيير كلمة المرور الشخصية", "-", (getCurrentUser().fullName || "-"));
          saveState();
          setPasswordMessage("ok", "تم تغيير كلمة المرور. استخدمها في تسجيل الدخول القادم.");
          showToast("تم تغيير كلمة المرور");
        }
        document.getElementById("passwordNew").value = "";
        document.getElementById("passwordConfirm").value = "";
      } catch (e) {
        setPasswordMessage("err", passwordErrorText(e));
      } finally {
        if (btn) btn.disabled = false;
      }
    };

    window.openUserPermsModal = function (userId) {
      if (!canManagePermissions()) {
        showToast("ليس لديك صلاحية تعديل الصلاحيات");
        return;
      }
      const u = state.users.find((x) => sameId(x.id, userId));
      if (!u) return;
      permsModalUserId = userId;
      const current = Array.isArray(u.permissions) ? u.permissions : [];
      const isAll = current.includes("*");
      document.getElementById("permsModalUser").textContent = u.fullName;
      const scopeHtml = `
        <div class="sub-panel open" style="margin-top:10px;">
          <strong>نطاق البيانات</strong>
          <p style="margin:6px 0 0; font-size:12px; color:var(--muted); line-height:1.7;">
            ${scopeOfUser(u) === "all" ? "كل البيانات" : "بياناته فقط (اللي هو سجله)"} — بيتحدد من الدور مش من هنا:
            الأدمن والمشرف بيشوفوا كل البيانات، وأي دور تاني بيشوف اللي سجله بس. نفس القاعدة اللي في قاعدة البيانات.
          </p>
        </div>`;
      document.getElementById("permsModalBody").innerHTML = scopeHtml + PERM_GROUPS.map(
        (g, gi) => `
        <div class="sub-panel open" style="margin-top:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <strong>${escapeHtml(g.group)}</strong>
            <span style="display:flex; gap:6px;">
              <button type="button" class="btn-light" style="padding:3px 8px; font-size:11px;" data-onclick="togglePermGroup(${gi}, true)">تحديد الكل</button>
              <button type="button" class="btn-light" style="padding:3px 8px; font-size:11px;" data-onclick="togglePermGroup(${gi}, false)">مسح</button>
            </span>
          </div>
          <div class="grid-2" data-perm-group="${gi}">
            ${g.perms
              .map(
                (p) => `<label style="display:flex; gap:8px; align-items:center; font-weight:600; color:var(--text); font-size:12px; margin:0;">
                  <input type="checkbox" class="perm-box" data-perm-key="${escapeHtml(p.key)}" ${isAll || current.includes(p.key) ? "checked" : ""} />
                  ${escapeHtml(p.label)}
                </label>`
              )
              .join("")}
          </div>
        </div>`
      ).join("");
      document.getElementById("permsModal").classList.add("open");
    };

    window.togglePermGroup = function (groupIndex, value) {
      const wrap = document.querySelector(`#permsModalBody [data-perm-group="${groupIndex}"]`);
      if (!wrap) return;
      wrap.querySelectorAll("input.perm-box").forEach((cb) => {
        cb.checked = !!value;
      });
    };

    window.closePermsModal = function () {
      document.getElementById("permsModal").classList.remove("open");
      permsModalUserId = null;
    };

    window.saveUserPermsModal = function () {
      if (!canManagePermissions()) {
        showToast("ليس لديك صلاحية تعديل الصلاحيات");
        return;
      }
      const u = state.users.find((x) => x.id === permsModalUserId);
      if (!u) return;
      const perms = Array.from(document.querySelectorAll("#permsModalBody input.perm-box"))
        .filter((cb) => cb.checked)
        .map((cb) => cb.dataset.permKey);
      const keepsAdmin = perms.includes("admin.users");
      if (u.active && u.role === "admin" && !keepsAdmin && activeAdminCount() <= 1) {
        showToast("لا يمكن إزالة صلاحية إدارة المستخدمين من آخر أدمن نشط");
        return;
      }
      u.permissions = perms;
      if (state.currentUser && state.currentUser.id === u.id) {
        state.currentUser.permissions = [...perms];
        state.currentUser.dataScope = scopeOfUser(state.currentUser);
      }
      const actor = getCurrentUser();

      enqueueWrite("حفظ صلاحيات " + u.fullName, async () => {
        if (!permCatalog.length) {
          throw new Error("جدول permissions فارغ أو غير مقروء، لذلك لا يمكن حفظ الصلاحيات في قاعدة البيانات");
        }
        const roleRow = u.roleId
          ? roleCatalog.find((r) => r.id === u.roleId)
          : roleCatalog.find((r) => r.role_key === u.role);
        const base = new Set();
        if (roleRow) {
          rolePermLinks.filter((l) => l.role_id === roleRow.id).forEach((l) => {
            const p = permCatalog.find((x) => x.id === l.permission_id);
            if (p) base.add(p.perm_key);
          });
        }
        const desired = new Set(perms.includes("*") ? permCatalog.map((p) => p.perm_key) : perms);
        const rows = permCatalog
          .filter((p) => desired.has(p.perm_key) !== base.has(p.perm_key))
          .map((p) => ({
            user_id: u.id,
            permission_id: p.id,
            is_granted: desired.has(p.perm_key),
            updated_by: actor.id || null,
            updated_at: nowIso()
          }));
        const del = await sb.from("user_permission_overrides").delete().eq("user_id", u.id);
        if (del.error) throw del.error;
        if (rows.length) {
          const ins = await sb.from("user_permission_overrides").insert(rows).select();
          if (ins.error) throw ins.error;
          if (!ins.data || ins.data.length !== rows.length) {
            throw new Error("لم يتم حفظ كل صفوف الصلاحيات في user_permission_overrides");
          }
        }
      });

      addAuditLog("الإدارة", `تحديث صلاحيات المستخدم (${u.fullName})`, "-", perms.join(", "));
      saveState();
      renderAll();
      closePermsModal();
      showToast(`تم حفظ ${perms.length} صلاحية لـ ${u.fullName}`);
    };

    window.saveUserPermissions = function (userId) {
      window.openUserPermsModal(userId);
    };

    /* ============================================================
       v36 — ترتيب القائمة الجانبية من الشاشة.
       بنعيد ترقيم القائمة كلها 1..n في كتابة واحدة بدل تبديل رقمين،
       عشان لو رقمين متساويين في القاعدة الترتيب يبقى واضح دايمًا.
       البنود اللي مالهاش صف في ui_navigation_items بيتعمل لها صف واحد
       وقت أول تحريك، وإلا ترتيبها مش هيفضل بعد الـ Refresh.
       مابنغيّرش ظهور أي بند ولا صلاحيته، الترتيب بس.
       ============================================================ */
    /* v41 — صف جديد في ui_navigation_items.
       icon_name و route_path عمودين NOT NULL من غير قيمة افتراضية في الجدول، والبرنامج
       مفيهوش أي بيانات أيقونة أو مسار (القائمة نصوص بس، والشاشة بتتفتح من مفتاح البند).
       فالقيمة الفاضية "" مقصودة، مش نسيان. باقي الأعمدة: id و sort_order و is_visible
       ليهم قيم افتراضية، و required_perm_key و badge_color بيقبلوا null. */
    const NAV_INSERT_FALLBACKS = { icon_name: "", route_path: "" };

    function buildNavInsertRow(item, sortOrder) {  /* بياخد label و visible من البند نفسه، وده اللي saveNavRow بيعدله قبل الحفظ */
      return {
        nav_key: item.key,
        label_ar: item.label,
        required_perm_key: item.perm || null,
        is_visible: item.visible !== false,
        sort_order: sortOrder,
        icon_name: NAV_INSERT_FALLBACKS.icon_name,
        route_path: NAV_INSERT_FALLBACKS.route_path
      };
    }

    window.moveNavRow = function (idx, dir) {
      if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة والقوائم")) return;
      const nav = state.ui.nav;
      const to = idx + dir;
      if (!Array.isArray(nav) || to < 0 || to >= nav.length) return;
      const moved = nav[idx];
      nav[idx] = nav[to];
      nav[to] = moved;
      nav.forEach(function (n, i) { n.sortOrder = i + 1; });
      const order = nav.map(function (n) { return n.key; }).join(" > ");
      enqueueWrite("ترتيب القائمة الجانبية", async () => {
        /* صف واحد بايظ ميوقفش الباقي: بنكمل، ونجمع اللي فشل، ونبلّغ في الآخر */
        const failed = [];
        for (let i = 0; i < nav.length; i++) {
          const n = nav[i];
          try {
            if (n.id) {
              await dbUpdate("ui_navigation_items", n.id, { sort_order: i + 1 });
            } else {
              const created = await dbInsert("ui_navigation_items", buildNavInsertRow(n, i + 1));
              if (created && created.id) n.id = created.id;
            }
          } catch (e) {
            failed.push({ label: n.label || n.key, error: e });
          }
        }
        if (failed.length) {
          const first = failed[0].error;
          const err = new Error("فشل حفظ ترتيب " + failed.length + " من " + nav.length + " بند: " +
            failed.map(function (f) { return f.label; }).join("، ") +
            " (" + String((first && first.message) || first || "") + "). أعد التحريك بعد الإصلاح.");
          err.failedItems = failed;
          throw err;
        }
      });
      addAuditLog("الإدارة", "ترتيب القائمة الجانبية", "-", order);
      saveState();
      renderAll();
      showToast("تم حفظ ترتيب القائمة");
    };

    window.saveNavRow = function (idx) {
      if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة والقوائم")) return;
      const row = state.ui.nav[idx];
      if (!row) return;
      row.label = document.getElementById(`navLabel_${idx}`).value.trim() || row.label;
      row.visible = document.getElementById(`navVis_${idx}`).value === "true";
      enqueueWrite("حفظ إعدادات القائمة (" + row.key + ")", async () => {
        const patch = { label_ar: row.label, is_visible: row.visible, sort_order: idx };
        if (row.id) {
          await dbUpdate("ui_navigation_items", row.id, patch);
          return;
        }
        const created = await dbInsert("ui_navigation_items", buildNavInsertRow(row, patch.sort_order));
        row.id = created.id;
      });
      saveState();
      renderAll();
      showToast("تم تحديث إعدادات القائمة");
      /* v151 — تعديل صف في القائمة الجانبية حركة إدارية بتتسجل */
      addAuditLog("الإدارة", "تعديل صف في القائمة الجانبية (" + row.key + ")", "-", row.label);
    };

    window.toggleUserActive = function (userId) {
      /* كل كتابة على profiles في RLS تحتاج is_active_admin() فقط */
      if (!isActiveAdmin()) { showToast("تفعيل وتعطيل المستخدمين متاح لمدير النظام فقط"); return; }
      const u = state.users.find((x) => sameId(x.id, userId));
      if (!u) return;
      if (u.active && u.role === "admin" && activeAdminCount() <= 1) {
        showToast("لا يمكن تعطيل آخر أدمن نشط");
        return;
      }
      u.active = !u.active;
      if (state.currentUser && state.currentUser.id === u.id) {
        state.currentUser.active = u.active;
      }
      enqueueWrite("تغيير حالة المستخدم " + u.fullName, () => dbUpdate("profiles", u.id, { is_active: u.active }));
      addAuditLog("الإدارة", u.active ? "تفعيل مستخدم" : "تعطيل مستخدم", "-", u.fullName);
      saveState();
      renderAll();
    };

    function canRestoreArchived(entry) {
      const policy = entry && Object.values(ARCHIVE_UI_POLICY).find((rule) => rule.table === entry.table);
      if (!policy || !(isActiveAdmin() || policy.restore.some((key) => hasPerm(key)))) return false;
      const row = state[policy.collection].find((item) => sameId(item.id, entry.rawId));
      return canUseArchiveRow(policy, row, false);
    }

    window.restoreArchived = function (idx) { restoreWholeCode(state.archivedItems[idx]); };

    function restoreArchiveEntry(entry) {
      restoreWholeCode(entry);
      return;
    }

    /* v63 — إخراج سطر واحد: مش مستخدمة بعد قاعدة «الكود كله»، ومحفوظة كمرجع. */
    function restoreSingleRowLegacy(entry) {
      if (!entry) return;
      if (!canRestoreArchived(entry)) { showToast("ليست لديك صلاحية إخراج هذا السجل من الأرشيف"); return; }
      const policy = Object.values(ARCHIVE_UI_POLICY).find((rule) => rule.table === entry.table);
      const item = state[policy.collection].find((x) => sameId(x.id, entry.rawId));
      const pendingKey = entry.table + ":" + entry.rawId;
      if (!item || !item.archived || archiveWritesPending.has(pendingKey)) return;
      if (entry.table === "branch_dispatches" && item.hasRestoreMetadata === false) {
        showToast("إخراج الإنزال يحتاج ترحيل الأرشيف v46 لحفظ السبب. لم يتغيّر السجل.");
        return;
      }
      const kind = Object.keys(ARCHIVE_UI_POLICY).find((key) => ARCHIVE_UI_POLICY[key].table === entry.table) || "";
      const note = archiveNoteInput(true);
      if (note === null) return;
      const reason = composeArchiveReason(kind, item, note, true);
      const user = getCurrentUser();
      const now = nowIso();
      // أعمدة الإخراج على transfer_errors وbranch_dispatches يضيفها سكربت v45 قبل استخدام الواجهة.
      const patch = { is_archived: false, unarchive_reason: reason, unarchived_at: now,
        unarchived_by: user.id || null, updated_by: user.id || null, updated_at: now };
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      enqueueWrite("إخراج السجل من الأرشيف " + entry.ref, async () => {
        try {
          await writeArchiveTransition(policy, entry.rawId, patch);
          item.archived = false;
          item.archiveReason = "";
          item.unarchiveReason = reason;
          item.unarchivedAt = now;
          item.unarchivedByName = user.fullName;
          /* v69 — اتشال سطر المراجعة: أعمدة الإخراج على الصف + حدث UNARCHIVED
             اللي بيكتبه تريجر الجدول نفسه. */
          state.archivedItems = buildArchiveList();
          saveState(); renderAll(); showToast("تم إخراج السجل من الأرشيف");
        } catch (error) { showWriteIssue(screen, writeIssueText("إخراج السجل من الأرشيف",error)); }
        finally { archiveWritesPending.delete(pendingKey); }
      });
    };

    /* v66 — حذف كود مؤرشف بقى حذف الكود كله في كتابة واحدة مؤكدة: التحويل وسطوره
       (أخطاء، علاقات، استثناءات، إنزال) وحركات تاريخه. قبل كده كان بيشيل صف التحويل
       لوحده ويسيب باقي السطور معلقة على تحويل مش موجود. */
    const CODE_CHILD_DELETES = [
      ["transfer_errors", "acc_n"],
      ["relations_cases", "barcode_full"],
      ["transfer_exceptions", "barcode_full"],
      ["branch_dispatches", "barcode_full"],
      ["transfer_lifecycle_events", "barcode_full"]
    ];

    function deleteArchivedCode(entry, reason) {
      const code = String(entry.ref || "");
      const transferId = entry.rawId;
      if (!code || transferId == null) { showToast("الكود غير معروف — مفيش حذف"); return; }
      showWriteIssue("admin","");
      enqueueWrite("حذف الكود من الأرشيف " + code, async () => {
        try {
          for (const pair of CODE_CHILD_DELETES) {
            await dbDeleteWhere(pair[0], pair[1], [code]);
          }
          await dbDeleteIds("transfers", [transferId]);
        } catch (error) {
          showToast("فشل حذف الكود — لسه في الأرشيف. " + pgErrorText(error));
          throw error;
        }
        state.transfers = state.transfers.filter(x => !sameId(x.id, transferId));
        state.errors = state.errors.filter(x => String(x.accN || "") !== code);
        state.relationsCases = state.relationsCases.filter(x => String(x.barcode || "") !== code);
        state.exceptions = state.exceptions.filter(x => String(x.barcode || "") !== code);
        state.dispatches = state.dispatches.filter(x => String(x.barcode || "") !== code);
        state.lifecycle = state.lifecycle.filter(x => String(x.barcode || "") !== code);
        addAuditLog("الأرشيف","حذف الكود من الأرشيف - السبب: "+reason,code,"-");
        state.archivedItems = buildArchiveList();
        saveState(); renderAll(); showToast("تم حذف الكود وسطوره من الأرشيف");
      });
    }

    window.deleteArchived = function (idx) {
      if (!hasPerm("archive.delete") && !isActiveAdmin()) { showToast("الحذف من الأرشيف متاح لمدير النظام أو صاحب الصلاحية فقط"); return; }
      const entry=state.archivedItems[idx]; if(!entry)return;
      const reason=prompt("اكتب سبب حذف السجل من الأرشيف:");
      if(reason===null)return;
      if(!reason.trim()){showToast("يجب كتابة سبب الحذف");return;}
      if(prompt(`اكتب كلمة حذف لتأكيد حذف ${entry.ref}:`)!=="حذف"){showToast("لم يتم تأكيد الحذف");return;}
      if (entry.table === "transfers") { deleteArchivedCode(entry, reason); return; }
      enqueueWrite("حذف السجل من الأرشيف " + entry.ref, async () => {
        await dbDeleteIds(entry.table, [entry.rawId]);
        if(entry.table==="transfer_errors") state.errors=state.errors.filter(x=>x.id!==entry.rawId);
        else if(entry.table==="branch_dispatches") state.dispatches=state.dispatches.filter(x=>x.id!==entry.rawId);
        addAuditLog("الأرشيف","حذف سجل من الأرشيف - السبب: "+reason,entry.ref,"-");
        state.archivedItems = buildArchiveList();
        saveState(); renderAll(); showToast("تم حذف السجل من الأرشيف");
      });
    };

    function syncBranchLookupFields(){
      const isBranch=document.getElementById("lookupTypeSelect").value==="branch";
      document.getElementById("branchCodeField").style.display=isBranch?"flex":"none";
      document.getElementById("lookupValueInput").placeholder=isBranch?"اكتب اسم الفرع...":"اكتب الاسم أو نوع الخطأ...";
      document.querySelectorAll(".lookup-template-link").forEach(a => a.style.display = a.dataset.templateType === document.getElementById("lookupImportType").value ? "inline-flex" : "none");
    }
    function normalizeHeader(v){return String(v||"").trim().toLowerCase().replace(/\s+/g,"_");}
    function lookupSpec(type, value) {
      const id = uuid();
      if (type === "mistake") return { table: "error_catalog", row: { id, mistake_title: value, is_active: true }, idMap: "mistakes" };
      if (type === "relations_rep") return { table: "relations_reps", row: { id, rep_name: value, is_active: true }, idMap: "relationsReps" };
      if (type === "contract") return { table: "contracts", row: { id, contract_name: value, is_active: true }, idMap: "contracts" };
      if (type === "authority") return { table: "exception_authorities", row: { id, person_name: value, is_active: true }, idMap: "authorities" };
      return null;
    }

    /* كتابة القوائم المرجعية: error_catalog تقبل errors.manage_types أو المدير،
       أما branches / contracts / relations_reps / exception_authorities فلا تقبل
       إلا is_active_admin() لأن lookups.manage غير موجود في جدول permissions. */
    function canWriteLookup(type) {
      if (isActiveAdmin()) return true;
      if (type === "mistake") return hasPerm("errors.manage_types");
      return false;
    }

    function publishSavedLookup(spec, saved) {
      if (spec.table === "branches") {
        /* v155 — نفس الكود ما يتكررش: لو موجود (زي القايمة المضمنة) بيتحدّث اسمه */
        const at = BRANCHES.findIndex(function (b) { return String(b.code) === String(spec.row.branch_code); });
        const entry = { code: spec.row.branch_code, name: spec.row.branch_name, id: saved.id };
        if (at >= 0) BRANCHES[at] = entry; else BRANCHES.push(entry);
        state.branches = BRANCHES;
        syncParserBranches();
      } else {
        const val = spec.value;
        const arr = state.lookups[spec.idMap];
        if (arr && !arr.includes(val)) arr.push(val);
        lookupIds[spec.idMap][val] = saved.id;
      }
    }
    const pendingLookupCreates = new Set();

    /* ============================================================
       v70 — مطابقة أنواع الأخطاء المكتوبة بالايد مع القائمة المرجعية.
       الهدف: ما يتعملش نوع جديد بنفس الاسم بكتابة مختلفة (تشكيل، همزات،
       تاء مربوطة، مسافات، حروف كبيرة/صغيرة)، وما يتضافش نوع قريب جدًا
       من موجود من غير ما صاحبه يشوف الاسم الموجود.
       ============================================================ */
    function normalizeLookupText(value) {
      return String(value || "")
        .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
        .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim().toLowerCase();
    }
    function lookupSimilarity(a, b) {
      const x = normalizeLookupText(a), y = normalizeLookupText(b);
      if (!x || !y) return 0;
      const m = x.length, n = y.length;
      const row = new Array(n + 1);
      for (let j = 0; j <= n; j++) row[j] = j;
      for (let i = 1; i <= m; i++) {
        let prev = row[0]; row[0] = i;
        for (let j = 1; j <= n; j++) {
          const tmp = row[j];
          row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (x[i - 1] === y[j - 1] ? 0 : 1));
          prev = tmp;
        }
      }
      return 1 - row[n] / Math.max(m, n);
    }
    function findMistakeMatch(value) {
      const list = (state.lookups && state.lookups.mistakes) || [];
      const raw = String(value || "").trim();
      if (!raw) return null;
      const exact = list.find((m) => String(m).trim() === raw);
      if (exact) return { kind: "exact", value: exact };
      const norm = normalizeLookupText(raw);
      const same = list.find((m) => normalizeLookupText(m) === norm);
      if (same) return { kind: "same", value: same };
      let best = null, bestScore = 0;
      list.forEach((m) => {
        const score = lookupSimilarity(raw, m);
        if (score > bestScore) { bestScore = score; best = m; }
      });
      if (best && bestScore >= 0.85 && norm.length >= 4) return { kind: "close", value: best, score: bestScore };
      return null;
    }
    function setErrMistakeHint(text, tone) {
      const el = document.getElementById("errMistakeHint");
      if (!el) return;
      el.textContent = text || "";
      el.hidden = !text;
      el.style.color = tone === "err" ? "var(--danger, #b3261e)" : "var(--muted)";
    }
    function updateMistakeHint() {
      const field = document.getElementById("errMistakeSelect");
      if (!field) return;
      const raw = field.value.trim();
      if (!raw) { setErrMistakeHint(""); return; }
      const match = findMistakeMatch(raw);
      if (match && match.kind === "exact") { setErrMistakeHint(""); return; }
      setErrMistakeHint("يمكنك كتابة الخطأ كما تريد أو اختيار اقتراح من القائمة. لن يُضاف تلقائيًا لأنواع الأخطاء.");
    }
    /* ============================================================
       v82 — اسم مسؤول العلاقات العامة: كتابة أو اختيار.
       اللي بيكتبه بيتسجل زي ما هو، ومفيش تحويل تلقائي لاسم تاني إلا لو
       نفس الاسم باختلاف الهمزات/التاء المربوطة/المسافات — وقتها بنستخدم
       صيغة القائمة الموجودة عشان مايتعملش سطرين لنفس الشخص.
       ============================================================ */
    function resolveRelationsRepName(value) {
      const raw = String(value || "").trim();
      if (!raw) return "";
      const list = (state.lookups && state.lookups.relationsReps) || [];
      const exact = list.find((r) => String(r).trim() === raw);
      if (exact) return exact;
      const norm = normalizeLookupText(raw);
      const same = list.find((r) => normalizeLookupText(r) === norm);
      if (same) return same;
      return raw;
    }
    function relationsRepHintFor(value) {
      const raw = String(value || "").trim();
      const list = (state.lookups && state.lookups.relationsReps) || [];
      if (!raw) return "";
      if (list.some((r) => String(r).trim() === raw)) return "من قائمة المسؤولين المسجلين.";
      const norm = normalizeLookupText(raw);
      const same = list.find((r) => normalizeLookupText(r) === norm);
      if (same) return "الاسم ده مسجل بصيغة «" + same + "» — هيتسجل بالصيغة المسجلة.";
      let best = null, bestScore = 0;
      list.forEach((r) => { const score = lookupSimilarity(raw, r); if (score > bestScore) { bestScore = score; best = r; } });
      if (best && bestScore >= 0.85 && norm.length >= 4) {
        return "قريب من «" + best + "» — لو هو، اختاره من الاقتراحات عشان مايتعملش اسم تاني.";
      }
      return "اسم جديد: هيتسجل زي ما كتبته، ومش هيتضاف لقائمة المسؤولين لوحده.";
    }
    function updateRelationsRepHint(id) {
      const field = document.getElementById(id);
      const hint = document.getElementById(id + "Hint");
      if (!field || !hint) return;
      const text = relationsRepHintFor(field.value);
      hint.textContent = text || "";
      hint.hidden = !text;
    }
    /* القاعدة بترفض سطر العلاقات من غير رقم مسؤول: بنضيف الاسم للقائمة
       المرجعية مرة واحدة بنفس آلية لوحة الأدمن، وبنجرب الحفظ تاني. */
    function relationsRepLinkError(error) {
      const text = [error && error.code, error && error.message, error && error.details, error && error.hint].join(" ");
      return /rep_id/i.test(String(text)) && /23502|23503|null value|foreign key|violates/i.test(String(text));
    }
    async function insertRelationsCaseWithRep(row) {
      try {
        return await dbInsert("relations_cases", row);
      } catch (error) {
        const repName = String((row && row.rep_name) || "").trim();
        if (!repName || !relationsRepLinkError(error) || !canWriteLookup("relations_rep")) throw error;
        const spec = lookupSpec("relations_rep", repName);
        const savedRep = await dbInsert(spec.table, spec.row);
        spec.value = repName;
        publishSavedLookup(spec, savedRep);
        addAuditLog("الإدارة", "إضافة مسؤول علاقات من شاشة الاستلام", "-", repName);
        row.rep_id = savedRep.id;
        return await dbInsert("relations_cases", row);
      }
    }

    /* نفس آلية لوحة الأدمن: نفس الجدول، نفس الصلاحية، ونفس سطر المراجعة. */
    function addMistakeToList(value) {
      return new Promise((resolve, reject) => {
        const spec = lookupSpec("mistake", value);
        if (!spec) { reject(new Error("نوع القائمة غير معروف")); return; }
        spec.value = value;
        const key = "mistake:" + value;
        if (pendingLookupCreates.has(key)) { resolve(null); return; }
        pendingLookupCreates.add(key);
        enqueueWrite("إضافة نوع خطأ للقائمة المرجعية", async () => {
          try {
            const saved = await dbInsert(spec.table, spec.row);
            publishSavedLookup(spec, saved);
            addAuditLog("الإدارة", "إضافة عنصر للقائمة", "-", value);
            saveState(); renderAll();
            resolve(saved);
          } catch (error) {
            reject(error);
            throw error;
          } finally { pendingLookupCreates.delete(key); }
        });
      });
    }
    async function importLookupExcel(){
      const importType=document.getElementById("lookupImportType").value;
      if(!canWriteLookup(importType)){showToast("ليس لديك صلاحية استيراد عناصر لهذه القائمة");return;}
      if(typeof XLSX==="undefined"){showToast("تعذر تشغيل قارئ Excel. تحقق من الاتصال ثم أعد المحاولة");return;}
      const file=document.getElementById("lookupExcelFile").files[0], type=document.getElementById("lookupImportType").value;
      if(!file){showToast("اختر ملف Excel أولًا");return;}
      try{
        const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
        const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:""});
        if(!rows.length){showToast("ملف Excel لا يحتوي على بيانات");return;}
        const pending=[], staged=new Set(), results=[];
        const pushResult = function (line, code, value, status) {
          const rec = { line: line, code: String(code || ""), value: String(value || ""), status: status };
          results.push(rec); return rec;
        };
        for (let i=0; i<rows.length; i++) {
          const raw=rows[i], n={}; Object.keys(raw).forEach(k=>n[normalizeHeader(k)]=String(raw[k]).trim());
          const line = i + 2;
          /* v154 — كل صف له سطر نتيجة، حتى الفاضي — مفيش صف يختفي بسكوت */
          const blank = Object.keys(raw).every(function (k) { return String(raw[k] == null ? "" : raw[k]).trim() === ""; });
          if (blank) { pushResult(line, "", "", "صف فاضي"); continue; }
          let spec, key;
          if (type === "branch") {
            const code=n['كود_الفرع']||n['branch_code']||n['code'], name=n['اسم_الفرع']||n['branch_name']||n['name'];
            key = "branch:" + code;
            if (!/^[1-9]\d{0,2}$/.test(String(code||"")) || !name) { pushResult(line, code, name, "كود غير صالح"); continue; }
            /* v155 — المقارنة مع جدول الفروع نفسه مش مع القايمة المضمنة:
               القايمة المضمنة كانت بتمنع استيراد كود موجود فيها باسم مؤقت. */
            const tableRow = lookupAdminList("branch").find(x => String(x.code) === String(code));
            if (tableRow && tableRow.active && String(tableRow.value || "").trim() === String(name).trim()) {
              pushResult(line, code, name, "موجود بالفعل"); continue;
            }
            if (tableRow && !tableRow.active) {
              spec = { table:"branches", restoreId: tableRow.id, restoreItem: tableRow, newName: name, lookupType: "branch", value: name, code: String(code) };
            } else if (tableRow) {
              spec = { table:"branches", renameId: tableRow.id, renameItem: tableRow, lookupType: "branch", value: name, code: String(code) };
            } else {
              spec = { table:"branches", row:{id:uuid(),branch_code:code,branch_name:name,is_active:true}, lookupType: "branch", value: name, code: String(code) };
            }
          } else {
            const value=n['القيمة']||n['value']||n['الاسم']||n['name']||n['الخطأ']||n['mistake'];
            if (!value) { pushResult(line, "", "", "صف فاضي"); continue; }
            spec=lookupSpec(type,value);
            if (!spec) { pushResult(line, "", value, "كود غير صالح"); continue; }
            spec.value=value; key=type+":"+value; spec.lookupType=type;
            /* v155 — القيمة موجودة في الجدول نفسه؟ غير كده بتتضاف. */
            const tableRow = lookupAdminList(type).find(x => x.value === value);
            if (tableRow && tableRow.active) { pushResult(line, "", value, "موجود بالفعل"); continue; }
            if (tableRow) { spec.restoreId = tableRow.id; spec.restoreItem = tableRow; }
          }
          if (staged.has(key) || pendingLookupCreates.has(key)) { pushResult(line, spec.code||"", spec.value||"", "مكرر في الملف"); continue; }
          staged.add(key);
          const rec = pushResult(line, spec.code || "", spec.value || "", spec.restoreId ? "معطّل ورجعناه" : "قيد الحفظ");
          spec.resultRef = rec;
          pending.push({spec,line});
        }
        if (!pending.length) { showImportResults(type, results, file.name); showToast("مفيش صفوف صالحة للاستيراد"); return; }
        showWriteIssue("admin", "");
        staged.forEach(key => pendingLookupCreates.add(key));
        const button=document.getElementById("btnImportLookupExcel"); button.disabled=true;
        enqueueWrite("استيراد Excel", async () => {
          try {
            let confirmed=0; let restored=0; let failures=[];
            const byTable=Object.groupBy ? Object.groupBy(pending,x=>x.spec.table) : pending.reduce((o,x)=>{(o[x.spec.table] ||= []).push(x);return o;},{});
            for (const [table, batch] of Object.entries(byTable)) {
              const renames = batch.filter(x => x.spec.renameId);
              const inserts = batch.filter(x => !x.spec.restoreId && !x.spec.renameId);
              const restores = batch.filter(x => x.spec.restoreId);
              for (const x of renames) {
                try {
                  await dbUpdate(table, x.spec.renameId, { branch_name: x.spec.value, updated_at: nowIso() });
                  if (x.spec.renameItem) x.spec.renameItem.value = x.spec.value;
                  const live = (BRANCHES || []).find(function (b) { return String(b.code) === String(x.spec.code); });
                  if (live) live.name = x.spec.value;
                  if (x.spec.resultRef) x.spec.resultRef.status = "تم";
                  confirmed++;
                } catch (error) { failures.push(pgErrorText(error)); if (x.spec.resultRef) x.spec.resultRef.status = "فشل الحفظ"; }
              }
              if (inserts.length) {
              try {
                // Returns one confirmed ID per submitted row, in the response order.
                const saved=await dbInsertMany(table,inserts.map(x=>x.spec.row));
                inserts.forEach((x,i)=>{
                  publishSavedLookup(x.spec,saved[i]);
                  lookupAdminList(x.spec.lookupType).push({ id: (saved[i]&&saved[i].id) || x.spec.row.id, value: x.spec.value, code: x.spec.code || "", active: true });
                  if (x.spec.resultRef) x.spec.resultRef.status = "تم";
                });
                confirmed+=saved.length;
              } catch (error) { failures.push(pgErrorText(error)); inserts.forEach(x=>{ if (x.spec.resultRef) x.spec.resultRef.status = "فشل الحفظ"; }); }
              }
              for (const x of restores) {
                try {
                  const patch = { is_active: true, updated_at: nowIso() };
                  if (table === "branches" && x.spec.newName) patch.branch_name = x.spec.newName;
                  await dbUpdate(table, x.spec.restoreId, patch);
                  if (x.spec.restoreItem) {
                    x.spec.restoreItem.active = true;
                    if (table === "branches" && x.spec.newName) x.spec.restoreItem.value = x.spec.newName;
                    applyLookupActiveLocally(x.spec.lookupType, x.spec.restoreItem);
                  }
                  restored++;
                } catch (error) { failures.push(pgErrorText(error)); if (x.spec.resultRef) x.spec.resultRef.status = "فشل الحفظ"; }
              }
            }
            if (confirmed || restored) addAuditLog("الإدارة",`استيراد Excel: ${confirmed} سجل` + (restored ? ` + ${restored} مُرجّع` : ""),"-",file.name);
            saveState(); renderAll();
            showImportResults(type, results, file.name);
            const rejectedCount = results.filter(function (r) { return r.status !== "تم" && r.status !== "معطّل ورجعناه"; }).length;
            const note=`اتأكد حفظ ${confirmed} سجل` + (restored ? `، ورجّعنا ${restored} عنصر كان معطّل` : "") + (rejectedCount ? `، وتخطينا ${rejectedCount} صف — التفاصيل في «نتيجة الاستيراد» تحت` : "");
            if (failures.length) {
              const problem = new Error("تعذر تأكيد بقية الاستيراد. حدّث القوائم قبل التكرار. " + failures[0]);
              showWriteIssue("admin", writeIssueText("استيراد Excel", problem));
              reportDbError(note, problem);
            }
            else showToast(note);
          } finally { button.disabled=false; staged.forEach(key=>pendingLookupCreates.delete(key)); }
        });
      }catch(e){showToast("تعذر قراءة ملف Excel. استخدم النموذج المخصص دون تغيير أسماء الأعمدة");}
    }


    /* v154 — نتيجة الاستيراد صف صف، بتفضل على الشاشة لحد ما تتقفل */
    let lastImportResult = null;
    const IMPORT_STATUS_CLASS = { "تم": "b-green", "معطّل ورجعناه": "b-blue", "موجود بالفعل": "b-amber", "مكرر في الملف": "b-amber", "كود غير صالح": "b-red", "صف فاضي": "b-gray", "فشل الحفظ": "b-red" };
    function renderImportResults() {
      const card = document.getElementById("importResultCard");
      const body = document.getElementById("importResultBody");
      const note = document.getElementById("importResultNote");
      if (!card || !body) return;
      if (!lastImportResult) { card.style.display = "none"; return; }
      const r = lastImportResult;
      card.style.display = "";
      const counts = {};
      r.rows.forEach(function (x) { counts[x.status] = (counts[x.status] || 0) + 1; });
      if (note) note.textContent = "الملف: " + r.file + " · القائمة: " + (LOOKUP_LABELS[r.type] || r.type) + " · " +
        Object.keys(counts).map(function (k) { return k + ": " + counts[k]; }).join(" · ");
      body.innerHTML = r.rows.map(function (x) {
        const cls = IMPORT_STATUS_CLASS[x.status] || "b-gray";
        return `<tr><td>${x.line}</td><td>${escapeHtml(x.code || "-")}</td><td>${escapeHtml(x.value || "-")}</td><td><span class="badge ${cls}">${escapeHtml(x.status)}</span></td></tr>`;
      }).join("") || `<tr><td colspan="4" style="text-align:center;color:var(--muted);">مفيش صفوف في الملف</td></tr>`;
    }
    function showImportResults(type, rows, fileName) {
      lastImportResult = { type: type, file: fileName || "-", rows: rows || [], at: nowFormatted() };
      renderImportResults();
    }
    window.closeImportResults = function () {
      lastImportResult = null;
      renderImportResults();
    };
    window.copyImportResults = function () {
      if (!lastImportResult) { showToast("مفيش نتيجة استيراد على الشاشة"); return; }
      const lines = ["صف الشيت\tالكود\tالقيمة\tالنتيجة"];
      lastImportResult.rows.forEach(function (x) {
        lines.push([x.line, x.code || "-", x.value || "-", x.status].join("\t"));
      });
      const text = "نتيجة استيراد " + lastImportResult.file + " — " + (LOOKUP_LABELS[lastImportResult.type] || lastImportResult.type) + "\n" + lines.join("\n");
      const done = function () { showToast("اتنسخت نتيجة الاستيراد"); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopyImport(text, done); });
          return;
        }
      } catch (e) {}
      fallbackCopyImport(text, done);
    };
    function fallbackCopyImport(text, done) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.focus(); ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) done(); else showToast("مش قادر أنسخ — حدد النص من اللوحة وانسخه");
      } catch (e) { showToast("مش قادر أنسخ — حدد النص من اللوحة وانسخه"); }
    }

    /* v153 — تعطيل/تفعيل عنصر في القوائم المرجعية (تعطيل ناعم: is_active=false) */
    const LOOKUP_TABLES = { branch: "branches", mistake: "error_catalog", relations_rep: "relations_reps", contract: "contracts", authority: "exception_authorities" };
    const LOOKUP_LABELS = { branch: "الفرع", mistake: "نوع الخطأ", relations_rep: "مسؤول العلاقات", contract: "الشركة", authority: "مانح الاستثناء" };
    const LOOKUP_IDMAP = { mistake: "mistakes", relations_rep: "relationsReps", contract: "contracts", authority: "authorities" };
    function lookupAdminList(type) {
      return (state.lookupAdmin && state.lookupAdmin[type]) || [];
    }
    function renderLookupAdmin() {
      const body = document.getElementById("lookupAdminBody");
      if (!body) return;
      const type = (document.getElementById("lookupManageType") || {}).value || "branch";
      const showDisabled = Boolean((document.getElementById("lookupShowDisabled") || {}).checked);
      const rows = lookupAdminList(type)
        .filter(function (x) { return showDisabled || x.active; })
        .slice()
        .sort(function (a, b) {
          const ac = String(a.code || ""), bc = String(b.code || "");
          if (ac !== bc) return ac.localeCompare(bc, "en", { numeric: true });
          return String(a.value || "").localeCompare(String(b.value || ""), "ar");
        });
      body.innerHTML = rows.map(function (x) {
        const badge = x.active ? '<span class="badge b-green">مفعّل</span>' : '<span class="badge b-gray">معطّل</span>';
        const toggle = x.active
          ? `<button type="button" class="btn-warning" style="padding:4px 10px;font-size:11px;" data-onclick="toggleLookupActive('${type}','${escapeHtml(String(x.id))}',false)">تعطيل</button>`
          : `<button type="button" class="btn-accent" style="padding:4px 10px;font-size:11px;" data-onclick="toggleLookupActive('${type}','${escapeHtml(String(x.id))}',true)">تفعيل</button>`;
        const del = `<button type="button" class="btn-danger" style="padding:4px 10px;font-size:11px;margin-right:6px;" data-onclick="deleteLookupItem('${type}','${escapeHtml(String(x.id))}')">حذف</button>`;
        return `<tr><td>${escapeHtml(x.value || "-")}</td><td>${escapeHtml(x.code || "-")}</td><td>${badge}</td><td>${del}${toggle}</td></tr>`;
      }).join("") || `<tr><td colspan="4" style="text-align:center;color:var(--muted);">${showDisabled ? "مفيش عناصر في القائمة دي" : "مفيش عناصر مفعّلة — شوف «إظهار المعطّلة»"}</td></tr>`;
    }
    window.renderLookupAdmin = renderLookupAdmin;

    function syncParserBranches() {
      try {
        if (window.AlfaCodes && typeof window.AlfaCodes.setBranches === "function") {
          window.AlfaCodes.setBranches((BRANCHES || []).map(function (b) { return { code: b.code, name: b.name }; }));
        }
      } catch (e) { /* المحرّك مش محمّل: الشاشة بتقرا من BRANCHES على طول */ }
    }

    function applyLookupActiveLocally(type, item) {
      if (type === "branch") {
        const code = String(item.code);
        if (item.active) {
          if (!BRANCHES.some(function (b) { return String(b.code) === code; })) BRANCHES.push({ code: code, name: item.value, id: item.id });
        } else {
          BRANCHES = BRANCHES.filter(function (b) { return String(b.code) !== code; });
        }
        state.branches = BRANCHES.map(function (b) { return { code: b.code, name: b.name }; });
        syncParserBranches();
        return;
      }
      const idMap = LOOKUP_IDMAP[type];
      if (!idMap) return;
      const arr = state.lookups[idMap] || (state.lookups[idMap] = []);
      if (item.active) {
        if (arr.indexOf(item.value) === -1) arr.push(item.value);
        lookupIds[idMap][item.value] = item.id;
      } else {
        state.lookups[idMap] = arr.filter(function (v) { return v !== item.value; });
        delete lookupIds[idMap][item.value];
      }
    }

    /* v153 — حذف نهائي: بس للعنصر اللي مفيش حاجة بتشاور عليه. أي ارتباط = رفض
       برسالة بتقول إيه اللي بيستخدمه ونوجّهه للتعطيل. */
    function lookupReferences(type, item) {
      const code = String(item.code || "");
      const value = String(item.value || "");
      const T = { transfers: state.transfers || [], errors: state.errors || [], rels: state.relationsCases || [],
        exc: state.exceptions || [], dis: state.dispatches || [], life: state.lifecycle || [] };
      const same = function (a, b) { return String(a == null ? "" : a).trim() === String(b == null ? "" : b).trim(); };
      const parts = [];
      const add = function (label, n) { if (n) parts.push(n + " " + label); };
      if (type === "branch") {
        add("تحويل مسجل", T.transfers.filter(function (t) { return same(t.branchCode, code) || same(t.branchName, value); }).length);
        add("سطر في سجل الأخطاء", T.errors.filter(function (e) { return same(e.branchCode, code) || same(e.branch, value); }).length);
        add("ملف علاقات", T.rels.filter(function (r) { return same(r.branchCode, code) || same(r.branchName, value); }).length);
        add("حركة في تاريخ الكود", T.life.filter(function (e) { return same(e.branchCode, code) || same(e.branchName, value); }).length);
        add("سطر إنزال", T.dis.filter(function (d) { return same(d.originalBranchCode, code) || same(d.targetBranchCode, code) || same(d.originalBranchName, value) || same(d.targetBranchName, value); }).length);
      } else if (type === "contract") {
        add("تحويل مسجل", T.transfers.filter(function (t) { return same(t.contract, value) || same(t.contractId, item.id); }).length);
        add("سطر في سجل الأخطاء", T.errors.filter(function (e) { return same(e.contract, value) || same(e.contractId, item.id); }).length);
      } else if (type === "relations_rep") {
        add("ملف علاقات", T.rels.filter(function (r) { return same(r.repName, value) || same(r.repId, item.id); }).length);
        add("تحويل مسجل", T.transfers.filter(function (t) { return same(t.relationsRepName, value); }).length);
      } else if (type === "mistake") {
        add("سطر في سجل الأخطاء", T.errors.filter(function (e) { return same(e.mistake, value) || same(e.errorCatalogId, item.id); }).length);
      } else if (type === "authority") {
        add("استثناء مسجل", T.exc.filter(function (x) { return same(x.grantedBy, value); }).length);
      }
      return parts;
    }

    window.deleteLookupItem = function (type, id) {
      const table = LOOKUP_TABLES[type];
      if (!table) { showToast("نوع قائمة غير معروف"); return; }
      if (!isActiveAdmin()) { showToast("حذف عناصر القوائم متاح لمدير النظام النشط فقط."); return; }
      const item = lookupAdminList(type).find(function (x) { return sameId(x.id, id); });
      if (!item) { showToast("مش لاقي العنصر ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      const what = LOOKUP_LABELS[type] + " «" + item.value + "»" + (item.code ? " (" + item.code + ")" : "");
      const refs = lookupReferences(type, item);
      if (refs.length) {
        showToast("مينفعش يتحذف " + what + ": عليه " + refs.join(" و") + ". استخدم «تعطيل» — هيختفي من الاختيارات والسجلات القديمة بتفضل باسمه.");
        return;
      }
      if (!window.confirm("تحذف " + what + " نهائيًا؟ مفيش حاجة بتستخدمه، والحذف مش بيترجع (لو عايز ترجّعه بعدين استخدم «تعطيل» بدل الحذف).")) return;
      enqueueWrite("حذف " + what, async () => {
        try {
          await dbDeleteWhere(table, "id", [item.id]);
        } catch (error) {
          showWriteIssue("admin", writeIssueText("حذف " + what, error));
          return;
        }
        const list = state.lookupAdmin[type] || [];
        const at = list.findIndex(function (x) { return sameId(x.id, item.id); });
        if (at >= 0) list.splice(at, 1);
        item.active = false;
        applyLookupActiveLocally(type, item);
        addAuditLog("الإدارة", "حذف عنصر من القائمة", item.code || "-", item.value);
        saveState(); renderAll();
        showToast("تم حذف " + item.value + " من القائمة");
      });
    };

    window.toggleLookupActive = function (type, id, nextActive) {
      const table = LOOKUP_TABLES[type];
      if (!table) { showToast("نوع قائمة غير معروف"); return; }
      if (!isActiveAdmin()) { showToast("تعطيل أو تفعيل عناصر القوائم متاح لمدير النظام النشط فقط."); return; }
      const item = lookupAdminList(type).find(function (x) { return sameId(x.id, id); });
      if (!item) { showToast("مش لاقي العنصر ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      const what = LOOKUP_LABELS[type] + " «" + item.value + "»" + (item.code ? " (" + item.code + ")" : "");
      const question = nextActive
        ? "ترجّع " + what + " للقوائم المفعّلة؟"
        : "تعطّل " + what + "؟ هيختفي من كل الاختيارات، والسجلات القديمة اللي عليه بتفضل باسمه.";
      if (!window.confirm(question)) return;
      const now = nowIso();
      enqueueWrite((nextActive ? "تفعيل " : "تعطيل ") + what, async () => {
        try {
          await dbUpdate(table, item.id, { is_active: Boolean(nextActive), updated_at: now });
        } catch (error) {
          showWriteIssue("admin", writeIssueText((nextActive ? "تفعيل " : "تعطيل ") + what, error));
          return;
        }
        item.active = Boolean(nextActive);
        applyLookupActiveLocally(type, item);
        addAuditLog("الإدارة", nextActive ? "تفعيل عنصر من القائمة" : "تعطيل عنصر من القائمة", item.code || "-", item.value);
        saveState(); renderAll();
        showToast((nextActive ? "تم تفعيل " : "تم تعطيل ") + item.value);
      });
    };

    let cleanupSelection = [];
    let cleanupExported = false;
    /* v66 — النسخة الاحتياطية الكاملة اللي اتحملت في الجلسة دي. الحذف ما يبدأش من غيرها.
       العلم بيرجع فاضي مع إعادة تحميل الصفحة، فالشرط بيتحقق في كل جلسة عمل. */
    let sessionBackupTakenAt = null;
    function cleanupBackupNoteText() {
      return sessionBackupTakenAt
        ? "نسخة احتياطية كاملة اتحملت في الجلسة دي (" + formatTimestamp(sessionBackupTakenAt.toISOString()) + "). التنظيف مسموح."
        : "مفيش نسخة احتياطية كاملة في الجلسة دي. نزّل نسخة من صفحة «النسخ الاحتياطي» قبل التنظيف — الحذف مش هيشتغل قبلها.";
    }
    function renderCleanupBackupNote() {
      const el = document.getElementById("cleanupBackupNote");
      if (!el) return;
      el.textContent = cleanupBackupNoteText();
      el.style.color = sessionBackupTakenAt ? "var(--muted)" : "var(--warning)";
    }
    let selectedRestoreBackup = null;

    function getStateBytes() { return new Blob([JSON.stringify(state)]).size; }

    /* ============================================================
       v28 — إحصائيات المساحة الحقيقية من قاعدة البيانات
       تُقرأ من الدالة app_storage_stats عبر sb.rpc عند فتح تبويب
       المساحة أو بالضغط على «تحديث الأرقام» فقط، وليست مع كل رسم.
       إذا فشلت الدالة أو لم تكن موجودة (قاعدة أقدم أو مستخدم غير
       مدير) نعرض تقديرًا من بيانات الجلسة ونقول بوضوح إنه تقديري.
       ============================================================ */
    let storageStats = null;
    let storageStatsAt = null;
    let storageStatsLoading = false;

    /* حدود الخطة المعروضة في لوحة Supabase */
    const PLAN_LIMITS = {
      databaseBytes: 500 * 1024 * 1024,
      storageBytes: 1024 * 1024 * 1024,
      monthlyActiveUsers: 50000
    };

    const PLAN_BYTE_UNITS = [
      { label: "جيجابايت", size: 1024 * 1024 * 1024 },
      { label: "ميجابايت", size: 1024 * 1024 },
      { label: "كيلوبايت", size: 1024 },
      { label: "بايت", size: 1 }
    ];

    function planNumber(value) {
      const n = Math.round((Number(value) || 0) * 100) / 100;
      return String(n);
    }

    /* رقم مختصر + وحدة واحدة مشتركة، مثل: "30 / 500 ميجابايت" */
    function planBytesUsedLimit(used, limit) {
      const lim = Number(limit) || 0;
      const unit = PLAN_BYTE_UNITS.find(function (u) { return lim >= u.size; }) || PLAN_BYTE_UNITS[PLAN_BYTE_UNITS.length - 1];
      return planNumber((Number(used) || 0) / unit.size) + " / " + planNumber(lim / unit.size) + " " + unit.label;
    }

    function planBytesRemaining(used, limit) {
      const lim = Number(limit) || 0;
      const unit = PLAN_BYTE_UNITS.find(function (u) { return lim >= u.size; }) || PLAN_BYTE_UNITS[PLAN_BYTE_UNITS.length - 1];
      const remaining = Math.max(0, lim - (Number(used) || 0));
      return "المتبقي " + planNumber(remaining / unit.size) + " " + unit.label;
    }

    function planPercent(used, limit) {
      const lim = Number(limit) || 0;
      if (lim <= 0) return 0;
      return Math.max(0, ((Number(used) || 0) / lim) * 100);
    }

    function planLevel(pct) {
      if (pct >= 90) return "danger";
      if (pct >= 75) return "warn";
      return "neutral";
    }

    const PLAN_LEVEL_COLORS = { neutral: "#0f4c81", warn: "#d97706", danger: "#dc2626" };

    function renderPlanRow(id, usedText, remainingText, pct) {
      const row = document.getElementById("planRow_" + id);
      if (!row) return;
      row.style.display = "";
      setStorageText("planUsed_" + id, usedText);
      setStorageText("planRemaining_" + id, remainingText);
      setStorageText("planPct_" + id, pct.toFixed(1) + "%");
      const bar = document.getElementById("planBar_" + id);
      if (bar) {
        const level = planLevel(pct);
        bar.style.width = Math.min(100, pct).toFixed(1) + "%";
        bar.style.background = PLAN_LEVEL_COLORS[level];
        bar.dataset.level = level;
      }
    }

    /* سعة التحويلات المتبقية: متوسط حجم التحويل مقابل المساحة المتبقية في الخطة */
    const PLAN_FALLBACK_AVG_BYTES = 800;

    function renderPlanCapacity(stats) {
      const dbUsed = Number(stats.databaseBytes) || 0;
      const remaining = Math.max(0, PLAN_LIMITS.databaseBytes - dbUsed);
      const rawAvg = stats.avgBytesPerTransfer;
      const measured = rawAvg != null && isFinite(Number(rawAvg)) && Number(rawAvg) > 0;
      const avg = measured ? Number(rawAvg) : PLAN_FALLBACK_AVG_BYTES;
      const capacity = Math.floor(remaining / avg);

      const avgEl = document.getElementById("planAvgLine");
      if (avgEl) {
        avgEl.textContent = "متوسط التحويل الواحد: " + formatBytesAr(avg) +
          (measured ? " (مقاس من بياناتك)" : " (تقديري لحد ما البيانات تكتر)");
      }
      const capEl = document.getElementById("planCapacityLine");
      if (capEl) capEl.textContent = "المتبقي يكفي حوالي " + capacity.toLocaleString("en-US") + " تحويل";

      const countEl = document.getElementById("planCountLine");
      const count = stats.transfersCount;
      if (countEl) {
        if (count == null || isNaN(Number(count))) {
          countEl.style.display = "none";
        } else {
          countEl.style.display = "";
          countEl.textContent = "عدد التحويلات المسجلة: " + Number(count).toLocaleString("en-US");
        }
      }
    }

    function renderPlanUsage(stats) {
      const card = document.getElementById("planUsageCard");
      if (!card) return;
      card.style.display = "";

      const dbUsed = Number(stats.databaseBytes) || 0;
      renderPlanRow("db",
        planBytesUsedLimit(dbUsed, PLAN_LIMITS.databaseBytes),
        planBytesRemaining(dbUsed, PLAN_LIMITS.databaseBytes),
        planPercent(dbUsed, PLAN_LIMITS.databaseBytes));

      const fileUsed = Number(stats.storageBytes) || 0;
      renderPlanRow("files",
        planBytesUsedLimit(fileUsed, PLAN_LIMITS.storageBytes),
        planBytesRemaining(fileUsed, PLAN_LIMITS.storageBytes),
        planPercent(fileUsed, PLAN_LIMITS.storageBytes));

      /* المستخدمون النشطون: يظهر الصف فقط إذا أعادت الدالة الرقم (قاعدة أحدث) */
      const mauRow = document.getElementById("planRow_mau");
      const mau = stats.monthlyActiveUsers;
      if (mauRow && (mau == null || isNaN(Number(mau)))) {
        mauRow.style.display = "none";
      } else if (mauRow) {
        const used = Number(mau) || 0;
        const limit = PLAN_LIMITS.monthlyActiveUsers;
        renderPlanRow("mau",
          used.toLocaleString("en-US") + " / " + limit.toLocaleString("en-US"),
          "المتبقي " + Math.max(0, limit - used).toLocaleString("en-US") + " مستخدم",
          planPercent(used, limit));
      }

      renderPlanCapacity(stats);
    }

    function hidePlanUsage() {
      const card = document.getElementById("planUsageCard");
      if (card) card.style.display = "none";
    }

    /* تنسيق الأحجام بالعربية: بايت / كيلوبايت / ميجابايت / جيجابايت */
    function formatBytesAr(bytes) {
      if (bytes == null || bytes === "") return "-";
      const n = Number(bytes);
      if (!isFinite(n) || n < 0) return "-";
      if (n < 1024) return Math.round(n) + " بايت";
      if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " كيلوبايت";
      if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + " ميجابايت";
      return (n / (1024 * 1024 * 1024)).toFixed(2) + " جيجابايت";
    }

    function setStorageText(id, value) {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    }

    function renderStorageStats() {
      const stats = storageStats || { databaseBytes: 0, storageBytes: 0, tables: [] };
      const tables = (stats.tables || []).slice().sort(function (a, b) {
        return (Number(b && b.total_bytes) || 0) - (Number(a && a.total_bytes) || 0);
      });
      const totalRows = tables.reduce(function (acc, t) { return acc + (Number(t && t.est_rows) || 0); }, 0);

      setStorageText("storageDbText", formatBytesAr(stats.databaseBytes));
      setStorageText("storageFilesText", formatBytesAr(stats.storageBytes));
      setStorageText("storageTablesCountText", String(tables.length));
      setStorageText("storageRecordsText", totalRows.toLocaleString("en-US"));

      const realRow = document.getElementById("storageRealRow");
      const estimateRow = document.getElementById("storageEstimateRow");
      const tablesCard = document.getElementById("storageTablesCard");
      if (realRow) realRow.style.display = "";
      if (estimateRow) estimateRow.style.display = "none";
      if (tablesCard) tablesCard.style.display = "";

      const body = document.getElementById("storageTablesBody");
      if (body) {
        const shown = tables.slice(0, 20);
        const rowsHtml = shown.map(function (t) {
          const rowCount = t && t.est_rows != null ? Number(t.est_rows).toLocaleString("en-US") : "-";
          return "<tr><td>" + escapeHtml((t && t.name) || "-") + "</td>" +
            "<td>" + formatBytesAr(t && t.total_bytes) + "</td>" +
            "<td>" + formatBytesAr(t && t.table_bytes) + "</td>" +
            "<td>" + rowCount + "</td></tr>";
        }).join("");
        const rest = tables.length - shown.length;
        body.innerHTML = rowsHtml
          ? rowsHtml + (rest > 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--muted);">و ' + rest + ' جدولًا آخر بحجم أصغر</td></tr>' : "")
          : '<tr><td colspan="4" style="text-align:center;color:var(--muted);">لا توجد بيانات جداول في استجابة قاعدة البيانات</td></tr>';
      }

      renderPlanUsage(stats);

      setStorageText("storageSourceNote", "أرقام حقيقية من قاعدة البيانات (app_storage_stats) — آخر تحديث: " +
        (storageStatsAt ? formatTimestamp(storageStatsAt.toISOString()) : "-"));
    }

    async function renderStorageEstimate(reason) {
      const used = getStateBytes();
      let quota = 5 * 1024 * 1024;
      try {
        if (navigator.storage && navigator.storage.estimate) {
          const est = await navigator.storage.estimate();
          if (est && est.quota) quota = est.quota;
        }
      } catch (e) {}
      const remaining = Math.max(0, quota - used);
      const pct = Math.min(100, (used / quota) * 100);
      const total = (state.transfers?.length || 0) + (state.errors?.length || 0) + (state.relationsCases?.length || 0) +
        (state.dispatches?.length || 0) + (state.lifecycle?.length || 0) + (state.auditLogs?.length || 0) +
        (state.archivedItems?.length || 0);

      setStorageText("storageUsedText", formatBytesAr(used));
      setStorageText("storageRemainingText", formatBytesAr(remaining));
      setStorageText("storagePercentText", pct.toFixed(2) + "%");
      setStorageText("storageRecordsEstimateText", String(total));

      hidePlanUsage();
      const realRow = document.getElementById("storageRealRow");
      const estimateRow = document.getElementById("storageEstimateRow");
      const tablesCard = document.getElementById("storageTablesCard");
      if (realRow) realRow.style.display = "none";
      if (estimateRow) estimateRow.style.display = "";
      if (tablesCard) tablesCard.style.display = "none";

      const bar = document.getElementById("storageProgressBar");
      if (bar) {
        bar.style.width = pct + "%";
        bar.style.background = pct >= 85 ? "#dc2626" : pct >= 70 ? "#f59e0b" : "#16a34a";
      }

      setStorageText("storageSourceNote", "تعذر قراءة إحصائيات قاعدة البيانات — الأرقام المعروضة تقديرية من بيانات الجلسة الحالية وليست من الخادم." +
        (reason ? " السبب: " + reason : ""));
    }

    async function loadStorageStats() {
      if (storageStatsLoading) return;
      storageStatsLoading = true;
      setStorageText("storageSourceNote", "جارٍ قراءة إحصائيات المساحة من قاعدة البيانات...");
      try {
        if (!sb || typeof sb.rpc !== "function") throw new Error("دالة إحصائيات المساحة غير متاحة في هذه النسخة");
        const res = await sb.rpc("app_storage_stats");
        if (res && res.error) throw res.error;
        let payload = res ? res.data : null;
        if (Array.isArray(payload)) payload = payload[0];
        if (!payload || typeof payload !== "object") throw new Error("استجابة غير متوقعة من app_storage_stats");
        storageStats = {
          databaseBytes: Number(payload.database_bytes) || 0,
          storageBytes: Number(payload.storage_bytes) || 0,
          monthlyActiveUsers: payload.monthly_active_users == null ? null : Number(payload.monthly_active_users),
          transfersCount: payload.transfers_count == null ? null : Number(payload.transfers_count),
          avgBytesPerTransfer: payload.avg_bytes_per_transfer == null ? null : Number(payload.avg_bytes_per_transfer),
          tables: Array.isArray(payload.tables) ? payload.tables : []
        };
        storageStatsAt = new Date();
        renderStorageStats();
      } catch (e) {
        storageStats = null;
        storageStatsAt = null;
        const msg = (e && e.message) || "";
        const reason = (e && e.code === "42501") || /permission denied|not allowed/i.test(msg)
          ? "صلاحية غير كافية لقراءة الإحصائيات"
          : pgErrorText(e);
        await renderStorageEstimate(reason);
      } finally {
        storageStatsLoading = false;
      }
    }
    function downloadFullBackup() {
      if (!requirePerm("admin.backup_download")) return;
      const payload={app:"TransferManagement",version:1,createdAt:new Date().toISOString(),state};
      downloadFileBlob(`transfer_system_full_backup_${todayCairoStr()}.json`,JSON.stringify(payload,null,2),"application/json;charset=utf-8");
      sessionBackupTakenAt = new Date(); renderCleanupBackupNote();
      addAuditLog("النسخ الاحتياطي","تحميل نسخة احتياطية كاملة","-","-"); saveState(); showToast("تم تحميل النسخة الاحتياطية الكاملة");
    }
    async function chooseRestoreBackup(file) {
      selectedRestoreBackup=null; const info=document.getElementById("backupFileInfo");
      if(!file){if(info)info.textContent="لم يتم اختيار ملف استرداد.";return;}
      try { const data=JSON.parse(await file.text()); if(data?.app!=="TransferManagement"||!data?.state||!Array.isArray(data.state.transfers)||!Array.isArray(data.state.users)) throw new Error(); selectedRestoreBackup=data; if(info)info.textContent=`تم اختيار: ${file.name} - تاريخ النسخة: ${data.createdAt||"غير مسجل"}`; }
      catch(e){if(info)info.textContent="الملف غير صالح أو ليس نسخة احتياطية من البرنامج.";showToast("ملف النسخة الاحتياطية غير صالح");}
    }
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    function buildRestorePayload(backup) {
      const idMap = {};
      const actor = getCurrentUser();
      const actorId = actor && actor.id && UUID_RE.test(String(actor.id)) ? actor.id : null;
      const now = nowIso();
      const toId = function (id) {
        const s = String(id == null ? "" : id);
        if (!s) return uuid();
        if (UUID_RE.test(s)) return s;
        if (!idMap[s]) idMap[s] = uuid();
        return idMap[s];
      };
      const backupTransfers = (backup.transfers || []).filter(function (t) { return t && t.id; });
      const knownTransferIds = {};
      backupTransfers.forEach(function (t) { knownTransferIds[String(t.id)] = true; });
      const mapTransferId = function (id) {
        const s = String(id == null ? "" : id);
        return s && knownTransferIds[s] ? toId(s) : null;
      };

      const payload = {
        transfers: [], transfer_errors: [], relations_cases: [], transfer_exceptions: [],
        branch_dispatches: [], transfer_lifecycle_events: [], audit_logs: [],
        lookups: [], branches: []
      };

      backupTransfers.forEach(function (t) {
        const period = backupBarcodePeriod(t, t.barcode);
        if (!period) throw new Error("تعذّر تأكيد سنة وشهر أحد أكواد النسخة من بياناته المحفوظة. لم يبدأ الاسترداد. الكود: " + String(t.barcode || "غير مسجّل"));
        payload.transfers.push({
          id: toId(t.id),
          barcode_full: t.barcode || null,
          entry_method: t.method || null,
          branch_code: t.branchCode == null ? null : String(t.branchCode),
          branch_name: t.branchName || null,
          code_year: period.year,
          code_month: period.month,
          sequence_no: t.seq || null,
          status: t.status || null,
          received_by: t.receivedBy && UUID_RE.test(String(t.receivedBy)) ? String(t.receivedBy) : null,
          received_at: t.createdAt || null,
          updated_by: actorId,
          updated_at: now,
          is_archived: Boolean(t.archived),
          archive_reason: t.archiveReason || null,
          cancel_reason: t.cancelReason || null
        });
      });

      (backup.errors || []).forEach(function (e) {
        if (!e || !e.id) return;
        payload.transfer_errors.push({
          id: toId(e.id),
          transfer_id: mapTransferId(e.transferId),
          is_manual_entry: !e.transferId,
          branch_code: e.branchCode == null ? null : String(e.branchCode),
          branch: e.branch || null,
          acc_n: e.accN || null,
          patient_name: e.patientName || "",
          contract: e.contract || null,
          mistake: e.mistake || null,
          notes: e.notes || null,
          is_resolved: Boolean(e.resolved),
          created_by: e.createdBy && UUID_RE.test(String(e.createdBy)) ? String(e.createdBy) : null,
          created_at: e.createdAt || null,
          updated_by: actorId,
          updated_at: now,
          is_archived: Boolean(e.archived),
          archive_reason: e.archiveReason || null
        });
      });

      (backup.relationsCases || []).forEach(function (r) {
        if (!r || !r.id) return;
        payload.relations_cases.push({
          id: toId(r.id),
          transfer_id: mapTransferId(r.transferId),
          barcode_full: r.barcode || null,
          branch_name: r.branchName || null,
          rep_name: r.repName || null,
          follow_up_notes: r.notes || null,
          case_status: r.status || "pending",
          opened_by: r.openedBy && UUID_RE.test(String(r.openedBy)) ? String(r.openedBy) : null,
          opened_at: r.createdAt || null,
          updated_by: actorId,
          updated_at: now,
          is_archived: Boolean(r.archived),
          archive_reason: r.archiveReason || null
        });
      });

      (backup.exceptions || []).forEach(function (x) {
        if (!x || !x.id) return;
        payload.transfer_exceptions.push({
          id: toId(x.id),
          transfer_id: mapTransferId(x.transferId),
          barcode_full: x.barcode || null,
          branch_name: x.branchName || null,
          granted_by_name: x.grantedBy || null,
          internal_responsible_name: x.internalResp || null,
          exception_notes: x.notes || null,
          approved_by: x.approvedBy && UUID_RE.test(String(x.approvedBy)) ? String(x.approvedBy) : null,
          approved_at: x.createdAt || null,
          updated_by: actorId,
          updated_at: now,
          is_archived: Boolean(x.archived),
          archive_reason: x.archiveReason || null
        });
      });

      (backup.dispatches || []).forEach(function (d) {
        if (!d || !d.id) return;
        payload.branch_dispatches.push({
          id: toId(d.id),
          transfer_id: mapTransferId(d.transferId),
          barcode_full: d.barcode || null,
          original_branch_code: d.originalBranchCode == null ? null : String(d.originalBranchCode),
          original_branch_name: d.originalBranchName || null,
          target_branch_code: d.targetBranchCode == null ? null : String(d.targetBranchCode),
          target_branch_name: d.targetBranchName || null,
          branch_was_modified: String(d.originalBranchCode) !== String(d.targetBranchCode),
          dispatched_by: d.dispatchedBy && UUID_RE.test(String(d.dispatchedBy)) ? String(d.dispatchedBy) : null,
          dispatched_at: d.createdAt || null,
          notes: d.notes || null,
          is_archived: Boolean(d.archived),
          archive_reason: d.archiveReason || null,
          updated_by: actorId,
          updated_at: now
        });
      });

      (backup.lifecycle || []).forEach(function (ev) {
        if (!ev || !ev.id) return;
        payload.transfer_lifecycle_events.push({
          id: toId(ev.id),
          barcode_full: ev.barcode || null,
          transfer_id: mapTransferId(ev.transferId),
          event_type: ev.type || null,
          event_title_ar: ev.title || null,
          event_details: ev.details || null,
          branch_name: ev.branchName || null,
          actor_name: ev.actorName || null,
          occurred_at: ev.createdAt || null
        });
      });

      (backup.auditLogs || []).forEach(function (l) {
        if (!l || !l.id) return;
        payload.audit_logs.push({
          id: toId(l.id),
          entity_type: l.screen || null,
          entity_id: l.barcode || null,
          action: l.actionTitle || null,
          new_data: {
            actor_name: l.actorName || "",
            actor_role: l.actorRole || "",
            screen: l.screen || "",
            barcode: l.barcode || "-",
            branch_name: l.branchName || "-",
            at: l.at || ""
          },
          actor_id: l.actorId && UUID_RE.test(String(l.actorId)) ? String(l.actorId) : null,
          created_at: l.createdAt || null
        });
      });

      const existingBranchCodes = BRANCHES.map(function (b) { return String(b.code); });
      (backup.branches || []).forEach(function (b) {
        if (!b || b.code == null || !b.name) return;
        if (existingBranchCodes.indexOf(String(b.code)) >= 0) return;
        existingBranchCodes.push(String(b.code));
        payload.branches.push({ id: uuid(), branch_code: String(b.code), branch_name: b.name, is_active: true });
      });

      const lookups = backup.lookups || {};
      const addLookups = function (type, list, existing) {
        (list || []).forEach(function (v) {
          const val = String(v == null ? "" : v).trim();
          if (!val || existing[val]) return;
          existing[val] = true;
          const spec = lookupSpec(type, val);
          if (spec) payload.lookups.push(spec);
        });
      };
      addLookups("contract", lookups.contracts, Object.assign({}, lookupIds.contracts));
      addLookups("relations_rep", lookups.relationsReps, Object.assign({}, lookupIds.relationsReps));
      addLookups("authority", lookups.authorities, Object.assign({}, lookupIds.authorities));
      addLookups("mistake", lookups.mistakes, Object.assign({}, lookupIds.mistakes));

      return payload;
    }

    async function restoreFullBackup() {
      if (!requirePerm("admin.backup_restore")) return;
      if (!selectedRestoreBackup) { showToast("اختر ملف نسخة احتياطية صالح أولًا"); return; }
      if (prompt("اكتب كلمة استرداد لتأكيد استعادة بيانات النسخة إلى قاعدة البيانات:") !== "استرداد") { showToast("تم إلغاء الاسترداد"); return; }

      const backup = selectedRestoreBackup.state;
      let payload;
      try { payload = buildRestorePayload(backup); }
      catch (error) {
        const info = document.getElementById("backupFileInfo");
        if (info) info.textContent = pgErrorText(error);
        showToast(pgErrorText(error));
        return;
      }
      const invalidArchives = Object.keys(ARCHIVE_UI_POLICY).map((key) => ARCHIVE_UI_POLICY[key].table)
        .concat(["relations_cases", "transfer_exceptions"])
        .reduce((n, table) => n + payload[table].filter((row) => row.is_archived && !cleanArchiveReason(row.archive_reason)).length, 0);
      if (invalidArchives) {
        const note = `النسخة فيها ${invalidArchives} سجل مؤرشف من غير سبب صالح. لم يبدأ الاسترداد.`;
        const info = document.getElementById("backupFileInfo");
        if (info) info.textContent = note;
        showToast(note);
        return;
      }
      const problems = [];
      const step = async function (label, fn) {
        try { await fn(); } catch (e) { problems.push(label + ": " + pgErrorText(e)); }
      };

      showToast("جارٍ استرداد النسخة الاحتياطية...");
      await step("branches", function () { return dbInsertMany("branches", payload.branches); });
      for (const spec of payload.lookups) {
        await step(spec.table, function () { return dbInsertMany(spec.table, [spec.row]); });
      }
      await step("transfers", function () { return dbInsertMany("transfers", payload.transfers); });
      await step("transfer_errors", function () { return dbInsertMany("transfer_errors", payload.transfer_errors); });
      await step("relations_cases", function () { return dbInsertMany("relations_cases", payload.relations_cases); });
      await step("transfer_exceptions", function () { return dbInsertMany("transfer_exceptions", payload.transfer_exceptions); });
      await step("branch_dispatches", function () { return dbInsertMany("branch_dispatches", payload.branch_dispatches); });
      await step("transfer_lifecycle_events", function () { return dbInsertMany("transfer_lifecycle_events", payload.transfer_lifecycle_events); });
      await step("audit_logs", function () { return dbInsertMany("audit_logs", payload.audit_logs); });

      try {
        await loadEverything();
        populateSelects();
        renderAll();
        loadStorageStats();
      } catch (e) {
        problems.push("reload: " + pgErrorText(e));
      }

      const info = document.getElementById("backupFileInfo");
      if (problems.length) {
        const text = "تم الاسترداد مع أخطاء في: " + problems.join(" • ");
        if (info) info.textContent = text;
        const banner = document.getElementById("dbErrorBanner");
        const detail = document.getElementById("dbErrorDetail");
        if (banner && detail) { detail.textContent = text; banner.classList.add("show"); }
        showToast("تم الاسترداد مع أخطاء — راجع شريط الخطأ");
      } else {
        if (info) info.textContent = "تم استرداد النسخة الاحتياطية إلى قاعدة البيانات بنجاح.";
        showToast("تم استرداد النسخة الاحتياطية بنجاح");
      }
      selectedRestoreBackup = null;
      /* v151 — استرداد النسخة الاحتياطية بيغيّر الداتابيز كلها: لازم يتسجل */
      addAuditLog("النسخ الاحتياطي", "استرداد نسخة احتياطية" + (problems.length ? " مع أخطاء" : ""), "-",
        problems.length ? problems.join(" • ").slice(0, 120) : "-");
    }

    function previewCleanup() {
      if (!requirePerm("admin.cleanup_preview")) return;
      const from=document.getElementById("cleanupFrom").value,to=document.getElementById("cleanupTo").value,status=document.getElementById("cleanupStatus").value;
      if(!from||!to){showToast("يجب تحديد تاريخ البداية والنهاية");return;} if(from>to){showToast("تاريخ البداية يجب ألا يكون بعد تاريخ النهاية");return;}
      cleanupSelection=state.transfers.filter(t=>{const d=toCairoDateStr(t.createdAt);return d>=from&&d<=to&&(!status||t.status===status);}); cleanupExported=false;
      const ids=new Set(cleanupSelection.map(t=>t.barcode)); const movements=state.lifecycle.filter(e=>ids.has(e.barcode)).length;
      document.getElementById("cleanupPreview").innerHTML=`تم العثور على <strong>${cleanupSelection.length}</strong> كود، مرتبطة بـ <strong>${movements}</strong> حركة. يجب تحميل الكشف قبل الحذف.`;
      renderCleanupBackupNote();
    }
    function exportCleanupBackup() {
      if (!requirePerm("admin.cleanup_preview")) return;
      if(!cleanupSelection.length){showToast("نفذ المعاينة أولًا");return;}
      const codes=new Set(cleanupSelection.map(t=>t.barcode));
      const packageData={createdAt:new Date().toISOString(),transfers:cleanupSelection,lifecycle:state.lifecycle.filter(x=>codes.has(x.barcode)),dispatches:state.dispatches.filter(x=>codes.has(x.barcode)),exceptions:state.exceptions.filter(x=>codes.has(x.barcode)),relationsCases:state.relationsCases.filter(x=>codes.has(x.barcode)),errors:state.errors.filter(x=>codes.has(x.accN))};
      downloadFileBlob(`cleanup_backup_${todayCairoStr()}.json`,JSON.stringify(packageData,null,2),"application/json;charset=utf-8");
      cleanupExported=true; showToast("تم تحميل كشف ونسخة البيانات المحددة");
    }
    function deleteCleanupData() {
      if (!requirePerm("admin.cleanup", "ليس لديك صلاحية حذف البيانات")) return;
      if(!cleanupSelection.length){showToast("لا توجد بيانات محددة");return;} if(!cleanupExported){showToast("يجب تحميل كشف البيانات قبل الحذف");return;}
      /* v66 — التنظيف بيمسح أكواد وحركات، فما يبدأش غير بعد نسخة احتياطية كاملة في الجلسة دي.
         الحذف اللي بيتمسح معاه تاريخ الفترة لازم يبقى له أصل يرجع له. */
      if(!sessionBackupTakenAt){
        const note="مفيش نسخة احتياطية كاملة في الجلسة دي. نزّل نسخة من صفحة «النسخ الاحتياطي» الأول، وبعدها ارجع للتنظيف. مفيش أي حاجة اتشغلت.";
        const box=document.getElementById("cleanupPreview"); if(box) box.textContent=note;
        renderCleanupBackupNote(); showToast(note); return;
      }
      const reason=prompt("اكتب سبب تنظيف البيانات:"); if(reason===null)return; if(!reason.trim()){showToast("يجب كتابة سبب التنظيف");return;}
      if(prompt(`اكتب كلمة حذف لتأكيد حذف ${cleanupSelection.length} كود:`)!=="حذف"){showToast("لم يتم تأكيد الحذف");return;}
      const ids=new Set(cleanupSelection.map(t=>t.id)),codes=new Set(cleanupSelection.map(t=>t.barcode));
      const idList=[...ids], codeList=[...codes], removedCount=cleanupSelection.length;
      showWriteIssue("admin","");
      /* v66 — مفيش شاشة ولا سطر مراجعة قبل تأكيد القاعدة. لو أي خطوة اترفضت،
         الأكواد تفضل زي ما هي على الشاشة والسبب يظهر في مكانه. */
      enqueueWrite(`تنظيف ${idList.length} كود من قاعدة البيانات`, async () => {
        try {
          await dbUpdateWhere("transfer_errors","transfer_id",idList,{transfer_id:null});
          await dbDeleteWhere("transfer_lifecycle_events","barcode_full",codeList);
          await dbDeleteWhere("branch_dispatches","barcode_full",codeList);
          await dbDeleteWhere("transfer_exceptions","barcode_full",codeList);
          await dbDeleteWhere("relations_cases","barcode_full",codeList);
          await dbDeleteIds("transfers",idList);
        } catch (error) {
          const box=document.getElementById("cleanupPreview");
          if(box) box.textContent="فشل التنظيف — مفيش أي كود اتشال. " + pgErrorText(error);
          throw error;
        }
        state.transfers=state.transfers.filter(t=>!ids.has(t.id));
        state.lifecycle=state.lifecycle.filter(x=>!codes.has(x.barcode));
        state.dispatches=state.dispatches.filter(x=>!codes.has(x.barcode));
        state.exceptions=state.exceptions.filter(x=>!codes.has(x.barcode));
        state.relationsCases=state.relationsCases.filter(x=>!codes.has(x.barcode));
        addAuditLog("تنظيف البيانات",`حذف ${removedCount} كود - السبب: ${reason}`,"-","-");
        cleanupSelection=[];cleanupExported=false;saveState();renderAll();loadStorageStats();
        const box=document.getElementById("cleanupPreview");
        if(box) box.textContent="اكتملت عملية التنظيف بنجاح.";
        showToast("تم حذف البيانات المحددة");
      });
    }

    function bindEvents() {
      document.getElementById("signOutBtn").addEventListener("click", () => {
        doSignOut();
      });

      document.getElementById("themeToggleBtn").addEventListener("click", () => {
        state.ui.darkMode = !state.ui.darkMode;
        saveState();
        applyUiTheme();
        const actor = getCurrentUser();
        enqueueWrite("حفظ وضع الواجهة", async () => {
          const patch = { theme_mode: state.ui.darkMode ? "dark" : "light", updated_by: actor.id || null, updated_at: nowIso() };
          if (uiSettingsId) { await dbUpdate("ui_settings", uiSettingsId, patch); return; }
          const created = await dbInsert("ui_settings", patch);
          uiSettingsId = created.id;
        });
      });

      const bcInput = document.getElementById("barcodeInput");
      bcInput.addEventListener("input", () => {
        const now = Date.now();
        noteBarcodeBurst(now);
        updateParsedPreview();
        /* v150 — مفيش نطة تلقائية على أزرار الحالة أثناء الكتابة: كانت بتنقل
           التركيز في نص الكود، وأول رقم بعده كان بيمسح اللي اتكتب. النطة بقت
           بالإنتر اللي المستخدم بيدوسه (أو سطر الماسح اللي بيبعت إنتر). */
        if (barcodeJumpTimer) { clearTimeout(barcodeJumpTimer); barcodeJumpTimer = null; }
        /* كود جديد في الخانة = اللوحة المفتوحة بقت لكود تاني */
        if (reAddTarget && bcInput.value.trim() !== reAddTarget.code) closeReAddPanel();
      });
      RECEIPT_FIELDS.forEach(id => {
        const field = document.getElementById(id);
        ["input","change"].forEach(event => field.addEventListener(event, () => receiptIssue(id,"")));
      });
      /* v81 — إنتر في خانة الباركود:
         - لو جاي مع الماسح نفسه (في نفس لحظة الإدخال) ما بيقبلش حاجة، بينط بس
           على أزرار الحالة، عشان المسح لوحده ما يسجلش استلام من غير اختيار.
         - لو الكود مستقر (المستخدم هو اللي داس) بيقبل «تحويل صحيح» على طول. */
      bcInput.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        updateParsedPreview();
        const raw = bcInput.value.trim();
        if (!raw) return;
        const bad = receiptCodeIssue(raw);
        if (bad) { receiptIssues({ barcodeInput: bad }); return; }
        /* v87 — إنتر في خانة الباركود بينزّل التركيز على أزرار الحالة وبس.
           مفيش أي حفظ من إنتر واحد: تختار بالأسهم، وإنتر التاني ينفّذ اللي واقف عليه. */
        if (barcodeJumpTimer) { clearTimeout(barcodeJumpTimer); barcodeJumpTimer = null; }
        jumpToReceiptActions();
        showToast("اختر الحالة بالأسهم، وبعدين إنتر ينفّذ اللي واقف عليه");
      });

      /* v81 — لو المسح غلط وقرر يمسح كود تاني وهو واقف على الأزرار:
         أول رقم بيرجّع التركيز للخانة ويكمّل فيه، بدل ما يضيع. */
      const receiptActions = document.querySelector("#screen-receiving .action-bar");
      if (receiptActions) {
        receiptActions.addEventListener("keydown", (e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (!e.key || e.key.length !== 1 || !/[0-9]/.test(e.key)) return;
          e.preventDefault();
          /* v150 — بنرجّع التركيز للخانة ونكمّل على اللي مكتوب. مسح الكود
             بيحصل بس لو اللي في الخانة كود كامل صحيح (يعني مسح جديد بيبدأ). */
          const current = String(bcInput.value || "").trim();
          let complete = false;
          try { complete = Boolean(current) && parseCode(current).valid; } catch (err) { complete = false; }
          bcInput.focus();
          if (complete) bcInput.value = "";
          bcInput.value += e.key;
          const seededAt = Date.now();
          noteBarcodeBurst(seededAt);
          updateParsedPreview();
          if (barcodeShouldJump()) scheduleReceiptActionJump();
        });
      }

      /* v83 — نفس التنقل بالأسهم في صف الحالة وصفوف اللوحات (الملاحظات/الاستثناءات) */
      document.querySelectorAll("#screen-receiving .action-bar").forEach(installActionBarArrows);
      /* v98 — نفس التنقل جوه كل النوافذ كمان (تم الحل، تم تحويل الحالة، الصلاحيات،
         الأرشيف، تعديل الخطأ، وغيرها). الأسهم بتتنقل بين أزرار النافذة بس،
         ولو التركيز جوه خانة نص أو قائمة الأسهم بتفضل شغالة عادي جوه الخانة
         (نفس قاعدة v83)، وEnter بينفّذ الزرار اللي عليه التركيز. */
      document.querySelectorAll(".modal-backdrop .action-bar").forEach(installActionBarArrows);

      const errAccInput = document.getElementById("errAccN");
      document.getElementById("errBranchSelect").addEventListener("change", () => {
        errorBranchContext = {code:errAccInput.value.trim(), source:"manual"};
      });
      errAccInput.addEventListener("input", function () {
        handleErrorCodeDetection();
        /* v112 — الكود اتغيّر: تعبئة الكود القديم تتشال قبل أي تعبئة جديدة */
        prefillErrorReportProfile(errAccInput.value);
      });
      errAccInput.addEventListener("change", function () {
        handleErrorCodeDetection();
        prefillErrorReportProfile(errAccInput.value);
      });
      errAccInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleErrorCodeDetection();
        }
      });


      const dispatchBarcodeInput = document.getElementById("dispatchBarcodeInput");
      dispatchBarcodeInput.addEventListener("input", handleDispatchCodeDetection);
      dispatchBarcodeInput.addEventListener("change", handleDispatchCodeDetection);
      dispatchBarcodeInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleDispatchCodeDetection();
          showToast("تم قراءة الكود وإظهار اسم الفرع");
        }
      });
      document.getElementById("dispatchTargetBranch").addEventListener("change", () => {
        const targetSelect = document.getElementById("dispatchTargetBranch");
        const chosenObj = BRANCHES.find((b) => String(b.code) === String(targetSelect.value));
        const selectedEl = document.getElementById("dispatchSelectedBranch");
        if (selectedEl) selectedEl.textContent = chosenObj ? `${formatBranch3(chosenObj.code)} - ${chosenObj.name}` : "-";
        // مهم: لا يتم تعديل dispatchBranchCodeQuick لأنه يمثل الفرع الأصلي فقط.
      });

      document.getElementById("btnReceiveOnBehalf").addEventListener("click", window.openReceiveOnBehalf);
      document.getElementById("btnConfirmReceiveOnBehalf").addEventListener("click", window.confirmReceiveOnBehalf);
      document.getElementById("btnCancelReceiveOnBehalf").addEventListener("click", window.closeReceiveOnBehalf);
      document.getElementById("btnValidSorting").addEventListener("click", () => confirmAndAddTransfer("delivered_to_sorting"));
      document.getElementById("btnMarkError").addEventListener("click", () => confirmAndAddTransfer("pending_error"));

      document.getElementById("btnMarkRelations").addEventListener("click", () => {
        const bad = receiptCodeIssue(document.getElementById("barcodeInput").value.trim());
        if (bad) { receiptIssues({barcodeInput:bad}); return; }
        document.getElementById("panelException").classList.remove("open");
        document.getElementById("panelRelations").classList.add("open");
        receiptIssue("relRepSelect", "");
        updateRelationsRepHint("relRepSelect");
      });

      document.getElementById("btnCancelRelationsPanel").addEventListener("click", () => {
        document.getElementById("panelRelations").classList.remove("open");
        focusBarcodeField(true);
      });

      document.getElementById("btnAcceptException").addEventListener("click", () => {
        const bad = receiptCodeIssue(document.getElementById("barcodeInput").value.trim());
        if (bad) { receiptIssues({barcodeInput:bad}); return; }
        document.getElementById("panelRelations").classList.remove("open");
        document.getElementById("panelException").classList.add("open");
      });

      document.getElementById("btnCancelExceptionPanel").addEventListener("click", () => {
        document.getElementById("panelException").classList.remove("open");
        focusBarcodeField(true);
      });

      /* v84 — الإضافة التانية: السبب إجباري، ومفيش حفظ من غيره */
      document.getElementById("btnConfirmReAdd").addEventListener("click", () => { submitReAdd(); });
      document.getElementById("btnCancelReAdd").addEventListener("click", () => {
        closeReAddPanel();
        focusBarcodeField(true);
      });

      document.getElementById("btnSaveRelations").addEventListener("click", () => {
        const rep = resolveRelationsRepName(document.getElementById("relRepSelect").value);
        const notes = document.getElementById("relNotesInput").value.trim();
        confirmAndAddTransfer("pending_relations", { relationsRep: rep, relationsNotes: notes });
      });

      /* v82 — سطر توضيحي تحت خانة الاسم في اللوحة وفي نافذة تعديل الحالة */
      ["relRepSelect", "modalRelRep"].forEach((id) => {
        const field = document.getElementById(id);
        if (field) field.addEventListener("input", () => updateRelationsRepHint(id));
      });

      document.getElementById("btnSaveException").addEventListener("click", () => {
        const grantedBy = document.getElementById("excGrantedBy").value.trim();
        const internalResp = document.getElementById("excInternalResp").value.trim();
        const notes = document.getElementById("excNotes").value.trim();
        confirmAndAddTransfer("accepted_exception", {
          exceptionGrantedBy: grantedBy,
          exceptionInternalResp: internalResp,
          exceptionNotes: notes
        });
      });

      document.getElementById("modalNewStatus").addEventListener("change", syncModalConditionalFields);
      document.getElementById("btnCloseStatusModal").addEventListener("click", closeStatusEditModal);
      document.getElementById("btnConfirmStatusModal").addEventListener("click", confirmStatusModal);

      document.querySelectorAll("[data-archive-view]").forEach(btn => btn.addEventListener("click", () => {
        const kind = btn.dataset.archiveView;
        if (operationalArchiveShown.has(kind)) operationalArchiveShown.delete(kind); else operationalArchiveShown.add(kind);
        /* v202 — سجل الأرشيف بيقرا سطور مؤرشفة مش موجودة في شريحة اليوم، فبنجيبها
           لما اللوحة تتفتح، مرة واحدة، وبعدها نرسم. */
        if (kind === "transfer" && operationalArchiveShown.has(kind)) {
          ensureScreenData(true).then(function () { renderOperationalArchives(); }).catch(function () { renderOperationalArchives(); });
        } else {
          renderOperationalArchives();
        }
      }));
      document.getElementById("searchTransfersInput").addEventListener("input", renderTransfersTable);
      const timelineBtn = document.getElementById("btnCodeTimeline");
      /* mousedown بيتمنع عشان الفوكس يفضل في خانة الكود ومسار السكانر ميتأثرش */
      timelineBtn.addEventListener("mousedown", (e) => e.preventDefault());
      timelineBtn.addEventListener("click", () => window.openCodeTimeline());
      const slipBtn = document.getElementById("btnPrintSlip");
      if (slipBtn) {
        /* mousedown بيتمنع عشان الفوكس يفضل في خانة الكود زي «تاريخ الكود» */
        slipBtn.addEventListener("mousedown", (e) => e.preventDefault());
        slipBtn.addEventListener("click", () => window.printCodeSlip());
      }
      document.getElementById("btnCloseCodeTimeline").addEventListener("click", () => window.closeCodeTimeline());
      document.getElementById("searchRelationsInput").addEventListener("input", renderRelationsTable);

      document.getElementById("btnAddErrorRow").addEventListener("click", async () => {
        if (!requirePerm("errors.add", "ليس لديك صلاحية تسجيل الأخطاء")) {
          return;
        }
        const bCodeRaw = String(document.getElementById("errBranchSelect").value || "");
        const bObj = BRANCHES.find((b) => String(b.code) === bCodeRaw);
        if (!bObj) { showToast("اختر فرع الخطأ قبل الحفظ."); document.getElementById("errBranchSelect").focus(); return; }
        const bCode = Number(bObj.code);
        const branch = `${bObj.name} (${formatBranch3(bCode)})`;
        const accN = document.getElementById("errAccN").value.trim();
        const patientName = document.getElementById("errPatientName").value.trim();
        const contract = document.getElementById("errContract").value.trim();
        const mistakeTyped = document.getElementById("errMistakeSelect").value.trim();
        const notes = document.getElementById("errNotes").value.trim();
        /* v179 — الحفظ ده جاي من «معلق خطأ» في شاشة الاستلام؟ (بنرجعله بعد الحفظ) */
        const fromReceiving = Boolean(pendingErrorDraft && pendingErrorDraft.code === accN);

        /* v90 — اسم المريض بقى اختياري. التعاقد و Acc.N ونوع الخطأ لسه إجباريين. */
        if (!accN || !contract) {
          showToast("أكمل حقلي Acc.N و Contract");
          return;
        }
        if (!mistakeTyped) {
          showToast("اكتب أو اختر نوع الخطأ");
          document.getElementById("errMistakeSelect").focus();
          return;
        }
        // The error description can be typed freely; suggestions are optional.
        // Do not add user-entered descriptions to the global error catalog.
        const mistake = mistakeTyped;

        const user = getCurrentUser();
        const now = nowIso();
        const linkedTransfer = state.transfers.find((t) => t.barcode === accN && !t.archived) || null;
        const parsedCode = parseCode(accN);

        const errorRecord = {
          id: uuid(),
          branchCode: bCode,
          branch,
          accN,
          codeYear: parsedCode.valid ? parsedCode.year : null,
          codeMonth: parsedCode.valid ? parsedCode.month : null,
          patientName,
          contract,
          mistake,
          notes,
          resolved: false,
          deliveredStatus: "معلق",
          createdBy: user.id,
          createdByName: user.fullName,
          createdAt: now,
          archived: false,
          transferId: linkedTransfer ? linkedTransfer.id : null
        };
        const createButton = document.getElementById("btnAddErrorRow");
        createButton.disabled = true;
        showWriteIssue("errors", "");
        enqueueWrite("حفظ سجل الخطأ " + accN, async () => {
          try {
          if(pendingErrorDraft && pendingErrorDraft.code===accN && !linkedTransfer){
            const d=pendingErrorDraft;
            if(d.actorId!==user.id||!hasPerm('transfer.receive'))throw new Error('صلاحية الاستلام مطلوبة');
            if(String(d.parsed.branchCode)!==String(bCode))throw new Error('فرع الخطأ لا يطابق فرع التحويل');
            /* v93 — دالة القاعدة بتستقبل السنة بخانتين (0..99)، وparseCode بيرجّع
               السنة كاملة (2026). قبل كده كان بيتبعت 2026 فالطلب بيترفض
               بـ«الباركود أو الفترة غير صحيح». بنحوّلها لخانتين هنا. */
            const rpcYear=Number(String(d.parsed.year).slice(-2));
            const rpcMonth=Number(d.parsed.month);
            const rpcSeq=String(d.parsed.seq==null?"":d.parsed.seq);
            if(!d.parsed.valid||!(rpcYear>=0&&rpcYear<=99)||!(rpcMonth>=1&&rpcMonth<=12)||!/^[0-9]+$/.test(rpcSeq)){
              throw new Error('تعذر قراءة فترة الكود '+accN+' — راجع الكود أو سجّل الخطأ من غير استلام');
            }
            const res=await sb.rpc('alfa_receive_pending_error',{
              p_barcode:accN,p_method:d.method,p_branch:Number(d.parsed.branchCode),
              p_branch_name:d.parsed.rawBranchName,p_year:rpcYear,
              p_month:rpcMonth,p_seq:rpcSeq,
              p_patient:patientName,p_contract:contract,p_mistake:mistake,p_required:notes
            });
            if(res.error)throw res.error;
            pendingErrorDraft=null;
            await loadEverything();
            ['errAccN','errPatientName','errContract','errMistakeSelect','errNotes'].forEach(id=>document.getElementById(id).value='');
            /* v145 — نفس القاعدة: السطر الجديد يبان في الشيت فورًا */
            const errFilterAfterRpc = document.getElementById('filterErrorBranch');
            if (errFilterAfterRpc && errFilterAfterRpc.value && String(errFilterAfterRpc.value) !== String(bCode)) errFilterAfterRpc.value = '';
            renderAll();
            if (fromReceiving) { errorSavedBackToReceiving(accN); return; }
            showToast('تم تسجيل الاستلام والخطأ معًا');return;
          }
          const saved = await dbInsert("transfer_errors", {
          id: errorRecord.id,
          transfer_id: errorRecord.transferId,
          is_manual_entry: !linkedTransfer,
          branch_code: bCode,
          branch,
          acc_n: accN,
          patient_name: patientName,
          contract,
          contract_id: lookupIds.contracts[contract] || null,
          mistake,
          error_catalog_id: lookupIds.mistakes[mistake] || null,
          notes: notes || null,
          code_year: parsedCode.valid ? parsedCode.year : null,
          code_month: parsedCode.valid ? parsedCode.month : null,
          is_resolved: false,
          created_by: user.id || null,
          created_at: now,
          updated_by: user.id || null,
          updated_at: now,
          is_archived: false
          });
          errorRecord.id = saved.id;
          state.errors.unshift(errorRecord);

        addLifecycleEvent(accN, "ERROR_LOGGED", "تسجيل خطأ على الكود", `${mistake} | ${notes}`, branch);
        addAuditLog("الأخطاء", "إضافة سجل خطأ", accN, branch);

        document.getElementById("errAccN").value = "";
        document.getElementById("errBranchSelect").value = "";
        errorBranchContext = {code:"",source:""};
        document.getElementById("errPatientName").value = "";
        document.getElementById("errContract").value = "";
        document.getElementById("errNotes").value = "";
        document.getElementById("errMistakeSelect").value = "";
        setErrMistakeHint("");

        /* v145 — السطر الجديد يبان في الشيت فورًا: لو فلتر فرع تاني مخبّيه، بيتشال */
        const errFilterSel = document.getElementById("filterErrorBranch");
        if (errFilterSel && errFilterSel.value && String(errFilterSel.value) !== String(bCode)) errFilterSel.value = "";

        saveState();
        renderAll();
        if (fromReceiving) { errorSavedBackToReceiving(accN); return; }
        showToast("تمت إضافة الخطأ إلى شيت أخطاء الفرع");
          } catch (error) { showWriteIssue("errors", writeIssueText("تسجيل الخطأ",error)); }
          finally { createButton.disabled = false; }
        });
      });

      /* v179 — بعد ما الخطأ يتسجل من مسار «معلق خطأ»: رجوع فوري لشاشة الاستلام
         برسالة صغيرة، والكيريت في خانة الباركود عشان يكمّل على طول. */
      function errorSavedBackToReceiving(code) {
        pendingErrorDraft = null;
        activeScreen = "receiving";
        renderAll();
        try { focusBarcodeField(true); } catch (e) {}
        showToast("اتسجل الخطأ — " + String(code || ""));
      }

      /* v179 — Enter في خانات الخطأ يحفظ زي زرار «إضافة للسجل وشيت الأخطاء» بالظبط. */
      ["errMistakeSelect", "errNotes", "errContract", "errPatientName", "errAccN"].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el || el.dataset.enterSave === "1") return;
        el.dataset.enterSave = "1";
        el.addEventListener("keydown", function (ev) {
          if (ev.key !== "Enter") return;
          ev.preventDefault();
          ev.stopPropagation();
          const btn = document.getElementById("btnAddErrorRow");
          if (btn && !btn.disabled) btn.click();
        });
      });

      document.getElementById("errMistakeSelect").addEventListener("input", updateMistakeHint);
      document.getElementById("filterErrorBranch").addEventListener("change", renderErrorsTable);
      document.getElementById("btnPrintBranchErrors").addEventListener("click", () => {
        if (requirePerm("errors.export_sheet", "ليس لديك صلاحية طباعة شيت الأخطاء")) printSelectedBranchErrors();
      });
      document.getElementById("btnCopyErrorsForMail").addEventListener("click", () => {
        if (requirePerm("errors.copy", "ليس لديك صلاحية نسخ الجدول")) copySelectedBranchErrorsForMail();
      });
      document.getElementById("btnExport6ColSheet").addEventListener("click", () => {
        if (requirePerm("errors.export_branch", "ليس لديك صلاحية تصدير شيت الأخطاء")) export6ColSheetCsv();
      });

      const dispatchButton = document.getElementById("btnExecuteDispatch");
      /* v151 — قبل الإنزال: رسالة إن الكود ده استلمته قبل كده + آخر حركة + تأكيد.
         السبب اختياري في الإنزال (مش زي الاستلام التاني اللي السبب فيه إجباري). */
      let dispatchConfirmedFor = "";
      const openDispatchConfirm = function (code, targetBranchName, notes) {
        const linked = state.transfers.find(function (t) { return t.barcode === code && !t.archived; });
        const statusText = linked ? ((STATUS_LABELS[linked.status] || {}).text || linked.status) : "-";
        const receivedAt = linked ? (formatTimestamp(linked.createdAt) || "-") : "-";
        const who = linked ? String(linked.receivedByName || "").trim() : "";
        document.getElementById("dispatchConfirmBody").innerHTML = [
          "الكود " + code + " استلمته قبل كده — الحالة الحالية: " + statusText + ".",
          lastMovementText(code),
          "الاستلام السابق: " + statusText + " بتاريخ " + receivedAt + (who ? " بواسطة " + who : "") + ".",
          "هيتنزل للفرع: " + (targetBranchName || "-") + "."
        ].filter(Boolean).map(escapeHtml).join("<br>");
        document.getElementById("dispatchConfirmReason").value = "";
        document.getElementById("dispatchConfirmReason").placeholder = notes ? ("اختياري — ملاحظات الشاشة: " + notes) : "اختياري...";
        document.getElementById("dispatchConfirmModal").classList.add("open");
        dispatchConfirmedFor = code + "|" + String(targetBranchName || "");
      };
      window.confirmDispatchModal = function () {
        const reason = String(document.getElementById("dispatchConfirmReason").value || "").trim();
        if (reason) {
          const field = document.getElementById("dispatchNotesInput");
          const prev = String(field.value || "").trim();
          field.value = prev ? (prev + " | " + reason) : reason;
        }
        document.getElementById("dispatchConfirmModal").classList.remove("open");
        const btn = document.getElementById("btnExecuteDispatch");
        if (btn) btn.click();
      };
      window.cancelDispatchModal = function () {
        document.getElementById("dispatchConfirmModal").classList.remove("open");
        dispatchConfirmedFor = "";
      };
      const dispatchIssue = (message) => {
        const notice = document.getElementById("dispatchWriteIssue");
        notice.textContent = message; notice.hidden = !message;
      };
      dispatchBarcodeInput.addEventListener("input", () => dispatchIssue(""));
      dispatchButton.addEventListener("click", () => {
        if (dispatchButton.disabled) return;
        dispatchIssue("");
        if (!hasPerm("dispatch.create")) { dispatchIssue("ليس لديك صلاحية إنزال التحويلات."); return; }
        const targetCodeRaw = String(document.getElementById("dispatchTargetBranch").value || "");
        const targetObj = BRANCHES.find((b) => String(b.code) === targetCodeRaw);
        const targetCode = targetObj ? targetObj.code : targetCodeRaw;
        const code = document.getElementById("dispatchBarcodeInput").value.trim();
        const patientName = document.getElementById("dispatchPatientName").value.trim();
        const contractName = document.getElementById("dispatchContractName").value.trim();
        const notes = document.getElementById("dispatchNotesInput").value.trim();

        if (!code) {
          showToast("أدخل كود التحويل المراد إنزاله");
          return;
        }

        const parsed = parseCode(code);
        if (!parsed.valid) { showToast(parsed.error || "تعذر قراءة الكود"); return; }
        const originalDisplay = document.getElementById("dispatchBranchCodeQuick");
        const originalBranchCode = String(parsed.branchCode);
        const originalBranchObj = BRANCHES.find(b => String(b.code) === originalBranchCode);
        if (!originalBranchObj) { showToast("الفرع الأصلي المستخرج من الكود غير موجود في قائمة الفروع"); return; }
        if (String(targetCode) !== String(originalBranchCode) && !requirePerm("dispatch.change_branch", "ليس لديك صلاحية تغيير الفرع المستهدف")) { return; }
        const originalBranchName = originalBranchObj.name;
        const user = getCurrentUser();
        const now = nowIso();
        const targetBranchName = targetObj ? `${targetObj.name} (${formatBranch3(targetObj.code)})` : `فرع ${formatBranch3(targetCode)}`;
        const linkedTransfer = state.transfers.find((t) => t.barcode === code && !t.archived) || null;
        if (!linkedTransfer) { dispatchIssue("الإنزال يحتاج تحويل موجود في سجل الاستلام وغير مؤرشف. لم يتم التسجيل."); return; }
        if (!["cancelled","pending_error","pending_relations"].includes(linkedTransfer.status)) {
          dispatchIssue("الإنزال متاح للتحويل الملغي أو معلق الخطأ أو معلق العلاقات فقط. لم يتم تسجيل الإنزال."); return;
        }
        if (!targetObj) { dispatchIssue("اختر الفرع المستهدف قبل الإنزال."); document.getElementById("dispatchTargetBranch").focus(); return; }
        if (dispatchConfirmedFor !== code + "|" + String(targetBranchName || "")) {
          openDispatchConfirm(code, targetBranchName, notes);
          return;
        }
        dispatchConfirmedFor = "";

        const dispatch = {
          id: uuid(),
          barcode: code,
          patientName: patientName || "-",
          contractName: contractName || "-",
          originalBranchCode: originalBranchCode,
          originalBranchName: originalBranchName,
          targetBranchCode: targetCode,
          targetBranchName,
          notes,
          dispatchedBy: user.id,
          dispatchedByName: user.fullName,
          createdAt: now,
          dispatchedAtText: nowFormatted(),
          archived: false,
          transferId: linkedTransfer ? linkedTransfer.id : null
        };
        dispatchButton.disabled = true;
        enqueueWrite("حفظ إنزال التحويل " + code, async () => {
          try {
          /* v146 — نفس الكود لنفس الفرع مايتسجلش مرتين (مثلاً لو الكود اتسجل من
             «تم التحويل» في شاشة الأخطاء وجه هنا جاهز). بنقولها صريحة بدل ما نكرر. */
          const already = await findExistingDispatch(code, String(targetCode));
          if (already) {
            dispatchIssue("الكود " + code + " مسجل إنزاله للفرع ده قبل كده — مفيش سطر جديد اتسجل. السطر القديم في سجل الإنزال تحت.");
            saveState();
            renderAll();
            return;
          }
          const saved = await dbInsert("branch_dispatches", {
          id: dispatch.id,
          transfer_id: dispatch.transferId,
          barcode_full: code,
          original_branch_code: originalBranchCode,
          original_branch_name: originalBranchName,
          target_branch_code: String(targetCode),
          target_branch_name: targetBranchName,
          branch_was_modified: String(targetCode) !== String(originalBranchCode),
          dispatched_by: user.id || null,
          dispatched_at: now,
          notes: notes || null,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: now
          });
          dispatch.id = saved.id;
          state.dispatches.unshift(dispatch);

        addLifecycleEvent(
          code,
          "DISPATCHED_TO_BRANCH",
          "إنزال التحويل إلى الفرع",
          `الفرع: ${targetBranchName}${patientName ? " | المريض: " + patientName : ""}${contractName ? " | الشركة: " + contractName : ""}`,
          targetBranchName
        );
        addAuditLog("الإنزال", "إنزال تحويل لفرع", code, targetBranchName);

        document.getElementById("dispatchBarcodeInput").value = "";
        document.getElementById("dispatchBranchCodeQuick").value = "";
        document.getElementById("dispatchBranchCodeQuick").dataset.code = "";
        document.getElementById("dispatchBranchCodeQuick").dataset.name = "";
        document.getElementById("dispatchTargetBranch").value = "";
        const dispatchScanned = document.getElementById("dispatchScannedBranch"); if (dispatchScanned) dispatchScanned.textContent = "-";
        const dispatchSelected = document.getElementById("dispatchSelectedBranch"); if (dispatchSelected) dispatchSelected.textContent = "-";
        document.getElementById("dispatchPatientName").value = "";
        document.getElementById("dispatchContractName").value = "";
        document.getElementById("dispatchNotesInput").value = "";
        saveState();
        renderAll();
        showToast("تم تسجيل إنزال التحويل للفرع");
          } catch (error) {
            const definitive = error?.code && !/^(?:08|PGRST5)/.test(String(error.code));
            dispatchIssue((definitive ? "لم يتم تسجيل الإنزال. " : "تعذّر تأكيد تسجيل الإنزال؛ حدّث السجل قبل تكرار المحاولة. ") + pgErrorText(error));
          } finally { dispatchButton.disabled = false; }
        });
      });

      bindCashReviewEvents();

      document.getElementById("btnShowLifecycle").addEventListener("click", () => {
        renderLifecycle(document.getElementById("lifecycleSearchInput").value);
      });

      /* v202 — تغيير الفترة بيجيب شريحة الفترة الجديدة الأول، وبعدين يرسم */
      const onReportPeriodChange = async function () {
        try { await ensureScreenData(); } catch (e) { console.warn("period load", e); }
        renderReports();
      };
      document.getElementById("reportDateFrom").addEventListener("change", onReportPeriodChange);
      document.getElementById("reportDateTo").addEventListener("change", onReportPeriodChange);
      document.getElementById("reportSearchInput").addEventListener("input", renderReports);
      document.getElementById("reportCodeMonth").addEventListener("change", renderReports);
      document.getElementById("reportShowArchived").addEventListener("change", renderReports);
      document.getElementById("reportStatusFilter").addEventListener("change", renderReports);

      document.querySelectorAll("[data-period]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.dataset.period;
          const fromEl = document.getElementById("reportDateFrom");
          const toEl = document.getElementById("reportDateTo");
          const today = todayCairoStr();

          if (mode === "today") {
            fromEl.value = today;
            toEl.value = today;
          } else if (mode === "week") {
            fromEl.value = shiftCairoDateStr(-6);
            toEl.value = today;
          } else if (mode === "month") {
            fromEl.value = firstDayOfCairoMonthStr();
            toEl.value = today;
          } else {
            fromEl.value = "";
            toEl.value = "";
          }
          onReportPeriodChange();
        });
      });

      document.querySelectorAll(".report-export").forEach(menu => {
        menu.addEventListener("toggle", () => {
          if (menu.open) document.querySelectorAll(".report-export[open]").forEach(peer => { if (peer !== menu) peer.open = false; });
        });
        menu.querySelectorAll("button").forEach(button => button.addEventListener("click", () => { menu.open = false; }));
        menu.addEventListener("keydown", event => {
          if (event.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
        });
      });
      document.getElementById("btnExportCurrentCsv").addEventListener("click", () => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير CSV")) exportCurrentReportCsv();
      });
      document.getElementById("btnExportCurrentExcel").addEventListener("click", () => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير Excel")) exportCurrentReportExcel();
      });
      document.getElementById("btnExportCurrentPdf").addEventListener("click", () => {
        if (requirePerm("reports.export", "ليس لديك صلاحية الطباعة")) exportCurrentReportPdf();
      });

      document.getElementById("btnExportAllCsv").addEventListener("click", () => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير CSV")) exportAllReportsCsv();
      });
      document.getElementById("btnExportAllExcel").addEventListener("click", () => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير Excel")) exportAllReportsExcel();
      });
      document.getElementById("btnExportAllPdf").addEventListener("click", () => {
        if (requirePerm("reports.export", "ليس لديك صلاحية الطباعة")) exportAllReportsPdf();
      });

      document.querySelectorAll("[data-report]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("[data-report]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          activeReportTab = btn.dataset.report;
          renderReports();
        });
      });

      document.getElementById("btnDownloadFullBackup").addEventListener("click", () => {
        if (requirePerm("admin.backup_download", "ليس لديك صلاحية النسخ الاحتياطي")) downloadFullBackup();
      });
      document.getElementById("restoreBackupFile").addEventListener("change", (e)=>chooseRestoreBackup(e.target.files[0]));
      document.getElementById("btnRestoreFullBackup").addEventListener("click", () => {
        if (requirePerm("admin.backup_restore", "ليس لديك صلاحية استرداد النسخة")) restoreFullBackup();
      });
      document.getElementById("btnPreviewCleanup").addEventListener("click", () => {
        if (requirePerm("admin.cleanup_preview", "ليس لديك صلاحية تنظيف البيانات")) previewCleanup();
      });
      document.getElementById("btnExportCleanup").addEventListener("click", () => {
        if (requirePerm("admin.cleanup_preview", "ليس لديك صلاحية تنظيف البيانات")) exportCleanupBackup();
      });
      document.getElementById("btnDeleteCleanup").addEventListener("click", () => {
        if (requirePerm("admin.cleanup", "ليس لديك صلاحية حذف البيانات")) deleteCleanupData();
      });

      document.querySelectorAll("[data-admintab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("[data-admintab]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          document.querySelectorAll(".adm-panel").forEach((p) => (p.style.display = "none"));
          document.getElementById(btn.dataset.admintab).style.display = "block";
          applyAdminTabAccess();
        });
      });

      document.getElementById("btnSaveUiConfig").addEventListener("click", () => {
        if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة")) return;
        state.ui.appTitle = document.getElementById("cfgAppTitle").value.trim() || "نظام استلام ومتابعة التحويلات";
        state.ui.companyName = document.getElementById("cfgCompanyName").value.trim() || "إدارة المراجعة والفرز";
        state.ui.primaryColor = document.getElementById("cfgPrimaryColor").value || "#0f4c81";
        state.ui.bannerActive = document.getElementById("cfgBannerActive").value === "true";
        state.ui.bannerText = document.getElementById("cfgBannerText").value.trim();
        const actor = getCurrentUser();
        const patch = {
          app_title: state.ui.appTitle,
          company_name: state.ui.companyName,
          primary_color: state.ui.primaryColor,
          theme_mode: state.ui.darkMode ? "dark" : "light",
          announcement_banner: state.ui.bannerText || null,
          is_banner_active: state.ui.bannerActive,
          updated_by: actor.id || null,
          updated_at: nowIso()
        };
        const saveButton = document.getElementById("btnSaveUiConfig");
        if (saveButton.disabled) return;
        saveButton.disabled = true;
        showWriteIssue("admin", "");
        enqueueWrite("حفظ إعدادات الواجهة", async () => {
          try {
            if (uiSettingsId) { await dbUpdate("ui_settings", uiSettingsId, patch); }
            else { const created = await dbInsert("ui_settings", patch); uiSettingsId = created.id; }
          } catch (error) {
            showWriteIssue("admin", writeIssueText("حفظ إعدادات الواجهة", error));
            return;
          } finally { saveButton.disabled = false; }
          addAuditLog("الإدارة", "تحديث إعدادات الواجهة", "-", "-");
          saveState();
          showToast("تم حفظ إعدادات الواجهة");
        });
        applyUiTheme();
      });

      document.getElementById("lookupTypeSelect").addEventListener("change", syncBranchLookupFields);
      document.getElementById("lookupImportType").addEventListener("change", syncBranchLookupFields);
      document.getElementById("btnImportLookupExcel").addEventListener("click", importLookupExcel);

      document.getElementById("btnAddLookupItem").addEventListener("click", () => {
        const type=document.getElementById("lookupTypeSelect").value;
        if (!canWriteLookup(type)) { showToast("ليس لديك صلاحية إضافة عناصر لهذه القائمة"); return; }
        const field=document.getElementById("lookupValueInput"), val=field.value.trim();
        if (!val) return;
        const codeField=document.getElementById("lookupBranchCodeInput"), code=codeField.value.trim();
        let spec, key=type+":"+(type==="branch" ? code : val);
        if (pendingLookupCreates.has(key)) return;
        if (type==="branch") {
          if (!/^[1-9]\d{0,2}$/.test(code)) { showToast("كود الفرع يجب أن يكون من رقم إلى 3 أرقام وألا يبدأ بصفر"); return; }
          if (lookupAdminList("branch").some(b=>String(b.code)===String(code))) { showToast("كود الفرع مستخدم بالفعل"); return; }
          spec={table:"branches",row:{id:uuid(),branch_code:code,branch_name:val,is_active:true}};
        } else {
          spec=lookupSpec(type,val);
          if (!spec) return;
          if (lookupAdminList(type).some(x=>x.value===val)) { showToast("القيمة دي موجودة بالفعل في القائمة"); return; }
          spec.value=val;
        }
        pendingLookupCreates.add(key);
        enqueueWrite("إضافة عنصر للقائمة المرجعية",async()=>{
          try {
            const saved=await dbInsert(spec.table,spec.row);
            publishSavedLookup(spec,saved);
            /* v153 — العنصر الجديد يظهر في قائمة الإدارة على طول */
            lookupAdminList(type).push({ id: (saved && saved.id) || spec.row.id,
              value: type === "branch" ? spec.row.branch_name : spec.value,
              code: type === "branch" ? String(spec.row.branch_code) : "", active: true });
            addAuditLog("الإدارة","إضافة عنصر للقائمة",type==="branch"?code:"-",val);
            if (field.value.trim()===val) field.value="";
            if (type==="branch" && codeField.value.trim()===code) codeField.value="";
            saveState(); renderAll(); showToast("تمت إضافة السجل بعد تأكيد الحفظ");
          } finally { pendingLookupCreates.delete(key); }
        });
      });

      document.getElementById("btnCreateUser").addEventListener("click", async () => {
        if (!isActiveAdmin()) {
          setNewUserMessage("err", "إضافة المستخدمين متاحة لمدير النظام النشط فقط.");
          return;
        }
        const fullName = document.getElementById("newUserFullName").value.trim();
        const username = document.getElementById("newUserUsername").value.trim().toLowerCase();
        const email = document.getElementById("newUserEmail").value.trim().toLowerCase();
        const password = document.getElementById("newUserPassword").value;
        const role = document.getElementById("newUserRole").value;

        if (!fullName) { setNewUserMessage("err", "اكتب اسم الموظف."); return; }
        if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
          setNewUserMessage("err", "اسم المستخدم لازم من 3 إلى 32 حرف إنجليزي صغير أو رقم أو . _ - بدون مسافات.");
          return;
        }
        if (!email) { setNewUserMessage("err", "اكتب الإيميل، أو اكتب اسم المستخدم في خانة الإيميل."); return; }
        if (password.length < 8) { setNewUserMessage("err", "كلمة المرور لازم 8 أحرف على الأقل."); return; }

        const btn = document.getElementById("btnCreateUser");
        btn.disabled = true;
        setNewUserMessage("info", "جارٍ إنشاء الحساب على Supabase...");
        try {
          const result = await callAdminUserFunction({
            full_name: fullName,
            username: username,
            email: email,
            password: password,
            role: role
          });
          const created = result.user;
          state.users.push({
            id: created.id,
            username: created.username,
            fullName: created.full_name,
            role: created.role,
            roleId: created.role_id,
            active: true,
            dataScope: created.role === "admin" || created.role === "supervisor" ? "all" : "own",
            permissions: permsForRoleId(created.role_id, created.role)
          });
          profileNames[created.id] = created.full_name;
          addAuditLog("الإدارة", "إضافة مستخدم جديد", "-", `${created.full_name} (${created.role})`);
          saveState();
          renderAll();
          document.getElementById("newUserFullName").value = "";
          document.getElementById("newUserUsername").value = "";
          document.getElementById("newUserEmail").value = "";
          document.getElementById("newUserPassword").value = "";
          setNewUserMessage("ok", "تم إنشاء المستخدم " + created.full_name + " بحساب دخول على Supabase. يدخل بالإيميل " +
            created.email + " أو باسم المستخدم " + created.username + " مع كلمة المرور التي كتبتها.");
          showToast("تمت إضافة المستخدم");
        } catch (e) {
          setNewUserMessage("err", (e && e.message) || "تعذر إنشاء المستخدم.");
        } finally {
          btn.disabled = false;
        }
      });

      const changePasswordBtn = document.getElementById("btnChangePassword");
      if (changePasswordBtn) changePasswordBtn.addEventListener("click", () => { window.openPasswordModal(); });
      const savePasswordBtn = document.getElementById("btnSavePassword");
      if (savePasswordBtn) savePasswordBtn.addEventListener("click", () => { window.savePasswordModal(); });
      const cancelPasswordBtn = document.getElementById("btnCancelPassword");
      if (cancelPasswordBtn) cancelPasswordBtn.addEventListener("click", () => { window.closePasswordModal(); });
      const saveErrorEditBtn = document.getElementById("btnSaveErrorEdit");
      if (saveErrorEditBtn) saveErrorEditBtn.addEventListener("click", () => { window.saveErrorEdit(); });
      const cancelErrorEditBtn = document.getElementById("btnCancelErrorEdit");
      if (cancelErrorEditBtn) cancelErrorEditBtn.addEventListener("click", () => { window.closeErrorEditModal(); });
      const confirmResolveBtn = document.getElementById("btnConfirmResolve");
      if (confirmResolveBtn) confirmResolveBtn.addEventListener("click", () => { window.confirmErrorResolved(); });
      const cancelResolveBtn = document.getElementById("btnCancelResolve");
      if (cancelResolveBtn) cancelResolveBtn.addEventListener("click", () => { window.closeResolveConfirm(); });
      /* v99 — النافذة دي كانت مربوطة بالكيبورد بس (Enter/Esc)، وزرار الماوس
         مكانش ليه أي مستمع فالدوسة مكانت بتعمل حاجة. اتصلحوا هنا. */
      const confirmTransferCaseBtn = document.getElementById("btnConfirmTransferCase");
      if (confirmTransferCaseBtn) confirmTransferCaseBtn.addEventListener("click", () => { window.confirmTransferCase(); });
      const cancelTransferCaseBtn = document.getElementById("btnCancelTransferCase");
      if (cancelTransferCaseBtn) cancelTransferCaseBtn.addEventListener("click", () => { window.closeTransferCaseModal(); });
      document.getElementById("btnRefreshMonitor").addEventListener("click", renderAdminPanels);
      const refreshStorageBtn = document.getElementById("btnRefreshStorage");
      if (refreshStorageBtn) refreshStorageBtn.addEventListener("click", () => { loadStorageStats(); });
      document.getElementById("btnSavePermsModal").addEventListener("click", saveUserPermsModal);
      document.getElementById("btnCancelPermsModal").addEventListener("click", closePermsModal);
    }


    function repairStoredBarcodeParsing() {
      state.transfers.forEach(t=>{
        const parsed=parseCode(t.barcode);
        if(parsed.valid && (String(t.branchCode)!==String(parsed.branchCode) || ((storedBarcodeYear(t.year) !== parsed.year) || String(t.year).trim().length !== 4) || Number(t.month)!==Number(parsed.month) || String(t.seq)!==String(parsed.seq))) {
          t.branchCode=parsed.branchCode; t.branchName=parsed.branchName; t.year=parsed.year; t.month=parsed.month; t.seq=parsed.seq;
          const patch={branch_code:String(parsed.branchCode),branch_name:parsed.branchName,code_year:parsed.year,code_month:Number(parsed.month),sequence_no:parsed.seq};
          enqueueWrite("تصحيح قراءة الكود "+t.barcode,()=>dbUpdate("transfers",t.id,patch));
        }
      });
    }

    /* ============================================================
       v38 — سجل متابعة الأخطاء: قراءة فقط.
       المصدر الأساسي: أحداث دورة الحياة اللي البرنامج بيكتبها أصلاً
       (ERROR_LOGGED / ERROR_UPDATED / ERROR_RESOLVED_DELIVERED وأرشفة
       سجل الخطأ) وكلها شايلة الكود والحركة والمسؤول والوقت.
       السجلات القديمة اللي اتسجلت قبل ما الأحداث دي تتكتب مالهاش أحداث،
       فبيتملي التاريخ بتاعها من أعمدة السجل نفسه: created_at/created_by
       للتسجيل، و resolved_at/archived_by للحل — ومكتوب جنبها إنها من السجل.
       ============================================================ */
    const ERROR_LOG_TYPES = {
      ERROR_LOGGED: "تسجيل خطأ",
      ERROR_UPDATED: "تعديل بيانات الخطأ",
      ERROR_RESOLVED: "تم الحل والتحويل لمستلم صحيح",
      /* أحداث قديمة اتكتبت قبل v39 لو القيد كان سمح بيها */
      ERROR_RESOLVED_DELIVERED: "تم الحل والتحويل لمستلم صحيح"
    };

    function errorLogFallbackRows(err) {
      const base = {
        accN: err.accN || "",
        patientName: err.patientName || "",
        branch: err.branch || "-",
        fromRecord: true
      };
      const rows = [
        Object.assign({}, base, {
          key: "rec-open-" + err.id,
          at: err.createdAt || "",
          atText: err.createdAtText || formatTimestamp(err.createdAt),
          action: "تسجيل خطأ",
          actor: err.createdByName || "-",
          details: [err.mistake, err.notes].filter(Boolean).join(" | ")
        })
      ];
      if (err.resolved) {
        rows.push(Object.assign({}, base, {
          key: "rec-res-" + err.id,
          at: err.resolvedAt || err.archivedAt || "",
          atText: formatTimestamp(err.resolvedAt || err.archivedAt),
          action: "تم الحل والتحويل لمستلم صحيح",
          actor: err.archivedByName || "-",
          details: err.archiveReason || ""
        }));
      }
      return rows;
    }

    function buildErrorLogRows() {
      /* v39 — النطاق بصاحب الخطأ (created_by) مش بمنفذ الحركة، فتعديل أو حل من حد تاني
         على خطأ بتاعي بيظهر في تاريخه.
         v89 — السجل ده بقى لسطورك إنت بس، حتى للأدمن والمشرف. */
      const myErrors = screenRows(state.errors, "createdBy", "errorlog");
      const myCodes = {};
      myErrors.forEach(function (e) { if (e.accN) myCodes[String(e.accN)] = true; });
      const scoped = scopeChoice("errorlog") === "all";
      const errByCode = {};
      myErrors.forEach(function (e) {
        const c = String(e.accN || "");
        if (c && !errByCode[c]) errByCode[c] = e;
      });

      const codesWithEvents = {};
      const codesWithResolve = {};
      const rows = [];

      state.lifecycle.forEach(function (ev) {
        const code = String(ev.barcode || "");
        if (!code) return;
        if (!scoped && !myCodes[code]) return;
        const isErrorEvent = Boolean(ERROR_LOG_TYPES[ev.type]) ||
          (ev.type === "ARCHIVED" && String(ev.title || "").indexOf("سجل خطأ") !== -1);
        if (!isErrorEvent) return;
        const err = errByCode[code];
        codesWithEvents[code] = true;
        if (ev.type === "ERROR_RESOLVED" || ev.type === "ERROR_RESOLVED_DELIVERED") codesWithResolve[code] = true;
        rows.push({
          key: "ev-" + ev.id,
          at: ev.createdAt || "",
          atText: formatTimestamp(ev.createdAt) || ev.at || "",
          accN: code,
          patientName: err ? (err.patientName || "") : "",
          branch: ev.branchName || (err ? err.branch : "") || "-",
          action: ERROR_LOG_TYPES[ev.type] || ev.title || ev.type,
          actor: ev.actorName || "-",
          details: ev.details || "",
          fromRecord: false
        });
      });

      myErrors.forEach(function (err) {
        const code = String(err.accN || "");
        const fallback = errorLogFallbackRows(err);
        if (!codesWithEvents[code]) {
          rows.push.apply(rows, fallback);
          return;
        }
        /* فيه أحداث، بس السجل متحل من غير حدث حل مسجل — نكمّل الحل من السجل */
        if (err.resolved && !codesWithResolve[code] && fallback[1]) rows.push(fallback[1]);
      });

      rows.sort(function (a, b) { return (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0); });
      return rows;
    }

    const ERROR_LOG_RENDER_CAP = 500;

    function renderErrorLogTable() {
      const body = document.getElementById("errorLogTableBody");
      if (!body) return;
      const input = document.getElementById("searchErrorLogInput");
      const rawQ = String(input ? input.value : "").trim();
      const q = rawQ.toLowerCase();
      const all = buildErrorLogRows();
      const matched = !q ? all : all.filter(function (r) {
        return [r.accN, r.patientName, r.branch, r.action, r.actor, r.details]
          .map(function (v) { return String(v || ""); })
          .join(" ")
          .toLowerCase()
          .indexOf(q) !== -1;
      });
      const shown = matched.slice(0, ERROR_LOG_RENDER_CAP);

      /* v93 — نفس قاعدة شيت الأخطاء على سجل المتابعة: عمود اسم المريض
         يختفي لو كل السطور الظاهرة مفيهاش اسم. */
      const logHasName = shown.some(function (r) { return String(r.patientName || "").trim() !== ""; });
      const logCols = logHasName ? 7 : 6;
      const logTableEl = document.getElementById("errorLogTable");
      if (logTableEl) logTableEl.classList.toggle("no-patient", !logHasName);

      const countEl = document.getElementById("errorLogCount");
      if (countEl) countEl.textContent = String(matched.length);
      const hintEl = document.getElementById("errorLogHint");
      if (hintEl) {
        const parts = [];
        if (q) parts.push("من إجمالي " + all.length + " حركة");
        if (matched.length > shown.length) parts.push("بيتم عرض أول " + shown.length + " حركة، استخدم البحث لتضييق النتائج");
        hintEl.textContent = parts.join(" — ");
      }

      const emptyRow = q
        ? `<tr><td colspan="${logCols}" style="text-align:center;color:var(--muted);">مفيش أي حركة مطابقة لـ «${escapeHtml(rawQ)}»</td></tr>`
        : `<tr><td colspan="${logCols}" style="text-align:center;color:var(--muted);">مفيش أي حركة مسجلة على الأخطاء لسه</td></tr>`;

      body.innerHTML = shown.length
        ? shown.map(function (r) {
            return `<tr>
            <td>${escapeHtml(r.atText || "-")}</td>
            <td><strong>${escapeHtml(r.accN || "-")}</strong></td>
            <td>${escapeHtml(r.patientName || "-")}</td>
            <td>${escapeHtml(r.branch || "-")}</td>
            <td>${escapeHtml(r.action || "-")}${r.fromRecord ? ` <span style="font-size:10px;color:var(--muted);">(من بيانات السجل)</span>` : ""}</td>
            <td>${escapeHtml(r.actor || "-")}</td>
            <td>${escapeHtml(r.details || "-")}</td>
          </tr>`;
          }).join("")
        : emptyRow;
    }

    function renderExceptionsTable() {
      const body = document.getElementById("exceptionsTableBody");
      if (!body) return;
      const input = document.getElementById("exceptionsSearchInput");
      const q = String(input ? input.value : "").trim().toLowerCase();
      /* v64 — الجدول بيعرض المفتوح بس: سطر تحويله اتسجل مستلم صحيح بقى «مكتمل»،
         ومكانه لوحة «إظهار المكتمل» تحت. مفيش سطر مكتمل بيعدّي كأنه شغل مفتوح. */
      const allRows = screenRows(state.exceptions || [], "approvedBy", "exceptions").filter((x) => !x.archived);
      const linkedOf = function (x) {
        return state.transfers.find(function (t) {
          return (x.transferId && sameId(t.id, x.transferId)) || (x.barcode && t.barcode === x.barcode);
        }) || null;
      };
      const completedRows = allRows.filter(function (x) {
        const linked = linkedOf(x);
        return Boolean(linked) && linked.status === "delivered_to_sorting";
      });
      const openRows = allRows.filter(function (x) {
        const linked = linkedOf(x);
        return !(Boolean(linked) && linked.status === "delivered_to_sorting");
      });
      const completedBtn = document.getElementById("btnExceptionsCompleted");
      if (completedBtn) {
        completedBtn.textContent = "إظهار المكتمل (" + completedRows.length + ")";
        completedBtn.setAttribute("aria-expanded", String(exceptionsCompletedShown));
      }
      const rows = openRows
        .filter((x) => {
          if (!q) return true;
          return [x.barcode, x.branchName, x.grantedBy, x.internalResp, x.notes, x.approvedByName]
            .some((v) => String(v || "").toLowerCase().includes(q));
        });
      const countEl = document.getElementById("exceptionsCount");
      if (countEl) countEl.textContent = rows.length;
      renderExceptionsCompleted();
      body.innerHTML = rows.length
        ? rows.map((x) => {
            /* v61 — السجل ما يصدّقش سطره لوحده: بيعرض حالة التحويل الحقيقية،
               والاستثناء اللي تحويله اتقفل بيتقفل بزرار أرشفة صريح (كتابة حقيقية بسبب). */
            const linked = linkedOf(x);
            const st = linked ? (STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" }) : null;
            const settled = Boolean(linked) && linked.status === "delivered_to_sorting";
            const statusCell = st
              ? `<span class="badge ${st.cls}">${escapeHtml(st.text)}</span>` + (settled ? ` <span class="badge b-amber">الاستثناء مكتمل</span>` : "")
              : '<span style="font-size:11px;color:var(--muted);">التحويل غير موجود في الصفحة</span>';
            const canClose = settled && canArchiveRow("exception", x);
            const actionCell = settled
              ? `<button type="button" class="btn-warning" style="padding:4px 9px;font-size:11px;" ${canClose ? "" : "disabled"} title="${canClose ? "أرشفة الكود كله مع بياناته" : "الأرشفة متاحة لسجلاتك أو حسب صلاحية الأرشفة"}" data-onclick="archiveRecord('exception','${escapeHtml(x.id)}')">أرشفة الكود</button>`
              : '<span style="font-size:11px;color:var(--muted);">مفتوح</span>';
            return `<tr>
            <td>${escapeHtml(x.approvedAtText || x.createdAt || "-")}</td>
            <td>${escapeHtml(x.barcode || "-")}</td>
            <td>${escapeHtml(x.branchName || "-")}</td>
            <td>${escapeHtml((linked && linked.patientName) || "-")}</td>
            <td>${escapeHtml((linked && linked.contract) || "-")}</td>
            <td>${escapeHtml(x.grantedBy || "-")}</td>
            <td>${escapeHtml(x.internalResp || "-")}</td>
            <td>${escapeHtml(x.notes || "-")}</td>
            <td>${escapeHtml(x.approvedByName || "-")}</td>
            <td>${statusCell}</td>
            <td>${actionCell}</td>
          </tr>`;
          }).join("")
        : `<tr><td colspan="11" style="text-align:center;color:var(--muted);">لا توجد استثناءات مسجلة</td></tr>`;
    }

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

    function cashDigits(value) {
      return String(value == null ? "" : value).replace(/[^0-9]/g, "");
    }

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
    function cashNormPayerName(value) {
      let s = String(value == null ? "" : value);
      if (window.AlfaCore && typeof window.AlfaCore.toAsciiDigits === "function") {
        s = window.AlfaCore.toAsciiDigits(s);
      }
      s = s.replace(/[\u0640]/g, "").replace(/[\u064B-\u0652\u0670]/g, "");
      s = s.replace(/[\u0623\u0625\u0622]/g, "\u0627").replace(/\u0649/g, "\u064A").replace(/\u0629/g, "\u0647");
      s = s.replace(/\s+/g, " ").trim().toLowerCase();
      return s;
    }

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
    function cashExcludedLines() {
      return String(cashState.excludedText || "")
        .split(/\r?\n/)
        .map(function (line) { return String(line).replace(/\s+/g, " ").trim(); })
        .filter(Boolean);
    }

    /* v148 — قاعدة السطر واحدة في التحليل وفي الملاحظة:
       الأرقام كود بس لو هي في أول السطر. «قائمه 2025» سطر اسم كامل،
       مش كود 2025 + اسم «قائمه» (ده كان بيطابق شركة بالغلط في الملاحظة
       وهو مش مستثنى فعلًا). */
    const CASH_EXCLUDED_LEAD_CODE = /^([0-9\u0660-\u0669\u06F0-\u06F9]+)(?![0-9\u0660-\u0669\u06F0-\u06F9])/;
    function cashExcludedLineParts(line) {
      const text = String(line == null ? "" : line).replace(/\s+/g, " ").trim();
      const lead = text.match(CASH_EXCLUDED_LEAD_CODE);
      const codePart = lead ? lead[1] : "";
      const digits = codePart ? cashDigits(codePart).replace(/^0+/, "") : "";
      const rest = codePart ? text.slice(codePart.length).replace(/^[\s\-–—:·•]+/, "").trim() : text;
      const nameSource = codePart ? rest : text;
      const parts = nameSource.split(/[·•,،;؛\|]+/).map(function (x) { return cashNormPayerName(x); }).filter(Boolean);
      return { text: text, codePart: codePart, digits: digits, rest: rest, parts: parts };
    }

    function cashParseExcluded() {
      const map = {};
      cashExcludedLines().forEach(function (line) {
        const p = cashExcludedLineParts(line);
        if (p.digits) map["id:" + p.digits] = true;
        const nameKey = cashNormPayerName(p.rest);
        if (nameKey) map["name:" + nameKey] = true;
        p.parts.forEach(function (k) {
          if (k) map["name:" + k] = true;
        });
      });
      cashState.excluded = map;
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

    /* v128 — قراءة كود من اسم الملف بأكتر من شكل:
       فرع-فترة-تسلسل (197-26-12-00125 أو 197261200125)،
       أو التسلسل الأول والفرع في الآخر (00125-12-26-197). */
    function cashCodeFromFileName(name) {
      const base = String(name || "").replace(/\.[^.]+$/, "");
      const runs = base.match(/\d+/g) || [];
      if (!runs.length) return { branch: "", digits: "" };
      const concat = runs.join("");
      let br = cashBranchFromDigits(concat);
      if (br) return { branch: br, digits: concat };
      if (runs.length >= 3) {
        const api = window.AlfaCodes;
        const last = String(runs[runs.length - 1]).replace(/^0+/, "");
        const knownLast = api && api.BRANCHES && api.BRANCHES[last];
        if (knownLast) {
          const seq = runs[0];
          const mm = runs.length >= 4 ? runs[runs.length - 3] : runs[1];
          const yy = runs.length >= 4 ? runs[runs.length - 2] : runs[2];
          const rebuilt = last + yy + mm + seq;
          br = cashBranchFromDigits(rebuilt);
          if (br) return { branch: br, digits: rebuilt };
        }
      }
      return { branch: "", digits: concat };
    }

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
    async function cashEnsureReceipts(codes) {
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
      if (!need.length || !sb) return;
      for (let i = 0; i < need.length; i += 200) {
        const batch = need.slice(i, i + 200);
        try {
          const res = await sb.from("transfers").select("*").in("barcode_full", batch);
          if (res.error) throw res.error;
          (res.data || []).forEach(function (r) {
            const d = cashDigits(r.barcode_full);
            if (!d) return;
            const prev = cashFetchedReceipts.get(d);
            if (prev && prev.archived && !r.is_archived) cashFetchedReceipts.set(d, mapTransferRow(r));
            else if (!prev) cashFetchedReceipts.set(d, mapTransferRow(r));
          });
          /* الأكواد اللي مالهاش سطر: بنسجلها فاضية عشان ما نسألش عنها تاني */
          batch.forEach(function (d) { if (!cashFetchedReceipts.has(d)) cashFetchedReceipts.set(d, null); });
        } catch (e) { /* الشبكة ما تمنعش الشاشة */ }
      }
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
      try { await cashEnsureReceipts((cashState.report && cashState.report.codes || []).map(function (c) { return c.code || c; })); } catch (e) {}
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

    /* ============================================================
       v168 — الفولدر بيتفضل محفوظ على الجهاز، وبيتفتح تاني بزرار واحد.
       المقبض (FileSystemDirectoryHandle) بيتخزن في IndexedDB على الجهاز
       ده بس. المتصفح بيسأل إذن القراءة من جديد بعد كل تحميل، فالزرار
       بيطلب الإذن جوه نفس الضغطة وبعدها بيقرا الفولدر ويطابق لوحده.
       ============================================================ */
    const CASH_FOLDER_LAST = "last";
    function cashFolderBranchKey(code) { return "branch:" + String(code || ""); }

    async function cashRememberFolder(handle, branchOverride) {
      const h = handle || cashState.mainHandle;
      if (!h) return;
      const at = nowIso();
      const name = String(h.name || "");
      /* v168 — الفرع اللي كان مختار وقت ما الفولدر اتفتح، عشان كل فرع
         يفتكر فولدره هو */
      const code = String(branchOverride == null ? (cashActiveBranch() || "") : branchOverride);
      try { await cashIdbPut(CASH_IDB_FOLDERS, { key: CASH_FOLDER_LAST, name: name, handle: h, branch: code, at: at }); } catch (e) {}
      if (code) {
        try { await cashIdbPut(CASH_IDB_FOLDERS, { key: cashFolderBranchKey(code), name: name, handle: h, branch: code, at: at }); } catch (e) {}
      }
      cashState.remembered = { name: name, handle: h, branch: code, at: at, openNow: true, perBranch: false };
      try { cashRenderFolder(); } catch (e) {}
    }

    async function cashLoadRemembered() {
      const code = String(cashActiveBranch() || "");
      let rows = [];
      try { rows = await cashIdbAll(CASH_IDB_FOLDERS); } catch (e) { rows = []; }
      const forBranch = code ? rows.filter(function (r) { return r.key === cashFolderBranchKey(code); })[0] : null;
      const last = rows.filter(function (r) { return r.key === CASH_FOLDER_LAST; })[0] || null;
      const rec = forBranch || last;
      if (!rec || !rec.handle) { cashState.remembered = null; try { cashRenderFolder(); } catch (e) {} return; }
      let openNow = false;
      if (cashState.mainHandle && rec.handle && typeof rec.handle.isSameEntry === "function") {
        try { openNow = await rec.handle.isSameEntry(cashState.mainHandle); } catch (e) { openNow = false; }
      }
      cashState.remembered = {
        name: String(rec.name || (rec.handle && rec.handle.name) || ""),
        handle: rec.handle,
        branch: String(rec.branch || ""),
        at: rec.at || "",
        openNow: openNow,
        perBranch: Boolean(forBranch)
      };
      try { cashRenderFolder(); } catch (e) {}
    }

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
    window.cashCopyMissing = function () {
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
    };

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
      const index = window.AlfaCodes.buildIndex(cashState.files);
      const present = [];
      const missing = [];
      cashCodes().forEach(function (code) {
        const d = cashDigits(code);
        const files = window.AlfaCodes.filesForCode(index, d);
        if (files && files.length) present.push({ code: d, files: files });
        else missing.push(d);
      });
      cashState.match = { present: present, missing: missing };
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

    function cashDecide(code, decisionState, reason) {
      const d = cashDigits(code);
      if (!d) return;
      /* v171 — الرفض مبيتقفش على النص: فاضي = رفض من غير ملاحظة (زي الأول) */
      cashState.decisions[d] = {
        state: decisionState,
        reason: decisionState === "rejected" ? String(reason).trim() : "",
        at: nowIso()
      };
      const list = cashReviewList();
      let next = cashState.reviewIdx + 1;
      if (next >= list.length) {
        next = list.findIndex(function (item) { return !cashState.decisions[cashDigits(item.code)]; });
      }
      cashState.reviewIdx = next < 0 ? cashState.reviewIdx : next;
      /* v111 — القرار بيتحفظ على الجهاز عشان يفضل بعد إعادة التحميل (نفس اليوم بس) */
      cashPersistDecisions();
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
    }

    /* ---------------- ٣) الرسم ---------------- */

    function cashMoney(n) {
      const v = Number(n || 0);
      return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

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
        el.innerHTML = escapeHtml("خلصت مراجعة " + (brLabel ? "فرع " + brLabel + " — " : "") + list.length + " كود: صحيح نقدي " + okN + " · مرفوض " + badN + (excN ? " · مستثنى " + excN : "")) +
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

    function cashRenderResults() {
      const counters = document.getElementById("cashCounters");
      const note = document.getElementById("cashResultNote");
      const invalidNote = document.getElementById("cashInvalidNote");
      const ajelNote = document.getElementById("cashAjelNote");
      const body = document.getElementById("cashIssuesBody");
      const presentBody = document.getElementById("cashPresentBody");
      const presentPill = document.getElementById("cashPresentPill");
      if (!body || !presentBody) return;
      const r = cashState.report;
      const m = cashState.match;

      if (!r) {
        if (counters) counters.innerHTML = "";
        if (note) note.textContent = "";
        if (invalidNote) invalidNote.textContent = "";
        if (ajelNote) ajelNote.textContent = "";
        body.innerHTML = '<tr><td colspan="6" class="cash-empty">لسه مفيش تقرير.</td></tr>';
        presentBody.innerHTML = '<tr><td colspan="6" class="cash-empty">لسه مفيش مطابقة.</td></tr>';
        if (presentPill) presentPill.textContent = "0";
        cashSyncPushControls();
        cashPaintDoneBanner();
        return;
      }

      const excludedCount = cashCodesAll().filter(function (c) { return cashIsExcluded(c); }).length;
      const present = cashReviewList().length;
      const missing = m ? Object.keys(cashMissingSet()).length : 0;
      const rejected = cashReviewList().filter(function (it) {
        const dec = cashDecision(it.code);
        return dec && dec.state === "rejected";
      }).length;
      const okCount = cashReviewList().filter(function (it) {
        const dec = cashDecision(it.code);
        return dec && dec.state === "ok";
      }).length;

      if (counters) {
        counters.innerHTML =
          '<span>موجود: ' + present + "</span>" +
          '<span class="cash-miss">ناقص: ' + missing + "</span>" +
          '<span class="cash-bad">مرفوض: ' + rejected + "</span>" +
          '<span class="cash-ok">صحيح نقدي: ' + okCount + "</span>" +
          (excludedCount ? '<span class="cash-mini">مستثنى: ' + excludedCount + "</span>" : "");
      }
      /* v169 — مفيش سطر شرح تحت العدّادات */
      if (note) note.textContent = "";
      if (invalidNote) {
        const invalid = Number((r.stats || {}).invalidCodeRows || 0);
        invalidNote.textContent = invalid ? ("مش كود صحيح: " + invalid + " صف في التقرير (اتشال من المطابقة)") : "";
        invalidNote.className = invalid ? "cash-note cash-miss" : "cash-note";
      }
      if (ajelNote) {
        const ajel = (r.ajelCodes || []).length;
        ajelNote.innerHTML = ajel
          ? ("آجل: " + ajel + " كود بإجمالي " + cashMoney((r.totals || {}).payer) +
             " — الآجل ملوش مراجعة مستندات هنا، مكانه شاشة استلام التحويلات. " +
             '<button type="button" class="btn-light" style="padding:3px 9px;font-size:11px;" data-onclick="cashOpenReceivingForBranch(\'' +
             escapeHtml(cashReportBranchOf({ report: r }).code) + '\')">افتح شاشة الاستلام على الفرع ده</button>')
          : "";
        ajelNote.className = "cash-note";
      }

      const rows = cashIssueRows();
      body.innerHTML = rows.length
        ? rows.map(function (row) {
          const pushed = cashRowPushed(row);
          const picked = !pushed && cashIsSelected(row.digits);
          const failed = cashState.pushFailed[row.digits];
          /* v133 — خانة الملاحظات فاضية للنواقص، والمرفوض فيها سبب الرفض */
          let noteCell = row.missing
            ? '<td><button type="button" class="btn-light" style="padding:3px 8px;font-size:11px;" data-onclick="cashShowDiagnostics(\'' + escapeHtml(row.digits) + '\')">ليه؟</button></td>'
            : "<td>" + escapeHtml(row.note) + "</td>";
          if (pushed) {
            noteCell = noteCell.replace("</td>",
              ' <span class="badge b-green">اتضاف للأخطاء</span></td>');
          } else if (failed) {
            noteCell = noteCell.replace("</td>",
              ' <span class="badge b-red" title="' + escapeHtml(failed) + '">متحفظش</span></td>');
          }
          return '<tr class="' + (pushed ? "cash-pushed" : "") + '">' +
            '<td class="cash-tick">' + (pushed ? "" :
              '<input type="checkbox" data-cash-pick="' + escapeHtml(row.digits) + '"' +
              (picked ? " checked" : "") + ' aria-label="تحديد ' + escapeHtml(row.code) + '" />') + "</td>" +
            "<td><b>" + escapeHtml(row.branch) + "</b></td>" +
            '<td dir="ltr" style="text-align:center;">' + escapeHtml(row.code) + "</td>" +
            "<td>" + escapeHtml(row.name) + "</td>" +
            "<td>" + escapeHtml(row.payer) + "</td>" +
            noteCell +
            "</tr>";
        }).join("")
        : '<tr><td colspan="6" class="cash-empty">مفيش نواقص ولا مرفوض.</td></tr>';

      cashSyncPushControls();

      const list = cashReviewList();
      if (presentPill) presentPill.textContent = String(list.length);
      presentBody.innerHTML = list.length
        ? list.map(function (item, idx) {
          const info = cashByCode(item.code) || {};
          const dec = cashDecision(item.code);
          const badge = !dec
            ? '<span class="badge b-gray">لسه</span>'
            : (dec.state === "ok"
              ? '<span class="badge b-green">مستند صحيح نقدي</span>'
              : '<span class="badge b-red">مرفوض</span>');
          const files = item.files || [];
          const first = files[0] ? files[0].name : "";
          const selDigits = cashDigits(item.code);
          const isSel = cashPreviewIsSelected(selDigits);
          return '<tr class="cash-sel-row' + (isSel ? " is-sel" : "") + '" data-cash-sel="' + escapeHtml(selDigits) + '">' +
            '<td dir="ltr" style="text-align:center;">' + escapeHtml(cashDisplayCode(item.code)) + "</td>" +
            "<td>" + escapeHtml(info.name || "") + "</td>" +
            "<td>" + escapeHtml(info.payer || "") + "</td>" +
            "<td>" + badge + (dec && dec.state === "rejected" && dec.reason ? '<div class="cash-mini">' + escapeHtml(dec.reason) + "</div>" : "") + "</td>" +
            /* v109 — القرار بقى من هنا: قبول أو رفض بسبب، من غير ما نروح لكارت المراجعة */
            '<td class="cash-row-act">' +
              '<button type="button" class="btn-accent cash-mini-btn" data-onclick="cashRowApprove(\'' + escapeHtml(String(item.code).replace(/'/g, "\\'")) + '\')">قبول</button>' +
              '<button type="button" class="btn-danger cash-mini-btn" data-onclick="cashRowRejectOpen(\'' + escapeHtml(String(item.code).replace(/'/g, "\\'")) + '\')">رفض</button>' +
            "</td>" +
            "</tr>" + cashRowRejectRow(item);
        }).join("")
        : '<tr><td colspan="5" class="cash-empty">مفيش أكواد ليها مستند لسه.</td></tr>';

      cashBindRowRejectInput();
      /* v118 — لوحة المعاينة بتترسم مع الجدول، والكود المختار هو اللي بيتعرض */
      cashPreviewPaint();
      cashPaintDoneBanner();
    }

    /* ---------------- ٤) المراجعة ---------------- */

    window.cashOpenReview = function (idx) {
      cashState.reviewIdx = Number(idx) || 0;
      renderCashScreen();
      const card = document.getElementById("cashReviewCard");
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    window.cashPrev = function () {
      const list = cashReviewList();
      if (!list.length) return;
      cashState.reviewIdx = (cashState.reviewIdx - 1 + list.length) % list.length;
      renderCashScreen();
    };

    window.cashNext = function () {
      const list = cashReviewList();
      if (!list.length) return;
      cashState.reviewIdx = (cashState.reviewIdx + 1) % list.length;
      renderCashScreen();
    };

    window.cashApprove = function () {
      const item = cashReviewCurrent();
      if (!item) return;
      cashDecide(item.code, "ok", "");
    };

    window.cashReject = function () {
      const item = cashReviewCurrent();
      if (!item) return;
      const input = document.getElementById("cashRejectReason");
      cashDecide(item.code, "rejected", input ? input.value : "");
    };

    window.cashPickFile = function (name) {
      const item = cashReviewCurrent();
      if (!item) return;
      const file = (item.files || []).find(function (f) { return f.name === name; });
      if (file) cashLoadPreview(file, true);
    };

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

    function cashRenderReview() {
      const panel = document.getElementById("cashReviewPanel");
      const pill = document.getElementById("cashReviewPill");
      if (!panel) return;
      const list = cashReviewList();
      if (!list.length) {
        if (pill) pill.textContent = "0 / 0";
        panel.innerHTML = '<div class="cash-empty">مفيش أكواد ليها مستند لسه. اختَر التقرير والفولدر واعمل مطابقة.</div>';
        return;
      }
      const item = cashReviewCurrent();
      const idx = Math.max(0, cashState.reviewIdx);
      const info = cashByCode(item.code) || {};
      const row = cashRowOf(item.code) || {};
      const dec = cashDecision(item.code);
      const done = list.filter(function (x) { return Boolean(cashDecision(x.code)); }).length;
      if (pill) pill.textContent = done + " / " + list.length;

      const files = item.files || [];
      const fileList = files.length > 1
        ? '<ul class="cash-filelist">' + files.map(function (f) {
          return '<li><button type="button" data-onclick="cashPickFile(\'' + escapeHtml(String(f.name).replace(/'/g, "\\'")) + '\')">' + escapeHtml(f.name) + "</button></li>";
        }).join("") + "</ul>"
        : (files[0] ? '<p class="cash-mini" style="margin-top:6px;">الملف: ' + escapeHtml(cashFileLabel(files[0].name)) + "</p>" : "");

      const reasons = (state.lookups && state.lookups.mistakes ? state.lookups.mistakes : []);
      const datalist = '<datalist id="cashReasonsDatalist">' + reasons.map(function (r) {
        return '<option value="' + escapeHtml(r) + '"></option>';
      }).join("") + "</datalist>";

      const meta = [];
      meta.push("الاسم: " + (info.name || "—"));
      meta.push("الشركة: " + (info.payer || "—"));
      if (info.contract) meta.push("التعاقد: " + info.contract);
      meta.push("نقدي: " + cashMoney(row.cash) + (Number(row.payer || 0) ? " · آجل: " + cashMoney(row.payer) : "") + (Number(row.rowCount || 1) > 1 ? " (الكود في " + (row.rowCount === 2 ? "سطرين" : row.rowCount + " سطور") + ")" : ""));
      if (row.day) meta.push("تاريخ التسجيل: " + row.day);

      panel.innerHTML =
        '<div class="cash-review-grid">' +
          '<div>' +
            '<div class="cash-preview" id="cashPreviewBox"><span class="cash-mini">بفتح الملف…</span></div>' +
            fileList +
          "</div>" +
          "<div>" +
            '<div class="cash-code-big">' + escapeHtml(cashDisplayCode(item.code)) + "</div>" +
            '<p class="cash-note" style="margin-top:6px;">' + meta.map(escapeHtml).join("<br>") + "</p>" +
            (dec ? '<p class="cash-note">القرار الحالي: <b>' +
              (dec.state === "ok" ? "مستند صحيح نقدي" : "مرفوض — " + escapeHtml(dec.reason || "")) + "</b></p>" : "") +
            '<div class="cash-review-actions">' +
              '<button type="button" class="btn-accent" data-onclick="cashApprove()">مستند صحيح نقدي</button>' +
            "</div>" +
            '<div class="field" style="margin-top:10px;">' +
              '<label for="cashRejectReason">سبب الرفض (لو هترفض)</label>' +
              '<input type="text" id="cashRejectReason" list="cashReasonsDatalist" placeholder="اكتب سبب الرفض اللي هيظهر في شيت الأخطاء" value="' + escapeHtml(cashState.reasonDraft || "") + '" />' +
            "</div>" +
            datalist +
            '<div class="cash-review-actions">' +
              '<button type="button" class="btn-danger" data-onclick="cashReject()">رفض الكود</button>' +
            "</div>" +
            '<div class="cash-review-actions">' +
              '<button type="button" class="btn-light" data-onclick="cashPrev()">السابق</button>' +
              '<button type="button" class="btn-light" data-onclick="cashNext()">التالي</button>' +
              '<span class="cash-mini">' + (idx + 1) + " من " + list.length + "</span>" +
            "</div>" +
          "</div>" +
        "</div>";

      const reasonEl = document.getElementById("cashRejectReason");
      if (reasonEl && !reasonEl.dataset.bound) {
        reasonEl.dataset.bound = "1";
        reasonEl.addEventListener("input", function () { cashState.reasonDraft = reasonEl.value; });
      }
      /* v109 — الكارت ده مخفي، فمفيش لزوم نفتح معاينة جواه مع كل رسم */
      const reviewCardEl = document.getElementById("cashReviewCard");
      if (files[0] && reviewCardEl && !reviewCardEl.hidden) cashLoadPreview(files[0], false);
    }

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

    /* ============================================================
       v103 — «أضف إلى أخطاء الفروع»: أول كتابة حقيقية من الشاشة دي.
       بتروح على transfer_errors بنفس شكل سطر الخطأ اللي شاشة الأخطاء
       بتكتبه بنفسها (نفس الأعمدة ونفس القيم)، من غير أي جدول جديد
       ومن غير ما تلمس سجل الاستلام.
       ============================================================ */
    function cashIsSelected(digits) {
      return cashState.selected[digits] !== false;
    }

    /* حماية من التكرار بعد إعادة تحميل الصفحة: لو فيه سطر مفتوح في شيت
       الأخطاء بنفس الكود ونفس نوع الخطأ، يبقى الكود ده اتضاف خلاص. */
    function cashAlreadyInSheet(digits, mistake, isMissing) {
      const list = state.errors || [];
      const wantMistake = String(mistake || "").trim();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e || e.archived) continue;
        if (String(e.accN || "") !== String(digits || "")) continue;
        /* v158 — سطر النقص كان بيتكتب بنوع فاضي (النسخ القديمة) وبقى «نقدي بدون مستند»
           من v156. الاتنين نفس السطر، وإلا الكود يتضاف مرتين بعد أول إعادة تحميل. */
        const eMistake = String(e.mistake || "").trim();
        const accept = isMissing
          ? ["", CASH_MISSING_MISTAKE]
          : [wantMistake];
        if (!isMissing && wantMistake === CASH_REJECTED_FALLBACK_MISTAKE) accept.push("");
        if (accept.indexOf(eMistake) === -1) continue;
        return e;
      }
      return null;
    }

    function cashRowPushed(row) {
      const wantMistake = row.ajel === true ? CASH_AJEL_MISTAKE : row.note;
      return cashState.pushed[row.digits] || cashAlreadyInSheet(row.digits, wantMistake, row.missing === true);
    }

    function cashPushableRows() {
      return cashIssueRows().filter(function (row) {
        if (cashIsExcluded(row.digits)) return false;
        return cashIsSelected(row.digits) && !cashRowPushed(row);
      });
    }

    /* بيعكس حالة زرار الإضافة وعلامة «تحديد الكل» على اللي ظاهر */
    function cashSyncPushControls() {
      const btn = document.getElementById("cashPushBtn");
      const all = document.getElementById("cashSelectAll");
      const rows = cashIssueRows();
      const open = rows.filter(function (r) { return !cashRowPushed(r); });
      const picked = open.filter(function (r) { return cashIsSelected(r.digits); });
      if (btn) {
        btn.textContent = "أضف إلى أخطاء الفروع" + (picked.length ? " (" + picked.length + ")" : "");
        btn.disabled = cashState.pushBusy || picked.length === 0;
      }
      if (all) {
        all.checked = open.length > 0 && picked.length === open.length;
        all.indeterminate = picked.length > 0 && picked.length < open.length;
        all.disabled = open.length === 0;
      }
      /* v136 — «مستثنى ومش داخل الشيت: N» جنب زرار الإضافة */
      const exclNote = document.getElementById("cashSheetExcludedNote");
      if (exclNote) {
        const nEx = cashCodesAll().filter(function (c) { return cashIsExcluded(c); }).length;
        exclNote.textContent = nEx ? ("مستثنى ومش داخل الشيت: " + nEx + " كود") : "";
      }
      const note = document.getElementById("cashPushNote");
      if (note) {
        const res = cashState.pushResult;
        let html = cashState.pushNote ? escapeHtml(cashState.pushNote) : "";
        if (res) {
          const bits = [];
          if (res.ok) bits.push("اتضاف " + res.ok + " سطر لشيت أخطاء الفروع.");
          if (res.failed && res.failed.length) {
            bits.push("متحفظش " + res.failed.length + " سطر: " +
              res.failed.map(function (f) { return f.code + " — " + f.message; }).join(" · "));
          }
          if (bits.length) html += (html ? "<br>" : "") + escapeHtml(bits.join(" "));
          if (res.failed && res.failed.length) {
            html = '<div class="cash-push-bad">' + html + "</div>";
          }
        }
        note.innerHTML = html;
      }
    }

    /* v158 — لوحة نتيجة الإضافة: بتفضل على الشاشة لحد ما تتقفل */
    const PUSH_RESULT_CLASS = { "اتضاف": "b-green", "متحفظش": "b-red", "موجود في الشيت قبل كده": "b-amber", "مش متحدد": "b-gray", "قيد الحفظ": "b-gray" };
    function renderPushResults() {
      const card = document.getElementById("cashPushResultCard");
      const body = document.getElementById("cashPushResultBody");
      const note = document.getElementById("cashPushResultNote");
      if (!card || !body) return;
      const r = cashState.pushResult;
      if (!r || !r.rows || !r.rows.length) { card.style.display = "none"; body.innerHTML = ""; if (note) note.textContent = ""; return; }
      card.style.display = "";
      const counts = {};
      r.rows.forEach(function (x) { counts[x.status] = (counts[x.status] || 0) + 1; });
      if (note) {
        note.textContent = "اتضاف فعليًا: " + (counts["اتضاف"] || 0) +
          " · متحفظش: " + (counts["متحفظش"] || 0) +
          " · موجود في الشيت قبل كده: " + (counts["موجود في الشيت قبل كده"] || 0) +
          " · مش متحدد: " + (counts["مش متحدد"] || 0) +
          " — من " + r.rows.length + " سطر · " + formatTimestamp(r.at) +
          (r.verified === false ? " · مش قادرين نتأكد من القراءة" : "");
      }
      body.innerHTML = r.rows.map(function (x) {
        const cls = PUSH_RESULT_CLASS[x.status] || "b-gray";
        return '<tr><td dir="ltr">' + escapeHtml(x.code || "-") + "</td>" +
          "<td>" + escapeHtml(x.name || "-") + "</td>" +
          "<td>" + escapeHtml(x.branch || "-") + "</td>" +
          "<td>" + escapeHtml(x.mistake || "-") + "</td>" +
          '<td><span class="badge ' + cls + '">' + escapeHtml(x.status) + "</span>" +
          (x.message ? " " + escapeHtml(x.message) : "") + "</td></tr>";
      }).join("");
    }
    window.closePushResults = function () {
      cashState.pushResult = null;
      renderPushResults();
    };
    window.copyPushResults = function () {
      const r = cashState.pushResult;
      if (!r || !r.rows || !r.rows.length) { showToast("مفيش نتيجة إضافة على الشاشة"); return; }
      const lines = ["Acc.N	الاسم	الفرع	نوع الخطأ	النتيجة"];
      r.rows.forEach(function (x) {
        lines.push([x.code || "-", x.name || "-", x.branch || "-", x.mistake || "-", x.status + (x.message ? " — " + x.message : "")].join("	"));
      });
      const text = "نتيجة الإضافة لشيت أخطاء الفروع\n" + lines.join("\n");
      const done = function () { showToast("اتنسخت نتيجة الإضافة"); };
      const fallback = function () {
        try {
          const ta = document.createElement("textarea");
          ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          document.execCommand("copy"); document.body.removeChild(ta); done();
        } catch (e) { showToast("النسخ مش متاح في المتصفح ده"); }
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(fallback);
          return;
        }
      } catch (e) {}
      fallback();
    };

    window.cashToggleAllRows = function (on) {
      cashIssueRows().forEach(function (row) {
        if (!cashRowPushed(row)) cashState.selected[row.digits] = Boolean(on);
      });
      cashRenderResults();
    };

    window.cashPickRow = function (digits, on) {
      cashState.selected[cashDigits(digits)] = Boolean(on);
      cashSyncPushControls();
    };

    /* شكل السطر اللي بيتبعت — نفس أعمدة transfer_errors زي شاشة الأخطاء */
    function cashErrorPayload(row, existing, me, now) {
      const parts = cashPartsOf(row.digits);
      const info = cashByCode(row.digits) || {};
      const isMissing = row.missing === true;
      const isAjel = row.ajel === true;
      const branchObj = (BRANCHES || []).find(function (b) { return String(b.code) === String(parts.branch); });
      const contractText = info.payer || info.contract || "";
      /* v156 — مفيش صف بيتكتب بنوع خطأ فاضي:
         ناقص → «نقدي بدون مستند»، ومرفوض → سبب الرفض زي ما هو. */
      const mistakeText = isAjel
        ? CASH_AJEL_MISTAKE
        : (isMissing
          ? CASH_MISSING_MISTAKE
          : (String(row.note || "").trim() || CASH_REJECTED_FALLBACK_MISTAKE));
      /* v161 — أحمد مش عايز أي كلام في خانة الملاحظات: نوع الخطأ بس.
         سبب الرفض بيتحفظ في نوع الخطأ نفسه، والناقص نوعه «نقدي بدون مستند». */
      const notesText = null;
      return {
        transfer_id: existing ? existing.id : null,
        is_manual_entry: !existing,
        branch_code: parts.branch || null,
        branch: branchObj ? (branchObj.name + " (" + formatBranch3(branchObj.code) + ")") : (parts.branch || "-"),
        acc_n: row.digits,
        patient_name: info.name || null,
        contract: contractText || null,
        contract_id: (lookupIds.contracts && lookupIds.contracts[contractText]) || null,
        mistake: mistakeText,
        error_catalog_id: (lookupIds.mistakes && lookupIds.mistakes[mistakeText]) || null,
        notes: notesText,
        code_year: parts.year || null,
        code_month: parts.month || null,
        is_resolved: false,
        created_by: me.id || null,
        created_at: now,
        updated_by: me.id || null,
        updated_at: now,
        is_archived: false
      };
    }

    function cashScrollDoneBanner() {
      const el = document.getElementById("cashDoneBanner");
      if (el && !el.hidden) { try { el.scrollIntoView({ block: "center" }); } catch (e) { /* مش مشكلة */ } }
    }

    /* v156 — نوع الخطأ لازم يكون في قائمة الأنواع، وإلا يترفع بمعرّف فاضي.
       بنضيفه مرة واحدة لو مش موجود (وبنرجّعه لو كان معطّل). */
    async function ensureMistakeType(name) {
      const clean = String(name || "").trim();
      if (!clean) return null;
      const known = lookupAdminList("mistake").find(function (x) { return x.value === clean; });
      if (known) {
        if (!known.active) {
          try {
            await dbUpdate("error_catalog", known.id, { is_active: true, updated_at: nowIso() });
            known.active = true;
            applyLookupActiveLocally("mistake", known);
          } catch (e) { console.warn("ensureMistakeType reactivate failed", e); }
        }
        lookupIds.mistakes[clean] = known.id;
        if (!(state.lookups.mistakes || []).includes(clean)) (state.lookups.mistakes || []).push(clean);
        return known.id;
      }
      try {
        const saved = await dbInsert("error_catalog", { id: uuid(), mistake_title: clean, is_active: true });
        const id = (saved && saved.id) || null;
        lookupIds.mistakes[clean] = id;
        if (!(state.lookups.mistakes || []).includes(clean)) (state.lookups.mistakes || []).push(clean);
        lookupAdminList("mistake").push({ id: id, value: clean, code: "", active: true });
        addAuditLog("الإدارة", "إضافة نوع خطأ تلقائيًا للقائمة", "-", clean);
        saveState();
        return id;
      } catch (e) { console.warn("ensureMistakeType insert failed", e); return null; }
    }

    async function cashPushToErrors() {
      if (cashState.pushBusy) return;
      if (!requirePerm("errors.add", "ليس لديك صلاحية تسجيل الأخطاء")) return;
      const rows = cashPushableRows();
      /* v156/v157 — نوع الخطأ لازم يكون في القائمة قبل أي رفع */
      try { if (rows.some(function (r) { return r.missing === true; })) await ensureMistakeType(CASH_MISSING_MISTAKE); } catch (e) {}
      try { if (rows.some(function (r) { return r.ajel === true; })) await ensureMistakeType(CASH_AJEL_MISTAKE); } catch (e) {}
      if (!rows.length) {
        const allRows = cashIssueRows().filter(function (row) { return !cashRowPushed(row); });
        cashState.pushBanner = {
          kind: "info",
          text: allRows.length
            ? "مفيش سطور متحددة — علّم على السطور اللي عايز تضيفها الأول (" + allRows.length + " سطر متاح)"
            : "مفيش حاجة تتحط في شيت أخطاء الفروع: كل السطور اتضافت خلاص."
        };
        showToast("مفيش سطور متحددة للإضافة — علّم على اللي عايزه الأول");
        renderAll();
        cashScrollDoneBanner();
        return;
      }
      cashState.pushBusy = true;
      cashState.pushResult = null;
      cashState.pushBanner = null;
      cashState.pushNote = "بيتضاف… 0 من " + rows.length;
      cashRenderResults();

      const existing = cashReceiptIndex();
      const me = getCurrentUser() || {};
      const now = nowIso();
      let ok = 0;
      const failed = [];
      /* v158 — كل سطر في الجدول له سطر في لوحة النتيجة: اتضاف / متحفظش (بسببه) /
         موجود في الشيت قبل كده / مش متحدد. مفيش سطر يختفي بسكوت. */
      const resultRows = cashIssueRows().map(function (row) {
        const already = cashRowPushed(row);
        const picked = !already && cashIsSelected(row.digits);
        return {
          digits: row.digits,
          code: row.code,
          name: row.name,
          branch: row.branch,
          mistake: row.ajel === true
            ? CASH_AJEL_MISTAKE
            : (row.missing === true
              ? CASH_MISSING_MISTAKE
              : (String(row.note || "").trim() || CASH_REJECTED_FALLBACK_MISTAKE)),
          status: already ? "موجود في الشيت قبل كده" : (picked ? "قيد الحفظ" : "مش متحدد"),
          message: ""
        };
      });
      const resultFor = function (digits) {
        for (let k = 0; k < resultRows.length; k++) if (String(resultRows[k].digits) === String(digits)) return resultRows[k];
        return null;
      };

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const payload = cashErrorPayload(row, existing.get(row.digits) || null, me, now);
        try {
          const saved = await dbInsert("transfer_errors", payload);
          const savedId = (saved && saved.id != null) ? saved.id : null;
          cashState.pushed[row.digits] = { id: savedId, at: now };
          delete cashState.pushFailed[row.digits];
          /* v176 — سطر حركة: خطأ اتضاف لشيت الأخطاء */
          try {
            reviewerActivityLog("error", row.digits, { reason: String(row.mistake || ""), branch: String(row.branch || row.branchCode || "") });
          } catch (e) {}
          state.errors.unshift({
            id: savedId || uuid(),
            transferId: payload.transfer_id,
            branchCode: payload.branch_code,
            branch: payload.branch,
            accN: payload.acc_n,
            codeYear: payload.code_year,
            codeMonth: payload.code_month,
            patientName: payload.patient_name || "",
            contract: payload.contract || "",
            mistake: payload.mistake,
            notes: payload.notes || "",
            resolved: false,
            deliveredStatus: "معلق",
            createdBy: me.id || "",
            createdByName: me.fullName || "",
            createdAt: now,
            createdAtText: formatTimestamp(now),
            archived: false,
            isManualEntry: payload.is_manual_entry
          });
          ok++;
          const rrOk = resultFor(row.digits);
          if (rrOk) { rrOk.status = "اتضاف"; rrOk.message = ""; }
          /* v151 — سطر الخطأ اللي اتضاف من الحصر النقدي بيتسجل حركة وسطر سجل */
          addLifecycleEvent(row.digits, "ERROR_LOGGED", "تسجيل خطأ من الحصر النقدي",
            (payload.mistake || "") + (payload.notes ? " | " + payload.notes : ""), payload.branch || "");
          /* v171 — سبب الخطأ اللي اتكتب بيتسجل في سطر الحركة */
          /* v171 — السبب اللي اتكتب بيتسجل في سطر الحركة (الناقص مالوش سبب) */
          const auditReason = row.missing ? "" : String(row.note || "").trim();
          addAuditLog("الحصر النقدي",
            "إضافة سطر خطأ من الحصر النقدي" + (auditReason ? " — السبب: " + auditReason : ""),
            row.digits, payload.branch || "");
        } catch (e) {
          const msg = pgErrorText(e);
          cashState.pushFailed[row.digits] = msg;
          failed.push({ code: row.code, message: msg });
          const rrBad = resultFor(row.digits);
          if (rrBad) { rrBad.status = "متحفظش"; rrBad.message = msg; }
        }
        cashState.pushNote = "بيتضاف… " + (i + 1) + " من " + rows.length;
        cashRenderResults();
      }

      /* v159 — العدّاد من قراءة فعلية للشيت بعد الحفظ، مش من عدّاد الحلقة:
         السطر اللي اتحفظ في الذاكرة وضاع من المخزن بيتقال عليه «متحفظش». */
      let storedRows = null;
      try {
        const readBack = await sb.from("transfer_errors").select("*");
        if (readBack && readBack.error) throw readBack.error;
        storedRows = (readBack && readBack.data) || [];
      } catch (e) {
        storedRows = null;
        console.warn("push read-back failed", e);
      }
      if (storedRows) {
        resultRows.forEach(function (r) {
          if (r.status !== "اتضاف") return;
          const hit = storedRows.some(function (e) {
            return !e.is_archived && String(e.acc_n || "").replace(/\D/g, "") === String(r.digits);
          });
          if (hit) return;
          r.status = "متحفظش";
          r.message = "السطر مش موجود في الشيت بعد إعادة القراءة";
          /* اللي مش متحفظ مايفضلش في القايمة اللي على الشاشة */
          state.errors = (state.errors || []).filter(function (e) {
            return !(String(e.accN || "") === String(r.digits) && String(e.mistake || "") === String(r.mistake || ""));
          });
          delete cashState.pushed[r.digits];
        });
      }
      const okActual = resultRows.filter(function (r) { return r.status === "اتضاف"; }).length;
      const failedActual = resultRows.filter(function (r) { return r.status === "متحفظش"; });
      const notVerified = !storedRows;

      cashState.pushBusy = false;
      cashState.pushNote = "";
      cashState.pushResult = { ok: okActual, attempted: ok, failed: failed, rows: resultRows, at: now, verified: !notVerified };

      if (okActual && !failedActual.length) showToast("اتضاف فعليًا " + okActual + " سطر لشيت أخطاء الفروع");
      if (failedActual.length) showToast("اتضاف فعليًا " + okActual + " · متحفظش " + failedActual.length + " — التفاصيل في لوحة النتيجة");
      /* v133 — نتيجة الإضافة بتفضل مكتوبة في بانر فوق النتيجة، مش توست بيطير */
      cashState.pushBanner = failedActual.length
        ? {
          kind: "bad",
          text: "اتضاف فعليًا " + okActual + " سطر · متحفظش " + failedActual.length + " — أول سبب: " + failedActual[0].code + " — " + failedActual[0].message
        }
        : {
          kind: "ok",
          text: (okActual ? "اتضاف فعليًا " + okActual + " سطر لشيت أخطاء الفروع" : "مفيش سطور اتضافت") +
            (notVerified ? " · مش قادرين نتأكد من القراءة" : "") +
            " · " + cashExcludedWhen(now)
        };
      renderAll();
      cashScrollDoneBanner();
    }

    function cashCopyPlan() {
      const plan = cashState.plan || cashWritePlan();
      const r = cashState.report;
      const lines = [];
      lines.push("معاينة مراجعة النقدي" + (r ? " — " + (r.branch || "") : ""));
      if (cashState.fileName) lines.push("التقرير: " + cashState.fileName);
      if (r && r.dateFrom && r.dateTo) lines.push("الفترة: " + r.dateFrom.text + " → " + r.dateTo.text);
      lines.push("");
      lines.push("استلام جديد (transfers): " + plan.transfers.length);
      plan.transfers.forEach(function (x) { lines.push("  " + x.code + " | " + x.branch + " | " + x.name); });
      lines.push("أخطاء (transfer_errors): " + plan.errors.length);
      plan.errors.forEach(function (x) { lines.push("  " + x.code + " | " + x.branch + " | " + x.name + " | " + x.mistake); });
      lines.push("سجل المراجعة (cash_doc_reviews): " + plan.reviews.length);
      plan.reviews.forEach(function (x) {
        lines.push("  " + x.code + " | " + x.outcome + " | " + (x.reason || ""));
      });
      if (plan.flags.length) {
        lines.push("");
        lines.push("محتاج قرارك: " + plan.flags.length);
        plan.flags.forEach(function (f) { lines.push("  " + f.code + " — " + f.why); });
      }
      cashCopyRich("<pre dir=\"rtl\">" + escapeHtml(lines.join("\n")) + "</pre>", lines.join("\n"),
        document.getElementById("cashCopyPlanBtn"), "✅ اتنسخت");
    }

    /* ---------------- الرسم الكامل والربط ---------------- */

    function renderCashScreen() {
      const screen = document.getElementById("screen-cashreview");
      if (!screen) return;
      /* v136 — رقم النسخة اللي هو شغال عليها، من غير ما ندوّر عليه */
      const buildPill = document.getElementById("cashBuildPill");
      if (buildPill && !buildPill.textContent) {
        const meta = document.querySelector('meta[name="alfa-ui-build"]');
        const tag = meta ? String(meta.getAttribute("content") || "") : "";
        buildPill.textContent = tag ? tag.split("-")[0] : "";
      }
      cashRenderReport();
      cashRenderFolder();
      cashRenderResults();
      cashRenderReview();
      cashRenderReceipt();
      cashRenderPlan();
      renderPushResults();
      renderAjelPanel();
    }

    function bindCashReviewEvents() {
      const fileInput = document.getElementById("cashReportFile");
      const pickBtn = document.getElementById("cashPickReportBtn");
      if (pickBtn && fileInput) {
        /* v175 — بنختار بمقبض ملف (showOpenFilePicker) عشان الملف يفضل
           محفوظ؛ ولو المتصفح مش بيدعمه بنرجع للخانة القديمة */
        pickBtn.addEventListener("click", function () { cashPickReport(); });
        fileInput.addEventListener("change", function () {
          /* v113 — كل الملفات المختارة مرة واحدة */
          const files = fileInput.files ? Array.prototype.slice.call(fileInput.files) : [];
          fileInput.value = "";
          cashOnReportFiles(files);
        });
      }
      const folderBtn = document.getElementById("cashPickFolderBtn");
      if (folderBtn) folderBtn.addEventListener("click", cashPickFolder);
      /* v168 — الفولدر المحفوظ: فتح بإذن المتصفح، أو مسحه */
      const remOpenBtn = document.getElementById("cashRememberedOpen");
      if (remOpenBtn) remOpenBtn.addEventListener("click", function () { window.cashOpenRemembered(); });
      const remForgetBtn = document.getElementById("cashRememberedForget");
      if (remForgetBtn) remForgetBtn.addEventListener("click", function () { window.cashForgetRemembered(); });
      /* v175 — آخر تقرير محفوظ: فتح بإذن المتصفح، أو مسحه */
      const repRemOpen = document.getElementById("cashReportRememberedOpen");
      if (repRemOpen) repRemOpen.addEventListener("click", function () { window.cashOpenRememberedReport(); });
      const repRemClear = document.getElementById("cashReportRememberedClear");
      if (repRemClear) repRemClear.addEventListener("click", function () { window.cashForgetRememberedReport(); });
      const branchSel = document.getElementById("cashBranchFolderSel");
      if (branchSel) {
        branchSel.addEventListener("change", function () {
          /* v168 — فولدر الفرع اتغيّر: النطاق والعدد يتقالوا قبل المطابقة */
          Promise.resolve(cashSelectBranchFolder(branchSel.value)).then(function () { return cashRefreshScope(); }).catch(function () {});
        });
      }
      const daySel = document.getElementById("cashDayFolderSel");
      if (daySel) {
        daySel.addEventListener("change", function () {
          cashState.dayDirName = daySel.value || "";
          cashState.match = null;
          cashState.reviewIdx = -1;
          renderCashScreen();
          /* v168 — النطاق والعدد بيتحدثوا مع اليوم المختار */
          cashRefreshScope().catch(function () {});
        });
      }
      const runBtn = document.getElementById("cashRunMatchBtn");
      if (runBtn) runBtn.addEventListener("click", cashRunMatch);
      /* v169 — التفاصيل ورا «ليه؟» */
      const whyBtn = document.getElementById("cashWhyBtn");
      if (whyBtn) whyBtn.addEventListener("click", function () { window.cashShowDiagnostics(""); });
      /* v134 — تغيير الفرع بيعيد المطابقة على طول */
      const branchPickEl = document.getElementById("cashBranchPick");
      if (branchPickEl) {
        branchPickEl.addEventListener("change", function () { cashBranchPickChange(branchPickEl.value); });
      }
      const branchAutoEl = document.getElementById("cashBranchAuto");
      if (branchAutoEl) {
        branchAutoEl.addEventListener("click", function () { cashBranchPickChange(""); });
      }
      const excl = document.getElementById("cashExcluded");
      if (excl) {
        excl.addEventListener("input", function () {
          cashState.excludedText = excl.value;
          cashParseExcluded();
          cashState.match = null;
          cashState.reviewIdx = -1;
          cashRenderResults();
          cashRenderPlan();
        });
      }
      const startBtn = document.getElementById("cashStartReviewBtn");
      if (startBtn) {
        startBtn.addEventListener("click", function () {
          const list = cashReviewList();
          if (!list.length) { showToast("مفيش أكواد ليها مستند بعد المطابقة"); return; }
          const firstUndecided = list.findIndex(function (it) { return !cashDecision(it.code); });
          cashState.reviewIdx = firstUndecided < 0 ? 0 : firstUndecided;
          renderCashScreen();
          const card = document.getElementById("cashReviewCard");
          if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      const pushBtn = document.getElementById("cashPushBtn");
      if (pushBtn) pushBtn.addEventListener("click", cashPushToErrors);
      const selAll = document.getElementById("cashSelectAll");
      if (selAll) selAll.addEventListener("change", function () { window.cashToggleAllRows(selAll.checked); });
      const issuesBody = document.getElementById("cashIssuesBody");
      if (issuesBody) {
        issuesBody.addEventListener("change", function (ev) {
          const box = ev.target;
          if (!box || !box.getAttribute) return;
          const pick = box.getAttribute("data-cash-pick");
          if (pick) window.cashPickRow(pick, box.checked);
        });
      }
      const planBtn = document.getElementById("cashRefreshPlanBtn");
      if (planBtn) planBtn.addEventListener("click", cashRenderPlan);
      const copyPlanBtn = document.getElementById("cashCopyPlanBtn");
      if (copyPlanBtn) copyPlanBtn.addEventListener("click", cashCopyPlan);
      const missingToggle = document.getElementById("cashMissingAsErrors");
      if (missingToggle) missingToggle.addEventListener("change", cashRenderPlan);
      const codeInput = document.getElementById("barcodeInput");
      if (codeInput) {
        codeInput.addEventListener("input", renderCodeReportHint);
      }

      const ajelSel = document.getElementById("ajelBranchSel");
      if (ajelSel) ajelSel.addEventListener("change", function () { cashSetAjelBranch(ajelSel.value); });
      bindBranchCombo();
      /* v111 — التقارير المحفوظة على الجهاز بترجع أول ما الصفحة تفتح */
      bindCashSavedUi();
      /* v168 — والفولدر المحفوظ بيظهر معاها */
      cashRestorePromise = cashRestoreReports()
        .then(function () { return cashLoadRemembered(); })
        .then(function () { return cashLoadRememberedReport(); })
        .catch(function (e) { console.warn("restore failed", e); });
      /* v115 — شاشة متابعة المراجعين وتفريغ العدّادات على دفعات */
      bindReviewersScreen();
      bindReviewCountFlush();
      bindCashPreviewPanel();
      bindCashExcluded();
      const repSel = document.getElementById("cashReportSel");
      if (repSel) {
        repSel.addEventListener("change", function () {
          const idx = Number(repSel.value);
          const rep = (cashState.reports || [])[idx];
          if (!rep) return;
          cashState.activeReport = idx;
          cashState.report = rep.report;
          cashState.fileName = rep.fileName;
          cashState.match = null;
          cashState.reviewIdx = -1;
          cashState.decisions = {};
          const br = cashReportBranchOf(rep);
          if (br.code) cashState.ajelBranch = br.code;
          cashState.ajelWarning = null;
          renderCashScreen();
        });
      }
    }

    /* ============================================================
       v102b — الآجل: بيتراجع في شاشة استلام التحويلات.

       الشكل الجديد (بناءً على ملاحظة أحمد 11:03م): مفيش أي قايمة على
       الشاشة. شريط واحد بس فيه الفرع وسطر أرقام:
         «أجل متوقع 94 · مستلم 94 · ناقص 0»
       والقايمة مش بتظهر غير لما يكون فيه ناقص، وجوه نافذة بتتفتح
       بزرار «الأكواد الناقصة (N)».

       رسالة الانتقال لفرع تاني فضلت زي ما هي: بتظهر بس لما يكون فيه
       أكواد آجل من الفرع القديم لسه ما اتستلمتش.
       مفيش أي كتابة في قاعدة البيانات في النسخة دي.
       ============================================================ */
    const CASH_AJEL_MISTAKE = "آجل بدون تحويل";
    const CASH_AJEL_NOTE = "آجل بدون تحويل";
    /* v156 — الكود النقدي اللي في تقرير الفرع ومفيش له مستند: نوع خطأ واضح،
       مش نوع فاضي (كان بيترفع لشاشة الأخطاء من غير «ايه الخطأ»). */
    const CASH_MISSING_MISTAKE = "نقدي بدون مستند";
    const CASH_REJECTED_FALLBACK_MISTAKE = "مرفوض من المراجعة";

    function cashReports() {
      return Array.isArray(cashState.reports) ? cashState.reports : [];
    }

    function cashReportBranchOf(rep) {
      const r = rep && rep.report;
      if (!r) return { code: "", name: "" };
      const first = (r.rows && r.rows.length) ? r.rows[0] : null;
      let code = (first && first.formatted && String(first.formatted).indexOf("-") !== -1) ? String(first.formatted).split("-")[0] : "";
      /* v161 — لو التقرير مش حاطط الشكل الكامل في أول سطر، الفرع بيتقرا من
         كود السطر نفسه، وبعده من اسم الفرع في جدول الفروع. قبل كده كان
         التقرير مايتطابقش مع أي فرع، فعدّادات الآجل تفضل فاضية. */
      if (!code && first) code = String(cashBranchFromDigits(String(first.accNo || first.code || "")) || "");
      if (!code && r.codes && r.codes.length) code = String(cashBranchFromDigits(String(r.codes[0] || "")) || "");
      if (!code && r.ajelCodes && r.ajelCodes.length) code = String(cashBranchFromDigits(String(r.ajelCodes[0] || "")) || "");
      if (!code && r.branch && typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES)) {
        const hit = BRANCHES.find(function (b) { return String(b.name || "").trim() === String(r.branch || "").trim(); });
        if (hit) code = String(hit.code);
      }
      return { code: code, name: r.branch || "" };
    }

    function cashReportForBranch(branchCode) {
      const want = String(branchCode || "");
      if (!want) return null;
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        if (cashReportBranchOf(list[i]).code === want) return list[i];
      }
      const branch = (BRANCHES || []).find(function (b) { return String(b.code) === want; });
      if (branch && window.AlfaCore) {
        const target = window.AlfaCore.normalizeArabic(branch.name);
        for (let i = list.length - 1; i >= 0; i--) {
          const nm = window.AlfaCore.normalizeArabic(cashReportBranchOf(list[i]).name);
          if (nm && (nm === target || nm.indexOf(target) !== -1 || target.indexOf(nm) !== -1)) return list[i];
        }
      }
      return null;
    }

    function cashAjelRowsOf(rep, branchCode) {
      const r = rep && rep.report;
      if (!r) return [];
      /* v161 — الفرع بيتحدد من اللي بيطلب القايمة (أو فرع التقرير نفسه)،
         مش من الفرع المفتوح على شاشة النقدي. قبل كده نافذة الآجل كانت
         بتتفلتر بفرع تاني، فالعدد والقايمة ما يتغيروش مع اختيار الفرع. */
      const own = (typeof cashReportBranchOf === "function") ? String(cashReportBranchOf(rep).code || "") : "";
      const active = String(branchCode || own || "");
      return (r.ajelCodes || []).filter(function (code) {
        /* v136 — الكود المستثنى مايظهرش في قايمة الآجل ولا في عدّاداته */
        if (cashIsExcluded(code)) return false;
        if (!active) return true;
        const cb = String(cashCodeBranchCached(code) || "");
        return !cb || cb === active;
      }).map(function (code) {
        const info = (r.byCode && r.byCode[code]) || {};
        const row = (r.rows || []).find(function (x) { return x.accNo === code; }) || {};
        return {
          code: code,
          display: code,
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          amount: Number(row.payer || 0)
        };
      });
    }

    function cashAjelInfo(code, branchCode) {
      const list = cashReports();
      /* v161 — تقرير الفرع المطلوب الأول، وبعده أي تقرير فيه الكود */
      const want = String(branchCode || "");
      if (want) {
        const own = cashReportForBranch(want);
        if (own) {
          const rows = cashAjelRowsOf(own, want);
          for (let j = 0; j < rows.length; j++) if (rows[j].code === code) return rows[j];
        }
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const rows = cashAjelRowsOf(list[i], want || null);
        for (let j = 0; j < rows.length; j++) if (rows[j].code === code) return rows[j];
      }
      return null;
    }

    /* v161 — فرع كود آجل: من أرقامه، ولو مش معروف من التقرير اللي فيه الكود */
    function cashAjelBranchOf(code) {
      const direct = String(cashCodeBranchCached(code) || "");
      if (direct) return direct;
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i] && list[i].report;
        if (r && (r.ajelCodes || []).indexOf(code) !== -1) return String(cashReportBranchOf(list[i]).code || "");
      }
      return "";
    }

    function cashAjelDecision(code) {
      return (cashState.ajelDecisions || {})[cashDigits(code)] || "";
    }

    function cashAjelPending(branchCode) {
      const rep = cashReportForBranch(branchCode);
      if (!rep) return [];
      const index = cashReceiptIndex();
      return cashAjelRowsOf(rep, branchCode).filter(function (row) {
        if (index.get(row.code)) return false;
        return !cashAjelDecision(row.code);
      });
    }

    function cashAjelStats(branchCode) {
      const rep = cashReportForBranch(branchCode);
      const rows = rep ? cashAjelRowsOf(rep, branchCode) : [];
      const index = cashReceiptIndex();
      const received = rows.filter(function (r) { return Boolean(index.get(r.code)); });
      const missing = rows.filter(function (r) {
        return !index.get(r.code) && !cashAjelDecision(r.code);
      });
      return { report: rep, rows: rows, received: received, missing: missing };
    }

    /* ============================================================
       v185 — عدّاد «مستلم النهاردة» + تنبيه إن آخر كود من فرع تاني
       العدّاد التلاتة (متوقع/مستلم/ناقص) بيفضلوا على تقرير الفرع الواقف
       عليه، وده مقصود: كود فرع تاني مش جزء من ناقص الفرع ده.
       اللي اتضاف: عدّاد استلامات النهاردة لكل الفروع (بيتحرك مع أي استلام)،
       وسطر بيقول إن آخر كود استلمته من فرع تاني، مع زرار ينقلك عليه.
       ============================================================ */

    /* استلامات النهاردة (يوم القاهرة) للمستخدم الحالي، مهما كان الفرع */
    function cashTodayReceipts() {
      const me = (typeof getCurrentUser === "function" ? getCurrentUser() : null) || {};
      const day = cashTodayKey();
      return (state.transfers || []).filter(function (t) {
        if (!t || t.archived) return false;
        if (!t.createdAt) return false;
        if (toCairoDateStr(t.createdAt) !== day) return false;
        if (me.id && String(t.receivedBy || "") !== String(me.id)) return false;
        return true;
      });
    }

    function cashLastReceiptToday() {
      const list = cashTodayReceipts();
      let best = null;
      list.forEach(function (t) {
        if (!best || String(t.createdAt || "") > String(best.createdAt || "")) best = t;
      });
      return best;
    }

    window.cashAjelJumpToCodeBranch = function (code) {
      const target = String(code || "");
      if (!target) return;
      /* v185 — الزرار ده نظرة على فرع الكود، مش سيب للفرع الحالي،
         فمش بنطلع تحذير «أكواد آجل لسه ما استلمتش» على التنقل ده. */
      cashState.ajelJump = true;
      try {
        cashSetAjelBranch(target);
      } finally {
        cashState.ajelJump = false;
      }
    };

    /* v145 — آخر فرع اختاره بيده بيتحفظ على الجهاز، فشاشة الاستلام تفتح عليه
       في المرة الجاية بدل ما يعيد اختياره مع كل كود. */
    const RECEIPT_BRANCH_KEY = "alfa_receipt_branch";
    function cashRememberBranch(code) {
      try {
        const v = String(code || "");
        if (v) localStorage.setItem(RECEIPT_BRANCH_KEY, v);
        else localStorage.removeItem(RECEIPT_BRANCH_KEY);
      } catch (e) { /* التخزين مقفول: الاختيار بيفضل للجلسة الحالية بس */ }
    }
    /* مفيش فرع بيتخترع: بنرجّع الفرع المحفوظ بس لو فيه تقرير فعلي للفرع ده */
    function cashApplyRememberedBranch() {
      try {
        const saved = String(localStorage.getItem(RECEIPT_BRANCH_KEY) || "");
        if (!saved) return false;
        if (String(cashState.ajelBranch || "") === saved) return false;
        if (!cashReportForBranch(saved)) return false;
        cashState.ajelBranch = saved;
        return true;
      } catch (e) { return false; }
    }

    function cashSetAjelBranch(code) {
      const next = String(code || "");
      const prev = String(cashState.ajelBranch || "");
      if (prev && prev !== next && !cashState.ajelJump) {
        const pending = cashAjelPending(prev);
        cashState.ajelWarning = pending.length ? { branch: prev, rows: pending } : null;
      }
      cashState.ajelBranch = next;
      cashRememberBranch(next);
      cashState.ajelModal = { open: false, showAll: false };
      renderCashScreen();
    }

    /* ---------------- النافذة ---------------- */

    function cashAjelModalBranch() {
      const m = cashState.ajelModal || {};
      return String(m.branch || cashState.ajelBranch || "");
    }

    function cashAjelModalRows() {
      const stats = cashAjelStats(cashAjelModalBranch());
      return cashState.ajelModal && cashState.ajelModal.showAll ? stats.rows : stats.missing;
    }

    window.cashAjelOpenModal = function (showAll) {
      cashState.ajelModal = { open: true, showAll: Boolean(showAll), branch: String(cashState.ajelBranch || "") };
      renderAjelPanel();
    };
    /* v161 — «شوف الباقي» في بانر الانتقال بيفتح قايمة الفرع اللي سابه، مش الفرع الجديد */
    window.cashAjelWarnShowAll = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      cashState.ajelModal = { open: true, showAll: false, branch: String(warn.branch || "") };
      renderAjelPanel();
    };

    window.cashAjelCloseModal = function () {
      cashState.ajelModal = { open: false, showAll: false, branch: "" };
      renderAjelPanel();
    };

    window.cashAjelToggleAll = function () {
      const m = cashState.ajelModal || {};
      cashState.ajelModal = { open: true, showAll: !m.showAll };
      renderAjelPanel();
    };

    window.cashAjelAddToErrors = function () {
      const rows = cashAjelPending(cashState.ajelBranch);
      if (!rows.length) { cashAjelCloseModal(); return; }
      rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "error"; });
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      renderCashScreen();
      showToast("اتحدد " + rows.length + " كود آجل — هيتضافوا لشيت أخطاء الفروع لما تضغط «أضف إلى أخطاء الفروع»");
    };

    window.cashAjelDismiss = function () {
      const rows = cashAjelPending(cashState.ajelBranch);
      if (!rows.length) { cashAjelCloseModal(); return; }
      rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "dismissed"; });
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      renderCashScreen();
      showToast("اتلغى " + rows.length + " كود آجل من المتابعة");
    };

    /* نفس القرارين بس لأكواد رسالة الانتقال (فرع تاني) */
    window.cashAjelWarnAdd = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      warn.rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "error"; });
      cashState.ajelWarning = null;
      renderCashScreen();
      showToast("اتحدد " + warn.rows.length + " كود آجل — هيتضافوا لشيت أخطاء الفروع لما تضغط «أضف إلى أخطاء الفروع»");
    };

    window.cashAjelWarnDismiss = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      warn.rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "dismissed"; });
      cashState.ajelWarning = null;
      renderCashScreen();
      showToast("اتلغى " + warn.rows.length + " كود آجل من المتابعة");
    };

    window.cashAjelUndo = function (code) {
      const d = cashDigits(code);
      if (cashState.ajelDecisions) delete cashState.ajelDecisions[d];
      renderAjelPanel();
      cashRenderPlan();
    };

    window.cashOpenReceivingForBranch = function (code) {
      cashState.ajelBranch = String(code || "");
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      activeScreen = "receiving";
      renderAll();
    };

    function cashBranchNameOf(code) {
      const b = (BRANCHES || []).find(function (x) { return String(x.code) === String(code); });
      return b ? (formatBranch3(b.code) + " - " + b.name) : String(code || "");
    }

    /* ---------------- الرسم ---------------- */

    function renderAjelPanel() {
      const card = document.getElementById("cashAjelCard");
      const sel = document.getElementById("ajelBranchSel");
      const counts = document.getElementById("ajelCounts");
      const missBtn = document.getElementById("ajelMissingBtn");
      const hint = document.getElementById("ajelHint");
      const body = document.getElementById("ajelBody");
      if (!card || !sel || !counts || !body) return;

      if (cashState.ajelBranch === undefined) cashState.ajelBranch = "";
      if (!Array.isArray(cashState.reports)) cashState.reports = [];
      if (!cashState.ajelDecisions) cashState.ajelDecisions = {};
      if (!cashState.ajelModal) cashState.ajelModal = { open: false, showAll: false };

      const options = ['<option value="">— اختَر الفرع —</option>'];
      (BRANCHES || []).forEach(function (b) {
        const value = String(b.code);
        options.push('<option value="' + escapeHtml(value) + '"' + (value === String(cashState.ajelBranch) ? " selected" : "") + ">" +
          escapeHtml(formatBranch3(b.code) + " - " + b.name) + "</option>");
      });
      sel.innerHTML = options.join("");

      const branchCode = String(cashState.ajelBranch || "");
      const stats = branchCode ? cashAjelStats(branchCode) : null;

      /* v185 — استلامات النهاردة لكل الفروع + آخر كود استلمته */
      const todayCount = cashTodayReceipts().length;
      const lastReceipt = cashLastReceiptToday();
      const lastBranch = lastReceipt ? String(lastReceipt.branchCode || "") : "";
      const lastCode = lastReceipt ? String(lastReceipt.barcode || "") : "";
      const otherBranch = Boolean(branchCode && lastBranch && lastBranch !== branchCode);

      /* سطر الأرقام بس — مفيش أي قايمة على الشاشة */
      const todaySpan = '<span class="ajel-today">مستلم النهاردة ' + todayCount + "</span>";
      if (!branchCode) {
        counts.innerHTML = todaySpan;
      } else if (!stats.report) {
        counts.innerHTML = todaySpan;
      } else {
        counts.innerHTML = '<span>أجل متوقع ' + stats.rows.length + "</span>" +
          '<span class="ajel-sep">·</span><span>مستلم ' + stats.received.length + "</span>" +
          '<span class="ajel-sep">·</span><span class="' + (stats.missing.length ? "cash-miss" : "") + '">ناقص ' + stats.missing.length + "</span>" +
          '<span class="ajel-sep">·</span>' + todaySpan;
      }

      /* رسالة تحت الأرقام: اختيار فرع، أو مفيش تقرير، أو آخر كود من فرع تاني */
      let hintHtml = "";
      if (!branchCode) hintHtml = "اختَر الفرع اللي بتستلم منه.";
      else if (!stats.report) hintHtml = "مفيش تقرير مرفوع للفرع ده — ارفعه من شاشة «مراجعة النقدي».";
      if (otherBranch) {
        const msg = "آخر كود استلمته " + escapeHtml(lastCode) + " من فرع " + escapeHtml(formatBranch3(lastBranch)) +
          " — مش في تقرير الفرع اللي واقف عليه (" + escapeHtml(formatBranch3(branchCode)) + ").";
        hintHtml = (hintHtml ? hintHtml + " " : "") + msg +
          ' <button type="button" class="btn-light ajel-jump-btn" data-onclick="cashAjelJumpToCodeBranch(\'' + escapeHtml(lastBranch) + '\')">اقف على فرع الكود</button>';
      }
      if (hint) {
        if (hintHtml) hint.innerHTML = hintHtml;
        else hint.textContent = "";
      }

      if (missBtn) {
        const n = stats ? stats.missing.length : 0;
        missBtn.hidden = !(n > 0);
        missBtn.textContent = "الأكواد الناقصة (" + n + ")";
      }

      /* رسالة الانتقال لفرع تاني — زي ما هي، بس أول 8 صفوف ولو فيه أكتر
         بيفتح النافذة بدل ما يمدد الصفحة */
      const warn = cashState.ajelWarning;
      if (warn) {
        const shown = warn.rows.slice(0, 8);
        const rows = shown.map(function (r) {
          return '<tr><td dir="ltr" style="text-align:center;">' + escapeHtml(r.display) + "</td>" +
            "<td>" + escapeHtml(r.name) + "</td>" +
            "<td>" + escapeHtml(r.payer) + "</td>" +
            '<td dir="ltr">' + cashMoney(r.amount) + "</td></tr>";
        }).join("");
        const more = warn.rows.length > shown.length
          ? '<button type="button" class="btn-light" style="padding:3px 9px;font-size:11px;" data-onclick="cashAjelWarnShowAll()">شوف الباقي (' + warn.rows.length + ")</button>"
          : "";
        body.innerHTML =
          '<div class="cash-warn-box" style="margin-top:10px;">' +
            "<b>" + escapeHtml("فيه " + warn.rows.length + " كود آجل لسه ما اتستلمش في الفرع اللي سيبته: " + cashBranchNameOf(warn.branch)) + "</b>" +
            '<div class="table-wrap" style="margin-top:8px;"><table><thead><tr>' +
              "<th>الكود</th><th>الاسم</th><th>الشركة</th><th>المبلغ</th>" +
            "</tr></thead><tbody>" + rows + "</tbody></table></div>" +
            '<div class="cash-bar" style="margin-bottom:0;">' +
              '<button type="button" class="btn-danger" data-onclick="cashAjelWarnAdd()">أضِفها في الأخطاء — آجل بدون تحويل</button>' +
              '<button type="button" class="btn-light" data-onclick="cashAjelWarnDismiss()">إلغاء</button>' +
              more +
              '<span class="cash-mini">مفيش أي كتابة قبل ما تختار.</span>' +
            "</div>" +
          "</div>";
      } else {
        body.innerHTML = "";
      }

      /* النافذة */
      const modal = document.getElementById("ajelModal");
      const modalBody = document.getElementById("ajelModalBody");
      const modalBranch = document.getElementById("ajelModalBranch");
      const modalNote = document.getElementById("ajelModalNote");
      const showAllBtn = document.getElementById("ajelModalShowAll");
      if (!modal || !modalBody) return;
      const isOpen = Boolean(cashState.ajelModal.open);
      modal.classList.toggle("open", isOpen);
      if (!isOpen) { modalBody.innerHTML = ""; return; }

      const modalBranchCode = cashAjelModalBranch();
      const modalStats = modalBranchCode === branchCode ? stats : cashAjelStats(modalBranchCode);
      if (modalBranch) modalBranch.textContent = cashBranchNameOf(modalBranchCode);
      const showAll = Boolean(cashState.ajelModal.showAll);
      const list = cashAjelModalRows();
      if (showAllBtn) {
        showAllBtn.textContent = showAll
          ? ("الأكواد الناقصة بس (" + (modalStats ? modalStats.missing.length : 0) + ")")
          : ("عرض الكل (" + (modalStats ? modalStats.rows.length : 0) + " متوقع)");
      }
      if (modalNote) {
        modalNote.textContent = (modalBranchCode && modalBranchCode !== branchCode
          ? "القايمة دي للفرع " + cashBranchNameOf(modalBranchCode) + " — " : "") +
          (showAll
            ? "كل أكواد الآجل المتوقعة للفرع من التقرير، وحالتها. الاختيارين تحت بياخدوا الناقص بس."
            : "الأكواد دي في تقرير الفرع ومفيش لها استلام في البرنامج. اختَر تضيفها في الأخطاء «آجل بدون تحويل» أو تلغيها.");
      }
      const index = cashReceiptIndex();
      const head = "<th>الكود</th><th>الاسم</th><th>الشركة</th><th>المبلغ</th>" + (showAll ? "<th>الحالة</th>" : "");
      const rowsHtml = list.length
        ? list.map(function (r) {
          const t = index.get(r.code);
          const dec = cashAjelDecision(r.code);
          let state = "";
          if (t) state = '<span class="badge b-green">مستلم</span>';
          else if (dec === "error") state = '<span class="badge b-red">هيتضاف للأخطاء</span>';
          else if (dec === "dismissed") state = '<span class="badge b-gray">متلغى</span>';
          else state = '<span class="cash-miss">ناقص</span>';
          const undo = (!t && dec)
            ? ' <button type="button" class="btn-light" style="padding:2px 7px;font-size:10px;" data-onclick="cashAjelUndo(\'' + escapeHtml(r.code) + '\')">تراجع</button>'
            : "";
          return "<tr>" +
            '<td dir="ltr" style="text-align:center;">' + escapeHtml(r.display) + "</td>" +
            "<td>" + escapeHtml(r.name) + "</td>" +
            "<td>" + escapeHtml(r.payer) + "</td>" +
            '<td dir="ltr">' + cashMoney(r.amount) + "</td>" +
            (showAll ? "<td>" + state + undo + "</td>" : "") +
            "</tr>";
        }).join("")
        : '<tr><td colspan="' + (showAll ? 5 : 4) + '" class="cash-empty">مفيش أكواد ناقصة.</td></tr>';
      modalBody.innerHTML = '<div class="table-wrap" style="max-height:44vh;overflow:auto;"><table><thead><tr>' +
        head + "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div>";
    }

    /* ============================================================
       v104 — بيانات الكود من تقرير الـ Work amount تحت خانة الباركود.

       أول ما الكود يتكتب أو يتقرا، بندور عليه في التقارير المرفوعة في
       الصفحة دي (نفس التقارير اللي شاشة مراجعة النقدي بتقراها — مفيش
       قراءة جديدة ولا تخزين جديد)، وبنعرض الاسم والشركة والمبلغ ونقدي
       ولا آجل في سطر صغير للعرض بس.

       المبلغ مش بيتسجل في أي مكان، والاستلام نفسه مش اتغير فيه حاجة.
       ============================================================ */
    function cashLookupInReports(digits) {
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        const rep = list[i];
        const r = rep && rep.report;
        if (!r || !r.byCode) continue;
        const info = r.byCode[digits];
        if (!info) continue;
        const row = (r.rows || []).find(function (x) { return x.accNo === digits; }) || null;
        const isAjel = row ? Number(row.payer || 0) > 0 : false;
        return {
          fileName: rep.fileName || "",
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          amount: row ? Number(isAjel ? row.payer : row.cash) : null,
          ajel: isAjel,
          day: row ? row.day : null
        };
      }
      return null;
    }

    function renderCodeReportHint() {
      const box = document.getElementById("codeReportHint");
      const empty = document.getElementById("codeReportEmpty");
      const input = document.getElementById("barcodeInput");
      if (!box || !input) return;

      function hideAll() {
        box.hidden = true;
        box.innerHTML = "";
        if (empty) empty.hidden = false;
      }

      const digits = cashDigits(input.value);
      if (!digits) { hideAll(); return; }

      const found = cashLookupInReports(digits);
      if (!found) {
        /* أثناء الكتابة بنسكت، ولما الكود يبقى كامل ومش موجود بنقولها في العمود */
        if (digits.length < 8) { hideAll(); return; }
        box.hidden = false;
        box.className = "code-report-hint code-report-hint-panel code-report-hint-miss";
        box.innerHTML = '<div class="code-info-head">بيانات الكود من التقرير</div>' +
          '<div class="code-info-miss">مش موجود في تقرير اليوم</div>';
        if (empty) empty.hidden = true;
        return;
      }

      box.hidden = false;
      box.className = "code-report-hint code-report-hint-panel";
      const rows = [];
      function row(label, value, cls) {
        if (value == null || value === "") return;
        rows.push('<div class="code-info-row"><span class="code-info-label">' + label +
          '</span><span class="code-info-value ' + (cls || "") + '">' + value + "</span></div>");
      }
      row("الاسم", found.name ? escapeHtml(found.name) : "");
      row("الشركة", found.payer ? escapeHtml(found.payer) : "");
      if (found.contract && found.contract !== found.payer) row("التعاقد", escapeHtml(found.contract));
      if (found.amount != null) row("المبلغ", '<span class="code-info-amt">' + cashMoney(found.amount) + "</span>");
      row("النوع", '<span class="code-report-kind ' + (found.ajel ? "is-ajel" : "is-cash") + '">' +
        (found.ajel ? "آجل" : "نقدي") + "</span>");

      box.innerHTML = '<div class="code-info-head">بيانات الكود من التقرير</div>' +
        (rows.length ? rows.join("") : '<div class="code-info-miss">الكود موجود في التقرير من غير بيانات.</div>') +
        '<div class="code-report-note">للعرض بس — المبلغ مش بيتسجل</div>';
      if (empty) empty.hidden = true;
    }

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

    /* ============================================================
       v108 — «الفرع اللي بتستلم منه» بقى بحث:
       تكتب كود الفرع أو جزء من اسمه، القايمة بتضيق وانت بتكتب،
       والاختيار من القايمة بس. النص الحر مش بيتقبل: لو مش اختار
       من القايمة بيرجع لآخر فرع متأكد. الأسهم بتنقّل، Enter بيختار،
       Esc بيقفل وبيرجع، والكتابة بعد الاختيار بتفلتر من جديد.
       القايمة الأصلية (ajelBranchSel) بتفضل مخفية وكل الكود القديم
       بيقرا قيمتها زي ما هو.
       ============================================================ */
    var cashBranchCombo = { open: false, items: [], active: -1 };

    function cashBranchComboEls() {
      return {
        input: document.getElementById("ajelBranchSearch"),
        list: document.getElementById("ajelBranchList"),
        msg: document.getElementById("ajelBranchMsg"),
        combo: document.getElementById("ajelBranchCombo"),
        native: document.getElementById("ajelBranchSel")
      };
    }

    function cashBranchAll() {
      return Array.isArray(BRANCHES) ? BRANCHES.slice() : [];
    }

    function cashBranchLabelOf(b) {
      return b ? (formatBranch3(b.code) + " - " + b.name) : "";
    }

    function cashBranchNorm(s) {
      return String(s == null ? "" : s).replace(/\s+/g, " ").trim().toLowerCase();
    }

    function cashBranchFind(code) {
      var c = String(code == null ? "" : code);
      var list = cashBranchAll();
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].code) === c) return list[i];
      }
      return null;
    }

    function cashBranchFiltered(query) {
      var t = cashBranchNorm(query);
      var digits = t.replace(/[^\d]/g, "");
      var list = cashBranchAll();
      if (!t) return list;
      return list.filter(function (b) {
        var code = String(formatBranch3(b.code));
        if (cashBranchNorm(b.name).indexOf(t) !== -1) return true;
        if (digits && code.indexOf(digits) !== -1) return true;
        return false;
      });
    }

    function cashBranchExact(text) {
      var t = cashBranchNorm(text);
      if (!t) return null;
      var onlyDigits = t.replace(/\s/g, "");
      var list = cashBranchAll();
      for (var i = 0; i < list.length; i++) {
        if (cashBranchNorm(cashBranchLabelOf(list[i])) === t) return list[i];
        if (String(formatBranch3(list[i].code)) === onlyDigits) return list[i];
      }
      return null;
    }

    /* النص بيرجع لآخر فرع متأكد — النص الحر مش بيتسجل */
    function cashBranchSyncInput() {
      var els = cashBranchComboEls();
      if (!els.input) return;
      var b = cashBranchFind(cashState.ajelBranch);
      els.input.value = cashBranchLabelOf(b);
      els.input.setAttribute("aria-invalid", "false");
    }

    function cashBranchHighlight() {
      var els = cashBranchComboEls();
      if (!els.list) return;
      var nodes = els.list.querySelectorAll("li[data-code]");
      Array.prototype.forEach.call(nodes, function (li, i) {
        if (i === cashBranchCombo.active) {
          li.classList.add("is-active");
          try { li.scrollIntoView({ block: "nearest" }); } catch (e) {}
        } else {
          li.classList.remove("is-active");
        }
      });
    }

    function cashBranchOpenList() {
      var els = cashBranchComboEls();
      if (!els.input || !els.list) return;
      var items = cashBranchFiltered(els.input.value);
      cashBranchCombo.items = items;
      cashBranchCombo.open = true;
      cashBranchCombo.active = items.length ? 0 : -1;
      els.list.innerHTML = items.map(function (b, i) {
        var code = String(formatBranch3(b.code));
        var selected = code === String(cashState.ajelBranch || "");
        return '<li role="option" id="ajelBranchOpt-' + i + '" data-code="' + escapeHtml(code) + '" data-idx="' + i + '"' +
          ' aria-selected="' + (selected ? "true" : "false") + '">' +
          "<span>" + escapeHtml(b.name) + "</span>" +
          '<span class="ajel-opt-code" dir="ltr">' + escapeHtml(code) + "</span></li>";
      }).join("");
      els.list.hidden = items.length === 0;
      els.input.setAttribute("aria-expanded", items.length ? "true" : "false");
      if (els.msg) {
        els.msg.hidden = items.length > 0;
        els.msg.textContent = items.length ? "" : "مفيش فرع بالكود أو الاسم ده — جرّب جزء تاني.";
      }
      cashBranchHighlight();
    }

    function cashBranchCloseList() {
      var els = cashBranchComboEls();
      cashBranchCombo.open = false;
      cashBranchCombo.items = [];
      cashBranchCombo.active = -1;
      if (els.list) els.list.hidden = true;
      if (els.msg) { els.msg.hidden = true; els.msg.textContent = ""; }
      if (els.input) els.input.setAttribute("aria-expanded", "false");
    }

    /* الاختيار: بيتحفظ في القايمة الأصلية وبيمشي على نفس مسار تغيير الفرع القديم */
    function cashBranchPick(code) {
      var b = cashBranchFind(code);
      if (!b) return;
      cashBranchCloseList();
      var els = cashBranchComboEls();
      if (els.input) {
        els.input.value = cashBranchLabelOf(b);
        els.input.setAttribute("aria-invalid", "false");
      }
      cashSetAjelBranch(String(b.code));
    }

    function cashBranchCancel() {
      cashBranchCloseList();
      cashBranchSyncInput();
    }

    function bindBranchCombo() {
      var els = cashBranchComboEls();
      if (!els.input || !els.list) return;
      if (els.input.dataset.branchComboBound === "1") return;
      els.input.dataset.branchComboBound = "1";

      els.input.addEventListener("input", function () {
        cashBranchOpenList();
      });

      els.input.addEventListener("keydown", function (e) {
        var key = e.key;
        if (key === "ArrowDown" || key === "ArrowUp") {
          e.preventDefault();
          if (!cashBranchCombo.open) { cashBranchOpenList(); return; }
          var n = cashBranchCombo.items.length;
          if (!n) return;
          var step = key === "ArrowDown" ? 1 : -1;
          cashBranchCombo.active = (cashBranchCombo.active + step + n) % n;
          cashBranchHighlight();
          return;
        }
        if (key === "Enter") {
          if (cashBranchCombo.open && cashBranchCombo.active >= 0 && cashBranchCombo.items[cashBranchCombo.active]) {
            e.preventDefault();
            cashBranchPick(cashBranchCombo.items[cashBranchCombo.active].code);
            return;
          }
          var exact = cashBranchExact(els.input.value);
          if (exact) { e.preventDefault(); cashBranchPick(exact.code); }
          return;
        }
        if (key === "Escape") {
          if (cashBranchCombo.open || cashBranchCombo.items.length) { e.preventDefault(); }
          cashBranchCancel();
          return;
        }
        if (key === "Tab") {
          cashBranchCancel();
          return;
        }
      });

      els.input.addEventListener("blur", function () {
        cashBranchCancel();
      });

      /* mousedown بيتنفذ قبل البلور، فالفوكس بيفضل في الخانة والاختيار بيلحق */
      els.list.addEventListener("mousedown", function (e) { e.preventDefault(); });
      els.list.addEventListener("click", function (e) {
        var li = e.target && e.target.closest ? e.target.closest("li[data-code]") : null;
        if (li) cashBranchPick(li.getAttribute("data-code"));
      });

      document.addEventListener("mousedown", function (e) {
        var combo = document.getElementById("ajelBranchCombo");
        if (combo && e.target && !combo.contains(e.target)) cashBranchCloseList();
      });

      cashBranchSyncInput();
    }

    /* بعد كل رسم للشريط: لو الفرع اتغير من مكان تاني، الخانة تتبعه */
    var cashRenderAjelPanelBase = renderAjelPanel;
    renderAjelPanel = function () {
      cashRenderAjelPanelBase();
      var els = cashBranchComboEls();
      if (els.input && document.activeElement !== els.input) cashBranchSyncInput();
    };

    /* ============================================================
       v109 — قرار المراجعة من جدول «الأكواد اللي ليها مستند»:
       قبول أو رفض بسبب من نفس السطر، من غير كارت المراجعة.
       نفس المسار القديم بالحرف: cashDecide هي اللي بتسجّل القرار،
       والرفض بيروح شيت أخطاء الفروع بالسبب زي ما كان.
       ============================================================ */
    function cashRowRejectRow(item) {
      if (!item) return "";
      const code = cashDigits(item.code);
      if (!cashState.rowRejectCode || String(cashState.rowRejectCode) !== String(code)) return "";
      const jsCode = escapeHtml(String(item.code).replace(/'/g, "\\'"));
      return '<tr class="cash-reject-row"><td colspan="5">' +
        '<div class="cash-reject-inline">' +
          '<span class="cash-reject-lbl">سبب رفض ' + escapeHtml(cashDisplayCode(item.code)) + ' — هيظهر في شيت أخطاء الفروع</span>' +
          '<input type="text" id="cashRowRejectReason" list="cashReasonsDatalist" autocomplete="off" placeholder="اكتب سبب الرفض..." value="' + escapeHtml(cashState.rowRejectDraft || "") + '" />' +
          '<button type="button" class="btn-danger cash-mini-btn" data-onclick="cashRowRejectConfirm(\'' + jsCode + '\')">تأكيد الرفض</button>' +
          '<button type="button" class="btn-light cash-mini-btn" data-onclick="cashRowRejectCancel()">إلغاء</button>' +
        '</div></td></tr>';
    }

    window.cashRowApprove = function (code) {
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      cashDecide(code, "ok", "");
    };

    window.cashRowRejectOpen = function (code) {
      cashState.rowRejectCode = cashDigits(code);
      cashState.rowRejectDraft = "";
      cashState.rowRejectFocus = true;
      renderCashScreen();
    };

    window.cashRowRejectCancel = function () {
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      renderCashScreen();
    };

    window.cashRowRejectConfirm = function (code) {
      const el = document.getElementById("cashRowRejectReason");
      const reason = String((el ? el.value : "") || "").trim();
      /* v171 — نفس القاعدة في جدول المراجعة: الرفض مبيتقفش على النص */
      cashState.rowRejectCode = "";
      cashState.rowRejectDraft = "";
      cashDecide(code, "rejected", reason);
    };

    function cashBindRowRejectInput() {
      const el = document.getElementById("cashRowRejectReason");
      if (!el || el.dataset.bound === "1") return;
      el.dataset.bound = "1";
      el.addEventListener("input", function () { cashState.rowRejectDraft = el.value; });
      if (cashState.rowRejectFocus) {
        cashState.rowRejectFocus = false;
        el.focus();
      }
    }

    /* ============================================================
       v110 — بيانات الكود من تقرير اليوم تتنقل مع أي إجراء:
       الاسم والشركة بس. المبلغ ممنوع يتنقل أو يتخزن.
       المصدر هو نفس lookup عمود «بيانات الكود من التقرير».
       v112 — التعبئة مرتبطة بالكود: لما الكود يتغيّر، اللي اتعبّى
       للكود القديم بيتشال قبل ما نعبّي للجديد. اللي المستخدم كتبه
       بإيده مش بنلمسه.
       ============================================================ */
    let errorProfileCode = "";
    let errorProfilePrefill = { name: "", contract: "" };

    /* v162 — اسم المريض والشركة لسطر التحويل للعرض: من السطر نفسه، وبعده من
       تقرير الأسعار المحمّل، وبعده من سجل الخطأ بنفس الكود. */
    /* v162 — تعبئة للعرض بس، وبتتنادى مع كل رسم: سطر تحويل قديم اتكتب من غير
       اسم وشركة بياخدهم من تقرير الأسعار المحمّل، وبعده من سجل الخطأ بنفس
       الكود. السطور المحفوظة مش بتتعدّل. */
    function backfillTransferProfiles() {
      (state.transfers || []).forEach(function (t) {
        if (t.patientName && t.contract) return;
        const p = transferDisplayProfile(t);
        if (!t.patientName) t.patientName = p.patientName;
        if (!t.contract) t.contract = p.contract;
      });
      /* v162 — شاشة إرسال الفروع كانت بتعرض اسم المريض والشركة فاضيين دايمًا
         (كانت بتتقرا "" وقت التحميل). بتاخدهم من سطر التحويل المرتبط، ولو
         مفيش من تقرير الأسعار. */
      (state.dispatches || []).forEach(function (d) {
        if (d.patientName && d.contractName) return;
        const linked = (state.transfers || []).find(function (x) {
          return (d.transferId && sameId(x.id, d.transferId)) || (d.barcode && x.barcode === d.barcode);
        });
        const p = linked
          ? { patientName: String(linked.patientName || "").trim(), contract: String(linked.contract || "").trim() }
          : transferDisplayProfile({ barcode: d.barcode });
        if (!d.patientName) d.patientName = p.patientName;
        if (!d.contractName) d.contractName = p.contract;
      });
    }

    function transferDisplayProfile(t) {
      const row = t || {};
      let name = String(row.patientName || "").trim();
      let contract = String(row.contract || "").trim();
      if (name && contract) return { patientName: name, contract: contract };
      const digits = cashDigits(row.barcode || "");
      if (digits) {
        let found = null;
        try { found = (typeof cashLookupInReports === "function") ? cashLookupInReports(digits) : null; } catch (e) { found = null; }
        if (!name && found && found.name) name = String(found.name).trim();
        if (!contract && found) contract = String(found.payer || found.contract || "").trim();
        if (!name || !contract) {
          const err = (state.errors || []).find(function (e) {
            return cashDigits(e.accN || "") === digits && (String(e.patientName || "").trim() || String(e.contract || "").trim());
          });
          if (err) {
            if (!name) name = String(err.patientName || "").trim();
            if (!contract) contract = String(err.contract || "").trim();
          }
        }
      }
      return { patientName: name, contract: contract };
    }

    function reportProfileForCode(code) {
      const digits = cashDigits(code);
      if (!digits) return null;
      const found = cashLookupInReports(digits);
      if (!found) return null;
      const patientName = String(found.name || "").trim();
      /* الشركة = جهة التعاقد (payer) زي ما بتظهر في العمود؛ ولو مفيش، بناخد نص التعاقد */
      const company = String(found.payer || "").trim() || String(found.contract || "").trim();
      if (!patientName && !company) return null;
      return { patientName: patientName, company: company };
    }

    /* بنشيل اللي إحنا اللي كتبناه بس: لو المستخدم غيّر الخانة بإيده، سايبينها */
    function clearErrorProfilePrefill() {
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl && errorProfilePrefill.name && String(nameEl.value || "") === errorProfilePrefill.name) nameEl.value = "";
      if (contractEl && errorProfilePrefill.contract && String(contractEl.value || "") === errorProfilePrefill.contract) contractEl.value = "";
      errorProfilePrefill = { name: "", contract: "" };
    }

    /* كود جديد جاي من شاشة الاستلام: الخانتين بيتفضوا خالص قبل أي تعبئة،
       عشان بيانات الكود القديم ما تروحش مع الكود الجديد */
    function clearErrorProfileFields() {
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl) nameEl.value = "";
      if (contractEl) contractEl.value = "";
      errorProfilePrefill = { name: "", contract: "" };
    }

    /* الكود اللي جاي من التقرير بيوصل شاشة الأخطاء باسم المريض والشركة متعبّيين.
       ولما الكود يتغيّر، تعبئة الكود القديم بتتشال الأول:
       force = كود جاي من شاشة الاستلام → الخانتين يتفضوا.
       من غير force (المستخدم بيعدّل الكود بإيده) → بنشيل اللي إحنا كتبناه بس. */
    function prefillErrorReportProfile(code, options) {
      const force = Boolean(options && options.force);
      const key = String(code == null ? "" : code).trim();
      if (key !== errorProfileCode) {
        if (force) clearErrorProfileFields(); else clearErrorProfilePrefill();
        errorProfileCode = key;
      }
      const profile = reportProfileForCode(key);
      if (!profile) return;
      const nameEl = document.getElementById("errPatientName");
      const contractEl = document.getElementById("errContract");
      if (nameEl && profile.patientName && !String(nameEl.value || "").trim()) {
        nameEl.value = profile.patientName;
        errorProfilePrefill.name = profile.patientName;
      }
      if (contractEl && profile.company && !String(contractEl.value || "").trim()) {
        contractEl.value = profile.company;
        errorProfilePrefill.contract = profile.company;
      }
    }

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
      /* v140 — محتوى تقرير الأسعار مش بيتحفظ على الجهاز: بيتقرا ويتستخدم وبس */
      if (storeName === CASH_IDB_REPORTS) return Promise.resolve(false);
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
        const rows = await cashIdbAll(CASH_IDB_REPORTS);
        cashSavedReportsCount = rows.length;
      } catch (e) {
        /* التخزين مش متاح (وضع خاص أو مساحة ممتلئة): الشغل بيكمل عادي */
      }
      cashUpdateSavedUi();
    }

    function cashTodayKey() {
      try { return String(todayCairoStr() || ""); } catch (e) { return ""; }
    }

    async function cashPersistDecisions() {
      const day = cashTodayKey();
      if (!day) return;
      try {
        await cashIdbPut(CASH_IDB_DECISIONS, { day: day, decisions: cashState.decisions || {}, savedAt: nowIso() });
      } catch (e) {}
    }

    /* قرارات نفس اليوم بس. أي قرار ليوم فات بيتشال، ومش بيترجع كأنه جديد. */
    async function cashRestoreDecisions() {
      let rows = [];
      try { rows = await cashIdbAll(CASH_IDB_DECISIONS); } catch (e) { return; }
      const day = cashTodayKey();
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].day !== day) { try { await cashIdbDelete(CASH_IDB_DECISIONS, rows[i].day); } catch (e) {} }
      }
      const today = rows.find(function (r) { return r.day === day; });
      if (!today || !today.decisions) return;
      const known = {};
      (cashState.reports || []).forEach(function (rep) {
        (((rep.report || {}).codes) || []).forEach(function (c) { known[cashDigits(c)] = true; });
      });
      const next = {};
      Object.keys(today.decisions).forEach(function (k) {
        if (known[k]) next[k] = today.decisions[k];
      });
      cashState.decisions = next;
      cashRestoredDecisionCount = Object.keys(next).length;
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
      }
      /* v202 — تقرير رجع من الجهاز: بنسأل عن أكواده زي مسار القراءة بالظبط،
         عشان ما يطلعش «مش مسجل» لمجرد إن الكود قديم. */
      try { await cashEnsureReceipts((cashState.report && cashState.report.codes || []).map(function (c) { return c.code || c; })); } catch (e) {}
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
        btn.addEventListener("click", function () { window.cashClearSavedReports(); });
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

    async function cashParseOneReport(file) {
      if (!file) return { ok: false, error: "ملف غير صالح" };
      if (!window.AlfaReport || typeof window.AlfaReport.readReport !== "function") {
        return { ok: false, fatal: true, error: "محرّك قراءة التقرير مش محمّل في الصفحة. أعد تحميل الصفحة وجرّب تاني." };
      }
      if (typeof XLSX === "undefined") {
        return { ok: false, fatal: true, error: "قارئ ملفات إكسل مش محمّل (مكتبة Excel من الشبكة). تحقق من الاتصال وأعد تحميل الصفحة." };
      }
      try {
        const buf = await file.arrayBuffer();
        const parsed = window.AlfaReport.readReport(buf, window.XLSX);
        if (!parsed || !parsed.ok) {
          return { ok: false, error: (parsed && parsed.error) || "مش قادر أقرا التقرير ده." };
        }
        return { ok: true, parsed: parsed, buffer: buf };
      } catch (e) {
        return { ok: false, error: "تعذر قراءة الملف: " + ((e && e.message) ? e.message : String(e)) };
      }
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

      renderCashScreen();
      if (cashState.report && cashState.dirNames.length) await cashAutoPickBranchFolder();
    }

    /* ============================================================
       v115 — عدّادات المراجعين (بدل سطر لكل كود في الداتابيز).
       كل مراجع بيتراكم عنده في الذاكرة: لكل يوم ولكل فرع، كام كود
       نقدي وكام كود آجل. الكود بيتحسب مرة واحدة في اليوم حتى لو
       غيّر رأيه. التفريغ على دفعات: كل 10 قرارات أو كل دقيقة ونص،
       وعند إخفاء التاب أو قفل الصفحة. لو التفريغ فشل، العدّادات
       بتفضل محفوظة على الجهاز وبتترفع في المحاولة اللي بعدها.
       ============================================================ */
    const REVIEW_FLUSH_EVERY = 10;
    const REVIEW_FLUSH_MS = 90 * 1000;
    const REVIEW_COUNTS_STORE = "reviewCounts";

    let reviewCountState = {
      day: "",
      counted: {},
      pending: {},
      pendingTotals: {},
      sinceFlush: 0,
      lastFlushAt: 0,
      lastError: "",
      loaded: false
    };
    let reviewCountQueue = [];
    let reviewFlushBusy = false;

    async function reviewCountLoad() {
      try {
        const rows = await cashIdbAll(REVIEW_COUNTS_STORE);
        const row = (rows || []).find(function (r) { return r && r.day === cashTodayKey(); });
        if (row) {
          reviewCountState.day = row.day;
          reviewCountState.counted = row.counted || {};
          reviewCountState.pending = row.pending || {};
          reviewCountState.pendingTotals = row.pendingTotals || {};
        }
      } catch (e) {}
      reviewCountState.loaded = true;
      /* عداد الوقت بيبدأ من دلوقتي، عشان أول قرار ما يبعثش تفريغ على طول */
      reviewCountState.lastFlushAt = Date.now();
      const queued = reviewCountQueue.splice(0);
      queued.forEach(function (code) { reviewCountDecision(code); });
    }

    async function reviewCountSaveLocal() {
      try {
        await cashIdbPut(REVIEW_COUNTS_STORE, {
          day: reviewCountState.day,
          counted: reviewCountState.counted,
          pending: reviewCountState.pending,
          pendingTotals: reviewCountState.pendingTotals,
          savedAt: nowIso()
        });
      } catch (e) {}
    }

    function reviewCountResetIfNewDay() {
      const day = cashTodayKey();
      if (reviewCountState.day === day) return;
      reviewCountState.day = day;
      reviewCountState.counted = {};
      reviewCountState.pending = {};
      reviewCountState.pendingTotals = {};
      reviewCountState.sinceFlush = 0;
    }

    function reviewCountPendingTotal() {
      return Object.keys(reviewCountState.pending).reduce(function (n, b) {
        const d = reviewCountState.pending[b] || {};
        return n + Number(d.cash || 0) + Number(d.ajel || 0);
      }, 0);
    }

    /* بيتنادى مع كل قرار في شاشة مراجعة النقدي */
    function reviewCountDecision(code) {
      if (!reviewCountState.loaded) { reviewCountQueue.push(code); return; }
      const digits = cashDigits(code);
      if (!digits) return;
      reviewCountResetIfNewDay();
      if (!reviewCountState.day) return;
      if (reviewCountState.counted[digits]) return;   /* نفس الكود مرة واحدة في اليوم */
      const branch = String(cashBranchOf(code) || "-");
      const info = cashLookupInReports(digits);
      const isAjel = Boolean(info && info.ajel);
      const bucket = reviewCountState.pending[branch] || (reviewCountState.pending[branch] = { cash: 0, ajel: 0 });
      if (isAjel) bucket.ajel += 1; else bucket.cash += 1;
      reviewCountState.counted[digits] = true;
      reviewCountState.sinceFlush += 1;
      reviewCountSaveLocal();
      reviewCountMaybeFlush();
    }

    /* إجمالي الفرع من التقرير المطابَق: كام كود نقدي وكام آجل */
    function reviewCountSetTotals(branch, cash, ajel) {
      const br = String(branch || "").trim();
      if (!br) return;
      reviewCountResetIfNewDay();
      if (!reviewCountState.day) return;
      reviewCountState.pendingTotals[br] = { cash: Number(cash || 0), ajel: Number(ajel || 0) };
      reviewCountSaveLocal();
      reviewCountFlush();
    }

    function reviewCountSetTotalsForActiveReport() {
      const rep = cashState.report;
      if (!rep) return;
      const branch = cashReportBranchOf({ fileName: cashState.fileName, report: rep }).code;
      if (!branch) return;
      /* v124 — إجمالي الفرع الحالي بس، لو الشيت فيه أكتر من فرع */
      const active = cashActiveBranch();
      const cashCount = cashCodes().length;
      const ajelCount = (rep.ajelCodes || []).filter(function (c) {
        return !active || String(cashCodeBranchByEngine(c)) === active;
      }).length;
      reviewCountSetTotals(branch, cashCount, ajelCount);
    }

    async function reviewCountFlush() {
      if (reviewFlushBusy) return;
      if (!reviewCountState.day) return;
      const branches = Object.keys(reviewCountState.pending);
      const hasTotals = Object.keys(reviewCountState.pendingTotals || {}).length > 0;
      if (!branches.length && !hasTotals) return;
      reviewFlushBusy = true;
      let sent = 0;
      try {
        for (let i = 0; i < branches.length; i++) {
          const branch = branches[i];
          const d = reviewCountState.pending[branch];
          if (!d || (!d.cash && !d.ajel)) { delete reviewCountState.pending[branch]; continue; }
          try {
            const sendCash = Number(d.cash || 0);
            const sendAjel = Number(d.ajel || 0);
            const res = await sb.rpc("alfa_review_count_add", {
              p_day: reviewCountState.day,
              p_branch: branch,
              p_cash: sendCash,
              p_ajel: sendAjel
            });
            if (res && res.error) throw res.error;
            sent += 1;
            /* بنطرح اللي اتبعت بس: أي قرارات اتجمعت وانت بتبعت بتفضل في الطابور */
            const cur = reviewCountState.pending[branch] || { cash: 0, ajel: 0 };
            cur.cash = Number(cur.cash || 0) - sendCash;
            cur.ajel = Number(cur.ajel || 0) - sendAjel;
            if (cur.cash <= 0 && cur.ajel <= 0) delete reviewCountState.pending[branch];
            else reviewCountState.pending[branch] = cur;
            reviewCountState.lastError = "";
          } catch (e) {
            reviewCountState.lastError = pgErrorText(e);
            break;   /* الباقي بيفضل محفوظ على الجهاز لحد المحاولة الجاية */
          }
        }
        /* إجماليات الفروع (كام كود في التقرير) — بتتبعت مع نفس الدفعة */
        const totalBranches = Object.keys(reviewCountState.pendingTotals || {});
        for (let j = 0; j < totalBranches.length; j++) {
          const tBranch = totalBranches[j];
          const t = reviewCountState.pendingTotals[tBranch];
          if (!t) { delete reviewCountState.pendingTotals[tBranch]; continue; }
          try {
            const res2 = await sb.rpc("alfa_review_total_set", {
              p_day: reviewCountState.day,
              p_branch: tBranch,
              p_cash: Number(t.cash || 0),
              p_ajel: Number(t.ajel || 0)
            });
            if (res2 && res2.error) throw res2.error;
            sent += 1;
            delete reviewCountState.pendingTotals[tBranch];
            reviewCountState.lastError = "";
          } catch (e) {
            reviewCountState.lastError = pgErrorText(e);
            break;
          }
        }
        if (sent) {
          reviewCountState.sinceFlush = 0;
          reviewCountState.lastFlushAt = Date.now();
        }
      } finally {
        reviewFlushBusy = false;
        reviewCountSaveLocal();
      }
      if (typeof renderReviewersScreen === "function" && activeScreen === "reviewers") renderReviewersScreen(true);
    }

    function reviewCountMaybeFlush() {
      const now = Date.now();
      if (reviewCountState.sinceFlush >= REVIEW_FLUSH_EVERY ||
          (reviewCountState.sinceFlush > 0 && now - (reviewCountState.lastFlushAt || 0) >= REVIEW_FLUSH_MS)) {
        reviewCountFlush();
      }
    }

    function bindReviewCountFlush() {
      setInterval(function () {
        if (reviewCountState.sinceFlush > 0) reviewCountFlush();
      }, 60 * 1000);
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden" && reviewCountState.sinceFlush > 0) reviewCountFlush();
      });
      window.addEventListener("pagehide", function () {
        if (reviewCountState.sinceFlush > 0) reviewCountFlush();
      });
      reviewCountLoad();
    }

    /* ============================================================
       v115 — شاشة «متابعة المراجعين»: لكل مراجع في اليوم
       اللي راجعه واللي لسه فاضل، نقدي وآجل، وتحت كل واحد تفصيل
       الفروع باسم الفرع. «فاضل» = إجمالي التقرير − اللي اتراجع،
       ومينفعش يبقى سالب. الفرع اللي مالوش تقرير مرفوع بيبان
       «مفيش تقرير» بدل أرقام وهمية.
       ============================================================ */
    let reviewersCache = { day: "", rows: null, loading: false, error: "" };

    /* v116 — الشاشة مقفولة بمفتاح screen.reviewers: من غير الصلاحية بنعرض
       رسالة ومفيش أي قراءة من review_counts ولا رسم للجدول. */
    function reviewersCanOpen() {
      return hasPerm(REVIEWERS_SCREEN_PERM);
    }

    function reviewersShowDenied() {
      reviewersCache = { day: "", rows: null, loading: false, error: "" };
      const allowed = document.getElementById("reviewersAllowed");
      const denied = document.getElementById("reviewersDenied");
      const body = document.getElementById("reviewersBody");
      if (allowed) allowed.hidden = true;
      if (denied) denied.hidden = false;
      if (body) body.innerHTML = "";
      const pill = document.getElementById("reviewersPill");
      if (pill) pill.textContent = "—";
      const noteEl = document.getElementById("reviewersNote");
      if (noteEl) noteEl.textContent = "";
      const emptyEl = document.getElementById("reviewersEmpty");
      if (emptyEl) emptyEl.hidden = true;
    }

    function reviewersShowAllowed() {
      const allowed = document.getElementById("reviewersAllowed");
      const denied = document.getElementById("reviewersDenied");
      if (allowed) allowed.hidden = false;
      if (denied) denied.hidden = true;
    }

    function reviewersDayValue() {
      const el = document.getElementById("reviewersDate");
      return (el && el.value) || cashTodayKey();
    }

    function reviewerNameOf(id) {
      const key = String(id || "");
      const u = (state.users || []).find(function (x) { return String(x.id) === key; });
      if (u) return u.fullName || u.username || "مستخدم";
      return key ? key.slice(0, 8) : "غير معروف";
    }

    function reviewersBranchParts(code) {
      const b = (BRANCHES || []).find(function (x) { return String(x.code) === String(code); });
      return {
        name: b ? b.name : String(code || "-"),
        code: b ? formatBranch3(b.code) : String(code || "-")
      };
    }

    function reviewersRemain(total, reviewed) {
      if (total == null) return null;
      const left = Number(total) - Number(reviewed || 0);
      return left > 0 ? left : 0;
    }

    /* ============================================================
       v176 — سجل حركة المراجعين: صف واحد لكل إجراء (موافقة، رفض،
       استلام، خطأ في الشيت، تغيير حالة) بالمراجع والوقت والفرع والكود
       والسبب. بيتخزن في جدول reviewer_activity، والشاشة بتقرا منه
       وتجمع لكل مراجع في اليوم. كان قبل كده عدادات بس بتتبعت بـRPC
       المخزن التجريبي مش بينفذه، فالشاشة كانت بتفضل فاضية.
       ============================================================ */
    const REVIEW_ACTIVITY_TABLE = "reviewer_activity";
    const REVIEW_ACTION_LABELS = {
      approved: "موافق",
      rejected: "مرفوض",
      received: "استلام",
      error: "خطأ في الشيت",
      state_change: "تغيير حالة"
    };
    let reviewActivityWritten = 0;
    let reviewActivityLast = { key: "", at: 0 };

    /* v186 — نوع الحالة: نقدي ولا آجل. بيتسجّل وقت الحركة نفسها، مش بيتخمّن
       بعد كده. لو مش معروف ساعتها بيفضل فاضي وبيظهر «غير محدد» في الشاشة. */
    function reviewerActivityType(action, digits, extra) {
      const explicit = String((extra && extra.paymentType) || "");
      if (explicit === "cash" || explicit === "ajel") return explicit;
      /* موافقة/رفض بتيجي من شاشة النقدي نفسها، فالنوع معروف من غير أي بحث */
      if (action === "approved" || action === "rejected") return "cash";
      try {
        const info = (typeof cashLookupInReports === "function") ? cashLookupInReports(digits) : null;
        if (info) return info.ajel ? "ajel" : "cash";
      } catch (e) { /* البحث ما يمنعش تسجيل الحركة */ }
      return "";
    }

    /* v186 — عمود payment_type على reviewer_activity. لو العمود لسه ما اتعملش
       في القاعدة، الحركة بتتسجل من غيره والنوع يبقى «غير محدد» — الضياع
       أسوأ من عمود ناقص، والسكربت بيضيفه مرة واحدة. */
    let reviewActivityTypeColumn = null;

    function reviewActivityMissingType(error) {
      const msg = String((error && (error.message || error.details || error.hint)) || error || "");
      return /payment_type/i.test(msg);
    }

    function reviewerActivityRow(action, code, extra) {
      const me = (typeof getCurrentUser === "function" ? getCurrentUser() : null) || {};
      const digits = cashDigits(code) || String(code || "");
      let branch = String((extra && extra.branch) || "");
      if (!branch) { try { branch = String(cashActiveBranch() || ""); } catch (e) { branch = ""; } }
      if (!branch) { try { branch = String(cashBranchOf(digits) || ""); } catch (e) { branch = ""; } }
      if (!branch) branch = "-";
      return {
        reviewer_id: String(me.id == null ? "" : me.id),
        reviewer_name: String(me.fullName || me.username || "مستخدم"),
        day: cashTodayKey(),
        at: nowIso(),
        action: String(action || ""),
        action_label: REVIEW_ACTION_LABELS[action] || String(action || ""),
        code: digits,
        branch_code: branch,
        payment_type: reviewerActivityType(action, digits, extra) || null,
        reason: String((extra && extra.reason) || ""),
        note: String((extra && extra.note) || "")
      };
    }

    /* بترجع true لو الصف اتكتب فعلًا */
    async function reviewerActivityLog(action, code, extra) {
      try {
        if (typeof sb === "undefined" || !sb) return false;
        const row = reviewerActivityRow(action, code, extra);
        /* منع التكرار: نفس الحركة لنفس الكود في أقل من 4 ثواني = ضغطة مكررة */
        const key = [row.reviewer_id, row.action, row.code, row.reason].join("|");
        const now = Date.now();
        if (key === reviewActivityLast.key && now - reviewActivityLast.at < 4000) return false;
        if (reviewActivityTypeColumn === false) delete row.payment_type;
        let res = await sb.from(REVIEW_ACTIVITY_TABLE).insert(row);
        if (res && res.error && reviewActivityMissingType(res.error)) {
          reviewActivityTypeColumn = false;
          delete row.payment_type;
          res = await sb.from(REVIEW_ACTIVITY_TABLE).insert(row);
        }
        if (res && res.error) { console.warn("activity log failed", res.error); return false; }
        if (reviewActivityTypeColumn === null) reviewActivityTypeColumn = true;
        reviewActivityLast = { key: key, at: now };
        reviewActivityWritten += 1;
        /* v192 — أي حركة جديدة تبطل كاش الشاشة، فالملخص يتعيد حسابه من
           الصفوف اللي في القاعدة مش من قايمة قديمة */
        reviewersCache.day = "";
        reviewersCache.rows = null;
        if (activeScreen === "reviewers") renderReviewersScreen(true);
        return true;
      } catch (e) {
        console.warn("activity log failed", e);
        return false;
      }
    }

    window.cashReviewActivityLog = reviewerActivityLog;
    window.cashReviewActivityCount = function () { return reviewActivityWritten; };

    async function renderReviewersScreen(force) {
      const body = document.getElementById("reviewersBody");
      if (!body) return;
      if (!reviewersCanOpen()) { reviewersShowDenied(); return; }
      reviewersShowAllowed();
      const day = reviewersDayValue();
      if (!force && reviewersCache.day === day && reviewersCache.rows) { reviewersPaint(); return; }
      if (reviewersCache.loading) return;
      reviewersCache.loading = true;
      const noteEl = document.getElementById("reviewersNote");
      if (noteEl) noteEl.textContent = "بقرأ سجل الحركة…";
      let rows = null;
      let error = "";
      try {
        const baseCols = "reviewer_id,reviewer_name,day,at,action,action_label,code,branch_code,reason,note";
        const cols = reviewActivityTypeColumn === false ? baseCols : baseCols.replace("branch_code,", "branch_code,payment_type,");
        let res = await sb.from(REVIEW_ACTIVITY_TABLE).select(cols).eq("day", day);
        if (res && res.error && reviewActivityMissingType(res.error)) {
          reviewActivityTypeColumn = false;
          res = await sb.from(REVIEW_ACTIVITY_TABLE).select(baseCols).eq("day", day);
        }
        if (res && res.error) throw res.error;
        rows = (res && res.data) || [];
      } catch (e) {
        error = pgErrorText(e);
      }
      reviewersCache = { day: day, rows: rows, loading: false, error: error };
      reviewersPaint();
    }

    function reviewersPaint() {
      if (!reviewersCanOpen()) { reviewersShowDenied(); return; }
      const body = document.getElementById("reviewersBody");
      const recentBody = document.getElementById("reviewersRecentBody");
      const emptyEl = document.getElementById("reviewersEmpty");
      const pill = document.getElementById("reviewersPill");
      const noteEl = document.getElementById("reviewersNote");
      if (!body) return;

      if (reviewersCache.error) {
        body.innerHTML = "";
        if (recentBody) recentBody.innerHTML = "";
        if (emptyEl) {
          emptyEl.hidden = false;
          emptyEl.textContent = "مش قادر أقرا سجل الحركة: " + reviewersCache.error;
        }
        if (pill) pill.textContent = "خطأ في القراءة";
        if (noteEl) noteEl.textContent = "";
        return;
      }

      const q = String((document.getElementById("reviewersSearch") || {}).value || "").trim();
      const all = (reviewersCache.rows || []).slice().sort(function (a, b) {
        return String(b.at || "").localeCompare(String(a.at || ""));
      });
      const rows = q ? all.filter(function (r) {
        return String(r.reviewer_name || "").indexOf(q) >= 0 || String(r.code || "").indexOf(q) >= 0;
      }) : all;

      /* تجميع لكل مراجع */
      /* v186 — نقدي وآجل منفصلين للاستلام والأخطاء. موافق/مرفوض من شاشة
         النقدي بس، فبيفضلوا زي ما هم. الصفوف القديمة اللي اتكتبت قبل
         التسجيل ده بتبان «غير محدد» — مش بنخمّن نوعها. */
      const byReviewer = {};
      rows.forEach(function (r) {
        const id = String(r.reviewer_id || r.reviewer_name || "-");
        const rec = byReviewer[id] || (byReviewer[id] = {
          name: String(r.reviewer_name || "مستخدم"), approved: 0, rejected: 0,
          recvCash: 0, recvAjel: 0, errCash: 0, errAjel: 0, unknown: 0,
          total: 0, last: "", branches: {}
        });
        rec.total += 1;
        const kind = String(r.payment_type || "");
        if (r.action === "approved") rec.approved += 1;
        else if (r.action === "rejected") rec.rejected += 1;
        else if (r.action === "error") {
          if (kind === "ajel") rec.errAjel += 1;
          else if (kind === "cash") rec.errCash += 1;
          else rec.unknown += 1;
        } else if (r.action === "received") {
          if (kind === "ajel") rec.recvAjel += 1;
          else if (kind === "cash") rec.recvCash += 1;
          else rec.unknown += 1;
        }
        if (r.branch_code) rec.branches[String(r.branch_code)] = true;
        if (!rec.last || String(r.at || "") > rec.last) rec.last = String(r.at || "");
      });
      const list = Object.keys(byReviewer).map(function (k) { return byReviewer[k]; })
        .sort(function (a, b) { return b.total - a.total; });

      body.innerHTML = list.length
        ? list.map(function (r) {
          const cell = function (n) { return '<td style="text-align:center;">' + n + "</td>"; };
          return "<tr><td><strong>" + escapeHtml(r.name) + "</strong></td>" +
            cell(r.approved) + cell(r.rejected) +
            cell(r.recvCash) + cell(r.recvAjel) +
            cell(r.errCash) + cell(r.errAjel) +
            cell(r.unknown) +
            "<td>" + escapeHtml(formatTimestamp(r.last) || "-") + "</td></tr>";
        }).join("")
        : '<tr><td colspan="9" class="cash-note" style="text-align:center;">مفيش حركة مسجلة في اليوم ده لسه.</td></tr>';

      if (recentBody) {
        recentBody.innerHTML = rows.length
          ? rows.slice(0, 60).map(function (r) {
            return "<tr><td>" + escapeHtml(formatTimestamp(r.at) || "-") + "</td>" +
              "<td>" + escapeHtml(String(r.reviewer_name || "")) + "</td>" +
              '<td dir="ltr" style="text-align:center;">' + escapeHtml(String(r.code || "-")) + "</td>" +
              "<td>" + escapeHtml(String(r.action_label || r.action || "")) + "</td>" +
              "<td>" + escapeHtml(String(r.branch_code || "-")) + "</td>" +
              "<td>" + escapeHtml(String(r.reason || r.note || "-")) + "</td></tr>";
          }).join("")
          : '<tr><td colspan="6" class="cash-note" style="text-align:center;">مفيش صفوف.</td></tr>';
      }

      if (pill) pill.textContent = rows.length ? (rows.length + " حركة") : "مفيش حركة";
      if (noteEl) {
        /* v192 — لو اكتبت حركة في الجلسة دي ومش ظاهرة في القراءة، ده يبان
           في السطر ده بدل ما يفضل مستخبي */
        const missing = Math.max(0, reviewActivityWritten - (reviewersCache.rows || []).length);
        noteEl.textContent = "صفوف اليوم: " + (reviewersCache.rows || []).length +
          " · اتكتب في الجلسة دي: " + reviewActivityWritten +
          (missing ? (" · ⚠ " + missing + " حركة اتكتبت ومش ظاهرة في القراءة") : "") +
          (q ? (" · فلتر: «" + q + "»") : "");
      }
      if (emptyEl) {
        emptyEl.hidden = rows.length > 0;
        emptyEl.textContent = rows.length ? "" : "مفيش أي حركة مسجلة في اليوم ده. جرّب تحدّد يوم تاني أو دوس «تحديث».";
      }
    }

    function bindReviewersScreen() {
      if (!reviewersCanOpen()) { reviewersShowDenied(); return; }
      const dateEl = document.getElementById("reviewersDate");
      if (dateEl && !dateEl.dataset.bound) {
        dateEl.dataset.bound = "1";
        if (!dateEl.value) dateEl.value = cashTodayKey();
        dateEl.addEventListener("change", function () {
          reviewersCache.day = "";
          renderReviewersScreen(true);
        });
      }
      const searchEl = document.getElementById("reviewersSearch");
      if (searchEl && !searchEl.dataset.bound) {
        searchEl.dataset.bound = "1";
        searchEl.addEventListener("input", function () { reviewersPaint(); });
      }
      const btn = document.getElementById("reviewersRefreshBtn");
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", function () {
          reviewersCache.day = "";
          renderReviewersScreen(true);
        });
      }
    }

    /* ============================================================
       v120 — مراجعة النقدي واحدة واحدة: كود واحد كبير في نص الكارت،
       تقبل أو ترفض، ويروح على اللي بعده اللي لسه ما اتقررش.
       الملف بيتقرا من نفس فولدر المستندات (مفيش رفع ولا نت).
       القايمة الكاملة والجدول القديم مخفيين ورا زرار.
       ============================================================ */
    /* v189 — rot: زاوية كل ملف (اسم|مسار → درجات)، rotKey: الملف المعروض دلوقتي */
    let cashPreviewState = { digits: "", fileIdx: 0, zoom: 1, url: "", key: "", full: false, rejectOpen: false, pdfToken: 0, choice: "ok", rot: null, rotKey: "" };

    function cashPreviewList() {
      return cashReviewList();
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

    function cashOneDecide(state, reason) {
      const cur = cashPreviewCurrent();
      if (!cur) return;
      cashDecide(cur.code, state, reason || "");
      cashOneAfterDecision();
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
      cashOneDecide("rejected", reason);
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

    window.cashRotateDoc = function (step) {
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
    };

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
        b.addEventListener("click", function () {
          cashPreviewState.fileIdx = Number(b.dataset.cashPrevFile) || 0;
          cashPreviewState.key = "";
          cashPreviewPaint(true);
        });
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
      if (btn) btn.addEventListener("click", function () {
        if (typeof cashPickFolder === "function") cashPickFolder();
      });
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
      canvas.addEventListener("click", function () { cashPreviewZoomCycle(); });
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
          img.addEventListener("click", function () { cashPreviewZoomCycle(); });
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
        window.addEventListener("resize", function () { cashOneFitViewport(); });
      }
      const fullBtn = document.getElementById("cashPreviewFullBtn");
      if (fullBtn && !fullBtn.dataset.bound) {
        fullBtn.dataset.bound = "1";
        fullBtn.addEventListener("click", function () { cashPreviewSetFull(!cashPreviewState.full); });
      }
      /* v189 — لف المستند يمين/شمال 90 درجة */
      const rotRight = document.getElementById("cashPreviewRotRight");
      if (rotRight && !rotRight.dataset.bound) {
        rotRight.dataset.bound = "1";
        rotRight.addEventListener("click", function () { window.cashRotateDoc(90); });
      }
      const rotLeft = document.getElementById("cashPreviewRotLeft");
      if (rotLeft && !rotLeft.dataset.bound) {
        rotLeft.dataset.bound = "1";
        rotLeft.addEventListener("click", function () { window.cashRotateDoc(-90); });
      }
      const okBtn = document.getElementById("cashPreviewApprove");
      if (okBtn && !okBtn.dataset.bound) {
        okBtn.dataset.bound = "1";
        okBtn.addEventListener("click", function () { cashOneDecide("ok", ""); });
      }
      const noBtn = document.getElementById("cashPreviewReject");
      if (noBtn && !noBtn.dataset.bound) {
        noBtn.dataset.bound = "1";
        noBtn.addEventListener("click", function () { cashOneOpenReject(); });
      }
      const prevBtn = document.getElementById("cashOnePrev");
      if (prevBtn && !prevBtn.dataset.bound) {
        prevBtn.dataset.bound = "1";
        prevBtn.addEventListener("click", function () { cashPreviewStep(-1); });
      }
      const nextBtn = document.getElementById("cashOneNext");
      if (nextBtn && !nextBtn.dataset.bound) {
        nextBtn.dataset.bound = "1";
        nextBtn.addEventListener("click", function () { cashPreviewStep(1); });
      }
      const confBtn = document.getElementById("cashOneRejectConfirm");
      if (confBtn && !confBtn.dataset.bound) {
        confBtn.dataset.bound = "1";
        confBtn.addEventListener("click", function () { cashOneConfirmReject(); });
      }
      const cancBtn = document.getElementById("cashOneRejectCancel");
      if (cancBtn && !cancBtn.dataset.bound) {
        cancBtn.dataset.bound = "1";
        cancBtn.addEventListener("click", function () { cashOneCancelReject(); });
      }
      /* v171 — Enter في خانة السبب بيسجل الرفض، وEsc بيلغي ويسيب الكود من غير قرار */
      const reasonInput = document.getElementById("cashOneReason");
      if (reasonInput && !reasonInput.dataset.bound) {
        reasonInput.dataset.bound = "1";
        reasonInput.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); cashOneEnterSave(ev); }
          else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); cashOneCancelReject(); }
        });
        /* v173 — اختيار من قايمة الاقتراحات بيسجل على طول، من غير ضغطة تانية */
        reasonInput.addEventListener("change", function () {
          if (!cashPreviewState.rejectOpen) return;
          if (cashRejectSaving) return;
          if (!String(reasonInput.value || "").trim()) return;
          if (document.activeElement !== reasonInput) return;
          cashOneConfirmReject();
        });
        reasonInput.addEventListener("compositionend", function () {
          if (cashRejectPendingEnter) { cashRejectPendingEnter = false; cashOneConfirmReject(); }
        });
      }
      const togBtn = document.getElementById("cashPresentToggle");
      if (togBtn && !togBtn.dataset.bound) {
        togBtn.dataset.bound = "1";
        togBtn.addEventListener("click", function () { cashOneToggleList(); });
      }
      const tabBtn = document.getElementById("cashPreviewNewTab");
      if (tabBtn && !tabBtn.dataset.bound) {
        tabBtn.dataset.bound = "1";
        tabBtn.addEventListener("click", function () {
          if (cashPreviewState.url) window.open(cashPreviewState.url, "_blank", "noopener");
        });
      }
      const body = document.getElementById("cashPresentBody");
      if (body && !body.dataset.selBound) {
        body.dataset.selBound = "1";
        body.addEventListener("click", function (ev) {
          const tr = ev.target.closest ? ev.target.closest("tr[data-cash-sel]") : null;
          if (!tr) return;
          if (ev.target.closest("button, input, a, select, textarea")) return;
          cashPreviewSelect(tr.dataset.cashSel);
        });
      }
      if (!document.body.dataset.cashPreviewKeys) {
        document.body.dataset.cashPreviewKeys = "1";
        document.addEventListener("keydown", cashPreviewHandleKey);
      }
    }

    /* ============================================================
       v130 — الأكواد المستثناة بتتخزن مرة واحدة لكل الفروع في الداتابيز.
       سطر واحد بس (scope = all) عشان الضغط يفضل خفيف، والقايمة نفسها
       بتتطبق على أي فرع تفتحه.
       ============================================================ */
    const CASH_EXCLUDED_TABLE = "cash_excluded_codes";

    let cashExcludedState = {
      branch: "",
      loaded: false,
      loading: false,
      saving: false,
      dirty: false,
      updatedAt: "",
      note: ""
    };

    const CASH_EXCLUDED_SCOPE = "all";

    /* القايمة واحدة لكل الفروع — مفيش مفتاح فرع */
    function cashExcludedKey() {
      return CASH_EXCLUDED_SCOPE;
    }

    /* ============================================================
       v175 — نسخة من قائمة المستثنى على الجهاز (IndexedDB) كخطة بديلة.
       الحفظ الرسمي زي ما هو في جدول cash_excluded_codes (سطر واحد،
       scope = all، لكل الفروع). النسخة دي بتتحفظ مع كل حفظ، وبترجع
       بس لو الداتابيز مش متاحة وقت فتح الصفحة — عشان القايمة ما تختفيش
       من قدامه أبدًا، وما تتغيرش من نفسها.
       ============================================================ */
    const CASH_EXCLUDED_MIRROR_KEY = "excluded:all";

    async function cashExcludedMirrorSave(codes, at) {
      try {
        await cashIdbPut(CASH_IDB_FOLDERS, {
          key: CASH_EXCLUDED_MIRROR_KEY,
          codes: (codes || []).slice(),
          at: at || nowIso()
        });
      } catch (e) {}
    }

    async function cashExcludedMirrorLoad() {
      try {
        const rows = await cashIdbAll(CASH_IDB_FOLDERS);
        const rec = rows.filter(function (r) { return r.key === CASH_EXCLUDED_MIRROR_KEY; })[0] || null;
        if (!rec || !Array.isArray(rec.codes)) return null;
        return rec;
      } catch (e) { return null; }
    }

    /* بترجع true لو قدرت تعرض نسخة الجهاز */
    async function cashExcludedUseMirror(reason) {
      const rec = await cashExcludedMirrorLoad();
      if (!rec) return false;
      if (!cashExcludedState.dirty) {
        cashExcludedSetText((rec.codes || []).join("\n"));
        cashExcludedState.dirty = false;
      }
      cashExcludedState.loaded = true;
      cashExcludedState.savedInfo = "نسخة الجهاز: " + (rec.codes || []).length + " سطر" +
        (rec.at ? (" · آخر حفظ " + cashExcludedWhen(rec.at)) : "") +
        " — " + (reason || "الداتابيز مش متاحة دلوقتي");
      cashExcludedPaintCurrent();
      return true;
    }

    function cashExcludedPaintNote(text) {
      if (typeof text === "string") cashExcludedState.note = text;
      const el = document.getElementById("cashExcludedNote");
      if (!el) return;
      /* v138 — الملاحظة بقت أكتر من سطر (الشركات + المستثنى + التنبيهات) */
      const raw = String(cashExcludedState.note || "");
      el.innerHTML = raw
        ? raw.split("\n").map(function (line) { return escapeHtml(line); }).join("<br>")
        : "";
    }

    function cashExcludedWhen(iso) {
      const d = iso ? new Date(iso) : new Date();
      if (isNaN(d.getTime())) return "";
      const pad = function (n) { return String(n).padStart(2, "0"); };
      return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
    }

    function cashExcludedSetText(text) {
      const box = document.getElementById("cashExcluded");
      if (box) box.value = text || "";
      cashState.excludedText = text || "";
      cashParseExcluded();
      /* v135 — مش بنصفّر المطابقة: شيت الأخطاء والعدادات بيفلتروا على
         المستثنى وهم بيتحسبوا، فالقايمة بتتظبط على طول */
      cashState.reviewIdx = -1;
    }

    /* v135 — بعد أي تغيير في المستثنى: إعادة بناء الشيت من نفس الملفات
       المقروءة، من غير قراءة فولدر ولا مطابقة من الأول */
    function cashExcludedRebuild() {
      cashState.reviewIdx = -1;
      cashState.presentIdx = null;
      if (cashState.report && (cashState.files || []).length) {
        cashApplyMatch().catch(function () { renderCashScreen(); });
        return;
      }
      renderCashScreen();
    }

    /* v131 — الخانة بتاخد أكواد بس: بنشيل أي كلام، وبنوري الأكواد اللي هتتحفظ */
    /* v135 — وبقت تقبل الكود بأي شكل: 72261234896 أو 72-26-12-34896 أو
       أرقام عربي. قبل كده الكود بالفواصل كان بيتشال من الخانة في سكوت،
       وأحمد يفتكر إنه استثناه وهو ماوصلش للقايمة أصلًا. */
    function cashExcludedCleanText(raw) {
      const out = [];
      const seen = {};
      let dropped = 0;
      String(raw == null ? "" : raw).split(/\r?\n/).forEach(function (line) {
        const text = String(line).replace(/\s+/g, " ").trim();
        if (!text) return;
        /* v139 — سطر أرقام بس: بنشيل الفواصل والأصفار زي الأول.
           سطر فيه حروف (اسم شركة) بيفضل زي ما هو. مفيش قاعدة طول. */
        const onlyDigits = !/[A-Za-z\u0600-\u06FF]/.test(text);
        const value = onlyDigits ? cashDigits(text).replace(/^0+/, "") : text;
        if (!value) { dropped += 1; return; }
        const key = onlyDigits ? ("d:" + value) : ("n:" + cashNormPayerName(value));
        if (seen[key]) return;
        seen[key] = true;
        out.push(value);
      });
      return { text: out.join("\n"), codes: out, dropped: dropped, rejected: [] };
    }

    function cashExcludedApplyClean(showNote) {
      const res = cashExcludedCleanText(cashState.excludedText);
      const box = document.getElementById("cashExcluded");
      const changed = res.text !== String(cashState.excludedText || "");
      if (changed) {
        if (box) box.value = res.text;
        cashState.excludedText = res.text;
        cashParseExcluded();
        cashState.reviewIdx = -1;
      }
      if (showNote) {
        cashExcludedState.lastIssue = res.dropped ? ("اتشال " + res.dropped + " سطر فاضي") : "";
        cashExcludedPaintCurrent();
      }
      return res;
    }

    /* v139 — شركات التقرير: كود الشركة (لو موجود في الصف) واسمها وعدد أكوادها */
    function cashReportPayers() {
      const r = cashState.report;
      const codes = (r && Array.isArray(r.codes)) ? r.codes : [];
      const list = [];
      const byKey = Object.create(null);
      let withId = 0;
      codes.forEach(function (c) {
        const p = cashPayerOf(c);
        if (p.id) withId += 1;
        const key = p.id ? ("id:" + p.id) : (p.name ? ("name:" + cashNormPayerName(p.name)) : "none");
        if (!byKey[key]) {
          byKey[key] = { id: p.id, name: p.name, count: 0 };
          list.push(byKey[key]);
        }
        byKey[key].count += 1;
      });
      list.sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        return String(a.name).localeCompare(String(b.name), "ar");
      });
      return { list: list, codesWithId: withId, total: codes.length };
    }

    function cashPayerLabel(p) {
      const name = p && p.name ? p.name : "بدون شركة";
      return p && p.id ? (p.id + " " + name) : name;
    }

    /* اللي اتكتب في الخانة: أنهي شركات في التقرير اتصابت، وأنهي لأ */
    function cashExcludedAnalysis() {
      const lines = cashExcludedLines();
      const payers = cashReportPayers();
      const matched = [];
      const unknown = [];
      lines.forEach(function (line) {
        /* v148 — نفس قاعدة الفلتر بالحرف: الأرقام كود بس لو في أول السطر،
           والمطابقة بالاسم كامل (مفيش مطابقة بالبادئة) عشان الملاحظة تقول
           اللي الفلتر عمله فعلًا. */
        const p = cashExcludedLineParts(line);
        const digits = p.digits;
        const nameKey = cashNormPayerName(p.rest);
        let hit = null;
        if (digits) {
          hit = payers.list.filter(function (x) { return x.id && x.id === digits; })[0] || null;
        }
        if (!hit && nameKey) {
          hit = payers.list.filter(function (x) { return cashNormPayerName(x.name) === nameKey; })[0] || null;
        }
        for (let pi = 0; pi < p.parts.length && !hit; pi++) {
          hit = payers.list.filter(function (x) { return cashNormPayerName(x.name) === p.parts[pi]; })[0] || null;
        }
        if (hit) {
          if (matched.indexOf(hit) === -1) matched.push(hit);
          return;
        }
        unknown.push({ line: line, digits: digits });
      });
      return { lines: lines, payers: payers, matched: matched, unknown: unknown };
    }

    /* النص اللي بيتكتب تحت الخانة: شركات التقرير بأكوادها، واللي المستثنى
       بيعمله، وأي سطر مش شركة في التقرير — بكلام صريح مش بسكوت. */
    function cashExcludedSummaryText() {
      const a = cashExcludedAnalysis();
      const lines = [];
      if (a.payers.list.length) {
        lines.push("الشركات في التقرير: " + a.payers.list.map(function (p) {
          return cashPayerLabel(p) + " (" + p.count + " كود)";
        }).join(" · "));
      }
      if (a.matched.length) {
        lines.push("مستثنى: " + a.matched.map(function (p) {
          return cashPayerLabel(p) + " (" + p.count + " كود)";
        }).join(" · "));
      }
      a.unknown.forEach(function (x) { lines.push(x.line + " مش شركة في التقرير"); });
      if (!a.payers.codesWithId && a.unknown.some(function (x) { return Boolean(x.digits); })) {
        lines.push("التقرير مفيهوش أكواد شركات — اكتب اسم الشركة زي ما هو في عمود «الشركة»");
      }
      if (!a.payers.total && a.lines.length) lines.push("ارفع التقرير عشان الاستثناء يتطبق");
      return lines.join("\n");
    }

    /* كل سطر في الملاحظة بيتجمع هنا: المحفوظ، اللي المستثنى بيعمله،
       أي سطر مش مقبول، وهل فيه تعديلات مش محفوظة */
    function cashExcludedNoteText() {
      /* v169 — بنقول بس لما يحصل حاجة: محفوظ، أو فيه تعديل مش محفوظ، أو مشكلة */
      const parts = [];
      const saved = String(cashExcludedState.savedInfo || "");
      if (saved && saved.indexOf("محفوظ لكل الفروع") !== -1) parts.push(saved);
      if (cashExcludedState.lastIssue) parts.push(cashExcludedState.lastIssue);
      if (cashExcludedState.dirty) parts.push("فيه تعديلات مش محفوظة — اضغط «حفظ المستثنى»");
      return parts.join("\n");
    }

    function cashExcludedPaintCurrent() {
      cashExcludedPaintNote(cashExcludedNoteText());
    }


    async function cashExcludedLoad(force) {
      const key = cashExcludedKey();
      if (!force && cashExcludedState.loaded) return;
      if (typeof sb === "undefined" || !sb) {
        await cashExcludedUseMirror("مفيش اتصال بقاعدة البيانات");
        return;
      }
      cashExcludedState.branch = key;
      cashExcludedState.loading = true;
      cashExcludedPaintNote("بقرأ المستثنى المحفوظ…");
      try {
        const res = await sb.from(CASH_EXCLUDED_TABLE)
          .select("scope,codes,updated_at")
          .eq("scope", key)
          .limit(1);
        if (res && res.error) throw res.error;
        const row = (res && res.data && res.data[0]) || null;
        const list = (row && Array.isArray(row.codes)) ? row.codes : [];
        /* v135 — لو أحمد بيكتب في الخانة، القراءة من الداتابيز ما تمسحش
           كلامه (ده كان بيضيّع الكود اللي هو لسه كاتبه) */
        if (!cashExcludedState.dirty) {
          cashExcludedSetText(list.join("\n"));
          cashExcludedState.dirty = false;
        }
        cashExcludedState.loaded = true;
        cashExcludedState.updatedAt = row ? String(row.updated_at || "") : "";
        cashExcludedState.savedInfo = list.length
          ? ("محفوظ لكل الفروع: " + list.length + " سطر" + (cashExcludedState.updatedAt ? " · آخر تحديث " + cashExcludedWhen(cashExcludedState.updatedAt) : ""))
          : "مفيش مستثنى محفوظ — اكتب كود الشركة واضغط «حفظ المستثنى»";
        /* v175 — نسخة على الجهاز مع كل قراءة ناجحة */
        await cashExcludedMirrorSave(list, cashExcludedState.updatedAt || nowIso());
        renderCashScreen();
      } catch (e) {
        cashExcludedState.loaded = false;
        const usedMirror = await cashExcludedUseMirror("مش قادر أقرا المستثنى من الداتابيز: " + pgErrorText(e));
        if (!usedMirror) {
          cashExcludedState.savedInfo = "مش قادر أقرا المستثنى من الداتابيز: " + pgErrorText(e) + " — ومفيش نسخة على الجهاز.";
          cashExcludedPaintCurrent();
        }
      } finally {
        cashExcludedState.loading = false;
      }
    }

    async function cashExcludedSave() {
      const key = cashExcludedKey();
      if (typeof sb === "undefined" || !sb) { showToast("مفيش اتصال بقاعدة البيانات"); return; }
      if (cashExcludedState.saving) return;
      const clean = cashExcludedApplyClean(false);
      const list = clean.codes;
      cashExcludedState.saving = true;
      cashExcludedPaintNote("بحفظ…");
      try {
        const me = getCurrentUser() || {};
        const stamp = nowIso();
        const res = await sb.from(CASH_EXCLUDED_TABLE).upsert({
          scope: key,
          codes: list,
          updated_by: me.id || null,
          updated_at: stamp
        }, { onConflict: "scope" });   /* v131 — المفتاح اسمه scope مش branch_code */
        if (res && res.error) throw res.error;
        cashExcludedState.branch = key;
        cashExcludedState.loaded = true;
        cashExcludedState.dirty = false;
        cashExcludedState.updatedAt = stamp;
        cashExcludedState.savedInfo = "اتحفظ لكل الفروع: " + list.length + " سطر · " + cashExcludedWhen(stamp);
        cashExcludedState.lastIssue = "";
        /* v175 — نسخة الجهاز بتتحدث مع الحفظ */
        await cashExcludedMirrorSave(list, stamp);
        showToast("اتحفظ المستثنى (" + list.length + " كود) — بيتطبق على كل الفروع");
        addAuditLog("الحصر النقدي", "حفظ قائمة المستثنى (" + list.length + " كود)", "-", key);
        /* v135 — بنعيد بناء الشيت على طول بالقايمة الجديدة، من غير قراءة
           فولدر تاني (ده كان بيأخر التحديث ولو الفولدر مقفول مايحصلش خالص) */
        cashExcludedRebuild();
      } catch (e) {
        const code = (e && e.code) ? (" [" + e.code + "]") : "";
        cashExcludedState.savedInfo = "مش اتحفظ: " + pgErrorText(e) + code + " — الجدول " + CASH_EXCLUDED_TABLE;
        cashExcludedPaintCurrent();
        showToast("المستثنى ما اتحفظش — شوف الرسالة تحت الخانة");
      } finally {
        cashExcludedState.saving = false;
      }
    }

    function bindCashExcluded() {
      const btn = document.getElementById("cashExcludedSave");
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", function () { cashExcludedSave(); });
      }
      const box = document.getElementById("cashExcluded");
      if (box && !box.dataset.boundExcluded) {
        box.dataset.boundExcluded = "1";
        box.addEventListener("input", function () {
          cashExcludedState.dirty = true;
          cashExcludedState.lastIssue = "";
          cashExcludedPaintCurrent();
          /* v135 — الشيت بيتظبط على طول وانت بتكتب، مش بعد المطابقة */
          cashState.excludedText = box.value;
          cashParseExcluded();
          cashState.reviewIdx = -1;
          cashState.presentIdx = null;
          cashRenderResults();
          cashRenderPlan();
          /* v131 — بعد ما يبطّل كتابة، بنشيل الكلام ونسيب الأكواد بس */
          if (box.__cleanTimer) clearTimeout(box.__cleanTimer);
          box.__cleanTimer = setTimeout(function () { cashExcludedApplyClean(true); cashExcludedRebuild(); }, 400);
        });
        box.addEventListener("blur", function () { cashExcludedApplyClean(true); cashExcludedRebuild(); });
      }
      cashExcludedPaintNote(cashExcludedState.note || "");
      /* v130 — بنجيب القايمة المحفوظة مرة واحدة أول ما الشاشة تفتح */
      try { cashExcludedLoad(); } catch (e) { /* الشبكة ما تمنعش الشاشة */ }
    }

    /* v202 — كل قايمة بتقول هي بتغطي إيه. الاستثناءات وسجل الإنزال بقوا
       الشهر الحالي (كانوا كل السنين قبل كده)، والقايمة بتقولها على طول. */
    function paintScopeNotes() {
      const add = function (screenId, text) {
        const sc = document.getElementById(screenId);
        if (!sc) return;
        let el = sc.querySelector(".v202-scope-note");
        if (!el) {
          el = document.createElement("div");
          el.className = "v202-scope-note";
          sc.insertBefore(el, sc.firstChild);
        }
        el.textContent = text;
      };
      add("screen-exceptions", "القايمة دي بتغطي الشهر الحالي. الاستثناءات الأقدم بتظهر في تقرير الاستثناءات بعد اختيار الفترة.");
      add("screen-dispatch", "السجل ده بيغطي الشهر الحالي. الإنزالات الأقدم بتظهر في تقرير الإنزال بعد اختيار الفترة.");
    }

    function renderAll() {
      try { backfillTransferProfiles(); } catch (e) { console.warn("transfer profile backfill skipped", e); }
      renderStorageBanner();
      applyUiTheme();
      renderHeaderAndNav();
      populateSelects();
      renderCashScreen();
      if (activeScreen === "reviewers") renderReviewersScreen();
      renderExceptionsTable();
      renderTransfersTable();
      renderErrorsTable();
      renderErrorLogTable();
      renderRelationsTable();
      renderDispatchTable();
      renderLifecycle(document.getElementById("lifecycleSearchInput").value);
      renderReports();
      renderAdminPanels();
      renderLookupAdmin();
      renderImportResults();
      renderOperationalArchives();
      bindOpenListSwitches();
      renderRelationsReceived();
      syncScopeSwitches(); /* بعد ما كل اللوحات تترسم، عشان القيمة متترجعش لأول اختيار */
      try { paintScopeNotes(); } catch (e) {}
    }

    /* v42 — أي خطأ برمجي أو وعد مرفوض مكنش متمسك بيظهر برسالة عربي بدل ما الزرار "مبيعملش حاجة".
       مرة كل 3 ثواني عشان ميبقاش فيه سيل رسائل. التفاصيل بتفضل في الـ console. */
    (function installVisibleErrors() {
      let lastShown = 0;
      function surface(message) {
        const now = Date.now();
        if (now - lastShown < 3000) return;
        lastShown = now;
        try { showToast("حصل خطأ في البرنامج: " + String(message || "غير معروف").slice(0, 140)); } catch (e) { /* ignore */ }
      }
      window.addEventListener("error", function (ev) {
        if (!ev || (!ev.error && !ev.message)) return; /* تحميل صورة أو سكربت مش خطأ كود */
        console.error("[app] uncaught", ev.error || ev.message);
        surface((ev.error && ev.error.message) || ev.message);
      });
      window.addEventListener("unhandledrejection", function (ev) {
        console.error("[app] unhandled rejection", ev && ev.reason);
        surface(ev && ev.reason && (ev.reason.message || ev.reason));
      });
    })();

    boot();
;
/* ===== app.js part 6 (from inline <script> #7) ===== */
/* v174 — قاموس اللغة: مفتاح = النص العربي زي ما هو في الصفحة، قيمة = الإنجليزي */
window.ALFA_I18N_DICT = {
 "اكتب أو امسح الكود الأول": "Enter or scan the code first",
 "تاريخ دخول الأوردر": "Order entry date",
 "طباعة ورقة الكود": "Print code slip",
 "كود التحويل": "Transfer code",
 "ورقة الكود": "Code slip",
 ". تواصل مع مدير النظام لإنشاء الملف ثم أعد المحاولة.": ". Contact your system administrator to create the profile, then try again.",
 "8 أحرف على الأقل": "At least 8 characters",
 "Acc.N (رقم الحساب / الكود)": "Acc.N (account / code number)",
 "Contract (جهة التعاقد / الشركة)": "Contract (payer / company)",
 "PDF / طباعة": "PDF / Print",
 "Patient Name (اسم المريض)": "Patient Name",
 "mistake (نوع الخطأ)": "mistake (error type)",
 "name@example.com أو اكتب اسم المستخدم فقط": "name@example.com or just the username",
 "notes (المطلوب / ملاحظات)": "notes (required / notes)",
 "آخر 7 أيام": "Last 7 days",
 "أخطاء الفروع": "Branch errors",
 "أرشف بواسطة": "Archived by",
 "أرشفة": "Archive",
 "أضف إلى أخطاء الفروع": "Add to branch errors",
 "أضِفها في الأخطاء — آجل بدون تحويل": "Add it to the errors — deferred with no transfer",
 "أكبر الجداول في قاعدة البيانات": "Largest tables in the database",
 "أكواد آجل —": "Deferred codes —",
 "أكواد الآجل": "Deferred codes",
 "أكواد النقدي": "Cash codes",
 "أنواع الأخطاء": "Error types",
 "أنواع التقارير": "Report types",
 "أي ملاحظة تخص الكود ده — هتظهر في سجل التحويلات وفي تاريخ الكود...": "Any note about this code — it shows in the transfers log and in the code history...",
 "إجراء": "Action",
 "إجراءات": "Actions",
 "إجمالي الآجل": "Deferred total",
 "إجمالي السجلات المحمّلة": "Total loaded records",
 "إجمالي الصفوف التقديري": "Estimated total rows",
 "إجمالي النقدي": "Cash total",
 "إجمالي راجع": "Total reviewed",
 "إجمالي فاضل": "Total remaining",
 "إخفاء": "Hide",
 "إدارة المراجعة والفرز": "Review and sorting department",
 "إدارة المستخدمين وتعديل كافة الصلاحيات لكل مستخدم": "Manage users and every permission for each user",
 "إضافة المستخدم": "Add user",
 "إضافة جماعية من Excel": "Bulk add from Excel",
 "إضافة عنصر للقوائم المرجعية": "Add a lookup item",
 "إضافة للسجل وشيت الأخطاء": "Add to the log and the errors sheet",
 "إضافة للقائمة": "Add to list",
 "إظهار / إخفاء وإعادة تسمية صفحات القائمة": "Show / hide and rename menu pages",
 "إظهار المعطّلة عشان ترجعها": "Show disabled items so you can restore them",
 "Language / اللغة": "Language",
 "اللغة / Language": "Language",
 "إظهار شريط التنبيه العام": "Show the global alert bar",
 "إعادة المحاولة": "Try again",
 "إغلاق": "Close",
 "إلغاء": "Cancel",
 "إلغاء — مفيش أي حفظ": "Cancel — nothing is saved",
 "إلغاء — مفيش حفظ": "Cancel — nothing saved",
 "إلى": "To",
 "إلى تاريخ": "To date",
 "إنزال التحويلات إلى الفروع": "Dispatch transfers to branches",
 "إنزال التحويلات للفروع": "Dispatch transfers to branches",
 "ابحث باسم المراجع...": "Search by reviewer name...",
 "اختر الفرع": "Choose the branch",
 "اختر من القائمة أو اكتب نوع خطأ جديد": "Pick from the list or type a new error type",
 "اختصارات فترة التسجيل": "Receipt period shortcuts",
 "اختيار نسخة للاسترداد": "Choose a backup to restore",
 "اختياري...": "Optional...",
 "اختَر الفرع اللي بتستلم منه.": "Choose the branch you are receiving from.",
 "اختَر الفرع اللي هتراجع عليه — المطابقة والعدادات وشيت الأخطاء كلهم عليه": "Choose the branch you are reviewing — matching, counters and the errors sheet all follow it",
 "اختَر فولدر المستندات": "Choose the documents folder",
 "اختَر ملف التقرير": "Choose the report file",
 "استثناءات مكتملة — تحويلها اتسجل مستلم صحيح": "Completed exceptions — the transfer was recorded as correctly received",
 "استخدام الخطة": "Plan usage",
 "استخدم النموذج الخاص بكل قائمة دون تغيير أسماء الأعمدة. يعرض النظام الصفوف المرفوضة ولا يضيف القيم المكررة.": "Use each list's own template without changing the column names. Rejected rows are shown and nothing is saved partially.",
 "استرداد النسخة المختارة": "Restore the selected backup",
 "استلام التحويل": "Receive transfer",
 "استلام التحويلات": "Receiving transfers",
 "استلام الفروع": "Branch receipts",
 "باركودات الفروع": "Branch barcodes",
 "استلامات اليومية": "Today's receipts",
 "إضافة فرع": "Add a branch",
 "رجوع للمسح": "Back to scanning",
 "جاهز للمسح": "Ready to scan",
 "اسم الشركة": "Company name",
 "اسم الشركة (Contract)": "Company name (Contract)",
 "اسم الشركة / الإدارة": "Company / department name",
 "اسم الشركة / جهة التعاقد...": "Company or payer name...",
 "اسم الشركة أو جهة التعاقد": "Company or payer name",
 "اسم الصفحة في القائمة": "Page name in the menu",
 "اسم المريض": "Patient name",
 "اسم المريض (Patient Name)": "Patient name (Patient Name)",
 "اسم المريض...": "Patient name...",
 "اسم المسؤول داخل الشركة...": "Person in charge inside the company...",
 "اسم المستخدم (للدخول)": "Username (for signing in)",
 "اسم المستخدم أو البريد الإلكتروني": "Username or email",
 "اسم الموظف": "Employee name",
 "اسم النظام": "System name",
 "اسم مانح الاستثناء...": "Exception granted by...",
 "اسم مسؤول العلاقات العامة": "Public relations officer name",
 "اعتماد الحالة": "Confirm status",
 "اعرض المؤرشف": "Show archived",
 "افتح «ليه؟» جنب أي كود ناقص تشوف أقرب الملفات ليه.": "Open «Why?» next to any missing code to see the closest files to it.",
 "افتح الـPDF كامل في تاب": "Open the full PDF in a tab",
 "افتح الفولدر المحفوظ": "Open the saved folder",
 "اكتب اسم مسؤول العلاقات أو اختر من الاقتراحات": "Type the relations officer name or pick from the suggestions",
 "اكتب الاسم أو نوع الخطأ...": "Type the name or the error type...",
 "اكتب الكود لعرض حركاته.": "Type the code to show its movements.",
 "اكتب سبب الخطأ (اختياري)": "Type the error reason (optional)",
 "اكتب سبب الرفض اللي هيظهر في شيت الأخطاء": "Type the rejection reason that will show in the errors sheet",
 "اكتب شروط أو تفاصيل المتابعة...": "Type the conditions or follow-up details...",
 "اكتب شروط الاستثناء...": "Type the exception conditions...",
 "اكتب كود الفرع أو اسمه...": "Type the branch code or name...",
 "اكتب نوع الخطأ أو اختر من الاقتراحات": "Type the error type or pick from the suggestions",
 "اكتبها مرة أخرى": "Type it again",
 "الأرشفة بقت للكود كله: الكود بيتأرشف مع كل سجلاته (أخطاء، علاقات، استثناءات، إنزال) وبيفضل بره كل السجلات المفتوحة لحد ما يترجّع. فتح التبويب يحتاج صلاحية إخراج من الأرشيف أو حذف من الأرشيف، والمراجع يقدر يتعامل مع سجلاته فقط.": "Archiving is now per code: the code is archived with all its records (errors, relations, exceptions, dispatch) and stays out of every list.",
 "الأرشيف": "Archive",
 "الأرشيف فارغ": "The archive is empty",
 "الأرقام دي عدّادات بس: كام كود خد قرار في اليوم لكل مراجع ولكل فرع، مقسومة نقدي وآجل، وكام لسه فاضل من تقرير الفرع. مفيش أسماء مرضى ولا مبالغ، ومفيش سطر لكل كود في قاعدة البيانات.": "These numbers are counters only: how many codes got a decision today per reviewer and per branch, split cash and deferred, and how many are still left in the branch report.",
 "الأكواد اللي ليها مستند": "Codes that have a document",
 "الإجراءات": "Procedures",
 "الإجمالي": "Total",
 "الإعدادات ناقصة": "Settings are missing",
 "الإيميل": "Email",
 "الاستثناءات": "Exceptions",
 "الاسم": "Name",
 "الباندويث وسجلات الخدمة بيتقاسوا في لوحة Supabase نفسها ومش متاحين من داخل قاعدة البيانات.": "Bandwidth and service logs are measured in the Supabase dashboard itself and are not available from inside the database.",
 "البحث": "Search",
 "التاريخ": "Date",
 "التاريخ والوقت": "Date and time",
 "التالي": "Next",
 "التحكم الكامل في الواجهة والشكل والقوائم": "Full control of the interface, look and menus",
 "التحكم في الواجهة والإعدادات": "Interface and settings control",
 "التسلسل": "Sequence",
 "التعطيل مش بيمسح العنصر: بيختفي من الاختيارات في كل الشاشات، والسجلات القديمة اللي عليه بتفضل باسمه. تقدر ترجّعه في أي وقت من «إظهار المعطّلة».": "Disabling does not delete the item: it disappears from the choices on every screen, and old records that use it keep its name.",
 "التفاصيل": "Details",
 "التقارير الأربعة": "The four reports",
 "التقارير": "Reports",
 "نوع التقرير": "Report type",
 "تقرير استلام الفروع": "Branch receipts report",
 "التقارير المرفوعة في الصفحة دي": "Reports uploaded in this page",
 "التقارير وتاريخ الكود": "Reports and code history",
 "التقرير مفيهوش صف إجمالي عام": "The report has no grand-total row",
 "التقرير مقروء": "Report read",
 "التوقيت": "Time",
 "الجدول": "Table",
 "الحالة": "Status",
 "الحالة الجديدة": "New status",
 "الحجم الكلي": "Total size",
 "الحجم الكلي يشمل البيانات والفهارس، والأرقام مقروءة من إحصاءات قاعدة البيانات نفسها.": "Total size includes data and indexes; the numbers are read from the database's own statistics.",
 "الحركة": "Movement",
 "الحصر النقدي": "Cash review",
 "الخطأ": "Error",
 "الدور": "Role",
 "الدور الوظيفي": "Job role",
 "السابق": "Previous",
 "السجل بيعرض حركات أخطائك إنت بس — شغل باقي المراجعين موجود في التقارير.": "This log shows your own error movements only — other reviewers' work is in the reports.",
 "السجل ده بيعرض استثناءاتك إنت بس — شغل باقي المراجعين موجود في التقارير.": "This log shows your own exceptions only — other reviewers' work is in the reports.",
 "السجل ده بيعرض التحويلات اللي استلمتها إنت بس، والأخطاء اليدوية اللي سجلتها — شغل باقي المراجعين موجود في التقارير.": "This log shows the transfers you received only, and the manual errors you logged — other reviewers' work is in the reports.",
 "السنة": "Year",
 "السنة / الشهر": "Year / month",
 "الشاشة": "Screen",
 "الشاشة بتعرض حركاتك إنت بس — شغل باقي المستخدمين موجود في التقارير.": "This screen shows your own movements only — other users' work is in the reports.",
 "الشاشة دي بتعرض كل حركة اتعملت في البرنامج، سطر لكل حركة: مين عملها، امتى، الكود لو فيه كود، والحركة نفسها. استلام، استلام تاني، تعليق علاقات، استلام معلق العلاقات، تعليق خطأ، حل خطأ، إنزال، أرشفة وإخراج من الأرشيف، تعديل سجل، تغيير حالة، إضافة سطر خطأ، حفظ المستثنى، مطابقة فولدر، رفع تقرير، حفظ إعدادات، إدارة وكلمات مرور ونسخ احتياطي.": "This screen shows every movement made in the app, one line per movement: who did it, when, the code if there is one, and the movement.",
 "الشركات / جهات التعاقد": "Companies / payers",
 "الشركة": "Company",
 "الشروط / الملاحظات": "Conditions / notes",
 "الشهر": "Month",
 "الشيت ده بيعرض أخطاءك إنت بس — شغل باقي المراجعين موجود في التقارير.": "This sheet shows your own errors only — other reviewers' work is in the reports.",
 "الشيت ده بيعرض ملفاتك إنت بس (اللي فتحتها أو استلمتها) — شغل باقي المراجعين موجود في التقارير.": "This sheet shows your own files only (the ones you opened or received) — other reviewers' work is in the reports.",
 "العائد": "Return",
 "العناصر المعطّلة": "Disabled items",
 "الفترة: كل الفترات": "Period: all periods",
 "الفرع": "Branch",
 "الفرع الأصلي المستخرج من الكود": "Original branch read from the code",
 "الفرع الأصلي للكود": "Original branch of the code",
 "الفرع اللي بتستلم منه": "Branch you are receiving from",
 "الفرع اللي هيتنزل له": "Branch it will be dispatched to",
 "الفرع المستهدف للإنزال (نفس الفرع الأصلي افتراضيًا)": "Target branch for dispatch (the original branch by default)",
 "الفرع في التقرير": "Branch in the report",
 "الفرع واليوم": "Branch and day",
 "الفروع": "Branches",
 "القيمة": "Value",
 "القيمة الجديدة": "New value",
 "الكل": "All",
 "الكود": "Code",
 "الكود / المرجع": "Code / reference",
 "الكود الكامل ACC": "Full code ACC",
 "الكود ده استلمته قبل كده — تأكيد الاستلام تاني": "You received this code before — confirm the receipt again",
 "الكود ده هيتحول إلى مستلم صحيح، وسجل الخطأ هيتقفل ومش هينفع يتعدل بعد كده.": "This code will be turned into a correctly received transfer, and the error record will be closed and can no longer be edited.",
 "الكود هيتنزل للفرع المختار ويتسجل في «سجل إنزال التحويلات للفروع»، وسجل الخطأ هيتقفل كـ«تم تحويل الحالة».": "The code will be dispatched to the chosen branch and recorded in the dispatch log, and the error record will be closed as «status transferred».",
 "اللوحة دي بتفضل على الشاشة لحد ما تقفلها. أي سطر مش في الشيت سببُه مكتوب جنبه.": "This panel stays on screen until you close it. Any row not in the sheet has its reason written next to it.",
 "اللوحة دي بتفضل على الشاشة لحد ما تقفلها. لو صف مرفوض، السبب مكتوب جنبه.": "This panel stays on screen until you close it. If a row was rejected, the reason is written next to it.",
 "اللون الأساسي": "Primary colour",
 "اللي عليه علامة ✓ بس هو اللي بيروح شيت أخطاء الفروع: الناقص بيتسجل من غير أي كلام في الملاحظات، والمرفوض بالسبب اللي كتبته.": "Only rows marked ✓ go to the branch errors sheet: missing ones are recorded with nothing in the notes, and rejected ones with the reason you typed.",
 "المبلغ والتأمين": "Amount and insurance",
 "المتبقي التقديري": "Estimated remaining",
 "المراجع": "Reviewer",
 "المسؤول": "Person in charge",
 "المسؤول داخل الشركة": "Person in charge inside the company",
 "المسؤول عن الاستثناء داخل الشركة (اختياري)": "Exception officer inside the company (optional)",
 "المساحة والنسخ الاحتياطي": "Storage and backups",
 "المستخدم": "User",
 "المستخدم بيتعمل بحساب دخول حقيقي على Supabase (auth + profiles) من خلال دالة الإضافة المنشورة. لو كتبت اسم المستخدم فقط بدون @، الإيميل بيتحول تلقائيًا إلى username@transfers.local، والدخول يتم باسم المستخدم.": "A user is created with a real Supabase login (auth + profiles) through the published add function. If you do not see it, check the function is deployed and the key is correct.",
 "المستخدم في الجلسة (تقديري)": "Users in session (estimated)",
 "المستخدمون النشطون شهرياً": "Monthly active users",
 "المستخدمون والصلاحيات": "Users and permissions",
 "المطلوب": "Required",
 "المطلوب / ملاحظات (notes)": "Required / notes (notes)",
 "المطلوب استيفاؤه من الفرع...": "What the branch has to provide...",
 "المفتاح": "Key",
 "الملاحظات": "Notes",
 "الملفات": "Files",
 "الملفات دي اتقفلت باستلام التحويل. بتتأرشف مع الكود كله، مش لوحدها.": "These files were closed by receiving the transfer. They are archived with the whole code, not on their own.",
 "النتيجة": "Result",
 "النوع": "Type",
 "الوضع الليلي": "Dark mode",
 "الوضع النهاري": "Day mode",
 "اليوم": "Day",
 "امسح الباركود أو اكتب الكود هنا...": "Scan the barcode or type the code here...",
 "امسح الباركود أو اكتب الكود...": "Scan the barcode or type the code...",
 "امسح المحفوظ": "Clear the saved folder",
 "بتشوف:": "Showing:",
 "بتشوف: كل البيانات": "Showing: all data",
 "بحث": "Search",
 "بحث بالكود أو اسم المريض أو الفرع...": "Search by code, patient name or branch...",
 "بحث بالكود أو جزء منه، أو اسم المريض أو الفرع": "Search by code or part of it, patient name or branch",
 "بحث برقم الكود": "Search by code number",
 "بحث برقم الكود أو الفرع...": "Search by code number or branch...",
 "بيانات التحويل": "Transfer data",
 "بيانات الكود من تقرير اليوم هتظهر هنا أول ما تكتب الكود أو تمسحه.": "The code data from today's report appears here as soon as you type or scan the code.",
 "تأكيد إنزال الكود للفرع": "Confirm dispatching the code to the branch",
 "تأكيد الإنزال": "Confirm dispatch",
 "تأكيد الإنزال — الكود ده استلمته قبل كده": "Confirm dispatch — you received this code before",
 "تأكيد الاستلام تاني": "Confirm the receipt again",
 "تأكيد الاستلام تاني بالسبب المكتوب": "Confirm the receipt again with the written reason",
 "تأكيد الاستلام كتحويل صحيح": "Confirm the receipt as a correct transfer",
 "تأكيد الرفض": "Confirm rejection",
 "تأكيد تم الحل": "Confirm resolved",
 "تأكيد كلمة المرور": "Confirm password",
 "تأكيد وإضافة للسجل (معلق علاقات)": "Confirm and add to the log (pending relations)",
 "تأكيد وإضافة للسجل (مقبول كاستثناء)": "Confirm and add to the log (accepted as exception)",
 "تاريخ الحياة": "Life history",
 "تاريخ الكود": "Code history",
 "تاريخ حياة الكود": "Code life history",
 "تجد القيمتين في لوحة Supabase: Project Settings ← API (Project URL و anon / publishable key). بعد الحفظ أعد تحميل الصفحة.": "You will find both values in the Supabase dashboard: Project Settings ← API (Project URL and anon / publishable key). After pasting them, reload the page.",
 "تحديث": "Refresh",
 "تحديث الأرقام": "Refresh the numbers",
 "تحديث سجل المراقبة": "Refresh the monitoring log",
 "تحديد الكل / إلغاء الكل": "Select all / clear all",
 "تحديد الكل — بيحدد أو يشيل تحديد كل التحويلات الظاهرة": "Select all — ticks or clears every visible transfer",
 "تحديد كل التحويلات الظاهرة": "Select every visible transfer",
 "تحديد كل السطور": "Select all rows",
 "تحريك لأسفل": "Move down",
 "تحريك لأعلى": "Move up",
 "تحميل النموذج المناسب": "Download the right template",
 "تحميل كشف الأكواد ودورة حياتها": "Load the codes sheet and their life cycle",
 "تحميل نسخة احتياطية كاملة JSON": "Download a full JSON backup",
 "تحويل صحيح (تسليم للفرز)": "Correct transfer (handed to sorting)",
 "تحويلات العلاقات": "Relations transfers",
 "ترتيب": "Order",
 "تسجيل الخروج": "Sign out",
 "تسجيل الدخول": "Sign in",
 "تسجيل خطأ جديد (يدوي أو مرتبط بتحويل)": "Log a new error (manual or linked to a transfer)",
 "تسجيل شروط / بيانات قبول التحويل كاستثناء": "Record the conditions / data of accepting the transfer as an exception",
 "تسجيل شروط / بيانات معلق علاقات": "Record the conditions / data of a pending-relations transfer",
 "تصدير الحالي": "Export current",
 "تصدير الكل": "Export all",
 "تصدير شيت أخطاء الفروع": "Export the branch errors sheet",
 "تصفية حسب المستخدم": "Filter by user",
 "تصفير كلمة المرور": "Reset password",
 "تعديل اسم الفرع صاحب الكود": "Edit the branch name of the code",
 "تعديل الخطأ": "Edit the error",
 "تعديل الصلاحيات": "Edit permissions",
 "تعديل حالة التحويل وتسجيل الشروط": "Change the transfer status and record the conditions",
 "تعذر تحميل البيانات": "Could not load the data",
 "تعطيل": "Disable",
 "تعطيل أو تفعيل عنصر في القوائم المرجعية": "Disable or enable a lookup item",
 "تغيير كلمة المرور": "Change password",
 "تفعيل / تعطيل": "Enable / disable",
 "تكبير": "Zoom in",
 "تكبير (F)": "Zoom (F)",
 "تم تحويل الحالة وإنزالها للفرع": "Status changed and dispatched to the branch",
 "تنظيف البيانات يدويًا": "Clean the data manually",
 "جارٍ تحميل البيانات...": "Loading the data...",
 "جداول القوائم المرجعية فارغة (error_catalog / contracts / relations_reps / exception_authorities) — يتم استخدام القوائم المضمنة مؤقتًا: mistakes, relationsReps, contracts, authorities": "The lookup tables are empty (error_catalog / contracts / relations_reps / exception_authorities) — the built-in lists are used until they are filled.",
 "جدول الفروع في قاعدة البيانات فارغ — يتم استخدام قائمة الفروع المضمنة مؤقتًا": "The branches table in the database is empty — the built-in branch list is used for now",
 "جهة تعاقد (Contract)": "Payer (Contract)",
 "حالة التحويل": "Transfer status",
 "حالة المتابعة": "Follow-up status",
 "حالة الملف": "File status",
 "حالة كل باركود": "Status of every barcode",
 "حجم البيانات": "Data size",
 "حجم قاعدة البيانات": "Database size",
 "حجم ملفات التخزين": "Storage files size",
 "حدد الفترة والحالة، ثم نفّذ المعاينة. لا يمكن الحذف قبل تحميل الكشف.": "Choose the period and the status, then run the preview. Deletion is not possible before the sheet is loaded.",
 "حذف البيانات المحددة": "Delete the selected data",
 "حفظ": "Save",
 "حفظ إعدادات الواجهة": "Save the interface settings",
 "حفظ التعديل": "Save the edit",
 "حفظ الصلاحيات": "Save permissions",
 "حفظ المستثنى": "Save the excluded list",
 "حفظ كلمة المرور": "Save the password",
 "خطأ في قاعدة البيانات": "Database error",
 "دخول": "Sign in",
 "دي سطورها لسه مع الكود. بتتأرشف مع الكود كله لما تأرشفه، مش لوحدها.": "These rows are still with the code. They are archived with the whole code when you archive it, not on their own.",
 "راجع آجل": "Deferred reviewed",
 "راجع نقدي": "Cash reviewed",
 "رجّع الفرع اللي البرنامج استنتجه من الفولدر": "Bring back the branch the app worked out from the folder",
 "رسالة تظهر أعلى الشاشة...": "A message shown at the top of the screen...",
 "رفض": "Reject",
 "رفع وقراءة الملف": "Upload and read the file",
 "زي 500111 أو «قائمه 2025»": "e.g. 500111 or «2025 list»",
 "سبب / ملاحظة الإنزال (اختياري)": "Dispatch reason / note (optional)",
 "سبب الأرشفة": "Archive reason",
 "سبب الإلغاء": "Cancellation reason",
 "سبب الاستلام التاني (إجباري — مفيش حفظ من غيره)": "Reason for receiving again (required — nothing is saved without it)",
 "سبب التعليق أو شروط المتابعة...": "Hold reason or follow-up conditions...",
 "سجل أرشيف الأخطاء المحلولة والمؤرشفة": "Archive of resolved and archived errors",
 "سجل أرشيف الإنزال": "Dispatch archive log",
 "سجل أرشيف التحويلات": "Transfers archive log",
 "سجل إنزال التحويلات للفروع": "Branch dispatch log",
 "سجل الاستثناءات": "Exceptions log",
 "سجل التحويلات المستلمة (كل الحالات)": "Received transfers log (all statuses)",
 "سجل متابعة الأخطاء": "Error follow-up log",
 "سجلي": "My records",
 "سطور التفاصيل": "Detail rows",
 "شركات مستثناة (اختياري) — كود الشركة أو اسمها في كل سطر": "Excluded companies (optional) — the company code or its name, one per line",
 "شروط / ملاحظات": "Conditions / notes",
 "شروط / ملاحظات الإضافة": "Conditions / notes of the addition",
 "شروط / ملاحظات الاستثناء": "Conditions / notes of the exception",
 "شروط / ملاحظات معلق العلاقات": "Conditions / notes of the pending relations",
 "شروط الموافقة الاستثنائية...": "Exception approval conditions...",
 "شهر الكود": "Code month",
 "شهر وسنة الكود، وليس تاريخ التسجيل": "The month and year of the code, not the receipt date",
 "شيت أخطاء الفروع": "Branch errors sheet",
 "صف الشيت": "Sheet row",
 "صلاحيات المستخدم": "User permissions",
 "طباعة": "Print",
 "ظاهر": "Visible",
 "عدد الجداول": "Number of tables",
 "عدد الصفوف التقديري": "Estimated row count",
 "عدد الصلاحيات": "Number of permissions",
 "عدد المحولين": "Number of payers",
 "عدد المراجعين": "Number of reviewers",
 "عربي": "Arabic",
 "عرض التاريخ": "Show the history",
 "عرض كل الأكواد": "Show all codes",
 "فاضل آجل": "Deferred remaining",
 "فاضل نقدي": "Cash remaining",
 "فترة التسجيل": "Receipt period",
 "فرع": "Branch",
 "فرع الإنزال الحالي": "Current dispatch branch",
 "فرع الإنزال المحدد:": "Selected dispatch branch:",
 "فرع الكود عند المسح:": "Code branch when scanned:",
 "فولدر الفرع": "Branch folder",
 "في أعلى السكربت:": "At the top of the script:",
 "قبول كاستثناء": "Accept as exception",
 "قبول كاستثناء (تسجيل شروط الاستثناء)": "Accept as exception (record the exception conditions)",
 "قيمتا الاتصال بمشروع Supabase فارغة أو غير صحيحة. افتح الملف وضع القيمتين داخل كتلة": "The Supabase connection values are empty or wrong. Open the file and put the two values inside the block",
 "كل الأيام": "All days",
 "كل البيانات": "All data",
 "كل الحالات": "All statuses",
 "كل السجلات": "All records",
 "كل الفروع التي لديها أخطاء": "All branches that have errors",
 "كل المستخدمين": "All users",
 "كل حركة على أي خطأ: مين سجّله وامتى، وكل تعديل اتعمل عليه، وامتى اتحل ومين حلّه. الأحدث فوق، والصفحة للقراءة فقط. الحركات متجمعة من أحداث دورة الحياة اللي البرنامج بيكتبها وقت التسجيل والتعديل والحل، والناقص منها في السجلات القديمة بيتقرا من بيانات سجل الخطأ نفسه ومكتوب جنبه «من بيانات السجل».": "Every movement on any error: who logged it and when, every edit made to it, when it was resolved and by whom. Newest first, and the page is read-only.",
 "كل شهور الكود": "All months of the code",
 "كلمة المرور": "Password",
 "كلمة المرور الجديدة": "New password",
 "كود التحويل / الباركود (مثال: 197261200125)": "Transfer code / barcode (example: 197261200125)",
 "كود التحويل المراد إنزاله (اسكان أو كتابة)": "Transfer code to dispatch (scan or type)",
 "كود الفرع": "Branch code",
 "كود الفرع واسم الفرع": "Branch code and branch name",
 "كود، فرع، مانح الاستثناء أو ملاحظات": "Code, branch, exception officer or notes",
 "كود، فرع، مريض أو مسؤول": "Code, branch, patient or officer",
 "لا توجد أخطاء مسجلة": "No errors recorded",
 "لا توجد استثناءات مسجلة": "No exceptions recorded",
 "لا توجد تحويلات معلقة علاقات": "No pending-relations transfers",
 "لا توجد حركات إنزال مسجلة": "No dispatch movements recorded",
 "لا توجد حركات مسجلة": "No movements recorded",
 "لا توجد لديك صلاحية لأي قسم من أقسام لوحة الأدمن": "You have no permission for any part of the admin panel",
 "لا ينزل الكود للسجل إلا بعد اختيار الحالة وتأكيدها": "The code is not written to the log until the status is chosen and confirmed",
 "لا يوجد ملف مستخدم": "No user profile",
 "لا يوجد ملف مستخدم مرتبط بهذا الحساب في جدول": "There is no user profile linked to this account in the table",
 "لسه مفيش تقرير.": "No report yet.",
 "لسه مفيش مطابقة.": "No match yet.",
 "لم يتم اختيار ملف استرداد.": "No restore file was chosen.",
 "لوحة الأدمن والواجهة": "Admin and interface panel",
 "ليه؟": "Why?",
 "مانح الاستثناء": "Exception granted by",
 "مانحو الاستثناء": "Exception granters",
 "متابعة التحويلات المعلقة (علاقات عامة)": "Follow up pending transfers (public relations)",
 "متابعة المراجعين": "Reviewer follow-up",
 "متابعة مساحة التخزين والنسخ الاحتياطي": "Monitor storage and backups",
 "مثال: 2452612001 أو 245 أو اسم المريض": "Example: 2452612001 or 245 or the patient name",
 "مثال: 70-26-12-00125": "Example: 70-26-12-00125",
 "مثال: 70-26-12-00125 أو 81261220887": "Example: 70-26-12-00125 or 81261220887",
 "مثال: ahmed": "Example: ahmed",
 "مثال: أحمد محمود": "Example: Ahmed Mahmoud",
 "مثال: الكود رجع من الفرع / وصلت مستندات إضافية": "Example: the code came back from the branch / extra documents arrived",
 "مخفي": "Hidden",
 "مدير النظام (Admin)": "System administrator (Admin)",
 "مراجع استقبال": "Receiving reviewer",
 "مراجعة النقدي (Work amount)": "Cash review (Work amount)",
 "مراقبة حركات المستخدمين المسجلة في سجل النشاط": "Monitor the user movements recorded in the activity log",
 "مراقبة نشاط المستخدمين": "Monitor user activity",
 "مسؤول / مانح استثناء": "Officer / exception granter",
 "مسؤول العلاقات": "Relations officer",
 "مسؤول العلاقات العامة": "Public relations officer",
 "مسؤول علاقات عامة": "Public relations officer",
 "مسؤولو العلاقات العامة": "Public relations officers",
 "مستلم صحيح": "Correctly received",
 "مشرف مراجعة": "Review supervisor",
 "مطابقة الأكواد": "Match the codes",
 "معاينة البيانات": "Data preview",
 "معلق خطأ (نقل لشاشة الأخطاء)": "Pending error (move to the errors screen)",
 "معلق خطأ (نقل لقائمة الأخطاء)": "Pending error (move to the errors list)",
 "معلق علاقات (تسجيل شروط الإضافة)": "Pending relations (record the addition conditions)",
 "معلق علاقات عامة": "Pending public relations",
 "معلق لوجود خطأ": "Pending because of an error",
 "معلقات العلاقات": "Pending relations",
 "مفيش أي حركة مسجلة على الأخطاء لسه": "No movements recorded on the errors yet",
 "مفيش بيانات": "No data",
 "مفيش تحويلات مستلمة باسمك في السجل. حوّل على «كل السجلات» لو عايز تشوف شغل باقي المراجعين.": "No received transfers in your log. Switch to «All records» to see the other reviewers' work.",
 "مفيش تقارير مرفوعة": "No reports uploaded",
 "مفيش تقرير": "No report",
 "مفيش سجلات في النظام للتقرير ده لسه.": "No records in the system for this report yet.",
 "مفيش عناصر مفعّلة — شوف «إظهار المعطّلة»": "No enabled items — use «Show disabled»",
 "مفيش فولدر": "No folder",
 "مفيش مراجعات مسجلة في اليوم ده.": "No reviews recorded today.",
 "مفيش نواقص ولا مرفوض.": "No missing and no rejected.",
 "مقبول باستثناء": "Accepted as exception",
 "ملاحظات": "Notes",
 "ملاحظات الإنزال": "Dispatch notes",
 "ملاحظات الإنزال (اختياري)": "Dispatch notes (optional)",
 "ملاحظات على الاستلام (اختياري)": "Receipt notes (optional)",
 "ملخص قراءة الفولدر والمطابقة": "Folder read and matching summary",
 "ملغي (مع تسجيل السبب)": "Cancelled (with the reason recorded)",
 "ملف Excel": "Excel file",
 "ملفات التخزين": "Storage files",
 "ملفات علاقات اتسلّمت للفرز": "Relations files handed to sorting",
 "من": "From",
 "من أعطى الاستثناء": "Who granted the exception",
 "من تاريخ": "From date",
 "من رقم إلى 3 أرقام": "From number to 3 digits",
 "موافق": "Approve",
 "نتيجة الإضافة لشيت أخطاء الفروع — سطر سطر": "Result of adding to the branch errors sheet — line by line",
 "نتيجة الاستيراد — صف صف": "Import result — row by row",
 "نسبة الاستخدام": "Usage share",
 "نسخ الجدول": "Copy the table",
 "نسخ الناقص": "Copy the missing",
 "نسخ النتيجة": "Copy the result",
 "نسخة احتياطية كاملة": "Full backup",
 "نسخة البرنامج المحمّلة على الجهاز": "Version of the app loaded on this device",
 "نسخة الشاشة": "Screen version",
 "نسخة تجريبية — مدير": "Trial build — manager",
 "نسخة تجريبية — مدير | مدير النظام (Admin)": "Trial build — manager | System administrator (Admin)",
 "نشط": "Active",
 "نص شريط التنبيه العام": "Global alert bar text",
 "نطاق القائمة": "List scope",
 "نظام استلام ومتابعة التحويلات": "Transfers receiving and follow-up system",
 "نوع البيانات": "Data type",
 "نوع الخطأ": "Error type",
 "نوع الخطأ (mistake)": "Error type (mistake)",
 "نوع القائمة": "List type",
 "نوع خطأ (mistake)": "Error type (mistake)",
 "هذا الشهر": "This month",
 "وقت الأرشفة": "Archived at",
 "وقت الفتح": "Opened at",
 "يظهر تلقائيًا بعد مسح الكود": "Shows automatically after scanning the code",
 "١. تقرير Work amount (النقدي والآجل)": "1. Work amount report (cash and deferred)",
 "٢. فولدر المستندات على الجهاز": "2. Documents folder on this device",
 "٣. النتيجة": "3. Result",
 "— اختياري": "— Optional",
 "— اختَر الفرع —": "— Choose the branch —",
 "— ارفع تقرير الأول —": "— Upload a report first —",
 "— الفولدر نفسه —": "— The folder itself —",
 "← → اختيار · Enter تنفيذ · ↑ ↓ تنقّل · F تكبير": "← → choose · Enter run · ↑ ↓ navigate · F zoom",
 "← → تنقّل بين الزراير · Enter تنفيذ · F تكبير": "← → move between buttons · Enter run · F zoom",
 "← → تنقّل بين الزراير · Enter تنفيذ · F تصغير · Esc يرجّع": "← → move between buttons · Enter run · F zoom out · Esc back",
 "← → تنقّل بين الزراير · Enter تنفيذ": "← → move between buttons · Enter run",
 "← → تنقّل بين الزراير · Enter تنفيذ · Esc يرجّع للكارت": "← → move between buttons · Enter run · Esc back to the card",
 "← → تنقّل بين الزراير · Enter تنفيذ · F تكبير · Esc يرجّع": "← → move between buttons · Enter run · F zoom · Esc back",
 "صورة أول صفحة PDF · ← → تنقّل بين الزراير · Enter تنفيذ · Esc يرجّع للكارت": "PDF first page image · ← → move between buttons · Enter run · Esc back to the card",
 "أول صفحة PDF · ← → تنقّل بين الزراير · Enter تنفيذ": "PDF first page · ← → move between buttons · Enter run",
 "أول صفحة PDF · ← → تنقّل بين الزراير · Enter تنفيذ · F تكبير": "PDF first page · ← → move between buttons · Enter run · F zoom",
 "PDF في عارض المتصفح · ← → تنقّل بين الزراير · Enter تنفيذ": "PDF in the browser viewer · ← → move between buttons · Enter run",
 "الفرع اتحدد من التقرير (أول سطر)": "branch read from the report (first row)",
 "الفرع اتحدد من اسم الفولدر": "branch read from the folder name",
 "مش قادر أقرا فرع الفولدر من الأسماء": "could not read the branch from the file names",
 "الفولدر المفتوح هو اللي بيتقرا كله": "the open folder is read in full",
 "التقرير المحمّل مفيهوش أي كود للفرع ده — اتأكد إن التقرير والفولدر على نفس الفرع": "the loaded report has no codes for this branch — check the report and the folder are the same branch",
 "مفيش أي مستند في الفولدر ده يطابق أكواد الفرع": "no document in this folder matches the branch codes",
 "فولدر فرعي": "subfolders",
 "الفولدر الرئيسي": "Main folder",
 "القراءة جاهزة": "read ready",
 "هيتقرا أيامه بس": "its days only",
 "منهم": "including",
 "من غير امتداد": "with no extension",
 "ملف هما اللي هيتقروا": "files will be read",
 "بعدّ الملفات اللي هتتقرا…": "counting the files to be read…",
 "تعذّر عدّ الملفات دلوقتي؛ المطابقة هتعدهم لما تدوس «مطابقة الأكواد».": "could not count the files now; the match will count them when you press «Match the codes».",
 "ملف اسمه مفيهوش أرقام مش هيتقرا": "file skipped (its name has no digits)",
 "الملف:": "File:",
 "بدون امتداد": "no extension",
 "اختيارك": "your choice",
 "التقرير مفيهوش أكواد": "the report has no codes",
 "كلهم اتقرروا": "all decided",
 "مفيش أكواد ليها مستند لسه.": "No codes with a document yet.",
 "خطأ مسجل": "Error recorded",
 "معلق في شيت الأخطاء — مفيش تحويل مربوط": "pending in the errors sheet — no linked transfer",
 "تعديل الحالة": "Change the status",
 "تم الحل": "Resolved",
 "تعديل": "Edit",
 "تم تحويل الحالة": "Status transferred",
 "تسجيل خطأ": "Log an error",
 "تعديل بيانات الخطأ في شيت الأخطاء": "Edit the error data in the errors sheet",
 "قفل سجل الخطأ — نفس زرار «تم الحل» في شيت الأخطاء": "Close the error record — same as «Resolved» in the errors sheet",
 "متحدد للنسخ — شيل العلامة لو مش عايز السطر ده في «نسخ الجدول»": "Selected for copying — clear the tick if you do not want this row in «Copy the table»",
 "تحويل التحويل إلى مستلم صحيح وقفل السجل": "Turn the transfer into a correctly received one and close the record",
 "إنزال الكود للفرع وتسجيله في سجل الإنزال، وقفل السجل كـ«تم تحويل الحالة»": "Dispatch the code to the branch, record it in the dispatch log and close the record as «status transferred»",
 "تغيير حالة السطر: بيعمل استلام للكود بالحالة اللي تختارها": "Change the row status: it receives the code with the status you choose",
 "تحديد السطر للنسخ": "Select the row for copying",
 "تعديل بيانات الخطأ": "Edit the error data",
 "اتضاف": "Added",
 "اتضاف للأخطاء": "Added to the errors",
 "معلق": "Pending",
 "اتضاف 1 سطر لشيت أخطاء الفروع.": "1 row added to the branch errors sheet.",
 "النقدي": "Cash",
 "أضف": "Add",
 "شيل": "Clear",
 "حدّث": "Refresh",
 "تغيير حالة السطر: بيعمل استلام للكود بالحالة اللي تختارها (مفيش تحويل مربوط بيه دلوقتي)": "Change the row status: it receives the code with the status you choose (no transfer is linked to it right now)",
 "مفيش حاجة تتحط في شيت أخطاء الفروع: كل السطور اتضافت خلاص.": "Nothing left to add to the branch errors sheet: every row is already added.",
 "مفيش سطور متحددة للإضافة — علّم على اللي عايزه الأول": "No rows selected to add — tick the ones you want first",
 "افتح التقرير المحفوظ": "Open the saved report",
 "امسح التقرير المحفوظ": "Clear the saved report",
 "مفيش تقرير محفوظ على الجهاز": "No saved report on this device",
 "الملف المختار مقروش — جرّب تختاره تاني.": "The chosen file could not be read — try choosing it again.",
 "مفيش اتصال بقاعدة البيانات": "No connection to the database",
 "مستثنى": "excluded",
 "كل الفروع": "all branches",
 "فرع واحد": "one branch",
 "سُلم للفرز": "Delivered to sorting",
 "الخطأ مسجل في شيت الأخطاء": "Error logged in the branch errors sheet",
 "مفيش حركة": "No activity",
 "كل إجراء بيتسجل صف واحد: موافقة، رفض (وبسببه)، استلام، خطأ في الشيت، تغيير حالة — بالمراجع والوقت والفرع والكود.": "Every action writes one row: approve, reject (with its reason), receive, sheet error, status change — with reviewer, time, branch and code.",
 "مفيش أي حركة مسجلة في اليوم ده. جرّب تحدّد يوم تاني أو دوس «تحديث».": "No activity recorded for this day. Pick another day or press Refresh.",
 "مفيش حركة مسجلة في اليوم ده لسه.": "No activity recorded for this day yet.",
 "آخر الحركات": "Recent activity",
 "مرفوض": "Rejected",
 "أخطاء": "Errors",
 "استلم": "Received",
 "استلم نقدي": "Received cash",
 "استلم آجل": "Received credit",
 "أخطاء نقدي": "Cash errors",
 "أخطاء آجل": "Credit errors",
 "غير محدد": "Not specified",
 "اقف على فرع الكود": "Jump to the code's branch",
 "آخر حركة": "Last action",
 "الوقت": "Time",
 "السبب": "Reason",
 "مفيش صفوف.": "No rows.",
 "التحويل غير موجود في الصفحة": "Transfer not found on this page",
 "مفتوح": "Open",
 "عرض التسلسل": "Show timeline",
 "الأكواد دي في تقرير الفرع ومفيش لها استلام في البرنامج. اختَر تضيفها في الأخطاء «آجل بدون تحويل» أو تلغيها.": "These codes are in the branch report with no receipt in the app. Choose to add them to the errors as «credit without transfer» or dismiss them.",
 "المبلغ": "Amount",
 "مفيش أكواد ناقصة.": "No missing codes.",
 "تعديل حالة التحويل": "Edit transfer status",
 "تعديل حالة التحويل المرتبط بالكود — نفس نافذة شاشة الاستلام": "Edit the status of the transfer linked to this code — the same dialog as the receiving screen",
 "معلق خطأ": "Pending error",
 "معلق علاقات": "Pending relations",
 "مقبول كاستثناء": "Accepted as exception",
 "ملغي": "Cancelled"
};

/* v174 — قواعد للنصوص اللي فيها أرقام أو أسماء متغيّرة */
window.ALFA_I18N_RULES = [
 {
  "re": "^آخر تقرير: (.*) — اتقرا (\\d+/\\d+) (\\d+:\\d+) م$",
  "en": "Last report: $1 — read $2 $3 PM"
 },
 {
  "re": "^آخر تقرير: (.*) — اتقرا (\\d+/\\d+) (\\d+:\\d+) ص$",
  "en": "Last report: $1 — read $2 $3 AM"
 },
 {
  "re": "^(\\d+) من (\\d+)$",
  "en": "$1 of $2"
 },
 {
  "re": "^(\\d+) مراجع$",
  "en": "$1 reviewers"
 },
 {
  "re": "^موجود: (\\d+)$",
  "en": "Present: $1"
 },
 {
  "re": "^ناقص: (\\d+)$",
  "en": "Missing: $1"
 },
 {
  "re": "^مرفوض: (\\d+)$",
  "en": "Rejected: $1"
 },
 {
  "re": "^صحيح نقدي: (\\d+)$",
  "en": "Cash correct: $1"
 },
 {
  "re": "^فاضل (\\d+)$",
  "en": "$1 remaining"
 },
 {
  "re": "^مطابق: (\\d+) من (\\d+)$",
  "en": "Matched: $1 of $2"
 },
 {
  "re": "^المطابقة خلصت: موجود (\\d+) · ناقص (\\d+) · (\\d+) ملف اسمه مفيهوش أرقام اتخطى$",
  "en": "Match finished: present $1 · missing $2 · $3 file skipped (its name has no digits)"
 },
 {
  "re": "^المطابقة خلصت: موجود (\\d+) · ناقص (\\d+)$",
  "en": "Match finished: present $1 · missing $2"
 },
 {
  "re": "^آخر فولدر: «(.+)» — هو الفولدر المفتوح دلوقتي\\.$",
  "en": "Last folder: «$1» — it is the folder open now."
 },
 {
  "re": "^آخر فولدر محفوظ لفرع (.+): «(.+)» — هو الفولدر المفتوح دلوقتي\\.$",
  "en": "Last saved folder for branch $1: «$2» — it is the folder open now."
 },
 {
  "re": "^آخر فولدر: «(.+)» — دوس «افتح الفولدر المحفوظ» ووافق على إذن المتصفح، وبيقرا الفولدر ويطابق لوحده\\.$",
  "en": "Last folder: «$1» — press «Open the saved folder» and allow the browser permission; it reads the folder and matches by itself."
 },
 {
  "re": "^آخر فولدر محفوظ لفرع (.+): «(.+)» — دوس «افتح الفولدر المحفوظ».*$",
  "en": "Last saved folder for branch $1: «$2» — press «Open the saved folder» and allow the browser permission."
 },
 {
  "re": "^اتفتح: (.+)$",
  "en": "Opened: $1"
 },
 {
  "re": "^الملف: (.+) · بدون امتداد$",
  "en": "File: $1 · no extension"
 },
 {
  "re": "^الملف: (.+) · (\\.[A-Za-z0-9]+)$",
  "en": "File: $1 · $2"
 },
 {
  "re": "^(\\d+) · بدون امتداد · (\\.[A-Za-z0-9]+)$",
  "en": "$1 · no extension · $2"
 },
 {
  "re": "^(.+) · بدون امتداد$",
  "en": "$1 · no extension"
 },
 {
  "re": "^v(\\d+)-تجريبي$",
  "en": "v$1-trial"
 },
 {
  "re": "^نسخة تجريبية — (.+)$",
  "en": "Trial build — $1"
 },
 {
  "re": "^إظهار المستلَم \\((\\d+)\\)$",
  "en": "Show received ($1)"
 },
 {
  "re": "^إظهار المكتمل \\((\\d+)\\)$",
  "en": "Show completed ($1)"
 },
 {
  "re": "^المعلقات: (\\d+)$",
  "en": "Pending: $1"
 },
 {
  "re": "^(.+) · فرع (\\d+)$",
  "en": "$1 · branch $2"
 },
 {
  "re": "^مطابقة فولدر: (\\d+) مطابق / (\\d+) ناقص$",
  "en": "Folder match: $1 matched / $2 missing"
 },
 {
  "re": "^الشكل اللي اتقرا: .*$",
  "en": "Folder read summary — the details are in the files table behind «Why?»."
 },
 {
  "re": "^فولدر الفرع «(.+)» — الفرع (\\d+) — هيتقرا أيامه بس \\((\\d+) فولدر يوم\\) · (\\d+) ملف.*$",
  "en": "Branch folder «$1» — branch $2 — its days only ($3 day folders) · $4 files will be read."
 },
 {
  "re": "^اليوم المختار «(.+)» في فولدر الفرع «(.+)» · (\\d+) ملف.*$",
  "en": "Chosen day «$1» in branch folder «$2» · $3 files will be read."
 },
 {
  "re": "^الفولدر الرئيسي: (\\d+) فولدر فرعي.*$",
  "en": "Main folder: $1 subfolders — the match will read everything inside. Choose a branch folder to read only that branch's days."
 },
 {
  "re": "^المراجعة على فرع (\\d+) — (.+)$",
  "en": "Reviewing branch $1 — $2"
 },
 {
  "re": "^المراجعة على فرع (.+)$",
  "en": "Reviewing branch $1"
 },
 {
  "re": "^اتفتح الفولدر «(.+)» — اختَر فولدر الفرع عشان المطابقة تبدأ\\.$",
  "en": "Folder «$1» opened — choose the branch folder so matching can start."
 },
 {
  "re": "^فولدر الفرع «(.+)»$",
  "en": "Branch folder «$1»"
 },
 {
  "re": "^اتسجل الخطأ — (\\S+)$",
  "en": "Error saved — $1"
 },
 {
  "re": "^اترفض — (\\S+)$",
  "en": "Rejected — $1"
 },
 {
  "re": "^اتسجل مستند صحيح نقدي — (\\S+)$",
  "en": "Recorded as a correct cash document — $1"
 },
 {
  "re": "^اتضاف فعليًا (\\d+) سطر لشيت أخطاء الفروع$",
  "en": "$1 rows added to the branch errors sheet"
 },
 {
  "re": "^اتفتح الفولدر المحفوظ «(.+)»$",
  "en": "Saved folder «$1» opened"
 },
 {
  "re": "^اتضاف فعليًا (\\d+) سطر · متحفظش (\\d+) .*$",
  "en": "$1 rows added · $2 not saved — the reason is in the result panel"
 },
 {
  "re": "^نسخة تجريبية — مدير \\| مدير النظام \\(Admin\\)$",
  "en": "Trial build — manager | System administrator (Admin)"
 },
 {
  "re": "^— الفولدر نفسه —$",
  "en": "— The folder itself —"
 },
 {
  "re": "^(\\d+) ملف هما اللي هيتقروا$",
  "en": "$1 files will be read"
 },
 {
  "re": "^منهم (\\d+) من غير امتداد$",
  "en": "including $1 with no extension"
 },
 {
  "re": "^(\\d+) ملف اسمه مفيهوش أرقام مش هيتقرا$",
  "en": "$1 file skipped (its name has no digits)"
 },
 {
  "re": "^هيتقرا أيامه بس \\((\\d+) فولدر يوم\\)$",
  "en": "its days only ($1 day folders)"
 },
 {
  "re": "^مش قادر أقرا كود (\\d+) ملف من أسمائهم.*$",
  "en": "could not read the code of $1 files from their names"
 },
 {
  "re": "^الفرع اتحدد من الأكواد اللي جوه الفولدر( \\((\\d+) ملف\\))?$",
  "en": "branch read from the codes inside the folder"
 },
 {
  "re": "^اتقري (\\d+) ملف$",
  "en": "$1 files read"
 },
 {
  "re": "^موجود (\\d+) · ناقص (\\d+)$",
  "en": "present $1 · missing $2"
 },
 {
  "re": "^ملفات مش مدعومة: (\\d+)$",
  "en": "unsupported files: $1"
 },
 {
  "re": "^فيه (\\d+) ملف لكود فرع تاني في نفس الفولدر — اتشالوا من المطابقة$",
  "en": "$1 files belong to another branch in the same folder — left out of the match"
 },
 {
  "re": "^الفولدر المفتوح هو فولدر الفرع · بيتقرا يوم (.+) بس$",
  "en": "the open folder is the branch folder · reading day $1 only"
 },
 {
  "re": "^الفولدر الرئيسي: (\\d+) فولدر فرعي.*$",
  "en": "Main folder: $1 subfolders — the match reads everything inside. Choose a branch folder to read only its days."
 },
 {
  "re": "^فولدر الفرع «(.+)» — الفرع (\\d+)$",
  "en": "Branch folder «$1» — branch $2"
 },
 {
  "re": "^اليوم المختار «(.+)» في فولدر الفرع «(.+)\"$",
  "en": "Chosen day «$1» in branch folder «$2»"
 },
 {
  "re": "^متحدد للنسخ: (\\d+) من (\\d+)$",
  "en": "Selected for copying: $1 of $2"
 },
 {
  "re": "^فرع (\\S+) — (.*) · (\\d+) صحيح نقدي · (\\d+) مرفوض( · (\\d+) مستثنى)?$",
  "en": "Branch $1 — $2 · $3 cash correct · $4 rejected"
 },
 {
  "re": "^اتضاف فعليًا (\\d+) سطر لشيت أخطاء الفروع · (.*)$",
  "en": "$1 rows actually added to the branch errors sheet · $2"
 },
 {
  "re": "^اتضاف فعليًا: (\\d+) · متحفظش: (\\d+) · موجود في الشيت قبل كده: (\\d+) · مش متحدد: (\\d+) — من (\\d+) سطر · (.*)$",
  "en": "Actually added: $1 · not saved: $2 · already in the sheet: $3 · not selected: $4 — of $5 rows · $6"
 },
 {
  "re": "^إضافة سطر خطأ من الحصر النقدي — السبب: (.*)$",
  "en": "Error row added from the cash review — reason: $1"
 },
 {
  "re": "^إضافة سطر خطأ من الحصر النقدي$",
  "en": "Error row added from the cash review"
 },
 {
  "re": "^معلق في شيت الأخطاء — مفيش تحويل مربوط$",
  "en": "pending in the errors sheet — no linked transfer"
 },
 {
  "re": "^بطلب إذن المتصفح على «(.*)»…$",
  "en": "Asking the browser for permission on «$1»…"
 },
 {
  "re": "^الإذن على التقرير المحفوظ «(.*)» مرفوض — دوس «افتح التقرير المحفوظ» تاني واختار «السماح»\\.$",
  "en": "Permission on the saved report «$1» was refused — press «Open the saved report» again and choose «Allow»."
 },
 {
  "re": "^التقرير المحفوظ «(.*)» مش في مكانه — الملف اتنقل أو اتغير اسمه\\. اختَر ملف التقرير من جديد، أو امسح المحفوظ\\.$",
  "en": "The saved report «$1» is not where it was — the file was moved or renamed. Pick the report file again, or clear the saved one."
 },
 {
  "re": "^تعذّر فتح التقرير المحفوظ «(.*)»: (.*)$",
  "en": "Could not open the saved report «$1»: $2"
 },
 {
  "re": "^مسحت التقرير المحفوظ «(.*)» من الجهاز — اختَر ملف التقرير من جديد\\.$",
  "en": "Cleared the saved report «$1» from this device — pick the report file again."
 },
 {
  "re": "^اتقرأ التقرير المحفوظ «(.*)»$",
  "en": "Read the saved report «$1»"
 },
 {
  "re": "^تعذّر فتح ملف التقرير: (.*)$",
  "en": "Could not open the report file: $1"
 },
 {
  "re": "^نسخة الجهاز: (\\d+) سطر · آخر حفظ (.*) — (.*)$",
  "en": "Device copy: $1 lines · last saved $2 — $3"
 },
 {
  "re": "^نسخة الجهاز: (\\d+) سطر — (.*)$",
  "en": "Device copy: $1 lines — $2"
 },
 {
  "re": "^مش قادر أقرا المستثنى من الداتابيز: (.*) — ومفيش نسخة على الجهاز\\.$",
  "en": "Could not read the excluded list from the database: $1 — and there is no copy on this device."
 },
 {
  "re": "^صفوف اليوم: (\\d+) · اتكتب في الجلسة دي: (\\d+)$",
  "en": "Rows today: $1 · written this session: $2"
 },
 {
  "re": "^حالة التحويل: مستلم صحيح$",
  "en": "Transfer status: Received correctly"
 },
 {
  "re": "^حالة التحويل: معلق خطأ$",
  "en": "Transfer status: Pending error"
 },
 {
  "re": "^حالة التحويل: معلق علاقات$",
  "en": "Transfer status: Pending relations"
 },
 {
  "re": "^حالة التحويل: مقبول كاستثناء$",
  "en": "Transfer status: Accepted as exception"
 },
 {
  "re": "^حالة التحويل: ملغي$",
  "en": "Transfer status: Cancelled"
 },
 {
  "re": "^عرض الكل \\((\\d+) متوقع\\)$",
  "en": "Show all ($1 expected)"
 },
 {
  "re": "^استلمه (.*) بتاريخ (.*)$",
  "en": "Received by $1 on $2"
 }
,
 {
  "re": "^أرقام حقيقية من قاعدة البيانات \\(app_storage_stats\\) — آخر تحديث: (.*)$",
  "en": "Real numbers from the database (app_storage_stats) — last updated: $1"
 },
 {
  "re": "^([\\d.,]+) / ([\\d.,]+) ميجابايت$",
  "en": "$1 / $2 MB"
 },
 {
  "re": "^([\\d.,]+) / ([\\d.,]+) جيجابايت$",
  "en": "$1 / $2 GB"
 },
 {
  "re": "^المتبقي ([\\d.,]+) ميجابايت$",
  "en": "$1 MB remaining"
 },
 {
  "re": "^المتبقي ([\\d.,]+) جيجابايت$",
  "en": "$1 GB remaining"
 },
 {
  "re": "^متوسط التحويل الواحد: (.*) بايت \\(تقديري لحد ما البيانات تكتر\\)$",
  "en": "Average transfer: $1 bytes (estimated until there is more data)"
 },
 {
  "re": "^المتبقي يكفي حوالي ([\\d,]+) تحويل$",
  "en": "Remaining space fits about $1 transfers"
 },
 {
  "re": "^([\\d.,]+) بايت$",
  "en": "$1 bytes"
 },
 {
  "re": "^و (\\d+) جدولًا آخر بحجم أصغر$",
  "en": "and $1 more tables of smaller size"
 },
 {
  "re": "^تم نسخ العناوين وبيانات (\\d+) خطأ \\(كل الفروع\\) للصق في الميل$",
  "en": "Copied the headers and $1 error rows (all branches) to paste into an email"
 },
 {
  "re": "^تم نسخ العناوين وبيانات (\\d+) خطأ \\(فرع واحد\\) للصق في الميل$",
  "en": "Copied the headers and $1 error rows (one branch) to paste into an email"
 }, {
  "re": "^تم نسخ العناوين وبيانات (\\d+) خطأ \\((.*)\\) للصق في الميل$",
  "en": "Copied the headers and $1 error rows ($2) to paste into an email"
 }
]
;
/* ===== app.js part 7 (from inline <script> #8) ===== */
/* ============================================================
   v174 — تبديل اللغة: عربي / English.
   قاموس واحد (i18n-dict.js) بمفاتيح = النص العربي زي ما هو في الصفحة،
   وقيمة = النص الإنجليزي. أي نص مش في القاموس بيفضل زي ما هو،
   والاختبار بيلقطه — فالناقص بيبان مش بيتخبى.
   البيانات (أسماء فروع، أسماء مرضى، شركات، أكواد، أسماء ملفات،
   وأي حاجة المستخدم كتبها) مش في القاموس، فمبتتترجمش أبدًا.
   ============================================================ */
(function () {
  var LANG_KEY = "alfa_lang";
  var AR = /[\u0600-\u06FF]/;
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 0 };
  var ATTRS = ["placeholder", "title", "aria-label", "alt", "data-placeholder"];
  var dict = window.ALFA_I18N_DICT || {};
  var lang = "ar";
  var observer = null;
  var scheduled = false;
  var pending = [];

  function norm(s) {
    return String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  }

  var rules = [];
  function buildRules() {
    rules = (window.ALFA_I18N_RULES || []).map(function (r) {
      try { return { re: new RegExp(r.re), en: r.en }; } catch (e) { return null; }
    }).filter(Boolean);
  }
  buildRules();

  function lookup(s) {
    var k = norm(s);
    if (!k) return "";
    if (Object.prototype.hasOwnProperty.call(dict, k)) return dict[k];
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].re.test(k)) return k.replace(rules[i].re, rules[i].en);
    }
    return "";
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    var parent = node.parentNode;
    if (!parent || SKIP_TAGS[parent.tagName]) return;
    if (parent.closest && parent.closest("[data-i18n-skip]")) return;
    var raw = node.nodeValue || "";
    if (!AR.test(raw)) return;
    if (node.__alfaOrig == null) node.__alfaOrig = raw;
    var en = lookup(raw);
    if (!en) return;
    var lead = raw.match(/^\s*/)[0];
    var trail = raw.match(/\s*$/)[0];
    node.nodeValue = lead + en + trail;
  }

  function translateAttrs(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest && el.closest("[data-i18n-skip]")) return;
    ATTRS.forEach(function (name) {
      var v = el.getAttribute(name);
      if (!v || !AR.test(v)) return;
      if (!el.__alfaOrigAttr) el.__alfaOrigAttr = {};
      if (el.__alfaOrigAttr[name] == null) el.__alfaOrigAttr[name] = v;
      var en = lookup(v);
      if (en) el.setAttribute(name, en);
    });
    if (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type || "") && el.value && AR.test(el.value)) {
      if (!el.__alfaOrigAttr) el.__alfaOrigAttr = {};
      if (el.__alfaOrigAttr.value == null) el.__alfaOrigAttr.value = el.value;
      var en2 = lookup(el.value);
      if (en2) el.setAttribute("value", en2);
    }
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateTextNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) translateAttrs(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    var n = walker.nextNode();
    while (n) {
      if (n.nodeType === 3) translateTextNode(n);
      else translateAttrs(n);
      n = walker.nextNode();
    }
  }

  function restore(root) {
    if (!root) return;
    var apply = function (node) {
      if (node.nodeType === 3) {
        if (node.__alfaOrig != null) node.nodeValue = node.__alfaOrig;
        return;
      }
      if (node.nodeType === 1) {
        if (node.__alfaOrigAttr) {
          Object.keys(node.__alfaOrigAttr).forEach(function (k) {
            if (k === "value") node.value = node.__alfaOrigAttr[k];
            else node.setAttribute(k, node.__alfaOrigAttr[k]);
          });
        }
      }
    };
    apply(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    var n = walker.nextNode();
    while (n) { apply(n); n = walker.nextNode(); }
  }

  function scheduleTranslate(nodes) {
    for (var i = 0; i < nodes.length; i++) pending.push(nodes[i]);
    if (scheduled) return;
    scheduled = true;
    var run = function () {
      scheduled = false;
      var list = pending;
      pending = [];
      if (lang !== "en") return;
      list.forEach(function (node) {
        if (node && node.isConnected) walk(node);
      });
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run);
    else setTimeout(run, 16);
  }

  function startObserver() {
    if (observer || typeof MutationObserver === "undefined") return;
    observer = new MutationObserver(function (muts) {
      if (lang !== "en") return;
      var roots = [];
      muts.forEach(function (m) {
        if (m.type === "childList") {
          Array.prototype.forEach.call(m.addedNodes || [], function (n) { roots.push(n); });
        } else if (m.type === "characterData") {
          roots.push(m.target);
        } else if (m.type === "attributes") {
          roots.push(m.target);
        }
      });
      if (roots.length) scheduleTranslate(roots);
    });
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }

  function applyDir() {
    var html = document.documentElement;
    html.setAttribute("lang", lang === "en" ? "en" : "ar");
    html.setAttribute("dir", lang === "en" ? "ltr" : "rtl");
    document.body.classList.toggle("lang-en", lang === "en");
  }

  function paintSwitch() {
    var box = document.getElementById("langSwitch");
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll("[data-lang]"), function (b) {
      var on = b.getAttribute("data-lang") === lang;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function apply(next) {
    lang = next === "en" ? "en" : "ar";
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* التخزين مقفول */ }
    if (lang === "en") {
      applyDir();
      walk(document.body);
      startObserver();
    } else {
      if (observer) { observer.disconnect(); observer = null; }
      restore(document.body);
      applyDir();
    }
    paintSwitch();
    try { document.dispatchEvent(new CustomEvent("alfa:lang", { detail: { lang: lang } })); } catch (e) {}
  }

  function current() { return lang; }

  window.AlfaI18n = {
    get lang() { return lang; },
    current: current,
    set: apply,
    t: function (s) { return lang === "en" ? (lookup(s) || s) : s; },
    has: function (s) { return Boolean(lookup(s)); },
    translateNow: function (root) { if (lang === "en") walk(root || document.body); },
    dictSize: function () { return Object.keys(dict).length; }
  };

  /* نافذة المتصفح (تأكيد/تنبيه) بتتترجم برضه */
  var nativeConfirm = window.confirm;
  var nativeAlert = window.alert;
  var nativePrompt = window.prompt;
  window.confirm = function (msg) { return nativeConfirm.call(window, lang === "en" ? (lookup(msg) || msg) : msg); };
  window.alert = function (msg) { return nativeAlert.call(window, lang === "en" ? (lookup(msg) || msg) : msg); };
  window.prompt = function (msg, def) { return nativePrompt.call(window, lang === "en" ? (lookup(msg) || msg) : msg, def); };

  function boot() {
    var saved = "ar";
    try { saved = localStorage.getItem(LANG_KEY) || "ar"; } catch (e) { saved = "ar"; }
    applyDir();
    var box = document.getElementById("langSwitch");
    if (box && !box.dataset.bound) {
      box.dataset.bound = "1";
      box.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("[data-lang]") : null;
        if (!btn) return;
        apply(btn.getAttribute("data-lang"));
      });
    }
    if (saved === "en") apply("en");
    else { lang = "ar"; paintSwitch(); }
    /* أي رسم جديد بعد كده بيتترجم لوحده عن طريق المراقب */
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
;
/* ===== app.js part 8 (from inline <script> #9) ===== */
/* v165 — علامة «تجريبي» جنب رقم النسخة. كانت inline <script> في app.html،
   وكروم بيمنع السكربت المضمّن في الإكستنشن (CSP: script-src 'self')،
   فما كانتش بتشتغل خالص. بقت ملف بيتحمّل بـ<script src>. */
(function () {
  var TAG = "site";
  function label() {
    var meta = document.querySelector('meta[name="alfa-ui-build"]');
    var raw = meta ? String(meta.getAttribute("content") || "") : "";
    var version = raw.split("-")[0];
    return version ? version + "-" + TAG : "";
  }
  function fix() {
    var want = label();
    if (!want) return;
    var pill = document.getElementById("cashBuildPill");
    if (pill && pill.textContent !== want) pill.textContent = want;
    try {
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
      var base = want.split("-")[0];
      while ((n = w.nextNode())) {
        var v = String(n.nodeValue || "").trim();
        if (v === base) n.nodeValue = n.nodeValue.replace(base, want);
      }
    } catch (e) {}
  }
  fix();
  var k = 0, iv = setInterval(function () { fix(); if (++k > 30) clearInterval(iv); }, 500);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fix);
})();
;
/* ===== app.js part 9 (from inline <script> #10) ===== */
/* كل كود مااتقبلش بيتسجل في سجل الاستلام بنفس أعمدة سجل الموقع + سبب الرفض الحقيقي */
(function () {
  var KEY = "alfa_receipt_attempts";
  var lastSig = "";
  var lastAction = "";

  document.addEventListener("click", function (ev) {
    var el = ev.target;
    for (var i = 0; i < 4 && el; i++) {
      if (el.tagName === "BUTTON") {
        var t = String(el.textContent || "").trim();
        if (/تحويل صحيح|قبول كاستثناء|كاشاتك|علاقات|خطأ/.test(t) && t.length < 60) { lastAction = t; return; }
      }
      el = el.parentElement;
    }
  }, true);

  function digitsOf(v) { return String(v == null ? "" : v).replace(/\D/g, ""); }
  /* v145 — الكود الواحد = سطر واحد في سجل الاستلام. النسخ القديمة اللي اتكتبت
     لنفس الكود بتتدمج في الأحدث، والخانات الفاضية بتتملي من الأقدم. */
  function load() {
    var list;
    try { list = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { list = []; }
    if (!Array.isArray(list)) return [];
    var by = Object.create(null), order = [], loose = [];
    list.forEach(function (a) {
      var d = digitsOf(a && a.code);
      if (!d) { loose.push(a); return; }
      if (!by[d]) { by[d] = a; order.push(d); return; }
      var keep = by[d];
      ["name", "payer", "contract", "amount", "type", "branch"].forEach(function (f) {
        if (!String(keep[f] || "").trim() && String(a[f] || "").trim()) keep[f] = a[f];
      });
      keep.status = a.status || keep.status;
      keep.note = a.note || keep.note;
      keep.at = a.at || keep.at;
      keep.id = a.id || keep.id;
    });
    var out = order.map(function (d) { return by[d]; }).concat(loose);
    /* السطور القديمة اللي اتكتبت قبل كده من غير اسم: بتتعرض باسم اللي على الجهاز */
    out.forEach(function (a) { if (!String(a.by || "").trim()) a.by = reviewer(); });
    return out;
  }
  /* الكود اللي بقى له سطر تحويل حقيقي في السجل مش محتاج سطر محاولة جانبه */
  /* v145 — اسم المراجع اللي على الجهاز: بيتكتب في عمود «المراجع» في سطر المحاولة */
  function reviewer() {
    try {
      var st = (typeof state !== "undefined" && state) ? state : null;
      var u = st && st.currentUser;
      return u ? String(u.fullName || "") : "";
    } catch (e) { return ""; }
  }
  function appState() {
    try { return (typeof state !== "undefined" && state) ? state : null; } catch (e) { return null; }
  }
  function hasTransferRow(code) {
    try {
      var st = appState();
      if (!st || !Array.isArray(st.transfers)) return false;
      var d = digitsOf(code);
      if (!d) return false;
      return st.transfers.some(function (t) { return !t.archived && digitsOf(t.barcode) === d; });
    } catch (e) { return false; }
  }
  /* v160 — سجل الاستلام بيرسم آخر 40 سطر وبيسيب أي كود له تحويل حقيقي،
     فمفيش لازمة نحتفظ بـ500. بنحتفظ بآخر 60 من السطور اللي لسه بتظهر. */
  function save(l) {
    try {
      var keep = l.filter(function (a) { return a && !hasTransferRow(a.code); }).slice(-60);
      localStorage.setItem(KEY, JSON.stringify(keep));
    } catch (e) {}
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function nowText() {
    /* v149 — نفس صيغة باقي السطور (نفس الدالة اللي البرنامج بيرسم بيها) */
    try {
      if (typeof formatTimestamp === "function") {
        var t = formatTimestamp(new Date().toISOString());
        if (t) return t;
      }
    } catch (e) {}
    var d = new Date();
    var h = d.getHours(), suffix = h < 12 ? "ص" : "م", h12 = h % 12; if (h12 === 0) h12 = 12;
    return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear() + " " + h12 + ":" + pad(d.getMinutes()) + " " + suffix;
  }
  function reviewer() {
    try {
      if (typeof state !== "undefined" && state && state.currentUser && state.currentUser.fullName) return String(state.currentUser.fullName);
    } catch (e) {}
    return "";   /* مش معروف: نسيب الخانة فاضية بدل ما نكتب حاجة غلط */
  }
  function periodOf(code) {
    try {
      if (typeof cashPartsOf === "function") {
        var q = cashPartsOf(String(code).replace(/\D/g, "")) || {};
        if (q.year && q.month) return String(q.year) + " / " + String(q.month).padStart(2, "0");
      }
    } catch (e) {}
    try {
      var info = (window.cashByCode ? cashByCode(String(code).replace(/\D/g, "")) : null) || {};
      var p = String(info.formatted || "").split("-");
      if (p.length === 4) return (p[1].length === 2 ? "20" + p[1] : p[1]) + " / " + p[2];
    } catch (e) {}
    return "";
  }
  function currentCode() {
    var i = document.getElementById("barcodeInput");
    return i ? String(i.value || "").trim() : "";
  }
  function infoOf(code) {
    var out = { name: "", payer: "", contract: "", amount: "", type: "", branch: "" };
    try {
      var digits = String(code).replace(/\D/g, "");
      var info = (window.cashByCode ? cashByCode(digits) : null) || {};
      var row = (window.cashRowOf ? cashRowOf(digits) : null) || {};
      out.name = String(info.name || "");
      out.payer = String(info.payer || "");
      out.contract = String(info.contract || "");
      out.branch = String(info.branchName || (info.formatted ? String(info.formatted).split("-")[0] : "") || "");
      var c = Number(row.cash || 0), a = Number(row.payer || 0);
      out.amount = (c + a) ? (c + a).toFixed(2) : "";
      out.type = a > 0 && c > 0 ? "نقدي وآجل" : (a > 0 ? "آجل" : (c > 0 ? "نقدي" : ""));
    } catch (e) {}
    return out;
  }

  function add(code, reason) {
    code = String(code || "").trim();
    if (!code) return;
    /* v149 — الكود اللي له سطر في السجل مش محتاج سطر محاولة (سطر واحد للكود) */
    if (hasTransferRow(code)) return;
    /* v149 — سطر المحاولة مكتوب بالكود والفرع والمراجع بس. كود مش حقيقي
       (زي «8») أو فرع مش معروف أو مفيش مراجع = مفيش سطر خالص. */
    var parsed = null;
    try { parsed = (typeof parseCode === "function") ? parseCode(code) : null; } catch (e) { parsed = null; }
    if (!parsed || !parsed.valid) return;
    if (!String(reviewer() || "").trim()) return;
    var sig = code + "|" + reason;
    if (sig === lastSig) return;
    lastSig = sig;
    var inf = infoOf(code);
    if (!String(inf.branch || "").trim()) inf.branch = String(parsed.branchName || "");
    if (!String(inf.branch || "").trim()) return;
    var list = load();
    var d = digitsOf(code);
    var existing = null;
    for (var i = 0; i < list.length; i++) { if (digitsOf(list[i].code) === d) { existing = list[i]; break; } }
    if (existing) {
      /* نفس الكود تاني: السطر بيتحدّث مكانه، مش بيتكرر */
      existing.status = lastAction || existing.status;
      existing.note = String(reason || "") || existing.note;
      existing.at = nowText();
      if (!String(existing.name || "").trim()) existing.name = inf.name;
      if (!String(existing.payer || "").trim()) existing.payer = inf.payer;
      if (!String(existing.contract || "").trim()) existing.contract = inf.contract;
      if (!String(existing.amount || "").trim()) { existing.amount = inf.amount; existing.type = inf.type; }
      if (!String(existing.branch || "").trim()) existing.branch = inf.branch;
      if (!String(existing.by || "").trim()) existing.by = reviewer();
    } else {
      list.push({
        id: "att-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        code: code, name: inf.name, payer: inf.payer, contract: inf.contract,
        amount: inf.amount, type: inf.type, branch: inf.branch,
        at: nowText(), by: reviewer(), status: lastAction, note: String(reason || "")
      });
    }
    save(list);
    paint();
  }

  function esc(v) { return String(v === null || v === undefined ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function statusOf() {
    /* v149 — السطر ده معناه إن الكتابة ما تمتش، فحالته «لم يتسجل» مش «مستلم صحيح» */
    return { text: "لم يتسجل — مرفوض", cls: "b-red" };
  }
  function tbody() { return document.querySelector("#screen-receiving table tbody"); }

  function paint() {
    var tb = tbody();
    if (!tb) return;
    var list = load();
    var have = {};
    tb.querySelectorAll("tr[data-attempt]").forEach(function (tr) { have[tr.getAttribute("data-attempt")] = 1; });
    list.slice(-40).forEach(function (a) {
      if (have[a.id]) return;
      /* v145 — الكود اللي له سطر في السجل مايتكررش هنا */
      if (hasTransferRow(a.code)) return;
      var tr = document.createElement("tr");
      tr.setAttribute("data-attempt", a.id);
      tr.style.background = "#fff7ed";
      var extra = [a.name, a.payer, a.contract, a.amount ? a.amount + " · " + a.type : ""].filter(Boolean).join(" — ");
      /* الخلايا بتتملي حسب عنوان العمود نفسه، مش بالترتيب */
      var heads = [...document.querySelectorAll("#screen-receiving table thead th")].map(function (th) { return String(th.textContent || "").trim(); });
      var st = statusOf(a.status);
      var cells = heads.map(function (h) {
        if (/^الكود/.test(h)) return '<td><strong>' + esc(a.code) + "</strong></td>";
        if (/مريض/.test(h)) return "<td>" + esc(a.name || "") + "</td>";
        if (/الشركة|شركه/.test(h)) return "<td>" + esc(a.payer || "") + "</td>";
        if (/^الفرع/.test(h)) return "<td>" + esc(a.branch || "-") + "</td>";
        if (/سنة|شهر|السنة/.test(h)) return "<td>" + esc(periodOf(a.code)) + "</td>";
        if (/^الحالة/.test(h)) {
          return '<td><span class="badge ' + st.cls + '">' + esc(st.text) + "</span>" +
            (a.note ? '<div style="font-size:10px;color:var(--muted);margin-top:3px;">' + esc(a.note) + "</div>" : "") + "</td>";
        }
        if (/^المراجع/.test(h)) return "<td>" + esc(a.by || "") + "</td>";
        if (/تاريخ|وقت/.test(h)) return "<td>" + esc(a.at) + "</td>";
        if (/إجراء|ملاحظ/.test(h)) {
          return '<td><button type="button" class="btn-light" style="padding:4px 8px;font-size:11px;" disabled title="متاح لسجل التحويل المستلم">تعديل</button> ' +
            '<button type="button" class="btn-warning" style="padding:4px 8px;font-size:11px;" disabled title="متاح لسجل التحويل المستلم">أرشفة</button></td>';
        }
        return "<td></td>";
      });
      tr.innerHTML = cells.length ? cells.join("") : '<td><strong>' + esc(a.code) + "</strong></td>";
      tb.appendChild(tr);
    });
  }

  /* مصدر السبب الحقيقي: بانر مشكلة الكتابة + الملاحظة تحت خانة الباركود */
  function hookWriteIssue() {
    if (typeof window.showWriteIssue !== "function" || window.showWriteIssue.__att) return;
    var orig = window.showWriteIssue;
    var wrapped = function (screen, msg) {
      try { if (msg && String(msg).trim()) add(currentCode(), String(msg).trim()); } catch (e) {}
      return orig.apply(this, arguments);
    };
    wrapped.__att = true;
    window.showWriteIssue = wrapped;
  }
  function watchNote() {
    var issue = document.getElementById("barcodeInputIssue");
    var input = document.getElementById("barcodeInput");
    if (!issue || !input) return;
    var last = "";
    setInterval(function () {
      var txt = issue.hidden ? "" : String(issue.textContent || "").trim();
      if (txt && txt !== last) { last = txt; add(input.value, txt); }
      if (!txt) last = "";
    }, 350);
  }

  var n = 0;
  var iv = setInterval(function () {
    hookWriteIssue(); watchNote(); paint();
    if (++n > 60) clearInterval(iv);
  }, 500);
  setInterval(paint, 1200);
})();
;
/* ===== app.js part 10 (from inline <script> #11) ===== */
/* كل قرار مراجعة بيتحفظ على الجهاز بكل بياناته — من غير محتوى تقرير الأسعار */
(function () {
  var KEY = "alfa_decisions";

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  /* v160 — كل قرار كان بيتحفظ بكل الخانات (~470 حرف) والحد 5000، يعني لحد 2.3 ميجا
     من أصل 5 ميجا المتاحة للمتصفح. الخانات الفاضية والمكررة بتتشال، والحد بقى 1200
     قرار (يساوي شغل كام يوم فرع كامل) — القرارات لسه بتفضل على الجهاز بعد التحميل. */
  var CAP = 1200;
  function compact(rec) {
    var out = {};
    Object.keys(rec).forEach(function (k) {
      var v = rec[k];
      if (v === "" || v === null || v === undefined) return;
      if (k === "patientName" && rec.codeName === v) return;
      if (k === "amountTotal" && Number(rec.amountCash || 0) + Number(rec.amountAjel || 0) === Number(v)) return;
      out[k] = v;
    });
    return out;
  }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-CAP).map(compact))); } catch (e) {} }
  function reviewer() {
    try { return (window.state && state.currentUser && state.currentUser.fullName) || "نسخة تجريبية"; } catch (e) { return "نسخة تجريبية"; }
  }
  function todayKey() {
    try { return String(cashTodayKey() || ""); } catch (e) { return ""; }
  }

  function record(code, state, reason) {
    var digits = String(code || "").replace(/\D/g, "");
    if (!digits) return null;
    var info = {}, row = {}, disp = digits;
    try { info = (window.cashByCode ? cashByCode(code) : null) || {}; } catch (e) {}
    try { row = (window.cashRowOf ? cashRowOf(code) : null) || {}; } catch (e) {}
    try { disp = window.cashDisplayCode ? cashDisplayCode(code) : digits; } catch (e) {}
    var branch = String(info.branch || (info.formatted ? String(info.formatted).split("-")[0] : "") || "");
    return {
      id: reviewer() + ":" + todayKey() + ":" + digits,
      code: digits,
      codeDisplay: String(disp || digits),
      codeName: String(info.name || ""),
      patientName: String(info.name || ""),
      payerName: String(info.payer || ""),
      payerCode: String(info.payerId || info.payerCode || ""),
      contract: String(info.contract || ""),
      amountCash: Number(row.cash || 0) || 0,
      amountAjel: Number(row.payer || 0) || 0,
      amountTotal: Number(row.total || 0) || ((Number(row.cash || 0) || 0) + (Number(row.payer || 0) || 0)),
      rowCount: Number(row.rowCount || 1),
      type: Number(row.payer || 0) > 0 ? (Number(row.cash || 0) > 0 ? "نقدي وآجل" : "آجل") : "نقدي",
      branchCode: branch,
      branchName: String(info.branchName || ""),
      day: todayKey(),
      at: new Date().toISOString(),
      reviewer: reviewer(),
      status: state === "rejected" ? "مرفوض" : "مقبول",
      note: state === "rejected" ? String(reason || "").trim() : ""
    };
  }

  function upsert(rec) {
    if (!rec) return;
    var list = load();
    var i = -1;
    for (var k = 0; k < list.length; k++) { if (list[k].id === rec.id) { i = k; break; } }
    if (i >= 0) list[i] = rec; else list.push(rec);
    save(list);
  }

  function hook() {
    if (typeof window.cashDecide !== "function" || window.cashDecide.__rec) return false;
    var orig = window.cashDecide;
    var wrapped = function (code, state, reason) {
      var out = orig.apply(this, arguments);
      try { upsert(record(code, state, reason)); } catch (e) { console.warn("record failed", e); }
      return out;
    };
    wrapped.__rec = true;
    window.cashDecide = wrapped;
    return true;
  }

  /* قرارات موجودة قبل التحديث: تتسجل باللي متاح */
  function backfill() {
    try {
      var d = (window.cashState && cashState.decisions) || {};
      Object.keys(d).forEach(function (code) {
        var x = d[code];
        if (x) upsert(record(code, x.state, x.reason));
      });
    } catch (e) {}
  }

  var n = 0;
  var iv = setInterval(function () {
    if (hook()) { clearInterval(iv); setTimeout(backfill, 3000); }
    else if (++n > 60) clearInterval(iv);
  }, 500);

  window.TrialDecisions = { list: load, record: record };
})();
;
/* ===== app.js part 11 (from inline <script> #12) ===== */
/* v145 — ضمان إن السطر يظهر في الجدول بعد الحفظ من غير ريفريش.
   الفورم والسجل بيتحدّثوا في مسار الحفظ نفسه؛ الملف ده شبكة أمان بس:
   لو الحفظ نجح والسطر لسه مش في الذاكرة، بيُعاد التحميل والرسم مرة واحدة. */
(function () {
  var busy = false;
  function digits(v) { return String(v == null ? "" : v).replace(/\D/g, ""); }
  function appState() {
    try { return (typeof state !== "undefined" && state) ? state : null; } catch (e) { return null; }
  }
  function inState(kind, code) {
    try {
      var st = appState() || {};
      if (kind === "transfers") {
        return (st.transfers || []).some(function (t) { return !t.archived && digits(t.barcode) === code; });
      }
      return (st.errors || []).some(function (e) { return digits(e.accN) === code; });
    } catch (e) { return true; }
  }
  function refresh() {
    if (busy) return;
    if (typeof loadEverything !== "function" || typeof renderAll !== "function") return;
    busy = true;
    Promise.resolve()
      .then(function () { return loadEverything(); })
      .then(function () { renderAll(); })
      .catch(function (e) { try { console.warn("v145: reload after save failed", e && e.message); } catch (_) {} })
      .then(function () { setTimeout(function () { busy = false; }, 400); });
  }
  function hook() {
    if (typeof window.dbInsert !== "function" || window.dbInsert.__save145) return false;
    var orig = window.dbInsert;
    var wrapped = async function (table, row) {
      var out = await orig.apply(this, arguments);   /* لو رمى، مفيش أي تحديث */
      try {
        if (table === "transfers") {
          var code = digits(row && (row.barcode_full || row.barcode));
          if (code && !inState("transfers", code)) setTimeout(refresh, 350);
        } else if (table === "transfer_errors") {
          var code2 = digits(row && (row.acc_n || row.barcode));
          if (code2 && !inState("errors", code2)) setTimeout(refresh, 350);
        }
      } catch (e) {}
      return out;
    };
    wrapped.__save145 = true;
    window.dbInsert = wrapped;
    return true;
  }
  var n = 0;
  var iv = setInterval(function () { if (hook()) clearInterval(iv); else if (++n > 120) clearInterval(iv); }, 400);
})();
;
/* ===== app.js part 12 (from inline <script> #13) ===== */
/* v177 — كل الزراير في البرنامج تتنقل بالأسهم، واللي عليه التركيز ينفّذ بـEnter.
   طلب أحمد (17/12 11:19م): «كل الأزرار أقدر أتحرك بينها بالأسهم، واللي أقف عليه
   لو دوس إنتر يشتغل».

   القواعد:
   - الأسهم بتتنقل بين زراير الشاشة اللي انت فيها (أو النافذة المفتوحة لو فيه نافذة).
   - الترتيب بصري: من فوق لتحت، وجوه الصف من اليمين للشمال (عربي).
     يعني ← رايح للي بعده، و→ راجع للي قبله، و↓ زي ← و↑ زي →.
   - Enter بينفّذ الزرار اللي عليه التركيز (المتصفح بيعملها لوحده للـbutton).
   - جوه أي خانة كتابة أو قائمة الأسهم بتفضل الأسهم للكتابة/الاختيار زي ما هي،
     فكتابة سبب الرفض وتصحيحها مش بتتأثر.
   - التركيز بيبان بإطار برتقالي واضح (كلاس alfa-kbnav-focus). */
(function () {
  if (window.__alfaKeyNavInstalled) return;
  window.__alfaKeyNavInstalled = true;

  var BTN_SEL = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]';
  var FOCUS_CLASS = "alfa-kbnav-focus";
  var lastFocusKey = "";

  function isTextField(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    var tag = String(el.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "OPTION") return true;
    try { if (el.closest && el.closest('[contenteditable="true"]')) return true; } catch (e) {}
    return false;
  }

  function isShown(el) {
    if (!el || el.disabled) return false;
    if (el.getAttribute && el.getAttribute("aria-hidden") === "true") return false;
    if (el.hidden) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var cs = window.getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    return true;
  }

  /* النافذة المفتوحة (آخر واحدة مفتوحة في الصفحة) — التنقل يفضل جواها */
  function openDialog() {
    var els = document.querySelectorAll(".modal-backdrop");
    var top = null;
    for (var i = 0; i < els.length; i++) {
      if (els[i].classList && els[i].classList.contains("open") && isShown(els[i])) top = els[i];
    }
    return top;
  }

  function activeScreenEl() {
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) {
      if (window.getComputedStyle(screens[i]).display !== "none") return screens[i];
    }
    return null;
  }

  function keyOf(el) {
    if (!el) return "";
    if (el.id) return "#" + el.id;
    var oc = el.getAttribute ? el.getAttribute("data-onclick") : "";
    if (oc) return "@" + oc;
    return (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
  }

  /* ترتيب بصري: صفوف من فوق لتحت، وجوه الصف من اليمين للشمال */
  function sortVisual(list) {
    var items = list.map(function (el) {
      var r = el.getBoundingClientRect();
      return { el: el, top: Math.round(r.top), right: Math.round(r.right), left: Math.round(r.left) };
    });
    items.sort(function (a, b) { return a.top - b.top || b.right - a.right; });
    var rows = [];
    items.forEach(function (it) {
      var row = rows.length ? rows[rows.length - 1] : null;
      if (row && Math.abs(it.top - row.top) <= 14) row.items.push(it);
      else rows.push({ top: it.top, items: [it] });
    });
    var out = [];
    rows.forEach(function (row) {
      row.items.sort(function (a, b) { return b.right - a.right || a.left - b.left; });
      row.items.forEach(function (it) { out.push(it.el); });
    });
    return out;
  }

  function candidates() {
    var root = openDialog() || activeScreenEl() || document.body;
    var list = Array.prototype.slice.call(root.querySelectorAll(BTN_SEL)).filter(isShown);
    if (!list.length && root !== document.body) {
      list = Array.prototype.slice.call(document.body.querySelectorAll(BTN_SEL)).filter(isShown);
    }
    return sortVisual(list);
  }

  function focusButton(el) {
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { return; } }
    el.classList.add(FOCUS_CLASS);
    lastFocusKey = keyOf(el);
    try { el.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
  }

  document.addEventListener("blur", function (e) {
    if (e.target && e.target.classList) e.target.classList.remove(FOCUS_CLASS);
  }, true);

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    /* خانة كتابة أو قائمة: الأسهم والإنتر ملكها زي ما هي */
    if (isTextField(t)) return;

    if (e.key === "Enter") {
      var a = document.activeElement;
      if (a && a !== document.body && a.matches && a.matches(BTN_SEL) && isShown(a)) {
        /* الزرار هيتضغط لوحده من المتصفح؛ بنمنع إنتر التاني اللي في الشاشة
           إنه ينفّذ حاجة تانية في نفس الضغطة */
        e.stopPropagation();
        if (String(a.tagName).toUpperCase() !== "BUTTON") {
          e.preventDefault();
          try { a.click(); } catch (err) {}
        }
      }
      return;
    }

    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    if (e.shiftKey) return;

    var list = candidates();
    if (!list.length) return;
    e.preventDefault();
    e.stopPropagation();
    /* عربي (RTL): ← و↓ رايحين للي بعده، → و↑ راجعين للي قبله */
    var step = (e.key === "ArrowLeft" || e.key === "ArrowDown") ? 1 : -1;
    var cur = list.indexOf(document.activeElement);
    if (cur === -1) {
      var resume = -1;
      if (lastFocusKey) {
        for (var i = 0; i < list.length; i++) {
          if (keyOf(list[i]) === lastFocusKey) { resume = i; break; }
        }
      }
      if (resume !== -1) focusButton(list[(resume + step + list.length) % list.length]);
      else focusButton(step > 0 ? list[0] : list[list.length - 1]);
      return;
    }
    focusButton(list[(cur + step + list.length) % list.length]);
  }

  document.addEventListener("keydown", onKey, true);
})();
;
/* ===== app.js part 13 (from inline <script> #14) ===== */
/* =========================================================================
   استلام الفروع — شاشة جوه برنامج الترحيلات (v197)
   -------------------------------------------------------------------------
   نفس شاشة استلام الفروع اللي كانت إكستنشن لوحدها، بقت شاشة جوه البرنامج:
     - القسم (تواصل / حسابات) ثم اليومية (أسهم فوق وتحت) ثم مسح كود الفرع.
     - مكرر = رسالة وسطر واحد بس في اليومية (مفيش سطر جديد).
     - كود مش موجود = رسالة، ومفيش سطر.
     - إلغاء استلام خلال 24 ساعة، والحركة الأصلية بتفضل، والتقرير يعتبر الفرع
       غير مستلم.
     - تقارير اليوم + تصدير Excel/CSV، وباركودات الفروع PNG ولابل طباعة.

   البيانات:
     - على الموقع: جدولين في Supabase (branch_receipts / branch_receipt_scans)
       والقواعد متطبقة في القاعدة نفسها (RLS + تريجر).
     - في النسخة التجريبية: نفس الكود بيكتب في المخزن المحلي (sb) اللي البرنامج
       شغال عليه، في جدولين منفصلين تمامًا عن جداول التحويلات.

   مفيش أي تعارض مع باقي البرنامج: كل العناصر بادئتها bre-، والستايل محصور
   تحت #screen-branchreceipt، ومفيش أي دالة أو متغير بيلمس حالة البرنامج.
   ========================================================================= */
(function () {
  'use strict';

  var SECTION_ID = 'screen-branchreceipt';
  var SCREEN_KEY = 'branchreceipt';
  /* النسخة التجريبية بتشتغل على المخزن المحلي (supabase-lite بيعلم العلم ده)،
     والموقع على Supabase الحقيقي. العلم موجود أصلًا في البرنامج، فمفيش سكربت
     مضمّن جديد (كروم بيمنع السكربت المضمّن في الإكستنشن). */
  var MODE = window.BRE_MODE ? window.BRE_MODE : (window.__ALFA_LOCAL_STORE ? 'device' : 'supabase');
  var T_RECEIPTS = 'branch_receipts';
  var T_SCANS = 'branch_receipt_scans';
  var DEPTS = ['تواصل', 'حسابات'];
  var CANCEL_MS = 24 * 60 * 60 * 1000;
  var KIND_IN = 'استلام';
  var KIND_CANCEL = 'إلغاء';
  var SCAN_DUP = 'مكرر';
  var SCAN_UNKNOWN = 'كود غير موجود';
  var PERM_SCREEN = 'screen.branch_receipts';
  var PERM_ADD = 'branch_receipts.add';
  var PERM_CANCEL = 'branch_receipts.cancel';

  /* ---------------- ترجمة الواجهة (نفس زر اللغة في البرنامج) ---------------- */
  var EN = {
    'استلام الفروع': 'Branch receipts',
    'القسم': 'Department',
    'اليومية': 'Day',
    'تم الاستلام': 'Received',
    'لم يتم': 'Not received',
    'مكرر': 'Duplicate',
    'كود غير موجود': 'Unknown code',
    'تحديث': 'Refresh',
    'امسح باركود الفرع': 'Scan the branch barcode',
    'كود الفرع': 'Branch code',
    'اكتب الكود ثم Enter — أو ▲ ▼ لتغيير اليومية': 'Type the code then Enter — or ▲ ▼ to change the day',
    'جاهز للمسح': 'Ready to scan',
    'الكود يظهر هنا بعد كل مسحة': 'The code shows here after each scan',
    'استلامات اليومية': "Today's receipts",
    'لا يوجد استلام في هذا اليوم بعد': 'No receipts for this day yet',
    'إلغاء': 'Cancel',
    'مقفل': 'Locked',
    'ملغى': 'Cancelled',
    'باركودات الفروع': 'Branch barcodes',
    'التقارير': 'Reports',
    'ربط الشيت': 'Sheet link',
    'إضافة فرع': 'Add a branch',
    'رجوع للمسح': 'Back to scanning',
    'تحميل PNG': 'Download PNG',
    'طباعة': 'Print',
    'طباعة A4': 'Print A4',
    'الفروع النشطة فقط': 'Active branches only',
    'فرع': 'branches',
    'تقرير يوم': 'Report for',
    'عدد الفروع': 'Branches',
    'لم يتم الاستلام': 'Not received',
    'كود غير موجود': 'Unknown code',
    'إلغاءات': 'Cancellations',
    'عدد المسحات': 'Scans',
    'الفروع غير المستلمة': 'Branches not received',
    'كل الفروع تم استلامها في هذا اليوم': 'Every branch was received on this day',
    'تصدير Excel': 'Export Excel',
    'كل السجل Excel': 'Whole log Excel',
    'إلغاء الاستلام': 'Cancel the receipt',
    'تم الاستلام ✓': 'Received ✓',
    'الفرع ده اتسجل قبل كده في اليومية دي': 'This branch was already recorded for this day',
    'كود': 'Code',
    'قسم': 'Department',
    'حالة الإرسال للشيت': 'Sheet status',
    'الشيت: مش مربوط': 'Sheet: not linked',
    'الشيت: متصل ✓': 'Sheet: connected ✓',
    'حفظ واختبار': 'Save and test',
    'إرسال المنتظر الآن': 'Send pending now',
    'إرسال يومية اليوم': "Send today's day",
    'رابط الوجهة (Web App / Endpoint)': 'Destination URL (Web App / Endpoint)',
    'التوكن (نفس الكلمة السرية اللي في Apps Script)': 'Token (same secret as in Apps Script)',
    'الموظف اللي بيتسجل مع كل حركة': 'Employee recorded with each movement',
    'نعم، ألغِ': 'Yes, cancel',
    'لا': 'No',
    'تقرير استلام يومية الفروع': 'Daily branch receipts report',
    'تقرير استلام الفروع': 'Branch receipts report',
    'نوع التقرير': 'Report type',
    'التقارير': 'Reports',
    'حالة كل باركود': 'Barcode status',
    'أخطاء الفروع': 'Branch errors',
    'تحويلات العلاقات': 'Relations transfers',
    'الاستثناءات': 'Exceptions',
    'طباعة التقرير': 'Print report',
    'اليوم': 'Today',
    'بيحمّل': 'Loading',
    'مفيش إلغاءات في اليومية دي': 'No cancellations on this day',
    'وقت الطباعة': 'Printed at',
    'اسم الفرع': 'Branch name',
    'الموظف': 'Employee',
    'وقت الاستلام': 'Received at',
    'وقت الإلغاء': 'Cancelled at',
    'تم استلامه': 'Received',
    'لم يتم استلامه': 'Not received',
    'التسليم للحسابات': 'Handover to Accounts',
    'تم التسليم': 'Handed over',
    'لسه عند التواصل': 'Still with Communication',
    'تم التسليم — استلمه القسمين': 'Handed over — received by both departments',
    'لسه — استلمه التواصل ومستني الحسابات': 'Pending — received by Communication, waiting for Accounts',
    'مفيش فرع استلمه القسمين في اليومية دي': 'No branch was received by both departments on this day',
    'مفيش فرع مستني الحسابات': 'No branch is waiting for Accounts',
    'مفيش استلام في القسم ده في اليومية دي': 'No receipts in this department on this day',
    'الحسابات استلمت': 'Accounts received',
    'فرع قبل التواصل': 'branch(es) before Communication',
    'تواصل': 'Communication',
    'حسابات': 'Accounts'
  };
  function lang() {
    try { return window.AlfaI18n && window.AlfaI18n.lang === 'en' ? 'en' : 'ar'; } catch (e) { return 'ar'; }
  }
  function t(s) { return lang() === 'en' ? (EN[s] || s) : s; }

  /* ---------------- أدوات صغيرة ---------------- */
  function el(id) { return document.getElementById(id); }
  function esc(v) {
    try { return escapeHtml(v); } catch (e) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
  }
  function toast(msg) { try { showToast(msg); } catch (e) { /* البرنامج مش جاهز */ } }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayISO() { return ymd(new Date()); }
  function parseDay(s) { var p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(s, n) { var d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); }
  function hhmm(iso) { var d = new Date(iso); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'bre-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }
  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dayLabel(s) {
    var d = parseDay(s);
    if (lang() === 'en') return EN_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + EN_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    return AR_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function dateText(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return lang() === 'en' ? (m[1] + '-' + m[2] + '-' + m[3]) : (m[3] + '/' + m[2] + '/' + m[1]);
  }
  function downloadBlob(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 20000);
  }

  /* ---------------- حالة الشاشة ---------------- */
  var S = {
    ready: false,      /* الشاشة اتولدت في الصفحة */
    day: todayISO(),
    dept: 'تواصل',
    rows: [],          /* حركات اليوم (كل الأقسام) */
    scans: [],         /* مسحات مرفوضة اليوم (مكرر / كود غير موجود) */
    panel: null,       /* null | barcodes | reports | sheets */
    last: null,        /* نتيجة آخر مسحة */
    loaded: false,
    loadedAt: 0,
    loading: false,
    error: '',
    confirmCancel: null /* سطر مستني تأكيد الإلغاء */
  };

  /* ---------------- الوصول لبيانات البرنامج (قراءة بس) ---------------- */
  function appUser() {
    var u = null;
    try { u = getCurrentUser(); } catch (e) { u = null; }
    if (!u) { try { u = (state && state.currentUser) || null; } catch (e) { u = null; } }
    return { id: u && u.id ? String(u.id) : '', name: (u && (u.fullName || u.username)) || '' };
  }
  function appBranches() {
    var list = [];
    try { if (Array.isArray(BRANCHES)) list = BRANCHES; } catch (e) { list = []; }
    return list.map(function (b) {
      return { code: String(b.code == null ? '' : b.code), name: String(b.name == null ? '' : b.name) };
    }).filter(function (b) { return b.code; });
  }
  function can(perm) {
    try { return typeof hasPerm === 'function' ? Boolean(hasPerm(perm)) : true; } catch (e) { return true; }
  }
  function db() {
    try { return sb || null; } catch (e) { return null; }
  }
  function dbErrorText(e) {
    if (!e) return 'خطأ غير معروف';
    var msg = String(e.message || e.error_description || e.details || e || '');
    if (String(e.code) === '23505' || /duplicate key|unique/i.test(msg)) return 'مكرر';
    return msg;
  }

  /* ---------------- تحميل يوم من القاعدة ---------------- */
  async function loadDay(day, opts) {
    var sbx = db();
    if (!sbx) { S.error = 'مفيش اتصال بقاعدة البيانات'; S.rows = []; S.scans = []; return; }
    S.loading = true;
    if (!opts || !opts.silent) S.error = '';
    render();
    try {
      var r = await sbx.from(T_RECEIPTS).select('*').eq('receipt_day', day);
      if (r && r.error) throw r.error;
      var s = await sbx.from(T_SCANS).select('*').eq('receipt_day', day);
      if (s && s.error) throw s.error;
      S.rows = (r && r.data) || [];
      S.scans = (s && s.data) || [];
      S.loaded = true;
      S.loadedAt = Date.now();
    } catch (e) {
      S.error = dbErrorText(e);
      S.rows = [];
      S.scans = [];
    }
    S.loading = false;
    render();
  }

  /* ---------------- مشتقات اليوم ---------------- */
  function deptRows(day, dept) {
    return S.rows.filter(function (r) { return String(r.receipt_day) === day && String(r.department) === dept; })
      .sort(function (a, b) { return String(a.received_at) < String(b.received_at) ? -1 : 1; });
  }
  /* الكود → سطر الاستلام اللي لسه محسوب (الإلغاء بيشيله من الحساب) */
  function effectiveMap(day, dept) {
    var rows = deptRows(day, dept);
    var map = {};
    rows.forEach(function (r) {
      if (String(r.kind) !== KIND_IN) return;
      if (r.cancelled_at) return;
      map[String(r.branch_code)] = r;
    });
    return map;
  }
  function stats(day, dept, src, scanSrc) {
    var rows = deptRows(day, dept, src);
    var eff = effectiveMap(day, dept, src);
    var branches = appBranches();
    var receivedCodes = Object.keys(eff);
    var missing = branches.filter(function (b) { return !eff[b.code]; })
      .sort(function (a, b) { return Number(a.code) - Number(b.code); });
    var sc = (scanSrc || S.scans).filter(function (x) { return String(x.receipt_day) === day && String(x.department) === dept; });
    var dup = sc.filter(function (x) { return String(x.kind) === SCAN_DUP; }).length;
    var unknown = sc.filter(function (x) { return String(x.kind) === SCAN_UNKNOWN; }).length;
    var cancels = rows.filter(function (r) { return String(r.kind) === KIND_CANCEL; }).length;
    var receipts = rows.filter(function (r) { return String(r.kind) === KIND_IN; }).length;
    return {
      total: branches.length,
      received: receivedCodes.length,
      missingCount: Math.max(0, branches.length - receivedCodes.length),
      dup: dup, unknown: unknown, cancels: cancels, receipts: receipts,
      scans: receipts + dup + unknown,
      missing: missing
    };
  }
  function findBranch(code) {
    var c = String(code);
    var list = appBranches();
    for (var i = 0; i < list.length; i++) if (list[i].code === c) return list[i];
    return null;
  }

  /* ---------------- بناء الشاشة ---------------- */
  function ensureSection() {
    if (document.getElementById(SECTION_ID)) { S.ready = true; return true; }
    var host = document.querySelector('main.content') || document.querySelector('.content');
    if (!host) return false;
    var sec = document.createElement('section');
    sec.id = SECTION_ID;
    sec.className = 'screen bre-scope';
    sec.style.display = 'none';
    sec.innerHTML = '<div id="breRoot"></div>';
    host.appendChild(sec);
    S.ready = true;
    return true;
  }

  function render() {
    if (!ensureSection()) return;
    var root = el('breRoot');
    if (!root) return;
    var hadFocus = document.activeElement && document.activeElement.id === 'breScan';
    var caret = hadFocus ? document.activeElement.value : '';
    root.innerHTML = renderTop() + (S.panel ? renderPanel() : renderScanArea());
    if (S.panel === 'barcodes') paintBarcodeGrid();
    if (hadFocus && !S.panel) {
      var inp = el('breScan');
      if (inp) { inp.focus(); inp.value = caret; }
    }
  }

  function renderTop() {
    var st = stats(S.day, S.dept);
    var html = '<div class="card bre-top"><div class="bre-bar">';
    html += '<div class="bre-ctl"><label for="breDept">' + t('القسم') + '</label>' +
      '<select id="breDept">' +
      DEPTS.map(function (d) {
        return '<option value="' + esc(d) + '"' + (d === S.dept ? ' selected' : '') + '>' + esc(t(d)) + '</option>';
      }).join('') + '</select></div>';
    html += '<div class="bre-ctl"><label>' + t('اليومية') + '</label><div class="bre-day">' +
      '<button type="button" class="bre-day-btn" data-bre-act="day-up" title="' + t('اليومية') + '">▲</button>' +
      '<div class="bre-day-label">' + esc(dayLabel(S.day)) + '</div>' +
      '<button type="button" class="bre-day-btn" data-bre-act="day-down" title="' + t('اليومية') + '">▼</button>' +
      '</div></div>';
    html += '<div class="bre-counters">' +
      counter('is-ok', st.received, t('تم الاستلام')) +
      counter('is-miss', st.missingCount, t('لم يتم')) +
      counter('is-dup', st.dup, t('مكرر')) +
      counter('', st.unknown, t('كود غير موجود')) +
      '</div>';
    html += '<button type="button" class="btn-light" data-bre-act="refresh">' + t('تحديث') + '</button>';
    html += '</div>';
    if (S.error) html += '<div class="bre-msg err">' + esc(S.error) + '</div>';
    html += '</div>';
    return html;
  }
  function counter(cls, n, label) {
    return '<div class="bre-count ' + cls + '"><b>' + n + '</b><span>' + esc(label) + '</span></div>';
  }

  function renderScanArea() {
    var html = '<div class="bre-grid">';
    html += '<div class="card bre-scan-card">' +
      '<div class="card-title"><span>' + t('امسح باركود الفرع') + '</span>' +
      '<span class="pill" style="background:var(--bg);color:var(--text);">' + esc(t(S.dept)) + '</span></div>' +
      '<label class="bre-scan-label" for="breScan">' + t('كود الفرع') + '</label>' +
      '<input id="breScan" class="bre-scan-input" type="text" inputmode="numeric" autocomplete="off" ' +
      'autocorrect="off" spellcheck="false" placeholder="— — —" />' +
      '<div class="bre-hint">' + t('اكتب الكود ثم Enter — أو ▲ ▼ لتغيير اليومية') + '</div>' +
      renderResult() +
      '<div class="bre-actions" style="margin-top:12px;">' +
      '<button type="button" class="btn-light" data-bre-act="panel-barcodes">' + t('باركودات الفروع') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="panel-reports">' + t('التقارير') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="add-branch">' + t('إضافة فرع') + '</button>' +
      (MODE === 'device' ? '<button type="button" class="btn-light" data-bre-act="panel-sheets">' + t('ربط الشيت') + '</button>' : '') +
      '</div></div>';
    html += '<div class="card bre-list-card">' +
      '<div class="card-title"><span>' + t('استلامات اليومية') + '</span>' +
      '<span class="pill" style="background:var(--bg);color:var(--text);" id="breListCount">' +
      Object.keys(effectiveMap(S.day, S.dept)).length + '</span></div>' +
      renderList() + '</div>';
    html += '</div>';
    return html;
  }

  function renderResult() {
    var r = S.last;
    if (!r) {
      return '<div class="bre-result"><div class="bre-r1">' + t('جاهز للمسح') + '</div>' +
        '<div class="bre-r3">' + t('الكود يظهر هنا بعد كل مسحة') + '</div></div>';
    }
    if (r.kind === 'ok') {
      return '<div class="bre-result is-ok"><div class="bre-r1">' + t('تم الاستلام ✓') + '</div>' +
        '<div class="bre-r2">' + t('كود') + ' ' + esc(r.code) + ' — ' + esc(r.name || '') + '</div>' +
        '<div class="bre-r3">' + esc(t(r.dept)) + ' · ' + esc(hhmm(r.at)) + ' · ' + esc(r.employee || '') + '</div>' +
        (r.canCancel ? '<div class="bre-actions"><button type="button" class="bre-x" data-bre-act="cancel" data-id="' +
          esc(r.id) + '">' + t('إلغاء الاستلام') + '</button></div>' : '') +
        '</div>';
    }
    if (r.kind === 'dup') {
      return '<div class="bre-result is-dup"><div class="bre-r1">' + t('مكرر') + '</div>' +
        '<div class="bre-r2">' + t('الفرع ده اتسجل قبل كده في اليومية دي') + '</div>' +
        '<div class="bre-r3">' + t('كود') + ' ' + esc(r.code) + ' — ' + esc(r.name || '') +
        (r.prevTime ? ' · ' + esc(r.prevTime) + (r.prevEmployee ? ' · ' + esc(r.prevEmployee) : '') : '') + '</div></div>';
    }
    return '<div class="bre-result is-bad"><div class="bre-r1">' + t('كود غير موجود') + '</div>' +
      '<div class="bre-r2">' + t('كود') + ': ' + esc(r.code) + '</div>' +
      '<div class="bre-r3">' + esc(r.note || '') + '</div></div>';
  }

  function renderList() {
    var eff = effectiveMap(S.day, S.dept);
    var rows = Object.keys(eff).map(function (k) { return eff[k]; })
      .sort(function (a, b) { return String(a.received_at) < String(b.received_at) ? 1 : -1; });
    var st = stats(S.day, S.dept);
    if (!rows.length) {
      return '<div class="bre-list"><div class="bre-empty">' + t('لا يوجد استلام في هذا اليوم بعد') + '</div>' +
        (st.cancels ? '<div class="bre-empty">' + t('ملغى') + ': ' + st.cancels + '</div>' : '') + '</div>';
    }
    var html = rows.map(function (r) {
      var canCancel = can(PERM_CANCEL) && (Date.now() - Date.parse(r.received_at)) <= CANCEL_MS;
      var btn;
      if (String(S.confirmCancel) === String(r.id)) {
        btn = '<button type="button" class="bre-x" data-bre-act="cancel" data-id="' + esc(r.id) + '">' + t('نعم، ألغِ') + '</button>' +
          ' <button type="button" class="bre-x" data-bre-act="cancel-no" style="color:var(--muted);border-color:var(--border);">' + t('لا') + '</button>';
      } else {
        btn = canCancel
          ? '<button type="button" class="bre-x" data-bre-act="cancel" data-id="' + esc(r.id) + '">' + t('إلغاء') + '</button>'
          : '<button type="button" class="bre-x" disabled>' + t('مقفل') + '</button>';
      }
      return '<div class="bre-row">' +
        '<div class="bre-code">' + esc(r.branch_code) + '</div>' +
        '<div><div class="bre-name">' + esc(r.branch_name || '') + '</div>' +
        '<div class="bre-meta">' + esc(hhmm(r.received_at)) + ' · ' + esc(r.employee_name || '') + '</div></div>' +
        '<div>' + btn + '</div></div>';
    }).join('');
    return '<div class="bre-list">' + html +
      (st.cancels ? '<div class="bre-empty">' + t('ملغى') + ': ' + st.cancels + '</div>' : '') + '</div>';
  }

  /* ---------------- لوحات الشاشة (باركودات / تقارير / الشيت) ---------------- */
  function renderPanel() {
    var head = '<div class="card"><div class="card-title"><span>' +
      esc(S.panel === 'barcodes' ? t('باركودات الفروع') : S.panel === 'reports' ? t('التقارير') : t('ربط الشيت')) +
      '</span><button type="button" class="btn-light" data-bre-act="panel-close">' + t('رجوع للمسح') + ' ✕</button></div>';
    if (S.panel === 'barcodes') return head + renderBarcodesPanel() + '</div>';
    if (S.panel === 'reports') return head + renderReportsPanel() + '</div>';
    return head + renderSheetsPanel() + '</div>';
  }

  function renderBarcodesPanel() {
    var branches = appBranches().sort(function (a, b) { return Number(a.code) - Number(b.code); });
    var html = '<div class="bre-bar" style="margin-bottom:10px;">' +
      '<div class="bre-ctl" style="min-width:auto;"><label>&nbsp;</label>' +
      '<button type="button" class="btn-light" data-bre-act="refresh-branches">' + t('تحديث') + '</button></div>' +
      '<div class="bre-ctl" style="min-width:auto;margin-inline-start:auto;"><label>&nbsp;</label>' +
      '<button type="button" class="btn-primary" data-bre-act="print-all">' + t('طباعة A4') + '</button></div>' +
      '</div>';
    html += '<div class="bre-note">' + branches.length + ' ' + t('فرع') +
      ' — كل فرع ليه زرار تحميل PNG وزرار طباعة لابل ٥٠×٢٥ مم.</div>';
    html += '<div class="bre-bc-grid" id="breBcGrid">' + branches.map(function (b) {
      return '<div class="bre-bc-box" data-code="' + esc(b.code) + '">' +
        '<div class="bre-bc-code">' + esc(b.code) + '</div>' +
        '<svg class="bre-bc-svg" data-barcode="' + esc(b.code) + '"></svg>' +
        '<div class="bre-bc-name">' + esc(b.name) + '</div>' +
        '<div class="bre-bc-btns">' +
        '<button type="button" class="bre-bc-png" data-bre-act="png" data-code="' + esc(b.code) + '" data-name="' + esc(b.name) + '">' + t('تحميل PNG') + '</button>' +
        '<button type="button" class="bre-bc-print" data-bre-act="print-label" data-code="' + esc(b.code) + '" data-name="' + esc(b.name) + '">' + t('طباعة') + '</button>' +
        '</div></div>';
    }).join('') + '</div>';
    return html;
  }

  function renderReportsPanel() {
    var html = '<div class="bre-bar" style="margin-bottom:10px;">' +
      '<div class="bre-ctl" style="min-width:auto;"><label>' + t('تقرير يوم') + '</label>' +
      '<div class="bre-day-label">' + esc(dayLabel(S.day)) + '</div></div>' +
      '<div class="bre-actions" style="margin:0;margin-inline-start:auto;">' +
      '<button type="button" class="btn-primary" data-bre-act="xlsx-day">' + t('تصدير Excel') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="csv-day">CSV</button>' +
      '<button type="button" class="btn-light" data-bre-act="xlsx-all">' + t('كل السجل Excel') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="print-report">' + t('طباعة') + '</button>' +
      '</div></div>';
    html += '<div class="bre-rep-grid">' + DEPTS.map(function (d) {
      var st = stats(S.day, d);
      var rows = '';
      rows += statRow(t('عدد الفروع'), st.total, '');
      rows += statRow(t('تم الاستلام'), st.received, 'hl');
      rows += statRow(t('لم يتم الاستلام'), st.missingCount, 'miss');
      rows += statRow(t('مكرر'), st.dup, '');
      rows += statRow(t('كود غير موجود'), st.unknown, '');
      rows += statRow(t('إلغاءات'), st.cancels, '');
      rows += statRow(t('عدد المسحات'), st.scans, '');
      var miss = st.missing.length
        ? '<div class="bre-missing">' + st.missing.map(function (b) {
            return '<div class="bre-missing-row"><b>' + esc(b.code) + '</b><div>' + esc(b.name) + '</div></div>';
          }).join('') + '</div>'
        : '<div class="bre-empty">' + t('كل الفروع تم استلامها في هذا اليوم') + '</div>';
      return '<div class="bre-rep"><div class="bre-rep-head"><span>' + t('قسم') + ' ' + esc(t(d)) + '</span>' +
        '<span>' + esc(dayLabel(S.day)) + '</span></div>' + rows +
        '<div class="bre-missing-head"><span>' + t('الفروع غير المستلمة') + '</span><span>' + st.missing.length + '</span></div>' +
        miss + '</div>';
    }).join('') + '</div>';

    /* التسليم للحسابات — نفس اللي بيطبع في الورقة */
    var ho = handover(S.day);
    var list = function (arr, empty) {
      if (!arr.length) return '<div class="bre-empty">' + empty + '</div>';
      return '<div class="bre-missing">' + arr.map(function (b) {
        return '<div class="bre-missing-row"><b>' + esc(b.code) + '</b><div>' + esc(b.name) + '</div></div>';
      }).join('') + '</div>';
    };
    html += '<div class="bre-rep" style="grid-column:1/-1;">' +
      '<div class="bre-rep-head"><span>' + t('التسليم للحسابات') + '</span>' +
      '<span>' + t('تم التسليم') + ': ' + ho.delivered.length + ' · ' + t('لسه عند التواصل') + ': ' + ho.pending.length + '</span></div>' +
      '<div class="bre-missing-head"><span>' + t('تم التسليم — استلمه القسمين') + '</span><span>' + ho.delivered.length + '</span></div>' +
      list(ho.delivered, t('مفيش فرع استلمه القسمين في اليومية دي')) +
      '<div class="bre-missing-head"><span>' + t('لسه — استلمه التواصل ومستني الحسابات') + '</span><span>' + ho.pending.length + '</span></div>' +
      list(ho.pending, t('مفيش فرع مستني الحسابات')) +
      (ho.reverse.length ? '<div class="bre-note">' + t('الحسابات استلمت') + ' ' + ho.reverse.length + ' ' + t('فرع قبل التواصل') + '.</div>' : '') +
      '</div>';
    return html;
  }
  function statRow(k, v, cls) {
    return '<div class="bre-stat ' + cls + '"><span>' + esc(k) + '</span><b>' + v + '</b></div>';
  }

  function renderSheetsPanel() {
    var cfg = sheetConfig();
    var st = syncStatus();
    return '<div class="grid-2">' +
      '<div class="field"><label for="breSheetUrl">' + t('رابط الوجهة (Web App / Endpoint)') + '</label>' +
      '<input id="breSheetUrl" type="text" value="' + esc(cfg.url) + '" placeholder="https://script.google.com/macros/s/…/exec" /></div>' +
      '<div class="field"><label for="breSheetToken">' + t('التوكن (نفس الكلمة السرية اللي في Apps Script)') + '</label>' +
      '<input id="breSheetToken" type="text" value="' + esc(cfg.token) + '" /></div>' +
      '</div>' +
      '<div class="bre-note">' + t('الموظف اللي بيتسجل مع كل حركة') + ': <b>' + esc(appUser().name || '—') + '</b></div>' +
      '<div class="bre-actions" style="margin-top:10px;">' +
      '<button type="button" class="btn-primary" data-bre-act="sheet-save">' + t('حفظ واختبار') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="sheet-send">' + t('إرسال المنتظر الآن') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="sheet-day">' + t('إرسال يومية اليوم') + '</button>' +
      '</div>' +
      '<div class="bre-msg ' + (st.state === 'ok' ? 'ok' : st.state === 'pending' ? '' : '') + '" id="breSheetMsg">' +
      esc(st.text) + '</div>';
  }

  /* ---------------- الباركود ---------------- */
  function barcodeSvg(code, height) {
    if (typeof window.JsBarcode !== 'function') return '';
    try {
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      window.JsBarcode(svg, String(code), {
        format: 'CODE128', width: 2, height: height || 60, displayValue: false,
        margin: 0, background: '#ffffff', lineColor: '#000000'
      });
      return new XMLSerializer().serializeToString(svg);
    } catch (e) { return ''; }
  }

  function paintBarcodeGrid() {
    var nodes = document.querySelectorAll('#breRoot .bre-bc-svg[data-barcode]');
    Array.prototype.forEach.call(nodes, function (svg) {
      var code = svg.getAttribute('data-barcode');
      try {
        window.JsBarcode(svg, String(code), {
          format: 'CODE128', width: 1.6, height: 40, displayValue: false,
          margin: 0, background: '#ffffff', lineColor: '#000000'
        });
        var w = parseFloat(svg.getAttribute('width'));
        var h = parseFloat(svg.getAttribute('height'));
        if (isFinite(w) && isFinite(h) && w > 0 && h > 0) {
          svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
          svg.removeAttribute('width');
          svg.removeAttribute('height');
        }
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      } catch (e) { svg.style.height = '0'; }
    });
  }

  /* صورة PNG: الباركود + الكود + اسم الفرع */
  function barcodePng(code, name) {
    var tmp = document.createElement('canvas');
    window.JsBarcode(tmp, String(code), {
      format: 'CODE128', width: 1, height: 100, displayValue: false,
      margin: 0, background: '#ffffff', lineColor: '#000000'
    });
    var modules = tmp.width;
    var scale = Math.max(2, Math.floor(1200 / modules));
    var bcH = 240;
    window.JsBarcode(tmp, String(code), {
      format: 'CODE128', width: scale, height: bcH, displayValue: false,
      margin: 0, background: '#ffffff', lineColor: '#000000'
    });
    var bcW = tmp.width;
    var padX = Math.max(40, 10 * scale);
    var padTop = 46, gap1 = 34, codeH = 78, gap2 = 14, nameH = 62, padBottom = 46;
    var W = bcW + padX * 2;
    var H = padTop + bcH + gap1 + codeH + gap2 + nameH + padBottom;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, padX, padTop);
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.direction = 'ltr';
    ctx.font = '700 66px Consolas, "Courier New", monospace';
    ctx.fillText(String(code), W / 2, padTop + bcH + gap1 + codeH - 14);
    ctx.direction = 'rtl';
    ctx.font = '700 44px "Segoe UI", Tahoma, "Noto Sans Arabic", Arial, sans-serif';
    ctx.fillText(String(name || ''), W / 2, padTop + bcH + gap1 + codeH + gap2 + nameH - 16);
    return new Promise(function (resolve) {
      cv.toBlob(function (blob) { resolve({ blob: blob, width: W, height: H }); }, 'image/png');
    });
  }

  async function downloadBarcodePng(code, name) {
    if (typeof window.JsBarcode !== 'function') { toast('مكتبة الباركود مش محمّلة'); return; }
    var res = await barcodePng(code, name);
    downloadBlob('barcode-' + code + '.png', res.blob);
    toast('تم تحميل الباركود PNG (' + res.width + '×' + res.height + ')');
  }

  /* ---------------- طباعة الليبل (٥٠×٢٥ مم) ---------------- */
  var LABEL_CSS = [
    '*{box-sizing:border-box;}',
    'html,body{margin:0;padding:0;background:#fff;color:#000;height:25mm;overflow:hidden;}',
    'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;}',
    '@page{size:50mm 25mm;margin:0;}',
    '.label{width:50mm;height:24.6mm;padding:2mm;display:flex;flex-direction:column;align-items:center;overflow:hidden;}',
    '.bar{width:38mm;height:10mm;flex:0 0 auto;}',
    '.bar svg{width:38mm;height:10mm;display:block;}',
    '.code{font-size:3.2mm;line-height:1;font-weight:700;letter-spacing:.1mm;direction:ltr;unicode-bidi:isolate;margin-top:.6mm;}',
    '.name{font-size:2.9mm;line-height:1.05;font-weight:700;width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.6mm;}'
  ].join('');

  function labelHtml(code, name) {
    var bar = barcodeSvg(code, 40);
    return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' +
      esc('باركود الفرع ' + code) + '</title><style>' + LABEL_CSS + '</style></head><body>' +
      '<div class="label">' +
      (bar ? '<div class="bar">' + bar + '</div>' : '') +
      '<div class="code" dir="ltr">' + esc(code) + '</div>' +
      '<div class="name">' + esc(name || '') + '</div>' +
      '</div></body></html>';
  }

  function sheetHtml() {
    var branches = appBranches().sort(function (a, b) { return Number(a.code) - Number(b.code); });
    var cells = branches.map(function (b) {
      var bar = barcodeSvg(b.code, 40);
      return '<div class="lbl">' +
        (bar ? '<div class="bar">' + bar + '</div>' : '') +
        '<div class="code" dir="ltr">' + esc(b.code) + '</div>' +
        '<div class="name">' + esc(b.name) + '</div></div>';
    }).join('');
    var css = [
      '*{box-sizing:border-box;}',
      'html,body{margin:0;padding:0;background:#fff;color:#000;}',
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;}',
      '@page{size:A4;margin:5mm;}',
      '.sheet{display:grid;grid-template-columns:repeat(4,50mm);grid-auto-rows:25mm;gap:0;}',
      '.lbl{width:50mm;height:25mm;padding:2mm;display:flex;flex-direction:column;align-items:center;' +
        'justify-content:flex-start;overflow:hidden;break-inside:avoid;page-break-inside:avoid;}',
      '.bar{width:38mm;height:10mm;}',
      '.bar svg{width:38mm;height:10mm;display:block;}',
      '.code{font-size:3.2mm;line-height:1;font-weight:700;direction:ltr;unicode-bidi:isolate;margin-top:.6mm;}',
      '.name{font-size:2.7mm;line-height:1.05;font-weight:700;width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.5mm;}'
    ].join('');
    return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' +
      esc('باركودات الفروع') + '</title><style>' + css + '</style></head><body>' +
      '<div class="sheet">' + cells + '</div></body></html>';
  }

  function printHtml(html) {
    var frame = document.getElementById('brePrintFrame');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.id = 'brePrintFrame';
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('tabindex', '-1');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
      document.body.appendChild(frame);
    }
    try {
      var doc = frame.contentWindow.document;
      doc.open();
      doc.write(html);
      doc.close();
    } catch (e) { toast('مش قادر أجهّز الطباعة'); return; }
    setTimeout(function () {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch (e) { toast('المتصفح منع الطباعة'); }
    }, 150);
  }

  function printLabel(code, name) {
    if (typeof window.JsBarcode !== 'function') { toast('مكتبة الباركود مش محمّلة'); return; }
    printHtml(labelHtml(code, name));
  }
  function printAllLabels() { printHtml(sheetHtml()); }

  /* ---------------- طباعة تقرير اليومية (A4) ---------------- */
  /* فروع اليوم المستلمة فعلًا في قسم، بكود واسم من قائمة الفروع */
  function receivedList(day, dept, src) {
    var eff = effectiveMap(day, dept, src);
    var byCode = {};
    appBranches().forEach(function (b) { byCode[b.code] = b; });
    return Object.keys(eff).map(function (c) {
      return byCode[c] || { code: c, name: eff[c].branch_name || '' };
    }).sort(function (a, b) { return Number(a.code) - Number(b.code); });
  }

  /* التسليم للحسابات: مين استلمه القسمين (تم التسليم) ومين التواصل بس (لسه) */
  function handover(day, src) {
    var effT = effectiveMap(day, 'تواصل', src);
    var effH = effectiveMap(day, 'حسابات', src);
    var byCode = {};
    appBranches().forEach(function (b) { byCode[b.code] = b; });
    var delivered = [], pending = [], reverse = [];
    Object.keys(effT).forEach(function (c) {
      var b = byCode[c] || { code: c, name: effT[c].branch_name || '' };
      if (effH[c]) delivered.push(b); else pending.push(b);
    });
    Object.keys(effH).forEach(function (c) {
      if (!effT[c]) reverse.push(byCode[c] || { code: c, name: effH[c].branch_name || '' });
    });
    var byNum = function (a, b) { return Number(a.code) - Number(b.code); };
    return { delivered: delivered.sort(byNum), pending: pending.sort(byNum), reverse: reverse.sort(byNum) };
  }

  function printGrid(list) {
    return '<div class="grid3">' + list.map(function (b) {
      return '<div><b>' + esc(b.code) + '</b><span>' + esc(b.name) + '</span></div>';
    }).join('') + '</div>';
  }

  function reportHtml(day, src, scanSrc) {
    var ui = {};
    try { ui = state.ui || {}; } catch (e) { ui = {}; }
    var appTitle = String(ui.appTitle || 'نظام استلام ومتابعة التحويلات');
    var company = String(ui.companyName || '');
    var who = appUser().name || '';
    var now = new Date();
    var stamp = ymd(now) + ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes());

    var css = [
      '*{box-sizing:border-box;}',
      'html,body{margin:0;padding:0;background:#fff;color:#000;}',
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;}',
      '@page{size:A4;margin:12mm;}',
      'h1{font-size:17px;margin:0 0 2mm;}',
      '.sub{font-size:11px;color:#333;margin-bottom:6mm;display:flex;justify-content:space-between;gap:6mm;flex-wrap:wrap;}',
      '.sub b{font-size:12px;}',
      '.dept{margin-bottom:7mm;}',
      '.dept h2{font-size:14px;margin:0 0 3mm;padding-bottom:1.5mm;border-bottom:1.5px solid #111;break-after:avoid;page-break-after:avoid;}',
      '.hand h2{border-bottom-width:2px;}',
      '.hand{break-before:page;page-break-before:always;}',
      '.hand-head{break-inside:avoid;page-break-inside:avoid;}',
      '.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;margin-bottom:2mm;}',
      '.stat{border:1px solid #999;border-radius:2mm;padding:2mm;text-align:center;}',
      '.stat b{display:block;font-size:15px;line-height:1.3;}',
      '.stat span{font-size:9.5px;color:#333;}',
      'h3{font-size:12px;margin:3.5mm 0 1.5mm;break-after:avoid;page-break-after:avoid;}',
      'h3 span{color:#555;font-weight:600;}',
      '.grid3{columns:3;column-gap:6mm;font-size:10px;}',
      '.grid3 div{break-inside:avoid;page-break-inside:avoid;padding:0.6mm 0;border-bottom:1px dotted #ccc;display:flex;gap:2mm;}',
      '.grid3 b{min-width:11mm;direction:ltr;text-align:right;}',
      'table{width:100%;border-collapse:collapse;font-size:10px;}',
      'th,td{border:1px solid #bbb;padding:1.2mm 2mm;text-align:right;}',
      'th{background:#eee;}',
      'td.c{font-weight:700;direction:ltr;text-align:center;}',
      '.none{font-size:10px;color:#555;margin:0;}',
      '.note{font-size:9.5px;color:#333;margin:2mm 0 0;}',
      '.foot{margin-top:6mm;border-top:1px solid #bbb;padding-top:2mm;font-size:9px;color:#444;display:flex;justify-content:space-between;gap:4mm;flex-wrap:wrap;}'
    ].join('');

    var body = '';
    DEPTS.forEach(function (d) {
      var st = stats(day, d, src, scanSrc);
      var got = receivedList(day, d, src);
      var cancels = deptRows(day, d, src).filter(function (r) { return String(r.kind) === KIND_CANCEL; })
        .sort(function (a, b) { return String(a.received_at) < String(b.received_at) ? -1 : 1; });

      var boxes = [
        [t('عدد الفروع'), st.total], [t('تم الاستلام'), st.received], [t('لم يتم الاستلام'), st.missingCount],
        [t('مكرر'), st.dup], [t('كود غير موجود'), st.unknown], [t('إلغاءات'), st.cancels], [t('عدد المسحات'), st.scans]
      ].map(function (x) {
        return '<div class="stat"><b>' + x[1] + '</b><span>' + esc(x[0]) + '</span></div>';
      }).join('');

      var cancelBlock = cancels.length
        ? '<table><thead><tr><th>' + t('كود الفرع') + '</th><th>' + t('اسم الفرع') + '</th>' +
          '<th>' + t('الموظف') + '</th><th>' + t('وقت الإلغاء') + '</th></tr></thead><tbody>' +
          cancels.map(function (r) {
            return '<tr><td class="c">' + esc(r.branch_code) + '</td><td>' + esc(r.branch_name || '') + '</td>' +
              '<td>' + esc(r.employee_name || '') + '</td><td class="c">' + esc(hhmm(r.received_at)) + '</td></tr>';
          }).join('') + '</tbody></table>'
        : '<p class="none">' + t('مفيش إلغاءات في اليومية دي') + '</p>';

      body += '<section class="dept">' +
        '<h2>' + t('قسم') + ' ' + esc(t(d)) + '</h2>' +
        '<div class="stats">' + boxes + '</div>' +
        '<h3>' + t('تم استلامه') + ' <span>(' + got.length + ')</span></h3>' +
        (got.length ? printGrid(got) : '<p class="none">' + t('مفيش استلام في القسم ده في اليومية دي') + '</p>') +
        '<h3>' + t('لم يتم استلامه') + ' <span>(' + st.missing.length + ')</span></h3>' +
        (st.missing.length ? printGrid(st.missing) : '<p class="none">' + t('كل الفروع تم استلامها في هذا اليوم') + '</p>') +
        '<h3>' + t('إلغاءات') + ' <span>(' + cancels.length + ')</span></h3>' + cancelBlock +
        '</section>';
    });

    var ho = handover(day, src);
    body += '<section class="dept hand">' +
      '<div class="hand-head">' +
      '<h2>' + t('التسليم للحسابات') + '</h2>' +
      '<div class="stats">' +
        '<div class="stat"><b>' + ho.delivered.length + '</b><span>' + t('تم التسليم') + '</span></div>' +
        '<div class="stat"><b>' + ho.pending.length + '</b><span>' + t('لسه عند التواصل') + '</span></div>' +
      '</div></div>' +
      '<h3>' + t('تم التسليم — استلمه القسمين') + ' <span>(' + ho.delivered.length + ')</span></h3>' +
      (ho.delivered.length ? printGrid(ho.delivered) : '<p class="none">' + t('مفيش فرع استلمه القسمين في اليومية دي') + '</p>') +
      '<h3>' + t('لسه — استلمه التواصل ومستني الحسابات') + ' <span>(' + ho.pending.length + ')</span></h3>' +
      (ho.pending.length ? printGrid(ho.pending) : '<p class="none">' + t('مفيش فرع مستني الحسابات') + '</p>') +
      (ho.reverse.length ? '<p class="note">' + t('الحسابات استلمت') + ' ' + ho.reverse.length + ' ' + t('فرع قبل التواصل') + '.</p>' : '') +
      '</section>';

    return '<!DOCTYPE html><html lang="' + (lang() === 'en' ? 'en' : 'ar') + '" dir="' + (lang() === 'en' ? 'ltr' : 'rtl') + '">' +
      '<head><meta charset="utf-8"><title>' + esc(t('تقرير استلام يومية الفروع')) + '</title>' +
      '<style>' + css + '</style></head><body>' +
      '<h1>' + esc(t('تقرير استلام يومية الفروع')) + '</h1>' +
      '<div class="sub"><span>' + esc(company) + '</span>' +
      '<span>' + t('اليومية') + ': <b>' + esc(dayLabel(day)) + '</b></span></div>' +
      body +
      '<div class="foot"><span>' + esc(appTitle) + '</span>' +
      '<span>' + t('الموظف') + ': ' + esc(who || '—') + '</span>' +
      '<span>' + t('وقت الطباعة') + ': ' + esc(stamp) + '</span></div>' +
      '</body></html>';
  }

  function printReport() { printHtml(reportHtml(S.day)); }

  /* ---------------- تقرير استلام الفروع جوه شاشة «التقارير وتاريخ الكود» ---------------- */
  var RPT = { day: '', rows: null, scans: null, loading: false, error: '', active: false };

  /* v199 — قايمة اختيار بدل صف أزرار التقارير الخمسة */
  function ensureReportSelect() {
    var tabs = document.querySelector('#screen-reports .report-tabs');
    if (!tabs) return false;
    tabs.classList.add('bre-hidden');
    if (document.getElementById('breReportSelect')) return true;
    var wrap = document.createElement('div');
    wrap.className = 'bre-scope bre-rptsel';
    wrap.id = 'breReportSelectWrap';
    wrap.innerHTML = '<label for="breReportSelect">' + t('نوع التقرير') + '</label>' +
      '<select id="breReportSelect">' +
      '<option value="r_barcode">' + t('حالة كل باركود') + '</option>' +
      '<option value="r_errors">' + t('أخطاء الفروع') + '</option>' +
      '<option value="r_relations">' + t('تحويلات العلاقات') + '</option>' +
      '<option value="r_exceptions">' + t('الاستثناءات') + '</option>' +
      '<option value="bre">' + t('تقرير استلام الفروع') + '</option>' +
      '</select>';
    tabs.parentNode.insertBefore(wrap, tabs);
    /* العنوان كان «التقارير الأربعة» وبقوا خمسة في قايمة واحدة */
    try {
      var h2 = document.querySelector('#screen-reports .report-heading h2');
      if (h2 && h2.textContent.trim() !== t('التقارير')) h2.textContent = t('التقارير');
    } catch (e) { }
    var sel = wrap.querySelector('select');
    sel.addEventListener('change', function () {
      var v = String(sel.value || '');
      if (v === 'bre') {
        var bt = document.getElementById('breReportTab');
        if (bt) bt.click();
        return;
      }
      var b = document.querySelector('#screen-reports [data-report="' + v + '"]');
      if (b) b.click();
    });
    return true;
  }

  function syncReportSelect() {
    var sel = document.getElementById('breReportSelect');
    if (!sel) return;
    var want = RPT.active ? 'bre' : 'r_barcode';
    if (!RPT.active) {
      var activeBtn = document.querySelector('#screen-reports .tab-btn.active[data-report]');
      if (activeBtn) want = activeBtn.getAttribute('data-report');
    }
    if (sel.value !== want) sel.value = want;
  }

  function ensureReportTab() {
    var tabs = document.querySelector('#screen-reports .report-tabs');
    if (!tabs) return false;
    var existing = document.getElementById('breReportTab');
    if (existing) return true;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab-btn';
    btn.id = 'breReportTab';
    btn.setAttribute('data-bre-tab', '1');
    btn.textContent = t('تقرير استلام الفروع');
    btn.addEventListener('click', function () {
      RPT.active = true;
      Array.prototype.forEach.call(document.querySelectorAll('#screen-reports .report-tabs .tab-btn'), function (b) {
        b.classList.remove('active');
      });
      btn.classList.add('active');
      syncReportSelect();
      renderBreReport();
    });
    /* أي تاب تاني في الشاشة يشيل التحديد من تابتنا (تابتنا مش من تابات البرنامج) */
    tabs.addEventListener('click', function (ev) {
      if (ev.target === btn) return;
      RPT.active = false;
      btn.classList.remove('active');
    }, true);
    tabs.appendChild(btn);
    return true;
  }

  function breReportDay() {
    if (!RPT.day) RPT.day = todayISO();
    return RPT.day;
  }

  async function loadReportDay(day) {
    RPT.loading = true;
    RPT.error = '';
    renderBreReport();
    var sbx = db();
    if (!sbx) {
      RPT.error = 'مفيش اتصال بقاعدة البيانات';
      RPT.loading = false;
      renderBreReport();
      return;
    }
    try {
      var r = await sbx.from(T_RECEIPTS).select('*').eq('receipt_day', day);
      if (r && r.error) throw r.error;
      var s2 = await sbx.from(T_SCANS).select('*').eq('receipt_day', day);
      if (s2 && s2.error) throw s2.error;
      RPT.rows = (r && r.data) || [];
      RPT.scans = (s2 && s2.data) || [];
    } catch (e) {
      RPT.error = dbErrorText(e);
      RPT.rows = [];
      RPT.scans = [];
    }
    RPT.loading = false;
    renderBreReport();
  }

  function renderBreReport() {
    var box = document.getElementById('reportOutputBox');
    if (!box) return;
    var day = breReportDay();
    if (RPT.rows === null) {
      if (!RPT.loading) { loadReportDay(day); return; }
    }
    var smallList = function (arr, empty) {
      if (!arr.length) return '<div class="bre-empty">' + esc(empty) + '</div>';
      return '<div class="bre-missing">' + arr.map(function (b) {
        return '<div class="bre-missing-row"><b>' + esc(b.code) + '</b><div>' + esc(b.name) + '</div></div>';
      }).join('') + '</div>';
    };
    var html = '<div class="bre-scope">';
    html += '<div class="bre-bar" style="margin-bottom:12px;">' +
      '<div class="bre-ctl" style="min-width:190px;"><label for="breRptDay">' + t('اليومية') + '</label>' +
      '<input type="date" id="breRptDay" value="' + esc(day) + '" /></div>' +
      '<div class="bre-actions" style="margin:0;">' +
      '<button type="button" class="btn-primary" data-bre-rpt="print">' + t('طباعة التقرير') + '</button>' +
      '<button type="button" class="btn-light" data-bre-rpt="today">' + t('اليوم') + '</button>' +
      '<button type="button" class="btn-light" data-bre-rpt="refresh">' + t('تحديث') + '</button>' +
      '</div>' +
      '<div class="bre-day-label" style="margin-inline-start:auto;">' + esc(dayLabel(day)) + '</div>' +
      '</div>';
    if (RPT.error) html += '<div class="bre-msg err">' + esc(RPT.error) + '</div>';
    if (RPT.loading) html += '<div class="bre-empty">' + t('بيحمّل') + '…</div>';

    if (RPT.rows) {
      var rows = RPT.rows, scans = RPT.scans || [];
      html += '<div class="bre-rep-grid">' + DEPTS.map(function (d) {
        var st = stats(day, d, rows, scans);
        var got = receivedList(day, d, rows);
        var body = statRow(t('عدد الفروع'), st.total, '') +
          statRow(t('تم استلامه'), got.length, 'hl') +
          statRow(t('إلغاءات'), st.cancels, '') +
          '<div class="bre-missing-head"><span>' + t('لم يتم استلامه') + '</span><span>' + st.missing.length + '</span></div>' +
          smallList(st.missing, t('كل الفروع تم استلامها في هذا اليوم'));
        return '<div class="bre-rep"><div class="bre-rep-head"><span>' + t('قسم') + ' ' + esc(t(d)) + '</span>' +
          '<span>' + esc(dayLabel(day)) + '</span></div>' + body + '</div>';
      }).join('') + '</div>';

      var ho = handover(day, rows);
      html += '<div class="bre-rep" style="margin-top:12px;">' +
        '<div class="bre-rep-head"><span>' + t('التسليم للحسابات') + '</span>' +
        '<span>' + t('تم التسليم') + ': ' + ho.delivered.length + ' · ' + t('لسه عند التواصل') + ': ' + ho.pending.length + '</span></div>' +
        '<div class="bre-missing-head"><span>' + t('تم التسليم — استلمه القسمين') + '</span><span>' + ho.delivered.length + '</span></div>' +
        smallList(ho.delivered, t('مفيش فرع استلمه القسمين في اليومية دي')) +
        '<div class="bre-missing-head"><span>' + t('لسه — استلمه التواصل ومستني الحسابات') + '</span><span>' + ho.pending.length + '</span></div>' +
        smallList(ho.pending, t('مفيش فرع مستني الحسابات')) +
        (ho.reverse.length ? '<div class="bre-note">' + t('الحسابات استلمت') + ' ' + ho.reverse.length + ' ' + t('فرع قبل التواصل') + '.</div>' : '') +
        '</div>';
    }
    html += '</div>';
    box.innerHTML = html;

    var inp = document.getElementById('breRptDay');
    if (inp) {
      inp.addEventListener('change', function () {
        var v = String(inp.value || '');
        if (!v) return;
        RPT.day = v;
        RPT.rows = null;
        loadReportDay(v);
      });
    }
    box.querySelectorAll('[data-bre-rpt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-bre-rpt');
        if (act === 'print') {
          if (RPT.rows) printHtml(reportHtml(breReportDay(), RPT.rows, RPT.scans || []));
          return;
        }
        if (act === 'today') { RPT.day = todayISO(); RPT.rows = null; loadReportDay(RPT.day); return; }
        if (act === 'refresh') { RPT.rows = null; loadReportDay(breReportDay()); return; }
      });
    });
  }

  /* ---------------- التصدير (Excel / CSV) ---------------- */
  var COLS = [
    { title: 'القسم', width: 10 },
    { title: 'تاريخ اليومية', width: 14 },
    { title: 'كود الفرع', width: 11 },
    { title: 'اسم الفرع', width: 34 },
    { title: 'الموظف', width: 20 },
    { title: 'وقت الاستلام', width: 20 },
    { title: 'نوع الحركة', width: 12 },
    { title: 'مرجع السطر الملغي', width: 18 },
    { title: 'ملاحظات', width: 26 }
  ];
  var CSV_HEADER = ['القسم', 'تاريخ اليومية', 'كود الفرع', 'اسم الفرع', 'الموظف', 'وقت الاستلام', 'نوع الحركة', 'مرجع السطر الملغي', 'ملاحظات'];

  function stampText(iso) {
    var d = new Date(iso);
    return ymd(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }
  function serial(y, m, d, hh, mi, ss) {
    return (Date.UTC(y, m - 1, d, hh || 0, mi || 0, ss || 0) - Date.UTC(1899, 11, 30)) / 86400000;
  }
  function daySerial(dayStr) { var p = String(dayStr).split('-').map(Number); return serial(p[0], p[1], p[2], 0, 0, 0); }
  function atSerial(iso) {
    var d = new Date(iso);
    return serial(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
  }
  function withRefRows(rows) {
    var rowNo = {};
    rows.forEach(function (r, i) { rowNo[String(r.id)] = i + 2; });
    return rows.map(function (r) {
      var ref = (String(r.kind) === KIND_CANCEL && r.ref_id != null) ? (rowNo[String(r.ref_id)] || '') : '';
      return {
        dept: r.department, day: String(r.receipt_day).slice(0, 10), code: r.branch_code,
        name: r.branch_name, employee: r.employee_name, at: r.received_at,
        type: r.kind, refRow: ref, note: r.note || ''
      };
    });
  }
  function sortedRows(rows) {
    return rows.slice().sort(function (a, b) {
      var x = String(a.receipt_day) + String(a.received_at);
      var y = String(b.receipt_day) + String(b.received_at);
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }
  function buildWorkbook(rows) {
    var data = withRefRows(rows);
    var aoa = [COLS.map(function (c) { return c.title; })];
    data.forEach(function (r) {
      aoa.push([r.dept || '', r.day || '', String(r.code || ''), r.name || '', r.employee || '',
        r.at || '', r.type || '', '', r.note || '']);
    });
    var ws = window.XLSX.utils.aoa_to_sheet(aoa);
    var RTL = { horizontal: 'right', vertical: 'center', readingOrder: 2 };
    var HEAD = {
      font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' } },
      fill: { patternType: 'solid', fgColor: { rgb: '0F2A42' } },
      alignment: { horizontal: 'center', vertical: 'center', readingOrder: 2 }
    };
    data.forEach(function (r, i) {
      var row = i + 1;
      var aDay = window.XLSX.utils.encode_cell({ r: row, c: 1 });
      ws[aDay] = { t: 'n', v: daySerial(r.day), z: 'yyyy-mm-dd', s: { alignment: RTL } };
      var aAt = window.XLSX.utils.encode_cell({ r: row, c: 5 });
      ws[aAt] = { t: 'n', v: atSerial(r.at), z: 'yyyy-mm-dd hh:mm:ss', s: { alignment: RTL } };
      var aRef = window.XLSX.utils.encode_cell({ r: row, c: 7 });
      ws[aRef] = (r.refRow === '' || r.refRow == null)
        ? { t: 's', v: '', s: { alignment: RTL } }
        : { t: 'n', v: Number(r.refRow), z: '0', s: { alignment: RTL } };
      for (var c = 0; c < COLS.length; c++) {
        var addr = window.XLSX.utils.encode_cell({ r: row, c: c });
        if (!ws[addr]) ws[addr] = { t: 's', v: '' };
        if (c !== 1 && c !== 5 && c !== 7) ws[addr].s = { alignment: RTL };
      }
    });
    COLS.forEach(function (c, i) {
      var addr = window.XLSX.utils.encode_cell({ r: 0, c: i });
      if (!ws[addr]) ws[addr] = { t: 's', v: c.title };
      ws[addr].s = HEAD;
    });
    ws['!cols'] = COLS.map(function (c) { return { wch: c.width }; });
    ws['!rows'] = [{ hpt: 26 }];
    ws['!views'] = [{ rightToLeft: true }];
    var wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, 'السجل');
    wb.Workbook = { Views: [{ RTL: true }] };
    return wb;
  }
  async function exportXlsx(scope) {
    if (!window.XLSX) { toast('مكتبة Excel مش محمّلة'); return; }
    var rows;
    if (scope === 'day') {
      rows = sortedRows(S.rows.filter(function (r) { return String(r.receipt_day) === S.day; }));
      if (!rows.length) { toast('لا يوجد حركة في هذا اليوم'); return; }
      var wb = buildWorkbook(rows);
      var out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      downloadBlob('estlam-' + S.day + '.xlsx', new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      toast('تم تصدير ' + rows.length + ' حركة إلى Excel');
      return;
    }
    var sbx = db();
    if (!sbx) { toast('مفيش اتصال'); return; }
    try {
      var res = await sbx.from(T_RECEIPTS).select('*');
      if (res.error) throw res.error;
      rows = sortedRows(res.data || []);
      if (!rows.length) { toast('السجل فاضي'); return; }
      var wb2 = buildWorkbook(rows);
      var out2 = window.XLSX.write(wb2, { bookType: 'xlsx', type: 'array' });
      downloadBlob('estlam-kol-alsijil.xlsx', new Blob([out2], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      toast('تم تصدير ' + rows.length + ' حركة إلى Excel');
    } catch (e) { toast('التصدير فشل: ' + dbErrorText(e)); }
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCsv() {
    var rows = sortedRows(S.rows.filter(function (r) { return String(r.receipt_day) === S.day; }));
    if (!rows.length) { toast('لا يوجد حركة في هذا اليوم'); return; }
    var data = withRefRows(rows);
    var lines = [CSV_HEADER.join(',')];
    data.forEach(function (r) {
      lines.push([r.dept, r.day, r.code, r.name, r.employee, stampText(r.at), r.type, r.refRow, r.note]
        .map(csvCell).join(','));
    });
    downloadBlob('estlam-' + S.day + '.csv', new Blob(['\ufeff' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    toast('تم تصدير ' + rows.length + ' حركة');
  }

  /* ---------------- ربط الشيت (النسخة التجريبية بس) ---------------- */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function sheetConfig() {
    return { url: String(lsGet('bre:sheetUrl', '') || ''), token: String(lsGet('bre:sheetToken', '') || '') };
  }
  function sheetConfigured(cfg) { return !!(cfg && cfg.url && cfg.token); }
  function syncStatus() {
    var cfg = sheetConfig();
    var box = lsGet('bre:outbox', []) || [];
    if (!sheetConfigured(cfg)) return { state: 'off', pending: box.length, text: t('الشيت: مش مربوط') };
    return {
      state: box.length ? 'pending' : 'ok', pending: box.length,
      text: box.length ? (box.length + ' حركة مستنية الإرسال') : t('الشيت: متصل ✓')
    };
  }
  async function sheetPost(cfg, body) {
    var res = await fetch(cfg.url, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), redirect: 'follow'
    });
    var text = '';
    try { text = await res.text(); } catch (e) { }
    var data = null;
    try { data = JSON.parse(text); } catch (e) { }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    if (!data) throw new Error('رد غير مفهوم من الشيت');
    if (data.ok !== true) throw new Error(data.error || 'الشيت رفض الحركة');
    return data;
  }
  function sheetPayload(r) {
    return {
      id: String(r.id), dept: r.department, day: String(r.receipt_day).slice(0, 10), code: r.branch_code,
      name: r.branch_name, employee: r.employee_name, at: r.received_at, type: r.kind,
      refId: r.ref_id == null ? '' : String(r.ref_id), note: r.note || '', shift: ''
    };
  }
  function sheetEnqueue(row) {
    var box = lsGet('bre:outbox', []) || [];
    if (!box.some(function (x) { return String(x.id) === String(row.id); })) {
      box.push({ id: String(row.id), payload: sheetPayload(row), attempts: 0, lastError: '' });
      lsSet('bre:outbox', box);
    }
  }
  async function sheetFlush() {
    var cfg = sheetConfig();
    var box = lsGet('bre:outbox', []) || [];
    if (!sheetConfigured(cfg)) return { skipped: true, sent: 0, failed: 0, remaining: box.length };
    var sent = 0, failed = 0;
    for (var i = 0; i < box.length; i++) {
      var item = box[i];
      try {
        await sheetPost(cfg, { schema: 1, token: cfg.token, employee: item.payload.employee, row: item.payload });
        box = box.filter(function (x) { return String(x.id) !== String(item.id); });
        lsSet('bre:outbox', box);
        sent++;
      } catch (e) {
        item.attempts = (item.attempts || 0) + 1;
        item.lastError = String((e && e.message) || e);
        lsSet('bre:outbox', box);
        failed++;
      }
    }
    return { sent: sent, failed: failed, remaining: (lsGet('bre:outbox', []) || []).length };
  }
  function sheetSendRow(row) {
    if (MODE !== 'device') return;
    var cfg = sheetConfig();
    if (!sheetConfigured(cfg)) return;
    sheetEnqueue(row);
    sheetFlush().then(function () { if (S.panel === 'sheets') render(); }).catch(function () { });
  }

  /* ---------------- الحركات ---------------- */
  function focusScan() {
    var a = document.activeElement;
    /* ما نسرقش التركيز من خانة تانية في نفس الشاشة */
    if (a && a !== document.body && a.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.id !== 'breScan') return;
    var inp = el('breScan');
    if (inp && a !== inp) { try { inp.focus(); } catch (e) { } }
  }

  async function logScan(kind, code) {
    var u = appUser();
    var row = {
      department: S.dept, receipt_day: S.day, branch_code: String(code || ''),
      kind: kind, employee_id: u.id || null, employee_name: u.name || '',
      at: new Date().toISOString()
    };
    S.scans.push(row);
    var sbx = db();
    if (!sbx) return;
    try { await sbx.from(T_SCANS).insert(row); } catch (e) { /* العدادات مش حرجة */ }
  }

  async function addReceipt(code, branch) {
    var u = appUser();
    var row = {
      department: S.dept, receipt_day: S.day,
      branch_code: String(code), branch_name: branch.name,
      employee_id: u.id || null, employee_name: u.name || '',
      received_at: new Date().toISOString(), kind: KIND_IN
    };
    var sbx = db();
    if (!sbx) return { ok: false, error: 'مفيش اتصال بقاعدة البيانات' };
    try {
      var res = await sbx.from(T_RECEIPTS).insert(row).select('*');
      if (res && res.error) throw res.error;
      var saved = (res && res.data && res.data[0]) || row;
      if (!saved.id) saved.id = uid();
      S.rows.push(saved);
      sheetSendRow(saved);
      return { ok: true, row: saved };
    } catch (e) {
      var txt = dbErrorText(e);
      if (txt === 'مكرر') return { ok: false, duplicate: true };
      return { ok: false, error: txt };
    }
  }

  async function handleScan(raw) {
    var text = String(raw == null ? '' : raw).trim();
    var inp = el('breScan');
    if (inp) inp.value = '';
    if (!text) { focusScan(); return; }
    var cleaned = text.replace(/\s+/g, '');
    var digits = cleaned.replace(/^0+(?=\d)/, '');
    if (!/^\d+$/.test(digits)) {
      S.last = { kind: 'unknown', code: cleaned, note: 'الكود لازم يكون أرقام بس' };
      render(); focusScan(); return;
    }
    var code = digits;
    var branch = findBranch(code);
    if (!branch) {
      await logScan(SCAN_UNKNOWN, code);
      S.last = { kind: 'unknown', code: code, note: 'راجع قائمة الفروع أو أضِف الفرع من لوحة الأدمن' };
      render(); focusScan(); return;
    }
    var eff = effectiveMap(S.day, S.dept);
    if (eff[code]) {
      await logScan(SCAN_DUP, code);
      S.last = {
        kind: 'dup', code: code, name: branch.name,
        prevTime: hhmm(eff[code].received_at), prevEmployee: eff[code].employee_name || '—'
      };
      render(); focusScan(); return;
    }
    if (!can(PERM_ADD)) { toast('مش معاك صلاحية تسجيل الاستلام'); focusScan(); return; }
    var res = await addReceipt(code, branch);
    if (res.duplicate) {
      await logScan(SCAN_DUP, code);
      S.last = { kind: 'dup', code: code, name: branch.name };
    } else if (!res.ok) {
      S.last = { kind: 'unknown', code: code, note: res.error || 'الحفظ فشل' };
    } else {
      S.last = {
        kind: 'ok', code: code, name: branch.name, dept: S.dept,
        at: res.row.received_at, id: res.row.id, employee: res.row.employee_name,
        canCancel: can(PERM_CANCEL)
      };
    }
    render();
    focusScan();
  }

  async function cancelReceipt(id) {
    var row = null;
    for (var i = 0; i < S.rows.length; i++) if (String(S.rows[i].id) === String(id)) { row = S.rows[i]; break; }
    if (!row) return;
    if ((Date.now() - Date.parse(row.received_at)) > CANCEL_MS) {
      toast('مرّ أكثر من 24 ساعة على استلام الفرع ' + row.branch_code);
      return;
    }
    if (!can(PERM_CANCEL)) { toast('مش معاك صلاحية إلغاء الاستلام'); return; }
    var u = appUser();
    var cancelRow = {
      department: row.department, receipt_day: row.receipt_day,
      branch_code: row.branch_code, branch_name: row.branch_name,
      employee_id: u.id || null, employee_name: u.name || '',
      received_at: new Date().toISOString(), kind: KIND_CANCEL,
      ref_id: row.id, note: ''
    };
    var sbx = db();
    if (!sbx) { toast('مفيش اتصال بقاعدة البيانات'); return; }
    try {
      var res = await sbx.from(T_RECEIPTS).insert(cancelRow).select('*');
      if (res && res.error) throw res.error;
      var saved = (res && res.data && res.data[0]) || cancelRow;
      if (!saved.id) saved.id = uid();
      /* في النسخة التجريبية مفيش تريجر، فبنعلّم السطر الأصلي ملغي هنا.
         على الموقع التريجر هو اللي بيكتب cancelled_at في القاعدة. */
      var cancelledAt = new Date().toISOString();
      if (MODE === 'device') {
        try {
          await sbx.from(T_RECEIPTS).update({ cancelled_at: cancelledAt, cancelled_by: u.id || null }).eq('id', row.id);
        } catch (e) { }
      }
      row.cancelled_at = cancelledAt;
      S.rows.push(saved);
      sheetSendRow(saved);
      S.confirmCancel = null;
      if (S.last && String(S.last.id) === String(row.id)) S.last = null;
      toast('تم إلغاء استلام الفرع ' + row.branch_code);
    } catch (e) {
      toast('الإلغاء فشل: ' + dbErrorText(e));
    }
    render();
    focusScan();
  }

  async function setDay(day) {
    S.day = day;
    S.last = null;
    S.confirmCancel = null;
    await loadDay(day);
    focusScan();
  }
  function changeDay(delta) { setDay(addDays(S.day, delta)); toast(dayLabel(S.day)); }

  function openPanel(name) { S.panel = name; S.last = null; render(); }
  function closePanel() { S.panel = null; render(); focusScan(); }

  function openBranchesAdmin() {
    var nav = document.querySelector('.nav-btn[data-nav="admin"]');
    if (!nav) { toast('لوحة الأدمن مش ظاهرة لك'); return; }
    nav.click();
    setTimeout(function () {
      var tab = document.querySelector('[data-admintab="adm_ui"]');
      if (tab) tab.click();
      setTimeout(function () {
        var sel = el('lookupTypeSelect');
        if (sel) { sel.value = 'branch'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
        var host = el('adm_ui');
        if (host) { try { host.scrollIntoView({ block: 'start' }); } catch (e) { } }
        var inp = el('lookupBranchCodeInput');
        if (inp) { try { inp.focus(); } catch (e) { } }
        toast('أضف الفرع هنا (كود + اسم)، وبعدها ارجع لشاشة استلام الفروع');
      }, 150);
    }, 150);
  }

  async function saveSheet() {
    var url = String((el('breSheetUrl') || {}).value || '').trim();
    var token = String((el('breSheetToken') || {}).value || '').trim();
    if (!/^https:\/\/[^\s]+$/i.test(url)) { toast('الرابط لازم يبدأ بـ https://'); return; }
    if (!token) { toast('اكتب التوكن'); return; }
    lsSet('bre:sheetUrl', url);
    lsSet('bre:sheetToken', token);
    try {
      var r = await sheetPost(sheetConfig(), { schema: 1, token: token, ping: true });
      toast('تم الربط ✓ — ' + (r.message || 'تمام'));
    } catch (e) { toast('الرابط اتسجل، لكن الاختبار فشل: ' + ((e && e.message) || e)); }
    render();
  }
  async function sendPending() {
    var r = await sheetFlush();
    if (r.skipped) { toast('مفيش ربط بالشيت'); return; }
    toast(r.failed ? ('اتبعت ' + r.sent + ' وفشل ' + r.failed) : ('اتبعت ' + r.sent + ' حركة ✓'));
    render();
  }
  async function sendDay() {
    var rows = S.rows.filter(function (r) { return String(r.receipt_day) === S.day; });
    if (!rows.length) { toast('مفيش حركة في اليومية دي'); return; }
    rows.forEach(sheetEnqueue);
    var r = await sheetFlush();
    toast('يومية ' + dayLabel(S.day) + ': اتبعت ' + r.sent + ' حركة' + (r.failed ? ('، فشل ' + r.failed) : ''));
    render();
  }

  /* ---------------- الأحداث ---------------- */
  var wired = false;
  function wire() {
    if (wired) return;
    var root = el('breRoot');
    if (!root) return;
    wired = true;

    root.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-bre-act]');
      if (!b) return;
      var act = b.getAttribute('data-bre-act');
      if (act === 'day-up') { changeDay(1); return; }
      if (act === 'day-down') { changeDay(-1); return; }
      if (act === 'refresh') { loadDay(S.day); return; }
      if (act === 'panel-barcodes') { openPanel('barcodes'); return; }
      if (act === 'panel-reports') { openPanel('reports'); return; }
      if (act === 'panel-sheets') { openPanel('sheets'); return; }
      if (act === 'panel-close') { closePanel(); return; }
      if (act === 'add-branch') { openBranchesAdmin(); return; }
      if (act === 'png') { downloadBarcodePng(b.getAttribute('data-code'), b.getAttribute('data-name')); return; }
      if (act === 'print-label') { printLabel(b.getAttribute('data-code'), b.getAttribute('data-name')); return; }
      if (act === 'print-all') { printAllLabels(); return; }
      if (act === 'xlsx-day') { exportXlsx('day'); return; }
      if (act === 'xlsx-all') { exportXlsx('all'); return; }
      if (act === 'print-report') { printReport(); return; }
      if (act === 'csv-day') { exportCsv(); return; }
      if (act === 'sheet-save') { saveSheet(); return; }
      if (act === 'sheet-send') { sendPending(); return; }
      if (act === 'sheet-day') { sendDay(); return; }
      if (act === 'cancel') {
        var id = b.getAttribute('data-id');
        if (String(S.confirmCancel) === String(id)) { cancelReceipt(id); }
        else { S.confirmCancel = id; render(); }
        return;
      }
      if (act === 'cancel-no') { S.confirmCancel = null; render(); return; }
      if (act === 'refresh-branches') { render(); return; }
    });

    root.addEventListener('change', function (ev) {
      var target = ev.target;
      if (!target) return;
      if (target.id === 'breDept') {
        var next = String(target.value);
        if (DEPTS.indexOf(next) === -1) return;
        S.dept = next;
        S.last = null;
        S.confirmCancel = null;
        render();
        focusScan();
        return;
      }
    });

    root.addEventListener('keydown', function (ev) {
      if (!ev.target || ev.target.id !== 'breScan') return;
      if (ev.key === 'Enter') {
        ev.preventDefault();
        handleScan(ev.target.value);
        return;
      }
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        /* الأسهم في خانة المسح بتغيّر اليومية، والكتابة بتفضل في الخانة */
        if (ev.target.value) return;
        ev.preventDefault();
        changeDay(ev.key === 'ArrowUp' ? 1 : -1);
      }
    });

    /* تبديل اللغة في البرنامج: الشاشة تتكتب تاني بلغة الواجهة */
    document.addEventListener('alfa:lang', function () {
      try { render(); } catch (e) { }
    });

    root.addEventListener('input', function (ev) {
      if (!ev.target || ev.target.id !== 'breScan') return;
      var v = ev.target.value.replace(/[^\d]/g, '');
      if (v !== ev.target.value) ev.target.value = v;
    });
  }

  /* ---------------- الشاشة في البرنامج ---------------- */
  function onScreenChange(active) {
    if (active === 'reports') {
      ensureReportSelect();
      ensureReportTab();
      syncReportSelect();
      if (RPT.active) {
        /* بعد ما البرنامج يرسم تقاريره، نرجع نعرض تقريرنا */
        setTimeout(function () { if (RPT.active) renderBreReport(); }, 0);
      }
      return;
    }
    if (active !== SCREEN_KEY) return;
    ensureSection();
    wire();
    if (S.loaded && Date.now() - S.loadedAt > 60000 && !S.loading) {
      /* الشاشة اتفتحت تاني: نقرأ اليوم من جديد في الخلفية (جهاز تاني ممكن يكون سجل) */
      loadDay(S.day, { silent: true });
      return;
    }
    if (!S.loaded && !S.loading) {
      if (db()) loadDay(S.day);
      else {
        S.error = 'مفيش اتصال بقاعدة البيانات';
        render();
        setTimeout(function () { if (db() && !S.loaded && !S.loading) loadDay(S.day); }, 3000);
      }
    } else focusScan();
  }

  function boot() {
    ensureSection();
    ensureReportSelect();
    ensureReportTab();
    wire();
    render();
    try { if (typeof renderAll === 'function') renderAll(); } catch (e) { }
  }

  window.BRE = {
    onScreenChange: onScreenChange,
    open: function () { S.panel = null; render(); },
    reload: function () { return loadDay(S.day); },
    handleScan: handleScan,
    setDay: setDay,
    state: S,
    stats: stats,
    printLabel: printLabel,
    printAllLabels: printAllLabels,
    barcodeSvg: barcodeSvg,
    barcodePng: barcodePng
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
