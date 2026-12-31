/* ===== cash-render.js =====
   العرض: تقرير النقدي، الفولدر، النتائج، المراجعة، وخطة الكتابة

   جزء من cash-report-files.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-render.js', 'cash');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const cashReportReadText = (...a) => root.cashReportReadText(...a);
  const cashReviewCurrent = (...a) => root.cashReviewCurrent(...a);
  const cashReviewList = (...a) => root.cashReviewList(...a);

const cashMoney = window.AlfaPureUtils.cashMoney;

function cashFact(label, value) {
      return '<div class="cash-fact">' + escapeHtml(label) + "<b>" + escapeHtml(String(value)) + "</b></div>";
    }

function cashRenderReport() {
      const pill = document.getElementById("cashReportPill");
      const nameEl = document.getElementById("cashReportName");
      const box = document.getElementById("cashReportInfo");
      if (!box) return;
      if (nameEl) nameEl.textContent = cashState.fileName || "";
      cashUpdateSavedUi();
      /* v175 — سطر آخر تقرير محفوظ على الجهاز */
      const remRepBox = document.getElementById("cashReportRemembered");
      const remRepText = document.getElementById("cashReportRememberedText");
      if (remRepBox && remRepText) {
        const rem = cashState.rememberedReport;
        if (rem && rem.handle) {
          const when = cashReportReadText(rem.at);
          remRepBox.hidden = false;
          remRepBox.style.display = "flex";
          remRepText.textContent = "آخر تقرير: " + String(rem.fileName || rem.name || "") + (when ? " — اتقرا " + when : "");
        } else {
          remRepBox.hidden = true;
          remRepBox.style.display = "none";
          remRepText.textContent = "";
        }
      }
      /* v113 — رسالة نتيجة قراءة مجموعة الملفات (المقروء والفاشل) */
      const reportsNoteEl = document.getElementById("cashReportsNote");
      if (reportsNoteEl) {
        const msg = cashState.reportsNote || "";
        reportsNoteEl.hidden = !msg;
        reportsNoteEl.innerHTML = msg ? '<div class="cash-warn-box">' + msg + "</div>" : "";
      }
      const repSel = document.getElementById("cashReportSel");
      if (repSel) {
        const list = cashState.reports || [];
        repSel.innerHTML = list.length
          ? list.map(function (rep, idx) {
            const br = cashReportBranchOf(rep);
            const label = (rep.fileName || "تقرير") + (br.code ? " · فرع " + br.code : "");
            return '<option value="' + idx + '"' + (idx === cashState.activeReport ? " selected" : "") + ">" + escapeHtml(label) + "</option>";
          }).join("")
          : '<option value="">مفيش تقارير مرفوعة</option>';
        repSel.disabled = !list.length;
      }
      if (cashState.reportError) {
        if (pill) { pill.textContent = "التقرير مقروءش"; pill.className = "pill"; }
        box.innerHTML = '<div class="cash-warn-box">' + escapeHtml(cashState.reportError) + "</div>";
        return;
      }
      const r = cashState.report;
      if (!r) {
        if (pill) pill.textContent = "مفيش تقرير";
        box.innerHTML = '<div class="cash-empty">لسه مفيش تقرير.</div>';
        return;
      }
      if (pill) pill.textContent = "التقرير مقروء";
      const s = r.stats || {};
      const t = r.totals || {};
      const periodText = (r.dateFrom && r.dateFrom.text ? r.dateFrom.text : "؟") + " → " +
        (r.dateTo && r.dateTo.text ? r.dateTo.text : "؟");
      const invalid = Number(s.invalidCodeRows || 0);
      const autoDropped = Number(s.payerIdRows || 0) + Number(s.headerLikeRows || 0);
      const grandLine = r.grandTotal
        ? (r.grandMatches
          ? "الإجمالي مطابق لإجمالي التقرير"
          : "فرق عن إجمالي التقرير: نقدي " + cashMoney(r.grandDiff ? r.grandDiff.cash : 0) +
            " · آجل " + cashMoney(r.grandDiff ? r.grandDiff.payer : 0))
        : "التقرير مفيهوش صف إجمالي عام";
      let html = '<div class="cash-facts">';
      html += cashFact("الفرع في التقرير", r.branch || "مفيش اسم فرع");
      html += cashFact("فترة التسجيل", periodText);
      html += cashFact("سطور التفاصيل", s.detailRows || 0);
      html += cashFact("أكواد النقدي", (r.codes || []).length);
      html += cashFact("أكواد الآجل", (r.ajelCodes || []).length);
      html += cashFact("إجمالي النقدي", cashMoney(t.cash));
      html += cashFact("إجمالي الآجل", cashMoney(t.payer));
      html += cashFact("الإجمالي", cashMoney(t.total));
      html += "</div>";
      /* v169 — مفيش فقرة شرح تحت التقرير: لو فيه صفوف اتشالت بنقولها في سطر */
      box.innerHTML = html;
      cashState.reportDetail = [grandLine, invalid ? ("صفوف مش كود صحيح اتشالت: " + invalid) : "",
        autoDropped ? ("صفوف مستثناة تلقائيًا: " + autoDropped) : "",
        s.removedAsAjel ? ("أكواد نقدي وآجل في نفس التقرير اتشالت من النقدي: " + s.removedAsAjel) : "",
        s.duplicateCodes ? ("أكواد متكررة: " + s.duplicateCodes) : "",
        r.sheet ? ("الشيت: " + r.sheet) : ""].filter(Boolean).join(" · ");
      /* v169 — التنبيه بيتقال مرة واحدة لكل تقرير، مش مع كل رسم */
      const warnKey = String(r.batchId || "") + "|" + String(cashState.fileName || "") + "|" + invalid + "|" + autoDropped;
      if ((invalid || autoDropped) && cashState.reportWarnKey !== warnKey) {
        cashState.reportWarnKey = warnKey;
        cashSetStatus("التقرير فيه " + (invalid + autoDropped) + " صف مش كود صحيح اتشال من المطابقة.", "bad");
      }
    }

