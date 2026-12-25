// Report export engines: CSV row encoding, Excel HTML, PDF print view and browser download.
(function (root) {
  'use strict';
  function create(deps) {
    const { escapeHtml, reportDateAndCodeMonthText, reportSections, state,
      showToast, addAuditLog, saveState, getPeriodLabelText, nowFormatted } = deps;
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

    return { downloadFileBlob, formatCsvRow, buildExcelHtmlTable, openPdfPrintView };
  }
  root.AlfaReportExportEngines = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
