/* ===== v216 — شاشة التقارير: العرض والتصدير =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 368–691 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل reports. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('reports-screen.js', 'reports');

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

    window.reportPageNext = function () {
      if (!window.AlfaReportDb) return;
      window.AlfaReportDb.setPage(activeReportTab, window.AlfaReportDb.pageFor(activeReportTab) + 1);
    };
    window.reportPagePrev = function () {
      if (!window.AlfaReportDb) return;
      window.AlfaReportDb.setPage(activeReportTab, window.AlfaReportDb.pageFor(activeReportTab) - 1);
    };
    window.retryReportLoad = function () {
      if (window.AlfaReportDb) window.AlfaReportDb.reload(activeReportTab);
      renderReports();
    };

    function renderReports() {
      /* v212 — تبويب «حجم عمل الفروع» للمدير والمشرف بس */
      const wvAllowed = workVolumeAllowed();
      const wvBtn = document.querySelector('#screen-reports [data-report="r_workvolume"]');
      if (wvBtn) wvBtn.style.display = wvAllowed ? "" : "none";
      if (!wvAllowed && activeReportTab === "r_workvolume") activeReportTab = "r_barcode";
      /* v213 — الخيار في قايمة «نوع التقرير» بيتأكد مع كل رسم: القايمة بتتبني
         أول مرة قبل ما المستخدم يخلص تحميل، فكان الخيار بيغيب للمدير. */
      if (typeof window.alfaEnsureWorkVolumeOption === "function") { try { window.alfaEnsureWorkVolumeOption(); } catch (e) {} }
      /* v213 — مفيش أي قراءة للجدول غير والتقرير مفتوح فعلًا على شاشة التقارير */
      if (activeReportTab === "r_workvolume" && wvAllowed && activeScreen === "reports" && !workVolumeState.loaded && !workVolumeState.loading) workVolumeLoad();
      const summaryEl = document.getElementById("reportPeriodSummary");
      if (summaryEl) {
        summaryEl.textContent = getPeriodLabelText();
      }

      syncReportStatusOptions();
      if (typeof syncReportBranchOptions === "function") syncReportBranchOptions();
      updateReportCodeMonths();
      const scopePill = document.getElementById("reportScopeLabel");
      if (scopePill) scopePill.textContent = myDataScope() === "all" ? "بتشوف: كل البيانات" : "بياناتك بس";
      /* v218 — الأربع تقارير بتسأل القاعدة بالفلتر اللي على الشاشة، والإجمالي
         بييجي من count على نفس الاستعلام مش من طول المصفوفة. */
      const dbReport = Boolean(window.AlfaReportDb && window.AlfaReportDb.isDbReport(activeReportTab));
      if (dbReport) window.AlfaReportDb.ensure(activeReportTab);
      const dbMeta = dbReport ? window.AlfaReportDb.metaFor(activeReportTab) : null;
      const current = getFilteredReportData(activeReportTab);
      const countEl = document.getElementById("reportMatchCount");
      if (countEl) {
        const st = current.stats;
        if (dbMeta && dbMeta.error) {
          countEl.textContent = "تعذر قراءة التقرير من قاعدة البيانات";
        } else if (dbMeta && dbMeta.total !== null) {
          /* matched = الصفوف المعروضة، total = الإجمالي الحقيقي في القاعدة */
          countEl.textContent = `مطابق: ${st.matched.toLocaleString("en-US")} من ${dbMeta.total.toLocaleString("en-US")}`;
        } else {
          const _sl = window.__v202Slice || null;
          const _cap = (_sl && _sl.total !== null && _sl.total > _sl.got)
            ? ` (من إجمالي ${_sl.total.toLocaleString("en-US")} في الفترة)` : "";
          countEl.textContent = `مطابق: ${st.matched} من ${st.base}${_cap}`;
        }
      }

      /* v219 — تنقل بين الصفحات: 300 صفحة أولى مش سقف. نفس الاستعلام ونفس الترتيب،
         والإجمالي من count. */
      let pager = document.getElementById("reportPager");
      if (!pager) {
        pager = document.createElement("div");
        pager.id = "reportPager";
        pager.className = "report-pager";
        pager.style.cssText = "display:none; gap:8px; align-items:center; justify-content:flex-end; margin:6px 0 10px; font-size:12px;";
        const host = document.getElementById("reportMatchCount");
        if (host && host.parentNode) host.parentNode.insertBefore(pager, host.nextSibling);
      }
      if (pager) {
        const pages = dbReport && window.AlfaReportDb ? window.AlfaReportDb.pageCount(activeReportTab) : 1;
        const page = dbReport && window.AlfaReportDb ? window.AlfaReportDb.pageFor(activeReportTab) : 0;
        if (dbReport && dbMeta && !dbMeta.error && pages > 1) {
          pager.style.display = "flex";
          pager.innerHTML =
            `<button type="button" class="btn-light" style="padding:4px 10px;font-size:12px;" data-onclick="reportPagePrev()"${page <= 0 ? " disabled" : ""}>السابق</button>` +
            `<span>صفحة ${(page + 1).toLocaleString("en-US")} من ${pages.toLocaleString("en-US")}</span>` +
            `<button type="button" class="btn-light" style="padding:4px 10px;font-size:12px;" data-onclick="reportPageNext()"${page >= pages - 1 ? " disabled" : ""}>الصفحة اللي بعدها</button>`;
        } else {
          pager.style.display = "none";
          pager.innerHTML = "";
        }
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
        if (dbReport) {
          const dbNote = window.AlfaReportDb.noteText(activeReportTab);
          sliceNote.style.display = dbNote ? "block" : "none";
          sliceNote.style.color = dbMeta && dbMeta.error ? "var(--danger, #b3261e)" : "";
          sliceNote.textContent = dbNote;
        } else {
          const sl = window.__v202Slice || null;
          const show = !!(sl && sl.total !== null && sl.total > sl.got);
          sliceNote.style.display = show ? "block" : "none";
          if (show) sliceNote.textContent = "الشريحة المحمّلة: " + sl.got.toLocaleString("en-US") + " من " + sl.total.toLocaleString("en-US") + " سجل في الفترة دي. اختَر فترة أضيق، والتصدير بيحتوي الشريحة كاملة.";
        }
      }

      const box = document.getElementById("reportOutputBox");
      /* v218 — لو الاستعلام فشل بنقول بصراحة، وما بنعرضش أصفار تبدو كأنها نتيجة */
      if (dbMeta && dbMeta.error) {
        box.innerHTML = `<div class="report-empty" style="text-align:center; padding:24px 12px; line-height:26px;">
          <div style="font-weight:700; color:var(--danger, #b3261e);">تعذر قراءة التقرير من قاعدة البيانات</div>
          <div style="font-size:12px; color:var(--muted); margin-top:6px;">${escapeHtml(dbMeta.error)}</div>
          <div style="margin-top:10px;"><button type="button" class="btn-light" style="padding:5px 12px;font-size:12px;" data-onclick="retryReportLoad()">حاول تاني</button></div>
        </div>`;
        return;
      }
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
        /* v220 — ملخص الفروع من الدالة في القاعدة (سكربت 08) على كل الصفوف
           المطابقة، مش من الصفحة المعروضة. لو الدالة رجعت خطأ بنقول إن الملخص
           مش متاح بدل ما نعرض أرقام ناقصة. */
        const branchSummary = (dbMeta && dbMeta.summary) ? dbMeta.summary : null;
        const summaryError = branchSummary && branchSummary.error ? branchSummary.error : "";
        const summaryRows = branchSummary && !summaryError && Array.isArray(branchSummary.rows) ? branchSummary.rows : [];

        const statusBadge = (e) => e.resolved
          ? '<span class="badge b-green">تم الحل</span>'
          : '<span class="badge b-amber">معلق</span>';
        const rankRowsHtml = summaryRows.length
          ? summaryRows.map((r, idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(r.br_name || "-")}</td><td><span class="badge b-red">${Number(r.br_total || 0).toLocaleString("en-US")}</span></td><td>${Number(r.br_open || 0).toLocaleString("en-US")}</td><td>${Number(r.br_resolved || 0).toLocaleString("en-US")}</td></tr>`).join("")
          : (summaryError ? "" : data.rawItems
              .map(([br, g], idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(br)}</td><td><span class="badge b-red">${g.total}</span></td><td>${g.open}</td><td>${g.resolved}</td></tr>`)
              .join("") || reportEmptyRow(5, data.stats));
        const rankTable = summaryError
          ? `<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:18px 8px; line-height:24px;">
               <div style="font-weight:700; color:var(--danger, #b3261e);">ملخص الفروع مش متاح دلوقتي</div>
               <div style="font-size:12px; color:var(--muted); margin-top:6px;">${escapeHtml(summaryError)}</div>
             </td></tr></tbody></table></div>`
          : `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الترتيب</th><th>الفرع</th><th>عدد الأخطاء</th><th>معلق</th><th>تم الحل</th></tr></thead>
              <tbody>${rankRowsHtml}</tbody>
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
      } else if (activeReportTab === "r_workvolume") {
        const data = getFilteredReportData("r_workvolume");
        if (workVolumeState.loading && !workVolumeState.rows.length) {
          box.innerHTML = `<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:18px 8px;">بيتحمّل تقرير حجم العمل…</td></tr></tbody></table></div>`;
        } else if (workVolumeState.error) {
          box.innerHTML = `<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:18px 8px;">مش قادر أقرا حجم العمل من القاعدة: ${escapeHtml(workVolumeState.error)}</td></tr></tbody></table></div>`;
        } else {
          box.innerHTML = workVolumePanelHtml(data);
        }
      } else if (activeReportTab === "r_exceptions") {
        const data = getFilteredReportData("r_exceptions");
        box.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الفرع</th><th>مانح الاستثناء</th><th>الشروط / الملاحظات</th><th>المراجع</th><th>التاريخ</th></tr></thead>
              <tbody>
                ${
                  data.rawItems
                    .map((x) => `<tr><td>${escapeHtml(x.barcode)}</td><td>${escapeHtml(x.branchName || "-")}</td><td>${escapeHtml(x.grantedBy)}</td><td>${escapeHtml(x.notes || "-")}</td><td>${escapeHtml(x.approvedByName)}</td><td>${escapeHtml(x.approvedAtText)}</td></tr>`)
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



    /* v78 — أقسام التصدير: القسم الأول هو التقرير زي ما هو، وأي قسم إضافي
       بيتبع نفس الفلاتر بالظبط (نفس الصفوف المفلترة)، عشان الأرقام والتفاصيل
       ما يختلفوش في الملف اللي بيطلع. */
    const reportSections = window.AlfaReportData.sections;

    const reportExportEngine = window.AlfaReportExportEngines.create({
      escapeHtml: escapeHtml,
      reportDateAndCodeMonthText: reportDateAndCodeMonthText,
      reportSections: reportSections,
      state: state,
      showToast: showToast,
      addAuditLog: addAuditLog,
      saveState: saveState,
      getPeriodLabelText: getPeriodLabelText,
      nowFormatted: nowFormatted
    });
    const downloadFileBlob = reportExportEngine.downloadFileBlob;
    const formatCsvRow = reportExportEngine.formatCsvRow;
    const buildExcelHtmlTable = reportExportEngine.buildExcelHtmlTable;
    const openPdfPrintView = reportExportEngine.openPdfPrintView;

    /* v218.1 — التصدير والنسخ بياخدوا كل الصفوف المطابقة مش الصفحة المعروضة.
       الصفحات 1000، والسقف 5000. لو صفحة فشلت أو العدد أكبر من السقف، مفيش ملف. */
    async function withFullExport(keys, run) {
      const dbKeys = keys.filter(function (k) { return window.AlfaReportDb && window.AlfaReportDb.isDbReport(k); });
      if (!dbKeys.length) { run(); return; }
      if (window.AlfaReportDb.isBusy()) return;
      window.AlfaReportDb.setBusy(true);
      showToast("جارٍ تجهيز التصدير — بنجيب كل السجلات المطابقة…");
      try {
        const res = await window.AlfaReportDb.fetchAllFor(dbKeys);
        if (res.error) { showToast("تعذر تجهيز التصدير: " + res.error + " — مفيش ملف اتصدّر."); return; }
        if (res.truncated) {
          showToast("السجلات المطابقة أكتر من " + window.AlfaReportDb.EXPORT_CEILING.toLocaleString("en-US") + "، فالتصدير الكامل مش ممكن من هنا. ضيّق الفترة أو استخدم البحث — مفيش ملف اتصدّر.");
          return;
        }
        window.AlfaReportDb.useAll(true);
        run();
      } finally {
        window.AlfaReportDb.useAll(false);
        window.AlfaReportDb.setBusy(false);
      }
    }
    function exportCurrentReportCsv() { return withFullExport([activeReportTab], exportCurrentReportCsvBody); }
    function exportAllReportsCsv() { return withFullExport(workVolumeExportKeys(), exportAllReportsCsvBody); }
    function exportCurrentReportExcel() { return withFullExport([activeReportTab], exportCurrentReportExcelBody); }
    function exportAllReportsExcel() { return withFullExport(workVolumeExportKeys(), exportAllReportsExcelBody); }
    function exportCurrentReportPdf() { return withFullExport([activeReportTab], exportCurrentReportPdfBody); }
    function exportAllReportsPdf() { return withFullExport(workVolumeExportKeys(), exportAllReportsPdfBody); }

    function exportCurrentReportCsvBody() {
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

    function exportAllReportsCsvBody() {
      const keys = workVolumeExportKeys();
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
      addAuditLog("التقارير", "تصدير جميع التقارير CSV", "-", periodText);
      saveState();
      showToast("تم تصدير جميع التقارير بصيغة CSV");
    }


    function exportCurrentReportExcelBody() {
      const data = getFilteredReportData(activeReportTab);
      const html = buildExcelHtmlTable([data]);
      downloadFileBlob(`${activeReportTab}_${buildPeriodSuffixForFile()}.xls`, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
      addAuditLog("التقارير", `تصدير ${data.title} Excel`, "-", getPeriodLabelText());
      saveState();
      showToast("تم تصدير التقرير بصيغة Excel (.xls)");
    }

    function exportAllReportsExcelBody() {
      const datasets = workVolumeExportKeys().map((k) => getFilteredReportData(k));
      const html = buildExcelHtmlTable(datasets);
      downloadFileBlob(`all_reports_${buildPeriodSuffixForFile()}.xls`, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
      addAuditLog("التقارير", "تصدير جميع التقارير Excel", "-", getPeriodLabelText());
      saveState();
      showToast("تم تصدير جميع التقارير بصيغة Excel (.xls)");
    }


    function exportCurrentReportPdfBody() {
      const data = getFilteredReportData(activeReportTab);
      openPdfPrintView([data], data.title);
    }

    function exportAllReportsPdfBody() {
      const datasets = workVolumeExportKeys().map((k) => getFilteredReportData(k));
      openPdfPrintView(datasets, "جميع التقارير");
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

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.reportEmptyHeadline = reportEmptyHeadline;
  root.reportEmptyRow = reportEmptyRow;
  root.renderReports = renderReports;
  root.buildPeriodSuffixForFile = buildPeriodSuffixForFile;
  root.reportSections = reportSections;
  root.reportExportEngine = reportExportEngine;
  root.downloadFileBlob = downloadFileBlob;
  root.formatCsvRow = formatCsvRow;
  root.buildExcelHtmlTable = buildExcelHtmlTable;
  root.openPdfPrintView = openPdfPrintView;
  root.exportCurrentReportCsv = exportCurrentReportCsv;
  root.exportAllReportsCsv = exportAllReportsCsv;
  root.exportCurrentReportExcel = exportCurrentReportExcel;
  root.exportAllReportsExcel = exportAllReportsExcel;
  root.exportCurrentReportPdf = exportCurrentReportPdf;
  root.exportAllReportsPdf = exportAllReportsPdf;
  root.ADMIN_TAB_PERMS = ADMIN_TAB_PERMS;

    /* v216 — شاشة التقارير: اتقسمت من bindEvents زي ما هي، بنفس الترتيب. */
    function bindReportsScreenEvents() {
      const onReportPeriodChange = async function () {
        try { await ensureScreenData(); } catch (e) { console.warn("period load", e); }
        renderReports();
      };
      document.getElementById("reportDateFrom").addEventListener("change", guard(onReportPeriodChange));
      document.getElementById("reportDateTo").addEventListener("change", guard(onReportPeriodChange));
      document.getElementById("reportSearchInput").addEventListener("input", guard(renderReports));
      document.getElementById("reportCodeMonth").addEventListener("change", guard(renderReports));
      document.getElementById("reportShowArchived").addEventListener("change", guard(renderReports));
      document.getElementById("reportStatusFilter").addEventListener("change", guard(renderReports));
      const reportBranchFilter = document.getElementById("reportBranchFilter");
      if (reportBranchFilter) reportBranchFilter.addEventListener("change", guard(renderReports));
      document.querySelectorAll("[data-period]").forEach((btn) => {
        btn.addEventListener("click", guard(() => {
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
        }));
      });
      document.querySelectorAll(".report-export").forEach(menu => {
        menu.addEventListener("toggle", guard(() => {
          if (menu.open) document.querySelectorAll(".report-export[open]").forEach(peer => { if (peer !== menu) peer.open = false; });
        }));
        menu.querySelectorAll("button").forEach(button => button.addEventListener("click", guard(() => { menu.open = false; })));
        menu.addEventListener("keydown", guard(event => {
          if (event.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
        }));
      });
      document.getElementById("btnExportCurrentCsv").addEventListener("click", guard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير CSV")) exportCurrentReportCsv();
      }));
      document.getElementById("btnExportCurrentExcel").addEventListener("click", guard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير Excel")) exportCurrentReportExcel();
      }));
      document.getElementById("btnExportCurrentPdf").addEventListener("click", guard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية الطباعة")) exportCurrentReportPdf();
      }));
      document.getElementById("btnExportAllCsv").addEventListener("click", guard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير CSV")) exportAllReportsCsv();
      }));
      document.getElementById("btnExportAllExcel").addEventListener("click", guard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية تصدير Excel")) exportAllReportsExcel();
      }));
      document.getElementById("btnExportAllPdf").addEventListener("click", guard(() => {
        if (requirePerm("reports.export", "ليس لديك صلاحية الطباعة")) exportAllReportsPdf();
      }));
      document.querySelectorAll("[data-report]").forEach((btn) => {
        btn.addEventListener("click", guard(() => {
          document.querySelectorAll("[data-report]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          activeReportTab = btn.dataset.report;
          renderReports();
        }));
      });
    }

  root.bindReportsScreenEvents = bindReportsScreenEvents;
  })(window);