/* v169 — الصفحة ساكتة: مفيش شرح ثابت. سطر واحد بيظهر لما يحصل حاجة
       (مطابقة خلصت، فولدر ما اتقراش، إذن مرفوض، فرع مش معروف…)،
       وكل التفاصيل ورا زرار «ليه؟». */
    function cashPaintStatus() {
      const el = document.getElementById("cashStatusLine");
      if (!el) return;
      const st = cashState.status;
      el.hidden = !st;
      el.style.display = st ? "block" : "none";
      el.className = "cash-status-line" + (st && st.kind === "bad" ? " is-bad" : st && st.kind === "ok" ? " is-ok" : "");
      el.textContent = st ? String(st.text || "") : "";
    }

function cashSetStatus(text, kind) {
      const t = String(text == null ? "" : text).trim();
      cashState.status = t ? { text: t, kind: kind || "info" } : null;
      cashPaintStatus();
    }

function cashRenderFolder() {
      const pill = document.getElementById("cashFolderPill");
      const branchSel = document.getElementById("cashBranchFolderSel");
      const daySel = document.getElementById("cashDayFolderSel");
      if (!branchSel || !daySel) return;
      if (pill) pill.textContent = cashState.mainHandle ? ("اتفتح: " + cashState.mainHandle.name) : "مفيش فولدر";

      let opts = '<option value="">— الفولدر نفسه —</option>';
      cashState.dirNames.forEach(function (n) {
        opts += '<option value="' + escapeHtml(n) + '"' + (n === cashState.branchDirName ? " selected" : "") + ">" + escapeHtml(n) + "</option>";
      });
      branchSel.innerHTML = opts;
      branchSel.disabled = !cashState.dirNames.length;

      let dayOpts = '<option value="">كل الأيام</option>';
      cashState.days.forEach(function (d) {
        dayOpts += '<option value="' + escapeHtml(d.name) + '"' + (d.name === cashState.dayDirName ? " selected" : "") + ">" +
          escapeHtml(d.name) + " (" + escapeHtml(d.date) + ")</option>";
      });
      daySel.innerHTML = dayOpts;
      daySel.disabled = !cashState.days.length;

      /* v134 — خانة «الفرع»: الافتراضي هو الفرع اللي البرنامج استنتجه،
         وأحمد يقدر يغيّره، واختياره هو اللي المطابقة بتمشي عليه */
      const pick = document.getElementById("cashBranchPick");
      const autoBtn = document.getElementById("cashBranchAuto");
      const activePick = cashActiveBranch();
      if (pick) {
        const choices = cashReportBranches();
        let pickHtml = "";
        if (!cashState.report) {
          pickHtml = '<option value="">— ارفع تقرير الأول —</option>';
        } else if (!choices.length) {
          pickHtml = '<option value="">التقرير مفيهوش أكواد</option>';
        } else {
          choices.forEach(function (b) {
            pickHtml += '<option value="' + escapeHtml(b.code) + '"' + (b.code === activePick ? " selected" : "") + ">" +
              escapeHtml(b.label) + "</option>";
          });
        }
        pick.innerHTML = pickHtml;
        pick.value = activePick || "";
        pick.disabled = !choices.length;
      }
      if (autoBtn) {
        /* زرار «تلقائي» بيظهر بس لما يكون الفرع مختار بالإيد —
           وبنخفي بـ style لأن CSS الأزرار بيغلب خاصية hidden */
        autoBtn.hidden = !cashState.branchManual;
        autoBtn.style.display = cashState.branchManual ? "" : "none";
      }
      /* v138 — تحت الخانة: الشركات اللي في التقرير وعدّاد كل واحدة */
      cashExcludedPaintCurrent();

      /* v168 — سطر الفولدر المحفوظ (v169: بيفضل لأنه زرار شغل، مش شرح) */
      const remBox = document.getElementById("cashRemembered");
      const remText = document.getElementById("cashRememberedText");
      if (remBox && remText) {
        const rem = cashState.remembered;
        if (rem && rem.handle) {
          remBox.hidden = false;
          remBox.style.display = "flex";
          remText.textContent = (rem.perBranch ? "آخر فولدر محفوظ لفرع " + (rem.branch || "") + ": " : "آخر فولدر: ") +
            "«" + String(rem.name || "") + "»" +
            (rem.openNow
              ? " — هو الفولدر المفتوح دلوقتي."
              : " — دوس «افتح الفولدر المحفوظ» ووافق على إذن المتصفح، وبيقرا الفولدر ويطابق لوحده.");
        } else {
          remBox.hidden = true;
          remBox.style.display = "none";
          remText.textContent = "";
        }
      }

      cashPaintStatus();
    }

