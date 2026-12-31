/* ===== cash-match.js =====
   المطابقة والقرار: تشغيل المطابقة، تطبيقها، وقرارات المراجعة

   جزء من cash-report-files.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-match.js', 'cash');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const cashResolveScanHandle = (...a) => root.cashResolveScanHandle(...a);
  const cashSetStatus = (...a) => root.cashSetStatus(...a);

async function cashRunMatch() {
      const r = cashState.report;
      if (!r) { showToast("اختَر تقرير الـ Work amount الأول"); return; }
      /* v168 — نفس نطاق القراءة اللي الشاشة عرضته، والقراءة اللي فوق بتتستخدم */
      const scope = await cashResolveScanHandle();
      const scanHandle = scope ? scope.handle : null;
      if (!scanHandle) { showToast("اختَر فولدر المستندات الأول"); return; }
      if (!window.AlfaCore) { showToast("محرّك المطابقة مش محمّل في الصفحة. أعد تحميل الصفحة."); return; }

      cashState.scanToken++;
      const token = cashState.scanToken;
      cashState.pushBanner = null;
      cashState.doneScrollKey = "";
      let res = null;
      if (cashState.prescan && cashState.prescan.key === scope.key) {
        res = cashState.prescan.res;
        cashState.prescan = null;
        cashState.matchNote = "بستخدم قراءة الفولدر اللي فوق (" + ((res.files || []).length) + " ملف) — مش بقرا تاني.";
        cashSetStatus("بستخدم قراءة الفولدر اللي فوق (" + ((res.files || []).length) + " ملف)…", "info");
      } else {
        cashState.matchNote = "بقرأ أسماء الملفات…";
        cashSetStatus("بقرأ أسماء الملفات…", "info");
      }
      renderCashScreen();
      if (!res) try {
        res = await window.AlfaCore.scanDirectory(scanHandle, {
          onProgress: function (n) {
            if (token !== cashState.scanToken) return;
            cashSetStatus("بقرأ أسماء الملفات… " + n + " ملف", "info");
          },
          shouldStop: function () { return token !== cashState.scanToken; }
        });
      } catch (e) {
        cashState.matchNote = "تعذر قراءة الفولدر: " + ((e && e.message) ? e.message : String(e));
        cashSetStatus("تعذّر قراءة الفولدر: " + ((e && e.message) ? e.message : String(e)) + " — اختَر الفولدر من جديد.", "bad");
        renderCashScreen();
        return;
      }
      if (token !== cashState.scanToken) return;
      cashState.files = res.files || [];
      cashState.unreadable = res.unsupported || 0;
      cashState.scanErrors = res.errors || [];
      /* v164 — سطر الفولدر بيقول الشكل اللي اتقرا بالظبط، عشان أي اختلاف في
         الترتيب يبان بدل ما يعدّي بسكوت. */
      cashState.scanRejected = { count: res.unsupported || 0, samples: res.noDigitSamples || [], noExt: res.noExt || 0, shortDigits: res.shortDigits || 0 };
      const tree = cashState.dayTree;
      if (tree) {
        const pickedDay = (cashState.days || []).filter(function (d) { return d.name === cashState.dayDirName; })[0];
        cashState.folderNote = "الشكل اللي اتقرا: " + (tree.branch ? "فولدر فرع «" + tree.branch + "» · " : "") +
          tree.days + " فولدر يوم" +
          (tree.wrappers ? " · " + tree.wrappers + " فولدر غلاف/شهر اتعدّى" : "") +
          (pickedDay
            ? " · بيتقرا دلوقتي يوم " + cashOneDayText(pickedDay.date) + ": " + (res.files || []).length + " ملف"
            : " · " + (res.files || []).length + " ملف اتقرا" +
              (tree.looseFiles ? " (منهم " + tree.looseFiles + " ملف على طول جوه فولدر الشهر/الفرع)" : "") +
              " · " + (res.dirs || 0) + " فولدر اتفتح من " + ((tree.days || 0) + (tree.wrappers || 0) + 1) + " في الشكل" +
              " · " + (res.unsupported || 0) + " ملف مرفوض (اسمه مفيهوش أرقام)" +
              (res.shortDigits ? " · " + res.shortDigits + " ملف باسمه أرقام أقل من 6 (مش ممكن يطابق كود)" : "") +
              (res.noExt ? " · " + res.noExt + " ملف من غير امتداد اتقرا عادي" : "")) +
          (tree.truncated ? " · المشي اتوقف عند الحد قبل ما يخلص — فيه فولدرات ما اتقريتش" : "") +
          (tree.readErrors ? " · " + tree.readErrors + " فولدر ما اتقراش (صلاحيات؟)" : "");
      }
      /* v134 — المطابقة نفسها بقت في cashApplyMatch، عشان تغيير الفرع
         يعيد المطابقة على نفس الملفات من غير قراءة الفولدر تاني */
      await cashApplyMatch();
      /* v168 — الفولدر بيتحفظ مع الفرع اللي المراجعة عليه */
      cashRememberFolder().catch(function () {});
      /* v151 — المطابقة حركة: بتتسجل بمين وامتى والفرع ونتيجتها */
      const matchNow = cashState.match || { present: [], missing: [] };
      addAuditLog("الحصر النقدي",
        "مطابقة فولدر: " + (matchNow.present || []).length + " مطابق / " + (matchNow.missing || []).length + " ناقص",
        "-", cashActiveBranchLabel() || "-");
    }

