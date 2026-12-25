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

    /* أعداد التقرير لكل (فرع + يوم) — نقدي و آجل، من غير المستثنى */
    const workVolumeCalculations = window.AlfaWorkVolumeCalculations.create({
      parseExcluded: cashParseExcluded, digits: cashDigits,
      today: todayCairoStr, branchOf: workVolumeBranchOf,
      isExcluded: workVolumeIsExcluded, hash: workVolumeHash
    });
    const workVolumeCountsOfReport = workVolumeCalculations.countsOfReport;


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

    /* بيتنادى بعد ما التقرير يتقري — أعداد بس، من غير أي مبلغ */
    async function workVolumeRecordReport(report, fileName) {
      try {
        if (typeof cashExcludedLoad === "function" && !cashExcludedState.loaded) {
          try { await cashExcludedLoad(); } catch (e) {}
        }
        const rows = workVolumeCountsOfReport(report, fileName);
        if (!rows.length) return;
        await workVolumeFlushQueue();
        const ok = await workVolumeSend(rows);
        if (!ok) workVolumeQueuePush(rows);
        workVolumeState.loaded = false;
      } catch (e) {}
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
        const out = await workVolumeRepository.loadRows();
        workVolumeState.rows = out;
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
      return window.AlfaWorkVolumeReportUI.render(
        data, workVolumeBranchOptions(), workVolumeState.branchFilter,
        escapeHtml, reportEmptyHeadline
      );
    }

    /* الجملة اللي بتقول الفترة، أو «مفيش بيانات» لو مفيش فترة */

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.WORK_VOLUME_RPC = WORK_VOLUME_RPC;
  root.WORK_VOLUME_QUEUE_KEY = WORK_VOLUME_QUEUE_KEY;
  root.workVolumeState = workVolumeState;
  root.workVolumeHash = workVolumeHash;
  root.workVolumeIsExcluded = workVolumeIsExcluded;
  root.workVolumeBranchOf = workVolumeBranchOf;
  root.workVolumeCountsOfReport = workVolumeCountsOfReport;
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