/* صفوف جدول الإيميل: النواقص الأول (بترتيب التقرير) وبعدهم المرفوض */
    function cashIssueRows() {
      const rows = [];
      const m = cashState.match;
      if (!m) return rows;
      const missingSet = cashMissingSet();
      /* v133 — أكواد فرع المراجعة بس (cashCodes مفلترة بالفرع وبالمستثنى) */
      cashCodes().forEach(function (code) {
        /* v135 — حزام أمان: الكود المستثنى مايدخلش الشيت بأي حال */
        if (cashIsExcluded(code)) return;
        if (!missingSet[cashDigits(code)]) return;
        const info = cashByCode(code) || {};
        rows.push({
          digits: cashDigits(code),
          branch: cashBranchOf(code),
          code: cashDisplayCode(code),
          name: info.name || "",
          payer: info.payer || "",
          note: "",
          missing: true
        });
      });
      cashReviewList().forEach(function (item) {
        /* v135 — حزام أمان تاني للكود المستثنى */
        if (cashIsExcluded(item.code)) return;
        const dec = cashDecision(item.code);
        if (!dec || dec.state !== "rejected") return;
        if (!cashCodeInBranch(item.code, cashActiveBranch())) return;
        const info = cashByCode(item.code) || {};
        rows.push({
          digits: cashDigits(item.code),
          branch: cashBranchOf(item.code),
          code: cashDisplayCode(item.code),
          name: info.name || "",
          payer: info.payer || "",
          note: dec.reason || ""
        });
      });
      /* v157 — أكواد الآجل اللي المراجع قرر يحطها في الأخطاء من شاشة الاستلام:
         بقت سطور حقيقية في الجدول، زي النواقص، وتترفع بنوع «آجل بدون تحويل». */
      Object.keys(cashState.ajelDecisions || {}).forEach(function (code) {
        if (cashState.ajelDecisions[code] !== "error") return;
        if (cashIsExcluded(code)) return;
        /* v161 — قرار آجل لفرع تاني مايدخلش قايمة الفرع المفتوح */
        const activeBr = String(cashActiveBranch() || "");
        const codeBr = String(cashAjelBranchOf(code) || "");
        if (activeBr && codeBr && codeBr !== activeBr) return;
        const info = cashAjelInfo(code, activeBr);
        if (!info) return;
        rows.push({
          digits: cashDigits(code),
          branch: cashBranchOf(code),
          code: info.display || code,
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          note: CASH_AJEL_NOTE,
          ajel: true
        });
      });
      return rows;
    }

