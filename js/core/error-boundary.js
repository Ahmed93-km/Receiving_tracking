/* ===== v216 — حدود الأخطاء: كل فشل بيتسجل بمكانه، مش برسالة عامة =====
   الفكرة: نقطة واحدة صغيرة تتلف حول مدخل التنفيذ (زرار، رسم شاشة، نداء
   غير متزامن)، ولو حصل خطأ بتسجّل: الملف، الدالة، الشاشة، الرسالة، السطر،
   وملخص قصير للمدخلات لو آمن. التسجيل بيروح لنفس تقرير الأعطال
   (js/diagnostics.js) اللي بيتبعت زي ما هو، وبانر الشاشة بيسمّي الملف
   والدالة بدل «خطأ أثناء التشغيل» المبهم.
   قاعدة مهمة: الحارس بيتلف حول مداخل التنفيذ بس (زرار، رسم شاشة، نداء
   بين الملفات). الدوال الداخلية اللي بترمي استثناء عن قصد للتحقق (زي
   buildRestorePayload) ما تتلفش، وإلا التحقق بيتحوّل لمرور صامت.
   مفيش أي اعتماد على الشبكة أو القاعدة هنا، والموديول بيتحمّل بدري. */
(function (root) {
  'use strict';

  var FILE = 'error-boundary.js';
  var MAX_KEEP = 60;
  var SECRET_KEY = /pass|pwd|token|secret|auth|credential|cookie|session|jwt|otp|key|pin/i;
  var TOKEN_LIKE = /^[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\./;   /* JWT */
  var recent = [];

  /* ---------- ١) ملخص المدخلات: قصير وآمن ---------- */
  function safeSummary(inputs) {
    var out = {};
    var src = null;
    try { src = (typeof inputs === 'function') ? inputs() : inputs; } catch (e) { return null; }
    if (!src || typeof src !== 'object') return null;
    var keys = Object.keys(src).slice(0, 6);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (SECRET_KEY.test(k)) continue;                 /* ممنوع: كلمة سر أو توكن */
      var v = src[k];
      if (v === null || v === undefined) continue;
      var t = typeof v;
      if (t === 'object') { out[k] = Array.isArray(v) ? '[' + v.length + ']' : '{…}'; continue; }
      var s = String(v).replace(/[\r\n\t]+/g, ' ').slice(0, 60);
      if (TOKEN_LIKE.test(s)) continue;
      out[k] = s;
    }
    return Object.keys(out).length ? out : null;
  }

  /* ---------- ٢) مكان الخطأ من الستاك ---------- */
  function frameOf(err, preferFile) {
    var stack = String((err && err.stack) || '');
    var lines = stack.split('\n');
    var named = null, first = null, inFile = null;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      /* الملف بالاسم بس، ولو الستاك فيه مسار أو URL نشيله */
      var m = /(?:[A-Za-z]+:\/\/[^\s)]*\/)?([A-Za-z0-9_.\-]+\.js)(?::(\d+))(?::(\d+))?/.exec(line);
      if (!m) continue;
      if (m[1] === FILE) continue;                       /* سطور الحدود نفسها مش مكان الخطأ */
      var fn = '';
      var fm = /at\s+(?:async\s+)?([^\s(]+)\s*\(/.exec(line) || /at\s+(?:async\s+)?([^\s(]+)\s*$/.exec(line);
      if (fm) fn = fm[1];
      if (/:\/\//.test(fn) || /^\d+$/.test(fn) || fn.indexOf('<anonymous>') >= 0) fn = '';
      var cand = { file: m[1], line: Number(m[2]) || 0, fn: fn };
      if (!first) first = cand;
      if (fn && !named) named = cand;
      /* الأولوية لسطر جوه ملف المدخل نفسه: ده المكان اللي المستخدم شافه */
      if (preferFile && m[1] === preferFile && (fn || !inFile)) inFile = cand;
      if (preferFile && m[1] === preferFile && fn) return cand;
    }
    return inFile || named || first || { file: '', line: 0, fn: '' };
  }

  /* ---------- ٣) التسجيل ---------- */
  function record(meta, err) {
    meta = meta || {};
    var where = frameOf(err, meta.file);
    /* الشاشة ممكن تيجي دالة بتتقرا وقت الخطأ (الملفات اللي فيها أكتر من شاشة) */
    var screen = meta.screen;
    if (typeof screen === 'function') { try { screen = screen(); } catch (e) { screen = ''; } }
    var entry = {
      /* مكان الخطأ الحقيقي من الستاك أهم من ملف المدخل: لو الفشل جوه ملف تاني
         (دالة في 05-main-app.js اتنادت من ملف مستقل) السجل يقول الملف الصح */
      file: String(where.file || meta.file || 'unknown').slice(0, 60),
      fn: String(meta.fn || where.fn || 'anonymous').slice(0, 60),
      screen: String(screen || '').slice(0, 40),
      line: where.line,
      message: String((err && err.message) || err || 'خطأ غير معروف').slice(0, 200),
      inputs: safeSummary(meta.inputs)
    };
    recent.push({ time: new Date().toISOString(), entry: entry });
    if (recent.length > MAX_KEEP) recent.shift();
    try {
      if (root.AlfaDiagnostics && typeof root.AlfaDiagnostics.report === 'function') {
        entry.ref = root.AlfaDiagnostics.report({
          type: 'runtime',
          stage: entry.file + '.' + entry.fn,
          screen: entry.screen,
          file: entry.file, fn: entry.fn, line: entry.line,
          message: entry.message, inputs: entry.inputs
        }) || '';
      }
    } catch (e) { /* التسجيل ما يمنعش البرنامج */ }
    try { console.warn('[ALFA-BOUNDARY] ' + entry.file + ' · ' + entry.fn + (entry.line ? ' (سطر ' + entry.line + ')' : '') + ' — ' + entry.message, entry.ref || ''); } catch (e) {}
    return entry;
  }

  /* ---------- ٤) التغليف ---------- */
  function wrap(meta, fn) {
    if (typeof fn !== 'function') return fn;
    return function () {
      var out;
      try {
        out = fn.apply(this, arguments);
      } catch (e) {
        record(meta, e);
        return undefined;
      }
      if (out && typeof out.then === 'function' && typeof out.catch === 'function') {
        return out.catch(function (e) { record(meta, e); return undefined; });
      }
      return out;
    };
  }

  /* scope: ملف + شاشة + (اختياري) ملخص المدخلات اللي بيتقرا وقت الخطأ بس */
  function scope(file, screen, inputs) {
    return function (fn) { return wrap({ file: file, screen: screen, inputs: inputs }, fn); };
  }

  /* ---------- ٥) خطاف عام لكل المستمعين (المرحلة اللي بعدها) ----------
     مش بيتفعّل لوحده: install() بتتنادى مرة واحدة لما نوسّع التغطية. */
  function install() {
    if (root.__alfaBoundaryInstalled) return false;
    var proto = root.EventTarget && root.EventTarget.prototype;
    if (!proto || typeof proto.addEventListener !== 'function') return false;
    var original = proto.addEventListener;
    proto.addEventListener = function (type, listener, options) {
      if (typeof listener === 'function' && !listener.__alfaBound) {
        var wrapped = wrap({ screen: '' }, listener);
        wrapped.__alfaBound = true;
        return original.call(this, type, wrapped, options);
      }
      return original.call(this, type, listener, options);
    };
    root.__alfaBoundaryInstalled = true;
    return true;
  }

  root.AlfaBoundary = Object.freeze({
    wrap: wrap,
    scope: scope,
    record: record,
    install: install,
    list: function () { return recent.map(function (r) { return { time: r.time, entry: Object.assign({}, r.entry) }; }); }
  });
})(window);
