/* ===== v238 — ترقيم القوايم الطويلة =====
   الصفحة ٢٠ صف افتراضيًا، والمستخدم بيختار ٢٠/٥٠/١٠٠. الترتيب بيحصل
   على الصفوف المحمّلة في الذاكرة (اللي أصلها محدودة بالنطاق)، والغرض
   إن الشاشة تعرض جزء صغير والتحميل يفضل خفيف. */
(function (root) {
  'use strict';
  const SIZES = [20, 50, 100];
  let size = 20;
  const pages = Object.create(null);

  function setSize(v) {
    const n = Number(v);
    if (SIZES.indexOf(n) === -1 || n === size) return size;
    size = n;
    Object.keys(pages).forEach(function (k) { pages[k] = 0; });
    return size;
  }
  function sizeNow() { return size; }
  function pageOf(key) { return pages[key] || 0; }
  function setPage(key, p) {
    const total = pages[key + ":total"] || 0;
    const max = Math.max(0, Math.ceil(total / size) - 1);
    pages[key] = Math.max(0, Math.min(Number(p) || 0, max));
  }

  function slice(key, rows) {
    const list = Array.isArray(rows) ? rows : [];
    pages[key + ":total"] = list.length;
    const total = list.length;
    const count = Math.max(1, Math.ceil(total / size));
    if ((pages[key] || 0) > count - 1) pages[key] = count - 1;
    const page = pages[key] || 0;
    return { rows: list.slice(page * size, page * size + size), total: total, page: page, pages: count };
  }

  function html(key, info) {
    const sel = '<label class="report-page-size">في الصفحة <select data-onchange="alfaPagerSize(this.value)">'
      + SIZES.map(function (n) { return '<option value="' + n + '"' + (n === size ? " selected" : "") + ">" + n + "</option>"; }).join("")
      + "</select></label>";
    const nav = info.pages > 1
      ? '<button type="button" class="btn-light" data-onclick="alfaPagerGo(\'' + key + '\', -1)"' + (info.page <= 0 ? " disabled" : "") + ">السابق</button>"
        + "<span>صفحة " + (info.page + 1).toLocaleString("en-US") + " من " + info.pages.toLocaleString("en-US") + "</span>"
        + '<button type="button" class="btn-light" data-onclick="alfaPagerGo(\'' + key + '\', 1)"' + (info.page >= info.pages - 1 ? " disabled" : "") + ">الصفحة اللي بعدها</button>"
      : "<span>صفحة 1 من 1</span>";
    const count = info.total ? ('<span>' + info.total.toLocaleString("en-US") + " سطر</span>") : "";
    return '<div class="alfa-pager">' + sel + nav + count + "</div>";
  }

  /* بتحط شريط الصفحات بعد الجدول اللي فيه الـtbody */
  function mount(key, tbodyEl, info) {
    if (!tbodyEl) return null;
    const wrap = tbodyEl.closest ? tbodyEl.closest(".table-wrap") : null;
    const host = wrap && wrap.parentNode ? wrap.parentNode : null;
    if (!host) return null;
    let el = document.getElementById("alfaPager-" + key);
    if (!el) {
      el = document.createElement("div");
      el.id = "alfaPager-" + key;
      host.insertBefore(el, wrap.nextSibling);
    }
    el.innerHTML = html(key, info);
    return el;
  }

  root.AlfaPager = Object.freeze({
    sizes: SIZES,
    size: sizeNow,
    setSize: setSize,
    pageOf: pageOf,
    setPage: setPage,
    slice: slice,
    html: html,
    mount: mount
  });

  root.alfaPagerSize = function (v) {
    setSize(v);
    if (typeof root.renderAll === "function") root.renderAll();
  };
  root.alfaPagerGo = function (key, delta) {
    setPage(key, pageOf(key) + Number(delta || 0));
    if (typeof root.renderAll === "function") root.renderAll();
  };
})(window);
