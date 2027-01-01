/* ===== receiving-status-edit.js =====
   تغيير حالة التحويل: نافذة تغيير الحالة وتغيير حالة الخطأ اليدوي

   جزء من receiving-actions.js اللي كان ١٢٧ كيلو — الدوال اتقسمت زي ما هي
   من غير أي تغيير في المنطق، وكل اسم لسه على window زي الأول.
   بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('receiving-status-edit.js', 'receiving');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const fetchOpenException = (...a) => root.fetchOpenException(...a);
  const fetchTransferByCode = (...a) => root.fetchTransferByCode(...a);
  const openExceptionMessage = (...a) => root.openExceptionMessage(...a);

function syncModalConditionalFields() {
      const val = document.getElementById("modalNewStatus").value;
      document.getElementById("modalRelationsFields").classList.toggle("open", val === "pending_relations");
      document.getElementById("modalExceptionFields").classList.toggle("open", val === "accepted_exception");
      document.getElementById("modalCancelFields").classList.toggle("open", val === "cancelled");
    }

/* v70 — من فين اتفتحت النافذة: شاشة الاستلام (فاضي) أو شيت أخطاء الفروع ("errors").
       اللي بيختلف هو مزامنة سطر الخطأ بعد نجاح تغيير الحالة، مفيش أي قاعدة تانية بتتغيّر. */
    let statusEditOrigin = null;

window.openStatusEditModal = function (id, origin) {
      const item = state.transfers.find((t) => sameId(t.id, id));
      if (!item || !canEditTransferRow(item)) {
        showToast("التعديل متاح في نفس اليوم، أو لتصحيح الحالات المعلقة حسب الصلاحية");
        return;
      }
      statusEditOrigin = origin || null;
      editingTransferId = id;
      statusEditManualErrorId = null;
      const manualNote = document.getElementById("modalManualNote");
      if (manualNote) manualNote.hidden = true;
      resetStatusModalControls();
      document.getElementById("modalBarcodeLabel").textContent = item.barcode;
      document.getElementById("modalNewStatus").value = item.status;
      document.getElementById("modalRelNotes").value = "";
      const repField = document.getElementById("modalRelRep");
      if (repField) { repField.value = ""; updateRelationsRepHint("modalRelRep"); }
      document.getElementById("modalExcGrantedBy").value = "";
      document.getElementById("modalExcNotes").value = "";
      document.getElementById("modalCancelReason").value = "";
      RECEIPT_FIELDS.filter(id => id.startsWith("modal")).forEach(id => receiptIssue(id,""));
      syncModalConditionalFields();
      document.getElementById("statusEditModal").classList.add("open");
    };

/* v75 — الاعتماد بيقفل كل أزرار النافذة وقت الكتابة؛ لازم ترجع تفتح في كل
       مرة النافذة تفتح، وإلا زرار الاعتماد يفضل مقفول بعد أول تغيير ناجح. */
    function resetStatusModalControls() {
      document.querySelectorAll("#statusEditModal input, #statusEditModal select, #statusEditModal button")
        .forEach(function (el) { el.disabled = false; });
    }

function closeStatusEditModal() {
      editingTransferId = null;
      statusEditOrigin = null;
      statusEditManualErrorId = null;
      const manualNote = document.getElementById("modalManualNote");
      if (manualNote) manualNote.hidden = true;
      resetStatusModalControls();
      document.getElementById("statusEditModal").classList.remove("open");
    }

/* v75 — تغيير حالة سطر خطأ مسجل بالايد.
       السطر ده مالوش تحويل، والحالة المطلوبة هي حالة تحويل. فالاختيار المؤكد
       بيعمل استلام للكود (نفس أعمدة الاستلام اللي شاشة الاستلام بتكتبها) ويربط
       سطر الخطأ بيه. مفيش أي كتابة قبل ما يدوس «اعتماد الحالة»، ومفيش أي حاجة
       بتتعمل وقت رسم الشاشة. */
    let statusEditManualErrorId = null;

