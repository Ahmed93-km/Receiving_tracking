/* ===== v216 — نطاق القائمة وأحداث دورة الحياة وسجل المراجعة =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 1021–1678 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('scope-lifecycle.js', 'receiving');

    /* ============================================================
       v90 — نطاق القائمة: «سجلي» أو «كل السجلات».
       خمس قوائم: سجل المراجعة، شيت الأخطاء (+أرشيفه)، سجل متابعة
       الأخطاء، معلقات العلاقات (+المستلَم)، سجل الاستثناءات (+المكتمل).
       v91 — بقت ستة: اتضاف سجل التحويلات المستلمة في شاشة الاستلام
       (الجدول بس، فورم الاستلام نفسه فضل مشترك زي ما هو).
       كل قائمة ليها اختيار فوقها، بيفتح على «سجلي» دايمًا، ولو المستخدم
       غيّره لـ«كل السجلات» بيفضل كده لنفس المستخدم على نفس الجهاز لحد
       ما يرجّعه. التقارير والبحث بالكود مالهمش اختيار وبيشوفوا كل حاجة.
       ده عرض بس: مفيش أي قراءة أو كتابة في القاعدة اتغيرت.
       ============================================================ */
    const SCOPE_LISTS = ["audit", "errors", "errorlog", "relations", "exceptions", "receiving"];
    const SCOPE_NOTES = {
      audit: {
        own: "الشاشة بتعرض حركاتك إنت بس — شغل باقي المستخدمين موجود في التقارير.",
        all: "الشاشة بتعرض حركات كل المستخدمين."
      },
      errors: {
        own: "الشيت ده بيعرض أخطاءك إنت بس — شغل باقي المراجعين موجود في التقارير.",
        all: "الشيت ده بيعرض كل الأخطاء المسجلة."
      },
      errorlog: {
        own: "السجل بيعرض حركات أخطائك إنت بس — شغل باقي المراجعين موجود في التقارير.",
        all: "السجل بيعرض حركات كل الأخطاء المسجلة."
      },
      relations: {
        own: "الشيت ده بيعرض ملفاتك إنت بس (اللي فتحتها أو استلمتها) — شغل باقي المراجعين موجود في التقارير.",
        all: "الشيت ده بيعرض كل ملفات العلاقات المفتوحة."
      },
      exceptions: {
        own: "السجل ده بيعرض استثناءاتك إنت بس — شغل باقي المراجعين موجود في التقارير.",
        all: "السجل ده بيعرض كل الاستثناءات المسجلة."
      },
      receiving: {
        own: "السجل ده بيعرض التحويلات اللي استلمتها إنت بس، والأخطاء اليدوية اللي سجلتها — شغل باقي المراجعين موجود في التقارير.",
        all: "السجل ده بيعرض كل التحويلات المستلمة عند كل المراجعين."
      }
    };

    /* المفتاح مربوط بالمستخدم والقائمة، فالاختيار ما بينقلش من شاشة لشاشة
       ولا من حساب لحساب على نفس الجهاز. */
    function scopeStoreKey(listKey) {
      const uid = String((getCurrentUser() && getCurrentUser().id) || "anon");
      return "transfers_v90_scope_" + uid + "_" + listKey;
    }

    function scopeChoice(listKey) {
      try {
        return localStorage.getItem(scopeStoreKey(listKey)) === "all" ? "all" : "own";
      } catch (e) {
        return "own"; /* التخزين مقفول في المتصفح: نرجع لـ«سجلي» */
      }
    }

    function setScopeChoice(listKey, value) {
      const v = value === "all" ? "all" : "own";
      try { localStorage.setItem(scopeStoreKey(listKey), v); } catch (e) { /* الجلسة الحالية بس */ }
      syncScopeSwitches();
      renderAll();
    }

    function syncScopeSwitches() {
      SCOPE_LISTS.forEach(function (key) {
        const sel = document.getElementById("scopeSel-" + key);
        const choice = scopeChoice(key);
        if (sel && sel.value !== choice) sel.value = choice;
        const note = document.getElementById("scopeNote-" + key);
        if (note) note.textContent = (SCOPE_NOTES[key] || {})[choice] || "";
      });
    }

    /* سطور القائمة حسب الاختيار.
       «كل السجلات» = كل اللي وصل للصفحة. المراجع لسه بيشوف اللي القاعدة
       بترجّعه له بس، فمفيش أي صلاحية اتوسّعت. */
    function screenRows(list, ownerField, listKey) {
      const arr = Array.isArray(list) ? list : [];
      return scopeChoice(listKey) === "all" ? arr : ownRows(arr, ownerField);
    }

    function screenRelations(list, listKey) {
      const arr = Array.isArray(list) ? list : [];
      return scopeChoice(listKey) === "all" ? arr : ownRelations(arr);
    }

    function toCairoDateStr(input) {
      if (!input) return "";
      const d = new Date(input);
      if (Number.isNaN(d.getTime())) return "";
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
    }

    function todayCairoStr() {
      return toCairoDateStr(new Date());
    }

    function shiftCairoDateStr(daysOffset) {
      const now = new Date();
      now.setDate(now.getDate() + daysOffset);
      return toCairoDateStr(now);
    }

    function firstDayOfCairoMonthStr() {
      const today = todayCairoStr();
      return today ? today.slice(0, 8) + "01" : "";
    }

    function getReportDateRange() {
      const fromVal = (document.getElementById("reportDateFrom")?.value || "").trim();
      const toVal = (document.getElementById("reportDateTo")?.value || "").trim();
      return { fromVal, toVal };
    }

    function isWithinReportPeriod(isoOrDate) {
      const { fromVal, toVal } = getReportDateRange();
      if (!fromVal && !toVal) return true;
      const recDay = toCairoDateStr(isoOrDate);
      if (!recDay) return false;
      if (fromVal && recDay < fromVal) return false;
      if (toVal && recDay > toVal) return false;
      return true;
    }

    function getPeriodLabelText() {
      const { fromVal, toVal } = getReportDateRange();
      if (!fromVal && !toVal) return "الفترة: كل الفترات";
      if (fromVal && toVal) return `الفترة: من ${fromVal} إلى ${toVal}`;
      if (fromVal) return `الفترة: من ${fromVal} حتى الآن`;
      return `الفترة: حتى ${toVal}`;
    }

    function nowFormatted() {
      return new Date().toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });
    }

    function canEditSameDay(createdIso, ownerId) {
      const user = getCurrentUser();
      if (!user || !user.active) return false;
      if (isActiveAdmin()) return true;
      return toCairoDateStr(createdIso) === todayCairoStr() && ownerId === user.id;
    }

    /* v39 — يطابق بالظبط قيد transfer_lifecycle_events_event_type_check في قاعدة البيانات.
       أي نوع حدث بره القائمة دي القاعدة هترفضه. لو القيد اتغير، غيّر القائمة دي معاه. */
    const LIFECYCLE_EVENT_TYPES = [
      "RECEIVED_VALID", "RECEIVED_PENDING_ERROR", "RECEIVED_PENDING_RELATIONS", "RECEIVED_EXCEPTION",
      "STATUS_CHANGED", "DELIVERED_TO_SORTING", "ERROR_LOGGED", "ERROR_UPDATED", "ERROR_RESOLVED",
      "DISPATCHED_TO_BRANCH", "DISPATCH_UPDATED", "DISPATCH_DELIVERED", "ARCHIVED", "UNARCHIVED", "CANCELLED",
      "DELETED_FROM_ARCHIVE", "CODE_CHANGED"
    ];

    let pendingLifecycleAudit = null;
    const INITIAL_TRANSFER_EVENTS = new Set(["RECEIVED_VALID", "RECEIVED_PENDING_RELATIONS", "RECEIVED_EXCEPTION"]);

    async function confirmedLifecycleTransferId(linked, barcode) {
      if (!linked) return null;
      const known = realIdOf(linked.id);
      if (isPositiveDbInteger(known)) return known;
      // Recover only the exact persisted receipt, never an unrelated row sharing its barcode.
      if (!linked.receivedBy || !linked.createdAt) throw new Error("تعذّر تأكيد رقم التحويل. حدّث الصفحة وراجع تاريخ الكود قبل إعادة المحاولة.");
      const res = await sb.from("transfers").select("id").eq("barcode_full", barcode)
        .eq("received_by", linked.receivedBy).eq("received_at", linked.createdAt).limit(2);
      if (res.error) throw res.error;
      if (!Array.isArray(res.data) || res.data.length !== 1 || !isPositiveDbInteger(res.data[0].id)) {
        throw new Error("تعذّر تأكيد حفظ التحويل أو رقمه. حدّث الصفحة وراجع سجل الاستلام وتاريخ الكود قبل تكرار التسجيل.");
      }
      rememberRealId(linked.id, res.data[0]);
      return res.data[0].id;
    }

    async function readExistingReceiptEvent(transferId, type, barcode) {
      const result = await sb.from("transfer_lifecycle_events").select("*")
        .eq("transfer_id", transferId).eq("event_type", type).eq("barcode_full", barcode).limit(1);
      return !result.error && Array.isArray(result.data) ? result.data[0] || null : null;
    }

    function addLifecycleEvent(barcode, type, title, details, branchName, opts) {
      if (LIFECYCLE_EVENT_TYPES.indexOf(type) === -1) {
        console.error("نوع حدث غير مسموح في قاعدة البيانات:", type);
        return;
      }
      const user = getCurrentUser();
      pendingLifecycleAudit = {barcode, actorId:user?.id || "", time:Date.now()};
      const now = nowIso();
      const linked = state.transfers.find((t) => t.barcode === barcode && !t.archived);
      const ev = {
        id: uuid(),
        barcode,
        transferId: linked ? linked.id : null,
        type,
        title,
        details: details || "",
        branchName: branchName || "",
        actorName: user ? user.fullName : "النظام",
        actorId: user ? user.id : "",
        createdAt: now,
        at: nowFormatted()
      };
      enqueueWrite("تسجيل حركة الكود " + barcode, async () => {
        const transferId = await confirmedLifecycleTransferId(linked, barcode);
        ev.transferId = transferId;
        // Some projects already record receipt in the database trigger. Keep that event, not a second copy.
        const present = !(opts && opts.force) && transferId != null && INITIAL_TRANSFER_EVENTS.has(type)
          && await readExistingReceiptEvent(transferId, type, barcode);
        if (!present) {
          await dbInsert("transfer_lifecycle_events", {
            id: ev.id,
            barcode_full: barcode || null,
            transfer_id: transferId,
            event_type: type,
            event_title_ar: title,
            event_details: ev.details || null,
            branch_code: linked && linked.branchCode != null ? String(linked.branchCode) : null,
            branch_name: ev.branchName || null,
            actor_id: ev.actorId || null,
            actor_name: ev.actorName,
            occurred_at: now
          });
        }
        if (!present) {
          state.lifecycle.push(ev);
        } else if (!state.lifecycle.some(x => sameId(x.id, present.id) || (sameId(x.transferId, transferId) && x.type === type && x.barcode === barcode))) {
          state.lifecycle.push({ ...ev, id: present.id, title: present.event_title_ar || title,
            details: present.event_details || "", actorId: present.actor_id || "", actorName: present.actor_name || "-",
            branchName: present.branch_name || branchName || "", createdAt: present.occurred_at,
            at: formatTimestamp(present.occurred_at) });
        }
      });
    }

    function addAuditLog(screen, actionTitle, barcode, branchName) {
      const user = getCurrentUser();
      // Operational events already exist in lifecycle; do not persist them twice.
      // Administrative/security actions must ALWAYS remain in the audit log.
      const operationalScreens = ["الاستلام", "الأخطاء", "الإنزال", "العلاقات العامة", "الاستثناءات"];
      const isSameOperation = pendingLifecycleAudit && operationalScreens.includes(screen) &&
        pendingLifecycleAudit.barcode === barcode && pendingLifecycleAudit.actorId === (user?.id || "") &&
        Date.now() - pendingLifecycleAudit.time < 5000;
      // Consume marker exactly once: a later action on the same code is never suppressed.
      pendingLifecycleAudit = null;
      /* v149 — على المخزن المحلي مفيش تريجر بيكتب الحركة في سجل النشاط، فلو
         شيلناها هنا سجل النشاط بيفضل فاضي. في النسخة السحابية السلوك زي ما هو. */
      if (isSameOperation && !window.__ALFA_LOCAL_STORE) return;
      const now = nowIso();
      const entry = {
        id: uuid(),
        at: nowFormatted(),
        createdAt: now,
        actorId: user ? user.id : "",
        actorName: user ? user.fullName : "غير معروف",
        actorRole: user ? (ROLE_LABELS[user.role] || user.role) : "",
        screen,
        actionTitle,
        barcode: barcode || "-",
        branchName: branchName || "-"
      };
      enqueueWrite("تسجيل سجل المراجعة", async () => {
        await dbInsert("audit_logs", {
        id: entry.id,
        entity_type: screen,
        entity_id: entry.barcode,
        action: actionTitle,
        new_data: {
          actor_name: entry.actorName,
          actor_role: entry.actorRole,
          screen: entry.screen,
          barcode: entry.barcode,
          branch_name: entry.branchName,
          at: entry.at
        },
        actor_id: entry.actorId || null,
        created_at: now
        });
        state.auditLogs.unshift(entry);
      });
    }

    function matchBranchPrefixFromDigits(digits) {
      if (!digits) return null;
      const sorted = [...BRANCHES].sort((a, b) => String(b.code).length - String(a.code).length);
      for (const b of sorted) {
        const strCode = String(b.code);
        const pad3 = formatBranch3(b.code);
        if (digits.startsWith(pad3)) {
          return { branch: b, matchedLen: pad3.length };
        }
        if (digits.startsWith(strCode)) {
          return { branch: b, matchedLen: strCode.length };
        }
      }
      return null;
    }

    /* v184 — الكود بيتقري لو عدّى عليه لحد سنة كاملة: الشهر الحالي و11 شهر قبله
       بتوقيت القاهرة. قبل كده كانوا شهرين بس، فكود من 3 أو 4 شهور كان بيترفض
       بـ«تعذر قراءة الكود» وهو سليم. الرقم في مكان واحد عشان يتغيّر من هنا. */
    const BARCODE_PERIOD_MONTHS = 12;

    function receiptBarcodePeriods(now = new Date()) {
      const cairoNow = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
      const months = [];
      for (let back = 0; back < BARCODE_PERIOD_MONTHS; back++) {
        months.push(new Date(cairoNow.getFullYear(), cairoNow.getMonth() - back, 1));
      }
      return new Map(months.map(d => {
        const year = d.getFullYear(), month = String(d.getMonth() + 1).padStart(2, "0");
        return [String(year).slice(-2) + month, year];
      }));
    }

    function getAllowedBarcodePeriods() { return [...receiptBarcodePeriods().keys()]; }

    function storedBarcodeYear(value) {
      const year = String(value ?? "").trim();
      if (/^[0-9]{1,2}$/.test(year)) return 2000 + Number(year);
      if (/^[1-9][0-9]{3}$/.test(year)) return Number(year);
      return null;
    }

    function backupBarcodePeriod(row, barcode) {
      const year = storedBarcodeYear(row.codeYear ?? row.year);
      const month = String(row.codeMonth ?? row.month ?? "").trim();
      const knownBranch = String(row.branchCode ?? "");
      const code = String(barcode || "").trim();
      if (!year || !/^(?:0?[1-9]|1[0-2])$/.test(month) || !/^[1-9][0-9]{0,2}$/.test(knownBranch) || !/^[0-9]+$/.test(code)) return null;
      const period = String(year).slice(-2) + month.padStart(2,"0");
      return code.startsWith(knownBranch + period) && code.length > knownBranch.length + period.length
        ? {year, month:Number(month)} : null;
    }

    function parseCode(raw) {
      const clean = String(raw || "").trim();
      const empty = (error) => ({ valid:false, error, branchCode:null, branchName:"غير معروف", rawBranchName:"غير محدد", year:"--", month:"--", seq:"-" });
      if (!clean) return empty("لم يتم إدخال كود");
      if (!/^\d+$/.test(clean)) return empty("الباركود يجب أن يحتوي على أرقام فقط");
      if (clean.startsWith("0")) return empty("الباركود غير صحيح لأنه يبدأ بصفر");

      const periodYears = receiptBarcodePeriods();
      const periods = [...periodYears.keys()];
      const candidates = [];
      for (let branchLength = 1; branchLength <= 3; branchLength++) {
        if (clean.length <= branchLength + 4) continue;
        const branchText = clean.slice(0, branchLength);
        const period = clean.slice(branchLength, branchLength + 4);
        const sequence = clean.slice(branchLength + 4);
        if (!periods.includes(period) || !sequence) continue;
        const branch = BRANCHES.find((b) => String(b.code) === branchText);
        if (branch) candidates.push({ branch, branchText, period, sequence });
      }

      if (!candidates.length) {
        /* v184 — الفترات بقت 12، فقايمة «أو أو» ما بقتش تتقري: بنقول الشرط بس */
        return empty(`تعذر قراءة الكود. يجب أن يبدأ بكود فرع مسجل، ثم سنة وشهر الكود خلال آخر ${BARCODE_PERIOD_MONTHS} شهر، ثم الرقم التسلسلي`);
      }
      if (candidates.length > 1) {
        return empty("تم العثور على أكثر من قراءة محتملة للكود. راجع أكواد الفروع");
      }
      const match = candidates[0];
      return {
        valid:true,
        error:"",
        branchCode:match.branch.code,
        branchName:`${match.branch.name} (${formatBranch3(match.branch.code)})`,
        rawBranchName:match.branch.name,
        year:periodYears.get(match.period),
        month:match.period.slice(2,4),
        seq:match.sequence
      };
    }

    function applyUiTheme() {
      document.documentElement.style.setProperty("--primary", state.ui.primaryColor || "#0f4c81");
      document.getElementById("appTitle").textContent = state.ui.appTitle;
      document.getElementById("companyName").textContent = state.ui.companyName;
      paintLogoLetter();
      document.body.classList.toggle("dark-mode", Boolean(state.ui.darkMode));
      document.getElementById("themeToggleBtn").textContent = state.ui.darkMode ? "الوضع النهاري" : "الوضع الليلي";

      const user = getCurrentUser();
      document.getElementById("currentUserPill").textContent = `${user.fullName} | ${ROLE_LABELS[user.role] || user.role}`;

      const banner = document.getElementById("banner");
      if (state.ui.bannerActive && state.ui.bannerText) {
        banner.textContent = state.ui.bannerText;
        banner.classList.add("active");
      } else {
        banner.classList.remove("active");
      }
    }

    /* v181 — حرف اللوجو كان بيفضل عربي في الإنجليزي؛ بقى يتبع لغة الواجهة */
    function paintLogoLetter() {
      const el = document.getElementById("appLogo");
      if (!el) return;
      if (!window.__alfaLangBound) {
        window.__alfaLangBound = true;
        document.addEventListener("alfa:lang", guard(function () {
          try { paintLogoLetter(); } catch (e) {}
          try {
            if (typeof loadEverything === "function") {
              Promise.resolve().then(function () { return loadEverything(); })
                .then(function () { renderAll(); })
                .catch(function () { renderAll(); });
              return;
            }
          } catch (e) { /* تجاهل */ }
          try { renderAll(); } catch (e) {}
        }));
      }
      const titleAr = String((state.ui && state.ui.appTitle) || "ت").trim();
      let letter = titleAr.charAt(0);
      try {
        if (window.AlfaI18n && window.AlfaI18n.lang === "en") {
          const en = window.AlfaI18n.t(titleAr);
          if (en && en !== titleAr) letter = String(en).trim().charAt(0).toUpperCase();
        }
      } catch (e) { /* تجاهل */ }
      el.textContent = letter;
    }

    function renderHeaderAndNav() {
      const sidebar = document.getElementById("sidebarNav");
      const visibleNavs = state.ui.nav.filter((n) => n.visible && hasPerm(n.perm));
      const screenExists = (key) => Boolean(document.getElementById(`screen-${key}`));
      /* v116 — شاشة متابعة المراجعين من غير صلاحية: تفضل هي الشاشة المفتوحة
         عشان تظهر رسالة الصلاحية، بدل ما نرجع لشاشة تانية بصمت. */
      const reviewersBlocked = activeScreen === "reviewers" && screenExists("reviewers") && !hasPerm(REVIEWERS_SCREEN_PERM);
      if (!reviewersBlocked && (!visibleNavs.some((n) => n.key === activeScreen) || !screenExists(activeScreen))) {
        const fallbackNav = visibleNavs.find((n) => screenExists(n.key)) || null;
        activeScreen = fallbackNav ? fallbackNav.key : "receiving";
        if (!screenExists(activeScreen)) activeScreen = "receiving";
      }

      /* v173 — رقم النسخة من ميتا الصفحة نفسها، مش من أي بيانات محفوظة */
      /* v238 — الشارة بتتزامن مع الميتا في كل بناء، مش بس لو كانت فاضية:
         رقم قديم كان بيفضل ثابت لو حاجة كتبته قبل كده */
      const buildTag = document.getElementById("appBuildTag");
      if (buildTag) {
        const meta = document.querySelector('meta[name="alfa-ui-build"]');
        const tag = meta ? String(meta.getAttribute("content") || "") : "";
        const label = tag ? tag.split("-")[0] : "";
        if (label && buildTag.textContent !== label) buildTag.textContent = label;
      }
      sidebar.innerHTML = visibleNavs
        .map(
          (n) =>
            `<button type="button" class="nav-btn ${n.key === activeScreen ? "active" : ""}" data-nav="${escapeHtml(n.key)}">${escapeHtml(navLabelFor(n))}</button>`
        )
        .join("");

      sidebar.querySelectorAll(".nav-btn").forEach((btn) => {
        btn.addEventListener("click", guard(async () => {
          activeScreen = btn.dataset.nav;
          /* v237 — شاشة التقارير مش بتحمّل حاجة أول ما تتفتح: البيانات
             بتيجي أول ما المستخدم يبحث أو يختار فلتر أو يدوس «عرض» */
          if (activeScreen !== "reports") {
            try { await ensureScreenData(); } catch (e) { console.warn("screen load", e); }
          }
          /* v192 — كل مرة تدخل «متابعة المراجعين» بنقرا سجل الحركة من جديد،
             مش بنرسم قايمة الجلسة القديمة (كان الملخص بيفضل ثابت) */
          if (activeScreen === "reviewers") { reviewersCache.day = ""; reviewersCache.rows = null; }
          renderAll();
          if (activeScreen === "receiving") focusBarcodeField(true);
        }));
      });

      document.querySelectorAll(".screen").forEach((sec) => {
        sec.style.display = sec.id === `screen-${activeScreen}` ? "block" : "none";
      });
      /* v197 — شاشة استلام الفروع: تقرا يومها أول ما تتفعّل */
      if (window.BRE && typeof window.BRE.onScreenChange === "function") {
        try { window.BRE.onScreenChange(activeScreen); } catch (e) {}
      }
      /* لا تُترك مساحة المحتوى فارغة أبدًا حتى لو كانت القائمة أو الصلاحيات فارغة */
      const anyVisible = Array.prototype.some.call(
        document.querySelectorAll(".screen"),
        (sec) => sec.style.display !== "none"
      );
      if (!anyVisible) {
        const firstScreen = document.getElementById("screen-receiving") || document.querySelector(".screen");
        if (firstScreen) firstScreen.style.display = "block";
      }
    }

    function populateSelects() {
      const branchOptions = BRANCHES.map((b) => `<option value="${b.code}">${formatBranch3(b.code)} - ${escapeHtml(b.name)}</option>`).join("");
      const errBranch = document.getElementById("errBranchSelect");
      const previous = errBranch.value;
      errBranch.innerHTML = '<option value="">اختر الفرع</option>' + branchOptions;
      if (previous && BRANCHES.some(b => String(b.code) === previous)) errBranch.value = previous;
      document.getElementById("dispatchTargetBranch").innerHTML = branchOptions ||
        '<option value="" disabled selected>لا توجد فروع مسجلة — أضفها من لوحة الأدمن</option>';

      const filterErrSel = document.getElementById("filterErrorBranch");
      const prevErrFilter = filterErrSel.value;
      const errorBranchCodes = [...new Set(screenRows(state.errors, "createdBy", "errors").filter(e => !e.archived && !e.resolved).map(e => String(e.branchCode)))];
      const errorBranchOptions = BRANCHES.filter(b => errorBranchCodes.includes(String(b.code))).map(b => `<option value="${b.code}">${formatBranch3(b.code)} - ${escapeHtml(b.name)}</option>`).join("");
      filterErrSel.innerHTML = `<option value="">كل الفروع التي لديها أخطاء</option>` + errorBranchOptions;
      if (errorBranchCodes.includes(prevErrFilter)) filterErrSel.value = prevErrFilter;

      document.getElementById("branchQuickDatalist").innerHTML = BRANCHES.map(
        (b) => `<option value="${formatBranch3(b.code)} - ${escapeHtml(b.name)}">`
      ).join("");

      /* v82 — اسم مسؤول العلاقات بقى كتابة أو اختيار: القائمة المرجعية بتغذّي
         الاقتراحات تحت الخانة، والاسم الجديد بيتسجل زي ما هو من غير ما يتضاف
         للقائمة المرجعية لوحده. */
      document.getElementById("relationsRepsDatalist").innerHTML = state.lookups.relationsReps
        .map((r) => `<option value="${escapeHtml(r)}"></option>`)
        .join("");
      const repPlaceholder = state.lookups.relationsReps.length
        ? "اكتب اسم مسؤول العلاقات أو اختر من الاقتراحات"
        : "لا يوجد مسؤولون مسجلون — اكتب الاسم وهيتسجل زي ما هو";
      ["relRepSelect", "modalRelRep"].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.placeholder = repPlaceholder;
      });

      /* v70 — خانة نوع الخطأ بقت اختيار أو كتابة: القائمة المرجعية بتغذّي الاقتراحات،
         واللي مش موجود بيتضاف لنفس القائمة عند الحفظ لو الحساب معاه صلاحيتها. */
      document.getElementById("editMistakesDatalist").innerHTML = state.lookups.mistakes
        .map((m) => `<option value="${escapeHtml(m)}">`).join("");
      document.getElementById("mistakesDatalist").innerHTML = state.lookups.mistakes
        .map((m) => `<option value="${escapeHtml(m)}">`).join("");
      document.getElementById("errMistakeSelect").placeholder = state.lookups.mistakes.length
        ? "اختر من القائمة أو اكتب نوع خطأ جديد"
        : "لا توجد أنواع مسجلة — اكتب نوع الخطأ وسيتضاف للقائمة";

      document.getElementById("contractsDatalist").innerHTML = state.lookups.contracts
        .map((c) => `<option value="${escapeHtml(c)}">`)
        .join("");

      document.getElementById("authoritiesList").innerHTML = state.lookups.authorities
        .map((a) => `<option value="${escapeHtml(a)}">`)
        .join("");

      syncDispatchBranchPreview();
    }

    function syncDispatchBranchPreview() {
      const codeVal = document.getElementById("dispatchBarcodeInput")?.value || "";
      const parsed = parseCode(codeVal);
      const scannedEl = document.getElementById("dispatchScannedBranch");
      const selectedEl = document.getElementById("dispatchSelectedBranch");

      if (scannedEl) {
        scannedEl.textContent = codeVal.trim() ? parsed.branchName : "-";
      }

      const targetSelect = document.getElementById("dispatchTargetBranch");
      const chosenObj = BRANCHES.find((b) => Number(b.code) === Number(targetSelect?.value));
      if (selectedEl) {
        selectedEl.textContent = chosenObj ? `${chosenObj.name} (${formatBranch3(chosenObj.code)})` : "-";
      }
    }

    let errorBranchContext = {code:"", source:""};
    /* v172 — بعد «معلق خطأ» الكيريت بيروح على مربع نوع الخطأ لوحده:
       بينزل بيه في الشاشة، يفوّكس، ويحدد اللي فيه عشان الكتابة تبدأ على طول */
    function focusErrorMistakeField() {
      const go = function () {
        const el = document.getElementById("errMistakeSelect");
        if (!el) return;
        try { el.scrollIntoView({ block: "center" }); } catch (e) {}
        try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) {} }
        try { el.select(); } catch (e) {}
      };
      go();
      /* الشاشة بتترسم بعد النداء في بعض المسارات، فبنعيد المحاولة مرة واحدة */
      setTimeout(go, 80);
    }

    function prefillErrorForm(code, transfer = null) {
      document.getElementById("errAccN").value = code;
      errorBranchContext = {code:"", source:""};
      handleErrorCodeDetection(transfer);
      /* v110 — لو الكود في تقرير اليوم، اسم المريض والشركة بيوصلوا متعبّيين */
      prefillErrorReportProfile(code, { force: true });
    }

    function handleErrorCodeDetection(knownTransfer = null) {
      const code = (document.getElementById("errAccN")?.value || "").trim();
      const errSelect = document.getElementById("errBranchSelect");
      if (!errSelect || (errorBranchContext.code === code && errorBranchContext.source === "manual")) return;
      const saved = knownTransfer?.barcode === code ? knownTransfer
        : state.transfers.find(t => t.barcode === code && !t.archived);
      const parsed = saved ? null : parseCode(code);
      const candidate = saved ? saved.branchCode : parsed?.valid ? parsed.branchCode : null;
      const found = candidate == null ? null : BRANCHES.find(b => String(b.code) === String(candidate));
      errSelect.value = found ? String(found.code) : "";
      errorBranchContext = {code, source: "default"};
    }

    function handleDispatchCodeDetection() {
      const codeInput = document.getElementById("dispatchBarcodeInput");
      const cleanCode = String(codeInput?.value || "").trim();
      const parsed = parseCode(cleanCode);
      const originalDisplay = document.getElementById("dispatchBranchCodeQuick");
      const targetSelect = document.getElementById("dispatchTargetBranch");
      const scannedEl = document.getElementById("dispatchScannedBranch");
      const scannedRow = document.getElementById("dispatchScannedRow");
      const selectedEl = document.getElementById("dispatchSelectedBranch");
      /* v37 — سطر «فرع الكود عند المسح» بيظهر بس لما يبقى فيه فرع معروف،
         عشان ميبقاش فيه سطر فاضي فوق زرار تأكيد الإنزال. */
      const setScanned = function (text) {
        const known = text && text !== "-" && text !== "غير معروف";
        if (scannedEl) scannedEl.textContent = known ? text : "-";
        if (scannedRow) scannedRow.style.display = known ? "" : "none";
      };
      if (!cleanCode) {
        if (originalDisplay) { originalDisplay.value=""; originalDisplay.dataset.code=""; originalDisplay.dataset.name=""; }
        setScanned("-");
        if (selectedEl) selectedEl.textContent="-";
        if (targetSelect) targetSelect.value="";
        return;
      }
      if (!parsed.valid) {
        if (originalDisplay) { originalDisplay.value=parsed.error || "تعذر تحديد الفرع"; originalDisplay.dataset.code=""; originalDisplay.dataset.name=""; }
        setScanned("غير معروف");
        if (targetSelect) targetSelect.value="";
        if (selectedEl) selectedEl.textContent="-";
        return;
      }
      const branch=BRANCHES.find(b=>String(b.code)===String(parsed.branchCode));
      if(!branch)return;
      const label=`${formatBranch3(branch.code)} - ${branch.name}`;
      // Store original independently. Target changes never touch these values.
      originalDisplay.value=label;
      originalDisplay.dataset.code=String(branch.code);
      originalDisplay.dataset.name=branch.name;
      setScanned(label);
      targetSelect.value=String(branch.code);
      if(selectedEl)selectedEl.textContent=label;
    }

    /* v55 — اسم اللي استلم التحويل ووقت الاستلام، من قاعدة البيانات وقت المحاولة */
    let receiptExistingTimer = null;
    let receiptExistingToken = 0;
    const receiptChecking = new Set();
    function receiptExistingMessage(info, short) {
      const statusText = (STATUS_LABELS[info.status] || {}).text || info.status || "-";
      const when = formatTimestamp(info.receivedAt) || "-";
      const who = String(info.name || "").trim();
      if (info.status === "accepted_exception") {
        return `الكود ده مقبول كاستثناء${who ? " (استلمه " + who + " بتاريخ " + when + ")" : ""}. مش بيتسجل استلام عادي — غيّر حالته من شاشة الاستلام الأول.`;
      }
      if (who) {
        return short
          ? `التحويل ده استلمه ${who} بتاريخ ${when}.`
          : `الكود ده اتستلم قبل كده (حالته الحالية ${statusText}) واستلمه ${who} بتاريخ ${when}. لو عايز تستلمه تاني استخدم «استلام تاني» واكتب السبب، أو غيّر حالته من «تعديل الحالة».`;
      }
      return short
        ? `التحويل ده مسجل بتاريخ ${when}، واسم المستلم مش ظاهر بصلاحياتك الحالية.`
        : `التحويل ده مسجل بالفعل بتاريخ ${when} — حالته الحالية ${statusText}. اسم المستلم مش ظاهر بصلاحياتك الحالية، راجع سجل الاستلام.`;
    }
    function showReceiptExisting(info) {
      const note = document.getElementById("receiptExistingNotice");
      if (!note) return;
      note.textContent = info ? receiptExistingMessage(info, true) : "";
      note.hidden = !info;
    }
    function suppressReceiptExisting() {
      receiptExistingToken++;                       // drop any read still in flight
      if (receiptExistingTimer) clearTimeout(receiptExistingTimer);
      showReceiptExisting(null);
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.addAuditLog = addAuditLog;
  root.addLifecycleEvent = addLifecycleEvent;
  root.applyUiTheme = applyUiTheme;
  root.backupBarcodePeriod = backupBarcodePeriod;
  root.canEditSameDay = canEditSameDay;
  root.errorBranchContext = errorBranchContext;
  root.firstDayOfCairoMonthStr = firstDayOfCairoMonthStr;
  root.focusErrorMistakeField = focusErrorMistakeField;
  root.getPeriodLabelText = getPeriodLabelText;
  root.getReportDateRange = getReportDateRange;
  root.handleDispatchCodeDetection = handleDispatchCodeDetection;
  root.handleErrorCodeDetection = handleErrorCodeDetection;
  root.isWithinReportPeriod = isWithinReportPeriod;
  root.matchBranchPrefixFromDigits = matchBranchPrefixFromDigits;
  root.nowFormatted = nowFormatted;
  root.parseCode = parseCode;
  root.populateSelects = populateSelects;
  root.prefillErrorForm = prefillErrorForm;
  root.receiptBarcodePeriods = receiptBarcodePeriods;
  root.receiptChecking = receiptChecking;
  root.receiptExistingMessage = receiptExistingMessage;
  root.receiptExistingTimer = receiptExistingTimer;
  root.receiptExistingToken = receiptExistingToken;
  root.renderHeaderAndNav = renderHeaderAndNav;
  root.scopeChoice = scopeChoice;
  root.screenRelations = screenRelations;
  root.screenRows = screenRows;
  root.shiftCairoDateStr = shiftCairoDateStr;
  root.showReceiptExisting = showReceiptExisting;
  root.storedBarcodeYear = storedBarcodeYear;
  root.suppressReceiptExisting = suppressReceiptExisting;
  root.syncScopeSwitches = syncScopeSwitches;
  root.toCairoDateStr = toCairoDateStr;
  root.todayCairoStr = todayCairoStr;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.scopeChoice = scopeChoice;
  root.syncScopeSwitches = syncScopeSwitches;
  root.screenRows = screenRows;
  root.screenRelations = screenRelations;
  root.toCairoDateStr = toCairoDateStr;
  root.todayCairoStr = todayCairoStr;
  root.shiftCairoDateStr = shiftCairoDateStr;
  root.firstDayOfCairoMonthStr = firstDayOfCairoMonthStr;
  root.getReportDateRange = getReportDateRange;
  root.isWithinReportPeriod = isWithinReportPeriod;
  root.getPeriodLabelText = getPeriodLabelText;
  root.nowFormatted = nowFormatted;
  root.canEditSameDay = canEditSameDay;
  root.confirmedLifecycleTransferId = confirmedLifecycleTransferId;
  root.addLifecycleEvent = addLifecycleEvent;
  root.addAuditLog = addAuditLog;
  root.matchBranchPrefixFromDigits = matchBranchPrefixFromDigits;
  root.receiptBarcodePeriods = receiptBarcodePeriods;
  root.storedBarcodeYear = storedBarcodeYear;
  root.backupBarcodePeriod = backupBarcodePeriod;
  root.parseCode = parseCode;
  root.applyUiTheme = applyUiTheme;
  root.renderHeaderAndNav = renderHeaderAndNav;
  root.populateSelects = populateSelects;
  root.focusErrorMistakeField = focusErrorMistakeField;
  root.prefillErrorForm = prefillErrorForm;
  root.handleErrorCodeDetection = handleErrorCodeDetection;
  root.handleDispatchCodeDetection = handleDispatchCodeDetection;
  root.receiptExistingTimer = receiptExistingTimer;
  root.receiptExistingToken = receiptExistingToken;
  root.receiptChecking = receiptChecking;
  root.receiptExistingMessage = receiptExistingMessage;
  root.showReceiptExisting = showReceiptExisting;
  root.suppressReceiptExisting = suppressReceiptExisting;
})(window);
