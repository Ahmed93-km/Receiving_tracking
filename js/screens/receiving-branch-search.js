/* ===== v216 — «الفرع اللي بتستلم منه» (بحث الفرع) في شاشة الاستلام =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 12066–12276 قبل النقل)،
   من غير أي تغيير في المنطق. القسم ده بيلف نفسه بنفسه: بيربط مستمعينه
   جوه، وبيغلّف renderAjelPanel عشان خانة البحث تتبع الفرع بعد كل رسم.
   عشان كده الملف بيتحمّل بعد js/core/05-main-app.js (مش قبله).
   مداخل التنفيذ ملفوفة بحارس js/core/error-boundary.js، والشاشة receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('receiving-branch-search.js', 'receiving', function () {
    var el = document.getElementById('ajelBranchSearch');
    return { typed: el ? String(el.value || '').slice(0, 20) : '' };
  });

    /* ============================================================
       v108 — «الفرع اللي بتستلم منه» بقى بحث:
       تكتب كود الفرع أو جزء من اسمه، القايمة بتضيق وانت بتكتب،
       والاختيار من القايمة بس. النص الحر مش بيتقبل: لو مش اختار
       من القايمة بيرجع لآخر فرع متأكد. الأسهم بتنقّل، Enter بيختار،
       Esc بيقفل وبيرجع، والكتابة بعد الاختيار بتفلتر من جديد.
       القايمة الأصلية (ajelBranchSel) بتفضل مخفية وكل الكود القديم
       بيقرا قيمتها زي ما هو.
       ============================================================ */
    var cashBranchCombo = { open: false, items: [], active: -1 };

    function cashBranchComboEls() {
      return {
        input: document.getElementById("ajelBranchSearch"),
        list: document.getElementById("ajelBranchList"),
        msg: document.getElementById("ajelBranchMsg"),
        combo: document.getElementById("ajelBranchCombo"),
        native: document.getElementById("ajelBranchSel")
      };
    }

    function cashBranchAll() {
      return Array.isArray(BRANCHES) ? BRANCHES.slice() : [];
    }

    function cashBranchLabelOf(b) {
      return b ? (formatBranch3(b.code) + " - " + b.name) : "";
    }

    function cashBranchNorm(s) {
      return String(s == null ? "" : s).replace(/\s+/g, " ").trim().toLowerCase();
    }

    function cashBranchFind(code) {
      var c = String(code == null ? "" : code);
      var list = cashBranchAll();
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].code) === c) return list[i];
      }
      return null;
    }

    function cashBranchFiltered(query) {
      var t = cashBranchNorm(query);
      var digits = t.replace(/[^\d]/g, "");
      var list = cashBranchAll();
      if (!t) return list;
      return list.filter(function (b) {
        var code = String(formatBranch3(b.code));
        if (cashBranchNorm(b.name).indexOf(t) !== -1) return true;
        if (digits && code.indexOf(digits) !== -1) return true;
        return false;
      });
    }

    function cashBranchExact(text) {
      var t = cashBranchNorm(text);
      if (!t) return null;
      var onlyDigits = t.replace(/\s/g, "");
      var list = cashBranchAll();
      for (var i = 0; i < list.length; i++) {
        if (cashBranchNorm(cashBranchLabelOf(list[i])) === t) return list[i];
        if (String(formatBranch3(list[i].code)) === onlyDigits) return list[i];
      }
      return null;
    }

    /* النص بيرجع لآخر فرع متأكد — النص الحر مش بيتسجل */
    function cashBranchSyncInput() {
      var els = cashBranchComboEls();
      if (!els.input) return;
      var b = cashBranchFind(cashState.ajelBranch);
      els.input.value = cashBranchLabelOf(b);
      els.input.setAttribute("aria-invalid", "false");
    }

    function cashBranchHighlight() {
      var els = cashBranchComboEls();
      if (!els.list) return;
      var nodes = els.list.querySelectorAll("li[data-code]");
      Array.prototype.forEach.call(nodes, function (li, i) {
        if (i === cashBranchCombo.active) {
          li.classList.add("is-active");
          try { li.scrollIntoView({ block: "nearest" }); } catch (e) {}
        } else {
          li.classList.remove("is-active");
        }
      });
    }

    function cashBranchOpenList() {
      var els = cashBranchComboEls();
      if (!els.input || !els.list) return;
      var items = cashBranchFiltered(els.input.value);
      cashBranchCombo.items = items;
      cashBranchCombo.open = true;
      cashBranchCombo.active = items.length ? 0 : -1;
      els.list.innerHTML = items.map(function (b, i) {
        var code = String(formatBranch3(b.code));
        var selected = code === String(cashState.ajelBranch || "");
        return '<li role="option" id="ajelBranchOpt-' + i + '" data-code="' + escapeHtml(code) + '" data-idx="' + i + '"' +
          ' aria-selected="' + (selected ? "true" : "false") + '">' +
          "<span>" + escapeHtml(b.name) + "</span>" +
          '<span class="ajel-opt-code" dir="ltr">' + escapeHtml(code) + "</span></li>";
      }).join("");
      els.list.hidden = items.length === 0;
      els.input.setAttribute("aria-expanded", items.length ? "true" : "false");
      if (els.msg) {
        els.msg.hidden = items.length > 0;
        els.msg.textContent = items.length ? "" : "مفيش فرع بالكود أو الاسم ده — جرّب جزء تاني.";
      }
      cashBranchHighlight();
    }

    function cashBranchCloseList() {
      var els = cashBranchComboEls();
      cashBranchCombo.open = false;
      cashBranchCombo.items = [];
      cashBranchCombo.active = -1;
      if (els.list) els.list.hidden = true;
      if (els.msg) { els.msg.hidden = true; els.msg.textContent = ""; }
      if (els.input) els.input.setAttribute("aria-expanded", "false");
    }

    /* الاختيار: بيتحفظ في القايمة الأصلية وبيمشي على نفس مسار تغيير الفرع القديم */
    function cashBranchPick(code) {
      var b = cashBranchFind(code);
      if (!b) return;
      cashBranchCloseList();
      var els = cashBranchComboEls();
      if (els.input) {
        els.input.value = cashBranchLabelOf(b);
        els.input.setAttribute("aria-invalid", "false");
      }
      cashSetAjelBranch(String(b.code));
    }

    function cashBranchCancel() {
      cashBranchCloseList();
      cashBranchSyncInput();
    }

    function bindBranchCombo() {
      var els = cashBranchComboEls();
      if (!els.input || !els.list) return;
      if (els.input.dataset.branchComboBound === "1") return;
      els.input.dataset.branchComboBound = "1";

      els.input.addEventListener("input", guard(function () {
        cashBranchOpenList();
      }));

      els.input.addEventListener("keydown", guard(function (e) {
        var key = e.key;
        if (key === "ArrowDown" || key === "ArrowUp") {
          e.preventDefault();
          if (!cashBranchCombo.open) { cashBranchOpenList(); return; }
          var n = cashBranchCombo.items.length;
          if (!n) return;
          var step = key === "ArrowDown" ? 1 : -1;
          cashBranchCombo.active = (cashBranchCombo.active + step + n) % n;
          cashBranchHighlight();
          return;
        }
        if (key === "Enter") {
          if (cashBranchCombo.open && cashBranchCombo.active >= 0 && cashBranchCombo.items[cashBranchCombo.active]) {
            e.preventDefault();
            cashBranchPick(cashBranchCombo.items[cashBranchCombo.active].code);
            return;
          }
          var exact = cashBranchExact(els.input.value);
          if (exact) { e.preventDefault(); cashBranchPick(exact.code); }
          return;
        }
        if (key === "Escape") {
          if (cashBranchCombo.open || cashBranchCombo.items.length) { e.preventDefault(); }
          cashBranchCancel();
          return;
        }
        if (key === "Tab") {
          cashBranchCancel();
          return;
        }
      }));

      els.input.addEventListener("blur", guard(function () {
        cashBranchCancel();
      }));

      /* mousedown بيتنفذ قبل البلور، فالفوكس بيفضل في الخانة والاختيار بيلحق */
      els.list.addEventListener("mousedown", guard(function (e) { e.preventDefault(); }));
      els.list.addEventListener("click", guard(function (e) {
        var li = e.target && e.target.closest ? e.target.closest("li[data-code]") : null;
        if (li) cashBranchPick(li.getAttribute("data-code"));
      }));

      document.addEventListener("mousedown", guard(function (e) {
        var combo = document.getElementById("ajelBranchCombo");
        if (combo && e.target && !combo.contains(e.target)) cashBranchCloseList();
      }));

      cashBranchSyncInput();
    }

    /* بعد كل رسم للشريط: لو الفرع اتغير من مكان تاني، الخانة تتبعه */
    /* v244 — بقت قائمة منسدلة عادية فيها فروع التقرير بس: خانة البحث وقايمتها
       بيتخبوا، والـselect الأصلي (ajelBranchSel) بيظهر ويشتغل بمستمع الـchange
       اللي متسجل عليه أصلًا في cash-push-errors.js. */
    function cashBranchUseDropdown() {
      var els = cashBranchComboEls();
      if (els.combo && els.combo.style.display !== "none") els.combo.style.display = "none";
      if (els.msg && !els.msg.hidden) els.msg.hidden = true;
      var sel = els.native;
      if (!sel || sel.__cashDropdown) return;
      sel.__cashDropdown = true;
      sel.classList.remove("ajel-combo-native");
      sel.style.display = "";
      sel.style.width = "100%";
      sel.style.padding = "8px 10px";
      sel.style.borderRadius = "8px";
      sel.style.border = "1px solid rgba(255,255,255,.18)";
      sel.style.background = "rgba(255,255,255,.06)";
      sel.style.color = "inherit";
      sel.style.font = "inherit";
      sel.removeAttribute("tabindex");
      sel.removeAttribute("aria-hidden");
      /* الوضع الليلي: قايمة الاختيار نفسها بتطلع فاتحة والنص بيبقى باهت */
      if (!document.getElementById("cashAjelDropStyle")) {
        const st = document.createElement("style");
        st.id = "cashAjelDropStyle";
        st.textContent = "body.dark-mode #ajelBranchSel{color-scheme:dark;}" +
          "body.dark-mode #ajelBranchSel option,body.dark-mode #ajelBranchSel optgroup{background:#131c2e;color:#e8eefb;}";
        document.head.appendChild(st);
      }
    }

    var cashRenderAjelPanelBase = renderAjelPanel;
    renderAjelPanel = function () {
      cashRenderAjelPanelBase();
      cashBranchUseDropdown();
      var els = cashBranchComboEls();
      if (els.input && document.activeElement !== els.input) cashBranchSyncInput();
    };
  /* الأسماء اللي بره الملف بينادي عليها: bindCashReviewEvents في
     js/cash/cash-push-errors.js بينادي bindBranchCombo، و05-main-app.js
     بينادي cashBranchPick. */
  root.bindBranchCombo = bindBranchCombo;
  root.cashBranchPick = cashBranchPick;
})(window);