/* v133 — بانر نهاية المراجعة ونتيجة الإضافة لشيت أخطاء الفروع */
    function cashPaintDoneBanner() {
      const el = document.getElementById("cashDoneBanner");
      if (!el) return;
      const pb = cashState.pushBanner;
      const m = cashState.match;
      const list = cashReviewList();
      const undecided = list.filter(function (it) { return !cashDecision(it.code); }).length;
      const okN = list.filter(function (it) { const d = cashDecision(it.code); return d && d.state === "ok"; }).length;
      const badN = list.filter(function (it) { const d = cashDecision(it.code); return d && d.state === "rejected"; }).length;
      const excN = cashCodesAll().filter(function (c) { return cashIsExcluded(c); }).length;
      const brLabel = cashActiveBranchLabel();

      if (pb && pb.text) {
        el.hidden = false;
        el.className = "cash-done-banner" + (pb.kind === "bad" ? " is-bad" : pb.kind === "info" ? " is-info" : "");
        el.innerHTML = escapeHtml(pb.text) +
          '<span class="cash-done-sub">' +
          escapeHtml("فرع " + (brLabel || "-") + " · " + okN + " صحيح نقدي · " + badN + " مرفوض" + (excN ? " · " + excN + " مستثنى" : "")) +
          "</span>";
        return;
      }

      if (m && list.length && undecided === 0) {
        el.hidden = false;
        el.className = "cash-done-banner";
        const dayLabel = (cashState.dayFilter && typeof root.cashDayLabel === "function") ? root.cashDayLabel(cashState.dayFilter) : "";
        el.innerHTML = escapeHtml("خلصت مراجعة " + (brLabel ? "فرع " + brLabel + (dayLabel ? " — يوم " + dayLabel : "") + " — " : "") + list.length + " كود: صحيح نقدي " + okN + " · مرفوض " + badN + (excN ? " · مستثنى " + excN : "")) +
          '<span class="cash-done-sub">' +
          escapeHtml("الخطوة الجاية: علّم على السطور اللي عايزها تحت واضغط «أضف إلى أخطاء الفروع».") +
          "</span>";
        const key = String(cashActiveBranch()) + "|" + list.length + "|" + okN + "|" + badN;
        if (cashState.doneScrollKey !== key) {
          cashState.doneScrollKey = key;
          try { el.scrollIntoView({ block: "center" }); } catch (e) { /* مش مشكلة لو مش مدعوم */ }
        }
        return;
      }

      el.hidden = true;
      el.className = "cash-done-banner";
      el.innerHTML = "";
    }

const cashResultsUI = window.AlfaCashResultsUI.create({
      cashState: cashState,
      cashCodesAll: cashCodesAll,
      cashIsExcluded: cashIsExcluded,
      cashReviewList: (typeof cashReviewListForDay === "function" ? cashReviewListForDay : cashReviewList),
      cashMissingSet: cashMissingSet,
      cashDecision: cashDecision,
      cashIssueRows: cashIssueRows,
      cashRowPushed: cashRowPushed,
      cashByCode: cashByCode,
      cashDisplayCode: cashDisplayCode,
      cashMoney: cashMoney,
      cashDigits: cashDigits,
      cashReportBranchOf: cashReportBranchOf,
      cashSyncPushControls: cashSyncPushControls,
      cashPaintDoneBanner: cashPaintDoneBanner,
      cashBindRowRejectInput: cashBindRowRejectInput,
      cashIsSelected: cashIsSelected,
      escapeHtml: escapeHtml,
      cashReviewCurrent: cashReviewCurrent,
      cashLoadPreview: cashLoadPreview
    });

const cashRenderResults = cashResultsUI.renderResults;

function cashReleasePreview() {
      if (cashState.objectUrl) {
        try { URL.revokeObjectURL(cashState.objectUrl); } catch (e) { /* تجاهل */ }
        cashState.objectUrl = "";
      }
    }

async function cashLoadPreview(fileEntry, force) {
      const box = document.getElementById("cashPreviewBox");
      if (!box || !fileEntry) return;
      const key = String(fileEntry.name || "") + ":" + String(fileEntry.path || "");
      if (!force && cashState.previewKey === key && cashState.objectUrl) return;
      cashState.previewKey = key;
      cashReleasePreview();
      box.innerHTML = '<span class="cash-mini">بفتح الملف…</span>';
      let file = null;
      try {
        file = await fileEntry.handle.getFile();
      } catch (e) {
        box.innerHTML = '<span class="cash-bad">تعذر فتح الملف: ' + escapeHtml((e && e.message) ? e.message : String(e)) + "</span>";
        return;
      }
      if (!file) return;
      /* v167 — النوع من المحتوى: ملف من غير امتداد بيتعرض زي أي صورة */
      const kind = await cashSniffKind(file);
      const isPdf = kind === "pdf";
      const url = URL.createObjectURL(file);
      cashState.objectUrl = url;
      const liveBox = document.getElementById("cashPreviewBox");
      if (!liveBox) return;
      if (isPdf) {
        liveBox.innerHTML = '<iframe src="' + url + '" title="' + escapeHtml(fileEntry.name) + '"></iframe>';
      } else if (kind === "unknown") {
        liveBox.innerHTML = '<span class="cash-bad">مش قادر أتعرّف على نوع الملف من محتواه: ' + escapeHtml(fileEntry.name) + "</span>";
      } else {
        liveBox.innerHTML = '<img alt="' + escapeHtml(fileEntry.name) + '" src="' + url + '">';
      }
    }

