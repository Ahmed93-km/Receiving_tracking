/* ===== v216 — إجراءات صف الاستلام (تأكيد، تعليق، إضافة تانية) =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 2932–4485 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('receiving-actions.js', 'receiving');

    /* ============================================================
       v83 — الأسهم بتتنقل بين أزرار الصف، وإنتر بينفّذ اللي واقف عليه.
       الصف مرتّب من اليمين للشمال، فالسهم الشمال بيروح للزر اللي على الشمال
       (اللي بعده في الترتيب)، واليمين بيرجع. آخر زر بيرجع لأول زر.
       لو التركيز في خانة كتابة، الأسهم بتتحرك جوه الخانة زي الطبيعي.
       ============================================================ */
    function actionBarButtons(bar) {
      return Array.prototype.slice.call(bar.querySelectorAll("button")).filter(function (b) {
        return !b.disabled && b.offsetParent !== null;
      });
    }
    function installActionBarArrows(bar) {
      if (!bar || bar.dataset.arrowNav === "1") return;
      bar.dataset.arrowNav = "1";
      bar.addEventListener("keydown", guard(function (e) {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        const buttons = actionBarButtons(bar);
        if (buttons.length < 2) return;
        const current = buttons.indexOf(document.activeElement);
        if (current === -1) return;
        e.preventDefault();
        const step = e.key === "ArrowLeft" ? 1 : -1;
        const next = (current + step + buttons.length) % buttons.length;
        buttons[next].focus();
      }));
    }

    function scheduleReceiptActionJump() {
      if (barcodeJumpTimer) clearTimeout(barcodeJumpTimer);
      barcodeJumpTimer = setTimeout(function () {
        barcodeJumpTimer = null;
        if (activeScreen !== "receiving") return;
        const field = document.getElementById("barcodeInput");
        if (!field || document.activeElement !== field) return;
        if (!parseCode(field.value).valid) return;
        jumpToReceiptActions();
      }, BARCODE_JUMP_DELAY_MS);
    }

    /* v80 — لو القاعدة ما فيهاش عمود receipt_notes، بنتعلم مرة واحدة وبنبطل
       نبعته، والاستلام بيكمل عادي. */
    let receiptNotesUnsupported = false;
    function isMissingReceiptNotesColumn(error) {
      const code = String((error && error.code) || "");
      const msg = String((error && error.message) || "");
      return (code === "PGRST204" || code === "42703") && /receipt_notes/.test(msg);
    }
    /* v110 — اسم المريض والشركة على صف التحويل: نفس نمط receipt_notes.
       لو العمود مش موجود في القاعدة، بنتعلم مرة واحدة وبنعيد الحفظ من غيره،
       والاستلام بيكمل عادي. الحفظ ما يفشلش عشان عمودين زيادة. */
    const transferProfileUnsupported = { patient_name: false, contract: false };
    function isMissingTransferColumn(error, column) {
      const code = String((error && error.code) || "");
      const msg = String((error && error.message) || "");
      return (code === "PGRST204" || code === "42703") && new RegExp(column).test(msg);
    }

    /* v217 — سجل العلاقات/الاستثناء اللي بيتكتب مع التحويل في نفس المعاملة */
    function atomicChildPayload(status, extra, transfer, transferRow, now) {
      if (status === "pending_relations") {
        return {
          kind: "relations",
          barcode_full: transfer.barcode,
          branch_code: transferRow.branch_code,
          branch_name: transfer.branchName || null,
          code_year: transferRow.code_year,
          code_month: transferRow.code_month,
          rep_id: lookupIds.relationsReps[extra.relationsRep] || null,
          rep_name: extra.relationsRep || null,
          follow_up_notes: extra.relationsNotes || null,
          case_status: "pending",
          opened_at: now
        };
      }
      if (status === "accepted_exception") {
        return {
          kind: "exception",
          barcode_full: transfer.barcode,
          branch_code: transferRow.branch_code,
          branch_name: transfer.branchName || null,
          code_year: transferRow.code_year,
          code_month: transferRow.code_month,
          granted_by_name: (extra.exceptionGrantedBy || "").trim() || null,
          internal_responsible_name: null,
          exception_notes: (extra.exceptionNotes || "").trim() || null,
          approved_at: now
        };
      }
      return null;
    }

    async function insertTransferRowSafely(transferRow) {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          return await dbInsert("transfers", transferRow);
        } catch (error) {
          if (transferRow.receipt_notes && isMissingReceiptNotesColumn(error)) {
            receiptNotesUnsupported = true;
            delete transferRow.receipt_notes;
            showWriteIssue("receiving", "التحويل هيتسجل عادي، لكن الملاحظة مش هتتحفظ لأن عمود receipt_notes مش موجود في قاعدة البيانات. شغّل ملف إضافة العمود لو محتاج الملاحظة.");
            continue;
          }
          const missing = ["patient_name", "contract"].find(function (col) {
            return Boolean(transferRow[col]) && isMissingTransferColumn(error, col);
          });
          if (missing) {
            transferProfileUnsupported[missing] = true;
            delete transferRow[missing];
            showWriteIssue("receiving", "التحويل هيتسجل عادي، لكن اسم المريض والشركة مش هيتحفظوا لأن الأعمدة دي مش موجودة في قاعدة البيانات. شغّل ملف add-transfers-patient-company.sql مرة واحدة، وبعدها هيبدأوا يتحفظوا.");
            continue;
          }
          throw error;
        }
      }
      throw new Error("تعذر حفظ التحويل بعد أكثر من محاولة");
    }
    const receivingInProgress = new Set();
    const receivingNeedsConfirmation = new Map();
    function updateReceiptProgress() {
      const notice = document.getElementById("receiptProgress");
      if (!notice) return;
      const pending = [...receivingInProgress];
      const uncertain = [...receivingNeedsConfirmation.keys()];
      notice.hidden = !pending.length && !uncertain.length;
      notice.textContent = [pending.length ? "جارٍ تأكيد الحفظ: " + pending.join("، ") : "",
        uncertain.length ? "الحفظ غير مؤكد. حدّث وراجع سجل الاستلام قبل التكرار: " + uncertain.join("، ") : ""].filter(Boolean).join(" | ");
    }
    async function confirmAndAddTransfer(status, extra = {}) {
      if (!hasPerm("screen.receiving")) {
        showToast("ليس لديك صلاحية استلام التحويلات");
        return null;
      }

      if (!requirePerm("transfer.receive", "ليس لديك صلاحية تسجيل استلام تحويل")) {
        return null;
      }

      showWriteIssue("receiving", "");
      const code = document.getElementById("barcodeInput").value.trim();
      const issues = {};
      ["barcodeInput","excGrantedBy","excNotes","relRepSelect"].forEach(id => receiptIssue(id,""));
      const codeIssue = receiptCodeIssue(code);
      if (codeIssue) issues.barcodeInput = codeIssue;
      if (status === "accepted_exception") {
        if (!extra.exceptionGrantedBy) issues.excGrantedBy = "اكتب اسم مانح الاستثناء.";
        if (!extra.exceptionNotes) issues.excNotes = "اكتب ملاحظات الاستثناء.";
      }
      if (status === "pending_relations" && !extra.relationsRep) issues.relRepSelect = "اكتب أو اختر مسؤول العلاقات العامة.";
      if (!receiptIssues(issues)) return null;

      if (!STATUS_LABELS[status]) {
        showToast("يجب اختيار حالة صحيحة أولاً");
        return null;
      }

      if (receivingInProgress.has(code)) { showToast("الكود ده بيتحفظ، استنى تأكيد الحفظ"); return null; }
      if (receivingNeedsConfirmation.has(code)) { showToast("الحفظ غير مؤكد. راجع سجل الاستلام بعد تحديث الصفحة قبل تكرار التسجيل."); return null; }
      if (receiptChecking.has(code)) { showToast("بيتم التحقق من الكود، لحظة"); return null; }
      receiptChecking.add(code);
      let existingReceipt = null;
      try { existingReceipt = await readExistingReceipt(code); }
      catch (error) {
        receiptChecking.delete(code);
        receiptIssues({ barcodeInput: "تعذّر التأكد من حالة الكود في قاعدة البيانات: " + pgErrorText(error) });
        return null;
      }
      receiptChecking.delete(code);
      if (existingReceipt && existingReceipt.found) {
        const hold = (existingReceipt.status === "pending_relations" || existingReceipt.status === "pending_error")
          ? await readOpenHold(code, existingReceipt.status).catch(function () { return null; })
          : null;
        if (hold) {
          suppressReceiptExisting();
          renderReceiptHold(hold);
          receiptIssues({ barcodeInput: hold.kind === "relations"
            ? "الكود ده معلق علاقات عند " + (hold.repName || "مسؤول غير محدد") + ". استخدم «تأكيد الاستلام كتحويل صحيح» تحت."
            : "الكود ده معلق خطأ: " + (hold.mistake || "نوع غير محدد") + ". استخدم «تأكيد الاستلام كتحويل صحيح» تحت." });
          return null;
        }
        renderReceiptHold(null);
        suppressReceiptExisting();
        /* v151 — أي كود اتستلم قبل كده ينفع يتستلم تاني بسبب (حتى لو كان اتعمله إنزال
           ورجع)، والاستلام القديم بيفضل في تاريخ الكود. الحالة اللي متتستلمش
           بيها هي حالة تانية غير الاستلام (تعليق خطأ/علاقات) — دي ليها مسارها. */
        if (status === "delivered_to_sorting") {
          openReAddPanel({ id: existingReceipt.id, code: code, status: existingReceipt.status,
            receivedAt: existingReceipt.receivedAt, name: existingReceipt.name });
          return null;
        }
        receiptIssues({ barcodeInput: receiptExistingMessage(existingReceipt) });
        showToast("الكود ده مستلم قبل كده: " + (existingReceipt.name || "راجع سجل الاستلام"));
        return null;
      }
      const duplicate = state.transfers.find((t) => t.barcode === code && !t.archived);
      if (duplicate && status === "delivered_to_sorting"
          && isPositiveDbInteger(realIdOf(duplicate.id))) {
        openReAddPanel({ id: duplicate.id, code: code, status: duplicate.status,
          receivedAt: duplicate.createdAt, name: duplicate.receivedByName });
        return null;
      }
      if (duplicate) {
        const localInfo = {
          found: true, status: duplicate.status, receivedAt: duplicate.createdAt, receivedBy: duplicate.receivedBy,
          name: duplicate.receivedByName && duplicate.receivedByName !== "-" ? duplicate.receivedByName : ""
        };
        suppressReceiptExisting();
        receiptIssues({ barcodeInput: receiptExistingMessage(localInfo) + " (من آخر تحميل للصفحة؛ حدّثها للتأكد)" });
        return null;
      }

      /* v233 — منع تكرار سطر الاستثناء: بنسأل القاعدة قبل أي كتابة، حتى لو
         الصفحة قديمة أو سطر الاستثناء القديم مش في الشريحة المحمّلة. */
      if (status === "accepted_exception") {
        let openExc = null;
        try { openExc = await fetchOpenException(code); }
        catch (error) {
          receiptIssues({ barcodeInput: "تعذّر التأكد من سجل الاستثناءات في قاعدة البيانات: " + pgErrorText(error) });
          return null;
        }
        if (openExc) {
          receiptIssues({ barcodeInput: openExceptionMessage(openExc) });
          showToast("الكود ده مقبول كاستثناء بالفعل");
          return null;
        }
      }

      const parsed = parseCode(code);
      const user = getCurrentUser();
      const method = document.getElementById("entryMethodSelect").value;
      /* v80 — ملاحظة الاستلام: بتتقرا مرة واحدة قبل أي كتابة، وبتتخزن في
         transfers.receipt_notes (لو العمود موجود) وفي حدث الاستلام كمان. */
      const receiptNotes = String((document.getElementById("receiptNotes") || {}).value || "").trim().slice(0, 200);

      if (status === "pending_error") {
        pendingErrorDraft = {code, parsed, method, actorId:user.id};
        prefillErrorForm(code);
        activeScreen = "errors";
        document.getElementById("barcodeInput").value = "";
        if (receiptNotes) document.getElementById("receiptNotes").value = "";
        updateParsedPreview();
        saveState();
        renderAll();
        focusErrorMistakeField();
        showToast(receiptNotes
          ? "تم نقل الكود إلى قائمة الأخطاء — الملاحظة مش بتتحفظ في المسار ده، اكتبها في خانة المطلوب / ملاحظات هناك"
          : "تم نقل الكود إلى قائمة الأخطاء لإكمال البيانات");
        return null;
      }

      const now = nowIso();
      /* v110 — الاسم والشركة من تقرير اليوم. المبلغ مش بيتنقل ومش بيتخزن. */
      const reportProfile = reportProfileForCode(code);
      const transfer = {
        id: uuid(),
        barcode: code,
        method,
        branchCode: parsed.branchCode,
        branchName: parsed.rawBranchName,
        year: parsed.year,
        month: parsed.month,
        seq: parsed.seq,
        status,
        receivedBy: user.id,
        receivedByName: user.fullName,
        createdAt: now,
        createdAtText: nowFormatted(),
        archived: false,
        receiptNotes: receiptNotes || "",
        /* v162 — الاسم والشركة بيتكتبوا مع كل استلام، بما فيهم «مستلم صحيح».
           قبل كده كانوا بيتسجّلوا لمعلق خطأ/علاقات/استثناء بس، فسطر «مستلم صحيح»
           في سجل التحويلات كان بيطلع باسم وشركة فاضيين. */
        patientName: reportProfile ? reportProfile.patientName : "",
        contract: reportProfile ? reportProfile.company : ""
      };

      const transferRow = {
        id: transfer.id,
        barcode_full: transfer.barcode,
        entry_method: method,
        branch_code: transfer.branchCode == null ? null : String(transfer.branchCode),
        branch_name: transfer.branchName || null,
        code_year: transfer.year || null,
        code_month: Number(transfer.month) || null,
        sequence_no: transfer.seq || null,
        status: transfer.status,
        received_by: user.id || null,
        received_at: now,
        updated_by: user.id || null,
        updated_at: now,
        is_archived: false
      };
      if (status === "delivered_to_sorting") {
        transferRow.delivered_to_sorting_by = user.id || null;
        transferRow.delivered_to_sorting_at = now;
      }
      if (status === "pending_relations") {
        transferRow.relations_rep_name = extra.relationsRep || null;
        transferRow.relations_notes = extra.relationsNotes || null;
      }
      if (status === "accepted_exception") {
        transferRow.exception_granted_by = extra.exceptionGrantedBy.trim();
        transferRow.exception_notes = extra.exceptionNotes.trim();
      }
      /* v80 — العمود receipt_notes مش موجود في النسخ القديمة من القاعدة.
         بنبعته بس لو فيه ملاحظة، ولو القاعدة رفضته بنعيد الحفظ من غيره
         ونقول للمستخدم بصراحة إن الملاحظة مش هتتحفظ. الاستلام نفسه ما يفشلش. */
      if (receiptNotes && !receiptNotesUnsupported) transferRow.receipt_notes = receiptNotes;
      /* v110 — اسم المريض والشركة مع صف التحويل. لو العمود مش موجود، insertTransferRowSafely
         بيشيله ويكمل الحفظ، والرسالة بتقول للمستخدم إنهم مش هيتحفظوا. */
      if (transfer.patientName && !transferProfileUnsupported.patient_name) transferRow.patient_name = transfer.patientName;
      if (transfer.contract && !transferProfileUnsupported.contract) transferRow.contract = transfer.contract;

      receivingInProgress.add(code);
      showToast("جارٍ حفظ التحويل " + code + "…");
      updateReceiptProgress();
      const field = document.getElementById("barcodeInput");
      /* v145 — الخانة مش بتتفضى قبل الحفظ: لو الحفظ فشل، الكود بيفضل مكانه
         والسبب بيظهر تحته. التفريغ بيحصل بعد تأكيد الحفظ بس. */
      enqueueWrite("حفظ التحويل " + code, async () => {
        try {
          let id;
          let atomicChildId = null;
          /* v217 — معلق علاقات / مقبول كاستثناء: التحويل وسجله في معاملة واحدة.
             لو سكربت القاعدة لسه ما اتشغّلش، بنكمل بالطريقة القديمة ونقول للمستخدم. */
          if (status === "pending_relations" || status === "accepted_exception") {
            try {
              const atomicRes = await window.AlfaAtomic.call("receive", {
                p_idem: window.AlfaAtomic.keyFor("receive:" + code),
                p_transfer: transferRow,
                p_child: atomicChildPayload(status, extra, transfer, transferRow, now)
              });
              if (atomicRes.ok && atomicRes.data) {
                id = atomicRes.data.transfer_id;
                atomicChildId = atomicRes.data.child_id;
                transfer.atomicChildId = atomicChildId;
                window.AlfaAtomic.clearKey("receive:" + code);
              } else if (atomicRes.missing) {
                const atomicMsg = window.AlfaAtomic.missingText("receive");
                showWriteIssue("receiving", atomicMsg);
                showToast(atomicMsg);
              }
            } catch (atomicError) {
              /* الدالة موجودة ورفضت: مفيش كتابة حصلت، فبنعرض السبب ونخرج */
              const rejection = receiptRule(atomicError, false, extra);
              if (!field.value) { field.value = code; updateParsedPreview(); }
              if (status === "accepted_exception") document.getElementById("panelException").classList.add("open");
              if (status === "pending_relations") document.getElementById("panelRelations").classList.add("open");
              receiptIssues(rejection || ("تعذر حفظ التحويل: " + pgErrorText(atomicError)));
              return;
            }
          }
          /* v225 — «مستلم صحيح»: التحويل + قفل العلاقات والاستثناء والخطأ في معاملة واحدة */
          let atomicDelivered = null;
          if (status === "delivered_to_sorting") {
            try {
              const atomicRes = await window.AlfaAtomic.call("receiveDelivered", {
                p_idem: window.AlfaAtomic.keyFor("receive:" + code),
                p_transfer: transferRow,
                p_close: {
                  relations: true,
                  exceptions: Boolean(isActiveAdmin() || hasPerm("archive.add")),
                  errors: Boolean(isActiveAdmin() || hasPerm("transfer.resolve_pending")),
                  reason: "أُغلق مع استلام التحويل كتحويل صحيح"
                }
              });
              if (atomicRes.ok && atomicRes.data) {
                id = atomicRes.data.transfer_id;
                atomicDelivered = atomicRes.data;
                transfer.atomicClosed = atomicRes.data;
                window.AlfaAtomic.clearKey("receive:" + code);
              } else if (atomicRes.missing) {
                const atomicMsg = window.AlfaAtomic.missingText("receiveDelivered");
                showWriteIssue("receiving", atomicMsg);
                showToast(atomicMsg);
              }
            } catch (atomicError) {
              const rejection = receiptRule(atomicError, false, extra);
              if (!field.value) { field.value = code; updateParsedPreview(); }
              receiptIssues(rejection || ("تعذر حفظ التحويل: " + pgErrorText(atomicError)));
              return;
            }
          }
          try {
            let saved;
            if (!atomicChildId && !atomicDelivered) {
              saved = await insertTransferRowSafely(transferRow);
              id = isPositiveDbInteger(saved?.id) ? saved.id : await confirmedLifecycleTransferId(transfer, code);
            }
          } catch (saveError) {
            if (saveError && saveError.code === "23505") {
              const info = await readExistingReceipt(code).catch(function () { return null; });
              if (info && info.found) {
                if (!field.value) { field.value = code; updateParsedPreview(); }
                suppressReceiptExisting();
                receiptIssues({ barcodeInput: receiptExistingMessage(info) });
                return;
              }
            }
            const rejection = receiptRule(saveError, false, extra);
            if (rejection) {
              if (!field.value) { field.value = code; updateParsedPreview(); }
              if (status === "accepted_exception") document.getElementById("panelException").classList.add("open");
              if (status === "pending_relations") document.getElementById("panelRelations").classList.add("open");
              receiptIssues(rejection);
              return;
            }
            // A connection/read-back failure can leave commit status unknown.
            try { id = await confirmedLifecycleTransferId(transfer, code); }
            catch (_) {
              receivingNeedsConfirmation.set(code, transfer);
              if (!field.value) { field.value = code; updateParsedPreview(); }
              if (status === "accepted_exception") document.getElementById("panelException").classList.add("open");
              if (status === "pending_relations") document.getElementById("panelRelations").classList.add("open");
              throw new Error("الحفظ غير مؤكد؛ راجع سجل الاستلام بعد تحديث الصفحة. " + pgErrorText(saveError));
            }
          }
          transfer.id = id;
          stateStore.update("receiving.transferSaved", function () { state.transfers.unshift(transfer); });
          /* v244 — الكود اتسجل مستلم: بنمسح أي نتيجة قديمة «مش مسجل» من كاش العدّادات */
          try { if (typeof cashForgetReceipt === "function") cashForgetReceipt(code); } catch (e) {}
          showReceiptExisting(null);
          const closeIssues = [];
          if (status === "delivered_to_sorting" && !transfer.atomicClosed) {
            try { await closeOpenRelationsForTransfer(transfer.id, code, "أُغلق مع استلام التحويل من شاشة الاستلام"); }
            catch (error) {
              saveState(); renderAll();
              showWriteIssue("receiving", "التحويل اتحفظ مستلم صحيح، لكن ملف العلاقات المفتوح ما اتقفلش. اقفله من شيت العلاقات. " + pgErrorText(error));
              return;
            }
            /* v187 — الاستثناء والخطأ بيتقفلوا مع الاستلام، ولو واحد منهم ما اتقفلش
               بنقوله بعد الحفظ ومش بنمنع الاستلام ولا بنضيّع حدث الاستلام.
               القاعدة هي اللي بتحكم على الصلاحية، فبنحاول بس لو المستخدم معاه
               نفس الصلاحية اللي الشاشات التانية بتطلبها للقفل. */
            if (isActiveAdmin() || hasPerm("archive.add")) {
              try { await closeOpenExceptionsForTransfer(transfer.id, code, "أُغلق مع استلام التحويل كتحويل صحيح"); }
              catch (error) {
                closeIssues.push("سطر الاستثناء المفتوح ما اتقفلش — اقفله من شاشة الاستثناءات. " + pgErrorText(error));
              }
            }
            if (isActiveAdmin() || hasPerm("transfer.resolve_pending")) {
              try { await closeOpenErrorsForTransfer(transfer.id, code, "أُغلق مع استلام التحويل مستلم صحيح"); }
              catch (error) {
                closeIssues.push("سجل الخطأ المفتوح ما اتقفلش — اقفله من شيت الأخطاء. " + pgErrorText(error));
              }
            }
          }
          saveConfirmedReceiptDetails(status, transfer, transferRow, extra, user, method);
          if (closeIssues.length) showWriteIssue("receiving", "التحويل اتحفظ مستلم صحيح. " + closeIssues.join(" "));
          const notesField = document.getElementById("receiptNotes");
          if (notesField && notesField.value.trim() === receiptNotes) notesField.value = "";
          /* v145 — السطر الجديد يظهر في السجل فورًا: لو فيه بحث مخبّيه، بيتشال */
          const recvSearch = document.getElementById("searchTransfersInput");
          if (recvSearch && recvSearch.value && String(code).indexOf(String(recvSearch.value).trim()) < 0) recvSearch.value = "";
          saveState(); renderAll();
          /* v176 — سطر حركة: استلام */
          try {
            reviewerActivityLog("received", code, {
              note: (STATUS_LABELS[status] || {}).text || "",
              branch: transfer.branchCode == null ? "" : String(transfer.branchCode)
            });
          } catch (e) {}
          /* v145 — بعد تأكيد الحفظ: خانة الكود تتفضى والمؤشر يرجع عليها */
          if (field && String(field.value || "").trim() === code) { field.value = ""; updateParsedPreview(); }
          focusBarcodeField(true);
        } finally { receivingInProgress.delete(code); updateReceiptProgress(); }
      });
      return null;
    }

    function saveConfirmedReceiptDetails(status, transfer, transferRow, extra, user, method) {
      const code = transfer.barcode;
      /* v80 — الملاحظة بتتكتب في حدث الاستلام كمان، فبتظهر في تاريخ الكود
         حتى لو عمود القاعدة لسه ما اتضافش. */
      const receiptNote = (transfer && transfer.receiptNotes) || "";
      const noteText = receiptNote ? " | ملاحظة: " + receiptNote : "";
      if (status === "delivered_to_sorting") {
        addLifecycleEvent(code, "RECEIVED_VALID", "استلام تحويل صحيح وتسليمه للفرز", `طريقة الإدخال: ${method}${noteText}`, transfer.branchName);
        addAuditLog("الاستلام", "استلام تحويل وتسليمه للفرز", code, transfer.branchName);
        showToast("تم اعتماد الحالة وإضافة الكود للسجل");
      } else if (status === "pending_relations") {
        const relNow = nowIso();
        const relCase = {
          id: uuid(),
          transferId: transfer.id,
          barcode: code,
          branchName: transfer.branchName,
          repName: extra.relationsRep,
          codeYear: transfer.year,
          codeMonth: transfer.month,
          notes: extra.relationsNotes || "",
          status: "pending",
          openedBy: user.id,
          openedByName: user.fullName,
          createdAt: relNow,
          openedAtText: nowFormatted(),
          archived: false
        };
        enqueueWrite("حفظ معلق العلاقات " + code, async () => {
          let saved;
          if (transfer.atomicChildId) saved = { id: transfer.atomicChildId };
          else try { saved = await insertRelationsCaseWithRep({
          id: relCase.id,
          transfer_id: transfer.id,
          barcode_full: code,
          branch_code: transferRow.branch_code,
          branch_name: transfer.branchName || null,
          code_year: transferRow.code_year,
          code_month: transferRow.code_month,
          rep_id: lookupIds.relationsReps[extra.relationsRep] || null,
          rep_name: extra.relationsRep || null,
          follow_up_notes: extra.relationsNotes || null,
          case_status: "pending",
          opened_by: user.id || null,
          opened_at: relNow,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: relNow
          }); } catch (error) {
            showWriteIssue("receiving", "حالة التحويل اتحفظت، لكن السجل المرتبط ما اتأكدش. راجع السجل قبل إعادة التسجيل. " + pgErrorText(error));
            return;
          }
          relCase.id = saved.id;
          state.relationsCases.unshift(relCase);
        addLifecycleEvent(
          code,
          "RECEIVED_PENDING_RELATIONS",
          "تعليق التحويل للعلاقات العامة",
          `المسؤول: ${extra.relationsRep}${extra.relationsNotes ? " | شروط/ملاحظات: " + extra.relationsNotes : ""}${noteText}`,
          transfer.branchName
        );
        addAuditLog("الاستلام", "تعليق تحويل للعلاقات العامة", code, transfer.branchName);
        document.getElementById("panelRelations").classList.remove("open");
        renderAll(); showToast("تم حفظ التحويل والسجل المرتبط: " + code);
        });
      } else if (status === "accepted_exception") {
        const excNow = nowIso();
        const exception = {
          id: uuid(),
          transferId: transfer.id,
          barcode: code,
          branchName: transfer.branchName,
          grantedBy: extra.exceptionGrantedBy,
          codeYear: transfer.year,
          codeMonth: transfer.month,
          internalResp: extra.exceptionInternalResp,
          notes: extra.exceptionNotes || "",
          approvedBy: user.id,
          approvedByName: user.fullName,
          createdAt: excNow,
          approvedAtText: nowFormatted(),
          archived: false
        };
        enqueueWrite("حفظ الاستثناء " + code, async () => {
          let saved;
          if (transfer.atomicChildId) saved = { id: transfer.atomicChildId };
          else try { saved = await dbInsert("transfer_exceptions", {
          id: exception.id,
          transfer_id: transfer.id,
          barcode_full: code,
          branch_code: transferRow.branch_code,
          branch_name: transfer.branchName || null,
          code_year: transferRow.code_year,
          code_month: transferRow.code_month,
          granted_by_name: extra.exceptionGrantedBy || null,
          internal_responsible_name: null,
          exception_notes: extra.exceptionNotes || null,
          approved_by: user.id || null,
          approved_at: excNow,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: excNow
          }); } catch (error) {
            showWriteIssue("receiving", "حالة التحويل اتحفظت، لكن السجل المرتبط ما اتأكدش. راجع السجل قبل إعادة التسجيل. " + pgErrorText(error));
            return;
          }
          exception.id = saved.id;
          state.exceptions.unshift(exception);
        addLifecycleEvent(
          code,
          "RECEIVED_EXCEPTION",
          "قبول التحويل كاستثناء وتسليمه للفرز",
          `مانح الاستثناء: ${extra.exceptionGrantedBy}${extra.exceptionNotes ? " | شروط: " + extra.exceptionNotes : ""}${noteText}`,
          transfer.branchName
        );
        addAuditLog("الاستلام", "قبول تحويل كاستثناء", code, transfer.branchName);
        document.getElementById("panelException").classList.remove("open");
        renderAll(); showToast("تم حفظ التحويل والسجل المرتبط: " + code);
        });
      }

      // Code input belongs to the next scan; do not clear it after the previous save completes.
    }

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
        if (!isActiveAdmin() && !sameId(item.receivedBy, receiver.id)) {
          receiptIssues({modalNewStatus:"الحالة لم تتغيّر. التعديل العادي للمستلم نفسه فقط."}); return;
        }
        const day = toCairoDateStr(item.createdAt);
        if (!isActiveAdmin() && (!day || day !== todayCairoStr())) {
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

    /* قواعد الوصول الحالية للأرشفة والإخراج. تُراجع هنا كوحدة واحدة بعد تحديد دور المراجع.
       صلاحيات Supabase وقراءة الصف لا تتغيّر لمجرد تغيير هذه الكتلة. */
    const ARCHIVE_REQUIRES_SAME_DAY = false; // قرار اليوم مستقل عن شرط ملكية السجل.
    const ARCHIVE_UI_POLICY = Object.freeze({
      transfer: { table: "transfers", collection: "transfers", owner: "receivedBy", archive: ["archive.add"], restore: ["archive.restore"] },
      error: { table: "transfer_errors", collection: "errors", owner: "createdBy", archive: ["archive.add"], restore: ["archive.restore"] },
      dispatch: { table: "branch_dispatches", collection: "dispatches", owner: "dispatchedBy", archive: ["archive.add"], restore: ["archive.restore"] },
      exception: { table: "transfer_exceptions", collection: "exceptions", owner: "approvedBy", archive: ["archive.add"], restore: ["archive.restore"] }
    });

    /* v63 — الأرشفة بقت للكود كله: أي زرار أرشفة في أي شاشة بيأرشف التحويل
       مع كل سجلاته (أخطاء، علاقات، استثناءات، إنزال) في عملية واحدة على القاعدة.
       السبب والمستخدم والتاريخ بيتكتبوا على الكود نفسه، وكل سجلاته بتاخد نفس السبب. */
    const CODE_ARCHIVE_RPC = "archive_code_v63";
    const ARCHIVE_ENTRY_LABEL = { transfer: "سجل التحويلات", error: "سجل الأخطاء", dispatch: "سجل الإنزال", exception: "سجل الاستثناءات" };

    function codeOfRecord(kind, row) {
      return String((kind === "error" ? row && row.accN : row && row.barcode) || "");
    }

    function transferOfCode(code) {
      return state.transfers.find(function (t) { return String(t.barcode) === String(code); }) || null;
    }

    /* v227 — الشريحة المحمّلة مش مصدر الحقيقة. أي مسار بيشتغل بالكود (أرشفة،
       إخراج من الأرشيف، إنزال من شيت الأخطاء) بيدوّر في الذاكرة الأول، ولو الصف
       مش موجود (كود قديم أو مش في شريحة الشاشة) بيجيبه من القاعدة بنداء واحد
       بالباركود. من غير كده الأرشفة كانت بترفض كود موجود في القاعدة لمجرد إنه
       مش في الصفحة الحالية. */
    const codeTransferCache = new Map();

    /* v233 — هل الكود ده ليه سطر استثناء مفتوح في القاعدة؟ بنسأل القاعدة نفسها
       مش الشاشة، عشان المنع يشتغل حتى لو الصفحة قديمة أو السطر مش في الشريحة
       المحمّلة. بيرجع null لو مفيش منع. */
    async function fetchOpenException(code) {
      const key = String(code || "").trim();
      if (!key) return null;
      if (typeof sb === "undefined" || !sb) return null;
      const res = await sb.from("transfer_exceptions")
        .select("id,transfer_id,barcode_full,granted_by_name,approved_by,approved_at,is_archived")
        .eq("barcode_full", key)
        .eq("is_archived", false)
        .order("approved_at", { ascending: false })
        .limit(10);
      if (res && res.error) throw res.error;
      const rows = (res && res.data) || [];
      if (!rows.length) return null;
      const newest = rows[0];
      /* السطر بيمنع بس لو التحويل بتاعه لسه «مقبول كاستثناء». لو التحويل
         اتحرك (اتسلّم مثلًا) والسطر فضل مفتوح، ده سطر قديم مش بيمنع. */
      let status = "accepted_exception";
      if (newest.transfer_id != null) {
        const tr = await sb.from("transfers").select("id,status")
          .eq("id", newest.transfer_id).limit(1);
        if (tr && tr.error) throw tr.error;
        const row = (tr && tr.data && tr.data[0]) || null;
        status = row ? String(row.status || "") : "accepted_exception";
      }
      if (status !== "accepted_exception") return null;
      const local = (state.exceptions || []).find(function (x) { return sameId(x.id, newest.id); });
      const approverName = (local && local.approvedByName && local.approvedByName !== "-")
        ? local.approvedByName
        : ((typeof profileNames !== "undefined" && profileNames) ? (profileNames[newest.approved_by] || "") : "");
      return {
        id: newest.id,
        barcode: key,
        grantedBy: String(newest.granted_by_name || (local && local.grantedBy) || ""),
        approvedAt: String(newest.approved_at || (local && local.createdAt) || ""),
        approvedBy: String(approverName || ""),
        openCount: rows.length
      };
    }

    function openExceptionMessage(info) {
      const parts = ["الكود " + info.barcode + " مقبول كاستثناء بالفعل"];
      if (info.grantedBy) parts.push("مانح الاستثناء: " + info.grantedBy);
      if (info.approvedAt) {
        const when = (typeof formatTimestamp === "function") ? formatTimestamp(info.approvedAt) : String(info.approvedAt);
        if (when && when !== "-") parts.push("بتاريخ " + when);
      }
      if (info.approvedBy) parts.push("سجّله: " + info.approvedBy);
      let text = parts.join(" · ");
      if (info.openCount > 1) text += " · عليه " + info.openCount + " سطور مفتوحة، يستحق مراجعة";
      return text + ". عدّل السطر الموجود في «سجل الاستثناءات» بدل ما تعمل واحد جديد.";
    }

    async function fetchTransferByCode(code) {
      const key = String(code || "");
      if (!key) return null;
      const local = transferOfCode(key);
      if (local) return local;
      if (codeTransferCache.has(key)) return codeTransferCache.get(key);
      try {
        const res = await sb.from("transfers").select("*")
          .eq("barcode_full", key)
          .order("received_at", { ascending: false })
          .limit(1);
        if (res && res.error) throw res.error;
        const raw = res && res.data && res.data[0] ? res.data[0] : null;
        const row = raw ? mapTransferRow(raw) : null;
        if (row) codeTransferCache.set(key, row);
        return row;
      } catch (error) {
        showWriteIssue(activeScreen, writeIssueText("قراءة التحويل", error));
        return null;
      }
    }

    /* v228 — الإنزال بيسيب الكود بحالة «تم الإنزال للفرع» بدل ما يفضل معلق خطأ.
       الحالة دي مالهاش قايمة مفتوحة، فالكود بيخرج من شيت الأخطاء والعلاقات
       والاستثناءات، وبيبان في سجل الاستلام والتقارير بحالته الحقيقية.
       الكتابة محكومة بتريجر القاعدة: بيطلب صلاحية الإنزال وحركة إنزال مسجلة. */
    async function markCodeDispatched(code) {
      const transfer = await fetchTransferByCode(code);
      if (!transfer) return { ok: false, text: "مفيش تحويل بالكود ده في القاعدة." };
      if (transfer.status === "dispatched_to_branch") return { ok: true, already: true };
      const user = getCurrentUser();
      const oldStatus = transfer.status;
      try {
        await dbUpdate("transfers", transfer.id, {
          status: "dispatched_to_branch",
          updated_by: user.id || null,
          updated_at: nowIso()
        });
      } catch (error) {
        return { ok: false, error: error };
      }
      transfer.status = "dispatched_to_branch";
      transfer.updatedAt = nowIso();
      try {
        addLifecycleEvent(code, "STATUS_CHANGED", "تم إنزال الكود للفرع",
          "من " + ((STATUS_LABELS[oldStatus] || {}).text || oldStatus) + " إلى تم الإنزال للفرع",
          transfer.branchName || "");
      } catch (e) { /* الحركة في تاريخ الكود مش شرط لنجاح الإنزال */ }
      return { ok: true };
    }

    /* الصف اللي اتجاب من القاعدة بيتحط في الشريحة عشان اللوحات والملخصات تشوفه
       بعد الأرشفة، والشريحة بتتبدل بالكامل مع أي تحديث بعد كده فمفيش تكرار. */
    function rememberFetchedTransfer(transfer) {
      if (!transfer) return;
      if (state.transfers.some(function (t) { return sameId(t.id, transfer.id); })) return;
      state.transfers.push(transfer);
    }

    function codeChildren(code) {
      const same = function (v) { return String(v || "") === String(code || ""); };
      return {
        errors: (state.errors || []).filter(function (e) { return same(e.accN); }),
        relations: (state.relationsCases || []).filter(function (r) { return same(r.barcode); }),
        exceptions: (state.exceptions || []).filter(function (x) { return same(x.barcode); }),
        dispatches: (state.dispatches || []).filter(function (d) { return same(d.barcode); })
      };
    }

    function childrenSummary(c) {
      const parts = [];
      if (c && c.errors && c.errors.length) parts.push("أخطاء " + c.errors.length);
      if (c && c.relations && c.relations.length) parts.push("ملفات علاقات " + c.relations.length);
      if (c && c.exceptions && c.exceptions.length) parts.push("استثناءات " + c.exceptions.length);
      if (c && c.dispatches && c.dispatches.length) parts.push("إنزال " + c.dispatches.length);
      return parts.length ? "معاه: " + parts.join("، ") : "مفيش سجلات مرتبطة";
    }

    function markCodeArchived(transfer, children, reason, restore) {
      const user = getCurrentUser();
      const now = nowIso();
      const stamp = formatTimestamp(now);
      const apply = function (rec) {
        if (!rec) return;
        rec.archived = !restore;
        rec.archiveReason = restore ? "" : reason;
        rec.unarchiveReason = restore ? reason : "";
        rec.archivedAt = restore ? "" : now;
        rec.archivedAtText = restore ? "" : stamp;
        rec.archivedByName = restore ? "" : user.fullName;
      };
      apply(transfer);
      ["errors", "relations", "exceptions", "dispatches"].forEach(function (key) {
        (children[key] || []).forEach(apply);
      });
    }

    function codeArchiveErrorText(error, restore) {
      const code = String((error && error.code) || "");
      if (code === "PGRST202" || code === "42883") {
        return (restore ? "إخراج الكود من الأرشيف" : "أرشفة الكود") +
          " محتاج ترحيل archive-code-v63 على قاعدة البيانات. مفيش أي حاجة اتغيّرت.";
      }
      return writeIssueText(restore ? "إخراج الكود من الأرشيف" : "أرشفة الكود", error);
    }

    /* الأرشفة من أي شاشة: بنحدد الكود من السطر، والكتابة بتحصل على الكود كله. */
    async function archiveWholeCode(kind, row) {
      const code = codeOfRecord(kind, row);
      if (!code) {
        showToast("مش لاقي كود للسطر ده. حدّث الصفحة وجرّب تاني.");
        return;
      }
      /* v227 — التحويل بييجي من القاعدة لو مش في الشريحة، والرسالة بقت للحالة
         اللي فعلًا مفيش تحويل بالكود ده في القاعدة. */
      const transfer = await fetchTransferByCode(code);
      if (!transfer) {
        showToast("مفيش تحويل بالكود ده في القاعدة. الأرشفة بقت للكود كله — راجع الكود وجرّب تاني.");
        return;
      }
      if (transfer.archived) { showToast("الكود ده في الأرشيف بالفعل"); return; }
      if (!canArchiveKind("transfer") || !canArchiveRow("transfer", transfer)) {
        showToast("الأرشفة متاحة لسجلاتك فقط، وللكود كله");
        return;
      }
      const note = archiveNoteInput(false);
      if (note === null) return;
      const reason = composeArchiveReason("transfer", transfer, note, false, transfer) +
        " | اتأرشف من " + (ARCHIVE_ENTRY_LABEL[kind] || "شاشة") + " مع كل بياناته";
      const children = codeChildren(code);
      const pendingKey = "code:" + code;
      if (archiveWritesPending.has(pendingKey)) return;
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      try {
        const res = await sb.rpc(CODE_ARCHIVE_RPC, { p_barcode: code, p_archive: true, p_reason: reason });
        if (res && res.error) { showWriteIssue(screen, codeArchiveErrorText(res.error, false)); return; }
        markCodeArchived(transfer, children, reason, false);
        rememberFetchedTransfer(transfer);
        /* v69 — اتشال سطر المراجعة: أعمدة الأرشفة على الصف (السبب ومين وامتى)
           + حدث ARCHIVED في دورة الحياة + صف transfer_archive_events. */
        state.archivedItems = buildArchiveList();
        saveState(); renderAll();
        /* v227 — الأعداد من رد الدالة نفسها (كل سجلات الكود في القاعدة)،
           مش من اللي محمّل في الصفحة. */
        const c = (res && res.data) || null;
        const summary = c
          ? "معاه: أخطاء " + Number(c.errors || 0) + "، ملفات علاقات " + Number(c.relations || 0) +
            "، استثناءات " + Number(c.exceptions || 0) + "، إنزال " + Number(c.dispatches || 0)
          : childrenSummary(children);
        showToast("الكود اتنقل للأرشيف — " + summary);
      } finally { archiveWritesPending.delete(pendingKey); }
    }

    async function restoreWholeCode(entry) {
      if (!entry) return;
      const code = String(entry.ref || "").split(" - ")[0];
      /* v227 — نفس القاعدة: الكود بييجي من القاعدة لو مش في الشريحة */
      const transfer = await fetchTransferByCode(code);
      if (!transfer || !transfer.archived) {
        showToast("السطر ده مش مربوط بكود مؤرشف. بيتصحح بسكربت المطابقة، مش من هنا.");
        return;
      }
      if (!canRestoreArchived({ table: "transfers", rawId: transfer.id })) { showToast("ليست لديك صلاحية إخراج هذا السجل من الأرشيف"); return; }
      const note = archiveNoteInput(true);
      if (note === null) return;
      const reason = composeArchiveReason("transfer", transfer, note, true, transfer) + " | رجع للسجل مع كل بياناته";
      const children = codeChildren(code);
      const pendingKey = "code:" + code;
      if (archiveWritesPending.has(pendingKey)) return;
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      try {
        const res = await sb.rpc(CODE_ARCHIVE_RPC, { p_barcode: code, p_archive: false, p_reason: reason });
        if (res && res.error) { showWriteIssue(screen, codeArchiveErrorText(res.error, true)); return; }
        markCodeArchived(transfer, children, reason, true);
        rememberFetchedTransfer(transfer);
        /* v69 — اتشال سطر المراجعة: أعمدة الإخراج على الصف + حدث UNARCHIVED
           في دورة الحياة + صف transfer_archive_events. */
        state.archivedItems = buildArchiveList();
        saveState(); renderAll();
        showToast("الكود رجع للسجل — " + childrenSummary(children));
      } finally { archiveWritesPending.delete(pendingKey); }
    }

    function canArchiveKind(kind) {
      const policy = ARCHIVE_UI_POLICY[kind];
      return !!policy && (isActiveAdmin() || policy.archive.some((key) => hasPerm(key)));
    }

    function canUseArchiveRow(policy, row, archive) {
      const user = getCurrentUser();
      if (!policy || !row || !user.active) return false;
      if (isActiveAdmin()) return true;
      if (!sameId(row[policy.owner], user.id) || !user.id) return false;
      return !archive || !ARCHIVE_REQUIRES_SAME_DAY || toCairoDateStr(row.createdAt) === todayCairoStr();
    }

    function canArchiveRow(kind, row) {
      return canArchiveKind(kind) && canUseArchiveRow(ARCHIVE_UI_POLICY[kind], row, true);
    }

    function cleanArchiveReason(reason) {
      const clean = String(reason ?? "").replace(/^[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]+|[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]+$/g, "");
      return !clean || clean.replace(/[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]/g, "") === "بدونسبب" ? "" : clean;
    }

    /* v62 — سبب الأرشفة يتكتب من حالة السجل الحقيقية وقت العملية،
       + المستخدم + الوقت. المستخدم يقدر يضيف ملاحظة، لكنه ما يقدرش يستبدل الحقيقة. */
    function archiveKindLabel(kind) {
      return { transfer: "تحويل", error: "سجل خطأ", dispatch: "حركة إنزال", exception: "سجل استثناء" }[kind] || "سجل";
    }

    function linkedTransferOf(kind, row) {
      const code = kind === "error" ? row.accN : row.barcode;
      return state.transfers.find(function (t) {
        return (row.transferId && sameId(t.id, row.transferId)) || (code && t.barcode === code);
      }) || null;
    }

    function archiveFactLine(kind, row, linkedOverride) {
      const linked = linkedOverride || linkedTransferOf(kind, row);
      const statusText = linked
        ? ((STATUS_LABELS[linked.status] || {}).text || linked.status)
        : "التحويل غير موجود في القاعدة";
      const parts = ["حالة التحويل: " + statusText];
      if (kind === "error") {
        parts.push("حالة الخطأ: " + (row.resolved ? "تم التسليم" : "معلق"));
        parts.push("الخطأ: " + (row.mistake || "-"));
      }
      if (kind === "dispatch") parts.push("الفرع المستهدف: " + (row.targetBranchName || "-"));
      if (kind === "transfer") parts.push("الفرع: " + (row.branchName || "-"));
      if (kind === "exception") parts.push("مانح الاستثناء: " + (row.grantedBy || "-"));
      return archiveKindLabel(kind) + " — " + parts.join(" — ");
    }

    function composeArchiveReason(kind, row, note, restore, linkedOverride) {
      const user = getCurrentUser();
      const head = restore ? "إخراج من الأرشيف" : "أرشفة";
      const fact = archiveFactLine(kind, row, linkedOverride) + " — " + head + " بواسطة " + (user.fullName || "-") + " في " + nowFormatted();
      const clean = String(note == null ? "" : note).trim();
      return clean ? fact + " | ملاحظة: " + clean : fact;
    }

    /* الملاحظة اختيارية. لو رجّع null يبقى المستخدم ألغى العملية. */
    function archiveNoteInput(restore) {
      const head = restore ? "إخراج السجل من الأرشيف" : "أرشفة السجل";
      const note = prompt(head + ": ملاحظة إضافية (اختياري). السبب الحقيقي — حالة السجل والمستخدم والوقت — بيتكتب تلقائيًا.", "");
      return note === null ? null : String(note).trim();
    }

    function archiveReasonInput(restore) {
      const reason = prompt(restore ? "اكتب سبب إخراج السجل من الأرشيف:" : "اكتب سبب الأرشفة (بديل الحذف):");
      if (reason === null) return null;
      const clean = cleanArchiveReason(reason);
      if (!clean) {
        showToast(restore ? "يجب كتابة سبب إخراج السجل من الأرشيف" : "يجب كتابة سبب الأرشفة");
        return null;
      }
      return clean;
    }

    const archiveWritesPending = new Set();

    async function writeArchiveTransition(policy, id, patch) {
      if (policy.table !== "transfer_errors") return dbUpdate(policy.table, id, patch);
      const { data, error } = await sb.rpc("set_own_record_archive_v46", {
        p_kind: "error", p_id: realIdOf(id), p_archive: patch.is_archived,
        p_reason: patch.is_archived ? patch.archive_reason : patch.unarchive_reason
      });
      if (error && (error.code === "PGRST202" || error.code === "42883")) {
        throw new Error("أرشفة وإخراج الأخطاء محتاجين ترحيل الأرشيف v46 على قاعدة البيانات.");
      }
      if (error) throw error;
      return data;
    }

    const operationalArchiveShown = new Set();
    function bindOpenListSwitches() {
      const excBtn = document.getElementById("btnExceptionsCompleted");
      if (excBtn && !excBtn.dataset.bound) {
        excBtn.dataset.bound = "1";
        excBtn.addEventListener("click", guard(function () {
          exceptionsCompletedShown = !exceptionsCompletedShown;
          renderExceptionsTable();
        }));
      }
      const relBtn = document.getElementById("btnRelationsReceived");
      if (relBtn && !relBtn.dataset.bound) {
        relBtn.dataset.bound = "1";
        relBtn.addEventListener("click", guard(function () {
          relationsReceivedShown = !relationsReceivedShown;
          renderRelationsTable();
          renderRelationsReceived();
        }));
      }
    }

    function renderOperationalArchives() {
      document.querySelectorAll("[data-archive-view]").forEach((btn) => {
        const kind = btn.dataset.archiveView;
        const policy = ARCHIVE_UI_POLICY[kind];
        const panel = document.getElementById("operationalArchive-" + kind);
        const visible = operationalArchiveShown.has(kind);
        btn.setAttribute("aria-expanded", String(visible));
        panel.hidden = !visible;
        if (!visible) return;
        /* v89 — لوحة أرشيف الأخطاء جوه شاشة الأخطاء، فنفس القاعدة: سطورك إنت بس. */
        const sourceRows = kind === "error"
          ? screenRows(state[policy.collection], policy.owner, "errors")
          : scopeRows(state[policy.collection], policy.owner);
        const rows = sourceRows.filter((row) => row.archived || (kind === "error" && row.resolved));
        panel.innerHTML = `<div class="card-title" style="margin-top:14px;">${kind === "error" ? "الأخطاء المحلولة والمؤرشفة" : "السجلات المؤرشفة"}</div><div class="table-wrap"><table>
          <thead><tr><th>الكود</th><th>الحالة</th><th>سبب الأرشفة</th><th>الإجراء</th></tr></thead>
          <tbody>${rows.map((row) => {
            const entry = {table: policy.table, rawId: row.id};
            const label = kind === "error" ? (row.resolved ? "تم الحل" : "معلق") : kind === "transfer" ? (STATUS_LABELS[row.status]?.text || "-") : "تم الإنزال";
            return `<tr><td><strong>${escapeHtml(row.accN || row.barcode)}</strong></td><td>${escapeHtml(label)}</td>
              <td>${escapeHtml(row.archiveReason || "-")}</td><td>${row.archived
              ? `<button type="button" class="btn-accent" data-restore-id="${escapeHtml(row.id)}" ${canRestoreArchived(entry) ? "" : "disabled"}>إخراج من الأرشيف</button>`
              : `<button type="button" class="btn-warning" data-archive-id="${escapeHtml(row.id)}" ${canArchiveRow(kind, row) ? "" : "disabled"}>أرشفة</button>`}</td></tr>`;
          }).join("") || '<tr><td colspan="4">مفيش سجلات مؤرشفة في نطاقك.</td></tr>'}</tbody></table></div>`;
        panel.querySelectorAll("[data-archive-id]").forEach(b => b.addEventListener("click", guard(() => archiveRecord(kind, b.dataset.archiveId))));
        panel.querySelectorAll("[data-restore-id]").forEach(b => b.addEventListener("click", guard(() => {
          const entry = buildArchiveList().find(x => x.table === policy.table && sameId(x.rawId, b.dataset.restoreId));
          restoreArchiveEntry(entry);
        })));
      });
    }

    function archiveRecord(kind, id) {
      const policy = ARCHIVE_UI_POLICY[kind];
      if (!policy) { showToast("نوع السجل غير معروف"); return; }
      const row = state[policy.collection].find((x) => sameId(x.id, id));
      if (!row) { showToast("مش لاقي السجل ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (!canArchiveKind(kind)) { showToast("ليس لديك صلاحية أرشفة هذا النوع من السجلات"); return; }
      if (!canArchiveRow(kind, row)) { showToast(ARCHIVE_REQUIRES_SAME_DAY ? "الأرشفة متاحة لسجلاتك في نفس يوم التسجيل فقط" : "الأرشفة متاحة لسجلاتك فقط"); return; }
      archiveWholeCode(kind, row);
    }

    /* v63 — أرشفة سطر واحد: مش مستخدمة في التطبيق بعد قاعدة «الكود كله».
       موجودة كمرجع للسلوك القديم لو احتاجنا نرجع له. */
    function archiveSingleRowLegacy(kind, id) {
      if (!canArchiveKind(kind)) { showToast("ليس لديك صلاحية أرشفة هذا النوع من السجلات"); return; }
      const policy = ARCHIVE_UI_POLICY[kind];
      const item = state[policy.collection].find((x) => sameId(x.id, id));
      if (!canArchiveRow(kind, item)) { showToast(ARCHIVE_REQUIRES_SAME_DAY ? "الأرشفة متاحة لسجلاتك في نفس يوم التسجيل فقط" : "الأرشفة متاحة لسجلاتك فقط"); return; }
      const pendingKey = policy.table + ":" + item.id;
      if (item.archived || archiveWritesPending.has(pendingKey)) return;
      const note = archiveNoteInput(false);
      if (note === null) return;
      const reason = composeArchiveReason(kind, item, note, false);
      const user = getCurrentUser();
      const now = nowIso();
      const barcode = kind === "error" ? item.accN : item.barcode;
      const branch = kind === "error" ? item.branch : (kind === "dispatch" ? item.targetBranchName : item.branchName);
      const action = kind === "error" ? "أرشفة سجل خطأ" : (kind === "dispatch" ? "أرشفة حركة إنزال" : (kind === "exception" ? "أرشفة استثناء مكتمل" : "أرشفة التحويل"));
      const patch = { is_archived: true, archive_reason: reason, archived_at: now, archived_by: user.id || null,
        updated_by: user.id || null, updated_at: now };
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      enqueueWrite(action + " " + barcode, async () => {
        try {
          await writeArchiveTransition(policy, item.id, patch);
          item.archived = true;
          item.archiveReason = reason;
          item.archivedAt = now;
          item.archivedAtText = formatTimestamp(now);
          item.archivedByName = user.fullName;
          item.unarchiveReason = "";
          /* v69 — اتشال سطر المراجعة: أعمدة الأرشفة على الصف + حدث ARCHIVED
             اللي بيكتبه تريجر الجدول نفسه. */
          state.archivedItems = buildArchiveList();
          saveState(); renderAll(); showToast("تم نقل السجل إلى الأرشيف");
        } catch (error) { showWriteIssue(screen, writeIssueText("أرشفة السجل",error)); }
        finally { archiveWritesPending.delete(pendingKey); }
      });
    }

    /* v71 — السطر التاني تحت شارة الحالة: بيقول نتيجة الحالة بالعربي،
       عشان السطر المستقر أو الملغي أو الاستثناء ما يبانش كأنه استلام مفتوح.
       نفس أسلوب شيت أخطاء الفروع في v70: شارة + سطر صغير تحتها. */
    function transferStatusNote(t) {
      if (!t) return "";
      switch (t.status) {
        case "delivered_to_sorting":
          return t.deliveredAtText ? "سُلم للفرز: " + t.deliveredAtText : "سُلم للفرز";
        case "cancelled":
          return "ملغي" + (t.cancelReason ? ": " + t.cancelReason : "") +
            (t.cancelledByName && t.cancelledByName !== "-" ? " — " + t.cancelledByName : "");
        case "accepted_exception":
          return t.exceptionGrantedBy ? "الاستثناء من: " + t.exceptionGrantedBy : "استثناء مقبول";
        case "pending_relations":
          return t.relationsRepName ? "مسؤول العلاقات: " + t.relationsRepName : "بانتظار العلاقات العامة";
        case "pending_error": {
          /* v227 — بعد «تم تحويل الحالة» أو الإنزال الخطأ بيتقفل والكود بينزل للفرع،
             فالسطر كان بيفضل يقول «الخطأ مسجل في شيت الأخطاء» وهو مش مسجل فيه.
             بنقول الحقيقة: خطأ مفتوح ← في الشيت، وإلا ← نزل للفرع. */
          const hasOpenError = (state.errors || []).some(function (e) {
            return e && !e.archived && !e.resolved && String(e.accN) === String(t.barcode);
          });
          const dispatchAt = hasOpenError || !window.latestDispatchAtForCode ? "" : window.latestDispatchAtForCode(t.barcode);
          return dispatchAt ? "اتنزل للفرع: " + (formatTimestamp(dispatchAt) || "") : "الخطأ مسجل في شيت الأخطاء";
        }
        case "dispatched_to_branch": {
          const at = window.latestDispatchAtForCode ? window.latestDispatchAtForCode(t.barcode) : "";
          return at ? "اتنزل للفرع: " + (formatTimestamp(at) || "") : "اتنزل للفرع";
        }
        default:
          return "";
      }
    }

    /* v237 — البحث في سجل الاستلام بيقرا من القاعدة على كل التاريخ،
       مش من الشريحة المحمّلة. نتيجة البحث بتتحفظ هنا ومش بتلمس state. */
    let remoteSearch = { q: "", rows: [], loading: false, error: "" };

    function renderTransfersTable() {
      const rawQ = (document.getElementById("searchTransfersInput").value || "").trim();
      const q = rawQ.toLowerCase();
      /* v71 — السجل ده مش مقصور على اللي استلمته انت ولا على حالة معينة: كل تحويل
         غير مؤرشف بيظهر هنا بأي حالة ومهما كان اللي استلمه (الاستلام من شاشة الأخطاء
         أو العلاقات أو الاستثناءات كله بيظهر). الأرشيف ليه سجله لوحده،
         والصلاحيات على قراءة الصفوف نفسها بتفضل زي ما هي في قاعدة البيانات. */
      const hits = function (code, branch) {
        return !q || String(code || "").toLowerCase().indexOf(q) !== -1 || String(branch || "").toLowerCase().indexOf(q) !== -1;
      };
      /* v237 — القايمة في الرئيسية أكواد النهاردة بس (بتوقيت القاهرة)؛
         الأقدم بيتشال من العرض ويفضل موجود في السجل والبحث. */
      const todayKey = (typeof toCairoDateStr === "function") ? toCairoDateStr(new Date()) : "";
      const isTodayRow = function (t) {
        if (!todayKey) return true;
        const day = (typeof toCairoDateStr === "function") ? toCairoDateStr(t.createdAt || "") : "";
        return !day || day === todayKey;
      };
      const transferRows = state.transfers
        .filter((t) => !t.archived && hits(t.barcode, t.branchName))
        .filter((t) => q || isTodayRow(t))
        .map((t) => ({ kind: "transfer", at: t.createdAt || "", row: t }));
      /* v73 — الخطأ المسجل بالايد من غير تحويل مربوط: مفيش له صف في transfers،
         فكان بيغيب عن السجل تمامًا رغم إنه تسجيل عمله المستخدم بنفسه.
         بيتعرض هنا كسطر بحالته الحقيقية، ومن غير أي كتابة على transfers:
         مفيش استلام بيتخترع ومفيش صف بيتعمل من الشاشة. */
      const manualRows = (state.errors || [])
        .filter(function (e) {
          return e && !e.archived && !e.transferId &&
            !state.transfers.some(function (t) { return t.barcode === e.accN; });
        })
        .filter(function (e) { return hits(e.accN, e.branch); })
        .map((e) => ({ kind: "manualError", at: e.createdAt || "", row: e }));
      /* v91 — نفس قاعدة باقي القوائم: «سجلي» = التحويلات اللي استلمتها إنت
         والأخطاء اليدوية اللي سجلتها، و«كل السجلات» = كل اللي وصل للصفحة.
         السطر اليدوي مالوش تحويل، فمالكه هنا هو اللي سجّله. */
      const allRows = transferRows.concat(manualRows)
        .sort((a, b) => String(b.at).localeCompare(String(a.at)));
      const receivingAll = scopeChoice("receiving") === "all";
      let rows = receivingAll
        ? allRows
        : allRows.filter((item) => (item.kind === "manualError"
            ? ownRows([item.row], "createdBy").length === 1
            : ownRows([item.row], "receivedBy").length === 1));

      /* v237 — بحث بالكود على كل التاريخ: استعلام مباشر وقت البحث */
      if (rawQ.length >= 4 && remoteSearch.q !== rawQ && !remoteSearch.loading) {
        const want = rawQ;
        remoteSearch = { q: want, rows: [], loading: true, error: "" };
        (async function () {
          try {
            const res = await sb.from("transfers").select("*")
              .ilike("barcode_full", "%" + want + "%")
              .order("received_at", { ascending: false })
              .limit(50);
            if (res && res.error) throw res.error;
            const mapped = ((res && res.data) || []).map(mapTransferRow);
            remoteSearch = { q: want, rows: mapped, loading: false, error: "" };
          } catch (e) {
            remoteSearch = { q: want, rows: [], loading: false, error: String((e && e.message) || e) };
          }
          try { renderTransfersTable(); } catch (e) { /* الرسم نفسه بيتحمل */ }
        })();
      }
      if (rawQ && remoteSearch.rows.length) {
        const seen = {};
        rows.forEach(function (item) { if (item.row && item.row.id != null) seen[String(item.row.id)] = true; });
        const extra = remoteSearch.rows
          .filter(function (t) { return t && !t.archived && !seen[String(t.id)]; })
          .map(function (t) { return { kind: "transfer", at: t.createdAt || "", row: t }; });
        if (extra.length) {
          rows = rows.concat(extra).sort((a, b) => String(b.at).localeCompare(String(a.at)));
        }
      }

      /* v92 — رسالة الجدول الفاضي بتتكلم عن الجدول ده بالظبط: النطاق الحالي
         والبحث الحالي. ولو البحث مالوش نتيجة في «سجلي» بتقول كام سطر مطابق
         بره النطاق، عشان يبان إن فيه حاجة مستخبية مش إن الجدول بايظ. */
      const scopeLabel = receivingAll ? "كل السجلات" : "سجلي";
      let emptyText;
      if (q) {
        emptyText = `مفيش تحويل مطابق لـ «${rawQ}» في «${scopeLabel}».`;
        if (!receivingAll && allRows.length) {
          const n = allRows.length;
          const nText = n === 1 ? "سطر واحد مطابق" : (n === 2 ? "سطرين مطابقين" : `${n} سطور مطابقة`);
          emptyText += ` فيه ${nText} في «كل السجلات».`;
        }
      } else if (remoteSearch.loading) {
        emptyText = "بيدور في كل التاريخ…";
      } else {
        emptyText = receivingAll
          ? "مفيش أي تحويل مستلم النهاردة. ابحث بالكود لو عايز أكواد أقدم."
          : "مفيش تحويلات مستلمة باسمك النهاردة. ابحث بالكود، أو حوّل على «كل السجلات» تشوف شغل باقي المراجعين.";
      }

      /* v238 — ترقيم: ٢٠ صف في الصفحة افتراضيًا (٢٠/٥٠/١٠٠) */
      const pgTransfers = (window.AlfaPager && typeof window.AlfaPager.slice === "function")
        ? window.AlfaPager.slice("receiving", rows) : null;
      if (pgTransfers) {
        rows = pgTransfers.rows;
        try { window.AlfaPager.mount("receiving", document.getElementById("transfersTableBody"), pgTransfers); } catch (e) {}
      }
      document.getElementById("transfersTableBody").innerHTML =
        rows
          .map((item) => {
            if (item.kind === "manualError") {
              const e = item.row;
              const open = !e.resolved;
              const editable = canEditErrorRecord(e);
              /* v74 — نفس زرار «تم الحل» اللي في شيت الأخطاء: نفس النافذة،
                 نفس فحص الصلاحية، ونفس الكتابة. السطر ده مالوش تحويل،
                 فمفيش زرار حالة تحويل ومفيش أي إيهام بإن فيه. */
              const canResolveError = !errorIsClosed(e) && hasPerm("transfer.resolve_pending");
              /* v75 — الحالة هنا بقت ممكنة: الاعتماد بيعمل استلام للكود بالحالة المختارة. */
              const canChangeStatus = !errorIsClosed(e) && hasPerm("transfer.receive");
              const statusTitle = errorIsClosed(e)
                ? "السجل مقفول خلاص"
                : (canChangeStatus
                    ? "تغيير حالة السطر: بيعمل استلام للكود بالحالة اللي تختارها (مفيش تحويل مربوط بيه دلوقتي)"
                    : "تغيير الحالة بيعمل استلام للكود، ومحتاج صلاحية الاستلام");
              const resolveTitle = errorIsClosed(e)
                ? "السجل مقفول خلاص"
                : (canResolveError ? "قفل سجل الخطأ — نفس زرار «تم الحل» في شيت الأخطاء" : "محتاج صلاحية حل التحويلات المعلقة");
              const editTitle = editable
                ? "تعديل بيانات الخطأ في شيت الأخطاء"
                : "التعديل متاح لتصحيح الخطأ المفتوح حسب الصلاحية، أو في نفس يوم التسجيل وللمسجل نفسه";
              return `
              <tr>
                <td><strong>${escapeHtml(e.accN)}</strong></td>
                <td>${escapeHtml(e.patientName || "")}</td>
                <td>${escapeHtml(e.contract || "")}</td>
                <td>${escapeHtml(e.branch || "-")}</td>
                <td>${e.codeYear ? escapeHtml(e.codeYear) + " / " + escapeHtml(e.codeMonth) : "-"}</td>
                <td><span class="badge ${open ? "b-red" : "b-green"}">خطأ مسجل</span><div style="font-size:10px;color:var(--muted);margin-top:3px;">${open ? "معلق في شيت الأخطاء — مفيش تحويل مربوط" : "اتحل في شيت الأخطاء"}</div></td>
                <td title="${escapeHtml(e.createdByName || "-")}">${escapeHtml(e.createdByName || "-")}</td>
                <td>${escapeHtml(e.createdAtText || "-")}</td>
                <td style="white-space:nowrap;">
                  <button type="button" class="btn-info" style="padding: 4px 8px; font-size: 11px;" title="${statusTitle}" data-onclick="openManualErrorStatusModal('${escapeHtml(e.id)}')" ${canChangeStatus ? "" : "disabled"}>تعديل الحالة</button>
                  <button type="button" class="btn-light" style="padding: 4px 8px; font-size: 11px;" title="${editTitle}" data-onclick="editErrorPrompt('${escapeHtml(e.id)}')" ${editable ? "" : "disabled"}>تعديل الخطأ</button>
                  <button type="button" class="btn-primary" style="padding: 4px 8px; font-size: 11px;" title="${resolveTitle}" data-onclick="markErrorDeliveredAndArchive('${escapeHtml(e.id)}')" ${canResolveError ? "" : "disabled"}>تم الحل</button>
                </td>
              </tr>
            `;
            }
            const t = item.row;
            const st = STATUS_LABELS[t.status] || { text: t.status, cls: "b-gray" };
            const statusNote = transferStatusNote(t);
            const editable = canEditTransferRow(t);
            return `
              <tr>
                <td><strong>${escapeHtml(t.barcode)}</strong></td>
                <td>${escapeHtml(t.patientName || "")}</td>
                <td>${escapeHtml(t.contract || "")}</td>
                <td>${escapeHtml(t.branchName || "-")}</td>
                <td>${escapeHtml(t.year)} / ${escapeHtml(t.month)}</td>
                <td><span class="badge ${st.cls}">${escapeHtml(st.text)}</span>${statusNote ? `<div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(statusNote)}</div>` : ""}${t.receiptNotes ? `<div style="font-size:10px;color:var(--primary);margin-top:3px;">ملاحظة: ${escapeHtml(t.receiptNotes)}</div>` : ""}</td>
                <td title="استلمه ${escapeHtml(t.receivedByName || "-")} بتاريخ ${escapeHtml(t.createdAtText || "-")}">${escapeHtml(t.receivedByName)}</td>
                <td>${escapeHtml(t.createdAtText)}</td>
                <td>
                  <button type="button" class="btn-light" style="padding: 4px 8px; font-size: 11px;" title="${editable ? "تعديل حالة التحويل" : "التعديل متاح لتصحيح التحويل المعلق حسب الصلاحية، أو في نفس يوم التسليم وللمستلم نفسه"}" data-onclick="openStatusEditModal('${escapeHtml(t.id)}')" ${editable ? "" : "disabled"}>تعديل</button>
                  <button type="button" class="btn-warning" style="padding: 4px 8px; font-size: 11px;" data-onclick="archiveRecord('transfer', '${escapeHtml(t.id)}')" ${canArchiveRow("transfer", t) ? "" : "disabled"}>أرشفة</button>
                </td>
              </tr>
            `;
          })
          .join("") || `<tr><td colspan="9" style="text-align:center; color: var(--muted);">${escapeHtml(emptyText)}</td></tr>`;
    }

    function getFilteredErrorsForSelectedBranch() {
      const branchFilter = document.getElementById("filterErrorBranch").value;
      /* v96 — خانة بحث في الشيت. نفس أعمدة الجدول اللي بتهم المستخدم:
         الكود، اسم المريض، التعاقد، نوع الخطأ، المطلوب، الفرع، واللي سجّله. */
      const searchEl = document.getElementById("searchErrorsInput");
      const q = String(searchEl ? searchEl.value : "").trim().toLowerCase();
      const hitSearch = (e) => !q || [
        e.accN, e.patientName, e.contract, e.mistake, e.notes,
        e.branch, e.branchCode, e.createdByName
      ].map((v) => String(v == null ? "" : v)).join(" ").toLowerCase().indexOf(q) !== -1;
      /* الشيت هو شغل مفتوح: اللي اتحل أو اتأرشف مش بيظهر فيه (بيظهر في التقارير) */
      const rows = screenRows(state.errors, "createdBy", "errors")
        .filter((e) => !e.archived && !e.resolved && (!branchFilter || String(e.branchCode) === String(branchFilter)))
        .filter(hitSearch);
      const bObj = BRANCHES.find((b) => Number(b.code) === Number(branchFilter));
      const branchLabel = branchFilter
        ? (bObj ? `${bObj.name} (${formatBranch3(bObj.code)})` : `فرع ${branchFilter}`)
        : "كل الفروع";
      return { rows, branchFilter, branchLabel };
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.ARCHIVE_UI_POLICY = ARCHIVE_UI_POLICY;
  root.archiveNoteInput = archiveNoteInput;
  root.archiveRecord = archiveRecord;
  root.archiveWritesPending = archiveWritesPending;
  root.bindOpenListSwitches = bindOpenListSwitches;
  root.canArchiveRow = canArchiveRow;
  root.canUseArchiveRow = canUseArchiveRow;
  root.childrenSummary = childrenSummary;
  root.cleanArchiveReason = cleanArchiveReason;
  root.closeStatusEditModal = closeStatusEditModal;
  root.codeChildren = codeChildren;
  root.composeArchiveReason = composeArchiveReason;
  root.getFilteredErrorsForSelectedBranch = getFilteredErrorsForSelectedBranch;
  root.installActionBarArrows = installActionBarArrows;
  root.isMissingReceiptNotesColumn = isMissingReceiptNotesColumn;
  root.operationalArchiveShown = operationalArchiveShown;
  root.receiptNotesUnsupported = receiptNotesUnsupported;
  root.receivingInProgress = receivingInProgress;
  root.renderOperationalArchives = renderOperationalArchives;
  root.renderTransfersTable = renderTransfersTable;
  root.scheduleReceiptActionJump = scheduleReceiptActionJump;
  root.syncModalConditionalFields = syncModalConditionalFields;
  root.updateReceiptProgress = updateReceiptProgress;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.confirmAndAddTransfer = confirmAndAddTransfer;
  root.confirmStatusModal = confirmStatusModal;
  root.restoreWholeCode = restoreWholeCode;
  root.writeArchiveTransition = writeArchiveTransition;
  root.fetchTransferByCode = fetchTransferByCode;
  root.fetchOpenException = fetchOpenException;
  root.openExceptionMessage = openExceptionMessage;
  root.markCodeDispatched = markCodeDispatched;
  root.transferOfCode = transferOfCode;
  root.archiveWholeCode = archiveWholeCode;

  /* ===== v216 — مستمعين إدخال الاستلام (الباركود وشريط الأزرار) =====
     اتنقلوا من bindEvents في js/core/05-main-app.js زي ما هم (سطور 266–330 قبل النقل)،
     بنفس الترتيب ونفس الخيارات. */
  /* ===== v247 — الكود بيغيّر «الفرع اللي بتستلم منه» لوحده =====
     الشغل بيمشي فرع فرع: تمسح كود، الفرع فوق يتحوّل لفرعه، وتستلم كل أكواد
     الفرع ده. ولو جيت تمسح كود من فرع تاني والفرع اللي انت فيه لسه فيه
     تحويلات ما استلمتش، بتطلع رسالة بالباقي قبل ما الفرع يتغيّر. */
  let autoBranchBusy = false;

  /* كود الفرع بالشكل اللي البرنامج نفسه بيستخدمه في القايمة والحالة */
  function branchEntryOf(code) {
    const want = String(code == null ? "" : code).replace(/\D/g, "");
    const list = (typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES)) ? BRANCHES : [];
    for (let i = 0; i < list.length; i++) {
      if (String(list[i].code).replace(/\D/g, "") === want) return list[i];
    }
    return null;
  }

  function branchStateCode() {
    try { return String(cashState.ajelBranch || ""); } catch (e) { return ""; }
  }

  function sameBranch(a, b) {
    const x = String(a == null ? "" : a).replace(/\D/g, "");
    const y = String(b == null ? "" : b).replace(/\D/g, "");
    return x !== "" && x === y;
  }

  function missingOfBranch(code) {
    try {
      const st = (typeof cashAjelStats === "function") ? cashAjelStats(String(code)) : null;
      return ((st && st.missing) || []).map((r) => String(r.code)).filter(Boolean);
    } catch (e) { return []; }
  }

  /* بيغيّر الفرع بالكود اللي البرنامج متعوّد عليه، ولو الطريق الأول ما نفعش
     بينده cashSetAjelBranch على طول */
  function setAjelBranchTo(entry, rawCode) {
    const canonical = entry ? String(entry.code) : String(rawCode);
    let picked = false;
    if (typeof cashBranchPick === "function") {
      try { cashBranchPick(canonical); } catch (e) { /* بنكمل بالطريق التاني */ }
      picked = sameBranch(branchStateCode(), canonical);
    }
    if (!picked && typeof cashSetAjelBranch === "function") {
      const prevJump = (function () { try { return Boolean(cashState.ajelJump); } catch (e) { return false; } })();
      try {
        if (typeof cashState === "object" && cashState) cashState.ajelJump = true;
        cashSetAjelBranch(canonical);
      } catch (e) { /* مش قادرين نغيّر */ }
      try { if (typeof cashState === "object" && cashState) cashState.ajelJump = prevJump; } catch (e) {}
    }
    /* نص الخانة فوق: شكل الكود + الاسم */
    try {
      const inp = document.getElementById("ajelBranchSearch");
      if (inp && entry) inp.value = formatBranch3(entry.code) + " - " + entry.name;
    } catch (e) {}
  }

  async function autoBranchFromBarcode(raw) {
    const text = String(raw || "").trim();
    if (!text) return;
    let p = null;
    try { p = parseCode(text); } catch (e) { p = null; }
    if (!p || !p.valid || !p.branchCode) return;
    if (autoBranchBusy) return;

    const code = String(p.branchCode);
    const cur = branchStateCode();

    /* نفس الفرع: مفيش تغيير ومفيش رسالة */
    if (cur && sameBranch(cur, code)) return;

    const entry = branchEntryOf(code);
    const goNew = function () { setAjelBranchTo(entry, code); };

    /* مفيش فرع متأكد قبل كده: بنغيّر على طول */
    if (!cur) { goNew(); return; }

    const left = missingOfBranch(cur);
    if (!left.length) { goNew(); return; }

    if (typeof alfaConfirm !== "function") { goNew(); return; }
    const curEntry = branchEntryOf(cur);
    const curLabel = curEntry ? (formatBranch3(curEntry.code) + " - " + curEntry.name) : ("فرع " + cur);

    autoBranchBusy = true;
    let ok = true;
    try {
      ok = await alfaConfirm({
        title: "تحويلات لم يتم استلامها — " + curLabel,
        text: "فاضل " + left.length + " تحويل ما استلمتش في الفرع ده: " + left.join(" · ") +
          " — تحب تغيّر الفرع للكود الجديد وتسيبهم؟",
        badge: left.length + " تحويل",
        okText: "غيّر الفرع",
        cancelText: "إلغاء",
        danger: false
      });
    } catch (e) { ok = true; }
    autoBranchBusy = false;

    if (ok) {
      goNew();
    } else {
      /* يفضل على الفرع الحالي، والكود الجديد يتشال عشان مايتسجلش على الفرع الغلط */
      const field = document.getElementById("barcodeInput");
      if (field) { field.value = ""; field.focus(); }
      try { updateParsedPreview(); } catch (e) {}
    }
  }
  root.autoBranchFromBarcode = autoBranchFromBarcode;

  function bindReceivingEntryEvents() {
      const bcInput = document.getElementById("barcodeInput");
      bcInput.addEventListener("input", guard(() => {
        const now = Date.now();
        noteBarcodeBurst(now);
        updateParsedPreview();
        /* v150 — مفيش نطة تلقائية على أزرار الحالة أثناء الكتابة: كانت بتنقل
           التركيز في نص الكود، وأول رقم بعده كان بيمسح اللي اتكتب. النطة بقت
           بالإنتر اللي المستخدم بيدوسه (أو سطر الماسح اللي بيبعت إنتر). */
        if (barcodeJumpTimer) { clearTimeout(barcodeJumpTimer); barcodeJumpTimer = null; }
        /* كود جديد في الخانة = اللوحة المفتوحة بقت لكود تاني */
        if (reAddTarget && bcInput.value.trim() !== reAddTarget.code) closeReAddPanel();
        /* v245 — الفرع فوق بيتغيّر لوحده على فرع الكود */
        autoBranchFromBarcode(bcInput.value);
      }));
      RECEIPT_FIELDS.forEach(id => {
        const field = document.getElementById(id);
        ["input","change"].forEach(event => field.addEventListener(event, guard(() => receiptIssue(id,""))));
      });
      /* v81 — إنتر في خانة الباركود:
         - لو جاي مع الماسح نفسه (في نفس لحظة الإدخال) ما بيقبلش حاجة، بينط بس
           على أزرار الحالة، عشان المسح لوحده ما يسجلش استلام من غير اختيار.
         - لو الكود مستقر (المستخدم هو اللي داس) بيقبل «تحويل صحيح» على طول. */
      bcInput.addEventListener("keydown", guard((e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        updateParsedPreview();
        const raw = bcInput.value.trim();
        if (!raw) return;
        const bad = receiptCodeIssue(raw);
        if (bad) { receiptIssues({ barcodeInput: bad }); return; }
        /* v87 — إنتر في خانة الباركود بينزّل التركيز على أزرار الحالة وبس.
           مفيش أي حفظ من إنتر واحد: تختار بالأسهم، وإنتر التاني ينفّذ اللي واقف عليه. */
        if (barcodeJumpTimer) { clearTimeout(barcodeJumpTimer); barcodeJumpTimer = null; }
        jumpToReceiptActions();
        showToast("اختر الحالة بالأسهم، وبعدين إنتر ينفّذ اللي واقف عليه");
      }));

      /* v81 — لو المسح غلط وقرر يمسح كود تاني وهو واقف على الأزرار:
         أول رقم بيرجّع التركيز للخانة ويكمّل فيه، بدل ما يضيع. */
      const receiptActions = document.querySelector("#screen-receiving .action-bar");
      if (receiptActions) {
        receiptActions.addEventListener("keydown", guard((e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (!e.key || e.key.length !== 1 || !/[0-9]/.test(e.key)) return;
          e.preventDefault();
          /* v150 — بنرجّع التركيز للخانة ونكمّل على اللي مكتوب. مسح الكود
             بيحصل بس لو اللي في الخانة كود كامل صحيح (يعني مسح جديد بيبدأ). */
          const current = String(bcInput.value || "").trim();
          let complete = false;
          try { complete = Boolean(current) && parseCode(current).valid; } catch (err) { complete = false; }
          bcInput.focus();
          if (complete) bcInput.value = "";
          bcInput.value += e.key;
          const seededAt = Date.now();
          noteBarcodeBurst(seededAt);
          updateParsedPreview();
          if (barcodeShouldJump()) scheduleReceiptActionJump();
        }));
      }

      /* v83 — نفس التنقل بالأسهم في صف الحالة وصفوف اللوحات (الملاحظات/الاستثناءات) */
      document.querySelectorAll("#screen-receiving .action-bar").forEach(installActionBarArrows);
      /* v98 — نفس التنقل جوه كل النوافذ كمان (تم الحل، تم تحويل الحالة، الصلاحيات،
         الأرشيف، تعديل الخطأ، وغيرها). الأسهم بتتنقل بين أزرار النافذة بس،
         ولو التركيز جوه خانة نص أو قائمة الأسهم بتفضل شغالة عادي جوه الخانة
         (نفس قاعدة v83)، وEnter بينفّذ الزرار اللي عليه التركيز. */
      document.querySelectorAll(".modal-backdrop .action-bar").forEach(installActionBarArrows);
  }
  root.bindReceivingEntryEvents = bindReceivingEntryEvents;
  
    /* v216 — شاشة الاستلام وأزرارها: اتقسمت من bindEvents زي ما هي، بنفس الترتيب. */
    function bindReceivingScreenEvents() {
      document.getElementById("btnReceiveOnBehalf").addEventListener("click", guard(window.openReceiveOnBehalf));
      document.getElementById("btnConfirmReceiveOnBehalf").addEventListener("click", guard(window.confirmReceiveOnBehalf));
      document.getElementById("btnCancelReceiveOnBehalf").addEventListener("click", guard(window.closeReceiveOnBehalf));
      document.getElementById("btnValidSorting").addEventListener("click", guard(() => confirmAndAddTransfer("delivered_to_sorting")));
      document.getElementById("btnMarkError").addEventListener("click", guard(() => confirmAndAddTransfer("pending_error")));
      document.getElementById("btnMarkRelations").addEventListener("click", guard(() => {
        const bad = receiptCodeIssue(document.getElementById("barcodeInput").value.trim());
        if (bad) { receiptIssues({barcodeInput:bad}); return; }
        document.getElementById("panelException").classList.remove("open");
        document.getElementById("panelRelations").classList.add("open");
        receiptIssue("relRepSelect", "");
        updateRelationsRepHint("relRepSelect");
      }));
      document.getElementById("btnCancelRelationsPanel").addEventListener("click", guard(() => {
        document.getElementById("panelRelations").classList.remove("open");
        focusBarcodeField(true);
      }));
      document.getElementById("btnAcceptException").addEventListener("click", guard(() => {
        const bad = receiptCodeIssue(document.getElementById("barcodeInput").value.trim());
        if (bad) { receiptIssues({barcodeInput:bad}); return; }
        document.getElementById("panelRelations").classList.remove("open");
        document.getElementById("panelException").classList.add("open");
      }));
      document.getElementById("btnCancelExceptionPanel").addEventListener("click", guard(() => {
        document.getElementById("panelException").classList.remove("open");
        focusBarcodeField(true);
      }));
      document.getElementById("btnConfirmReAdd").addEventListener("click", guard(() => { submitReAdd(); }));
      document.getElementById("btnCancelReAdd").addEventListener("click", guard(() => {
        closeReAddPanel();
        focusBarcodeField(true);
      }));
      document.getElementById("btnSaveRelations").addEventListener("click", guard(() => {
        const rep = resolveRelationsRepName(document.getElementById("relRepSelect").value);
        const notes = document.getElementById("relNotesInput").value.trim();
        confirmAndAddTransfer("pending_relations", { relationsRep: rep, relationsNotes: notes });
      }));
      ["relRepSelect", "modalRelRep"].forEach((id) => {
        const field = document.getElementById(id);
        if (field) field.addEventListener("input", guard(() => updateRelationsRepHint(id)));
      });
      document.getElementById("btnSaveException").addEventListener("click", guard(() => {
        /* v222 — خانة «المسؤول عن الاستثناء داخل الشركة» اتشالت من اللوحة،
           والقيمة بتبعت null للسجلات الجديدة. نافذة تعديل الحالة زي ما هي. */
        const grantedBy = document.getElementById("excGrantedBy").value.trim();
        const notes = document.getElementById("excNotes").value.trim();
        confirmAndAddTransfer("accepted_exception", {
          exceptionGrantedBy: grantedBy,
          exceptionInternalResp: null,
          exceptionNotes: notes
        });
      }));
      document.getElementById("searchTransfersInput").addEventListener("input", guard(renderTransfersTable));
      const timelineBtn = document.getElementById("btnCodeTimeline");
      timelineBtn.addEventListener("mousedown", guard((e) => e.preventDefault()));
      timelineBtn.addEventListener("click", guard(() => window.openCodeTimeline()));
      const slipBtn = document.getElementById("btnPrintSlip");
      if (slipBtn) {
        /* mousedown بيتمنع عشان الفوكس يفضل في خانة الكود زي «تاريخ الكود» */
        slipBtn.addEventListener("mousedown", guard((e) => e.preventDefault()));
        slipBtn.addEventListener("click", guard(() => window.printCodeSlip()));
      }
      document.getElementById("btnCloseCodeTimeline").addEventListener("click", guard(() => window.closeCodeTimeline()));
      document.getElementById("searchRelationsInput").addEventListener("input", guard(renderRelationsTable));
    }

  root.bindReceivingScreenEvents = bindReceivingScreenEvents;
  })(window);
