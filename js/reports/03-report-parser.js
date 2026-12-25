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