const cashReviewUI = window.AlfaCashReviewUI.create({
      cashState: cashState, state: state,
      cashReviewList: cashReviewList, cashReviewCurrent: cashReviewCurrent,
      cashByCode: cashByCode, cashRowOf: cashRowOf,
      cashDecision: cashDecision, cashFileLabel: cashFileLabel,
      cashMoney: cashMoney, cashDisplayCode: cashDisplayCode,
      escapeHtml: escapeHtml, cashLoadPreview: cashLoadPreview
    });

const cashRenderReview = cashReviewUI.renderReview;

function cashRenderReceipt() {
      const body = document.getElementById("cashReceiptBody");
      const counters = document.getElementById("cashReceiptCounters");
      if (!body) return;
      const r = cashState.report;
      if (!r) {
        body.innerHTML = '<tr><td colspan="5" class="cash-empty">لسه مفيش تقرير.</td></tr>';
        if (counters) counters.innerHTML = "";
        return;
      }
      const index = cashReceiptIndex();
      let registered = 0;
      const rows = (r.codes || []).filter(function (c) { return !cashIsExcluded(c); }).map(function (code) {
        const info = cashByCode(code) || {};
        const t = index.get(cashDigits(code)) || null;
        if (t) registered++;
        const statusCell = t
          ? '<span class="badge ' + ((STATUS_LABELS[t.status] || {}).cls || "b-gray") + '">' + escapeHtml(cashReceiptLabel(t)) + "</span>"
          : '<span class="cash-bad">مش مسجل</span>';
        return "<tr>" +
          '<td dir="ltr" style="text-align:center;">' + escapeHtml(cashDisplayCode(code)) + "</td>" +
          "<td>" + escapeHtml(info.name || "") + "</td>" +
          "<td>" + statusCell + "</td>" +
          "<td>" + escapeHtml(t ? (t.receivedByName || "-") : "-") + "</td>" +
          '<td class="cash-mini">' + escapeHtml(t ? (t.createdAtText || "-") : "-") + "</td>" +
          "</tr>";
      });
      const total = rows.length;
      if (counters) {
        counters.innerHTML = "<span>مسجل في البرنامج: " + registered + "</span>" +
          '<span class="cash-bad">مش مسجل: ' + (total - registered) + "</span>";
      }
      body.innerHTML = rows.length ? rows.join("") : '<tr><td colspan="5" class="cash-empty">مفيش أكواد نقدي في التقرير.</td></tr>';
    }

function cashPartsOf(code) {
      const out = { branch: "", branchName: "", year: null, month: null, seq: "" };
      const info = cashByCode(code);
      if (info && info.formatted) {
        const p = String(info.formatted).split("-");
        if (p.length === 4) {
          out.branch = p[0];
          out.year = 2000 + Number(p[1]);
          out.month = Number(p[2]);
          out.seq = p[3];
          out.branchName = info.branchName || "";
          return out;
        }
      }
      const d = cashDigits(code);
      const hit = matchBranchPrefixFromDigits(d);
      const len = hit ? hit.matchedLen : 3;
      out.branch = d.slice(0, len);
      out.branchName = hit ? hit.branch.name : "";
      const period = d.slice(len, len + 4);
      out.year = period.length === 4 ? 2000 + Number(period.slice(0, 2)) : null;
      out.month = period.length === 4 ? Number(period.slice(2)) : null;
      out.seq = d.slice(len + 4);
      return out;
    }

function cashOutcomeOf(code, missingSet) {
      const d = cashDigits(code);
      const dec = cashState.decisions[d];
      if (dec) return dec.state === "ok" ? "correct_cash" : "error";
      if (missingSet[d]) return "missing";
      return "unreviewed";
    }