/* v134 — المطابقة على الملفات المقروءة: الفرع إما اختيار أحمد أو اللي
       اتحدد من الفولدر (اسم الفولدر، وإلا أكواد الملفات، وإلا التقرير) */
    async function cashApplyMatch() {
      /* v126 — الفرع بيتحدد قبل المطابقة */
      cashState.branchResolved = cashResolveBranch(cashState.files);
      /* v130 — المستثنى المحفوظ قايمة واحدة لكل الفروع: بنتأكد إنها محمّلة */
      try { await cashExcludedLoad(); } catch (e) { /* تجاهل */ }
      /* v128 — لو فيه ملفات ومش عارفين فرعها، مابنطابقش خالص: أحسن من إننا
         نحسب أكواد فروع تانية «ناقص» وتطلع أخطاء غلط */
      /* v134 — لو أحمد اختار الفرع بنفسه، المطابقة بتكمل حتى لو اسم الفولدر
         مش مقروء: هو اللي قال على الفرع */
      if (!cashActiveBranch() && (cashState.files || []).length) {
        cashState.match = { present: [], missing: [] };
        cashState.presentIdx = null;
        cashState.matchNote = "مش قادر أقرا فرع الفولدر من أسماء الملفات" +
          (cashState.branchResolved.unreadable ? " (" + cashState.branchResolved.unreadable + " ملف)" : "") +
          (cashState.branchResolved.samples && cashState.branchResolved.samples.length ? " — زي: " + cashState.branchResolved.samples.join(" · ") : "") +
          " — مفيش مطابقة. اتأكد إن اسم الملف فيه الكود، أو اختَر فولدر الفرع من القائمة.";
        cashSetStatus("مش قادر أحدد فرع المراجعة — اختَر الفرع من خانة «الفرع» أو من فولدر الفرع.", "bad");
        renderCashScreen();
        return;
      }
      /* المطابقة بمحرّك الإضافة v1.9 نفسه: codes.js بيفهرس الأرقام الموصولة
         في اسم الملف، فـ 197-26-12-00125.jpg و 197261200125.jpg و
         197 26 12 00125 (1).jpg كلهم يتطابقوا مع نفس الكود. */
      cashState.match = window.AlfaCashMatcher.match({
        files: cashState.files,
        codes: cashCodes(),
        digits: cashDigits,
        codeApi: window.AlfaCodes
      });
      cashState.reviewIdx = -1;
      /* v120 — شاشة المراجعة تبدأ من أول كود لسه ما اتقررش */
      cashState.presentIdx = null;
      /* v125 — الشاشة بتقول بوضوح بتشتغل على فرع إيه، ولو الفولدر فيه فروع تانية */
      const activeBr = cashActiveBranch();
      const label = cashActiveBranchLabel();
      const bits = [];
      const resBr = cashState.branchResolved || cashResolveBranch(cashState.files || []);
      const srcText = resBr.from === "name" ? "الفرع اتحدد من اسم الفولدر"
        : resBr.from === "files" ? ("الفرع اتحدد من الأكواد اللي جوه الفولدر" + (resBr.count ? " (" + resBr.count + " ملف)" : ""))
        : resBr.from === "report" ? "الفرع اتحدد من التقرير (أول سطر)"
        : "مش قادر أقرا فرع الفولدر من الأسماء";
      /* v134 — لما يكون الفرع اختيار أحمد، السطر بيقول كده بوضوح */
      /* v174 — كل جزء لوحده عشان يترجم لوحده */
      if (label) bits.push("المراجعة على فرع " + label);
      if (label && cashState.branchManual) bits.push("اختيارك");
      if (!cashState.branchManual) bits.push(srcText);
      if (resBr.unreadable) {
        bits.push("مش قادر أقرا كود " + resBr.unreadable + " ملف من أسمائهم" +
          (resBr.samples && resBr.samples.length ? " (زي: " + resBr.samples.join(" · ") + ")" : ""));
      }
      if (!cashState.branchDirName) {
        const dayPick2 = (cashState.days || []).filter(function (d) { return d.name === cashState.dayDirName; })[0];
        bits.push(dayPick2
          ? ("الفولدر المفتوح هو فولدر الفرع · بيتقرا يوم " + cashOneDayText(dayPick2.date) + " بس")
          : "الفولدر المفتوح هو اللي بيتقرا كله");
      }
      const branchCodeCount = cashCodes().length;
      if (activeBr && branchCodeCount === 0) {
        bits.push("التقرير المحمّل مفيهوش أي كود للفرع ده — اتأكد إن التقرير والفولدر على نفس الفرع");
      }
      const otherBranchFiles = activeBr ? (cashState.files || []).filter(function (f) {
        const b = cashCodeFromFileName(f && f.name).branch;
        return b && b !== activeBr;
      }).length : 0;
      if (otherBranchFiles) {
        bits.push("فيه " + otherBranchFiles + " ملف لكود فرع تاني في نفس الفولدر — اتشالوا من المطابقة");
      }
      bits.push("اتقري " + cashState.files.length + " ملف");
      bits.push("موجود " + cashState.match.present.length + " · ناقص " + cashState.match.missing.length);
      if (!cashState.match.present.length && cashState.match.missing.length) {
        bits.push("مفيش أي مستند في الفولدر ده يطابق أكواد الفرع");
      }
      if (cashState.unreadable) bits.push("ملفات مش مدعومة: " + cashState.unreadable);
      cashState.matchNote = bits.map(cashTr).join(" · ") + ".";
      /* v169 — رسالة واحدة قصيرة بدل الفقرة */
      cashSetStatus("المطابقة خلصت: موجود " + cashState.match.present.length + " · ناقص " + cashState.match.missing.length +
        (cashState.unreadable ? " · " + cashState.unreadable + " ملف اسمه مفيهوش أرقام اتخطى" : ""), "ok");
      /* v115 — إجمالي الفرع (كام كود في التقرير) بيتسجل مع المطابقة، عشان شاشة
         متابعة المراجعين تعرف «راجع كام من كام». أرقام أكواد بس، مفيش مبالغ. */
      try { reviewCountSetTotalsForActiveReport(); } catch (e) { /* الإجمالي ما يمنعش المطابقة */ }
      renderCashScreen();
    }