window.openManualErrorStatusModal = async function (errId) {
      const err = (state.errors || []).find((e) => sameId(e.id, errId));
      if (!err) { showToast("مش لاقي السجل ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (errorIsClosed(err)) { showToast("السجل مقفول خلاص ومينفعش تتغير حالته"); return; }
      if (!hasPerm("transfer.receive")) { showToast("تغيير الحالة بيعمل استلام للكود، ومحتاج صلاحية الاستلام"); return; }
      const parsed = parseCode(err.accN);
      if (!parsed.valid) { showToast("الكود ده مش مقروء (فرع/سنة/شهر/تسلسل)، فمش ممكن يتعمل له تحويل. صحّح الكود الأول."); return; }
      if (String(parsed.branchCode) !== String(err.branchCode)) {
        showToast("فرع الكود (" + parsed.branchCode + ") مختلف عن فرع سطر الخطأ (" + err.branchCode + "). أرشف السطر وأضفه تاني بالفرع الصح.");
        return;
      }
      /* v227 — الفحص بقى على القاعدة كمان، مش على الشريحة المحمّلة بس: كود ليه
         تحويل قديم مش في الصفحة كان بيفتح المسار اليدوي ويعمل تحويل تاني بنفس
         الكود (والقاعدة بترفضه بقيد التكرار، فالرسالة كانت غامضة). */
      if (state.transfers.some((t) => t.barcode === err.accN)) {
        showToast("فيه تحويل بنفس الكود على الصفحة. حدّث الصفحة وجرّب تاني");
        return;
      }
      const existingTransfer = await fetchTransferByCode(err.accN);
      if (existingTransfer) {
        showToast("الكود ده ليه تحويل في القاعدة (حالته: " + ((STATUS_LABELS[existingTransfer.status] || {}).text || existingTransfer.status) + "). حدّث الصفحة عشان تعدّل حالته من زرار التحويل العادي.");
        return;
      }
      statusEditManualErrorId = err.id;
      editingTransferId = null;
      statusEditOrigin = null;
      resetStatusModalControls();
      document.getElementById("modalBarcodeLabel").textContent = err.accN + " · " + (err.branch || "-");
      document.getElementById("modalNewStatus").value = "pending_error";
      document.getElementById("modalRelNotes").value = "";
      const repField = document.getElementById("modalRelRep");
      if (repField) { repField.value = ""; updateRelationsRepHint("modalRelRep"); }
      document.getElementById("modalExcGrantedBy").value = "";
      document.getElementById("modalExcNotes").value = "";
      document.getElementById("modalCancelReason").value = "";
      RECEIPT_FIELDS.filter((fid) => fid.startsWith("modal")).forEach((fid) => receiptIssue(fid, ""));
      const manualNote = document.getElementById("modalManualNote");
      if (manualNote) manualNote.hidden = false;
      syncModalConditionalFields();
      document.getElementById("statusEditModal").classList.add("open");
    };

/* v70 — بعد تغيير حالة التحويل من شيت أخطاء الفروع، سطر الخطأ يتبع التحويل في
       الحالتين اللي التطبيق بيعرفهم أصلاً (نفس قاعدة زر «تم الحل»):
       تسليم لفرز ← الخطأ مقفول، ورجوع لمعلق خطأ ← الخطأ مفتوح تاني.
       أي حالة تانية بتسيب سطر الخطأ زي ما هو، وحالة التحويل الحقيقية بتظهر تحته في الشيت. */
    async function syncErrorRowForTransfer(transfer, nextStatus) {
      const err = state.errors.find((e) => transfer.id && sameId(e.transferId, transfer.id))
        || state.errors.find((e) => String(e.accN || "") === String(transfer.barcode || ""));
      if (!err) return;
      const shouldResolve = nextStatus === "delivered_to_sorting";
      const shouldReopen = nextStatus === "pending_error";
      if (!shouldResolve && !shouldReopen) return;
      if (Boolean(err.resolved) === shouldResolve) return;
      const user = getCurrentUser();
      const now = nowIso();
      await dbUpdate("transfer_errors", err.id, {
        is_resolved: shouldResolve,
        resolved_at: shouldResolve ? now : null,
        updated_by: user.id || null,
        updated_at: now
      });
      err.resolved = shouldResolve;
      err.resolvedAt = shouldResolve ? now : "";
      err.deliveredStatus = shouldResolve ? "تم التسليم" : "معلق";
    }

async function confirmManualErrorStatus() {
      const err = (state.errors || []).find((e) => sameId(e.id, statusEditManualErrorId));
      if (!err) { window.closeStatusEditModal(); return; }
      if (errorIsClosed(err)) { receiptIssues({ modalNewStatus: "السجل مقفول خلاص ومينفعش تتغير حالته." }); return; }
      const nextStatus = document.getElementById("modalNewStatus").value;
      if (!STATUS_LABELS[nextStatus]) { receiptIssues({ modalNewStatus: "اختر حالة صحيحة." }); return; }
      if (nextStatus === "pending_error") {
        receiptIssues({ modalNewStatus: "السطر ده مسجل كخطأ بالفعل. اختر حالة مختلفة، أو استخدم «تم الحل»." });
        return;
      }
      if (!hasPerm("transfer.receive")) { receiptIssues({ modalNewStatus: "تغيير الحالة بيعمل استلام للكود، ومحتاج صلاحية الاستلام." }); return; }
      if (nextStatus === "cancelled" && !hasPerm("transfer.cancel")) { receiptIssues({ modalNewStatus: "إلغاء التحويل يتطلب صلاحية مستقلة." }); return; }
      const parsed = parseCode(err.accN);
      if (!parsed.valid) { receiptIssues({ modalNewStatus: "الكود مش مقروء (فرع/سنة/شهر/تسلسل)، فمش ممكن يتعمل له تحويل." }); return; }
      if (String(parsed.branchCode) !== String(err.branchCode)) {
        receiptIssues({ modalNewStatus: "فرع الكود (" + parsed.branchCode + ") مختلف عن فرع سطر الخطأ (" + err.branchCode + "). أرشف السطر وأضفه تاني بالفرع الصح." });
        return;
      }
      if (state.transfers.some((t) => t.barcode === err.accN)) {
        receiptIssues({ modalNewStatus: "فيه تحويل بنفس الكود على الصفحة. حدّث الصفحة وجرّب تاني." });
        return;
      }
      /* v227 — وقبل الكتابة كمان: تحويل موجود في القاعدة لنفس الكود يمنع إنشاء واحد تاني */
      const existingTransfer = await fetchTransferByCode(err.accN);
      if (existingTransfer) {
        receiptIssues({ modalNewStatus: "الكود ده ليه تحويل في القاعدة (حالته: " + ((STATUS_LABELS[existingTransfer.status] || {}).text || existingTransfer.status) + "). حدّث الصفحة عشان تعدّل حالته من زرار التحويل العادي." });
        return;
      }
      /* v233 — نفس الكود ماينفعش يتقبل استثناء تاني وسطر استثنائه لسه مفتوح */
      if (nextStatus === "accepted_exception") {
        let openExc = null;
        try { openExc = await fetchOpenException(err.accN); }
        catch (error) {
          receiptIssues({ modalNewStatus: "تعذّر التأكد من سجل الاستثناءات في قاعدة البيانات: " + pgErrorText(error) });
          return;
        }
        if (openExc) {
          receiptIssues({ modalNewStatus: openExceptionMessage(openExc) });
          showToast("الكود ده مقبول كاستثناء بالفعل");
          return;
        }
      }
      const val = (fid) => document.getElementById(fid).value.trim();
      const issues = {};
      if (nextStatus === "pending_relations" && !val("modalRelRep")) issues.modalRelRep = "اكتب أو اختر مسؤول العلاقات العامة.";
      if (nextStatus === "accepted_exception") {
        if (!val("modalExcGrantedBy")) issues.modalExcGrantedBy = "اكتب اسم مانح الاستثناء.";
        if (!val("modalExcNotes")) issues.modalExcNotes = "اكتب ملاحظات الاستثناء.";
      }
      if (nextStatus === "cancelled" && !val("modalCancelReason")) issues.modalCancelReason = "اكتب سبب الإلغاء.";
      if (!receiptIssues(issues)) return;
      const button = document.getElementById("btnConfirmStatusModal");
      if (button && button.disabled) return;
      const controls = [...document.querySelectorAll("#statusEditModal input, #statusEditModal select, #statusEditModal button")].filter((el) => !el.disabled);
      controls.forEach((el) => { el.disabled = true; });
      const user = getCurrentUser();
      const now = nowIso();
      const closesError = nextStatus === "delivered_to_sorting";
      const transferRow = {
        id: uuid(),
        barcode_full: err.accN,
        entry_method: "manual",
        branch_code: String(err.branchCode),
        branch_name: err.branch || null,
        code_year: parsed.year || null,
        code_month: Number(parsed.month) || null,
        sequence_no: parsed.seq || null,
        status: nextStatus,
        received_by: user.id || null,
        received_at: now,
        updated_by: user.id || null,
        updated_at: now,
        is_archived: false
      };
      if (nextStatus === "delivered_to_sorting") {
        transferRow.delivered_to_sorting_by = user.id || null;
        transferRow.delivered_to_sorting_at = now;
      }
      if (nextStatus === "pending_relations") {
        transferRow.relations_rep_name = val("modalRelRep");
        transferRow.relations_notes = val("modalRelNotes") || null;
      }
      if (nextStatus === "accepted_exception") {
        transferRow.exception_granted_by = val("modalExcGrantedBy");
        transferRow.exception_notes = val("modalExcNotes");
      }
      if (nextStatus === "cancelled") {
        transferRow.cancel_reason = val("modalCancelReason");
        transferRow.cancelled_at = now;
        transferRow.cancelled_by = user.id || null;
      }
      /* v258 — الاسم والشركة كانوا بيتوهوا وقت إنشاء التحويل من سطر خطأ يدوي،
         فالسطر يطلع في السجل بـ NULL. بناخدهم من سطر الخطأ، ولو فاضيين من
         التقرير المحمّل. المبلغ زي ما هو: مش بيتسجل. */
      const errProfile = (typeof window.reportProfileForCode === "function") ? window.reportProfileForCode(err.accN) : null;
      const errName = String(err.patientName || (errProfile && errProfile.patientName) || "").trim();
      const errCompany = String(err.contract || (errProfile && errProfile.company) || "").trim();
      if (errName) transferRow.patient_name = errName;
      if (errCompany) transferRow.contract = errCompany;
      showWriteIssue(activeScreen, "");
      let newId = null;
      try {
        const saved = await dbInsert("transfers", transferRow);
        newId = isPositiveDbInteger(saved && saved.id) ? saved.id : null;
      } catch (error) {
        controls.forEach((el) => { el.disabled = false; });
        receiptIssue("modalNewStatus", writeIssueText("إنشاء استلام من سطر الخطأ", error));
        return;
      }
      if (!newId) {
        try {
          newId = await confirmedLifecycleTransferId({ id: transferRow.id, receivedBy: user.id, createdAt: now }, err.accN);
        } catch (_) { newId = null; }
      }
      try {
        await dbUpdate("transfer_errors", err.id, {
          transfer_id: newId,
          is_resolved: closesError,
          resolved_at: closesError ? now : null,
          updated_by: user.id || null,
          updated_at: now
        });
      } catch (error) {
        controls.forEach((el) => { el.disabled = false; });
        receiptIssue("modalNewStatus", "الاستلام اتعمل، لكن سطر الخطأ ما اتزامنش. عدّله من شيت الأخطاء. " + pgErrorText(error));
        return;
      }
      if (nextStatus === "pending_relations") {
        const repName = resolveRelationsRepName(val("modalRelRep")), relNotes = val("modalRelNotes");
        try {
          const relRow = {
            id: uuid(), transfer_id: newId, barcode_full: err.accN,
            branch_code: String(err.branchCode), branch_name: err.branch || null,
            code_year: parsed.year || null, code_month: Number(parsed.month) || null,
            rep_id: lookupIds.relationsReps[repName] || null, rep_name: repName,
            follow_up_notes: relNotes || null, case_status: "pending",
            opened_by: user.id || null, opened_at: now, is_archived: false,
            updated_by: user.id || null, updated_at: now
          };
          const relSaved = await insertRelationsCaseWithRep(relRow);
          state.relationsCases.unshift({
            id: (relSaved && relSaved.id) || relRow.id, transferId: newId, barcode: err.accN,
            branchName: err.branch || "", repName, notes: relNotes, status: "pending",
            openedAtText: formatTimestamp(now), archived: false
          });
        } catch (error) {
          showWriteIssue(activeScreen, "الاستلام اتعمل، لكن ملف العلاقات ما اتأكدش. راجع شيت العلاقات. " + pgErrorText(error));
        }
      }
      if (nextStatus === "accepted_exception") {
        /* v224 — خانة «المسؤول داخل الشركة» اتشالت من النافذة، والقيمة null */
        const grantedBy = val("modalExcGrantedBy"), internalResp = null, excNotes = val("modalExcNotes");
        try {
          const excRow = {
            id: uuid(), transfer_id: newId, barcode_full: err.accN,
            branch_code: String(err.branchCode), branch_name: err.branch || null,
            code_year: parsed.year || null, code_month: Number(parsed.month) || null,
            granted_by_name: grantedBy, internal_responsible_name: null,
            exception_notes: excNotes || null, approved_by: user.id || null,
            approved_at: now, is_archived: false,
            updated_by: user.id || null, updated_at: now
          };
          const excSaved = await dbInsert("transfer_exceptions", excRow);
          state.exceptions.unshift({
            id: (excSaved && excSaved.id) || excRow.id, transferId: newId, barcode: err.accN,
            branchName: err.branch || "", grantedBy, internalResp, notes: excNotes,
            approvedByName: user.fullName, approvedAtText: formatTimestamp(now), archived: false
          });
        } catch (error) {
          showWriteIssue(activeScreen, "الاستلام اتعمل، لكن سطر الاستثناء ما اتأكدش. راجع سجل الاستثناءات. " + pgErrorText(error));
        }
      }
      const eventByStatus = {
        delivered_to_sorting: ["RECEIVED_VALID", "استلام تحويل صحيح وتسليمه للفرز"],
        pending_relations: ["RECEIVED_PENDING_RELATIONS", "تعليق التحويل للعلاقات العامة"],
        accepted_exception: ["RECEIVED_EXCEPTION", "قبول التحويل كاستثناء وتسليمه للفرز"],
        cancelled: ["CANCELLED", "إلغاء التحويل"]
      };
      /* v176 — سطر حركة: تغيير حالة */
      try {
        reviewerActivityLog("state_change", err.accN, {
          note: (STATUS_LABELS[nextStatus] || {}).text || String(nextStatus || ""),
          branch: String(err.branchCode || "")
        });
      } catch (e) {}
      const ev = eventByStatus[nextStatus];
      if (ev) {
        addLifecycleEvent(err.accN, ev[0], ev[1],
          "من سطر خطأ مسجل بالايد — تصحيح تصنيف (سجّله: " + (err.createdByName || "-") + ")", err.branch);
        addAuditLog("الأخطاء", "تغيير حالة سطر خطأ مسجل بالايد إلى " + STATUS_LABELS[nextStatus].text, err.accN, err.branch);
      }
      const localTransfer = {
        id: newId || transferRow.id,
        barcode: err.accN,
        branchCode: Number(err.branchCode),
        branchName: err.branch || "",
        year: parsed.year,
        month: parsed.month,
        status: nextStatus,
        createdAt: now,
        createdAtText: formatTimestamp(now),
        receivedBy: user.id,
        receivedByName: user.fullName,
        archived: false,
        deliveredAtText: nextStatus === "delivered_to_sorting" ? formatTimestamp(now) : "",
        /* v162 — الاستلام اليدوي من سطر خطأ بياخد الاسم والشركة من السطر */
        patientName: err.patientName || "",
        contract: err.contract || "",
        relationsRepName: nextStatus === "pending_relations" ? resolveRelationsRepName(val("modalRelRep")) : "",
        exceptionGrantedBy: nextStatus === "accepted_exception" ? val("modalExcGrantedBy") : "",
        cancelReason: nextStatus === "cancelled" ? val("modalCancelReason") : "",
        cancelledByName: nextStatus === "cancelled" ? user.fullName : ""
      };
      stateStore.update("receiving.fromErrorSaved", function () { state.transfers.unshift(localTransfer); });
      err.transferId = localTransfer.id;
      err.resolved = closesError;
      err.resolvedAt = closesError ? now : "";
      err.deliveredStatus = closesError ? "تم التسليم" : "معلق";
      saveState();
      renderAll();
      window.closeStatusEditModal();
      showToast("اتعمل استلام للكود بحالة «" + STATUS_LABELS[nextStatus].text + "» وسطر الخطأ اتزامن");
    }

async function confirmStatusModal() {
      if (statusEditManualErrorId != null) { await confirmManualErrorStatus(); return; }
      if (!editingTransferId) return;
      const item = state.transfers.find((t) => sameId(t.id, editingTransferId));
      const requestedStatus = document.getElementById("modalNewStatus").value;
      /* v59 — لو الحالة المختارة هي نفسها الحالية: مفيش كتابة، ومفيش سجل علاقات
         أو استثناء مكرر لنفس التحويل. */
      if (item && requestedStatus === item.status) {
        receiptIssues({ modalNewStatus: "الحالة الحالية هي «" + ((STATUS_LABELS[item.status] || {}).text || item.status) + "». اختر حالة مختلفة قبل التأكيد." });
        return;
      }
      const resolvingPending = requestedStatus === "delivered_to_sorting" &&
        ["pending_error","pending_relations"].includes(item?.status);
      /* سياسة RLS على جدول transfers تقبل transfer.resolve_pending فقط لحل أي معلق (خطأ أو علاقات) */
      const resolvePermission = "transfer.resolve_pending";
      const cancelling = requestedStatus === "cancelled" && hasPerm("transfer.cancel");
      const receiver = getCurrentUser();
      if (!item || !receiver.active || !receiver.id) {
        receiptIssues({modalNewStatus:"الحالة لم تتغيّر. تعذّر تحديد السجل أو الحساب النشط."}); return;
      }
      if (resolvingPending && !hasPerm(resolvePermission)) {
        receiptIssues({modalNewStatus:"الحالة لم تتغيّر. حل التحويل المعلق يحتاج صلاحية."}); return;
      }
      if (!resolvingPending && !cancelling && requestedStatus !== "cancelled") {
        /* v65 — الأدمن النشط مش شرط يكون هو المستلم ولا يستنى اليوم: القاعدة بتسمح له
           بـrecords.edit_anytime_override، والفحص هنا كان بيوقفه قبل أي كتابة.
           أي حد تاني: نفس القاعدة حرفيًا زي ما هي. */
        if (!isActiveAdmin() && !hasPerm("records.edit_anytime_override") && !sameId(item.receivedBy, receiver.id)) {
          receiptIssues({modalNewStatus:"الحالة لم تتغيّر. التعديل العادي للمستلم نفسه فقط."}); return;
        }
        const day = toCairoDateStr(item.createdAt);
        if (!isActiveAdmin() && !hasPerm("records.edit_anytime_override") && (!day || day !== todayCairoStr())) {
          const date = day ? `تاريخ استلام التحويل ${day}.` : "تاريخ الاستلام غير متاح.";
          receiptIssues({modalNewStatus:`الحالة لم تتغيّر. ${date} التعديل بيقفل عند منتصف الليل بتوقيت القاهرة.`}); return;
        }
      }

      if (!isActiveAdmin() && !resolvingPending && !hasPerm("transfer.edit_same_day") && requestedStatus !== "cancelled") {
        receiptIssues({modalNewStatus:"ليست لديك صلاحية تعديل حالة الاستلام."}); return;
      }
      if (requestedStatus === "cancelled" && !hasPerm("transfer.cancel")) {
        receiptIssues({modalNewStatus:"إلغاء التحويل يتطلب صلاحية مستقلة."}); return;
      }

      const nextStatus = document.getElementById("modalNewStatus").value;
      RECEIPT_FIELDS.filter(id => id.startsWith("modal")).forEach(id => receiptIssue(id,""));
      const val = (id) => document.getElementById(id).value.trim();
      const issues = {};
      if (nextStatus === "pending_relations" && !val("modalRelRep")) issues.modalRelRep = "اكتب أو اختر مسؤول العلاقات العامة.";
      if (nextStatus === "accepted_exception") {
        if (!val("modalExcGrantedBy")) issues.modalExcGrantedBy = "اكتب اسم مانح الاستثناء.";
        if (!val("modalExcNotes")) issues.modalExcNotes = "اكتب ملاحظات الاستثناء.";
      }
      if (nextStatus === "cancelled" && !val("modalCancelReason")) issues.modalCancelReason = "اكتب سبب الإلغاء.";
      if (!receiptIssues(issues)) return;
      if (item.archived) { receiptIssues({modalNewStatus:"أخرج السجل من الأرشيف قبل تعديل حالته."}); return; }
      /* v233 — تعديل الحالة لـ«مقبول كاستثناء» ممنوع لو فيه سطر استثناء مفتوح
         لنفس الكود (من تحويل قديم أو محاولة سابقة) */
      if (nextStatus === "accepted_exception") {
        let openExc = null;
        try { openExc = await fetchOpenException(item.barcode); }
        catch (error) {
          receiptIssues({ modalNewStatus: "تعذّر التأكد من سجل الاستثناءات في قاعدة البيانات: " + pgErrorText(error) });
          return;
        }
        if (openExc) {
          receiptIssues({ modalNewStatus: openExceptionMessage(openExc) });
          showToast("الكود ده مقبول كاستثناء بالفعل");
          return;
        }
      }
      // Confirm the main row before changing the UI or creating a related row/event.
      const button = document.getElementById("btnConfirmStatusModal");
      if (button.disabled) return;
      showWriteIssue("receiving", "");
      const patch = {status: nextStatus, updated_by: getCurrentUser().id || null, updated_at: nowIso()};
      if (nextStatus === "pending_relations") Object.assign(patch,{relations_rep_name:val("modalRelRep"),relations_notes:val("modalRelNotes") || null});
      if (nextStatus === "accepted_exception") Object.assign(patch,{exception_granted_by:val("modalExcGrantedBy"),exception_notes:val("modalExcNotes")});
      if (nextStatus === "cancelled") Object.assign(patch,{cancel_reason:val("modalCancelReason"),cancelled_at:patch.updated_at,cancelled_by:patch.updated_by});
      if (nextStatus === "delivered_to_sorting") Object.assign(patch,{delivered_to_sorting_at:patch.updated_at,delivered_to_sorting_by:patch.updated_by});
      const disabledForWrite = [...document.querySelectorAll("#statusEditModal input, #statusEditModal select, #statusEditModal button")].filter(el => !el.disabled);
      disabledForWrite.forEach(el => { el.disabled = true; });
      if (resolvingPending && item.status === "pending_error") {
        try { await resolvePendingErrorAtomic(item.id);closeStatusEditModal();showToast('تم حل المعلق وإغلاق أخطائه معًا'); }
        catch(error){receiptIssue('modalNewStatus',writeIssueText('حل المعلق',error));}
        finally{disabledForWrite.forEach(el=>{el.disabled=false;});}
        return;
      }
      try { await dbUpdate("transfers", item.id, patch); }
      catch (error) {
        const rejection = receiptRule(error, true,{exceptionGrantedBy:val("modalExcGrantedBy"),exceptionNotes:val("modalExcNotes")});
        disabledForWrite.forEach(el => { el.disabled = false; });
        const raw = String(error?.message || pgErrorText(error));
        const definite = rejection || (error?.code && !/^(?:08|PGRST5)/.test(String(error.code)));
        receiptIssue("modalNewStatus", (definite ? "الحالة لم تتغيّر. " : "تعذّر تأكيد تغيير الحالة. راجع سجل الاستلام قبل إعادة المحاولة. ") + raw);
        const fields = Object.fromEntries(Object.entries(rejection || {}).filter(([id]) => id !== "modalNewStatus"));
        receiptIssues(fields, "modalNewStatus");
        return;
      } finally { disabledForWrite.forEach(el => { el.disabled = false; }); }
      /* v230 — وقت آخر تحديث بيتسجّل محليًا كمان، عشان سطر الإنزال يختفي من
         قايمة «الإنزالات» على طول من غير ما الصفحة تتحمّل تاني. */
      item.updatedAt = patch.updated_at;
      if (statusEditOrigin === "errors") {
        try { await syncErrorRowForTransfer(item, nextStatus); }
        catch (error) {
          showWriteIssue("errors", "حالة التحويل اتغيّرت، لكن سطر الخطأ ما اتزامنش. عدّله من شيت الأخطاء. " + pgErrorText(error));
        }
      }
      const user = getCurrentUser();
      const oldStatus = item.status;
      const now = nowIso();

      /* v227 — الكود بيظهر في قايمة واحدة: بنقفل سطور الحالة اللي الكود سابها
         (سجل الخطأ / ملف العلاقات) في معاملة واحدة في القاعدة، ولو السكربت
         14 لسه ما اتشغّلش بنكمّل من المتصفح. التحويل نفسه اتكتب فوق خلاص،
         ففشل القفل مابيمنعش تغيير الحالة — بيتقال ويتقفل يدوي. */
      let settleNote = "";
      try {
        const settle = await window.settleCodeAfterStatusChange(item.barcode, nextStatus, "أُغلق مع تغيير حالة الكود إلى " + ((STATUS_LABELS[nextStatus] || {}).text || nextStatus));
        settleNote = window.settleFailureText(settle);
      } catch (settleError) {
        settleNote = "حالة الكود اتغيّرت، لكن سطور الحالة القديمة ما اتقفلتش. اقفلها من شاشتها. " + pgErrorText(settleError);
      }
      if (settleNote) showWriteIssue("receiving", settleNote);

      /* v63 — مفيش أرشفة لسطر الاستثناء عند التسجيل: الأرشفة بقت للكود كله،
         وسطر الاستثناء بيفضل مفتوح مع الكود ومكتوب عليه «الاستثناء مكتمل» من حالة التحويل. */

      if (nextStatus === "pending_relations") {
        const repName = resolveRelationsRepName(document.getElementById("modalRelRep").value);
        const notes = document.getElementById("modalRelNotes").value.trim();
        if (!repName) {
          showToast("اكتب أو اختر مسؤول العلاقات العامة");
          return;
        }
        item.status = nextStatus;
        item.relationsRepName = repName;
        const relCase = {
          id: uuid(),
          transferId: item.id,
          barcode: item.barcode,
          branchName: item.branchName,
          repName,
          codeYear: item.year,
          codeMonth: item.month,
          notes,
          status: "pending",
          openedBy: user.id,
          openedByName: user.fullName,
          createdAt: now,
          openedAtText: nowFormatted(),
          archived: false
        };
        closeStatusEditModal(); renderAll();
        enqueueWrite("حفظ معلق العلاقات " + item.barcode, async () => {
          let saved;
          try { saved = await insertRelationsCaseWithRep({
          id: relCase.id,
          transfer_id: item.id,
          barcode_full: item.barcode,
          branch_code: item.branchCode == null ? null : String(item.branchCode),
          branch_name: item.branchName || null,
          code_year: storedBarcodeYear(item.year),
          code_month: Number(item.month) || null,
          rep_id: lookupIds.relationsReps[repName] || null,
          rep_name: repName,
          follow_up_notes: notes || null,
          case_status: "pending",
          opened_by: user.id || null,
          opened_at: now,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: now
          }); } catch (error) {
            window.AlfaDiagnostics.report({type:"partial",stage:"related-record.insert-unconfirmed",screen:"receiving",code:error && error.code});
            showWriteIssue("receiving", "حالة التحويل اتحفظت، لكن السجل المرتبط ما اتأكدش. راجع السجل قبل إعادة التسجيل. " + pgErrorText(error));
            return;
          }
          relCase.id = saved.id;
          stateStore.update("relations.pendingCaseSaved", function () { state.relationsCases.unshift(relCase); });
        addLifecycleEvent(item.barcode, "STATUS_CHANGED", "تعديل الحالة إلى معلق علاقات", `من ${oldStatus} إلى معلق علاقات | المسؤول: ${repName}${notes ? " | شروط: " + notes : ""}`, item.branchName);
        addAuditLog("الاستلام", "تعديل حالة تحويل إلى معلق علاقات", item.barcode, item.branchName);
        saveState();
        renderAll();
        renderAll(); showToast("تم حفظ التحويل والسجل المرتبط: " + item.barcode);
        });
        return;
      }

      if (nextStatus === "accepted_exception") {
        const grantedBy = document.getElementById("modalExcGrantedBy").value.trim();
        const internalResp = null; /* v224 — الخانة اتشالت من النافذة */
        const notes = document.getElementById("modalExcNotes").value.trim();
        if (!grantedBy || !notes) {
          showToast("أدخل مانح الاستثناء والملاحظات");
          return;
        }
        item.status = nextStatus;
        const exception = {
          id: uuid(),
          transferId: item.id,
          barcode: item.barcode,
          branchName: item.branchName,
          grantedBy,
          codeYear: item.year,
          codeMonth: item.month,
          internalResp,
          notes,
          approvedBy: user.id,
          approvedByName: user.fullName,
          createdAt: now,
          approvedAtText: nowFormatted(),
          archived: false
        };
        closeStatusEditModal(); renderAll();
        enqueueWrite("حفظ الاستثناء " + item.barcode, async () => {
          let saved;
          try { saved = await dbInsert("transfer_exceptions", {
          id: exception.id,
          transfer_id: item.id,
          barcode_full: item.barcode,
          branch_code: item.branchCode == null ? null : String(item.branchCode),
          branch_name: item.branchName || null,
          code_year: storedBarcodeYear(item.year),
          code_month: Number(item.month) || null,
          granted_by_name: grantedBy,
          internal_responsible_name: null,
          exception_notes: notes || null,
          approved_by: user.id || null,
          approved_at: now,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: now
          }); } catch (error) {
            window.AlfaDiagnostics.report({type:"partial",stage:"related-record.insert-unconfirmed",screen:"receiving",code:error && error.code});
            showWriteIssue("receiving", "حالة التحويل اتحفظت، لكن السجل المرتبط ما اتأكدش. راجع السجل قبل إعادة التسجيل. " + pgErrorText(error));
            return;
          }
          exception.id = saved.id;
          stateStore.update("exceptions.acceptedSaved", function () { state.exceptions.unshift(exception); });
        addLifecycleEvent(item.barcode, "STATUS_CHANGED", "تعديل الحالة إلى مقبول كاستثناء", `مانح الاستثناء: ${grantedBy}${notes ? " | شروط: " + notes : ""}`, item.branchName);
        addAuditLog("الاستلام", "تعديل حالة تحويل إلى مقبول كاستثناء", item.barcode, item.branchName);
        saveState();
        renderAll();
        renderAll(); showToast("تم حفظ التحويل والسجل المرتبط: " + item.barcode);
        });
        return;
      }

      if (nextStatus === "pending_error") {
        stateStore.update("errors.pendingStatusLocal", function () { item.status = nextStatus; });
        addLifecycleEvent(item.barcode, "STATUS_CHANGED", "تعديل الحالة إلى معلق خطأ ونقله لقائمة الأخطاء", `من ${oldStatus} إلى معلق خطأ`, item.branchName);
        addAuditLog("الاستلام", "تعديل حالة تحويل إلى معلق خطأ", item.barcode, item.branchName);
        activeScreen = "errors";
        prefillErrorForm(item.barcode, item);
        closeStatusEditModal();
        saveState();
        renderAll();
        focusErrorMistakeField();
        showToast("تم تحديث الحالة إلى معلق خطأ والانتقال لقائمة الأخطاء");
        return;
      }

      if (nextStatus === "cancelled") {
        if (!requirePerm("transfer.cancel", "ليس لديك صلاحية إلغاء التحويل")) {
          closeStatusEditModal();
          return;
        }
        const reason = val("modalCancelReason");
        item.status = nextStatus;
        item.cancelReason = reason.trim();
        item.cancelledAtText = nowFormatted();
        item.cancelledByName = user.fullName;
        addLifecycleEvent(item.barcode, "CANCELLED", "إلغاء التحويل", `السبب: ${reason.trim()}`, item.branchName);
        addAuditLog("الاستلام", "إلغاء تحويل", item.barcode, item.branchName);
        closeStatusEditModal();
        saveState();
        renderAll();
        showToast("تم إلغاء التحويل وتسجيل السبب");
        return;
      }

      stateStore.update("transfers.statusChangedLocal", function () { item.status = nextStatus; });
      addLifecycleEvent(item.barcode, "STATUS_CHANGED", "تعديل حالة التحويل في نفس اليوم", `من ${oldStatus} إلى ${nextStatus}`, item.branchName);
      addAuditLog("الاستلام", "تعديل حالة تحويل في نفس اليوم", item.barcode, item.branchName);
      closeStatusEditModal();
      saveState();
      renderAll();
      showToast("تم تحديث حالة التحويل");
    }

  /* الأسماء اللي بره الملف بينادي عليها */
  root.syncModalConditionalFields = syncModalConditionalFields;
  root.statusEditOrigin = statusEditOrigin;
  root.resetStatusModalControls = resetStatusModalControls;
  root.closeStatusEditModal = closeStatusEditModal;
  root.statusEditManualErrorId = statusEditManualErrorId;
  root.syncErrorRowForTransfer = syncErrorRowForTransfer;
  root.confirmManualErrorStatus = confirmManualErrorStatus;
  root.confirmStatusModal = confirmStatusModal;
})(window);
