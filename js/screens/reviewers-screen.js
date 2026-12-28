/* ===== متابعة المراجعين: الشاشة وعدّاداتها — v216 ===== */
/* اتنقلت من js/05-main-app.js زي ما هي (كانت سطور 13376–13900 قبل النقل).
   الكود جوه ما اتغيرش حرف. الأسماء اللي باقي البرنامج بينادي عليها لسه شغالة
   على window بنفس الاسم: renderReviewersScreen، bindReviewersScreen، reviewerActivityLog،
   reviewCountDecision، reviewCountSetTotalsForActiveReport، bindReviewCountFlush.
   الحالة (reviewCountState، reviewCountQueue، reviewFlushBusy، reviewersCache،
   reviewActivityWritten/Last/TypeColumn) فضلت في 05-main-app.js عن قصد:
   cash-preview-ui.js بيقرا reviewCountState مباشرة، وdoSignOut/الشاشات بيصفّروا
   الباقي، والموديول بيقراها ويكتبها على نفس المتغيرات العامة.
   مفيش أي سطر بيتنفّذ وقت التحميل هنا: كل اللي في الملف تعريفات دوال وثوابت
   وتعرّفين على window لسجل الحركة، ومحتاجين 05 يشتغل الأول. */
(function (root) {
  /* v216 — كل مدخل في الملف ده بيتلف بـguard: أي خطأ بيتسجل بمكانه. */
  const guard = window.AlfaBoundary.scope('reviewers-screen.js', 'reviewers', function () {
    /* ملخص آمن: اليوم اللي الشاشة بتقراه ونص البحث، من غير أي أسماء أو أكواد */
    var el = document.getElementById('reviewersSearch');
    return { day: reviewersCache.day, search: el ? String(el.value || '').slice(0, 20) : '' };
  });


    /* ============================================================
       v115 — عدّادات المراجعين (بدل سطر لكل كود في الداتابيز).
       كل مراجع بيتراكم عنده في الذاكرة: لكل يوم ولكل فرع، كام كود
       نقدي وكام كود آجل. الكود بيتحسب مرة واحدة في اليوم حتى لو
       غيّر رأيه. التفريغ على دفعات: كل 10 قرارات أو كل دقيقة ونص،
       وعند إخفاء التاب أو قفل الصفحة. لو التفريغ فشل، العدّادات
       بتفضل محفوظة على الجهاز وبتترفع في المحاولة اللي بعدها.
       ============================================================ */

    const REVIEW_FLUSH_EVERY = 10;

    const REVIEW_FLUSH_MS = 90 * 1000;

    const REVIEW_COUNTS_STORE = "reviewCounts";

    async function reviewCountLoad() {
      try {
        const rows = await cashIdbAll(REVIEW_COUNTS_STORE);
        const row = (rows || []).find(function (r) { return r && r.day === cashTodayKey(); });
        if (row) {
          reviewCountState.day = row.day;
          reviewCountState.counted = row.counted || {};
          reviewCountState.pending = row.pending || {};
          reviewCountState.pendingTotals = row.pendingTotals || {};
        }
      } catch (e) {}
      reviewCountState.loaded = true;
      /* عداد الوقت بيبدأ من دلوقتي، عشان أول قرار ما يبعثش تفريغ على طول */
      reviewCountState.lastFlushAt = Date.now();
      const queued = reviewCountQueue.splice(0);
      queued.forEach(function (code) { reviewCountDecision(code); });
    }

    async function reviewCountSaveLocal() {
      try {
        await cashIdbPut(REVIEW_COUNTS_STORE, {
          day: reviewCountState.day,
          counted: reviewCountState.counted,
          pending: reviewCountState.pending,
          pendingTotals: reviewCountState.pendingTotals,
          savedAt: nowIso()
        });
      } catch (e) {}
    }

    function reviewCountResetIfNewDay() {
      const day = cashTodayKey();
      if (reviewCountState.day === day) return;
      reviewCountState.day = day;
      reviewCountState.counted = {};
      reviewCountState.pending = {};
      reviewCountState.pendingTotals = {};
      reviewCountState.sinceFlush = 0;
    }

    function reviewCountPendingTotal() {
      return Object.keys(reviewCountState.pending).reduce(function (n, b) {
        const d = reviewCountState.pending[b] || {};
        return n + Number(d.cash || 0) + Number(d.ajel || 0);
      }, 0);
    }

    /* بيتنادى مع كل قرار في شاشة مراجعة النقدي */
    function reviewCountDecision(code) {
      if (!reviewCountState.loaded) { reviewCountQueue.push(code); return; }
      const digits = cashDigits(code);
      if (!digits) return;
      reviewCountResetIfNewDay();
      if (!reviewCountState.day) return;
      if (reviewCountState.counted[digits]) return;   /* نفس الكود مرة واحدة في اليوم */
      const branch = String(cashBranchOf(code) || "-");
      const info = cashLookupInReports(digits);
      const isAjel = Boolean(info && info.ajel);
      const bucket = reviewCountState.pending[branch] || (reviewCountState.pending[branch] = { cash: 0, ajel: 0 });
      if (isAjel) bucket.ajel += 1; else bucket.cash += 1;
      reviewCountState.counted[digits] = true;
      reviewCountState.sinceFlush += 1;
      reviewCountSaveLocal();
      reviewCountMaybeFlush();
    }

    /* إجمالي الفرع من التقرير المطابَق: كام كود نقدي وكام آجل */
    function reviewCountSetTotals(branch, cash, ajel) {
      const br = String(branch || "").trim();
      if (!br) return;
      reviewCountResetIfNewDay();
      if (!reviewCountState.day) return;
      reviewCountState.pendingTotals[br] = { cash: Number(cash || 0), ajel: Number(ajel || 0) };
      reviewCountSaveLocal();
      reviewCountFlush();
    }

    function reviewCountSetTotalsForActiveReport() {
      const rep = cashState.report;
      if (!rep) return;
      const branch = cashReportBranchOf({ fileName: cashState.fileName, report: rep }).code;
      if (!branch) return;
      /* v124 — إجمالي الفرع الحالي بس، لو الشيت فيه أكتر من فرع */
      const active = cashActiveBranch();
      const cashCount = cashCodes().length;
      const ajelCount = (rep.ajelCodes || []).filter(function (c) {
        return !active || String(cashCodeBranchByEngine(c)) === active;
      }).length;
      reviewCountSetTotals(branch, cashCount, ajelCount);
    }

    async function reviewCountFlush() {
      if (reviewFlushBusy) return;
      if (!reviewCountState.day) return;
      const branches = Object.keys(reviewCountState.pending);
      const hasTotals = Object.keys(reviewCountState.pendingTotals || {}).length > 0;
      if (!branches.length && !hasTotals) return;
      reviewFlushBusy = true;
      let sent = 0;
      try {
        for (let i = 0; i < branches.length; i++) {
          const branch = branches[i];
          const d = reviewCountState.pending[branch];
          if (!d || (!d.cash && !d.ajel)) { delete reviewCountState.pending[branch]; continue; }
          try {
            const sendCash = Number(d.cash || 0);
            const sendAjel = Number(d.ajel || 0);
            const res = await sb.rpc("alfa_review_count_add", {
              p_day: reviewCountState.day,
              p_branch: branch,
              p_cash: sendCash,
              p_ajel: sendAjel
            });
            if (res && res.error) throw res.error;
            sent += 1;
            /* بنطرح اللي اتبعت بس: أي قرارات اتجمعت وانت بتبعت بتفضل في الطابور */
            const cur = reviewCountState.pending[branch] || { cash: 0, ajel: 0 };
            cur.cash = Number(cur.cash || 0) - sendCash;
            cur.ajel = Number(cur.ajel || 0) - sendAjel;
            if (cur.cash <= 0 && cur.ajel <= 0) delete reviewCountState.pending[branch];
            else reviewCountState.pending[branch] = cur;
            reviewCountState.lastError = "";
          } catch (e) {
            reviewCountState.lastError = pgErrorText(e);
            break;   /* الباقي بيفضل محفوظ على الجهاز لحد المحاولة الجاية */
          }
        }
        /* إجماليات الفروع (كام كود في التقرير) — بتتبعت مع نفس الدفعة */
        const totalBranches = Object.keys(reviewCountState.pendingTotals || {});
        for (let j = 0; j < totalBranches.length; j++) {
          const tBranch = totalBranches[j];
          const t = reviewCountState.pendingTotals[tBranch];
          if (!t) { delete reviewCountState.pendingTotals[tBranch]; continue; }
          try {
            const res2 = await sb.rpc("alfa_review_total_set", {
              p_day: reviewCountState.day,
              p_branch: tBranch,
              p_cash: Number(t.cash || 0),
              p_ajel: Number(t.ajel || 0)
            });
            if (res2 && res2.error) throw res2.error;
            sent += 1;
            delete reviewCountState.pendingTotals[tBranch];
            reviewCountState.lastError = "";
          } catch (e) {
            reviewCountState.lastError = pgErrorText(e);
            break;
          }
        }
        if (sent) {
          reviewCountState.sinceFlush = 0;
          reviewCountState.lastFlushAt = Date.now();
        }
      } finally {
        reviewFlushBusy = false;
        reviewCountSaveLocal();
      }
      if (typeof renderReviewersScreen === "function" && activeScreen === "reviewers") renderReviewersScreen(true);
    }

    function reviewCountMaybeFlush() {
      const now = Date.now();
      if (reviewCountState.sinceFlush >= REVIEW_FLUSH_EVERY ||
          (reviewCountState.sinceFlush > 0 && now - (reviewCountState.lastFlushAt || 0) >= REVIEW_FLUSH_MS)) {
        reviewCountFlush();
      }
    }

    function bindReviewCountFlush() {
      setInterval(function () {
        if (reviewCountState.sinceFlush > 0) reviewCountFlush();
      }, 60 * 1000);
      document.addEventListener("visibilitychange", guard(function () {
        if (document.visibilityState === "hidden" && reviewCountState.sinceFlush > 0) reviewCountFlush();
      }));
      window.addEventListener("pagehide", guard(function () {
        if (reviewCountState.sinceFlush > 0) reviewCountFlush();
      }));
      reviewCountLoad();
    }

    /* ============================================================
       v115 — شاشة «متابعة المراجعين»: لكل مراجع في اليوم
       اللي راجعه واللي لسه فاضل، نقدي وآجل، وتحت كل واحد تفصيل
       الفروع باسم الفرع. «فاضل» = إجمالي التقرير − اللي اتراجع،
       ومينفعش يبقى سالب. الفرع اللي مالوش تقرير مرفوع بيبان
       «مفيش تقرير» بدل أرقام وهمية.
       ============================================================ */

    /* v116 — الشاشة مقفولة بمفتاح screen.reviewers: من غير الصلاحية بنعرض
       رسالة ومفيش أي قراءة من review_counts ولا رسم للجدول. */
    function reviewersCanOpen() {
      return hasPerm(REVIEWERS_SCREEN_PERM);
    }

    function reviewersShowDenied() {
      reviewersCache = { day: "", rows: null, loading: false, error: "" };
      const allowed = document.getElementById("reviewersAllowed");
      const denied = document.getElementById("reviewersDenied");
      const body = document.getElementById("reviewersBody");
      if (allowed) allowed.hidden = true;
      if (denied) denied.hidden = false;
      if (body) body.innerHTML = "";
      const pill = document.getElementById("reviewersPill");
      if (pill) pill.textContent = "—";
      const noteEl = document.getElementById("reviewersNote");
      if (noteEl) noteEl.textContent = "";
      const emptyEl = document.getElementById("reviewersEmpty");
      if (emptyEl) emptyEl.hidden = true;
    }

    function reviewersShowAllowed() {
      const allowed = document.getElementById("reviewersAllowed");
      const denied = document.getElementById("reviewersDenied");
      if (allowed) allowed.hidden = false;
      if (denied) denied.hidden = true;
    }

    function reviewersDayValue() {
      const el = document.getElementById("reviewersDate");
      return (el && el.value) || cashTodayKey();
    }

    /* v244 — الشاشة بقت فترة «من / إلى» مش يوم واحد. خانة «إلى» بتتعمل هنا
       عشان التغيير يفضل في ملف واحد، والافتراضي إنها نفس «من». */
    function reviewersEnsureRangeInputs() {
      const fromEl = document.getElementById("reviewersDate");
      if (!fromEl) return null;
      const lbl = document.querySelector('label[for="reviewersDate"]');
      if (lbl && lbl.textContent.trim() === "اليوم") lbl.textContent = "من";
      let toEl = document.getElementById("reviewersTo");
      if (!toEl) {
        toEl = document.createElement("input");
        toEl.type = "date";
        toEl.id = "reviewersTo";
        toEl.style.maxWidth = "150px";
        const toLbl = document.createElement("label");
        toLbl.className = "cash-note";
        toLbl.setAttribute("for", "reviewersTo");
        toLbl.textContent = "إلى";
        fromEl.insertAdjacentElement("afterend", toLbl);
        toLbl.insertAdjacentElement("afterend", toEl);
      }
      fromEl.style.maxWidth = "150px";
      if (!fromEl.value) fromEl.value = cashTodayKey();
      if (!toEl.value) toEl.value = fromEl.value;
      return toEl;
    }

    function reviewersRange() {
      const fromEl = document.getElementById("reviewersDate");
      const toEl = document.getElementById("reviewersTo");
      let dayFrom = (fromEl && fromEl.value) || cashTodayKey();
      let dayTo = (toEl && toEl.value) || dayFrom;
      if (String(dayTo) < String(dayFrom)) { const t = dayFrom; dayFrom = dayTo; dayTo = t; }
      return { from: dayFrom, to: dayTo, key: dayFrom + "~" + dayTo };
    }

    function reviewerNameOf(id) {
      const key = String(id || "");
      const u = (state.users || []).find(function (x) { return String(x.id) === key; });
      if (u) return u.fullName || u.username || "مستخدم";
      return key ? key.slice(0, 8) : "غير معروف";
    }

    function reviewersBranchParts(code) {
      const b = (BRANCHES || []).find(function (x) { return String(x.code) === String(code); });
      return {
        name: b ? b.name : String(code || "-"),
        code: b ? formatBranch3(b.code) : String(code || "-")
      };
    }

    function reviewersRemain(total, reviewed) {
      if (total == null) return null;
      const left = Number(total) - Number(reviewed || 0);
      return left > 0 ? left : 0;
    }

    /* ============================================================
       v176 — سجل حركة المراجعين: صف واحد لكل إجراء (موافقة، رفض،
       استلام، خطأ في الشيت، تغيير حالة) بالمراجع والوقت والفرع والكود
       والسبب. بيتخزن في جدول reviewer_activity، والشاشة بتقرا منه
       وتجمع لكل مراجع في اليوم. كان قبل كده عدادات بس بتتبعت بـRPC
       المخزن التجريبي مش بينفذه، فالشاشة كانت بتفضل فاضية.
       ============================================================ */

    const REVIEW_ACTIVITY_TABLE = "reviewer_activity";

    const REVIEW_ACTION_LABELS = {
      approved: "موافق",
      rejected: "مرفوض",
      received: "استلام",
      error: "خطأ في الشيت",
      state_change: "تغيير حالة"
    };

    /* v186 — نوع الحالة: نقدي ولا آجل. بيتسجّل وقت الحركة نفسها، مش بيتخمّن
       بعد كده. لو مش معروف ساعتها بيفضل فاضي وبيظهر «غير محدد» في الشاشة. */
    function reviewerActivityType(action, digits, extra) {
      const explicit = String((extra && extra.paymentType) || "");
      if (explicit === "cash" || explicit === "ajel") return explicit;
      /* موافقة/رفض بتيجي من شاشة النقدي نفسها، فالنوع معروف من غير أي بحث */
      if (action === "approved" || action === "rejected") return "cash";
      try {
        const info = (typeof cashLookupInReports === "function") ? cashLookupInReports(digits) : null;
        if (info) return info.ajel ? "ajel" : "cash";
      } catch (e) { /* البحث ما يمنعش تسجيل الحركة */ }
      return "";
    }

    function reviewActivityMissingType(error) {
      const msg = String((error && (error.message || error.details || error.hint)) || error || "");
      return /payment_type/i.test(msg);
    }

    function reviewerActivityRow(action, code, extra) {
      const me = (typeof getCurrentUser === "function" ? getCurrentUser() : null) || {};
      const digits = cashDigits(code) || String(code || "");
      let branch = String((extra && extra.branch) || "");
      if (!branch) { try { branch = String(cashActiveBranch() || ""); } catch (e) { branch = ""; } }
      if (!branch) { try { branch = String(cashBranchOf(digits) || ""); } catch (e) { branch = ""; } }
      if (!branch) branch = "-";
      return {
        reviewer_id: String(me.id == null ? "" : me.id),
        reviewer_name: String(me.fullName || me.username || "مستخدم"),
        day: cashTodayKey(),
        at: nowIso(),
        action: String(action || ""),
        action_label: REVIEW_ACTION_LABELS[action] || String(action || ""),
        code: digits,
        branch_code: branch,
        payment_type: reviewerActivityType(action, digits, extra) || null,
        reason: String((extra && extra.reason) || ""),
        note: String((extra && extra.note) || "")
      };
    }

    /* بترجع true لو الصف اتكتب فعلًا */
    async function reviewerActivityLog(action, code, extra) {
      try {
        if (typeof sb === "undefined" || !sb) return false;
        const row = reviewerActivityRow(action, code, extra);
        /* منع التكرار: نفس الحركة لنفس الكود في أقل من 4 ثواني = ضغطة مكررة */
        const key = [row.reviewer_id, row.action, row.code, row.reason].join("|");
        const now = Date.now();
        if (key === reviewActivityLast.key && now - reviewActivityLast.at < 4000) return false;
        if (reviewActivityTypeColumn === false) delete row.payment_type;
        let res = await sb.from(REVIEW_ACTIVITY_TABLE).insert(row);
        if (res && res.error && reviewActivityMissingType(res.error)) {
          reviewActivityTypeColumn = false;
          delete row.payment_type;
          res = await sb.from(REVIEW_ACTIVITY_TABLE).insert(row);
        }
        if (res && res.error) { console.warn("activity log failed", res.error); return false; }
        if (reviewActivityTypeColumn === null) reviewActivityTypeColumn = true;
        reviewActivityLast = { key: key, at: now };
        reviewActivityWritten += 1;
        /* v192 — أي حركة جديدة تبطل كاش الشاشة، فالملخص يتعيد حسابه من
           الصفوف اللي في القاعدة مش من قايمة قديمة */
        reviewersCache.day = "";
        reviewersCache.rows = null;
        if (activeScreen === "reviewers") renderReviewersScreen(true);
        return true;
      } catch (e) {
        console.warn("activity log failed", e);
        return false;
      }
    }

    window.cashReviewActivityLog = reviewerActivityLog;

    window.cashReviewActivityCount = guard(function () { return reviewActivityWritten; });

    async function renderReviewersScreen(force) {
      const body = document.getElementById("reviewersBody");
      if (!body) return;
      if (!reviewersCanOpen()) { reviewersShowDenied(); return; }
      reviewersEnsureRangeInputs();
      reviewersShowAllowed();
      const range = reviewersRange();
      const day = range.key;
      if (!force && reviewersCache.day === day && reviewersCache.rows) { reviewersPaint(); return; }
      if (reviewersCache.loading) return;
      reviewersCache.loading = true;
      const noteEl = document.getElementById("reviewersNote");
      if (noteEl) noteEl.textContent = "بقرأ سجل الحركة…";
      let rows = null;
      let error = "";
      try {
        /* v243 — القراءة بقت على صفحات. كان طلب واحد بيرجّع أول ١٠٠٠ صف بس،
           فأي يوم فيه حركة أكتر من كده كان بيتقص من غير ما حد يعرف. */
        const baseCols = "reviewer_id,reviewer_name,day,at,action,action_label,code,branch_code,reason,note";
        const colsOf = function () {
          return reviewActivityTypeColumn === false ? baseCols : baseCols.replace("branch_code,", "branch_code,payment_type,");
        };
        const PAGE = 1000;
        const readPage = function (from) {
          return sb.from(REVIEW_ACTIVITY_TABLE).select(colsOf())
            .gte("day", range.from).lte("day", range.to)
            .order("at", { ascending: true }).range(from, from + PAGE - 1);
        };
        let all = [];
        let from = 0;
        for (;;) {
          let res = await readPage(from);
          if (res && res.error && reviewActivityMissingType(res.error)) {
            reviewActivityTypeColumn = false;
            res = await readPage(from);
          }
          if (res && res.error) throw res.error;
          const batch = (res && res.data) || [];
          all = all.concat(batch);
          if (batch.length < PAGE) break;
          from += PAGE;
          if (from >= 20000) break;
        }
        rows = all;
      } catch (e) {
        error = pgErrorText(e);
      }
      reviewersCache = { day: day, rows: rows, loading: false, error: error };
      reviewersPaint();
      if (noteEl && rows) {
        noteEl.textContent = rows.length.toLocaleString("en-US") + (range.from === range.to ? " حركة مسجلة في اليوم المختار" : " حركة في الفترة " + range.from + " → " + range.to);
      }
    }

    function reviewersPaint() {
      if (!reviewersCanOpen()) { reviewersShowDenied(); return; }
      const body = document.getElementById("reviewersBody");
      const emptyEl = document.getElementById("reviewersEmpty");
      const pill = document.getElementById("reviewersPill");
      const noteEl = document.getElementById("reviewersNote");
      if (!body) return;

      if (reviewersCache.error) {
        body.innerHTML = "";
        if (emptyEl) {
          emptyEl.hidden = false;
          emptyEl.textContent = "مش قادر أقرا سجل الحركة: " + reviewersCache.error;
        }
        if (pill) pill.textContent = "خطأ في القراءة";
        if (noteEl) noteEl.textContent = "";
        return;
      }

      const q = String((document.getElementById("reviewersSearch") || {}).value || "").trim();
      const all = (reviewersCache.rows || []).slice().sort(function (a, b) {
        return String(b.at || "").localeCompare(String(a.at || ""));
      });
      const rows = q ? all.filter(function (r) {
        return String(r.reviewer_name || "").indexOf(q) >= 0 || String(r.code || "").indexOf(q) >= 0;
      }) : all;

      /* تجميع لكل مراجع */
      /* v186 — نقدي وآجل منفصلين للاستلام والأخطاء. موافق/مرفوض من شاشة
         النقدي بس، فبيفضلوا زي ما هم. الصفوف القديمة اللي اتكتبت قبل
         التسجيل ده بتبان «غير محدد» — مش بنخمّن نوعها. */
      const byReviewer = {};
      rows.forEach(function (r) {
        const id = String(r.reviewer_id || r.reviewer_name || "-");
        const rec = byReviewer[id] || (byReviewer[id] = {
          name: String(r.reviewer_name || "مستخدم"), approved: 0, rejected: 0,
          recvCash: 0, recvAjel: 0, errCash: 0, errAjel: 0, unknown: 0,
          total: 0, last: "", branches: {}
        });
        rec.total += 1;
        const kind = String(r.payment_type || "");
        if (r.action === "approved") rec.approved += 1;
        else if (r.action === "rejected") rec.rejected += 1;
        else if (r.action === "error") {
          if (kind === "ajel") rec.errAjel += 1;
          else if (kind === "cash") rec.errCash += 1;
          else rec.unknown += 1;
        } else if (r.action === "received") {
          if (kind === "ajel") rec.recvAjel += 1;
          else if (kind === "cash") rec.recvCash += 1;
          else rec.unknown += 1;
        }
        if (r.branch_code) rec.branches[String(r.branch_code)] = true;
        if (!rec.last || String(r.at || "") > rec.last) rec.last = String(r.at || "");
      });
      const list = Object.keys(byReviewer).map(function (k) { return byReviewer[k]; })
        .sort(function (a, b) { return b.total - a.total; });

      /* v236 — كروت ورسم للمراجعين من نفس الصفوف المعروضة */
      try {
        if (window.AlfaReportUI && window.AlfaReportUI.kpis) {
          let approved = 0, rejected = 0, recv = 0, errs = 0;
          list.forEach(function (r) {
            approved += r.approved; rejected += r.rejected;
            recv += r.recvCash + r.recvAjel; errs += r.errCash + r.errAjel;
          });
          let strip = window.AlfaReportUI.kpis([
            { label: "حركة اليوم", value: rows.length.toLocaleString("en-US"), sub: q ? "بعد الفلترة" : "كل الحركة المسجلة" },
            { label: "موافق", value: approved.toLocaleString("en-US"), sub: "اعتماد من مراجعين" },
            { label: "مرفوض", value: rejected.toLocaleString("en-US"), sub: "رفض من مراجعين" },
            { label: "استلام", value: recv.toLocaleString("en-US"), sub: "نقدي + آجل" },
            { label: "أخطاء", value: errs.toLocaleString("en-US"), sub: "نقدي + آجل" }
          ], (window.AlfaReportUI.chartToggle) ? window.AlfaReportUI.chartToggle() : "");
          try {
            const C = (window.AlfaReportChart && window.AlfaReportChart.colors) || {};
            const top = list.slice(0, 6).map(function (r) {
              const rest = Math.max(0, r.total - r.approved - r.rejected);
              return { label: r.name, total: r.total,
                parts: [{ value: r.approved, color: C.done }, { value: r.rejected, color: C.open }, { value: rest, color: C.alt }] };
            });
            const svg = top.length && window.AlfaReportChart
              ? window.AlfaReportChart.horizontalBars(top, { title: "حركة المراجعين", labelWidth: 200 })
              : "";
            if (svg && window.AlfaReportUI.chartCard) {
              strip += window.AlfaReportUI.chartCard({
                title: "أعلى 6 مراجعين — حركة",
                caption: "موافق / مرفوض / باقي الحركة (استلام وأخطاء)",
                svg: svg
              });
            }
          } catch (e) {}
          window.AlfaReportUI.mount("reviewersKpis", body, strip);
        }
      } catch (e) { /* الكروت ما تمنعش الشاشة */ }

      body.innerHTML = list.length
        ? list.map(function (r) {
          const cell = function (n) { return '<td style="text-align:center;">' + n + "</td>"; };
          return "<tr><td><strong>" + escapeHtml(r.name) + "</strong></td>" +
            cell(r.approved) + cell(r.rejected) +
            cell(r.recvCash) + cell(r.recvAjel) +
            cell(r.errCash) + cell(r.errAjel) +
            cell(r.unknown) +
            "<td>" + escapeHtml(formatTimestamp(r.last) || "-") + "</td></tr>";
        }).join("")
        : '<tr><td colspan="9" class="cash-note" style="text-align:center;">مفيش حركة مسجلة في اليوم ده لسه.</td></tr>';

      /* v239 — قائمة «آخر الحركات» اتشالت من الشاشة (بطلب أحمد): الحركة
         كلها بتتسجل في تاريخ الكود، والشاشة دي للملخص بس. */

      /* v235 — تذييل التقرير: اليوم والعدد والمستخدم ووقت الرسم */
      try {
        if (window.AlfaReportUI && typeof window.AlfaReportUI.footer === "function" && body) {
          let foot = document.getElementById("reviewersFoot");
          if (!foot) {
            foot = document.createElement("div");
            foot.id = "reviewersFoot";
            const wrap = body.closest ? body.closest(".table-wrap") : null;
            if (wrap && wrap.parentNode) wrap.parentNode.insertBefore(foot, wrap.nextSibling);
          }
          if (foot) {
            const user = (state && state.currentUser && state.currentUser.fullName) || "";
            foot.innerHTML = window.AlfaReportUI.footer({
              title: "متابعة المراجعين",
              period: "اليوم: " + String(reviewersCache.day || ""),
              count: rows.length,
              countLabel: "حركة",
              user: user,
              time: (typeof nowFormatted === "function") ? nowFormatted() : ""
            });
          }
        }
      } catch (e) { /* التذييل ما يمنعش الشاشة */ }
      if (pill) pill.textContent = rows.length ? (rows.length + " حركة") : "مفيش حركة";
      if (noteEl) {
        /* v192 — لو اكتبت حركة في الجلسة دي ومش ظاهرة في القراءة، ده يبان
           في السطر ده بدل ما يفضل مستخبي */
        const missing = Math.max(0, reviewActivityWritten - (reviewersCache.rows || []).length);
        noteEl.textContent = "صفوف اليوم: " + (reviewersCache.rows || []).length +
          " · اتكتب في الجلسة دي: " + reviewActivityWritten +
          (missing ? (" · ⚠ " + missing + " حركة اتكتبت ومش ظاهرة في القراءة") : "") +
          (q ? (" · فلتر: «" + q + "»") : "");
      }
      if (emptyEl) {
        emptyEl.hidden = rows.length > 0;
        emptyEl.textContent = rows.length ? "" : "مفيش أي حركة مسجلة في الفترة دي. جرّب تحدّد فترة تانية أو دوس «تحديث».";
      }
    }

    function bindReviewersScreen() {
      if (!reviewersCanOpen()) { reviewersShowDenied(); return; }
      const dateEl = document.getElementById("reviewersDate");
      const toEl = reviewersEnsureRangeInputs();
      if (dateEl && !dateEl.dataset.bound) {
        dateEl.dataset.bound = "1";
        if (!dateEl.value) dateEl.value = cashTodayKey();
        dateEl.addEventListener("change", guard(function () {
          const toInput = document.getElementById("reviewersTo");
          if (toInput && (!toInput.value || toInput.value < dateEl.value)) toInput.value = dateEl.value;
          reviewersCache.day = "";
          renderReviewersScreen(true);
        }));
      }
      if (toEl && !toEl.dataset.bound) {
        toEl.dataset.bound = "1";
        toEl.addEventListener("change", guard(function () {
          reviewersCache.day = "";
          renderReviewersScreen(true);
        }));
      }
      const searchEl = document.getElementById("reviewersSearch");
      if (searchEl && !searchEl.dataset.bound) {
        searchEl.dataset.bound = "1";
        searchEl.addEventListener("input", guard(function () { reviewersPaint(); }));
      }
      const btn = document.getElementById("reviewersRefreshBtn");
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", guard(function () {
          reviewersCache.day = "";
          renderReviewersScreen(true);
        }));
      }
    }

  /* ---- الأسماء اللي باقي البرنامج بينادي عليها ---- */
  root.AlfaReviewers = Object.freeze({
    REVIEW_ACTION_LABELS: REVIEW_ACTION_LABELS,
    REVIEW_ACTIVITY_TABLE: REVIEW_ACTIVITY_TABLE,
    REVIEW_COUNTS_STORE: REVIEW_COUNTS_STORE,
    REVIEW_FLUSH_EVERY: REVIEW_FLUSH_EVERY,
    REVIEW_FLUSH_MS: REVIEW_FLUSH_MS,
    bindReviewCountFlush: bindReviewCountFlush,
    bindReviewersScreen: bindReviewersScreen,
    renderReviewersScreen: renderReviewersScreen,
    reviewActivityMissingType: reviewActivityMissingType,
    reviewCountDecision: reviewCountDecision,
    reviewCountFlush: reviewCountFlush,
    reviewCountLoad: reviewCountLoad,
    reviewCountMaybeFlush: reviewCountMaybeFlush,
    reviewCountPendingTotal: reviewCountPendingTotal,
    reviewCountResetIfNewDay: reviewCountResetIfNewDay,
    reviewCountSaveLocal: reviewCountSaveLocal,
    reviewCountSetTotals: reviewCountSetTotals,
    reviewCountSetTotalsForActiveReport: reviewCountSetTotalsForActiveReport,
    reviewerActivityLog: reviewerActivityLog,
    reviewerActivityRow: reviewerActivityRow,
    reviewerActivityType: reviewerActivityType,
    reviewerNameOf: reviewerNameOf,
    reviewersBranchParts: reviewersBranchParts,
    reviewersCanOpen: reviewersCanOpen,
    reviewersDayValue: reviewersDayValue,
    reviewersPaint: reviewersPaint,
    reviewersRemain: reviewersRemain,
    reviewersShowAllowed: reviewersShowAllowed,
    reviewersShowDenied: reviewersShowDenied
  });
  root.REVIEW_ACTION_LABELS = REVIEW_ACTION_LABELS;
  root.REVIEW_ACTIVITY_TABLE = REVIEW_ACTIVITY_TABLE;
  root.REVIEW_COUNTS_STORE = REVIEW_COUNTS_STORE;
  root.REVIEW_FLUSH_EVERY = REVIEW_FLUSH_EVERY;
  root.REVIEW_FLUSH_MS = REVIEW_FLUSH_MS;
  root.bindReviewCountFlush = bindReviewCountFlush;
  root.bindReviewersScreen = bindReviewersScreen;
  root.renderReviewersScreen = guard(renderReviewersScreen);
  root.reviewActivityMissingType = reviewActivityMissingType;
  root.reviewCountDecision = reviewCountDecision;
  root.reviewCountFlush = reviewCountFlush;
  root.reviewCountLoad = reviewCountLoad;
  root.reviewCountMaybeFlush = reviewCountMaybeFlush;
  root.reviewCountPendingTotal = reviewCountPendingTotal;
  root.reviewCountResetIfNewDay = reviewCountResetIfNewDay;
  root.reviewCountSaveLocal = reviewCountSaveLocal;
  root.reviewCountSetTotals = reviewCountSetTotals;
  root.reviewCountSetTotalsForActiveReport = reviewCountSetTotalsForActiveReport;
  root.reviewerActivityLog = reviewerActivityLog;
  root.reviewerActivityRow = reviewerActivityRow;
  root.reviewerActivityType = reviewerActivityType;
  root.reviewerNameOf = reviewerNameOf;
  root.reviewersBranchParts = reviewersBranchParts;
  root.reviewersCanOpen = reviewersCanOpen;
  root.reviewersDayValue = reviewersDayValue;
  root.reviewersPaint = reviewersPaint;
  root.reviewersRemain = reviewersRemain;
  root.reviewersShowAllowed = reviewersShowAllowed;
  root.reviewersShowDenied = reviewersShowDenied;
})(window);
