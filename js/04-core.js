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