function cashWritePlan() {
      const plan = { transfers: [], errors: [], reviews: [], flags: [], pushedCount: 0 };
      const r = cashState.report;
      if (!r) return plan;
      const receipt = cashReceiptIndex();
      const missingSet = cashMissingSet();
      const toggle = document.getElementById("cashMissingAsErrors");
      const includeMissing = toggle ? Boolean(toggle.checked) : true;
      const me = getCurrentUser() || {};
      const now = nowIso();

      /* v133 — اللي بيتكتب لشيت أخطاء الفروع أكواد فرع المراجعة بس */
      cashCodes().forEach(function (code) {
        /* v135 — الكود المستثنى مايتكتبش في خطة الكتابة ولا في الداتابيز */
        if (cashIsExcluded(code)) return;
        const d = cashDigits(code);
        const info = cashByCode(code) || {};
        const row = cashRowOf(d) || {};
        const parts = cashPartsOf(d);
        const existing = receipt.get(d) || null;
        const dec = cashDecision(d);
        const outcome = cashOutcomeOf(d, missingSet);
        const base = {
          code: cashDisplayCode(d),
          digits: d,
          branch: parts.branch,
          branchName: parts.branchName,
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          cash: Number(row.cash || 0),
          ajel: Number(row.payer || 0),
          existing: existing
        };

        if (outcome === "correct_cash") {
          if (!existing) {
            plan.transfers.push(Object.assign({}, base, {
              payload: {
                barcode_full: d,
                entry_method: "barcode",
                branch_code: parts.branch || null,
                branch_name: parts.branchName || null,
                code_year: parts.year,
                code_month: parts.month,
                sequence_no: parts.seq || null,
                status: "delivered_to_sorting",
                received_by: me.id || null,
                received_at: now,
                is_archived: false
              }
            }));
          } else if (existing.status !== "delivered_to_sorting") {
            plan.flags.push({
              code: base.code,
              why: "المستند صحيح نقدي، لكن الكود مسجل في البرنامج بحالة «" + cashReceiptLabel(existing) + "» — محتاج قرارك قبل ما حالته تتغير."
            });
          }
        }

        const alreadyPushed = Boolean(cashState.pushed[d]) ||
          Boolean(cashAlreadyInSheet(d, outcome === "error" ? ((dec && dec.reason) || "") : "", outcome === "missing"));
        if (alreadyPushed && (outcome === "error" || outcome === "missing")) {
          plan.pushedCount = (plan.pushedCount || 0) + 1;
        }

        if (outcome === "error" && !alreadyPushed) {
          plan.errors.push(Object.assign({}, base, {
            mistake: (dec && dec.reason) || CASH_REJECTED_FALLBACK_MISTAKE,
            payload: {
              transfer_id: existing ? existing.id : null,
              is_manual_entry: !existing,
              branch_code: parts.branch || null,
              branch: parts.branch || "-",
              acc_n: d,
              patient_name: info.name || null,
              contract: info.contract || info.payer || null,
              mistake: (dec && dec.reason) || CASH_REJECTED_FALLBACK_MISTAKE,
              notes: null,
              code_year: parts.year,
              code_month: parts.month,
              is_resolved: false,
              created_by: me.id || null,
              created_at: now,
              is_archived: false
            }
          }));
          if (existing && existing.status === "delivered_to_sorting") {
            plan.flags.push({
              code: base.code,
              why: "الكود مستلم صحيح في البرنامج، والمستند مرفوض — الخطأ هيتسجل عليه، وحالته مش هتتغير من غير قرارك."
            });
          }
        }

        if (outcome === "missing" && includeMissing && !alreadyPushed) {
          plan.errors.push(Object.assign({}, base, {
            mistake: CASH_MISSING_MISTAKE,
            missing: true,
            payload: {
              transfer_id: existing ? existing.id : null,
              is_manual_entry: !existing,
              branch_code: parts.branch || null,
              branch: parts.branch || "-",
              acc_n: d,
              patient_name: info.name || null,
              contract: info.contract || info.payer || null,
              mistake: CASH_MISSING_MISTAKE,
              error_catalog_id: (lookupIds.mistakes && lookupIds.mistakes[CASH_MISSING_MISTAKE]) || null,
              notes: null,
              code_year: parts.year,
              code_month: parts.month,
              is_resolved: false,
              created_by: me.id || null,
              created_at: now,
              is_archived: false
            }
          }));
        }

        if (outcome !== "unreviewed") {
          plan.reviews.push(Object.assign({}, base, {
            outcome: outcome,
            reason: outcome === "error" ? ((dec && dec.reason) || "") : "",
            payload: {
              batch_id: cashState.batchId || null,
              report_file: cashState.fileName || null,
              report_from: (r.dateFrom && r.dateFrom.iso) || null,
              report_to: (r.dateTo && r.dateTo.iso) || null,
              branch_code: parts.branch || null,
              branch_name: parts.branchName || (r.branch || null),
              acc_n: d,
              barcode_full: cashDisplayCode(d),
              patient_name: info.name || null,
              payer_name: info.payer || null,
              contract: info.contract || null,
              outcome: outcome,
              reason: outcome === "error" ? ((dec && dec.reason) || null) : null,
              transfer_id: existing ? existing.id : null,
              reviewed_by: me.id || null,
              reviewed_by_name: me.fullName || null,
              reviewed_at: now
            }
          }));
        }
      });
      /* أكواد الآجل اللي المراجع قرر يضيفها في الأخطاء من شاشة الاستلام */
      Object.keys(cashState.ajelDecisions || {}).forEach(function (code) {
        if (cashState.ajelDecisions[code] !== "error") return;
        /* v161 — نفس الحد: خطة الفرع المفتوح بس */
        const activeBr = String(cashActiveBranch() || "");
        const codeBr = String(cashAjelBranchOf(code) || "");
        if (activeBr && codeBr && codeBr !== activeBr) return;
        const info = cashAjelInfo(code, activeBr);
        if (!info) return;
        const parts = { branch: cashDigits(code).slice(0, 3), branchName: "" };
        const hit = matchBranchPrefixFromDigits(cashDigits(code));
        if (hit) { parts.branch = String(hit.branch.code); parts.branchName = hit.branch.name; }
        plan.errors.push({
          code: info.display || code,
          digits: code,
          branch: parts.branch,
          branchName: parts.branchName,
          name: info.name,
          payer: info.payer,
          contract: info.contract,
          cash: 0,
          ajel: info.amount,
          existing: null,
          mistake: CASH_AJEL_MISTAKE,
          payload: {
            transfer_id: null,
            is_manual_entry: true,
            branch_code: parts.branch || null,
            branch: parts.branch || "-",
            acc_n: cashDigits(code),
            patient_name: info.name || null,
            contract: info.contract || info.payer || null,
            mistake: CASH_AJEL_MISTAKE,
            error_catalog_id: (lookupIds.mistakes && lookupIds.mistakes[CASH_AJEL_MISTAKE]) || null,
            notes: null,
            code_year: null,
            code_month: null,
            is_resolved: false,
            created_by: me.id || null,
            created_at: now,
            is_archived: false
          }
        });
      });

      return plan;
    }

