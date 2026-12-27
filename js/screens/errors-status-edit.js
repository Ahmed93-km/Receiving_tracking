/* ===== v216 — «تم تحويل الحالة» ونافذة تعديل الخطأ =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 4905–5679 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل errors. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('errors-status-edit.js', 'errors');

    /* ============================================================
       v97 — «تم تحويل الحالة»: إنزال الكود للفرع + قفل سجل الخطأ في خطوة واحدة.
       نفس مسار شاشة الإنزال بالحرف: نفس الصلاحية (dispatch.create)، نفس شرط
       وجود تحويل غير مؤرشف، نفس الحالات المسموحة، نفس جدول branch_dispatches،
       ونفس حدث دورة الحياة اللي بيظهر في تاريخ الكود. الفرق الوحيد إن
       المستخدم مش لازم يروح للشاشة ويكتب الكود تاني.
       ============================================================ */
    let transferCaseTargetId = null;
    let transferCaseOpener = null;

    function transferCaseIssue(message) {
      const el = document.getElementById("transferCaseIssue");
      if (!el) return;
      el.textContent = message || "";
      el.hidden = !message;
    }

    /* v227 — سجل الخطأ ممكن يكون قديم وتحويله مش في شريحة الشاشة، فالإنزال كان
       بيرفض كود موجود في القاعدة. بنجيب الصف من القاعدة بنداء واحد بالباركود
       (نفس اللي بيعمله مسار الأرشفة)، والرفض بقى للحالة اللي فعلًا مفيش تحويل. */
    async function linkedTransferForError(err) {
      if (!err) return null;
      const local = state.transfers.find((t) => err.transferId && sameId(t.id, err.transferId) && !t.archived)
        || state.transfers.find((t) => t.barcode === err.accN && !t.archived)
        || null;
      if (local) return local;
      const fetched = await window.fetchTransferByCode(err.accN);
      return fetched && !fetched.archived ? fetched : null;
    }

    /* v100 — الإنزال ممكن ينجح والقفل يفشل (أو الشبكة تقطع بعد الإنزال).
       عشان كده قبل أي إنزال جديد بندوّر على سطر إنزال مطابق: محليًا الأول،
       وبعدين في القاعدة نفسها، عشان ما يتكتبش سطرين لنفس الكود ونفس الفرع. */
    async function findExistingDispatch(barcode, targetCode) {
      const local = (state.dispatches || []).find(function (d) {
        return !d.archived && String(d.barcode) === String(barcode) && String(d.targetBranchCode) === String(targetCode);
      });
      if (local) return local;
      try {
        const res = await sb.from("branch_dispatches").select("id")
          .eq("barcode_full", String(barcode))
          .eq("target_branch_code", String(targetCode))
          .eq("is_archived", false)
          .limit(1);
        if (res && !res.error && Array.isArray(res.data) && res.data.length) {
          return { id: res.data[0].id, fromDb: true };
        }
      } catch (e) {
        console.warn("[app] تعذر البحث عن سطر إنزال سابق", e);
      }
      return null;
    }

    function bindTransferCaseKeys() {
      const modal = document.getElementById("transferCaseModal");
      if (!modal || modal.dataset.keysBound) return;
      modal.dataset.keysBound = "1";
      document.addEventListener("keydown", guard(function (e) {
        if (!modal.classList.contains("open")) return;
        if (e.key === "Escape") { e.preventDefault(); window.closeTransferCaseModal(); return; }
        if (e.key === "Enter") {
          const el = document.activeElement;
          if (el && (el.tagName === "BUTTON" || el.tagName === "SELECT") && modal.contains(el)) return;
          e.preventDefault();
          window.confirmTransferCase();
          return;
        }
        if (e.key === "Tab") {
          const ok = document.getElementById("btnConfirmTransferCase");
          const cancel = document.getElementById("btnCancelTransferCase");
          const btns = [ok, cancel].filter(Boolean);
          if (btns.length < 2) return;
          if (e.shiftKey && document.activeElement === btns[0]) { e.preventDefault(); btns[btns.length - 1].focus(); }
          else if (!e.shiftKey && document.activeElement === btns[btns.length - 1]) { e.preventDefault(); btns[0].focus(); }
        }
      }));
      modal.addEventListener("click", guard(function (e) {
        if (e.target === modal) window.closeTransferCaseModal();
      }));
    }

    window.openTransferCaseModal = async function (id) {
      const err = state.errors.find((x) => sameId(x.id, id));
      if (!err) { showToast("مش لاقي سجل الخطأ ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (!requirePerm("dispatch.create", "ليس لديك صلاحية إنزال التحويلات")) return;
      if (errorIsClosed(err)) { showToast("السجل ده مقفول خلاص ومينفعش يتحول تاني"); return; }
      const transfer = await linkedTransferForError(err);
      if (!transfer) {
        showToast("مفيش تحويل بالكود ده في القاعدة، والإنزال محتاج تحويل موجود — استخدم «تعديل الحالة» الأول.");
        return;
      }
      if (!["cancelled", "pending_error", "pending_relations"].includes(transfer.status)) {
        showToast("الإنزال متاح للتحويل الملغي أو معلق الخطأ أو معلق العلاقات فقط.");
        return;
      }
      transferCaseTargetId = err.id;
      document.getElementById("transferCaseWho").textContent = err.accN + " · " + (err.branch || "-");
      /* v151 — نفس رسالة الإنزال: الكود ده استلمته قبل كده + آخر حركة (السبب اختياري) */
      const tcStatus = (STATUS_LABELS[transfer.status] || {}).text || transfer.status || "-";
      const tcText = document.getElementById("transferCaseText");
      if (tcText) {
        tcText.innerHTML = [
          "الكود " + err.accN + " استلمته قبل كده — الحالة الحالية: " + tcStatus + ".",
          lastMovementText(err.accN),
          "هيتنزل للفرع المختار ويتسجل في «سجل إنزال التحويلات للفروع»، وسجل الخطأ هيتقفل كـ«تم تحويل الحالة». السبب/الملاحظات اختياري."
        ].filter(Boolean).map(escapeHtml).join("<br>");
      }
      const select = document.getElementById("transferCaseBranch");
      select.innerHTML = BRANCHES.map((b) => `<option value="${escapeHtml(String(b.code))}">${escapeHtml(formatBranch3(b.code) + " - " + b.name)}</option>`).join("");
      const originalCode = transfer.branchCode == null ? "" : String(transfer.branchCode);
      if (originalCode && BRANCHES.some((b) => String(b.code) === originalCode)) select.value = originalCode;
      document.getElementById("transferCaseNotes").value = "";
      transferCaseIssue("");
      transferCaseOpener = document.activeElement;
      document.getElementById("transferCaseModal").classList.add("open");
      bindTransferCaseKeys();
      setTimeout(function () {
        const ok = document.getElementById("btnConfirmTransferCase");
        if (ok) { try { ok.focus(); } catch (e) {} }
      }, 30);
    };

    window.closeTransferCaseModal = function () {
      transferCaseTargetId = null;
      const modal = document.getElementById("transferCaseModal");
      if (modal) modal.classList.remove("open");
      const back = transferCaseOpener;
      transferCaseOpener = null;
      if (back && document.contains(back)) { try { back.focus(); } catch (e) {} }
    };

    window.confirmTransferCase = async function () {
      const err = state.errors.find((x) => sameId(x.id, transferCaseTargetId));
      if (!err) { window.closeTransferCaseModal(); return; }
      if (!requirePerm("dispatch.create", "ليس لديك صلاحية إنزال التحويلات")) return;
      if (errorIsClosed(err)) { transferCaseIssue("السجل ده مقفول خلاص."); return; }
      const transfer = await linkedTransferForError(err);
      if (!transfer) { transferCaseIssue("مفيش تحويل بالكود ده في القاعدة، فالإنزال مش ممكن من هنا."); return; }
      if (!["cancelled", "pending_error", "pending_relations"].includes(transfer.status)) {
        transferCaseIssue("حالة التحويل الحالية مش بتسمح بالإنزال.");
        return;
      }
      const targetCodeRaw = String(document.getElementById("transferCaseBranch").value || "");
      const targetObj = BRANCHES.find((b) => String(b.code) === targetCodeRaw);
      if (!targetObj) { transferCaseIssue("اختر الفرع المستهدف."); return; }
      const targetCode = targetObj.code;
      const originalBranchCode = transfer.branchCode == null ? "" : String(transfer.branchCode);
      if (String(targetCode) !== String(originalBranchCode) && !hasPerm("dispatch.change_branch")) {
        transferCaseIssue("تغيير الفرع المستهدف محتاج صلاحية تغيير الفرع المستهدف.");
        return;
      }
      const btn = document.getElementById("btnConfirmTransferCase");
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;
      const notes = document.getElementById("transferCaseNotes").value.trim();
      const user = getCurrentUser();
      const now = nowIso();
      const originalBranchName = transfer.branchName
        || ((BRANCHES.find((b) => String(b.code) === originalBranchCode) || {}).name || "");
      const targetBranchName = `${targetObj.name} (${formatBranch3(targetObj.code)})`;
      try {
      enqueueWrite("إنزال التحويل " + err.accN + " للفرع", async () => {
        try {
          /* v100 — لو فيه إنزال مطابق بالفعل، منكتبش واحد تاني ونكمّل القفل */
          /* v217 — الإنزال وقفل سجل الخطأ في معاملة واحدة. لو سكربت القاعدة
             لسه ما اتشغّلش، بنكمل بالطريقة القديمة ونقول للمستخدم أنهي سكربت. */
          const atomicRes = await window.AlfaAtomic.call("errorDispatch", {
            p_idem: window.AlfaAtomic.keyFor("dispatch:" + err.accN + ":" + String(targetCode)),
            p_error_id: err.id,
            p_dispatch: {
              transfer_id: transfer.id || null,
              barcode_full: err.accN,
              original_branch_code: originalBranchCode || null,
              original_branch_name: originalBranchName || null,
              target_branch_code: String(targetCode),
              target_branch_name: targetBranchName,
              branch_was_modified: String(targetCode) !== String(originalBranchCode),
              dispatched_at: now,
              notes: notes || null
            }
          });
          if (atomicRes.missing) transferCaseIssue(window.AlfaAtomic.missingText("errorDispatch"));
          let existingDispatch;
          let saved;
          if (atomicRes.ok && atomicRes.data) {
            window.AlfaAtomic.clearKey("dispatch:" + err.accN + ":" + String(targetCode));
            existingDispatch = atomicRes.data.reused ? { id: atomicRes.data.dispatch_id } : null;
            saved = { id: atomicRes.data.dispatch_id };
          } else {
          existingDispatch = await findExistingDispatch(err.accN, String(targetCode));
          saved = existingDispatch ? { id: existingDispatch.id } : await dbInsert("branch_dispatches", {
            id: uuid(),
            transfer_id: transfer.id || null,
            barcode_full: err.accN,
            original_branch_code: originalBranchCode || null,
            original_branch_name: originalBranchName || null,
            target_branch_code: String(targetCode),
            target_branch_name: targetBranchName,
            branch_was_modified: String(targetCode) !== String(originalBranchCode),
            dispatched_by: user.id || null,
            dispatched_at: now,
            notes: notes || null,
            is_archived: false,
            updated_by: user.id || null,
            updated_at: now
          });
          }
          if (!existingDispatch) state.dispatches.unshift({
            id: (saved && saved.id) || uuid(),
            transferId: transfer.id || null,
            barcode: err.accN,
            patientName: err.patientName || "",
            contractName: err.contract || "",
            originalBranchCode,
            originalBranchName,
            targetBranchCode: String(targetCode),
            targetBranchName,
            notes,
            dispatchedBy: user.id || "",
            dispatchedByName: user.fullName || "-",
            createdAt: now,
            dispatchedAtText: nowFormatted(),
            archived: false
          });
          /* الحركة في تاريخ الكود وسجل النشاط مش شرط لنجاح القفل: لو فشلت
             بنكمل ونقفل الخطأ، وأي فشل فيها بيتسجل في الكونسول. */
          try {
            if (!existingDispatch) {
              addLifecycleEvent(
                err.accN,
                "DISPATCHED_TO_BRANCH",
                "تم تحويل الحالة وإنزالها للفرع",
                `الفرع: ${targetBranchName}${notes ? " | ملاحظات: " + notes : ""}`,
                targetBranchName
              );
              addAuditLog("الأخطاء", "تم تحويل الحالة وإنزالها للفرع", err.accN, targetBranchName);
            }
          } catch (historyError) {
            console.warn("[app] تعذر تسجيل حركة التحويل", historyError);
          }
          if (!(atomicRes.ok && atomicRes.data)) {
            await dbUpdate("transfer_errors", err.id, {
              is_resolved: true,
              resolved_at: now,
              updated_by: user.id || null,
              updated_at: now
            });
          }
          /* v227 — «تم تحويل الحالة» بيسيب الكود بره كل القوايم المفتوحة: سجل الخطأ
             اتقفل فوق (دالة 03 أو الكتابة المباشرة)، وبنقفل كمان أي ملف علاقات
             مفتوح على نفس الكود. الاستثناء مش بيتأرشف تلقائي — بيخرج من
             «المفتوح» لأنه مش حالة الكود خلوقتي. */
          /* v228 — نفس أثر شاشة الإنزال: الحالة بتبقى «تم الإنزال للفرع» */
          try {
            const marked = await window.markCodeDispatched(err.accN);
            if (marked && marked.ok === false) {
              showWriteIssue("errors", "الإنزال اتسجل، لكن الحالة ما اتغيّرتش لـ«تم الإنزال للفرع». " +
                (marked.text || pgErrorText(marked.error)));
            }
          } catch (markError) {
            showWriteIssue("errors", "الإنزال اتسجل، لكن الحالة ما اتغيّرتش. " + pgErrorText(markError));
          }
          let settleNote = "";
          try {
            settleNote = window.settleFailureText(await window.settleCodeAfterStatusChange(err.accN, "none", "أُغلق مع تحويل الحالة وإنزالها للفرع"));
          } catch (settleError) {
            settleNote = "الإنزال اتسجل، لكن سطور الحالة القديمة ما اتقفلتش. اقفلها من شاشتها. " + pgErrorText(settleError);
          }
          if (settleNote) showWriteIssue("errors", settleNote);
          stateStore.update("errors.closedAfterDispatch", function () {
          err.resolved = true;
          err.resolvedAt = now;
          err.deliveredStatus = "تم الحل";
          });
          saveState();
          renderAll();
          window.closeTransferCaseModal();
          /* v193 — بنفضل في «أخطاء الفروع»: السطر بيتقفل والجدول بيتحدث
             مكانه، ومفيش نقلة لشاشة الإنزال. الإنزال وحركة الكود اتسجلوا
             فوق خلاص قبل السطر ده. */
          showToast(existingDispatch
            ? "الإنزال كان مسجل قبل كده — وسجل الخطأ اتقفل"
            : "تم تحويل الحالة وإنزالها للفرع");
        } catch (error) {
          transferCaseIssue(writeIssueText("تم تحويل الحالة", error));
          showWriteIssue("errors", writeIssueText("تم تحويل الحالة", error));
        } finally {
          if (btn) btn.disabled = false;
        }
      });
      } catch (queueError) {
        /* v99 — لو الطابور نفسه رفض المهمة، الزرار مايفضلش مقفول من غير سبب */
        if (btn) btn.disabled = false;
        transferCaseIssue(writeIssueText("تم تحويل الحالة", queueError));
      }
    };

    /* v50: full existing history RPC only for active admin; other roles use RLS-loaded rows. */
    let codeTimelineToken = 0;

    function setCodeTimelineBody(html) {
      document.getElementById("codeTimelineBody").innerHTML = html;
    }

    function codeTimelineMessage(text, tone) {
      return `<p style="margin:8px 0; font-size:13px; line-height:22px; color:${tone === "err" ? "var(--danger, #b3261e)" : "var(--muted)"};">${escapeHtml(text)}</p>`;
    }

    function renderCodeTimelineRows(rows) {
      return `<div class="table-wrap"><table>
        <thead><tr><th>الوقت</th><th>الحركة</th><th>التفاصيل</th><th>من حالة</th><th>إلى حالة</th><th>الفرع</th><th>المسؤول</th></tr></thead>
        <tbody>${rows.map((r) => `<tr>
          <td>${escapeHtml(formatTimestamp(r.occurred_at) || "-")}</td>
          <td>${escapeHtml(r.title || r.event_title_ar || r.event_type || "-")}</td>
          <td>${escapeHtml(r.details || r.event_details || "-")}</td>
          <td>${escapeHtml((STATUS_LABELS[r.from_status] || {}).text || r.from_status || "-")}</td>
          <td>${escapeHtml((STATUS_LABELS[r.to_status] || {}).text || r.to_status || "-")}</td>
          <td>${escapeHtml(r.branch_name || "-")}</td>
          <td>${escapeHtml(r.actor_name || "-")}</td>
        </tr>`).join("")}</tbody></table></div>`;
    }

    window.openCodeTimeline = async function () {
      if (!requirePerm("screen.receiving", "ليس لديك صلاحية فتح تاريخ الكود")) return;
      const code = String(document.getElementById("barcodeInput").value || "").trim();
      if (!code) { showToast("اكتب الكود الأول"); return; }

      const myToken = ++codeTimelineToken;
      document.getElementById("codeTimelineWho").textContent = code;
      document.getElementById("codeTimelineModal").classList.add("open");

      if (!/^[0-9]+$/.test(code)) {
        setCodeTimelineBody(codeTimelineMessage("اكتب كود رقمي صحيح.", "err"));
        return;
      }
      const scopedRows = () => state.lifecycle.filter(e => e.barcode === code).map(e => ({
        title:e.title, details:e.details, event_type:e.type, occurred_at:e.createdAt,
        from_status:e.fromStatus, to_status:e.toStatus, branch_name:e.branchName, actor_name:e.actorName
      }));
      const renderRows = (rows) => rows.length ? renderCodeTimelineRows(rows)
        : codeTimelineMessage("مفيش حركات ظاهرة للكود ده في نطاقك. حدّث الصفحة لو السجل اتسجل حالاً.");
      if (!isActiveAdmin()) {
        setCodeTimelineBody(renderRows(codeInMyScope(code) ? scopedRows() : []));
        return;
      }
      setCodeTimelineBody(codeTimelineMessage("جارٍ قراءة تاريخ الكود..."));
      try {
        if (!sb || typeof sb.rpc !== "function") throw new Error("الاتصال بقاعدة البيانات مش متاح");
        const res = await sb.rpc("get_code_full_history", { p_barcode: code });
        if (myToken !== codeTimelineToken) return;
        if (res.error) throw res.error;
        const history = res.data;
        if (!history || !Array.isArray(history.timeline)) throw new Error("الرد لا يحتوي على قائمة حركات الكود");
        setCodeTimelineBody(renderRows(history.timeline));
      } catch (e) {
        if (myToken !== codeTimelineToken) return;
        const fallback = scopedRows();
        setCodeTimelineBody(codeTimelineMessage("تعذر قراءة تاريخ الكود من القاعدة: " + pgErrorText(e), "err")
          + (fallback.length ? codeTimelineMessage("المعروض أدناه هو التاريخ المتاح في الصفحة الحالية.") + renderRows(fallback) : ""));
      }
    };

    window.closeCodeTimeline = function () {
      codeTimelineToken++;
      document.getElementById("codeTimelineModal").classList.remove("open");
    };

    window.closeResolveConfirm = function () {
      root.resolveConfirmId = null;
      const modal = document.getElementById("resolveConfirmModal");
      if (modal) modal.classList.remove("open");
      const back = root.resolveConfirmOpener;
      root.resolveConfirmOpener = null;
      if (back && document.contains(back)) { try { back.focus(); } catch (e) {} }
    };

    /* v74 — قفل خطأ مسجل بالايد من غير تحويل مربوط.
       نفس بوابة الصلاحية (transfer.resolve_pending) ونفس العمود اللي التريجر
       بيقرأ منه (transfer_errors.is_resolved)، ومفيش تحويل بيتعمل ولا حالة
       تحويل بتتغير. النافذة اللي بتفتح هي نفسها نافذة شيت الأخطاء. */
    async function resolveManualError(err) {
      if (!err) return;
      if (!requirePerm("transfer.resolve_pending", "ليس لديك صلاحية حل التحويلات المعلقة")) return;
      const btn = document.getElementById("btnConfirmResolve");
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;
      const user = getCurrentUser();
      const now = nowIso();
      showWriteIssue(activeScreen, "");
      try {
        await dbUpdate("transfer_errors", err.id, {
          is_resolved: true,
          resolved_at: now,
          updated_by: user.id || null,
          updated_at: now
        });
      } catch (error) {
        showWriteIssue(activeScreen, writeIssueText("حل الخطأ", error));
        if (btn) btn.disabled = false;
        return;
      }
      stateStore.update("errors.closedManually", function () {
      err.resolved = true;
      err.resolvedAt = now;
      err.deliveredStatus = "تم الحل";
      });
      addAuditLog("الأخطاء", "قفل سجل خطأ", err.accN, err.branch);
      saveState();
      renderAll();
      window.closeResolveConfirm();
      if (btn) btn.disabled = false;
      showToast("تم قفل سجل الخطأ");
    }

    window.confirmErrorResolved = async function () {
      const err=state.errors.find(e=>sameId(e.id,root.resolveConfirmId));
      if(!err||errorIsClosed(err)){window.closeResolveConfirm();return;}
      if(!requirePerm('transfer.resolve_pending'))return;
      const t=state.transfers.find(x=>sameId(x.id,err.transferId))||state.transfers.find(x=>x.barcode===err.accN&&!x.archived);
      if(!t){ window.closeResolveConfirm(); return resolveManualError(err); }
      if(t.status!=='pending_error'){showWriteIssue('errors','لا يوجد تحويل معلق مرتبط بالخطأ');return;}
      const btn=document.getElementById('btnConfirmResolve');if(btn.disabled)return;btn.disabled=true;
      try{await resolvePendingErrorAtomic(t.id);window.closeResolveConfirm();showToast('تم حل الخطأ والتحويل معًا');}
      catch(e){showWriteIssue('errors',writeIssueText('حل الخطأ',e));}
      finally{btn.disabled=false;}
    };
    /* ============================================================
       v34 — نافذة تعديل الخطأ: نوع الخطأ (mistake + error_catalog_id)
       والمطلوب/الملاحظات (notes). مفيش عمود تالت للمطلوب في
       transfer_errors، فالمطلوب هو notes نفسه اللي بيظهر في الشيت.
       ============================================================ */
    let errorEditTargetId = null;

    function setErrorEditMessage(kind, text) {
      const el = document.getElementById("errorEditMessage");
      if (!el) return;
      el.className = "form-msg" + (text ? " show " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "info") : "");
      el.textContent = text || "";
    }

    window.editErrorPrompt = function (id) {
      const err = state.errors.find((x) => sameId(x.id, id));
      if (!err) { showToast("مش لاقي سجل الخطأ ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (errorIsClosed(err)) {
        showToast("السجل مقفول: اتحول لمستلم صحيح ومينفعش يتعدل");
        return;
      }
      if (!canEditErrorRecord(err)) {
        showToast("غير مسموح بتعديل الخطأ بعد انتهاء نفس اليوم أو لغير منشئ السجل");
        return;
      }
      errorEditTargetId = err.id;
      document.getElementById("errorEditWho").textContent = err.accN + " · " + (err.branch || "-");
      const list = ((state.lookups && state.lookups.mistakes) || []).slice();
      const current = err.mistake || "";
      if (current && list.indexOf(current) === -1) list.unshift(current);
      document.getElementById("editMistakesDatalist").innerHTML = list.map(function (m) {
        return '<option value="' + escapeHtml(m) + '">';
      }).join("");
      document.getElementById("editErrorMistake").value = current;
      document.getElementById("editErrorNotes").value = err.notes || "";
      var wtEl = document.getElementById("editErrorWorkType");
      if (wtEl) {
        /* v239 — لو السجل ملوش نوع عمل، بنقترحه من تقرير Work amount (آجل/نقدي) */
        var suggested = err.workType || "";
        if (!suggested && typeof cashLookupInReports === "function" && typeof cashDigits === "function") {
          var foundWt = cashLookupInReports(cashDigits(err.accN));
          if (foundWt) suggested = foundWt.ajel ? "ajel" : "cash";
        }
        wtEl.value = suggested;
      }
      setErrorEditMessage("info", "");
      document.getElementById("errorEditModal").classList.add("open");
      /* v172 — الكيريت في مربع نوع الخطأ على طول */
      const mistakeEl = document.getElementById("editErrorMistake");
      if (mistakeEl) {
        try { mistakeEl.focus({ preventScroll: true }); } catch (e) { try { mistakeEl.focus(); } catch (e2) {} }
        try { mistakeEl.select(); } catch (e) {}
      }
    };

    window.closeErrorEditModal = function () {
      errorEditTargetId = null;
      const modal = document.getElementById("errorEditModal");
      if (modal) modal.classList.remove("open");
      setErrorEditMessage("info", "");
    };

    window.saveErrorEdit = function () {
      const err = (state.errors || []).find(function (x) { return sameId(x.id, errorEditTargetId); });
      if (!err) { window.closeErrorEditModal(); return; }
      if (!canEditErrorRecord(err)) {
        setErrorEditMessage("err", "السجل مقفول أو انتهى يومه، مينفعش يتعدل.");
        return;
      }
      const mistake = document.getElementById("editErrorMistake").value.trim();
      const notes = document.getElementById("editErrorNotes").value.trim();
      var wtEl2 = document.getElementById("editErrorWorkType");
      const workType = wtEl2 ? String(wtEl2.value || "") : "";
      if (!mistake) { setErrorEditMessage("err", "اكتب نوع الخطأ أو اختر من الاقتراحات."); return; }
      if (mistake === (err.mistake || "") && notes === (err.notes || "") && workType === (err.workType || "")) {
        setErrorEditMessage("err", "مفيش أي تغيير في السجل.");
        return;
      }
      const user = getCurrentUser();
      const oldMistake = err.mistake || "";
      const oldNotes = err.notes || "";
      const patch = {
        mistake: mistake,
        error_catalog_id: (lookupIds.mistakes && lookupIds.mistakes[mistake]) || null,
        notes: notes || null,
        work_type: workType || null,
        updated_by: user.id || null,
        updated_at: nowIso()
      };
      const saveButton = document.getElementById("btnSaveErrorEdit");
      if (saveButton && saveButton.disabled) return;
      if (saveButton) saveButton.disabled = true;
      setErrorEditMessage("info", "جارٍ حفظ التعديل…");
      enqueueWrite("تعديل بيانات الخطأ " + err.accN, async () => {
        try {
          await dbUpdate("transfer_errors", err.id, patch);
        } catch (error) {
          /* v239 — عمود work_type لسه مش موجود؟ بنحفظ باقي التعديل بدل ما نرفضه كله */
          const why = String((error && (error.message || error.details || error.hint)) || error || "");
          if (!/work_type/i.test(why)) {
            setErrorEditMessage("err", writeIssueText("تعديل بيانات الخطأ", error));
            return;
          }
          try {
            const retryPatch = Object.assign({}, patch);
            delete retryPatch.work_type;
            await dbUpdate("transfer_errors", err.id, retryPatch);
          } catch (secondError) {
            setErrorEditMessage("err", writeIssueText("تعديل بيانات الخطأ", secondError));
            return;
          }
        } finally { if (saveButton) saveButton.disabled = false; }
        err.mistake = mistake;
        err.notes = notes;
        err.workType = workType;
        addLifecycleEvent(err.accN, "ERROR_UPDATED", "تعديل بيانات خطأ",
          "الخطأ: " + oldMistake + " ← " + mistake + " | المطلوب: " + (oldNotes || "-") + " ← " + (notes || "-"), err.branch);
        addAuditLog("الأخطاء", "تعديل بيانات خطأ", err.accN, err.branch);
        saveState();
        renderAll();
        window.closeErrorEditModal();
        showToast("تم تعديل بيانات الخطأ");
      });
    };

    function export6ColSheetCsv() {
      const { rows, branchFilter } = getFilteredErrorsForSelectedBranch();
      const shape = errorSheetShape(rows);
      const headers = shape.headers;
      const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
          errorSheetCells(r, shape.hasAnyName, "")
            .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
            .join(",")
        )
      ];
      const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const suffix = branchFilter ? `branch_${formatBranch3(branchFilter)}` : "all_branches";
      a.download = `branch_errors_6cols_${suffix}_${todayCairoStr()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      addAuditLog("الأخطاء", "تصدير شيت أخطاء الفروع", "-", suffix);
      saveState();
      showToast("تم تصدير شيت الأخطاء");
    }

    function relationPatientName(r) {
      /* معلق العلاقات مالوش عمود اسم مريض، فالاسم بييجي من التحويل المرتبط بيه */
      const t = state.transfers.find((x) => (r.transferId && x.id === r.transferId) || (r.barcode && x.barcode === r.barcode));
      return t ? String(t.patientName || "") : "";
    }

    function renderRelationsTable() {
      /* v64 — الشيت بيعرض الملفات اللي لسه مفتوحة بس. اللي اتسلّم للفرز مكانه
         لوحة «إظهار المستلَم» تحت، زي الأخطاء المحلولة والاستثناءات المكتملة. */
      const all = screenRelations(state.relationsCases, "relations")
        .filter((r) => !r.archived && r.status !== "received_for_sorting");
      const receivedCount = screenRelations(state.relationsCases, "relations")
        .filter((r) => !r.archived && r.status === "received_for_sorting").length;
      const receivedBtn = document.getElementById("btnRelationsReceived");
      if (receivedBtn) {
        receivedBtn.textContent = "إظهار المستلَم (" + receivedCount + ")";
        receivedBtn.setAttribute("aria-expanded", String(relationsReceivedShown));
      }
      const rawQ = String(document.getElementById("searchRelationsInput")?.value || "").trim();
      const q = rawQ.toLowerCase();
      let rows = !q ? all : all.filter((r) => {
        const hay = [r.barcode, r.branchName, r.repName, r.notes, relationPatientName(r)]
          .map((v) => String(v || ""))
          .join(" ")
          .toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      const countEl = document.getElementById("relationsMatchCount");
      if (countEl) countEl.textContent = q ? `مطابق: ${rows.length} من ${all.length}` : `المعلقات: ${all.length}`;
      /* v238 — ترقيم: ٢٠ صف في الصفحة افتراضيًا (٢٠/٥٠/١٠٠) */
      const pgRelations = (window.AlfaPager && typeof window.AlfaPager.slice === "function")
        ? window.AlfaPager.slice("relations", rows) : null;
      if (pgRelations) {
        rows = pgRelations.rows;
        try { window.AlfaPager.mount("relations", document.getElementById("relationsTableBody"), pgRelations); } catch (e) {}
      }
      const emptyRow = q
        ? `<tr><td colspan="9" style="text-align:center; color: var(--muted);">مفيش أي نتيجة مطابقة لـ «${escapeHtml(rawQ)}»</td></tr>`
        : `<tr><td colspan="9" style="text-align:center; color: var(--muted);">لا توجد تحويلات معلقة علاقات</td></tr>`;
      document.getElementById("relationsTableBody").innerHTML =
        rows
          .map((r) => {
            /* v60 — الشيت ما يصدّقش سطره لوحده: لو التحويل نفسه اتقفل، ده بيبان فورًا */
            const linked = state.transfers.find(function (t) {
              return (r.transferId && sameId(t.id, r.transferId)) || (r.barcode && t.barcode === r.barcode);
            });
            const settledElsewhere = Boolean(linked) && linked.status === "delivered_to_sorting" && r.status !== "received_for_sorting";
            const statusBadge = r.status === "received_for_sorting"
              ? '<span class="badge b-green">تم الاستلام / الفرز</span>'
              : settledElsewhere
                ? '<span class="badge b-green">مستلم صحيح</span> <span class="badge b-amber">ملف العلاقات لسه مفتوح</span>'
                : '<span class="badge b-amber">معلق علاقات</span>';
            return `
            <tr>
              <td><strong>${escapeHtml(r.barcode)}</strong></td>
              <td>${escapeHtml(r.branchName || "-")}</td>
              <td>${escapeHtml((linked && linked.patientName) || "-")}</td>
              <td>${escapeHtml((linked && linked.contract) || "-")}</td>
              <td>${escapeHtml(r.repName)}</td>
              <td>${escapeHtml(r.notes || "-")}</td>
              <td>${statusBadge}</td>
              <td>${escapeHtml(r.openedAtText)}</td>
              <td>
                ${
                  r.status !== "received_for_sorting"
                    ? `<button type="button" class="btn-accent" style="padding: 4px 10px; font-size: 11px;" data-onclick="receiveRelationCase('${escapeHtml(r.id)}')">${settledElsewhere ? "قفل ملف العلاقات" : "استلام وتسليم للفرز"}</button>`
                    : `<span style="font-size: 11px; color: var(--muted);">تم التسليم</span>`
                }
              </td>
            </tr>
          `;
          })
          .join("") || emptyRow;
    }

    const relationReceiptsPending = new Set();
    /* v60 — لا يفضل ملف علاقات مفتوح على تحويل اتقفل.
       الإغلاق كتابة حقيقية على relations_cases، والتريجر المثبت هو اللي بيحدّث
       التحويل ويضيف حدث الرحلة لما الملف بيتقفل (مش العكس)، فبنقفل الملف نفسه. */
    async function closeOpenRelationsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("relations_cases")
        .select("id,case_status,barcode_full,transfer_id")
        .eq("barcode_full", code).order("opened_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const open = (res.data || []).filter(function (r) { return r.case_status !== "received_for_sorting"; });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        await dbUpdate("relations_cases", row.id, {
          case_status: "received_for_sorting",
          received_at: now,
          resolution_notes: reasonText || "أُغلق مع استلام التحويل كتحويل صحيح",
          updated_by: user.id || null,
          updated_at: now
        });
        const local = state.relationsCases.find(function (r) { return sameId(r.id, row.id); });
        if (local) {
          local.status = "received_for_sorting";
          local.receivedAtText = nowFormatted();
          local.receivedByName = user.fullName;
          local.receivedBy = user.id || "";
        }
        closed.push(row.id);
      }
      return closed;
    }

    /* v61 — الاستثناء المفتوح على تحويل بيتسجل «مستلم صحيح» لازم يتقفل في نفس العملية.
       مفيش حالة إغلاق غير الأرشفة، والتريجر بيطلب صلاحية archive.add وسبب جديد.
       لو القفل فشل (صلاحية أو رفض من القاعدة) بنرمي خطأ عشان الشاشة تقول الحقيقتين:
       الحالة اتغيّرت، وسطر الاستثناء لسه مفتوح. */
    async function closeOpenExceptionsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("transfer_exceptions")
        .select("id,barcode_full,transfer_id,is_archived")
        .eq("barcode_full", code).order("approved_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const open = (res.data || []).filter(function (r) { return !r.is_archived; });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        const local = state.exceptions.find(function (x) { return sameId(x.id, row.id); });
        if (local && !canArchiveRow("exception", local)) {
          throw new Error("سطر الاستثناء محتاج صلاحية أرشفة (archive.add) عشان يتقفل");
        }
        const reason = (reasonText || "أُغلق مع تسجيل التحويل مستلم صحيح") + " — " + nowFormatted();
        await dbUpdate("transfer_exceptions", row.id, {
          is_archived: true,
          archive_reason: reason,
          updated_by: user.id || null,
          updated_at: now
        });
        if (local) {
          local.archived = true;
          local.archiveReason = reason;
          local.archivedByName = user.fullName;
          local.archivedAtText = nowFormatted();
        }
        closed.push(row.id);
      }
      return closed;
    }

    /* v187 — استلام الكود «مستلم صحيح» بيقفل سجل الخطأ اللي معناه «الكود ملوش تحويل».
       النوعين دول بس: «نقدي بدون مستند» و«آجل بدون تحويل» — دول اللي الاستلام
       بيرد عليهم. أي نوع تاني (نقص مستندات، اسم مريض، جهة تعاقد، باركود، موافقة)
       الاستلام مش بيصلحه، فبيفضل مفتوح زي ما هو.
       نفس نمط العلاقات والاستثناءات: مفيش صلاحية زيادة على الاستلام، والقفل لو
       فشل بنقوله ومش بنمنع الاستلام.
       الكتابة بنفس أعمدة زرار «تم الحل» في شيت الأخطاء (is_resolved / resolved_at)،
       لأن التريجر في القاعدة هو اللي بيحكم على الصلاحية ويوم التسجيل. */
    async function closeOpenErrorsForTransfer(transferId, code, reasonText) {
      const res = await sb.from("transfer_errors")
        .select("id,acc_n,transfer_id,mistake,is_resolved,is_archived,created_at")
        .eq("acc_n", code).order("created_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const closable = [CASH_MISSING_MISTAKE, CASH_AJEL_MISTAKE];
      const open = (res.data || []).filter(function (r) {
        if (r.is_resolved || r.is_archived) return false;
        return closable.indexOf(String(r.mistake || "").trim()) !== -1;
      });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        await dbUpdate("transfer_errors", row.id, {
          is_resolved: true,
          resolved_at: now,
          updated_by: user.id || null,
          updated_at: now
        });
        const local = state.errors.find(function (e) { return sameId(e.id, row.id); });
        if (local) {
          local.resolved = true;
          local.resolvedAt = now;
          local.deliveredStatus = "تم الحل";
        }
        /* العنوان في العمود اللي جنبه بيقول إنه اتقفل مع الاستلام، فالتفاصيل
           بتقول نوع الخطأ بس — عشان صف تاريخ الكود يفضل مقروء. */
        const detail = "نوع الخطأ: " + String(row.mistake || "-");
        addLifecycleEvent(code, "ERROR_RESOLVED", "قفل الخطأ مع استلام التحويل", detail,
          (local && local.branch) || "");
        closed.push(row.id);
      }
      addAuditLog("الأخطاء", "قفل سجل خطأ مع استلام التحويل", code, (state.errors.find(function (e) {
        return sameId(e.id, closed[0]);
      }) || {}).branch || "");
      return closed;
    }

    /* ============================================================
       v227 — «الكود في قايمة واحدة»: سطور الحالة اللي الكود سابها بتتقفل.

       المشكلة اللي كانت: تغيير الحالة بيكتب الحالة الجديدة ويسيب سطر الحالة
       القديمة مفتوح (خطأ / علاقات / استثناء)، والإنزال من شاشة الإنزال مكانش
       بيقفل الخطأ خالص. فالكود الواحد يظهر في قايمتين، وواحدة منهم بتقول حالة
       مش حالته. القاعدة دلوقتي: `transfers.status` هي المصدر الوحيد للقايمة
       النشطة، وأي سطر تابع لحالة سابقة بيتقفل:
         - سجل الخطأ: is_resolved = true (نفس أعمدة «تم الحل»)
         - ملف العلاقات: case_status = received_for_sorting
         - سطر الاستثناء: مش بيتأرشف تلقائي (الأرشفة بزرار وبسبب)، بس بيخرج من
           قايمة «المفتوح» لأنه مش حالة الكود خلوقتي — ويفضل كتاريخ في
           «إظهار المكتمل» والتقارير.
       مفيش حذف ولا أرشفة تلقائية: كل سطر بيفضل في تاريخ الكود.
       ============================================================ */

    /* آخر إنزال للكود (لو موجود). الإنزال بيسيب الكود بره القوايم المفتوحة. */
    function latestDispatchAtForCode(code) {
      const list = (state.dispatches || []).filter(function (d) {
        return !d.archived && String(d.barcode) === String(code);
      });
      if (!list.length) return "";
      return list.map(function (d) { return String(d.createdAt || ""); }).sort().pop() || "";
    }

    function linkedTransferOfCode(code) {
      return (state.transfers || []).find(function (t) {
        return !t.archived && String(t.barcode) === String(code);
      }) || null;
    }

    /* دالة صافية (مفيش قراءة من الشاشة) عشان تتختبر لوحدها في tests/status-settle.test.cjs */
    function exceptionRowIsOpen(row, linkedTransfer, latestDispatchAt) {
      if (!row || row.archived) return false;
      const t = linkedTransfer || null;
      /* التحويل مش في شريحة الشاشة: بنعرضه ولا بنخبّي شغل */
      if (!t) return true;
      if (String(t.status || "") !== "accepted_exception") return false;
      /* استثناء اتسجل بعد آخر إنزال (كود رجع واتقبل كاستثناء تاني) بيفضل مفتوح */
      if (latestDispatchAt && String(latestDispatchAt) >= String(row.createdAt || "")) return false;
      return true;
    }

    function exceptionRowIsOpenNow(row) {
      return exceptionRowIsOpen(row, linkedTransferOfCode(row && row.barcode), latestDispatchAtForCode(row && row.barcode));
    }

    /* قفل أي سجل خطأ مفتوح على الكود — أي نوع. المسار ده بيتنادى لما الكود
       يسيب حالة «معلق خطأ» لحالة تانية، فالسطر مبقاش مكانه شيت الأخطاء.
       (الاستلام «مستلم صحيح» ليه قاعدته الخاصة v187: الأنواع اللي الاستلام بيرد
       عليها بس، ودي ما اتغيّرتش.) */
    async function closeOpenErrorRowsForCode(code, reasonText) {
      const res = await sb.from("transfer_errors")
        .select("id,acc_n,transfer_id,mistake,is_resolved,is_archived,branch")
        .eq("acc_n", String(code)).order("created_at", { ascending: false }).limit(10);
      if (res.error) throw res.error;
      const open = (res.data || []).filter(function (r) { return !r.is_resolved && !r.is_archived; });
      if (!open.length) return [];
      const user = getCurrentUser();
      const now = nowIso();
      const closed = [];
      for (const row of open) {
        await dbUpdate("transfer_errors", row.id, {
          is_resolved: true,
          resolved_at: now,
          updated_by: user.id || null,
          updated_at: now
        });
        const local = state.errors.find(function (e) { return sameId(e.id, row.id); });
        if (local) { local.resolved = true; local.resolvedAt = now; local.deliveredStatus = "تم الحل"; }
        addLifecycleEvent(code, "ERROR_RESOLVED", "قفل الخطأ مع تغيّر حالة الكود",
          "نوع الخطأ: " + String(row.mistake || "-") + (reasonText ? " | السبب: " + reasonText : ""),
          (local && local.branch) || row.branch || "");
        closed.push(row.id);
      }
      return closed;
    }

    function settleReasonText(keepStatus) {
      const label = (STATUS_LABELS[keepStatus] || {}).text || "";
      return "أُغلق لأن حالة الكود اتغيّرت" + (label ? " إلى «" + label + "»" : "");
    }

    /* بينادي دالة القاعدة اللي بتقفل سطور الحالة السابقة في معاملة واحدة.
       لو السكربت لسه ما اتشغّلش، بيكمّل من المتصفح بنفس الصلاحيات المتاحة،
       وأي رفض بيترجع في failed عشان الشاشة تقوله — مفيش إخفاء صامت. */
    async function settleCodeAfterStatusChange(code, keepStatus, reasonText) {
      const keep = String(keepStatus || "none");
      const out = { ok: true, missing: false, closed: { errors: 0, relations: 0 }, failed: [] };
      if (!code) return out;
      const reason = reasonText || settleReasonText(keep);
      const key = "settle:" + code + ":" + keep;
      try {
        const rpc = await window.AlfaAtomic.call("codeSettle", {
          p_idem: window.AlfaAtomic.keyFor(key),
          p_barcode: String(code),
          p_keep: keep,
          p_reason: reason
        });
        if (rpc.ok) {
          window.AlfaAtomic.clearKey(key);
          const d = rpc.data || {};
          out.closed.errors = Number(d.closed_errors || 0);
          out.closed.relations = Number(d.closed_relations || 0);
          return out;
        }
        out.missing = true;
      } catch (error) {
        out.ok = false;
        out.failed.push("قفل سطور الحالة السابقة");
        out.error = error;
        return out;
      }
      /* الطريقة القديمة: من المتصفح. نفس أعمدة «تم الحل» وقفل ملف العلاقات.
         ملاحظة مقصودة: في حالة الإنزال (keep = none) مابنقفلش ملف العلاقات —
         التريجر في القاعدة بيحوّل التحويل لـ«مستلم صحيح» لما الملف يتقفل،
         والكود المتنزل للفرع مش مستلم صحيح. */
      if (keep !== "pending_error" && keep !== "delivered_to_sorting") {
        try { out.closed.errors = (await closeOpenErrorRowsForCode(code, reason)).length; }
        catch (e) { out.failed.push("سجل الخطأ"); }
      }
      if (keep !== "pending_relations" && keep !== "none") {
        try { out.closed.relations = (await closeOpenRelationsForTransfer(null, String(code), reason)).length; }
        catch (e) { out.failed.push("ملف العلاقات"); }
      }
      if (out.failed.length) out.ok = false;
      return out;
    }

    /* نص واحد للتحذير اللي بيظهر لما الحالة تتغيّر وسطر قديم يفضل مفتوح */
    function settleFailureText(settle) {
      if (!settle || settle.ok) return "";
      const which = (settle.failed || []).join(" و ");
      let text = "حالة الكود اتغيّرت، لكن " + (which || "سطر الحالة القديمة") + " لسه مفتوح. اقفله من شاشته.";
      if (settle.missing && settle.failed && settle.failed.length) text += " " + window.AlfaAtomic.missingText("codeSettle");
      if (settle.error) text += " " + pgErrorText(settle.error);
      return text;
    }

    window.receiveRelationCase = function (id) {
      const rel = state.relationsCases.find((r) => sameId(r.id, id));
      if (!rel) { showToast("مش لاقي حالة العلاقات دي في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      /* تحديث relations_cases يحتاج screen.relations، وتحديث التحويل يحتاج transfer.resolve_pending */
      if (!isActiveAdmin() && !(hasPerm("relations.receive_to_sorting") && hasPerm("screen.relations") && hasPerm("transfer.resolve_pending"))) {
        showToast("ليست لديك صلاحية استلام معلقات العلاقات وتسليمها للفرز");
        return;
      }
      const user = getCurrentUser();
      const now = nowIso();
      if (relationReceiptsPending.has(rel.id) || rel.status === "received_for_sorting") return;
      relationReceiptsPending.add(rel.id);
      showWriteIssue("relations", "");
      enqueueWrite("استلام معلق العلاقات " + rel.barcode, async () => {
        try {
          await dbUpdate("relations_cases", rel.id, {case_status:"received_for_sorting", received_at:now,
            received_by:user.id || null, updated_by:user.id || null, updated_at:now});
          rel.status = "received_for_sorting";
          rel.receivedAtText = nowFormatted(); rel.receivedByName = user.fullName; rel.receivedBy = user.id || "";
          // The verified DB trigger handles the related transfer in the same write. Refresh its status, don't invent it.
          const linked = state.transfers.find(t => sameId(t.id,rel.transferId));
          if (linked) {
            const res=await sb.from("transfers").select("status,updated_at").eq("id",realIdOf(linked.id)).limit(1);
            if (!res.error && res.data?.[0]?.status) {
              linked.status=res.data[0].status;
              linked.updatedAt=res.data[0].updated_at || now;
            }
          }
          saveState(); renderAll(); showToast("تم حفظ استلام معلق العلاقات");
        } catch (error) { showWriteIssue("relations",writeIssueText("استلام معلق العلاقات",error)); }
        finally { relationReceiptsPending.delete(rel.id); }
      });
    };

    /* تحديث branch_dispatches تقبله RLS عبر screen.dispatch أو archive.add أو archive.restore،
       وتغيير الفرع المستهدف نفسه يحتاج dispatch.change_branch. */
    function canUpdateDispatchRow() {
      return isActiveAdmin() || hasPerm("screen.dispatch") || hasPerm("archive.add") || hasPerm("archive.restore");
    }

    function canChangeDispatchBranch() {
      return isActiveAdmin() || hasPerm("dispatch.change_branch");
    }

    let exceptionsCompletedShown = false;
    let relationsReceivedShown = false;

    function renderExceptionsCompleted() {
      const panel = document.getElementById("exceptionsCompletedPanel");
      if (!panel) return;
      panel.style.display = exceptionsCompletedShown ? "" : "none";
      if (!exceptionsCompletedShown) return;
      const body = document.getElementById("exceptionsCompletedBody");
      /* v227 — اللوحة دي بقت «كل استثناء مش حالة الكود خلوقتي»: الكود اتسلم مستلم
         صحيح، أو رجع معلق خطأ/علاقات، أو اتنزل للفرع. السطر بيفضل محفوظ كتاريخ
         ومش بيعدّي كشغل مفتوح في قايمة الاستثناءات. */
      const rows = screenRows(state.exceptions || [], "approvedBy", "exceptions").filter(function (x) {
        return !exceptionRowIsOpenNow(x);
      });
      body.innerHTML = rows.length ? rows.map(function (x) {
        const linked = state.transfers.find(function (t) {
          return (x.transferId && sameId(t.id, x.transferId)) || (x.barcode && t.barcode === x.barcode);
        });
        const st = linked ? (STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" }) : { text: "التحويل مش في الصفحة", cls: "b-gray" };
        const delivered = Boolean(linked) && linked.status === "delivered_to_sorting";
        return "<tr><td>" + escapeHtml(x.approvedAtText || "-") + "</td>" +
          "<td><strong>" + escapeHtml(x.barcode || "-") + "</strong></td>" +
          "<td>" + escapeHtml(x.branchName || "-") + "</td>" +
          "<td>" + escapeHtml(x.grantedBy || "-") + "</td>" +
          "<td><span class=\"badge " + st.cls + "\">" + escapeHtml(st.text) + "</span> <span class=\"badge b-amber\">" +
          (delivered ? "الاستثناء مكتمل" : "الاستثناء مش حالة الكود") + "</span></td>" +
          "<td>" + escapeHtml(x.notes || "-") + "</td>" +
          "<td>" + (delivered
            ? "<button type=\"button\" class=\"btn-warning\" style=\"padding:4px 9px;font-size:11px;\" onclick=\"archiveRecord('exception','" + escapeHtml(x.id) + "')\">أرشفة الكود</button>"
            : "<span style=\"font-size:11px;color:var(--muted);\">مقفول</span>") + "</td></tr>";
      }).join("") : '<tr><td colspan="7" style="text-align:center;color:var(--muted);">مفيش استثناءات مكتملة في نطاقك.</td></tr>';
    }

    function renderRelationsReceived() {
      const panel = document.getElementById("relationsReceivedPanel");
      if (!panel) return;
      panel.style.display = relationsReceivedShown ? "" : "none";
      if (!relationsReceivedShown) return;
      const body = document.getElementById("relationsReceivedBody");
      const rows = screenRelations(state.relationsCases || [], "relations").filter(function (r) {
        return !r.archived && r.status === "received_for_sorting";
      });
      body.innerHTML = rows.length ? rows.map(function (r) {
        const linked = state.transfers.find(function (t) {
          return (r.transferId && sameId(t.id, r.transferId)) || (r.barcode && t.barcode === r.barcode);
        });
        const st = linked ? (STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" }) : null;
        return "<tr><td><strong>" + escapeHtml(r.barcode || "-") + "</strong></td>" +
          "<td>" + escapeHtml(r.branchName || "-") + "</td>" +
          "<td>" + escapeHtml(r.repName || "-") + "</td>" +
          "<td><span class=\"badge b-green\">اتسلّم للفرز</span>" + (st ? " <span class=\"badge " + st.cls + "\">" + escapeHtml(st.text) + "</span>" : "") + "</td>" +
          "<td>" + escapeHtml(r.openedAtText || "-") + "</td></tr>";
      }).join("") : '<tr><td colspan="5" style="text-align:center;color:var(--muted);">مفيش ملفات علاقات مستلمة في نطاقك.</td></tr>';
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.canChangeDispatchBranch = canChangeDispatchBranch;
  root.canUpdateDispatchRow = canUpdateDispatchRow;
  root.exceptionsCompletedShown = exceptionsCompletedShown;
  root.export6ColSheetCsv = export6ColSheetCsv;
  root.relationPatientName = relationPatientName;
  root.relationsReceivedShown = relationsReceivedShown;
  root.renderExceptionsCompleted = renderExceptionsCompleted;
  root.renderRelationsReceived = renderRelationsReceived;
  root.renderRelationsTable = renderRelationsTable;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.findExistingDispatch = findExistingDispatch;
  root.export6ColSheetCsv = export6ColSheetCsv;
  root.relationPatientName = relationPatientName;
  root.renderRelationsTable = renderRelationsTable;
  root.closeOpenRelationsForTransfer = closeOpenRelationsForTransfer;
  root.closeOpenExceptionsForTransfer = closeOpenExceptionsForTransfer;
  root.closeOpenErrorsForTransfer = closeOpenErrorsForTransfer;
  root.closeOpenErrorRowsForCode = closeOpenErrorRowsForCode;
  root.settleCodeAfterStatusChange = settleCodeAfterStatusChange;
  root.settleFailureText = settleFailureText;
  root.exceptionRowIsOpen = exceptionRowIsOpen;
  root.exceptionRowIsOpenNow = exceptionRowIsOpenNow;
  root.latestDispatchAtForCode = latestDispatchAtForCode;
  root.linkedTransferOfCode = linkedTransferOfCode;
  root.canUpdateDispatchRow = canUpdateDispatchRow;
  root.canChangeDispatchBranch = canChangeDispatchBranch;
  root.exceptionsCompletedShown = exceptionsCompletedShown;
  root.relationsReceivedShown = relationsReceivedShown;
  root.renderExceptionsCompleted = renderExceptionsCompleted;
  root.renderRelationsReceived = renderRelationsReceived;
})(window);
