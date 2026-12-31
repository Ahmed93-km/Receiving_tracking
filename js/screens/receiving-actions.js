/* ===== receiving-actions.js =====
   الاستلام: تأكيد الاستلام وحفظ بياناته، شريط الأزرار، ومستمعين شاشة الاستلام

   جزء من receiving-actions.js اللي كان ١٢٧ كيلو — الدوال اتقسمت زي ما هي
   من غير أي تغيير في المنطق، وكل اسم لسه على window زي الأول.
   بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('receiving-actions.js', 'receiving');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const fetchOpenException = (...a) => root.fetchOpenException(...a);
  const openExceptionMessage = (...a) => root.openExceptionMessage(...a);
  const renderTransfersTable = (...a) => root.renderTransfersTable(...a);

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
      /* v258 — لو الكود مش في التقرير المحمّل، الاسم والشركة كانوا بيتسجلوا
         NULL في القاعدة. بنجيبهم من سطر الخطأ المسجل بنفس الكود كمان، قبل ما
         نبني صف التحويل. المبلغ زي ما هو: مش بيتسجل. */
      const profileFallback = (typeof window.transferDisplayProfile === "function")
        ? window.transferDisplayProfile({ barcode: code }) : null;
      const profileName = String((reportProfile && reportProfile.patientName) || (profileFallback && profileFallback.patientName) || "").trim();
      const profileCompany = String((reportProfile && reportProfile.company) || (profileFallback && profileFallback.contract) || "").trim();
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
        patientName: profileName,
        contract: profileCompany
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

  /* الأسماء اللي بره الملف بينادي عليها */
  root.actionBarButtons = actionBarButtons;
  root.installActionBarArrows = installActionBarArrows;
  root.scheduleReceiptActionJump = scheduleReceiptActionJump;
  root.receiptNotesUnsupported = receiptNotesUnsupported;
  root.isMissingReceiptNotesColumn = isMissingReceiptNotesColumn;
  root.transferProfileUnsupported = transferProfileUnsupported;
  root.isMissingTransferColumn = isMissingTransferColumn;
  root.atomicChildPayload = atomicChildPayload;
  root.insertTransferRowSafely = insertTransferRowSafely;
  root.receivingInProgress = receivingInProgress;
  root.receivingNeedsConfirmation = receivingNeedsConfirmation;
  root.updateReceiptProgress = updateReceiptProgress;
  root.confirmAndAddTransfer = confirmAndAddTransfer;
  root.saveConfirmedReceiptDetails = saveConfirmedReceiptDetails;
  root.autoBranchBusy = autoBranchBusy;
  root.branchEntryOf = branchEntryOf;
  root.branchStateCode = branchStateCode;
  root.sameBranch = sameBranch;
  root.missingOfBranch = missingOfBranch;
  root.setAjelBranchTo = setAjelBranchTo;
  root.autoBranchFromBarcode = autoBranchFromBarcode;
  root.bindReceivingEntryEvents = bindReceivingEntryEvents;
  root.bindReceivingScreenEvents = bindReceivingScreenEvents;
})(window);