/* v239 — تغيير الفرع أو التقرير بيلغي اختيار اليوم (ممكن مايكونش موجود) */
    function cashResetDayFilter() {
      try { cashState.dayFilter = ""; } catch (e) {}
    }

function cashReviewList() {
      const m = cashState.match;
      if (!m || !Array.isArray(m.present)) return [];
      const active = cashActiveBranch();
      return m.present.filter(function (item) {
        if (cashIsExcluded(item.code)) return false;
        /* v133 — كود فرع تاني مايظهرش في مراجعة الفرع ده */
        if (!cashCodeInBranch(item.code, active)) return false;
        return true;
      });
    }

function cashReviewCurrent() {
      const list = cashReviewList();
      if (!list.length) return null;
      if (cashState.reviewIdx < 0 || cashState.reviewIdx >= list.length) return list[0];
      return list[cashState.reviewIdx];
    }

    /* v261 — الموافقة على مستند نقدي هي استلام نقدي: بنعمل صف تحويل بحالة
       «مستلم صحيح» لو الكود مالوش تحويل. قبل كده الموافقة كانت بتتسجل كحركة
       في سجل المراجعين بس، و«استلام نقدي» كان بيفضل صفر. */
    async function cashEnsureCashTransfer(digits) {
      const key = String(digits || "");
      if (!key) return;
      try {
        const res = await sb.from("transfers").select("id").eq("barcode_full", key).limit(1);
        if (!res || res.error) return;
        if (res.data && res.data.length) return;
      } catch (e) { return; }
      const parts = (typeof cashPartsOf === "function") ? cashPartsOf(key) : null;
      if (!parts || !parts.year || !parts.month) return;
      const info = (typeof cashByCode === "function" ? cashByCode(key) : null) || {};
      const me = getCurrentUser() || {};
      const now = nowIso();
      try {
        await dbInsert("transfers", {
          barcode_full: key,
          entry_method: "manual",
          branch_code: parts.branch ? Number(parts.branch) : null,
          branch_name: parts.branchName || null,
          code_year: Number(parts.year),
          code_month: Number(parts.month),
          sequence_no: parts.seq == null ? null : String(parts.seq),
          status: "delivered_to_sorting",
          patient_name: info.name || null,
          contract: info.payer || info.contract || null,
          received_by: me.id || null,
          received_at: now,
          delivered_to_sorting_by: me.id || null,
          delivered_to_sorting_at: now,
          updated_by: me.id || null,
          updated_at: now,
          is_archived: false
        });
      } catch (e) { /* القرار اتحفظ — سطر التحويل مش شرط */ }
    }