function cashRenderPlan() {
      const box = document.getElementById("cashPlanBody");
      const counters = document.getElementById("cashPlanCounters");
      if (!box) return;
      const plan = cashWritePlan();
      cashState.plan = plan;
      if (counters) {
        counters.innerHTML = "<span>استلام: " + plan.transfers.length + "</span>" +
          '<span class="cash-bad">أخطاء: ' + plan.errors.length + "</span>" +
          "<span>سجل المراجعة: " + plan.reviews.length + "</span>" +
          (plan.flags.length ? '<span class="cash-miss">محتاج قرارك: ' + plan.flags.length + "</span>" : "");
      }
      const r = cashState.report;
      if (!r) { box.innerHTML = '<div class="cash-empty">لسه مفيش تقرير.</div>'; return; }

      function table(title, head, rows, emptyText) {
        let html = '<div class="card-title" style="margin-top:14px;"><span>' + escapeHtml(title) + "</span><span class=\"pill\">" + rows.length + "</span></div>";
        html += '<div class="table-wrap"><table><thead><tr>' + head.map(function (h) {
          return "<th>" + escapeHtml(h) + "</th>";
        }).join("") + "</tr></thead><tbody>";
        html += rows.length
          ? rows.map(function (cells) {
            return "<tr>" + cells.map(function (c, i) {
              return i === 0 ? '<td dir="ltr" style="text-align:center;">' + escapeHtml(c) + "</td>" : "<td>" + escapeHtml(c) + "</td>";
            }).join("") + "</tr>";
          }).join("")
          : '<tr><td colspan="' + head.length + '" class="cash-empty">' + escapeHtml(emptyText) + "</td></tr>";
        html += "</tbody></table></div>";
        return html;
      }

      let html = "";
      html += table("استلام جديد في جدول transfers (status = delivered_to_sorting)",
        ["الكود", "الفرع", "الاسم", "الشركة"],
        plan.transfers.map(function (x) { return [x.code, x.branch, x.name, x.payer]; }),
        "مفيش استلام جديد — كل كود صحيح مسجل بالفعل أو لسه ما اتقررش.");

      html += table("سطور في شيت الأخطاء (transfer_errors)",
        ["الكود", "الفرع", "الاسم", "نوع الخطأ"],
        plan.errors.map(function (x) { return [x.code, x.branch, x.name, x.mistake]; }),
        "مفيش أخطاء ولا نواقص داخلة الشيت.");

      html += table("سجل مراجعة النقدي (cash_doc_reviews) — بعد تشغيل ملف SQL",
        ["الكود", "الفرع", "الاسم", "النتيجة", "السبب"],
        plan.reviews.map(function (x) {
          const label = x.outcome === "correct_cash" ? "مستند صحيح نقدي" : (x.outcome === "error" ? "مرفوض" : "نقدي بدون مستند");
          return [x.code, x.branch, x.name, label, x.reason || ""];
        }),
        "مفيش سطور مراجعة — ابدأ المراجعة الأول.");

      if (plan.flags.length) {
        html += '<div class="cash-warn-box"><b>محتاج قرارك قبل أي كتابة (' + plan.flags.length + "):</b><br>" +
          plan.flags.map(function (f) { return escapeHtml(f.code + " — " + f.why); }).join("<br>") + "</div>";
      }
      if (plan.pushedCount) {
        html += '<p class="cash-note" style="margin-top:10px;">' + plan.pushedCount + ' سطر اتضاف خلاص لشيت أخطاء الفروع، فمش داخل المعاينة تاني.</p>';
      }
      html += '<p class="cash-note" style="margin-top:10px;">سجل المراجعة محتاج ملف الـ SQL يتشغل الأول. لحد ساعتها المعاينة دي بتقرا البيانات المحمّلة في الصفحة بس، ومفيش أي كتابة.</p>';
      box.innerHTML = html;
    }

