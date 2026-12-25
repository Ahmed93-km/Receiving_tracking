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