async function cashDecide(code, decisionState, reason) {
      const draft = window.AlfaCashDecisions.prepare({
        code: code, state: decisionState, reason: reason,
        digits: cashDigits, decisions: cashState.decisions,
        reviewList: (typeof cashReviewListForDay === "function" ? cashReviewListForDay() : cashReviewList()),
        reviewIdx: cashState.reviewIdx,
        now: nowIso
      });
      if (!draft) return;
      const d = draft.code;
      const previousDecision = cashState.decisions[d];
      cashState.decisions[d] = draft.decision;
      cashState.reviewIdx = draft.nextIndex;
      /* v111 — القرار بيتحفظ على الجهاز عشان يفضل بعد إعادة التحميل (نفس اليوم بس) */
      const saved = await cashPersistDecisions();
      if (!saved) {
        if (previousDecision) cashState.decisions[d] = previousDecision;
        else delete cashState.decisions[d];
        renderCashScreen();
        showToast("فشل حفظ قرار النقدي على الجهاز. لم يتم تأكيد القرار، حاول مرة أخرى.");
        console.error('[ALFA_CASH_IDB_SAVE_FAILED]');
        return false;
      }
      /* v114 — عدّاد المراجع: كل كود بيتحسب مرة واحدة في اليوم لكل فرع،
         ومفيش أي سطر في الداتابيز لكل كود. التفريغ بيحصل على دفعات. */
      try { reviewCountDecision(code); } catch (e) { /* العدّاد ما يمنعش القرار */ }
      /* v176 — سطر حركة في سجل المراجعين لكل قرار */
      try {
        reviewerActivityLog(decisionState === "rejected" ? "rejected" : "approved", d,
          { reason: decisionState === "rejected" ? String(reason || "").trim() : "" });
      } catch (e) {}
      /* v261 — الموافقة بتسجل استلام نقدي في قاعدة البيانات */
      if (decisionState === "ok") { try { await cashEnsureCashTransfer(d); } catch (e) {} }
      renderCashScreen();
      if (decisionState === "ok") showToast("اتسجل مستند صحيح نقدي — " + cashDisplayCode(d));
      else showToast("اترفض — " + cashDisplayCode(d));
      return true;
    }

  /* الأسماء اللي بره الملف بينادي عليها */
  root.cashRunMatch = cashRunMatch;
  root.cashApplyMatch = cashApplyMatch;
  root.cashResetDayFilter = cashResetDayFilter;
  root.cashReviewList = cashReviewList;
  root.cashReviewCurrent = cashReviewCurrent;
  root.cashDecide = cashDecide;
})(window);
