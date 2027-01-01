/* ===== v216 — صلاحيات الأدمن وتبويبات لوحة الإدارة =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 692–844 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل reports. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('admin-perms.js', 'reports');

    let lastActiveAdminTab = null;

    function applyAdminTabAccess() {
      const tabs = Array.prototype.slice.call(document.querySelectorAll("[data-admintab]"));
      const panels = Array.prototype.slice.call(document.querySelectorAll(".adm-panel"));
      let firstVisible = null;
      tabs.forEach(function (btn) {
        const check = ADMIN_TAB_PERMS[btn.dataset.admintab];
        const allowed = check ? Boolean(check()) : true;
        btn.style.display = allowed ? "" : "none";
        if (allowed && !firstVisible) firstVisible = btn;
      });
      let active = tabs.find(function (b) { return b.classList.contains("active") && b.style.display !== "none"; });
      if (!active && firstVisible) {
        tabs.forEach(function (b) { b.classList.remove("active"); });
        firstVisible.classList.add("active");
        active = firstVisible;
      }
      if (active) {
        panels.forEach(function (p) { p.style.display = p.id === active.dataset.admintab ? "block" : "none"; });
      } else {
        panels.forEach(function (p) { p.style.display = "none"; });
      }
      const note = document.getElementById("admNoAccess");
      if (note) note.style.display = firstVisible ? "none" : "block";

      /* v28: قراءة إحصائيات المساحة عند فتح تبويب المساحة فقط، وليس مع كل رسم */
      const activeId = active ? active.dataset.admintab : null;
      if (activeId !== lastActiveAdminTab) {
        lastActiveAdminTab = activeId;
        if (activeId === "adm_storage") loadStorageStats();
      }
    }

    /* v263 — قايمة الأدوار في نافذة «إضافة مستخدم» بتتقرا من جدول roles نفسه،
       فأي دور جديد في القاعدة (زي «مستلم الفروع») بيظهر من غير تعديل في الصفحة،
       وأي دور اتشال من القاعدة بيختفي منها. */
    function syncRoleOptions() {
      const sel = document.getElementById("newUserRole");
      if (!sel) return;
      const rows = Array.isArray(window.roleCatalog) ? window.roleCatalog : [];
      if (!rows.length) return;
      const current = sel.value;
      sel.innerHTML = rows.map(function (r) {
        return '<option value="' + escapeHtml(r.role_key) + '">' +
          escapeHtml(r.role_name_ar || r.role_key) + '</option>';
      }).join("");
      if (current && rows.some(function (r) { return String(r.role_key) === String(current); })) {
        sel.value = current;
      }
    }

    function renderAdminPanels() {
      if (!hasPerm("screen.admin_panel")) return;
      syncRoleOptions();
      applyAdminTabAccess();
      /* تبويب «الأدوار والصلاحيات» بيرسم نفسه من js/screens/14-roles-permissions.js.
         لو الملف مش محمّل (نسخة قديمة من الصفحة) بنكمل عادي. */
      try { if (typeof root.renderRolesPermissions === "function") root.renderRolesPermissions(); } catch (e) { console.warn("roles screen render", e); }

      document.getElementById("cfgAppTitle").value = state.ui.appTitle;
      document.getElementById("cfgCompanyName").value = state.ui.companyName;
      document.getElementById("cfgPrimaryColor").value = state.ui.primaryColor;
      document.getElementById("cfgBannerActive").value = String(Boolean(state.ui.bannerActive));
      document.getElementById("cfgBannerText").value = state.ui.bannerText || "";

      document.getElementById("navConfigTableBody").innerHTML = state.ui.nav
        .map(
          (n, idx) => `
            <tr>
              <td style="white-space:nowrap;">
                <button type="button" class="btn-light" style="padding:3px 8px; font-size:12px;" title="تحريك لأعلى" ${idx === 0 ? "disabled" : ""} data-onclick="moveNavRow(${idx}, -1)">▲</button>
                <button type="button" class="btn-light" style="padding:3px 8px; font-size:12px;" title="تحريك لأسفل" ${idx === state.ui.nav.length - 1 ? "disabled" : ""} data-onclick="moveNavRow(${idx}, 1)">▼</button>
              </td>
              <td>${escapeHtml(n.key)}</td>
              <td><input type="text" id="navLabel_${idx}" value="${escapeHtml(n.label)}" style="padding:5px 8px;" /></td>
              <td>
                <select id="navVis_${idx}" style="padding:5px 8px;">
                  <option value="true" ${n.visible ? "selected" : ""}>ظاهر</option>
                  <option value="false" ${!n.visible ? "selected" : ""}>مخفي</option>
                </select>
              </td>
              <td><button type="button" class="btn-primary" style="padding:4px 10px; font-size:11px;" data-onclick="saveNavRow(${idx})">حفظ</button></td>
            </tr>
          `
        )
        .join("");

      document.getElementById("usersTableBody").innerHTML = state.users
        .map((u) => {
          const userPerms = Array.isArray(u.permissions) ? u.permissions : [];
          const permCount = userPerms.includes("*") ? ALL_PERMS.length : ALL_PERMS.filter((p) => userPerms.includes(p.key)).length;
          return `
            <tr>
              <td><strong>${escapeHtml(u.fullName)}</strong></td>
              <td>${escapeHtml(ROLE_LABELS[u.role] || u.role)}</td>
              <td><span class="badge ${u.active ? "b-green" : "b-red"}">${u.active ? "نشط" : "معطل"}</span></td>
              <td>
                <span class="badge b-blue">${permCount} / ${ALL_PERMS.length}</span>
                <span class="badge ${scopeOfUser(u) === "own" ? "b-amber" : "b-gray"}" style="margin-right:4px;">${scopeOfUser(u) === "own" ? "بياناته فقط" : "كل البيانات"}</span>
              </td>
              <td><button type="button" class="btn-primary" style="padding:4px 10px; font-size:11px;" data-onclick="openUserPermsModal('${escapeHtml(u.id)}')">تعديل الصلاحيات</button></td>
              <td><button type="button" class="btn-light" style="padding:4px 10px; font-size:11px;" data-onclick="openResetPasswordModal('${escapeHtml(u.id)}')">تصفير كلمة المرور</button></td>
              <td><button type="button" class="btn-light" style="padding:4px 10px; font-size:11px;" data-onclick="toggleUserActive('${escapeHtml(u.id)}')">${u.active ? "تعطيل" : "تفعيل"}</button></td>
            </tr>
          `;
        })
        .join("");

      const monSel = document.getElementById("monitorUserFilter");
      monSel.innerHTML = `<option value="">كل المستخدمين</option>` + state.users.map((u) => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.fullName)}</option>`).join("");

      const codeFilter = (document.getElementById("monitorCodeFilter").value || "").trim().toLowerCase();
      /* v88 — سجل النشاط بقى يعرض سطور السجل الحقيقي بس.
         حركات الكود (دورة حياة الكود) بتتسجل في «تاريخ الكود» ومابتتكررش هنا،
         فاتشال الدمج واتشال كمان فلتر إخفاء التكرار اللي كان موجود عشان الدمج ده.
         مفيش أي سطر مخزّن بيتشال أو بيتغيّر: ده عرض بس.
         v89 — وكل واحد بيشوف حركاته هو بس، حتى الأدمن والمشرف. فلتر المستخدم
         بقى مالوش لازمة فالخانة بتتخفي؛ التقارير لسه بتشوف كل حاجة. */
      const auditAll = scopeChoice("audit") === "all";
      const meId = String(getCurrentUser().id || "");
      const meName = String(getCurrentUser().fullName || "");
      /* سطور قديمة اتكتبت قبل ما actor_id يتسجل: بنطابقها بالاسم، وبس لو الاسم
         مش مشترك بين أكتر من مستخدم — عشان ما تظهرش حركة حد لحد تاني بالغلط. */
      const meNameUnique = Boolean(meName) &&
        state.users.filter((u) => String(u.fullName || "") === meName).length === 1;
      const logs = state.auditLogs
        .map(l => ({...l, sortTime: Date.parse(l.createdAt || 0) || 0, source: "audit"}))
        .filter(l => (auditAll || (Boolean(meId) && (String(l.actorId || "") === meId ||
           (!l.actorId && meNameUnique && l.actorName === meName)))) &&
           (!codeFilter || (l.barcode || "").toLowerCase().includes(codeFilter)))
        .sort((a,b) => b.sortTime - a.sortTime || (b.at || "").localeCompare(a.at || ""));
      document.getElementById("monitorTableBody").innerHTML =
        logs
          .slice(0, 100)
          .map(
            (l) => `
              <tr>
                <td>${escapeHtml(l.at)}</td>
                <td><strong>${escapeHtml(l.actorName)}</strong></td>
                <td>${escapeHtml(l.actorRole)}</td>
                <td>${escapeHtml(l.screen)}</td>
                <td>${escapeHtml(l.actionTitle)}</td>
                <td>${escapeHtml(l.barcode)}</td>
                <td>${escapeHtml(l.branchName)}</td>
              </tr>
            `
          )
          .join("") || `<tr><td colspan="7" style="text-align:center; color: var(--muted);">لا توجد حركات مسجلة</td></tr>`;

      renderArchiveTable();
    }

    /* v233 — رسم جدول الأرشيف لوحده عشان يتختبر ويتنادى من مكانه */
    function renderArchiveTable() {
  document.getElementById("archiveTableBody").innerHTML =
    state.archivedItems
      .map(
        (a, idx) => `
          <tr>
            <td style="text-align:center;">${archiveCanDelete(a) ? `<input type="checkbox" data-onchange="archiveTogglePick(this)" data-archive-key="${escapeHtml(archiveKeyOf(a))}" aria-label="تحديد ${escapeHtml(a.ref)}" ${archiveIsPicked(archiveKeyOf(a)) ? "checked" : ""} />` : ""}</td>
            <td>${escapeHtml(a.kind)}</td>
            <td><strong>${escapeHtml(a.ref)}</strong>${(a.withRows || a.note) ? `<div style="font-size:11px;color:var(--muted);margin-top:2px;">${escapeHtml(a.withRows || a.note)}</div>` : ""}</td>
            <td>${escapeHtml(a.reason)}</td>
            <td>${escapeHtml(a.by)}</td>
            <td>${escapeHtml(a.at)}</td>
            <td><div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;"><button type="button" class="btn-accent" style="padding:4px 8px;font-size:11px;" data-onclick="restoreArchived(${idx})" ${(!a.orphan && canRestoreArchived(a)) ? "" : "disabled"}>إخراج من الأرشيف</button>${archiveCanDelete(a) ? `<button type="button" class="btn-danger" style="padding:4px 8px;font-size:11px;" data-onclick="deleteArchived(${idx})">حذف</button>` : ""}</div></td>
          </tr>
        `
      )
      .join("") || `<tr><td colspan="7" style="text-align:center; color: var(--muted);">الأرشيف فارغ</td></tr>`;
  /* v233 — تزامن عمود التحديد وزر «حذف المحدد» مع القايمة المعروضة */
  try { if (typeof archiveSyncPickBar === "function") archiveSyncPickBar(); } catch (e) {}
    }

    let permsModalUserId = null;

    function canManagePermissions() {
      /* الكتابة في user_permission_overrides تتطلب admin.manage_roles و is_active_admin() معًا */
      return isActiveAdmin() && hasPerm("admin.manage_roles");
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.applyAdminTabAccess = applyAdminTabAccess;
  root.renderAdminPanels = renderAdminPanels;
  root.renderArchiveTable = renderArchiveTable;
  root.permsModalUserId = permsModalUserId;
  root.canManagePermissions = canManagePermissions;
  /* record-identity.js بتصفّر التبويب عند الخروج: لازم getter/setter مش نسخة. */
  Object.defineProperty(root, 'lastActiveAdminTab', { get: function () { return lastActiveAdminTab; }, set: function (v) { lastActiveAdminTab = v; }, configurable: true });
})(window);
