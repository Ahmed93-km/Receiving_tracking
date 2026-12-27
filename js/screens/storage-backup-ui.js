/* ===== المساحة والنسخ الاحتياطي والاستعادة — v216 ===== */
/* اتنقلت من js/05-main-app.js زي ما هي (كانت سطور 7935–8532 قبل النقل).
   الكود جوه ما اتغيرش حرف. الأسماء اللي باقي البرنامج بينادي عليها لسه شغالة
   على window بنفس الاسم: loadStorageStats، downloadFullBackup، chooseRestoreBackup،
   restoreFullBackup، previewCleanup، exportCleanupBackup، deleteCleanupData،
   وباقي دوال اللوحة.
   حالة اللوحة (storageStats / storageStatsAt / storageStatsLoading) فضلت في
   05-main-app.js عن قصد: doSignOut بتصفّرها هناك، والموديول بيقراها ويكتبها
   على نفس المتغير العام. مفيش أي سطر بيتنفّذ وقت التحميل هنا: كل اللي في الملف
   تعريفات دوال وثوابت بس، فمفيش حاجة بتحتاج اتصال قاعدة بيانات قبل boot(). */
(function (root) {
  /* v216 — كل مدخل في الملف ده بيتلف بـguard: أي خطأ بيتسجل بمكانه. */
  const guard = window.AlfaBoundary.scope('storage-backup-ui.js', 'admin', function () {
    /* ملخص آمن: هل فيه نسخة مختارة للاسترداد بس — مفيش أي محتوى نسخة أو مفاتيح */
    return { restoreSelected: !!(typeof selectedRestoreBackup !== 'undefined' && selectedRestoreBackup) };
  });

    /* v216 — الحالة والدوال دي كانت في app.js الأصلي واتنسيت في النقل؛
       مستخدمة في الملف ده بس (المعاينة، التحميل، والحذف). */
    let cleanupSelection = [];
    let cleanupExported = false;
    /* v66 — النسخة الاحتياطية الكاملة اللي اتحملت في الجلسة دي. الحذف ما يبدأش من غيرها.
       العلم بيرجع فاضي مع إعادة تحميل الصفحة، فالشرط بيتحقق في كل جلسة عمل. */
    let sessionBackupTakenAt = null;
    /* v239 (تكملة ٤) — مفتاح عملية الاسترداد بقى من محتوى الملف نفسه.
       قبل كده كان من backup.createdAt وهو بيقرا من state، والملف بيحط createdAt
       فوق الـstate، فكل الملفات كانت بتشترك في «restore:manual»: استعادة ملف
       تاني بعد محاولة فاشلة كانت بتاخد نفس مفتاح العملية.
       بصمة نصية بسيطة: نفس الملف = نفس المفتاح، وملف مختلف = مفتاح مختلف. */
    let selectedRestoreKey = "";
    function restoreFileKey(text) {
      const body = String(text || "");
      let h1 = 5381, h2 = 52711;
      for (let i = 0; i < body.length; i++) {
        const c = body.charCodeAt(i);
        h1 = (h1 * 33 + c) % 4294967296;
        h2 = (h2 * 31 + c) % 4294967296;
      }
      return "restore:" + h1.toString(36) + "-" + h2.toString(36) + "-" + body.length.toString(36);
    }
    function cleanupBackupNoteText() {
      return sessionBackupTakenAt
        ? "نسخة احتياطية كاملة اتحملت في الجلسة دي (" + formatTimestamp(sessionBackupTakenAt.toISOString()) + "). التنظيف مسموح."
        : "مفيش نسخة احتياطية كاملة في الجلسة دي. نزّل نسخة من صفحة «النسخ الاحتياطي» قبل التنظيف — الحذف مش هيشتغل قبلها.";
    }
    function renderCleanupBackupNote() {
      const el = document.getElementById("cleanupBackupNote");
      if (!el) return;
      el.textContent = cleanupBackupNoteText();
      el.style.color = sessionBackupTakenAt ? "var(--muted)" : "var(--warning)";
    }



    /* حدود الخطة المعروضة في لوحة Supabase */
    const PLAN_LIMITS = {
      databaseBytes: 500 * 1024 * 1024,
      storageBytes: 1024 * 1024 * 1024,
      monthlyActiveUsers: 50000
    };

    const PLAN_BYTE_UNITS = [
      { label: "جيجابايت", size: 1024 * 1024 * 1024 },
      { label: "ميجابايت", size: 1024 * 1024 },
      { label: "كيلوبايت", size: 1024 },
      { label: "بايت", size: 1 }
    ];

    function planNumber(value) {
      const n = Math.round((Number(value) || 0) * 100) / 100;
      return String(n);
    }

    /* رقم مختصر + وحدة واحدة مشتركة، مثل: "30 / 500 ميجابايت" */
    function planBytesUsedLimit(used, limit) {
      const lim = Number(limit) || 0;
      const unit = PLAN_BYTE_UNITS.find(function (u) { return lim >= u.size; }) || PLAN_BYTE_UNITS[PLAN_BYTE_UNITS.length - 1];
      return planNumber((Number(used) || 0) / unit.size) + " / " + planNumber(lim / unit.size) + " " + unit.label;
    }

    function planBytesRemaining(used, limit) {
      const lim = Number(limit) || 0;
      const unit = PLAN_BYTE_UNITS.find(function (u) { return lim >= u.size; }) || PLAN_BYTE_UNITS[PLAN_BYTE_UNITS.length - 1];
      const remaining = Math.max(0, lim - (Number(used) || 0));
      return "المتبقي " + planNumber(remaining / unit.size) + " " + unit.label;
    }

    function planPercent(used, limit) {
      const lim = Number(limit) || 0;
      if (lim <= 0) return 0;
      return Math.max(0, ((Number(used) || 0) / lim) * 100);
    }

    function planLevel(pct) {
      if (pct >= 90) return "danger";
      if (pct >= 75) return "warn";
      return "neutral";
    }

    const PLAN_LEVEL_COLORS = { neutral: "#0f4c81", warn: "#d97706", danger: "#dc2626" };

    function renderPlanRow(id, usedText, remainingText, pct) {
      const row = document.getElementById("planRow_" + id);
      if (!row) return;
      row.style.display = "";
      setStorageText("planUsed_" + id, usedText);
      setStorageText("planRemaining_" + id, remainingText);
      setStorageText("planPct_" + id, pct.toFixed(1) + "%");
      const bar = document.getElementById("planBar_" + id);
      if (bar) {
        const level = planLevel(pct);
        bar.style.width = Math.min(100, pct).toFixed(1) + "%";
        bar.style.background = PLAN_LEVEL_COLORS[level];
        bar.dataset.level = level;
      }
    }

    /* سعة التحويلات المتبقية: متوسط حجم التحويل مقابل المساحة المتبقية في الخطة */
    const PLAN_FALLBACK_AVG_BYTES = 800;

    function renderPlanCapacity(stats) {
      const dbUsed = Number(stats.databaseBytes) || 0;
      const remaining = Math.max(0, PLAN_LIMITS.databaseBytes - dbUsed);
      const rawAvg = stats.avgBytesPerTransfer;
      const measured = rawAvg != null && isFinite(Number(rawAvg)) && Number(rawAvg) > 0;
      const avg = measured ? Number(rawAvg) : PLAN_FALLBACK_AVG_BYTES;
      const capacity = Math.floor(remaining / avg);

      const avgEl = document.getElementById("planAvgLine");
      if (avgEl) {
        avgEl.textContent = "متوسط التحويل الواحد: " + formatBytesAr(avg) +
          (measured ? " (مقاس من بياناتك)" : " (تقديري لحد ما البيانات تكتر)");
      }
      const capEl = document.getElementById("planCapacityLine");
      if (capEl) capEl.textContent = "المتبقي يكفي حوالي " + capacity.toLocaleString("en-US") + " تحويل";

      const countEl = document.getElementById("planCountLine");
      const count = stats.transfersCount;
      if (countEl) {
        if (count == null || isNaN(Number(count))) {
          countEl.style.display = "none";
        } else {
          countEl.style.display = "";
          countEl.textContent = "عدد التحويلات المسجلة: " + Number(count).toLocaleString("en-US");
        }
      }
    }

    function renderPlanUsage(stats) {
      const card = document.getElementById("planUsageCard");
      if (!card) return;
      card.style.display = "";

      const dbUsed = Number(stats.databaseBytes) || 0;
      renderPlanRow("db",
        planBytesUsedLimit(dbUsed, PLAN_LIMITS.databaseBytes),
        planBytesRemaining(dbUsed, PLAN_LIMITS.databaseBytes),
        planPercent(dbUsed, PLAN_LIMITS.databaseBytes));

      const fileUsed = Number(stats.storageBytes) || 0;
      renderPlanRow("files",
        planBytesUsedLimit(fileUsed, PLAN_LIMITS.storageBytes),
        planBytesRemaining(fileUsed, PLAN_LIMITS.storageBytes),
        planPercent(fileUsed, PLAN_LIMITS.storageBytes));

      /* المستخدمون النشطون: يظهر الصف فقط إذا أعادت الدالة الرقم (قاعدة أحدث) */
      const mauRow = document.getElementById("planRow_mau");
      const mau = stats.monthlyActiveUsers;
      if (mauRow && (mau == null || isNaN(Number(mau)))) {
        mauRow.style.display = "none";
      } else if (mauRow) {
        const used = Number(mau) || 0;
        const limit = PLAN_LIMITS.monthlyActiveUsers;
        renderPlanRow("mau",
          used.toLocaleString("en-US") + " / " + limit.toLocaleString("en-US"),
          "المتبقي " + Math.max(0, limit - used).toLocaleString("en-US") + " مستخدم",
          planPercent(used, limit));
      }

      renderPlanCapacity(stats);
    }

    function hidePlanUsage() {
      const card = document.getElementById("planUsageCard");
      if (card) card.style.display = "none";
    }

    /* تنسيق الأحجام بالعربية: بايت / كيلوبايت / ميجابايت / جيجابايت */
    function formatBytesAr(bytes) {
      if (bytes == null || bytes === "") return "-";
      const n = Number(bytes);
      if (!isFinite(n) || n < 0) return "-";
      if (n < 1024) return Math.round(n) + " بايت";
      if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " كيلوبايت";
      if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + " ميجابايت";
      return (n / (1024 * 1024 * 1024)).toFixed(2) + " جيجابايت";
    }

    function setStorageText(id, value) {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    }

    function renderStorageStats() {
      const stats = storageStats || { databaseBytes: 0, storageBytes: 0, tables: [] };
      const tables = (stats.tables || []).slice().sort(function (a, b) {
        return (Number(b && b.total_bytes) || 0) - (Number(a && a.total_bytes) || 0);
      });
      const totalRows = tables.reduce(function (acc, t) { return acc + (Number(t && t.est_rows) || 0); }, 0);

      setStorageText("storageDbText", formatBytesAr(stats.databaseBytes));
      setStorageText("storageFilesText", formatBytesAr(stats.storageBytes));
      setStorageText("storageTablesCountText", String(tables.length));
      setStorageText("storageRecordsText", totalRows.toLocaleString("en-US"));

      const realRow = document.getElementById("storageRealRow");
      const estimateRow = document.getElementById("storageEstimateRow");
      const tablesCard = document.getElementById("storageTablesCard");
      if (realRow) realRow.style.display = "";
      if (estimateRow) estimateRow.style.display = "none";
      if (tablesCard) tablesCard.style.display = "";

      const body = document.getElementById("storageTablesBody");
      if (body) {
        const shown = tables.slice(0, 20);
        const rowsHtml = shown.map(function (t) {
          const rowCount = t && t.est_rows != null ? Number(t.est_rows).toLocaleString("en-US") : "-";
          return "<tr><td>" + escapeHtml((t && t.name) || "-") + "</td>" +
            "<td>" + formatBytesAr(t && t.total_bytes) + "</td>" +
            "<td>" + formatBytesAr(t && t.table_bytes) + "</td>" +
            "<td>" + rowCount + "</td></tr>";
        }).join("");
        const rest = tables.length - shown.length;
        body.innerHTML = rowsHtml
          ? rowsHtml + (rest > 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--muted);">و ' + rest + ' جدولًا آخر بحجم أصغر</td></tr>' : "")
          : '<tr><td colspan="4" style="text-align:center;color:var(--muted);">لا توجد بيانات جداول في استجابة قاعدة البيانات</td></tr>';
      }

      renderPlanUsage(stats);

      setStorageText("storageSourceNote", "أرقام حقيقية من قاعدة البيانات (app_storage_stats) — آخر تحديث: " +
        (storageStatsAt ? formatTimestamp(storageStatsAt.toISOString()) : "-"));
    }

    async function renderStorageEstimate(reason) {
      const used = getStateBytes();
      let quota = 5 * 1024 * 1024;
      try {
        if (navigator.storage && navigator.storage.estimate) {
          const est = await navigator.storage.estimate();
          if (est && est.quota) quota = est.quota;
        }
      } catch (e) {}
      const remaining = Math.max(0, quota - used);
      const pct = Math.min(100, (used / quota) * 100);
      const total = (state.transfers?.length || 0) + (state.errors?.length || 0) + (state.relationsCases?.length || 0) +
        (state.dispatches?.length || 0) + (state.lifecycle?.length || 0) + (state.auditLogs?.length || 0) +
        (state.archivedItems?.length || 0);

      setStorageText("storageUsedText", formatBytesAr(used));
      setStorageText("storageRemainingText", formatBytesAr(remaining));
      setStorageText("storagePercentText", pct.toFixed(2) + "%");
      setStorageText("storageRecordsEstimateText", String(total));

      hidePlanUsage();
      const realRow = document.getElementById("storageRealRow");
      const estimateRow = document.getElementById("storageEstimateRow");
      const tablesCard = document.getElementById("storageTablesCard");
      if (realRow) realRow.style.display = "none";
      if (estimateRow) estimateRow.style.display = "";
      if (tablesCard) tablesCard.style.display = "none";

      const bar = document.getElementById("storageProgressBar");
      if (bar) {
        bar.style.width = pct + "%";
        bar.style.background = pct >= 85 ? "#dc2626" : pct >= 70 ? "#f59e0b" : "#16a34a";
      }

      setStorageText("storageSourceNote", "تعذر قراءة إحصائيات قاعدة البيانات — الأرقام المعروضة تقديرية من بيانات الجلسة الحالية وليست من الخادم." +
        (reason ? " السبب: " + reason : ""));
    }

    async function loadStorageStats() {
      if (storageStatsLoading) return;
      storageStatsLoading = true;
      setStorageText("storageSourceNote", "جارٍ قراءة إحصائيات المساحة من قاعدة البيانات...");
      try {
        if (!sb || typeof sb.rpc !== "function") throw new Error("دالة إحصائيات المساحة غير متاحة في هذه النسخة");
        const res = await sb.rpc("app_storage_stats");
        if (res && res.error) throw res.error;
        let payload = res ? res.data : null;
        if (Array.isArray(payload)) payload = payload[0];
        if (!payload || typeof payload !== "object") throw new Error("استجابة غير متوقعة من app_storage_stats");
        storageStats = {
          databaseBytes: Number(payload.database_bytes) || 0,
          storageBytes: Number(payload.storage_bytes) || 0,
          monthlyActiveUsers: payload.monthly_active_users == null ? null : Number(payload.monthly_active_users),
          transfersCount: payload.transfers_count == null ? null : Number(payload.transfers_count),
          avgBytesPerTransfer: payload.avg_bytes_per_transfer == null ? null : Number(payload.avg_bytes_per_transfer),
          tables: Array.isArray(payload.tables) ? payload.tables : []
        };
        storageStatsAt = new Date();
        renderStorageStats();
      } catch (e) {
        storageStats = null;
        storageStatsAt = null;
        const msg = (e && e.message) || "";
        const reason = (e && e.code === "42501") || /permission denied|not allowed/i.test(msg)
          ? "صلاحية غير كافية لقراءة الإحصائيات"
          : pgErrorText(e);
        await renderStorageEstimate(reason);
      } finally {
        storageStatsLoading = false;
      }
    }
    function downloadFullBackup() {
      if (!requirePerm("admin.backup_download")) return;
      const payload={app:"TransferManagement",version:1,createdAt:new Date().toISOString(),state};
      downloadFileBlob(`transfer_system_full_backup_${todayCairoStr()}.json`,JSON.stringify(payload,null,2),"application/json;charset=utf-8");
      sessionBackupTakenAt = new Date(); renderCleanupBackupNote();
      addAuditLog("النسخ الاحتياطي","تحميل نسخة احتياطية كاملة","-","-"); saveState(); showToast("تم تحميل النسخة الاحتياطية الكاملة");
    }
    async function chooseRestoreBackup(file) {
      selectedRestoreBackup=null; selectedRestoreKey=""; const info=document.getElementById("backupFileInfo");
      if(!file){if(info)info.textContent="لم يتم اختيار ملف استرداد.";return;}
      try { const text=await file.text(); const data=JSON.parse(text); if(data?.app!=="TransferManagement"||!data?.state||!Array.isArray(data.state.transfers)||!Array.isArray(data.state.users)) throw new Error(); selectedRestoreBackup=data; selectedRestoreKey=restoreFileKey(text); if(info)info.textContent=`تم اختيار: ${file.name} - تاريخ النسخة: ${data.createdAt||"غير مسجل"}`; }
      catch(e){if(info)info.textContent="الملف غير صالح أو ليس نسخة احتياطية من البرنامج.";showToast("ملف النسخة الاحتياطية غير صالح");}
    }
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    function buildRestorePayload(backup) {
      const idMap = {};
      const actor = getCurrentUser();
      const actorId = actor && actor.id && UUID_RE.test(String(actor.id)) ? actor.id : null;
      const now = nowIso();
      const toId = function (id) {
        const s = String(id == null ? "" : id);
        if (!s) return uuid();
        if (UUID_RE.test(s)) return s;
        if (!idMap[s]) idMap[s] = uuid();
        return idMap[s];
      };
      const backupTransfers = (backup.transfers || []).filter(function (t) { return t && t.id; });
      const knownTransferIds = {};
      backupTransfers.forEach(function (t) { knownTransferIds[String(t.id)] = true; });
      const mapTransferId = function (id) {
        const s = String(id == null ? "" : id);
        return s && knownTransferIds[s] ? toId(s) : null;
      };

      const payload = {
        transfers: [], transfer_errors: [], relations_cases: [], transfer_exceptions: [],
        branch_dispatches: [], transfer_lifecycle_events: [], audit_logs: [],
        lookups: [], branches: []
      };

      backupTransfers.forEach(function (t) {
        const period = backupBarcodePeriod(t, t.barcode);
        if (!period) throw new Error("تعذّر تأكيد سنة وشهر أحد أكواد النسخة من بياناته المحفوظة. لم يبدأ الاسترداد. الكود: " + String(t.barcode || "غير مسجّل"));
        payload.transfers.push({
          id: toId(t.id),
          barcode_full: t.barcode || null,
          entry_method: t.method || null,
          branch_code: t.branchCode == null ? null : String(t.branchCode),
          branch_name: t.branchName || null,
          code_year: period.year,
          code_month: period.month,
          sequence_no: t.seq || null,
          status: t.status || null,
          received_by: t.receivedBy && UUID_RE.test(String(t.receivedBy)) ? String(t.receivedBy) : null,
          received_at: t.createdAt || null,
          updated_by: actorId,
          updated_at: now,
          is_archived: Boolean(t.archived),
          archive_reason: t.archiveReason || null,
          cancel_reason: t.cancelReason || null
        });
      });

      (backup.errors || []).forEach(function (e) {
        if (!e || !e.id) return;
        payload.transfer_errors.push({
          id: toId(e.id),
          transfer_id: mapTransferId(e.transferId),
          is_manual_entry: !e.transferId,
          branch_code: e.branchCode == null ? null : String(e.branchCode),
          branch: e.branch || null,
          acc_n: e.accN || null,
          patient_name: e.patientName || "",
          contract: e.contract || null,
          mistake: e.mistake || null,
          notes: e.notes || null,
          is_resolved: Boolean(e.resolved),
          created_by: e.createdBy && UUID_RE.test(String(e.createdBy)) ? String(e.createdBy) : null,
          created_at: e.createdAt || null,
          updated_by: actorId,
          updated_at: now,
          is_archived: Boolean(e.archived),
          archive_reason: e.archiveReason || null
        });
      });

      (backup.relationsCases || []).forEach(function (r) {
        if (!r || !r.id) return;
        payload.relations_cases.push({
          id: toId(r.id),
          transfer_id: mapTransferId(r.transferId),
          barcode_full: r.barcode || null,
          branch_name: r.branchName || null,
          rep_name: r.repName || null,
          follow_up_notes: r.notes || null,
          case_status: r.status || "pending",
          opened_by: r.openedBy && UUID_RE.test(String(r.openedBy)) ? String(r.openedBy) : null,
          opened_at: r.createdAt || null,
          updated_by: actorId,
          updated_at: now,
          is_archived: Boolean(r.archived),
          archive_reason: r.archiveReason || null
        });
      });

      (backup.exceptions || []).forEach(function (x) {
        if (!x || !x.id) return;
        payload.transfer_exceptions.push({
          id: toId(x.id),
          transfer_id: mapTransferId(x.transferId),
          barcode_full: x.barcode || null,
          branch_name: x.branchName || null,
          granted_by_name: x.grantedBy || null,
          internal_responsible_name: x.internalResp || null,
          exception_notes: x.notes || null,
          approved_by: x.approvedBy && UUID_RE.test(String(x.approvedBy)) ? String(x.approvedBy) : null,
          approved_at: x.createdAt || null,
          updated_by: actorId,
          updated_at: now,
          is_archived: Boolean(x.archived),
          archive_reason: x.archiveReason || null
        });
      });

      (backup.dispatches || []).forEach(function (d) {
        if (!d || !d.id) return;
        payload.branch_dispatches.push({
          id: toId(d.id),
          transfer_id: mapTransferId(d.transferId),
          barcode_full: d.barcode || null,
          original_branch_code: d.originalBranchCode == null ? null : String(d.originalBranchCode),
          original_branch_name: d.originalBranchName || null,
          target_branch_code: d.targetBranchCode == null ? null : String(d.targetBranchCode),
          target_branch_name: d.targetBranchName || null,
          branch_was_modified: String(d.originalBranchCode) !== String(d.targetBranchCode),
          dispatched_by: d.dispatchedBy && UUID_RE.test(String(d.dispatchedBy)) ? String(d.dispatchedBy) : null,
          dispatched_at: d.createdAt || null,
          notes: d.notes || null,
          is_archived: Boolean(d.archived),
          archive_reason: d.archiveReason || null,
          updated_by: actorId,
          updated_at: now
        });
      });

      (backup.lifecycle || []).forEach(function (ev) {
        if (!ev || !ev.id) return;
        payload.transfer_lifecycle_events.push({
          id: toId(ev.id),
          barcode_full: ev.barcode || null,
          transfer_id: mapTransferId(ev.transferId),
          event_type: ev.type || null,
          event_title_ar: ev.title || null,
          event_details: ev.details || null,
          branch_name: ev.branchName || null,
          actor_name: ev.actorName || null,
          occurred_at: ev.createdAt || null
        });
      });

      (backup.auditLogs || []).forEach(function (l) {
        if (!l || !l.id) return;
        payload.audit_logs.push({
          id: toId(l.id),
          entity_type: l.screen || null,
          entity_id: l.barcode || null,
          action: l.actionTitle || null,
          new_data: {
            actor_name: l.actorName || "",
            actor_role: l.actorRole || "",
            screen: l.screen || "",
            barcode: l.barcode || "-",
            branch_name: l.branchName || "-",
            at: l.at || ""
          },
          actor_id: l.actorId && UUID_RE.test(String(l.actorId)) ? String(l.actorId) : null,
          created_at: l.createdAt || null
        });
      });

      const existingBranchCodes = BRANCHES.map(function (b) { return String(b.code); });
      (backup.branches || []).forEach(function (b) {
        if (!b || b.code == null || !b.name) return;
        if (existingBranchCodes.indexOf(String(b.code)) >= 0) return;
        existingBranchCodes.push(String(b.code));
        payload.branches.push({ id: uuid(), branch_code: String(b.code), branch_name: b.name, is_active: true });
      });

      const lookups = backup.lookups || {};
      const addLookups = function (type, list, existing) {
        (list || []).forEach(function (v) {
          const val = String(v == null ? "" : v).trim();
          if (!val || existing[val]) return;
          existing[val] = true;
          const spec = lookupSpec(type, val);
          if (spec) payload.lookups.push(spec);
        });
      };
      addLookups("contract", lookups.contracts, Object.assign({}, lookupIds.contracts));
      addLookups("relations_rep", lookups.relationsReps, Object.assign({}, lookupIds.relationsReps));
      addLookups("authority", lookups.authorities, Object.assign({}, lookupIds.authorities));
      addLookups("mistake", lookups.mistakes, Object.assign({}, lookupIds.mistakes));

      return payload;
    }

    async function restoreFullBackup() {
      if (!requirePerm("admin.backup_restore")) return;
      if (!selectedRestoreBackup) { showToast("اختر ملف نسخة احتياطية صالح أولًا"); return; }
      if (prompt("اكتب كلمة استرداد لتأكيد استعادة بيانات النسخة إلى قاعدة البيانات (الاسترداد بيضيف بيانات النسخة للقاعدة، ومابيستبدلش ومابيمسحش اللي موجود):") !== "استرداد") { showToast("تم إلغاء الاسترداد"); return; }

      const backup = selectedRestoreBackup.state;
      let payload;
      try { payload = buildRestorePayload(backup); }
      catch (error) {
        const info = document.getElementById("backupFileInfo");
        if (info) info.textContent = pgErrorText(error);
        showToast(pgErrorText(error));
        return;
      }
      const invalidArchives = Object.keys(ARCHIVE_UI_POLICY).map((key) => ARCHIVE_UI_POLICY[key].table)
        .concat(["relations_cases", "transfer_exceptions"])
        .reduce((n, table) => n + payload[table].filter((row) => row.is_archived && !cleanArchiveReason(row.archive_reason)).length, 0);
      if (invalidArchives) {
        const note = `النسخة فيها ${invalidArchives} سجل مؤرشف من غير سبب صالح. لم يبدأ الاسترداد.`;
        const info = document.getElementById("backupFileInfo");
        if (info) info.textContent = note;
        showToast(note);
        return;
      }
      const problems = [];
      const step = async function (label, fn) {
        try { await fn(); } catch (e) { problems.push(label + ": " + pgErrorText(e)); }
      };

      showToast("جارٍ استرداد النسخة الاحتياطية...");
      /* v225 — الاستعادة كلها في معاملة واحدة. لو الدالة مش موجودة بنكمل
         بالطريقة القديمة ونقول للمستخدم إنها مش في معاملة واحدة. */
      let atomicRestore = null;
      const restoreKey = selectedRestoreKey || ("restore:" + (backup.createdAt || "manual"));
      try {
        const atomicRes = await window.AlfaAtomic.call("restoreBackup", {
          p_idem: window.AlfaAtomic.keyFor(restoreKey),
          p_payload: payload
        });
        if (atomicRes.ok && atomicRes.data) atomicRestore = atomicRes.data;
        else if (atomicRes.missing) showToast(window.AlfaAtomic.missingText("restoreBackup"));
      } catch (atomicError) {
        const text = "فشل الاسترداد: " + pgErrorText(atomicError) + " — مفيش أي حاجة اتحفظت (المعاملة اتلغت).";
        const info = document.getElementById("backupFileInfo");
        if (info) info.textContent = text;
        showToast(text);
        return;
      }
      if (atomicRestore) {
        window.AlfaAtomic.clearKey(restoreKey);
        problems.push.apply(problems, []);
        try {
          await loadEverything(); populateSelects(); renderAll(); loadStorageStats();
        } catch (e) { problems.push("reload: " + pgErrorText(e)); }
        const infoOk = document.getElementById("backupFileInfo");
        const saved = (atomicRestore.inserted != null) ? atomicRestore.inserted : "?";
        if (infoOk) infoOk.textContent = "تم استرداد النسخة الاحتياطية كاملة في معاملة واحدة (" + saved + " سجل).";
        showToast("تم استرداد النسخة الاحتياطية بنجاح");
        selectedRestoreBackup = null;
        selectedRestoreKey = "";
        addAuditLog("النسخ الاحتياطي", "استرداد نسخة احتياطية", "-", "معاملة واحدة: " + saved + " سجل");
        return;
      }
      await step("branches", function () { return dbInsertMany("branches", payload.branches); });
      for (const spec of payload.lookups) {
        await step(spec.table, function () { return dbInsertMany(spec.table, [spec.row]); });
      }
      await step("transfers", function () { return dbInsertMany("transfers", payload.transfers); });
      await step("transfer_errors", function () { return dbInsertMany("transfer_errors", payload.transfer_errors); });
      await step("relations_cases", function () { return dbInsertMany("relations_cases", payload.relations_cases); });
      await step("transfer_exceptions", function () { return dbInsertMany("transfer_exceptions", payload.transfer_exceptions); });
      await step("branch_dispatches", function () { return dbInsertMany("branch_dispatches", payload.branch_dispatches); });
      await step("transfer_lifecycle_events", function () { return dbInsertMany("transfer_lifecycle_events", payload.transfer_lifecycle_events); });
      await step("audit_logs", function () { return dbInsertMany("audit_logs", payload.audit_logs); });

      try {
        await loadEverything();
        populateSelects();
        renderAll();
        loadStorageStats();
      } catch (e) {
        problems.push("reload: " + pgErrorText(e));
      }

      const info = document.getElementById("backupFileInfo");
      if (problems.length) {
        const text = "تم الاسترداد مع أخطاء في: " + problems.join(" • ");
        if (info) info.textContent = text;
        const banner = document.getElementById("dbErrorBanner");
        const detail = document.getElementById("dbErrorDetail");
        if (banner && detail) { detail.textContent = text; banner.classList.add("show"); }
        showToast("تم الاسترداد مع أخطاء — راجع شريط الخطأ");
      } else {
        if (info) info.textContent = "تم استرداد النسخة الاحتياطية إلى قاعدة البيانات بنجاح.";
        showToast("تم استرداد النسخة الاحتياطية بنجاح");
      }
      selectedRestoreBackup = null;
      /* v151 — استرداد النسخة الاحتياطية بيغيّر الداتابيز كلها: لازم يتسجل */
      addAuditLog("النسخ الاحتياطي", "استرداد نسخة احتياطية" + (problems.length ? " مع أخطاء" : ""), "-",
        problems.length ? problems.join(" • ").slice(0, 120) : "-");
    }

    function previewCleanup() {
      if (!requirePerm("admin.cleanup_preview")) return;
      const from=document.getElementById("cleanupFrom").value,to=document.getElementById("cleanupTo").value,status=document.getElementById("cleanupStatus").value;
      if(!from||!to){showToast("يجب تحديد تاريخ البداية والنهاية");return;} if(from>to){showToast("تاريخ البداية يجب ألا يكون بعد تاريخ النهاية");return;}
      cleanupSelection=state.transfers.filter(t=>{const d=toCairoDateStr(t.createdAt);return d>=from&&d<=to&&(!status||t.status===status);}); cleanupExported=false;
      const ids=new Set(cleanupSelection.map(t=>t.barcode)); const movements=state.lifecycle.filter(e=>ids.has(e.barcode)).length;
      document.getElementById("cleanupPreview").innerHTML=`تم العثور على <strong>${cleanupSelection.length}</strong> كود، مرتبطة بـ <strong>${movements}</strong> حركة. يجب تحميل الكشف قبل الحذف.`;
      renderCleanupBackupNote();
    }
    function exportCleanupBackup() {
      if (!requirePerm("admin.cleanup_preview")) return;
      if(!cleanupSelection.length){showToast("نفذ المعاينة أولًا");return;}
      const codes=new Set(cleanupSelection.map(t=>t.barcode));
      const packageData={createdAt:new Date().toISOString(),transfers:cleanupSelection,lifecycle:state.lifecycle.filter(x=>codes.has(x.barcode)),dispatches:state.dispatches.filter(x=>codes.has(x.barcode)),exceptions:state.exceptions.filter(x=>codes.has(x.barcode)),relationsCases:state.relationsCases.filter(x=>codes.has(x.barcode)),errors:state.errors.filter(x=>codes.has(x.accN))};
      downloadFileBlob(`cleanup_backup_${todayCairoStr()}.json`,JSON.stringify(packageData,null,2),"application/json;charset=utf-8");
      cleanupExported=true; showToast("تم تحميل كشف ونسخة البيانات المحددة");
    }
    function deleteCleanupData() {
      if (!requirePerm("admin.cleanup", "ليس لديك صلاحية حذف البيانات")) return;
      if(!cleanupSelection.length){showToast("لا توجد بيانات محددة");return;} if(!cleanupExported){showToast("يجب تحميل كشف البيانات قبل الحذف");return;}
      /* v66 — التنظيف بيمسح أكواد وحركات، فما يبدأش غير بعد نسخة احتياطية كاملة في الجلسة دي.
         الحذف اللي بيتمسح معاه تاريخ الفترة لازم يبقى له أصل يرجع له. */
      if(!sessionBackupTakenAt){
        const note="مفيش نسخة احتياطية كاملة في الجلسة دي. نزّل نسخة من صفحة «النسخ الاحتياطي» الأول، وبعدها ارجع للتنظيف. مفيش أي حاجة اتشغلت.";
        const box=document.getElementById("cleanupPreview"); if(box) box.textContent=note;
        renderCleanupBackupNote(); showToast(note); return;
      }
      const reason=prompt("اكتب سبب تنظيف البيانات:"); if(reason===null)return; if(!reason.trim()){showToast("يجب كتابة سبب التنظيف");return;}
      if(prompt(`اكتب كلمة حذف لتأكيد حذف ${cleanupSelection.length} كود:`)!=="حذف"){showToast("لم يتم تأكيد الحذف");return;}
      const ids=new Set(cleanupSelection.map(t=>t.id)),codes=new Set(cleanupSelection.map(t=>t.barcode));
      const idList=[...ids], codeList=[...codes], removedCount=cleanupSelection.length;
      showWriteIssue("admin","");
      /* v66 — مفيش شاشة ولا سطر مراجعة قبل تأكيد القاعدة. لو أي خطوة اترفضت،
         الأكواد تفضل زي ما هي على الشاشة والسبب يظهر في مكانه. */
      enqueueWrite(`تنظيف ${idList.length} كود من قاعدة البيانات`, async () => {
        try {
          await dbUpdateWhere("transfer_errors","transfer_id",idList,{transfer_id:null});
          await dbDeleteWhere("transfer_lifecycle_events","barcode_full",codeList);
          await dbDeleteWhere("branch_dispatches","barcode_full",codeList);
          await dbDeleteWhere("transfer_exceptions","barcode_full",codeList);
          await dbDeleteWhere("relations_cases","barcode_full",codeList);
          await dbDeleteIds("transfers",idList);
        } catch (error) {
          const box=document.getElementById("cleanupPreview");
          if(box) box.textContent="فشل التنظيف — مفيش أي كود اتشال. " + pgErrorText(error);
          throw error;
        }
        stateStore.update("admin.cleanupCompleted", function () {
        state.transfers=state.transfers.filter(t=>!ids.has(t.id));
        state.lifecycle=state.lifecycle.filter(x=>!codes.has(x.barcode));
        state.dispatches=state.dispatches.filter(x=>!codes.has(x.barcode));
        state.exceptions=state.exceptions.filter(x=>!codes.has(x.barcode));
        state.relationsCases=state.relationsCases.filter(x=>!codes.has(x.barcode));
        });
        addAuditLog("تنظيف البيانات",`حذف ${removedCount} كود - السبب: ${reason}`,"-","-");
        cleanupSelection=[];cleanupExported=false;saveState();renderAll();loadStorageStats();
        const box=document.getElementById("cleanupPreview");
        if(box) box.textContent="اكتملت عملية التنظيف بنجاح.";
        showToast("تم حذف البيانات المحددة");
      });
    }

  /* ---- الأسماء اللي باقي البرنامج بينادي عليها ---- */
  root.AlfaStorageBackup = Object.freeze({
    PLAN_BYTE_UNITS: PLAN_BYTE_UNITS,
    PLAN_FALLBACK_AVG_BYTES: PLAN_FALLBACK_AVG_BYTES,
    PLAN_LEVEL_COLORS: PLAN_LEVEL_COLORS,
    PLAN_LIMITS: PLAN_LIMITS,
    UUID_RE: UUID_RE,
    buildRestorePayload: buildRestorePayload,
    chooseRestoreBackup: chooseRestoreBackup,
    deleteCleanupData: deleteCleanupData,
    downloadFullBackup: downloadFullBackup,
    exportCleanupBackup: exportCleanupBackup,
    formatBytesAr: formatBytesAr,
    hidePlanUsage: hidePlanUsage,
    loadStorageStats: loadStorageStats,
    planBytesRemaining: planBytesRemaining,
    planBytesUsedLimit: planBytesUsedLimit,
    planLevel: planLevel,
    planNumber: planNumber,
    planPercent: planPercent,
    previewCleanup: previewCleanup,
    renderPlanCapacity: renderPlanCapacity,
    renderPlanRow: renderPlanRow,
    renderPlanUsage: renderPlanUsage,
    renderStorageEstimate: renderStorageEstimate,
    renderStorageStats: renderStorageStats,
    restoreFullBackup: restoreFullBackup,
    setStorageText: setStorageText
  });
  root.PLAN_BYTE_UNITS = PLAN_BYTE_UNITS;
  root.PLAN_FALLBACK_AVG_BYTES = PLAN_FALLBACK_AVG_BYTES;
  root.PLAN_LEVEL_COLORS = PLAN_LEVEL_COLORS;
  root.PLAN_LIMITS = PLAN_LIMITS;
  root.UUID_RE = UUID_RE;
  root.buildRestorePayload = buildRestorePayload;
  root.chooseRestoreBackup = guard(chooseRestoreBackup);
  root.deleteCleanupData = deleteCleanupData;
  root.downloadFullBackup = guard(downloadFullBackup);
  root.exportCleanupBackup = exportCleanupBackup;
  root.formatBytesAr = formatBytesAr;
  root.hidePlanUsage = hidePlanUsage;
  root.loadStorageStats = loadStorageStats;
  root.planBytesRemaining = planBytesRemaining;
  root.planBytesUsedLimit = planBytesUsedLimit;
  root.planLevel = planLevel;
  root.planNumber = planNumber;
  root.planPercent = planPercent;
  root.previewCleanup = previewCleanup;
  root.renderPlanCapacity = renderPlanCapacity;
  root.renderPlanRow = renderPlanRow;
  root.renderPlanUsage = renderPlanUsage;
  root.renderStorageEstimate = renderStorageEstimate;
  root.renderStorageStats = renderStorageStats;
  root.restoreFullBackup = guard(restoreFullBackup);
  root.setStorageText = setStorageText;

    /* v216 — النسخ الاحتياطي والتنظيف: اتقسمت من bindEvents زي ما هي، بنفس الترتيب. */
    function bindAdminStorageEvents() {
      document.getElementById("btnDownloadFullBackup").addEventListener("click", guard(() => {
        if (requirePerm("admin.backup_download", "ليس لديك صلاحية النسخ الاحتياطي")) downloadFullBackup();
      }));
      document.getElementById("restoreBackupFile").addEventListener("change", guard((e)=>chooseRestoreBackup(e.target.files[0])));
      document.getElementById("btnRestoreFullBackup").addEventListener("click", guard(() => {
        if (requirePerm("admin.backup_restore", "ليس لديك صلاحية استرداد النسخة")) restoreFullBackup();
      }));
      document.getElementById("btnPreviewCleanup").addEventListener("click", guard(() => {
        if (requirePerm("admin.cleanup_preview", "ليس لديك صلاحية تنظيف البيانات")) previewCleanup();
      }));
      document.getElementById("btnExportCleanup").addEventListener("click", guard(() => {
        if (requirePerm("admin.cleanup_preview", "ليس لديك صلاحية تنظيف البيانات")) exportCleanupBackup();
      }));
      document.getElementById("btnDeleteCleanup").addEventListener("click", guard(() => {
        if (requirePerm("admin.cleanup", "ليس لديك صلاحية حذف البيانات")) deleteCleanupData();
      }));
      document.querySelectorAll("[data-admintab]").forEach((btn) => {
        btn.addEventListener("click", guard(() => {
          document.querySelectorAll("[data-admintab]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          document.querySelectorAll(".adm-panel").forEach((p) => (p.style.display = "none"));
          document.getElementById(btn.dataset.admintab).style.display = "block";
          applyAdminTabAccess();
        }));
      });
    }

  root.bindAdminStorageEvents = bindAdminStorageEvents;
  })(window);
