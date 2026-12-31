/* ===== errors-status-edit.js =====
   تحويل الحالة وتعديل الخطأ: نافذة تحويل الحالة، تايم لاين الكود، و«تم الحل» وتعديل الخطأ

   جزء من errors-status-edit.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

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
    /* v255 — لما سطر الخطأ يكون يدوي ومفيش له تحويل، الزرار بينشئ التحويل من
       بيانات السطر وينزّله في خطوة واحدة بدل ما يرفض. */
    let transferCaseWillCreate = false;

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
      /* v254 — الخطأ مربوط بتحويل برقمه (transfer_id)، وده أدق من البحث بالكود
         (الكود ممكن يكون متخزن بتنسيق مختلف أو السطر قديم). بنجيب التحويل برقمه الأول. */
      if (err.transferId && typeof window.fetchTransferById === "function") {
        const byId = await window.fetchTransferById(err.transferId);
        if (byId) return byId.archived ? null : byId;
      }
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
      let transfer = await linkedTransferForError(err);
      transferCaseWillCreate = false;
      if (!transfer) {
        /* v253 — لو التحويل موجود بس في الأرشيف، الرسالة القديمة كانت بتقول
           «مفيش تحويل» وده بيضلّله. بنفرّق بين الحالتين. */
        const anyRow = (typeof window.fetchTransferByCode === "function") ? await window.fetchTransferByCode(err.accN) : null;
        if (anyRow && anyRow.archived) {
          showToast("التحويل موجود بس في الأرشيف — رجّعه من شاشة الأرشيف الأول وبعدين انزّله.");
          return;
        }
        /* v255 — سطر يدوي مالوش تحويل: بننشئه وقت الإنزال بدل ما نرفض. */
        if (err.transferId == null) {
          transferCaseWillCreate = true;
          transfer = { id: null, status: "pending_error", branchCode: err.branchCode };
        } else {
          showToast("مفيش تحويل بالكود ده في القاعدة، والإنزال محتاج تحويل موجود — استخدم «تعديل الحالة» الأول.");
          return;
        }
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
          transferCaseWillCreate
            ? "الكود " + err.accN + " مسجل كخطأ يدوي ومفيش له تحويل في القاعدة — هيتعمل له تحويل وينزل للفرع في نفس الخطوة."
            : "الكود " + err.accN + " استلمته قبل كده — الحالة الحالية: " + tcStatus + ".",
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
      transferCaseWillCreate = false;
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
      let transfer = await linkedTransferForError(err);
      if (!transfer && transferCaseWillCreate) {
        /* v255 — إنشاء التحويل من سطر الخطأ اليدوي، بنفس شكل «تعديل الحالة». */
        const mkUser = getCurrentUser();
        const mkNow = nowIso();
        const mkParsed = (typeof parseCode === "function") ? parseCode(err.accN) : null;
        const newRow = {
          id: uuid(),
          barcode_full: err.accN,
          entry_method: "manual",
          branch_code: String(err.branchCode),
          branch_name: err.branch || null,
          code_year: (mkParsed && mkParsed.year) || null,
          code_month: (mkParsed && Number(mkParsed.month)) || null,
          sequence_no: (mkParsed && mkParsed.seq) || null,
          status: "pending_error",
          received_by: mkUser.id || null,
          received_at: mkNow,
          updated_by: mkUser.id || null,
          updated_at: mkNow,
          is_archived: false
        };
        /* v258 — نفس سكة «تعديل الحالة»: الاسم والشركة من سطر الخطأ، ولو
           فاضيين من التقرير المحمّل. */
        const mkProfile = (typeof window.reportProfileForCode === "function") ? window.reportProfileForCode(err.accN) : null;
        const mkName = String(err.patientName || (mkProfile && mkProfile.patientName) || "").trim();
        const mkCompany = String(err.contract || (mkProfile && mkProfile.company) || "").trim();
        if (mkName) newRow.patient_name = mkName;
        if (mkCompany) newRow.contract = mkCompany;
        try {
          const mkSaved = await dbInsert("transfers", newRow);
          const mkId = isPositiveDbInteger(mkSaved && mkSaved.id) ? mkSaved.id : null;
          if (!mkId) throw new Error("التحويل ما اتحفظش");
          try {
            await dbUpdate("transfer_errors", err.id, { transfer_id: mkId, updated_by: mkUser.id || null, updated_at: mkNow });
          } catch (e) {}
          transfer = { id: mkId, status: "pending_error", branchCode: err.branchCode };
        } catch (mkErr) {
          transferCaseIssue("تعذر إنشاء التحويل: " + pgErrorText(mkErr));
          return;
        }
      }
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

/* v258 — الحركة الواحدة كانت بتطلع في التاريخ كذا سطر: تعديل الحالة، وقفل
       الخطأ، وتسجيل الاستثناء، كلهم بيتسجلوا في نفس اللحظة من مصادر مختلفة.
       بنلمّ اللي في نفس اللحظة في سطر واحد، وكل التفاصيل بتفضل مكتوبة جواه —
       مفيش أي معلومة بتتشال، بس التكرار بيختفي. */
    function mergeTimelineRows(rows) {
      const list = Array.isArray(rows) ? rows : [];
      const groups = [];
      const index = Object.create(null);
      list.forEach(function (r) {
        /* v259 — اللم على الدقيقة مش على الثانية: نفس الحركة بتتسجل من أكتر
           من مصدر بفروق ثواني، فكانت بتفضل سطرين. */
        const key = String((r && r.occurred_at) || "").slice(0, 16);
        if (!key) { groups.push([r]); return; }
        if (index[key] == null) { index[key] = groups.length; groups.push([r]); return; }
        groups[index[key]].push(r);
      });
      return groups.map(function (g) {
        if (g.length === 1) return g[0];
        const first = g[0];
        let statusRow = first;
        g.forEach(function (x) { if (x && (x.to_status || x.from_status) && statusRow === first) statusRow = x; });
        const mainTitle = String((statusRow && statusRow.title) || "").trim();
        const titles = [];
        const details = [];
        g.forEach(function (x) {
          const t = String((x && x.title) || "").trim();
          if (t && t !== mainTitle && titles.indexOf(t) === -1) titles.push(t);
          const d = String((x && x.details) || "").trim();
          if (d && details.indexOf(d) === -1) details.push(d);
        });
        const mergedDetails = details.concat(titles.map(function (t) { return "· " + t; })).join(" — ");
        return {
          occurred_at: (statusRow && statusRow.occurred_at) || first.occurred_at,
          title: mainTitle || first.title,
          details: mergedDetails || (statusRow && statusRow.details) || first.details,
          from_status: (statusRow && statusRow.from_status) || first.from_status,
          to_status: (statusRow && statusRow.to_status) || first.to_status,
          branch_name: (statusRow && statusRow.branch_name) || first.branch_name,
          actor_name: (statusRow && statusRow.actor_name) || first.actor_name,
          event_type: (statusRow && statusRow.event_type) || first.event_type
        };
      });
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

/* v257 — النافذة بقت تقبل كود جاي من بره (زرار الكود في سجل التحويلات
       المستلمة)، من غير ما تغيّر الكود المكتوب في شاشة الاستلام. */
window.openCodeTimeline = async function (codeArg) {
      if (!requirePerm("screen.receiving", "ليس لديك صلاحية فتح تاريخ الكود")) return;
      const asked = (codeArg === null || codeArg === undefined) ? "" : String(codeArg).trim();
      const code = asked !== "" ? asked : String(document.getElementById("barcodeInput").value || "").trim();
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
      const renderRows = (rawRows) => {
        const rows = mergeTimelineRows(rawRows);
        return rows.length ? renderCodeTimelineRows(rows)
          : codeTimelineMessage("مفيش حركات ظاهرة للكود ده في نطاقك. حدّث الصفحة لو السجل اتسجل حالاً.");
      };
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
      /* v259 — السجل اللي اتحل النهاردة لسه بيتعدل باقي اليوم */
      const resolvedToday = (typeof window.errorResolvedToday === "function") && window.errorResolvedToday(err);
      if (errorIsClosed(err) && !resolvedToday) {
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

  /* الأسماء اللي بره الملف بينادي عليها */
  root.transferCaseTargetId = transferCaseTargetId;
  root.transferCaseOpener = transferCaseOpener;
  root.transferCaseIssue = transferCaseIssue;
  root.linkedTransferForError = linkedTransferForError;
  root.findExistingDispatch = findExistingDispatch;
  root.bindTransferCaseKeys = bindTransferCaseKeys;
  root.codeTimelineToken = codeTimelineToken;
  root.setCodeTimelineBody = setCodeTimelineBody;
  root.codeTimelineMessage = codeTimelineMessage;
  root.renderCodeTimelineRows = renderCodeTimelineRows;
  root.resolveManualError = resolveManualError;
  root.errorEditTargetId = errorEditTargetId;
  root.setErrorEditMessage = setErrorEditMessage;
})(window);
