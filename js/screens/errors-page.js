/* ===== v216 — صفحة إدارة الأخطاء وقاعدة التعديل وتحديد النسخ =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 1467–1883 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل errors. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('errors-page.js', 'errors');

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

    /* v260 — قبل تسجيل خطأ جديد: لو الكود عليه خطأ مفتوح في القاعدة، منعرض
       نافذة فيها تفاصيل الخطأ الموجود وزرارين: تعديل الموجود، أو إلغاء.
       قبل كده كل مصدر كان بيسجّل سطره من غير ما يسأل القاعدة، فالكود الواحد
       كان بياخد سطرين. */
    async function openErrorForCode(code) {
      const key = String(code || "").trim();
      if (!key) return null;
      const local = (state.errors || []).find(function (e) {
        return e && !e.archived && !e.resolved && String(e.accN) === key;
      });
      if (local) return local;
      try {
        const res = await sb.from("transfer_errors").select("*")
          .eq("acc_n", key).eq("is_resolved", false).eq("is_archived", false)
          .order("created_at", { ascending: false }).limit(1);
        if (res && res.error) return null;
        const raw = res && res.data && res.data[0];
        if (!raw) return null;
        return (typeof window.mapErrorRow === "function") ? window.mapErrorRow(raw) : null;
      } catch (e) { return null; }
    }

    function duplicateErrorDialog(existing) {
      const old = document.getElementById("dupErrorModal");
      if (old && old.parentNode) old.parentNode.removeChild(old);
      const wrap = document.createElement("div");
      wrap.id = "dupErrorModal";
      wrap.setAttribute("style", "position:fixed;inset:0;background:rgba(15,23,42,.65);display:flex;align-items:center;justify-content:center;padding:16px;z-index:300;");
      const rows = [
        ["الكود", existing.accN || "-"],
        ["نوع الخطأ", existing.mistake || "-"],
        ["المطلوب / ملاحظات", existing.notes || "-"],
        ["الفرع", existing.branch || "-"],
        ["اسم المريض", existing.patientName || "-"],
        ["الشركة", existing.contract || "-"],
        ["التاريخ", existing.createdAtText || "-"],
        ["سجّله", existing.createdByName || "-"]
      ];
      wrap.innerHTML = '<div style="width:100%;max-width:520px;background:var(--card,#fff);border:1px solid var(--border,#d1d5db);border-radius:14px;padding:20px;max-height:88vh;overflow:auto;">'
        + '<div style="font-weight:700;margin-bottom:10px;">الكود ده متسجل عليه خطأ مفتوح بالفعل</div>'
        + rows.map(function (r) {
            return '<div style="display:flex;gap:10px;padding:4px 0;font-size:13px;"><span style="color:var(--muted,#6b7280);min-width:120px;">'
              + escapeHtml(r[0]) + '</span><span style="font-weight:600;">' + escapeHtml(String(r[1])) + '</span></div>';
          }).join("")
        + '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px;">'
        + '<button type="button" class="btn-primary" id="dupErrorEdit" style="padding:6px 12px;font-size:12px;">تعديل الخطأ الموجود</button>'
        + '<button type="button" class="btn-light" id="dupErrorCancel" style="padding:6px 12px;font-size:12px;">إلغاء</button>'
        + '</div></div>';
      document.body.appendChild(wrap);
      const close = function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
      wrap.querySelector("#dupErrorCancel").addEventListener("click", close);
      wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
      wrap.querySelector("#dupErrorEdit").addEventListener("click", function () {
        close();
        if (!(state.errors || []).some(function (x) { return sameId(x.id, existing.id); })) state.errors.unshift(existing);
        if (typeof window.editErrorPrompt === "function") window.editErrorPrompt(existing.id);
        else showToast("افتح السجل من الشيت وعدّله");
      });
    }

    /* v259 — السجل اللي اتحل النهاردة يفضل قابل للتعديل باقي اليوم (طلب أحمد
       31/12). قبل كده كان بيتقفل في نفس لحظة «تم الحل»، فأي تصحيح بعدها كان
       مستحيل. اليوم اللي بعده يقفل زي الأول. */
    function errorResolvedToday(err) {
      if (!err || err.resolved !== true || err.archived === true) return false;
      const when = err.resolvedAt || "";
      if (!when) return false;
      try {
        if (typeof toCairoDateStr === "function" && typeof todayCairoStr === "function") {
          return toCairoDateStr(when) === todayCairoStr();
        }
      } catch (e) {}
      return false;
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
      if (!err || err.archived === true) return false;
      if (!err.resolved) return canEditSameDay(err.createdAt, err.createdBy) || canEditOpenError(err);
      /* v259 — متحل النهاردة: يتعدل باقي اليوم لصاحب الصلاحية */
      return errorResolvedToday(err) &&
        (isActiveAdmin() || hasPerm("transfer.resolve_pending") || hasPerm("errors.edit"));
    }

    function renderErrorsTable() {
      const { rows: allErrRows } = getFilteredErrorsForSelectedBranch();
      /* v238 — ترقيم: ٢٠ صف في الصفحة افتراضيًا (٢٠/٥٠/١٠٠) */
      const pgErrors = (window.AlfaPager && typeof window.AlfaPager.slice === "function")
        ? window.AlfaPager.slice("errors", allErrRows) : null;
      const rows = pgErrors ? pgErrors.rows : allErrRows;
      if (pgErrors) { try { window.AlfaPager.mount("errors", document.getElementById("errorsTableBody"), pgErrors); } catch (e) {} }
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
          `<td>${escapeHtml(e.patientName)}</td><td>${escapeHtml(e.contract)}</td><td>${escapeHtml(e.mistake)}${e.workType === "cash" ? ' <span class="badge b-blue" style="font-size:10px;">نقدي</span>' : e.workType === "ajel" ? ' <span class="badge b-purple" style="font-size:10px;">آجل</span>' : ""}</td>` +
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
      document.querySelectorAll("#errorsTableBody [data-error-archive]").forEach(b => b.addEventListener("click", guard(() => archiveRecord("error", b.dataset.errorArchive))));
      /* v101 — ربط عمود التحديد بعد كل رسم: علامة السطر، وعلامة العنوان اللي
         بتحدد أو تشيل تحديد كل السطور الظاهرة. مفيش تخزين: الرسم الجديد بيبدأ
         والكل متحدد، فأي فلتر أو بحث بيرجّع السطور اللي بتظهر متحددة. */
      document.querySelectorAll("#errorsTableBody [data-error-tick]").forEach((box) => {
        box.addEventListener("change", guard(() => {
          const row = box.closest("tr");
          if (row) row.classList.toggle("err-unselected", !box.checked);
          syncErrorSelectAll();
        }));
      });
      const selectAllBox = document.getElementById("errSelectAll");
      if (selectAllBox && !selectAllBox.dataset.bound) {
        selectAllBox.dataset.bound = "1";
        selectAllBox.addEventListener("change", guard(() => {
          document.querySelectorAll("#errorsTableBody [data-error-tick]").forEach((box) => {
            box.checked = selectAllBox.checked;
            const row = box.closest("tr");
            if (row) row.classList.toggle("err-unselected", !box.checked);
          });
          syncErrorSelectAll();
        }));
      }
      syncErrorSelectAll();
    }
    window.renderErrorsTable = guard(renderErrorsTable); /* v216: مدخل من index.html */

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

    /* v245 — تأكيد قبل نسخ/طباعة: عدد التحويلات اللي لسه ما استلمتش وأكوادها */
    async function warnMissingBeforeSheet(missingCodes, branchLabel) {
      const codes = (missingCodes || []).map(function (c) { return String(c); }).filter(Boolean);
      if (!codes.length) return true;
      if (typeof alfaConfirm !== "function") return true;
      return await alfaConfirm({
        title: "تحويلات لسه ما استلمتش — " + branchLabel,
        text: "فيه " + codes.length + " تحويل لسه ما استلمتش على الفرع ده: " + codes.join(" · ") +
          " — تحب تكمل؟",
        badge: codes.length + " تحويل",
        okText: "موافق",
        cancelText: "إلغاء",
        danger: false
      });
    }

    async function printSelectedBranchErrors() {
      const { rows, branchLabel, branchFilter } = getFilteredErrorsForSelectedBranch();

      /* v244 — نفس فكرة النسخ: التحويلات اللي لسه ما استلمتش بتتطبع تحت الجدول */
      let printMissing = [];
      if (branchFilter && typeof cashAjelStats === "function") {
        try {
          const st = cashAjelStats(String(branchFilter));
          printMissing = ((st && st.missing) || []).map((r) => String(r.code));
        } catch (e) { printMissing = []; }
      }
      const printMissingTitle = "تحويلات لسه ما استلمتش — " + branchLabel + " (" + printMissing.length + ")";
      if (!(await warnMissingBeforeSheet(printMissing, branchLabel))) return;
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
            .miss-block { margin-top: 18px; border-top: 2px solid #dc2626; padding-top: 10px; page-break-inside: avoid; }
            .miss-block h2 { font-size: 14px; color: #991b1b; margin: 0 0 8px; }
            .miss-codes { font-size: 12px; font-weight: 700; line-height: 2; direction: ltr; text-align: right; unicode-bidi: plaintext; }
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
              ${printMissing.length ? `<div>تحويلات لسه ما استلمتش: ${printMissing.length}</div>` : ""}
              <div>التاريخ: ${escapeHtml(nowFormatted())}</div>
            </div>
          </div>
          <table>
            <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
            <tbody>${trs}</tbody>
          </table>
          ${printMissing.length ? `<div class="miss-block">
            <h2>${escapeHtml(printMissingTitle)}</h2>
            <div class="miss-codes">${printMissing.map((c) => escapeHtml(c)).join(" · ")}</div>
          </div>` : ""}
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

      addAuditLog("الأخطاء", `طباعة أخطاء (${branchLabel})`, "-", String(rows.length) + (printMissing.length ? " + " + printMissing.length + " ناقص" : ""));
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
      const { rows, branchLabel, branchFilter } = getFilteredErrorsForSelectedBranch();

      /* v244 — تحويلات الفرع اللي لسه ما استلمتش (من تقرير Work amount المرفوع) */
      let missingCodes = [];
      if (branchFilter && typeof cashAjelStats === "function") {
        try {
          const st = cashAjelStats(String(branchFilter));
          missingCodes = ((st && st.missing) || []).map((r) => String(r.code));
        } catch (e) { missingCodes = []; }
      }
      const missingTitle = "تحويلات لسه ما استلمتش — " + branchLabel + " (" + missingCodes.length + ")";

      if (!(await warnMissingBeforeSheet(missingCodes, branchLabel))) return;

      /* فرع مفيهوش أخطاء بس لسه فيه تحويلات ناقصة: بننسخ الناقص لوحده */
      if (!rows.length) {
        if (!missingCodes.length) {
          showToast(`لا توجد أخطاء لنسخها (${branchLabel})`);
          return;
        }
        const only = missingTitle + "\n" + missingCodes.join("\n");
        let okOnly = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(only);
            okOnly = true;
          }
        } catch {}
        if (!okOnly) {
          const ta = document.createElement("textarea");
          ta.value = only;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          try { okOnly = document.execCommand("copy"); } catch {}
          document.body.removeChild(ta);
        }
        showToast(okOnly
          ? `مفيش أخطاء في ${branchLabel} — اتنسخ ${missingCodes.length} تحويل لسه ما استلمتش`
          : "تعذر النسخ التلقائي من المتصفح");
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
      let plainText = plainLines.join("\n");
      /* v246 — التحويلات الناقصة بتظهر في نافذة التأكيد بس، مش بتتنسخ مع الجدول */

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
          + (skipped ? ` — ${skipped} سطر مش متحدد اتشال من النسخ` : "")
          + (missingCodes.length ? ` — و${missingCodes.length} تحويل لسه ما استلمتش` : ""));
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
      document.addEventListener("keydown", guard(function (e) {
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
      }));
      modal.addEventListener("click", guard(function (e) {
        if (e.target === modal) window.closeResolveConfirm();
      }));
    }

    window.markErrorDeliveredAndArchive = function (id) {
      const err = state.errors.find((x) => sameId(x.id, id));
      if (!err) { showToast("مش لاقي سجل الخطأ ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (!requirePerm("transfer.resolve_pending", "ليس لديك صلاحية حل التحويلات المعلقة")) return;
      if (errorIsClosed(err)) { showToast("السجل ده مقفول خلاص ومينفعش يتحل تاني"); return; }
      resolveConfirmId = err.id;
      root.resolveConfirmId = err.id;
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
      root.resolveConfirmOpener = document.activeElement;
      document.getElementById("resolveConfirmModal").classList.add("open");
      bindResolveConfirmKeys();
      setTimeout(function () {
        const ok = document.getElementById("btnConfirmResolve");
        if (ok) { try { ok.focus(); } catch (e) {} }
      }, 30);
    };

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.canEditErrorRecord = canEditErrorRecord;
  root.canEditTransferRow = canEditTransferRow;
  root.errorIsClosed = errorIsClosed;
  root.errorResolvedToday = errorResolvedToday;
  root.errorSheetCells = errorSheetCells;
  root.errorSheetShape = errorSheetShape;
  root.printSelectedBranchErrors = printSelectedBranchErrors;
  root.renderErrorsTable = renderErrorsTable;
  root.resolveConfirmId = resolveConfirmId;
  root.resolveConfirmOpener = resolveConfirmOpener;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.copySelectedBranchErrorsForMail = copySelectedBranchErrorsForMail;

  /* ===== v216 — مستمعين خانة حساب الخطأ وفرعه =====
     اتنقلوا من bindEvents في js/core/05-main-app.js زي ما هم (سطور 268–286 قبل النقل)،
     بنفس الترتيب ونفس الخيارات. */
  function bindErrorsFormEvents() {
      const errAccInput = document.getElementById("errAccN");
      document.getElementById("errBranchSelect").addEventListener("change", guard(() => {
        errorBranchContext = {code:errAccInput.value.trim(), source:"manual"};
      }));
      errAccInput.addEventListener("input", guard(function () {
        handleErrorCodeDetection();
        /* v112 — الكود اتغيّر: تعبئة الكود القديم تتشال قبل أي تعبئة جديدة */
        prefillErrorReportProfile(errAccInput.value);
      }));
      errAccInput.addEventListener("change", guard(function () {
        handleErrorCodeDetection();
        prefillErrorReportProfile(errAccInput.value);
      }));
      errAccInput.addEventListener("keydown", guard((e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleErrorCodeDetection();
        }
      }));
  }
  root.bindErrorsFormEvents = bindErrorsFormEvents;
  
    /* v216 — شاشة الأخطاء ونافذة الحالة: اتقسمت من bindEvents زي ما هي، بنفس الترتيب. */
    function bindErrorsScreenEvents() {
      document.getElementById("modalNewStatus").addEventListener("change", guard(syncModalConditionalFields));
      document.getElementById("btnCloseStatusModal").addEventListener("click", guard(closeStatusEditModal));
      document.getElementById("btnConfirmStatusModal").addEventListener("click", guard(confirmStatusModal));
      document.querySelectorAll("[data-archive-view]").forEach(btn => btn.addEventListener("click", guard(() => {
        const kind = btn.dataset.archiveView;
        if (operationalArchiveShown.has(kind)) operationalArchiveShown.delete(kind); else operationalArchiveShown.add(kind);
        /* v202 — سجل الأرشيف بيقرا سطور مؤرشفة مش موجودة في شريحة اليوم، فبنجيبها
           لما اللوحة تتفتح، مرة واحدة، وبعدها نرسم. */
        if (kind === "transfer" && operationalArchiveShown.has(kind)) {
          ensureScreenData(true).then(function () { renderOperationalArchives(); }).catch(function () { renderOperationalArchives(); });
        } else {
          renderOperationalArchives();
        }
      })));
      document.getElementById("btnAddErrorRow").addEventListener("click", guard(async () => {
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
        /* v239 — نوع العمل (نقدي/آجل) اختياري: فاضي = غير محدد */
        const workTypeEl = document.getElementById("errWorkType");
        const workType = workTypeEl ? String(workTypeEl.value || "") : "";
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
          workType: workType,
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
          /* v260 — لو الكود عليه خطأ مفتوح في القاعدة، مانضيفش سطر تاني */
          const dupError = await openErrorForCode(accN);
          if (dupError) {
            createButton.disabled = false;
            duplicateErrorDialog(dupError);
            return;
          }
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
            /* v239 — نفس الحكاية: خطأ اتسجل من مسار الاستلام لازم يبان في سجل الحركة */
            try {
              if (typeof reviewerActivityLog === "function") {
                reviewerActivityLog("error", accN, { reason: mistake, branch: branch, paymentType: "" });
              }
            } catch (e) {}
            await loadEverything();
            /* v247 — دالة القاعدة ما بتاخدش نوع العمل، فبنسجّله على السطر اللي
               لسه اتسجل بدل ما النوع يضيع في مسار الاستلام. */
            if (workType) {
              try {
                const freshErr = (state.errors || []).find(function (e) {
                  return String(e.accN) === String(accN) && !e.workType && !e.archived;
                });
                if (freshErr) {
                  await dbUpdate("transfer_errors", freshErr.id, { work_type: workType });
                  freshErr.workType = workType;
                }
              } catch (e) {}
            }
            ['errAccN','errPatientName','errContract','errMistakeSelect','errNotes','errWorkType'].forEach(id=>document.getElementById(id).value='');
            /* v145 — نفس القاعدة: السطر الجديد يبان في الشيت فورًا */
            const errFilterAfterRpc = document.getElementById('filterErrorBranch');
            if (errFilterAfterRpc && errFilterAfterRpc.value && String(errFilterAfterRpc.value) !== String(bCode)) errFilterAfterRpc.value = '';
            renderAll();
            if (fromReceiving) { errorSavedBackToReceiving(accN); return; }
            showToast('تم تسجيل الاستلام والخطأ معًا');return;
          }
          /* v239 — لو عمود work_type لسه مش موجود في القاعدة (سكربت 20 ما اتشغّلش)،
             السطر كله كان بيترفض وميتسجلش. بنحاول تاني من غير العمود بدل ما نضيّع الخطأ. */
          const errorRowPayload = {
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
          work_type: workType || null,
          code_year: parsedCode.valid ? parsedCode.year : null,
          code_month: parsedCode.valid ? parsedCode.month : null,
          is_resolved: false,
          created_by: user.id || null,
          created_at: now,
          updated_by: user.id || null,
          updated_at: now,
          is_archived: false
          };
          let saved;
          try {
            saved = await dbInsert("transfer_errors", errorRowPayload);
          } catch (firstError) {
            const why = String((firstError && (firstError.message || firstError.details || firstError.hint)) || firstError || "");
            if (!/work_type/i.test(why)) throw firstError;
            const retryRow = Object.assign({}, errorRowPayload);
            delete retryRow.work_type;
            saved = await dbInsert("transfer_errors", retryRow);
          }
          errorRecord.id = saved.id;
          /* v247 — لو الإدراج رجع من غير عمود work_type (fallback)، النوع بيتكتب
             بتحديث مباشر على السطر اللي اتسجل، عشان النوع ما يضيعش أبدًا. */
          if (workType) {
            try { await dbUpdate("transfer_errors", saved.id, { work_type: workType }); } catch (e) {}
          }
          stateStore.update("errors.errorSaved", function () { state.errors.unshift(errorRecord); });

        addLifecycleEvent(accN, "ERROR_LOGGED", "تسجيل خطأ على الكود", `${mistake} | ${notes}`, branch);
        addAuditLog("الأخطاء", "إضافة سجل خطأ", accN, branch);
        /* v239 — الخطأ اليدوي كان مش بيتسجل في سجل حركة المراجعين خالص،
           فمكانش بيظهر في «متابعة المراجعين» (لا نقدي ولا آجل). */
        try {
          if (typeof reviewerActivityLog === "function") {
            reviewerActivityLog("error", accN, {
              reason: mistake,
              branch: branch,
              paymentType: workType === "ajel" ? "ajel" : (workType === "cash" ? "cash" : "")
            });
          }
        } catch (e) { /* السجل ما يمنعش تسجيل الخطأ */ }

        document.getElementById("errAccN").value = "";
        document.getElementById("errBranchSelect").value = "";
        errorBranchContext = {code:"",source:""};
        document.getElementById("errPatientName").value = "";
        document.getElementById("errContract").value = "";
        document.getElementById("errNotes").value = "";
        document.getElementById("errMistakeSelect").value = "";
        if (workTypeEl) workTypeEl.value = "";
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
      }));
      function errorSavedBackToReceiving(code) {
        pendingErrorDraft = null;
        activeScreen = "receiving";
        renderAll();
        try { focusBarcodeField(true); } catch (e) {}
        showToast("اتسجل الخطأ — " + String(code || ""));
      }
      ["errMistakeSelect", "errNotes", "errContract", "errPatientName", "errAccN"].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el || el.dataset.enterSave === "1") return;
        el.dataset.enterSave = "1";
        el.addEventListener("keydown", guard(function (ev) {
          if (ev.key !== "Enter") return;
          ev.preventDefault();
          ev.stopPropagation();
          const btn = document.getElementById("btnAddErrorRow");
          if (btn && !btn.disabled) btn.click();
        }));
      });
      document.getElementById("errMistakeSelect").addEventListener("input", guard(updateMistakeHint));
      document.getElementById("filterErrorBranch").addEventListener("change", guard(renderErrorsTable));
      document.getElementById("btnPrintBranchErrors").addEventListener("click", guard(() => {
        if (requirePerm("errors.export_sheet", "ليس لديك صلاحية طباعة شيت الأخطاء")) printSelectedBranchErrors();
      }));
      document.getElementById("btnCopyErrorsForMail").addEventListener("click", guard(() => {
        if (requirePerm("errors.copy", "ليس لديك صلاحية نسخ الجدول")) copySelectedBranchErrorsForMail();
      }));
      document.getElementById("btnExport6ColSheet").addEventListener("click", guard(() => {
        if (requirePerm("errors.export_branch", "ليس لديك صلاحية تصدير شيت الأخطاء")) export6ColSheetCsv();
      }));
    }

  root.bindErrorsScreenEvents = bindErrorsScreenEvents;
  
  /* ===== v216 — زر سجل دورة الحياة =====
     اتنقلت من bindEvents في js/core/05-main-app.js زي ما هي، بنفس الترتيب. */
  function bindLifecycleEvents() {
    document.getElementById("btnShowLifecycle").addEventListener("click", guard(() => {
      renderLifecycle(document.getElementById("lifecycleSearchInput").value);
    }));
  }
  root.bindLifecycleEvents = bindLifecycleEvents;
  })(window);
