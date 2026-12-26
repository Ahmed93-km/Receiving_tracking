/* ===== v216 — تقرير حجم عمل الفروع =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 226–367 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل reports. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('work-volume-report.js', 'reports');
  /* v216 — نفس الاسم اللي 05-main-app.js كان بيعرّفه من AlfaPureUtils قبل النقل */
  const cashDigits = window.AlfaPureUtils.cashDigits;

    /* ============================================================
       v212 — تقرير حجم عمل الفروع (عدد الأكواد من ملفات Work amount).

       الأعداد بتتسجل وقت رفع التقرير في شاشة مراجعة النقدي: لكل فرع،
       عدد أكواد النقدي وعدد أكواد الآجل، وأكواد الشركات المستثناة مش
       داخلة في العد. مفيش مبالغ خالص — أعداد بس.
       نفس الملف مايتحسبش مرتين: بصمة محتوى (فرع + يوم + الأكواد) فريدة
       في الجدول، وإعادة رفع نفس الملف بتترمي عليها وما بتزوّدش العدد.
       ============================================================ */
    const WORK_VOLUME_TABLE = "branch_work_counts";
    const WORK_VOLUME_RPC = "alfa_work_volume_add";
    const WORK_VOLUME_QUEUE_KEY = "alfa_work_volume_queue";
    const WORK_VOLUME_MAX_ROWS = 50000;

    const workVolumeState = {
      rows: [],
      loaded: false,
      loading: false,
      error: "",
      lastNote: "",
      datesMissing: false,
      branchFilter: ""
    };

    const workVolumeHash = window.AlfaPureUtils.workVolumeHash;

    /* شركة الكود من صف التقرير نفسه (نفس قاعدة شاشة المراجعة) */
    function workVolumeIsExcluded(report, code) {
      const info = (report && report.byCode && report.byCode[code]) || {};
      const id = cashDigits(info.payerId || "").replace(/^0+/, "");
      const name = String(info.payer || "").trim();
      if (id && cashState.excluded["id:" + id]) return true;
      if (name && cashState.excluded["name:" + cashNormPayerName(name)]) return true;
      return false;
    }

    function workVolumeBranchOf(code) {
      return String(cashCodeBranchByEngine(code) || "");
    }

    /* v231 — فرع الملف نفسه، بنفس قاعدة البرنامج (cashReportBranchOf):
       بادئة شكل أول كود، وبعدها أرقام الكود، وبعدها اسم الفرع في التقرير،
       وأخيرًا الفرع المختار في شاشة المراجعة. ده بيشتغل بس للكود اللي
       فرعه مش مقروء من أرقامه، بدل ما الكود يتشال من العد كله. */
    function workVolumeReportBranchOf(report) {
      try {
        if (typeof cashReportBranchOf === "function") {
          const got = cashReportBranchOf({ report: report, fileName: (cashState && cashState.fileName) || "" });
          const code = String((got && got.code) || "");
          if (code) return code;
        }
      } catch (e) {}
      if (typeof cashActiveBranch === "function") {
        try {
          const active = String(cashActiveBranch() || "");
          if (active) return active;
        } catch (e) {}
      }
      return "";
    }

    /* v232 — شهر التقرير من فترة الكود (YYMM). القارئ بيبني الشكل
       "72-26-12-0001" لكل سطر، فالفترة بتتقرا من غير أي حساب جديد. */
    function workVolumePeriodOf(code) {
      const info = (cashState && cashState.report && cashState.report.byCode)
        ? cashState.report.byCode[code]
        : null;
      const formatted = String((info && info.formatted) || "");
      const m = formatted.match(/^\d{1,3}-(\d{2})-(\d{2})-/);
      if (!m) return "";
      const month = Number(m[2]);
      if (!(month >= 1 && month <= 12)) return "";
      return "20" + m[1] + "-" + m[2];
    }

    /* أعداد التقرير لكل (فرع + يوم) — نقدي و آجل، من غير المستثنى */
    const workVolumeCalculations = window.AlfaWorkVolumeCalculations.create({
      parseExcluded: cashParseExcluded, digits: cashDigits,
      today: todayCairoStr, branchOf: workVolumeBranchOf,
      isExcluded: workVolumeIsExcluded, hash: workVolumeHash,
      reportBranchOf: workVolumeReportBranchOf,
      periodOf: workVolumePeriodOf
    });
    const workVolumeCountsOfReport = workVolumeCalculations.countsOfReport;
    const workVolumeCountsDetailed = workVolumeCalculations.countsOfReportDetailed;
    const workVolumeMonthText = workVolumeCalculations.monthText;
    const workVolumeDayText = workVolumeCalculations.dayText;


    /* الخدمة والمستودع بيتبنوا مرة واحدة وقت التحميل، وsb بيتعمل بعدهم في boot().
       لو اتبعت sb نفسه هنا بيتحفظ null للأبد والنداء بيفشل من غير صوت،
       فبنبعت غلاف بينفّذ النداء على sb وقت الاستخدام. */
    const workVolumeDb = {
      rpc: function (name, args) { return sb.rpc(name, args); },
      from: function (table) { return sb.from(table); }
    };

    const workVolumeService = window.AlfaWorkVolumeService.create({
      sb: workVolumeDb, rpcName: WORK_VOLUME_RPC, queueKey: WORK_VOLUME_QUEUE_KEY,
      storage: window.localStorage
    });
    const workVolumeQueueRead = workVolumeService.queueRead;
    const workVolumeQueueWrite = workVolumeService.queueWrite;
    const workVolumeQueuePush = workVolumeService.queuePush;
    const workVolumeSend = workVolumeService.send;
    const workVolumeFlushQueue = workVolumeService.flushQueue;

    /* v231 — رسالة قصيرة للمستخدم بعد كل رفع: اتسجل كام صف، لفين، ولا
       ليه ما اتسجلش. قبل كده كل مسارات الفشل كانت بتسكت خالص. */
    function workVolumeRowsSummary(rows) {
      const branches = [];
      const months = [];
      const uploads = [];
      let cash = 0, ajel = 0;
      (rows || []).forEach(function (r) {
        const b = String(r.branch_code || "");
        if (b && branches.indexOf(b) < 0) branches.push(b);
        const m = String(r.report_month || "");
        if (m && months.indexOf(m) < 0) months.push(m);
        const u = String(r.upload_day || "");
        if (u && uploads.indexOf(u) < 0) uploads.push(u);
        cash += Number(r.cash_count || 0);
        ajel += Number(r.ajel_count || 0);
      });
      const branchText = branches.length === 1
        ? ("فرع " + branches[0])
        : (branches.length ? ("فروع " + branches.slice(0, 3).join(" و") + (branches.length > 3 ? " وغيرها" : "")) : "فرع غير معروف");
      months.sort();
      uploads.sort();
      const monthText = months.length
        ? (workVolumeMonthText(months[months.length - 1]) + (months.length > 1 ? " (+" + (months.length - 1) + ")" : ""))
        : "—";
      const uploadText = uploads.length
        ? (workVolumeDayText(uploads[uploads.length - 1]) + (uploads.length > 1 ? " (+" + (uploads.length - 1) + ")" : ""))
        : "—";
      return branchText + " · تقرير " + monthText + " · رفع " + uploadText + " · نقدي " + cash + " · آجل " + ajel;
    }

    function workVolumeRowCountText(n) {
      const num = Number(n || 0);
      if (num === 1) return "صف واحد";
      if (num === 2) return "صفين";
      return num + " صفوف";
    }

    function workVolumeEmptyText(stats) {
      if (!stats || !stats.codes) return "حجم العمل: مفيش أكواد نقدي ولا آجل في الملف ده — مفيش حاجة تتسجل.";
      if (stats.excluded && stats.excluded >= stats.codes) return "حجم العمل: كل أكواد الملف شركات مستثناة — مفيش حاجة تتسجل.";
      if (stats.noBranch) return "حجم العمل: مش قادر أحدد فرع التقرير — الأعداد مااتسجلتش. اختار الفرع في شاشة المراجعة وجرّب تاني.";
      return "حجم العمل: مفيش حاجة تتسجل من الملف ده.";
    }

    function workVolumeNotify(text, kind) {
      const msg = String(text || "").trim();
      if (!msg) return;
      workVolumeState.lastNote = msg;
      try { if (typeof cashSetStatus === "function") cashSetStatus(msg, kind === "bad" ? "bad" : "ok"); } catch (e) {}
      if (kind === "bad") {
        try { if (typeof showToast === "function") showToast(msg); } catch (e) {}
        try { if (typeof showWriteIssue === "function") showWriteIssue("cashreview", msg); } catch (e) {}
      }
      try { if (typeof renderReports === "function") renderReports(); } catch (e) {}
    }

    /* v232 — يوم الرفع الحقيقي: تاريخ الملف نفسه (at) لو معانا، مش النهاردة.
       التقرير المحفوظ لما يترجع بعد يومين ما ياخدش تاريخ غلط، والبصمة
       تفضل ثابتة فالرجوع ما بيكرّرش صف. */
    function workVolumeUploadDayOf(at) {
      const iso = String(at || "");
      if (iso) {
        try {
          if (typeof toCairoDateStr === "function") {
            const day = String(toCairoDateStr(new Date(iso)) || "");
            if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
          }
        } catch (e) {}
        const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return m[1] + "-" + m[2] + "-" + m[3];
      }
      return (typeof todayCairoStr === "function") ? String(todayCairoStr() || "") : "";
    }

    /* v232 — القاعدة بتتفتح في boot()؛ التقرير المحفوظ بيرجع بدري، فالنداء
       كان بيفشل في صمت. بنستنى شوية لحد ما sb يبقى جاهز. */
    async function workVolumeWaitForDb(timeoutMs) {
      const ready = function () {
        try { return typeof sb !== "undefined" && !!sb && typeof sb.rpc === "function"; }
        catch (e) { return false; }
      };
      if (ready()) return true;
      const deadline = Date.now() + (timeoutMs || 20000);
      while (Date.now() < deadline) {
        await new Promise(function (resolve) { setTimeout(resolve, 700); });
        if (ready()) return true;
      }
      return ready();
    }

    /* بيتنادى بعد ما التقرير يتقري — أعداد بس، من غير أي مبلغ.
       options: { at: وقت التقرير الأصلي، quiet: مفيش رسالة لو مافيش جديد } */
    async function workVolumeRecordReport(report, fileName, options) {
      const opts = options || {};
      const quiet = !!opts.quiet;
      try {
        if (typeof cashExcludedLoad === "function" && !cashExcludedState.loaded) {
          try { await cashExcludedLoad(); } catch (e) {}
        }
        const uploadDay = workVolumeUploadDayOf(opts.at);
        const out = workVolumeCountsDetailed(report, fileName, { uploadDay: uploadDay });
        const rows = out.rows;
        const stats = out.stats || {};
        if (!rows.length) {
          if (!quiet) workVolumeNotify(workVolumeEmptyText(stats), "bad");
          return { ok: false, reason: "empty" };
        }
        await workVolumeFlushQueue();
        await workVolumeWaitForDb(20000);
        const res = await workVolumeSend(rows);
        workVolumeState.loaded = false;
        if (!res || !res.ok) {
          workVolumeQueuePush(rows);
          const why = (typeof pgErrorText === "function") ? pgErrorText(res && res.error) : String((res && res.error && res.error.message) || "سبب غير معروف");
          workVolumeNotify("حجم العمل: القاعدة رفضت تسجيل الأعداد (" + why + "). الأعداد محفوظة على الجهاز وهتتحاول لوحدها.", "bad");
          return { ok: false, reason: "refused", error: res && res.error };
        }
        const inserted = (res.inserted === null || res.inserted === undefined) ? null : Number(res.inserted);
        const summary = workVolumeRowsSummary(rows);
        if (inserted === 0) {
          if (!quiet) workVolumeNotify("حجم العمل: الأعداد دي كانت متسجلة قبل كده — مفيش جديد اتضاف (" + summary + ").", "ok");
        } else if (inserted !== null && inserted < rows.length) {
          workVolumeNotify("حجم العمل: اتسجل " + workVolumeRowCountText(inserted) + " من " + rows.length + " (الباقي كان متسجل قبل كده) — " + summary + ".", "ok");
        } else {
          workVolumeNotify("حجم العمل: اتسجل " + workVolumeRowCountText(rows.length) + " في «حجم عمل الفروع» — " + summary + ".", "ok");
        }
        return { ok: true, inserted: inserted, rows: rows };
      } catch (e) {
        const why = (e && e.message) ? e.message : String(e);
        console.error("[ALFA_WORK_VOLUME_RECORD_FAILED]", e);
        workVolumeNotify("حجم العمل: تعذر تسجيل الأعداد — " + why, "bad");
        return { ok: false, reason: "error", error: e };
      }
    }

    function workVolumeExportKeys() {
      return workVolumeAllowed()
        ? ["r_barcode", "r_errors", "r_relations", "r_exceptions", "r_workvolume"]
        : ["r_barcode", "r_errors", "r_relations", "r_exceptions"];
    }

    function workVolumeAllowed() {
      const user = (typeof getCurrentUser === "function") ? getCurrentUser() : null;
      const role = user && user.role;
      return role === "admin" || role === "supervisor";
    }

    const workVolumeRepository = window.AlfaWorkVolumeRepository.create({
      db: workVolumeDb, table: WORK_VOLUME_TABLE, maxRows: WORK_VOLUME_MAX_ROWS
    });

    async function workVolumeLoad(force) {
      if (workVolumeState.loading) return;
      if (workVolumeState.loaded && !force) return;
      workVolumeState.loading = true;
      workVolumeState.error = "";
      try {
        /* v231 — الأعداد اللي فشل إرسالها محفوظة على الجهاز؛ بنحاول نبعتها
           كل ما التقرير يتفتح، مش بس مع رفع جديد. */
        try {
          if (workVolumeQueueRead().length) await workVolumeFlushQueue();
        } catch (e) {}
        const out = await workVolumeRepository.loadRows();
        workVolumeState.rows = (out && out.rows) || [];
        workVolumeState.datesMissing = !!(out && out.legacy);
        workVolumeState.loaded = true;
      } catch (e) {
        const raw = (typeof pgErrorText === "function") ? pgErrorText(e) : String((e && e.message) || e);
        workVolumeState.error = /does not exist|PGRST20[0-9]|42P01|schema cache|not find the table/i.test(raw)
          ? "جدول branch_work_counts مش موجود في القاعدة — شغّل سكربت v212-1 (الجدول) وبعدها أعد تحميل الصفحة. (" + raw + ")"
          : raw;
        workVolumeState.loaded = true;
      } finally {
        workVolumeState.loading = false;
      }
      try { renderReports(); } catch (e) {}
      /* v234 — شاشة تغيّر حجم العمل بتقرا نفس الأعداد، فبتترسم بعد التحميل */
      if (typeof renderWorkVolumeTrend === "function") {
        try { renderWorkVolumeTrend(); } catch (e) {}
      }
    }

    const workVolumeViewModel = window.AlfaWorkVolumeViewModel.create({
      getBranches: function () { return (typeof BRANCHES !== "undefined") ? BRANCHES : []; },
      formatBranch: function (code) { return (typeof formatBranch3 === "function") ? formatBranch3(code) : String(code); }
    });
    const workVolumeBranchName = workVolumeViewModel.branchName;
    const workVolumeBranchLabel = workVolumeViewModel.branchLabel;
    function workVolumeReportRows() { return workVolumeViewModel.reportRows(workVolumeState.rows); }
    const workVolumeAggregate = workVolumeCalculations.aggregate;
    function workVolumeBranchOptions() { return workVolumeViewModel.branchOptions(workVolumeState.rows); }

    window.alfaWorkVolumeAllowed = function () { return workVolumeAllowed(); };

    window.workVolumeSetBranch = function (value) {
      workVolumeState.branchFilter = String(value || "");
      renderReports();
    };

    function workVolumePanelHtml(data) {
      const html = window.AlfaWorkVolumeReportUI.render(
        data, workVolumeBranchOptions(), workVolumeState.branchFilter,
        escapeHtml, reportEmptyHeadline
      );
      const notes = [];
      /* v232 — سكربت 18 لسه ما اتشغّلش: بنقولها صريحة بدل عمودين فاضيين */
      if (workVolumeState.datesMissing) {
        notes.push("سكربت 18 لسه ما اتشغّلش: عمودي «تاريخ التقرير» و«تاريخ الرفع» مش موجودين في القاعدة. "
          + "شغّله وأعد تحميل الصفحة، والأعداد اللي اتسجلت قبل كده هتفضل زي ما هي.");
      }
      const note = String(workVolumeState.lastNote || "");
      if (note) notes.push(note);
      if (!notes.length) return html;
      return notes.map(function (text) {
        return '<p class="wv-note" style="margin:0 0 10px; padding:8px 10px; border-radius:8px; '
          + 'background:var(--surface-2, #f3f6fa); font-size:12px; line-height:1.8;">'
          + escapeHtml(text) + '</p>';
      }).join("") + html;
    }

    /* الجملة اللي بتقول الفترة، أو «مفيش بيانات» لو مفيش فترة */

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.WORK_VOLUME_RPC = WORK_VOLUME_RPC;
  root.WORK_VOLUME_QUEUE_KEY = WORK_VOLUME_QUEUE_KEY;
  root.workVolumeState = workVolumeState;
  root.workVolumeHash = workVolumeHash;
  root.workVolumeIsExcluded = workVolumeIsExcluded;
  root.workVolumeBranchOf = workVolumeBranchOf;
  root.workVolumeReportBranchOf = workVolumeReportBranchOf;
  root.workVolumeCountsOfReport = workVolumeCountsOfReport;
  root.workVolumeCountsDetailed = workVolumeCountsDetailed;
  root.workVolumeQueueRead = workVolumeQueueRead;
  root.workVolumeQueueWrite = workVolumeQueueWrite;
  root.workVolumeQueuePush = workVolumeQueuePush;
  root.workVolumeSend = workVolumeSend;
  root.workVolumeFlushQueue = workVolumeFlushQueue;
  root.workVolumeRecordReport = workVolumeRecordReport;
  root.workVolumeExportKeys = workVolumeExportKeys;
  root.workVolumeAllowed = workVolumeAllowed;
  root.workVolumeLoad = workVolumeLoad;
  root.workVolumeReportRows = workVolumeReportRows;
  root.workVolumeAggregate = workVolumeAggregate;
  root.workVolumePanelHtml = workVolumePanelHtml;
})(window);
