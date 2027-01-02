/* ===== v216 — شاشة التقارير: العرض والتصدير =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 368–691 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل reports. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('reports-screen.js', 'reports');

    /* v264 — تقرير «حالة كل باركود» بقى له مفتاحه: report.barcode_status.
       نفس أسلوب workVolumeAllowed(): من غير المفتاح التبويب بيتخفي
       والتبويب النشط بيتنقل لأول تقرير مسموح. */
    function barcodeStatusAllowed() {
      try { return typeof hasPerm === "function" ? Boolean(hasPerm("report.barcode_status")) : true; }
      catch (e) { return true; }
    }

    /* مفاتيح التصدير الجماعي: نفس قايمة التقارير ناقص اللي المستخدم مش معاه
       مفتاحه — عشان «تصدير كل التقارير» ما يخرّجش تقرير مخفي عنه. */
    function reportExportKeys() {
      const keys = workVolumeExportKeys();
      return barcodeStatusAllowed() ? keys : keys.filter(function (k) { return k !== "r_barcode"; });
    }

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
      /* v235 — جملة قصيرة في الأول، والتفاصيل تحت «ليه؟» عشان الجدول الفاضي
         ما يبقاش صفحة شرح. نفس النصوص ونفس الزراير، عرض بس. */
      const ownLine = "بتشوف سجلاتك إنت بس.";
      const hint = lines.indexOf(ownLine) !== -1 ? ownLine : "";
      const rest = lines.filter(function (l) { return l !== ownLine; });
      const block = (window.AlfaReportUI && typeof window.AlfaReportUI.empty === "function")
        ? window.AlfaReportUI.empty({ title: headline, hint: hint, lines: rest, actions: buttons })
        : `<div style="text-align:center; color:var(--muted); line-height:26px;">
             <div style="font-weight:700; color:var(--text);">${escapeHtml(headline)}</div>
             ${lines.map((l) => `<div style="font-size:12px;">${escapeHtml(l)}</div>`).join("")}
           </div>`;
      return `<tr class="rpt-empty-row"><td class="report-empty" colspan="${colspan}">${block}</td></tr>`;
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

    /* ===== v237 — حالة ابتدائية فاضية (idle) =====
       أول ما تفتح التقارير مفيش أي قراءة ولا رسم ولا تحميل بيانات: سطر
       الفلاتر + جملة واحدة. النتائج بتظهر أول ما المستخدم يبحث أو يختار
       فلتر أو يدوس «عرض». الحالة الفاضية القديمة (بعد بحث ومالقاش) زي ما هي. */
    let reportsIdle = true;
    function reportIdleMessage() {
      if (activeReportTab === "r_workvolume") return "اختار الشهر أو الفترة عشان يظهر تقرير حجم العمل.";
      return "اختار فترة أو ابحث بكود عشان تظهر النتائج.";
    }
    function renderReportsIdle() {
      const box0 = document.getElementById("reportOutputBox");
      if (box0) box0.innerHTML = '<div class="rpt-idle">' + escapeHtml(reportIdleMessage()) + "</div>";
      const countEl0 = document.getElementById("reportMatchCount");
      if (countEl0) countEl0.textContent = "";
      const pager0 = document.getElementById("reportPager");
      if (pager0) { pager0.style.display = "none"; pager0.innerHTML = ""; }
      const note0 = document.getElementById("v202ScopeNote");
      if (note0) note0.style.display = "none";
      const card0 = document.querySelector("#screen-reports .report-main-card");
      if (card0) card0.classList.add("is-idle");
    }

    /* ===== v239 — تفاصيل حالات فرع من تقرير الأخطاء =====
       التقرير تجميعي (عدد / معلق / تم الحل لكل فرع)، والصفوف نفسها بتتفتح
       من صف الفرع: قراءة من القاعدة بنفس فلاتر الشاشة + الفرع، صفحة واحدة
       كل مرة بحجم الترقيم المشترك (٢٠/٥٠/١٠٠)، وزرار رجوع للملخص. */
    const errorDrill = { idx: -1, branch: "", page: 0, rows: [], total: 0, loading: false, error: "", sig: "" };
    let errorBranchList = [];

    function errorDrillSize() {
      return (window.AlfaReportDb && typeof window.AlfaReportDb.pageSize === "function")
        ? (Number(window.AlfaReportDb.pageSize()) || 20) : 20;
    }

    function loadErrorDrill() {
      if (!errorDrill.branch || !window.AlfaReportDb || typeof window.AlfaReportDb.branchCases !== "function") return;
      const wantBranch = errorDrill.branch, wantPage = errorDrill.page;
      errorDrill.loading = true;
      errorDrill.error = "";
      window.AlfaReportDb.branchCases(wantBranch, wantPage).then(function (res) {
        if (errorDrill.branch !== wantBranch || errorDrill.page !== wantPage) return;
        errorDrill.loading = false;
        errorDrill.rows = (res && res.rows) || [];
        errorDrill.total = Number(res && res.total) || 0;
        errorDrill.error = (res && res.error) || "";
        renderReports();
      }, function (error) {
        if (errorDrill.branch !== wantBranch || errorDrill.page !== wantPage) return;
        errorDrill.loading = false;
        errorDrill.error = String(error && error.message || error);
        renderReports();
      });
    }

    function openErrorBranch(idx) {
      const i = Number(idx);
      const name = errorBranchList[i];
      if (!name) return;
      const meta = (window.AlfaReportDb && window.AlfaReportDb.metaFor) ? window.AlfaReportDb.metaFor("r_errors") : null;
      errorDrill.idx = i;
      errorDrill.branch = name;
      errorDrill.page = 0;
      errorDrill.rows = [];
      errorDrill.total = 0;
      errorDrill.error = "";
      errorDrill.sig = meta && meta.sig ? meta.sig : "";
      renderReports();
      loadErrorDrill();
    }

    function closeErrorBranch() {
      errorDrill.idx = -1;
      errorDrill.branch = "";
      errorDrill.page = 0;
      errorDrill.rows = [];
      errorDrill.total = 0;
      errorDrill.loading = false;
      errorDrill.error = "";
      renderReports();
      try {
        const el = document.getElementById("errorBranchDetail");
        if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
      } catch (e) {}
    }

    function errorBranchGo(delta) {
      if (!errorDrill.branch) return;
      const size = errorDrillSize();
      const pages = Math.max(1, Math.ceil(errorDrill.total / size));
      const next = Math.max(0, Math.min(pages - 1, errorDrill.page + Number(delta || 0)));
      if (next === errorDrill.page) return;
      errorDrill.page = next;
      renderReports();
      loadErrorDrill();
    }

    function errorBranchSetSize(value) {
      if (typeof root.reportSetPageSize === "function") root.reportSetPageSize(value);
      if (!errorDrill.branch) return;
      errorDrill.page = 0;
      loadErrorDrill();
    }

    function renderReports() {
      /* v264 — تبويب «حالة كل باركود» بمفتاح report.barcode_status */
      const bsAllowed = barcodeStatusAllowed();
      const bsBtn = document.querySelector('#screen-reports [data-report="r_barcode"]');
      if (bsBtn) bsBtn.style.display = bsAllowed ? "" : "none";
      if (!bsAllowed && activeReportTab === "r_barcode") {
        activeReportTab = "r_errors";
        if (bsBtn) bsBtn.classList.remove("active");
        const errBtn = document.querySelector('#screen-reports [data-report="r_errors"]');
        if (errBtn) errBtn.classList.add("active");
      }
      /* v212 — تبويب «حجم عمل الفروع» للمدير والمشرف بس */
      const wvAllowed = workVolumeAllowed();
      const wvBtn = document.querySelector('#screen-reports [data-report="r_workvolume"]');
      if (wvBtn) wvBtn.style.display = wvAllowed ? "" : "none";
      if (!wvAllowed && activeReportTab === "r_workvolume") activeReportTab = "r_barcode";
      /* v213 — الخيار في قايمة «نوع التقرير» بيتأكد مع كل رسم: القايمة بتتبني
         أول مرة قبل ما المستخدم يخلص تحميل، فكان الخيار بيغيب للمدير. */
      if (typeof window.alfaEnsureWorkVolumeOption === "function") { try { window.alfaEnsureWorkVolumeOption(); } catch (e) {} }
      /* v213 — مفيش أي قراءة للجدول غير والتقرير مفتوح فعلًا على شاشة التقارير */
      if (activeReportTab === "r_workvolume" && wvAllowed && !reportsIdle && activeScreen === "reports" && !workVolumeState.loaded && !workVolumeState.loading) workVolumeLoad();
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
      if (reportsIdle) { renderReportsIdle(); return; }
      const mainCardEl = document.querySelector("#screen-reports .report-main-card");
      if (mainCardEl) mainCardEl.classList.remove("is-idle");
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
        if (dbReport && dbMeta && !dbMeta.error) {
          /* v238 — الصفحة ٢٠ افتراضيًا، والمستخدم بيختار ٢٠/٥٠/١٠٠ */
          const sizes = (window.AlfaReportDb.PAGE_SIZES || [20, 50, 100]);
          const curSize = window.AlfaReportDb.pageSize ? window.AlfaReportDb.pageSize() : 20;
          const sizeSel = '<label class="report-page-size">في الصفحة ' +
            '<select data-onchange="reportSetPageSize(this.value)">' +
            sizes.map(function (n) { return '<option value="' + n + '"' + (n === curSize ? " selected" : "") + ">" + n + "</option>"; }).join("") +
            "</select></label>";
          pager.style.display = "flex";
          pager.innerHTML = sizeSel + (pages > 1
            ? `<button type="button" class="btn-light" style="padding:4px 10px;font-size:12px;" data-onclick="reportPagePrev()"${page <= 0 ? " disabled" : ""}>السابق</button>` +
              `<span>صفحة ${(page + 1).toLocaleString("en-US")} من ${pages.toLocaleString("en-US")}</span>` +
              `<button type="button" class="btn-light" style="padding:4px 10px;font-size:12px;" data-onclick="reportPageNext()"${page >= pages - 1 ? " disabled" : ""}>الصفحة اللي بعدها</button>`
            : `<span>صفحة 1 من 1</span>`);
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
        /* v236 — كروت المؤشرات كلها من أرقام التقرير نفسها، ومفيش سطر تغيّر
           لأن التقرير مفيهوش فترة سابقة محفوظة. */
        const kpiHtml = (window.AlfaReportUI && window.AlfaReportUI.kpis) ? window.AlfaReportUI.kpis([
          { label: "مطابق للفلاتر", value: Number(data.stats.matched || 0).toLocaleString("en-US"),
            sub: "من " + Number(data.stats.base || 0).toLocaleString("en-US") + " قبل الفلترة" },
          { label: "إجمالي السجلات", value: Number(data.stats.base || 0).toLocaleString("en-US"),
            sub: data.stats.ownOnly ? "سجلاتك إنت بس" : "كل السجلات في النطاق" },
          { label: "مستبعد بالأرشفة", value: Number(data.stats.archivedExcluded || 0).toLocaleString("en-US"),
            sub: data.stats.showArchived ? "المؤرشف معروض" : "مش داخل في التقرير" }
        ], (window.AlfaReportUI && window.AlfaReportUI.chartToggle) ? window.AlfaReportUI.chartToggle() : "") : "";
        /* v236 — توزيع الحالات على الصفوف المعروضة بس (مش على كل المطابق) */
        let chartHtml = "";
        try {
          const counts = {};
          (data.rawItems || []).forEach(function (t) {
            const st = STATUS_LABELS[t.status] || { text: t.status };
            counts[st.text] = (counts[st.text] || 0) + 1;
          });
          const chartItems = Object.keys(counts).map(function (k) { return { label: k, total: counts[k] }; })
            .sort(function (a, b) { return b.total - a.total; });
          const svg = chartItems.length && window.AlfaReportChart
            ? window.AlfaReportChart.horizontalBars(chartItems, { title: "توزيع الحالات", labelWidth: 170 })
            : "";
          if (svg && window.AlfaReportUI && window.AlfaReportUI.chartCard) {
            chartHtml = window.AlfaReportUI.chartCard({
              title: "توزيع الحالات",
              caption: "على الصفوف المعروضة (" + (data.rawItems || []).length.toLocaleString("en-US") + ") مش على كل المطابق",
              svg: svg
            });
          }
        } catch (e) { chartHtml = ""; }
        box.innerHTML = kpiHtml + chartHtml + `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>اسم المريض</th><th>الشركة</th><th>الفرع</th><th>السنة / الشهر</th><th>الحالة</th><th>المراجع</th><th>التاريخ</th><th>تاريخ الحياة</th></tr></thead>
              <tbody>
                ${
                  data.rawItems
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

        /* الفلاتر اتغيرت → الحالات المفتوحة بتتقفل (مش نفس النتيجة) */
        const liveSig = dbMeta && dbMeta.sig ? dbMeta.sig : "";
        if (errorDrill.branch && errorDrill.sig && liveSig && errorDrill.sig !== liveSig) {
          errorDrill.idx = -1; errorDrill.branch = ""; errorDrill.page = 0;
          errorDrill.rows = []; errorDrill.total = 0; errorDrill.loading = false; errorDrill.error = "";
        }
        /* v239 — النسب من الدالة 20: اسم الفرع → { rate_total, rate_cash, rate_ajel, vol_total } */
        const rateRows = (dbMeta && dbMeta.rates && !dbMeta.rates.error && Array.isArray(dbMeta.rates.rows))
          ? dbMeta.rates.rows : [];
        const rateError = (dbMeta && dbMeta.rates && dbMeta.rates.error) ? dbMeta.rates.error : "";
        const rateOf = Object.create(null);
        rateRows.forEach(function (r) { rateOf[branchKeyOf(r.br_name) || "-"] = r; });
        const pctCell = function (value, total) {
          if (value === null || value === undefined || !Number(total)) {
            return '<span title="مفيش حجم عمل للفرع في الفترة دي، أو نوع العمل مش متحدد">—</span>';
          }
          const n = Number(value);
          const cls = n >= 10 ? "b-red" : n >= 5 ? "b-amber" : "b-green";
          return '<span class="badge ' + cls + '">' + n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%</span>";
        };
        const statusBadge = (e) => e.resolved
          ? '<span class="badge b-green">تم الحل</span>'
          : '<span class="badge b-amber">معلق</span>';
        /* v239 — كل صف فرع بيفتح حالاته؛ الأسماء في مصفوفة بالترتيب
           عشان زرار الصف يبعت رقم بس (مفيش نص فرع جوه onclick). */
        errorBranchList = summaryRows.length
          ? summaryRows.map((r) => String(r.br_name || "-"))
          : (summaryError ? [] : data.rawItems.map((pair) => String(pair[0] || "-")));
        const casesBtn = (idx) => `<button type="button" class="btn-light" style="padding:3px 10px; font-size:11px;" data-onclick="openErrorBranch(${idx})">الحالات</button>`;
        const rankRowsHtml = summaryRows.length
          ? summaryRows.map((r, idx) => {
              const rt = rateOf[branchKeyOf(r.br_name) || "-"] || null;
              return `<tr><td>${idx + 1}</td><td>${escapeHtml(r.br_name || "-")}</td>`
                + `<td><span class="badge b-red">${Number(r.br_total || 0).toLocaleString("en-US")}</span></td>`
                + `<td>${Number(r.br_open || 0).toLocaleString("en-US")}</td>`
                + `<td>${Number(r.br_resolved || 0).toLocaleString("en-US")}</td>`
                + `<td>${pctCell(rt ? rt.rate_cash : null, rt ? rt.vol_cash : 0)}</td>`
                + `<td>${pctCell(rt ? rt.rate_ajel : null, rt ? rt.vol_ajel : 0)}</td>`
                + `<td>${pctCell(rt ? rt.rate_total : null, rt ? rt.vol_total : 0)}</td>`
                + `<td>${casesBtn(idx)}</td></tr>`;
            }).join("")
          : (summaryError ? "" : data.rawItems
              .map(([br, g], idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(br)}</td><td><span class="badge b-red">${g.total}</span></td><td>${g.open}</td><td>${g.resolved}</td><td>—</td><td>—</td><td>—</td><td>${casesBtn(idx)}</td></tr>`)
              .join("") || reportEmptyRow(9, data.stats));
        const rankTable = summaryError
          ? `<div class="table-wrap"><table><tbody><tr><td class="report-empty" style="text-align:center; padding:18px 8px; line-height:24px;">
               <div style="font-weight:700; color:var(--danger, #b3261e);">ملخص الفروع مش متاح دلوقتي</div>
               <div style="font-size:12px; color:var(--muted); margin-top:6px;">${escapeHtml(summaryError)}</div>
             </td></tr></tbody></table></div>`
          : `
          <div class="table-wrap">
            <table>
              <thead><tr><th>الترتيب</th><th>الفرع</th><th>عدد الأخطاء</th><th>معلق</th><th>تم الحل</th><th title="أخطاء النقدي ÷ حجم العمل النقدي لنفس الفرع ونفس الفترة">نسبة النقدي</th><th title="أخطاء الآجل ÷ حجم العمل الآجل">نسبة الآجل</th><th title="إجمالي الأخطاء ÷ إجمالي حجم العمل">النسبة الإجمالية</th><th>الحالات</th></tr></thead>
              <tbody>${rankRowsHtml}</tbody>
            </table>
          </div>`;
        const detailTable = data.details.length ? `
          <div style="margin-top:14px; font-weight:700; font-size:13px;">تفاصيل الصفحة المعروضة (${Number(data.details.length).toLocaleString("en-US")} صف)</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الفرع</th><th>المريض</th><th>الشركة</th><th>نوع الخطأ</th><th>الحالة</th><th>وقت التسجيل</th><th>وقت الحل</th></tr></thead>
              <tbody>
                ${data.details.map((e) => `<tr><td><strong>${escapeHtml(e.accN)}</strong></td><td>${escapeHtml(e.branch || "-")}</td><td>${escapeHtml(e.patientName || "-")}</td><td>${escapeHtml(e.contract || "-")}</td><td>${escapeHtml(e.mistake || "-")}</td><td>${statusBadge(e)}</td><td>${escapeHtml(e.createdAtText || "-")}</td><td>${escapeHtml(e.resolved ? (formatTimestamp(e.resolvedAt) || "-") : "-")}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>` : "";
        /* v236 — كروت المؤشرات والرسم من أرقام التقرير نفسه: الملخص بتاع
           القاعدة لو موجود (على كل المطابق)، وإلا من الصفوف المعروضة. */
        let errKpis = "";
        let errChart = "";
        try {
          const C = (window.AlfaReportChart && window.AlfaReportChart.colors) || {};
          const fromSummary = summaryRows.length > 0;
          let tTotal = 0, tOpen = 0, tResolved = 0;
          const chartItems = [];
          if (fromSummary) {
            summaryRows.forEach(function (r) {
              const tot = Number(r.br_total || 0), op = Number(r.br_open || 0), re = Number(r.br_resolved || 0);
              tTotal += tot; tOpen += op; tResolved += re;
              chartItems.push({ label: r.br_name || "-", total: tot,
                parts: [{ value: op, color: C.open }, { value: re, color: C.done }] });
            });
          } else {
            (data.rawItems || []).forEach(function (pair) {
              const g = pair[1] || {};
              const tot = Number(g.total || 0), op = Number(g.open || 0), re = Number(g.resolved || 0);
              tTotal += tot; tOpen += op; tResolved += re;
              chartItems.push({ label: pair[0] || "-", total: tot,
                parts: [{ value: op, color: C.open }, { value: re, color: C.done }] });
            });
          }
          const scopeNote = fromSummary ? "على كل الصفوف المطابقة" : "على الصفوف المعروضة";
          if (window.AlfaReportUI && window.AlfaReportUI.kpis) {
            errKpis = window.AlfaReportUI.kpis([
              { label: "إجمالي الأخطاء", value: tTotal.toLocaleString("en-US"), sub: scopeNote },
              { label: "معلقة", value: tOpen.toLocaleString("en-US"), sub: "مستنية حد يحلها" },
              { label: "تم حلها", value: tResolved.toLocaleString("en-US"), sub: "اتقفلت" },
              { label: "فروع فيها أخطاء", value: chartItems.length.toLocaleString("en-US"), sub: "في التقرير ده" }
            ], (window.AlfaReportUI.chartToggle) ? window.AlfaReportUI.chartToggle() : "");
          }
          chartItems.sort(function (a, b) { return b.total - a.total; });
          const top = chartItems.slice(0, 6);
          const svg = top.length && window.AlfaReportChart
            ? window.AlfaReportChart.horizontalBars(top, { title: "أعلى الفروع", labelWidth: 220 })
            : "";
          if (svg && window.AlfaReportUI && window.AlfaReportUI.chartCard) {
            errChart = window.AlfaReportUI.chartCard({
              title: "أعلى 6 فروع — معلق ومحلول",
              caption: scopeNote,
              svg: svg
            });
          }
        } catch (e) { errKpis = ""; errChart = ""; }
        /* v239 — لوحة حالات الفرع اللي اتفتح من صف الملخص
           (الشكل في js/reports/error-branch-detail.js) */
        let drillHtml = "";
        if (errorDrill.branch && window.AlfaErrorBranchDetail) {
          drillHtml = window.AlfaErrorBranchDetail.html({
            branch: errorDrill.branch,
            rows: errorDrill.rows,
            total: errorDrill.total,
            page: errorDrill.page,
            size: errorDrillSize(),
            loading: errorDrill.loading,
            error: errorDrill.error,
            sizes: (window.AlfaReportDb && window.AlfaReportDb.PAGE_SIZES) || [20, 50, 100],
            escape: escapeHtml,
            statusBadge: statusBadge
          });
        }
        let rateNote = "";
        if (rateError) {
          rateNote = '<p class="wv-note" style="margin:8px 0 0; padding:8px 10px; border-radius:8px; background:var(--surface-2, #f3f6fa); font-size:12px; line-height:1.8;">'
            + escapeHtml("النسب مش متاحة دلوقتي: " + rateError) + '</p>';
        } else if (rateRows.length) {
          rateNote = '<p class="wv-note" style="margin:8px 0 0; padding:8px 10px; border-radius:8px; background:var(--surface-2, #f3f6fa); font-size:12px; line-height:1.8;">'
            + escapeHtml("النسب = أخطاء الفرع ÷ حجم عمله في نفس الفترة (الأخطاء بتاريخ التسجيل، والحجم بتاريخ اليومية). "
              + "«—» يعني مفيش حجم عمل للفرع في الفترة أو نوع العمل مش متحدد. برتقالي من ٥٪ وأحمر من ١٠٪.")
            + '</p>';
        }
        box.innerHTML = errKpis + errChart + rankTable + rateNote + drillHtml + detailTable;
      } else if (activeReportTab === "r_relations") {
        const data = getFilteredReportData("r_relations");
        /* v236 — كروت ورسم من صفوف التقرير المعروضة بس */
        let relKpis = "";
        let relChart = "";
        try {
          const C = (window.AlfaReportChart && window.AlfaReportChart.colors) || {};
          const relItems = data.rawItems || [];
          const pendingOf = function (x) { return x.status !== "received_for_sorting"; };
          const pendingCount = relItems.filter(pendingOf).length;
          const recvCount = relItems.length - pendingCount;
          const byBranch = {};
          relItems.forEach(function (x) {
            const key = String(x.branchName || "-");
            const rec = byBranch[key] || (byBranch[key] = { label: key, total: 0, pending: 0, recv: 0 });
            rec.total += 1;
            if (pendingOf(x)) rec.pending += 1; else rec.recv += 1;
          });
          const branchCount = Object.keys(byBranch).length;
          if (window.AlfaReportUI && window.AlfaReportUI.kpis) {
            relKpis = window.AlfaReportUI.kpis([
              { label: "إجمالي السجلات", value: relItems.length.toLocaleString("en-US"), sub: "على الصفوف المعروضة" },
              { label: "معلق علاقات", value: pendingCount.toLocaleString("en-US"), sub: "مستني حل" },
              { label: "تم الاستلام / الفرز", value: recvCount.toLocaleString("en-US"), sub: "خلص" },
              { label: "عدد الفروع", value: branchCount.toLocaleString("en-US"), sub: "في التقرير ده" }
            ], (window.AlfaReportUI.chartToggle) ? window.AlfaReportUI.chartToggle() : "");
          }
          const top = Object.keys(byBranch).map(function (k) { return byBranch[k]; })
            .sort(function (a, b) { return b.total - a.total; }).slice(0, 6)
            .map(function (r) {
              return { label: r.label, total: r.total,
                parts: [{ value: r.pending, color: C.open }, { value: r.recv, color: C.done }] };
            });
          const svg = top.length && window.AlfaReportChart
            ? window.AlfaReportChart.horizontalBars(top, { title: "أعلى الفروع", labelWidth: 220 })
            : "";
          if (svg && window.AlfaReportUI && window.AlfaReportUI.chartCard) {
            relChart = window.AlfaReportUI.chartCard({
              title: "أعلى 6 فروع — معلق ومستلم",
              caption: "على الصفوف المعروضة بس",
              svg: svg
            });
          }
        } catch (e) { relKpis = ""; relChart = ""; }
        box.innerHTML = relKpis + relChart + `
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
          /* v236 — كروت حجم العمل من totals المحسوبة في التقرير نفسه، والرسم
             أعلى 10 فروع بإجمالي الأعداد (نقدي + آجل متراكبين). */
          let kpiHtml = "";
          let chartHtml = "";
          try {
            const totals = data.totals || {};
            if (window.AlfaReportUI && window.AlfaReportUI.kpis) {
              kpiHtml = window.AlfaReportUI.kpis([
                { label: "إجمالي حجم العمل", value: Number(totals.total || 0).toLocaleString("en-US"), sub: "نقدي + آجل" },
                { label: "النقدي", value: Number(totals.cash || 0).toLocaleString("en-US"), sub: "أكواد نقدي" },
                { label: "الآجل", value: Number(totals.ajel || 0).toLocaleString("en-US"), sub: "أكواد آجل" },
                { label: "عدد الفروع", value: Number(totals.branches || 0).toLocaleString("en-US"), sub: "فروع عندها أعداد" }
              ], (window.AlfaReportUI.chartToggle) ? window.AlfaReportUI.chartToggle() : "");
            }
            const top = (data.rawItems || []).slice(0, 6).map(function (g) {
              return {
                label: g.branchName || g.branchCode,
                total: Number(g.total || 0),
                parts: [{ value: Number(g.cash || 0), color: window.AlfaReportChart.colors.cash },
                  { value: Number(g.ajel || 0), color: window.AlfaReportChart.colors.ajel }]
              };
            });
            const svg = top.length && window.AlfaReportChart
              ? window.AlfaReportChart.horizontalBars(top, { title: "أعلى الفروع", labelWidth: 220 })
              : "";
            if (svg && window.AlfaReportUI && window.AlfaReportUI.chartCard) {
              chartHtml = window.AlfaReportUI.chartCard({
                title: "أعلى 6 فروع — نقدي وآجل",
                caption: "الإجمالي " + Number(totals.total || 0).toLocaleString("en-US")
                  + " (نقدي " + Number(totals.cash || 0).toLocaleString("en-US")
                  + " + آجل " + Number(totals.ajel || 0).toLocaleString("en-US") + ")",
                svg: svg
              });
            }
          } catch (e) { kpiHtml = ""; chartHtml = ""; }
          box.innerHTML = kpiHtml + chartHtml + workVolumePanelHtml(data);
        }
      } else if (activeReportTab === "r_exceptions") {
        const data = getFilteredReportData("r_exceptions");
        /* v236 — كروت ورسم من صفوف التقرير المعروضة بس */
        let exKpis = "";
        let exChart = "";
        try {
          const C = (window.AlfaReportChart && window.AlfaReportChart.colors) || {};
          const exItems = data.rawItems || [];
          const byBranch = {};
          const granters = {}, reviewers = {};
          exItems.forEach(function (x) {
            const key = String(x.branchName || "-");
            byBranch[key] = (byBranch[key] || 0) + 1;
            if (x.grantedBy) granters[String(x.grantedBy)] = true;
            if (x.approvedByName) reviewers[String(x.approvedByName)] = true;
          });
          if (window.AlfaReportUI && window.AlfaReportUI.kpis) {
            exKpis = window.AlfaReportUI.kpis([
              { label: "إجمالي الاستثناءات", value: exItems.length.toLocaleString("en-US"), sub: "على الصفوف المعروضة" },
              { label: "عدد الفروع", value: Object.keys(byBranch).length.toLocaleString("en-US"), sub: "في التقرير ده" },
              { label: "مانحي الاستثناء", value: Object.keys(granters).length.toLocaleString("en-US"), sub: "أشخاص مختلفين" },
              { label: "المراجعين", value: Object.keys(reviewers).length.toLocaleString("en-US"), sub: "اعتمدوا الاستثناء" }
            ], (window.AlfaReportUI.chartToggle) ? window.AlfaReportUI.chartToggle() : "");
          }
          const top = Object.keys(byBranch).map(function (k) { return { label: k, total: byBranch[k], parts: [{ value: byBranch[k], color: C.bar }] }; })
            .sort(function (a, b) { return b.total - a.total; }).slice(0, 6);
          const svg = top.length && window.AlfaReportChart
            ? window.AlfaReportChart.horizontalBars(top, { title: "أعلى الفروع", labelWidth: 220 })
            : "";
          if (svg && window.AlfaReportUI && window.AlfaReportUI.chartCard) {
            exChart = window.AlfaReportUI.chartCard({
              title: "أعلى 6 فروع — عدد الاستثناءات",
              caption: "على الصفوف المعروضة بس",
              svg: svg
            });
          }
        } catch (e) { exKpis = ""; exChart = ""; }
        box.innerHTML = exKpis + exChart + `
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

      /* v235 — تذييل التقرير: اسمه والفترة وعدد الصفوف والمستخدم ووقت الرسم */
      try {
        if (box && window.AlfaReportUI && typeof window.AlfaReportUI.footer === "function") {
          const user = (state && state.currentUser && state.currentUser.fullName) || "";
          box.insertAdjacentHTML("beforeend", window.AlfaReportUI.footer({
            title: (current && current.title) || "",
            period: getPeriodLabelText(),
            count: (current && current.stats && current.stats.matched) || 0,
            user: user,
            time: (typeof nowFormatted === "function") ? nowFormatted() : ""
          }));
        }
      } catch (e) { /* التذييل ما يمنعش التقرير */ }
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
       الصفحات 1000، والسقف 20000. لو صفحة فشلت أو العدد أكبر من السقف، مفيش ملف. */
    async function withFullExport(keys, run) {
      const dbKeys = keys.filter(function (k) { return window.AlfaReportDb && window.AlfaReportDb.isDbReport(k); });
      if (!dbKeys.length) { run(); return; }
      if (window.AlfaReportDb.isBusy()) { showToast("فيه تصدير شغّال دلوقتي — استنى ثانية وكرر."); return; }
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
    function exportAllReportsCsv() { return withFullExport(reportExportKeys(), exportAllReportsCsvBody); }
    function exportCurrentReportExcel() { return withFullExport([activeReportTab], exportCurrentReportExcelBody); }
    function exportAllReportsExcel() { return withFullExport(reportExportKeys(), exportAllReportsExcelBody); }
    function exportCurrentReportPdf() { return withFullExport([activeReportTab], exportCurrentReportPdfBody); }
    function exportAllReportsPdf() { return withFullExport(reportExportKeys(), exportAllReportsPdfBody); }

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
      const keys = reportExportKeys();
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


    /* v239 — أخطاء الفروع في إكسل: ورقة «ملخص» بالأعداد، وورقة «الحالات»
       بكل الأكواد المطابقة (الفرع والمراجع في كل سطر). لو مكتبة XLSX مش
       متاحة، التصدير بيرجع لملف HTML .xls بنفس الاتنين. */

    /* v242 — اسم الفرع في تقرير الأخطاء: كان بيتكتب بشكلين
       («زهراء المعادي - كارفور» و«زهراء المعادي - كارفور (081)») فبيظهر
       كأنه فرعين. المفتاح بقى الاسم من غير الكود، والعرض «الاسم (الكود)»
       لما الكود يكون معروف، وإلا الاسم زي ما هو. */
    function branchKeyOf(label) {
      return String(label || "").replace(/\s*\(\s*\d{1,3}\s*\)\s*$/, "").replace(/\s+/g, " ").trim();
    }
    function branchCodeOf(label) {
      const m = String(label || "").match(/\(\s*(\d{1,3})\s*\)\s*$/);
      return m ? m[1] : "";
    }
    function branchLabelOf(label) {
      const key = branchKeyOf(label) || "-";
      const code = branchCodeOf(label);
      return code ? key + " (" + code + ")" : key;
    }
    function mergeBranchSummary(rows) {
      const out = [];
      const at = Object.create(null);
      (rows || []).forEach(function (pair) {
        const name = String((pair && pair[0]) || "-");
        const key = branchKeyOf(name) || "-";
        const g = (pair && pair[1]) || {};
        if (!(key in at)) {
          at[key] = { label: branchLabelOf(name), total: 0, open: 0, resolved: 0 };
          out.push(key);
        }
        const slot = at[key];
        if (!branchCodeOf(slot.label) && branchCodeOf(name)) slot.label = branchLabelOf(name);
        slot.total += Number(g.total || 0);
        slot.open += Number(g.open || 0);
        slot.resolved += Number(g.resolved || 0);
      });
      return out.map(function (k) { return [at[k].label, { total: at[k].total, open: at[k].open, resolved: at[k].resolved }]; });
    }

    function buildErrorsWorkbook(data) {
      const XLSX = window.XLSX;
      if (!XLSX || !XLSX.utils || typeof XLSX.writeFile !== "function") return false;
      const period = reportDateAndCodeMonthText();
      const summary = mergeBranchSummary(data.rawItems || []);
      const cases = data.details || [];
      /* v239 — النسب من الدالة 20 (لو السكربت لسه ما اتشغّلش، الأعمدة بتطلع فاضية) */
      const meta = (window.AlfaReportDb && window.AlfaReportDb.metaFor) ? window.AlfaReportDb.metaFor("r_errors") : null;
      const rateRows = (meta && meta.rates && !meta.rates.error && Array.isArray(meta.rates.rows)) ? meta.rates.rows : [];
      const rateOf = Object.create(null);
      rateRows.forEach(function (r) { rateOf[branchKeyOf(r.br_name) || "-"] = r; });
      const num = function (v) { return (v === null || v === undefined || !Number(v)) ? "—" : Number(v); };
      let tTotal = 0, tOpen = 0, tResolved = 0;
      const sumAoa = [
        ["تقرير أخطاء الفروع — ملخص", period], [],
        ["الترتيب", "الفرع", "عدد الأخطاء", "معلق", "تم الحل", "أخطاء نقدي", "أخطاء آجل", "غير محدد",
          "حجم نقدي", "حجم آجل", "إجمالي الحجم", "نسبة النقدي %", "نسبة الآجل %", "النسبة الإجمالية %"]
      ];
      summary.forEach((pair, i) => {
        const g = pair[1] || {};
        const name = String(pair[0] || "-");
        const rt = rateOf[branchKeyOf(name) || "-"] || null;
        const tot = Number(g.total || 0), op = Number(g.open || 0), re = Number(g.resolved || 0);
        tTotal += tot; tOpen += op; tResolved += re;
        sumAoa.push([
          i + 1, name, tot, op, re,
          rt ? Number(rt.br_cash || 0) : "—",
          rt ? Number(rt.br_ajel || 0) : "—",
          rt ? Number(rt.br_unknown || 0) : "—",
          rt ? Number(rt.vol_cash || 0) : "—",
          rt ? Number(rt.vol_ajel || 0) : "—",
          rt ? Number(rt.vol_total || 0) : "—",
          rt ? num(rt.rate_cash) : "—",
          rt ? num(rt.rate_ajel) : "—",
          rt ? num(rt.rate_total) : "—"
        ]);
      });
      sumAoa.push([]);
      sumAoa.push(["الإجمالي", "", tTotal, tOpen, tResolved, "", "", "", "", "", "", "", "", ""]);
      sumAoa.push([]);
      sumAoa.push(["ملاحظة: النسب = أخطاء الفرع ÷ حجم عمله في نفس الفترة (الأخطاء بتاريخ التسجيل، والحجم بتاريخ اليومية). «—» = مفيش حجم عمل أو نوع العمل غير محدد."]);
      const casesAoa = [
        ["الحالات — كل الأكواد المطابقة", period], [],
        ["الفرع", "الكود", "المريض", "الشركة", "نوع الخطأ", "نوع العمل", "الحالة", "وقت التسجيل", "المراجع"]
      ];
      cases.forEach((e) => {
        casesAoa.push([
          branchLabelOf(e.branch),
          e.accN || "",
          e.patientName || "-",
          e.contract || "-",
          e.mistake || "-",
          e.workType === "cash" ? "نقدي" : e.workType === "ajel" ? "آجل" : "غير محدد",
          e.resolved ? "تم الحل" : "معلق",
          e.createdAtText || "-",
          e.createdByName || "-"
        ]);
      });
      const wb = XLSX.utils.book_new();
      const ws1 = XLSX.utils.aoa_to_sheet(sumAoa);
      ws1["!cols"] = [{ wch: 8 }, { wch: 32 }, { wch: 12 }, { wch: 9 }, { wch: 9 }, { wch: 11 }, { wch: 11 }, { wch: 11 },
        { wch: 11 }, { wch: 11 }, { wch: 12 }, { wch: 13 }, { wch: 13 }, { wch: 15 }];
      const ws2 = XLSX.utils.aoa_to_sheet(casesAoa);
      ws2["!cols"] = [{ wch: 30 }, { wch: 16 }, { wch: 24 }, { wch: 22 }, { wch: 18 }, { wch: 12 }, { wch: 10 }, { wch: 18 }, { wch: 18 }];
      try { ws1["!views"] = [{ RTL: true }]; ws2["!views"] = [{ RTL: true }]; } catch (e) {}
      XLSX.utils.book_append_sheet(wb, ws1, "ملخص");
      XLSX.utils.book_append_sheet(wb, ws2, "الحالات");
      XLSX.writeFile(wb, `r_errors_${buildPeriodSuffixForFile()}.xlsx`, { bookType: "xlsx" });
      return { total: tTotal, cases: cases.length };
    }

    function exportCurrentReportExcelBody() {
      const data = getFilteredReportData(activeReportTab);
      if (activeReportTab === "r_errors") {
        let made = false;
        try { made = buildErrorsWorkbook(data); } catch (error) { made = false; }
        if (made) {
          addAuditLog("التقارير", `تصدير ${data.title} Excel (ملخص + حالات)`, "-", getPeriodLabelText());
          saveState();
          showToast("تم تصدير التقرير: ورقة «ملخص» وورقة «حالات» (" + made.cases.toLocaleString("en-US") + " حالة)");
          return;
        }
      }
      const html = buildExcelHtmlTable([data]);
      downloadFileBlob(`${activeReportTab}_${buildPeriodSuffixForFile()}.xls`, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
      addAuditLog("التقارير", `تصدير ${data.title} Excel`, "-", getPeriodLabelText());
      saveState();
      showToast("تم تصدير التقرير بصيغة Excel (.xls)");
    }

    function exportAllReportsExcelBody() {
      const datasets = reportExportKeys().map((k) => getFilteredReportData(k));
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
      const datasets = reportExportKeys().map((k) => getFilteredReportData(k));
      openPdfPrintView(datasets, "جميع التقارير");
    }

    /* v239 — طباعة حالات الفرع المفتوح: كل حالات الفرع المطابقة للفلاتر
       (مش الصفحة المعروضة)، بسقف التصدير نفسه. */
    async function printErrorBranchCases() {
      const branch = String(errorDrill.branch || "");
      if (!branch) return;
      if (typeof requirePerm === "function" && !requirePerm("reports.export", "ليس لديك صلاحية الطباعة")) return;
      if (!window.AlfaReportDb || typeof window.AlfaReportDb.branchCasesAll !== "function") return;
      if (window.AlfaReportDb.isBusy()) { showToast("فيه تصدير شغّال دلوقتي — استنى ثانية وكرر."); return; }
      window.AlfaReportDb.setBusy(true);
      showToast("بنجهّز كل حالات الفرع للطباعة…");
      try {
        const res = await window.AlfaReportDb.branchCasesAll(branch);
        if (res.error) { showToast("تعذر تجهيز الطباعة: " + res.error + " — مفيش ملف اتصدّر."); return; }
        if (res.truncated) {
          showToast("حالات الفرع أكتر من " + window.AlfaReportDb.EXPORT_CEILING.toLocaleString("en-US") + "، ضيّق الفترة الأول — مفيش ملف اتصدّر.");
          return;
        }
        const rows = res.rows || [];
        if (!rows.length) { showToast("مفيش حالات للفرع ده بالفلاتر الحالية."); return; }
        const ds = {
          title: "حالات فرع «" + branch + "»",
          headers: ["الكود", "المريض", "الشركة", "نوع الخطأ", "نوع العمل", "الحالة", "وقت التسجيل", "المراجع"],
          rows: rows.map(function (e) {
            return [
              e.accN || "-",
              e.patientName || "-",
              e.contract || "-",
              e.mistake || "-",
              e.workType === "cash" ? "نقدي" : e.workType === "ajel" ? "آجل" : "غير محدد",
              e.resolved ? "تم الحل" : "معلق",
              e.createdAtText || "-",
              e.createdByName || "-"
            ];
          }),
          rawItems: rows,
          stats: {}
        };
        openPdfPrintView([ds], "حالات فرع «" + branch + "»");
      } finally {
        window.AlfaReportDb.setBusy(false);
      }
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
  /* v237 — «عرض» بيحوّل من الحالة الابتدائية لنتائج */
  root.reportShowResults = function () {
    reportsIdle = false;
    /* v237 — لو المستخدم دوس «عرض» من غير ما يختار حاجة، الفترة الافتراضية
       الشهر الحالي بدل سحب كل التاريخ */
    try {
      const f = document.getElementById("reportDateFrom");
      const t = document.getElementById("reportDateTo");
      const statusEl = document.getElementById("reportStatusFilter");
      const searchEl = document.getElementById("reportSearchInput");
      const monthEl = document.getElementById("reportCodeMonth");
      const nothingChosen = !(f && f.value) && !(t && t.value)
        && !(statusEl && statusEl.value) && !(searchEl && String(searchEl.value || "").trim())
        && !(monthEl && monthEl.value);
      if (nothingChosen && typeof firstDayOfCairoMonthStr === "function" && typeof todayCairoStr === "function") {
        if (f) f.value = firstDayOfCairoMonthStr();
        if (t) t.value = todayCairoStr();
      }
    } catch (e) {}
    try {
      if (typeof ensureScreenData === "function") { ensureScreenData().then(renderReports, renderReports); return; }
    } catch (e) {}
    renderReports();
  };
  root.reportIsIdle = function () { return reportsIdle; };
  /* v238 — تغيير عدد الصفوف في الصفحة (٢٠ / ٥٠ / ١٠٠) */
  /* v239 — تفاصيل حالات الفرع من تقرير الأخطاء */
  root.openErrorBranch = openErrorBranch;
  root.closeErrorBranch = closeErrorBranch;
  root.errorBranchGo = errorBranchGo;
  root.errorBranchSetSize = errorBranchSetSize;
  root.reportSetPageSize = function (value) {
    if (!window.AlfaReportDb || typeof window.AlfaReportDb.setPageSize !== "function") return;
    window.AlfaReportDb.setPageSize(value);
    try {
      if (window.AlfaReportDb.isDbReport(activeReportTab)) window.AlfaReportDb.ensure(activeReportTab);
    } catch (e) {}
    renderReports();
  };
  /* v237 — «فلاتر متقدمة»: بتفتح وتقفل باقي الفلاتر (شهور الكود، المؤرشف،
     اختصارات الفترة). القيم محفوظة زي ما هي سواء القايمة مفتوحة أو مقفولة. */
  root.toggleReportAdvanced = function () {
    const panel = document.getElementById("reportAdvanced");
    const btn = document.getElementById("reportAdvancedBtn");
    if (!panel) return;
    const willOpen = panel.hasAttribute("hidden");
    if (willOpen) panel.removeAttribute("hidden");
    else panel.setAttribute("hidden", "");
    if (btn) {
      btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
      btn.textContent = willOpen ? "فلاتر أقل" : "فلاتر متقدمة";
    }
  };
  root.buildPeriodSuffixForFile = buildPeriodSuffixForFile;
  root.reportSections = reportSections;
  root.reportExportEngine = reportExportEngine;
  root.downloadFileBlob = downloadFileBlob;
  root.formatCsvRow = formatCsvRow;
  root.buildExcelHtmlTable = buildExcelHtmlTable;
  root.printErrorBranchCases = printErrorBranchCases;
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
      /* v237 — أي فلتر أو بحث بيعتبر طلب المستخدم: بيطفّي الـidle وبيحمّل
         اللي التقرير محتاجه وقتها بس */
      const reportFilterAction = async function () {
        reportsIdle = false;
        /* v237 — تحميل كتلة التحويلات بقى بس لما تكون فيه فترة محددة.
           من غير فترة، التقارير بتقرا من القاعدة بصفحة واحدة وقت الطلب. */
        try {
          const f = document.getElementById("reportDateFrom");
          const t = document.getElementById("reportDateTo");
          const hasRange = Boolean((f && f.value) || (t && t.value));
          if (hasRange) await ensureScreenData();
        } catch (e) { console.warn("report load", e); }
        renderReports();
      };
      const onReportPeriodChange = reportFilterAction;
      document.getElementById("reportDateFrom").addEventListener("change", guard(onReportPeriodChange));
      document.getElementById("reportDateTo").addEventListener("change", guard(onReportPeriodChange));
      document.getElementById("reportSearchInput").addEventListener("input", guard(reportFilterAction));
      document.getElementById("reportCodeMonth").addEventListener("change", guard(reportFilterAction));
      document.getElementById("reportShowArchived").addEventListener("change", guard(reportFilterAction));
      document.getElementById("reportStatusFilter").addEventListener("change", guard(reportFilterAction));
      const reportBranchFilter = document.getElementById("reportBranchFilter");
      if (reportBranchFilter) reportBranchFilter.addEventListener("change", guard(reportFilterAction));
      document.querySelectorAll("[data-period]").forEach((btn) => {
        btn.addEventListener("click", guard(() => {
          reportsIdle = false;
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
          if (btn.dataset.report === "r_barcode" && !barcodeStatusAllowed()) {
            if (typeof showToast === "function") showToast("ليس لديك صلاحية تقرير حالة الكود");
            return;
          }
          document.querySelectorAll("[data-report]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          activeReportTab = btn.dataset.report;
          renderReports();
        }));
      });
    }

  /* v239 — Ctrl+P / Cmd+P على شاشة التقارير: بدل طباعة الشاشة (الصفحة المعروضة)،
     بنفتح نافذة الطباعة الكاملة اللي فيها كل الصفوف المطابقة بكل الأقسام. */
  document.addEventListener("keydown", function (event) {
    const isPrint = (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey
      && String(event.key || "").toLowerCase() === "p";
    if (!isPrint) return;
    if (typeof activeScreen === "undefined" || activeScreen !== "reports") return;
    event.preventDefault();
    if (typeof requirePerm === "function" && !requirePerm("reports.export", "ليس لديك صلاحية الطباعة")) return;
    exportCurrentReportPdf();
  });

  root.bindReportsScreenEvents = bindReportsScreenEvents;
  })(window);