async function cashCopyRich(html, plain, btn, okText) {
      let ok = false;
      if (navigator.clipboard && window.ClipboardItem) {
        try {
          await navigator.clipboard.write([new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([plain], { type: "text/plain" })
          })]);
          ok = true;
        } catch (e) { ok = false; }
      }
      if (!ok) {
        try {
          await navigator.clipboard.writeText(plain);
          ok = true;
        } catch (e) { ok = false; }
      }
      if (btn) {
        const old = btn.textContent;
        btn.textContent = ok ? (okText || "✅ تم النسخ") : "⚠️ فشل النسخ — انسخ من الشاشة";
        setTimeout(function () { btn.textContent = old; }, 2200);
      }
      return ok;
    }

  /* v264 — سطر خطأ «آجل بدون تحويل» لكود واحد، بفرعه هو.
     قبل كده السطر كان بيتبني جوه خطة الفرع المفتوح بس، فكود فرع تاني
     كان بيتسجل قراره من غير ما يتحوّل سطر في أخطاء الفروع. */
  function cashAjelIssueRow(code) {
    const digits = cashDigits(code);
    if (!digits) return null;
    const ownBranch = String(cashAjelBranchOf(code) || "");
    const info = cashAjelInfo(code, ownBranch || String(cashActiveBranch() || ""));
    if (!info) return null;
    let branch = ownBranch || digits.slice(0, 3);
    try {
      const hit = (typeof matchBranchPrefixFromDigits === "function") ? matchBranchPrefixFromDigits(digits) : null;
      if (hit && hit.branch) branch = String(hit.branch.code);
    } catch (e) {}
    return {
      digits: digits,
      branch: branch,
      code: info.display || code,
      name: info.name || "",
      payer: info.payer || "",
      contract: info.contract || "",
      note: CASH_AJEL_NOTE,
      ajel: true
    };
  }

  /* الأسماء اللي بره الملف بينادي عليها */
  root.cashMoney = cashMoney;
  root.cashFact = cashFact;
  root.cashRenderReport = cashRenderReport;
  root.cashPaintStatus = cashPaintStatus;
  root.cashSetStatus = cashSetStatus;
  root.cashRenderFolder = cashRenderFolder;
  root.cashIssueRows = cashIssueRows;
  root.cashAjelIssueRow = cashAjelIssueRow;
  root.cashPaintDoneBanner = cashPaintDoneBanner;
  root.cashResultsUI = cashResultsUI;
  root.cashRenderResults = cashRenderResults;
  root.cashReleasePreview = cashReleasePreview;
  root.cashLoadPreview = cashLoadPreview;
  root.cashReviewUI = cashReviewUI;
  root.cashRenderReview = cashRenderReview;
  root.cashRenderReceipt = cashRenderReceipt;
  root.cashPartsOf = cashPartsOf;
  root.cashOutcomeOf = cashOutcomeOf;
  root.cashWritePlan = cashWritePlan;
  root.cashRenderPlan = cashRenderPlan;
  root.cashCopyRich = cashCopyRich;
})(window);
