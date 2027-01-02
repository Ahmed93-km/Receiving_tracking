/* ===== 14-roles-permissions.js — شاشة «الأدوار والصلاحيات» =====
   تبويب جديد جوه لوحة الأدمن، فوق نفس الجداول اللي البرنامج شغال بيها:
   roles / role_permissions / permissions / user_permission_overrides.

   • الأدوار: قايمة الأدوار بعدد المستخدمين وعدد الصلاحيات، إضافة دور باسم
     عربي حر (والمفتاح الإنجليزي بيتولّد في القاعدة)، تعديل صلاحيات أي دور،
     وإعادة تسميته أو حذفه (الحذف بيترفض لو عليه مستخدمين).
   • المستخدمون: دور كل مستخدم من نفس القايمة، وصلاحيات خاصة لمستخدم بعينه
     (مسموح دائمًا / ممنوع دائمًا) من غير ما يتغير دوره.

   كل كتابة بتمر بدالة في القاعدة (alfa_role_create / alfa_role_set_permissions /
   alfa_user_set_role / alfa_user_save_overrides / alfa_role_delete / alfa_role_rename)
   والدالة بتتحقق بنفسها من صلاحية admin.manage_roles — الشاشة مش المصدر الوحيد
   للحماية. مفيش أي صلاحية جديدة: الشاشة والتبويب بيتحكموا بـ admin.manage_roles
   الموجود أصلًا.

   ملاحظة مهمة: نطاق البيانات (كل البيانات / بياناته فقط) لسه زي ما هو في القاعدة:
   admin و supervisor بيشوفوا الكل، وأي دور تاني بيشوف اللي سجله بس.
   ============================================================ */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('14-roles-permissions.js', 'admin');

  const TAB = 'adm_roles';
  const RPC = {
    create: 'alfa_role_create',
    rename: 'alfa_role_rename',
    del: 'alfa_role_delete',
    setPerms: 'alfa_role_set_permissions',
    setUserRole: 'alfa_user_set_role',
    setOverrides: 'alfa_user_save_overrides'
  };

  /* أعمدة جاهزة في دالة الحافة admin-create-user — أي دور تاني بيتحدد بعد
     الإنشاء بدالة القاعدة، عشان إضافة دور جديد متبقاش مربوطة بنشر الدالة. */
  const EDGE_SAFE_ROLES = ['admin', 'supervisor', 'reviewer', 'branch_receiver'];

  let RP = { roles: [], perms: [], links: [], overrides: [], profiles: [] };
  let loaded = false;
  let loading = false;
  let loadError = '';
  let dirty = true;
  let activeTab = 'roles';
  let editingRoleId = null;
  let editingUserId = null;
  let newRoleName = '';
  let newRoleDesc = '';

  function el(id) { return document.getElementById(id); }
  function canManage() {
    try { return Boolean(isActiveAdmin() && hasPerm('admin.manage_roles')); } catch (e) { return false; }
  }
  function roleById(id) {
    const key = String(id == null ? '' : id);
    return RP.roles.find(function (r) { return String(r.id) === key; }) || null;
  }
  function permByKey(key) {
    return RP.perms.find(function (p) { return p.perm_key === key; }) || null;
  }
  function profileById(id) {
    const key = String(id == null ? '' : id);
    return RP.profiles.find(function (p) { return String(p.id) === key; }) || null;
  }
  function roleOfProfile(p) {
    if (!p) return null;
    if (p.role_id) return roleById(p.role_id);
    return RP.roles.find(function (r) { return r.role_key === p.role; }) || null;
  }
  function roleKeyOf(p) {
    const r = roleOfProfile(p);
    return (r && r.role_key) || (p && p.role) || '';
  }
  function roleNameOf(roleOrKey) {
    let r = roleOrKey;
    if (typeof roleOrKey === 'string') {
      r = RP.roles.find(function (x) { return x.role_key === roleOrKey; });
      if (!r) return roleOrKey;
    }
    return (r && (r.role_name_ar || r.role_key)) || '—';
  }
  function usersOfRole(roleId, roleKey) {
    return RP.profiles.filter(function (p) {
      return String(p.role_id || '') === String(roleId) ||
        (p.role_id == null && p.role === roleKey);
    });
  }
  function permKeysOfRole(roleId) {
    const ids = {};
    RP.links.forEach(function (l) {
      if (String(l.role_id) === String(roleId)) ids[String(l.permission_id)] = true;
    });
    return RP.perms.filter(function (p) { return ids[String(p.id)]; }).map(function (p) { return p.perm_key; });
  }
  function overridesOfUser(userId) {
    const out = { grants: [], revokes: [] };
    RP.overrides.forEach(function (o) {
      if (String(o.user_id) !== String(userId)) return;
      const p = RP.perms.find(function (x) { return String(x.id) === String(o.permission_id); });
      if (!p) return;
      (o.is_granted ? out.grants : out.revokes).push(p.perm_key);
    });
    return out;
  }
  function effectiveKeys(p) {
    const key = roleKeyOf(p);
    if (key === 'admin') return ['*'];
    const set = new Set(permKeysOfRole((roleOfProfile(p) || {}).id));
    const ov = overridesOfUser(p.id);
    ov.grants.forEach(function (k) { set.add(k); });
    ov.revokes.forEach(function (k) { set.delete(k); });
    return Array.from(set);
  }
  function permCountOfUser(p) {
    const keys = effectiveKeys(p);
    return keys.includes('*') ? RP.perms.length : keys.filter(function (k) { return Boolean(permByKey(k)); }).length;
  }
  function groups() {
    /* نفس تجميع الشاشة القديمة (PERM_GROUPS)، ولو الكتالوج لسه ما اتحمّلش
       بنبني مجموعة واحدة من جدول permissions نفسه. */
    const src = (typeof PERM_GROUPS !== 'undefined' && Array.isArray(PERM_GROUPS) && PERM_GROUPS.length)
      ? PERM_GROUPS
      : [{ group: 'كل الصلاحيات', perms: RP.perms.map(function (p) { return { key: p.perm_key, label: p.perm_name_ar || p.perm_key }; }) }];
    return src.map(function (g) { return { group: g.group, perms: g.perms.slice() }; });
  }

  function setMsg(kind, text) {
    const box = el('rpMsg');
    if (!box) return;
    box.className = 'form-msg' + (text ? ' show ' + (kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : 'info') : '');
    box.textContent = text || '';
  }
  function dbError(e) {
    const msg = String((e && (e.message || e.details || e.hint)) || e || '');
    if (!msg) return 'تعذر تنفيذ العملية.';
    return msg;
  }
  async function rpc(name, args) {
    if (!root.sb || typeof root.sb.rpc !== 'function') {
      throw new Error('مكتبة قاعدة البيانات مش محمّلة — افتح الصفحة من الموقع مش من ملف على الجهاز.');
    }
    const res = await root.sb.rpc(name, args || {});
    if (res && res.error) throw new Error(dbError(res.error));
    return res ? res.data : null;
  }

  /* ---------------- التحميل ---------------- */
  async function loadRp() {
    if (!root.sb || typeof root.sb.from !== 'function') {
      loadError = 'مكتبة قاعدة البيانات مش محمّلة.';
      return;
    }
    loading = true;
    try {
      const q = await Promise.all([
        root.sb.from('roles').select('*').order('id', { ascending: true }),
        root.sb.from('permissions').select('*').order('category', { ascending: true }).order('perm_key', { ascending: true }),
        root.sb.from('role_permissions').select('role_id, permission_id'),
        root.sb.from('user_permission_overrides').select('user_id, permission_id, is_granted'),
        root.sb.from('profiles').select('id, username, full_name, role, role_id, is_active').order('username', { ascending: true })
      ]);
      const names = ['roles', 'permissions', 'role_permissions', 'user_permission_overrides', 'profiles'];
      q.forEach(function (res, i) {
        if (res && res.error) throw new Error(names[i] + ': ' + dbError(res.error));
      });
      RP = {
        roles: q[0].data || [],
        perms: q[1].data || [],
        links: q[2].data || [],
        overrides: q[3].data || [],
        profiles: q[4].data || []
      };
      loadError = '';
      loaded = true;
      syncAppCatalogs();
      fillCreateUserRoles();
      dirty = true;
    } catch (e) {
      loadError = dbError(e);
    } finally {
      loading = false;
    }
  }

  /* بنحدّث نسخ الكتالوج اللي باقي البرنامج بيقرا منها، ونعيد حساب صلاحيات
     المستخدمين في الذاكرة — من غير ما نعمل تحميل كامل لكل الجداول. */
  function syncAppCatalogs() {
    /* الكتالوج في data-loading.js معرّف بـ let على مستوى السكربت، يعني الاسم
       المجرد بيشاور على نفس الربط المشترك بين الملفات؛ و root.* نسخة للقراءة بس.
       بنحدّث الاتنين. */
    try { if (typeof permCatalog !== 'undefined') permCatalog = RP.perms; } catch (e) {}
    try { if (typeof roleCatalog !== 'undefined') roleCatalog = RP.roles; } catch (e) {}
    try { if (typeof rolePermLinks !== 'undefined') rolePermLinks = RP.links; } catch (e) {}
    try { root.permCatalog = RP.perms; } catch (e) {}
    try { root.roleCatalog = RP.roles; } catch (e) {}
    try { root.rolePermLinks = RP.links; } catch (e) {}
    try {
      RP.roles.forEach(function (r) {
        if (r.role_key && r.role_name_ar && !ROLE_LABELS[r.role_key]) ROLE_LABELS[r.role_key] = r.role_name_ar;
      });
    } catch (e) {}
    if (!state || !Array.isArray(state.users)) return;
    const byId = {};
    RP.profiles.forEach(function (p) { byId[String(p.id)] = p; });
    state.users.forEach(function (u) {
      const p = byId[String(u.id)];
      if (!p) return;
      const role = roleOfProfile(p);
      u.role = roleKeyOf(p);
      u.roleId = p.role_id || null;
      u.active = p.is_active !== false;
      u.dataScope = u.role === 'admin' || u.role === 'supervisor' ? 'all' : 'own';
      u.permissions = effectiveKeys(p);
      if (state.currentUser && String(state.currentUser.id) === String(u.id)) {
        state.currentUser.role = u.role;
        state.currentUser.roleId = u.roleId;
        state.currentUser.permissions = u.permissions.slice();
        state.currentUser.dataScope = u.dataScope;
      }
    });
  }

  /* ---------------- الرسم ---------------- */
  function renderRolesPermissions(force) {
    const panel = el(TAB);
    if (!panel) return;
    if (!canManage()) { panel.style.display = 'none'; return; }
    if (!loaded && !loading && !loadError) {
      loadRp().then(function () { dirty = true; try { renderAll(); } catch (e) { renderRolesPermissions(true); } });
    }
    if (!force && !dirty && panel.getAttribute('data-rp-ready') === '1') return;
    panel.innerHTML = panelHtml();
    panel.setAttribute('data-rp-ready', '1');
    dirty = false;
  }

  function panelHtml() {
    const tabs = '' +
      '<div class="tabs" style="margin:0 0 12px;">' +
        '<button type="button" class="tab-btn ' + (activeTab === 'roles' ? 'active' : '') + '" data-rptab="roles" data-onclick="rpShowTab(\'roles\')">الأدوار (' + RP.roles.length + ')</button>' +
        '<button type="button" class="tab-btn ' + (activeTab === 'users' ? 'active' : '') + '" data-rptab="users" data-onclick="rpShowTab(\'users\')">المستخدمون (' + RP.profiles.length + ')</button>' +
      '</div>';
    return '' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<div class="card-title" style="margin:0;">الأدوار والصلاحيات</div>' +
        '<button type="button" class="btn-light" style="padding:5px 12px;font-size:12px;" data-onclick="rpReload()">تحديث القايمة</button>' +
      '</div>' +
      '<p class="muted" style="margin:0 0 10px; font-size:12.5px; line-height:1.8;">' +
        'من هنا بتعمل الأدوار بنفسك: تكتب اسم الدور اللي تحبه، تعلّم صلاحياته مرة واحدة، وبعدها كل مستخدم تختار له دوره من القايمة. ' +
        'أي تعديل هنا بيتحفظ في قاعدة البيانات عن طريق دوال محمية بصلاحية <strong>إدارة الأدوار والصلاحيات</strong>.' +
      '</p>' +
      '<div id="rpMsg" class="form-msg"></div>' +
      (loadError ? '<div class="form-msg show err">تعذر تحميل الأدوار: ' + escapeHtml(loadError) + '</div>' : '') +
      (!loaded && !loadError ? '<p class="muted">بنجيب الأدوار والصلاحيات…</p>' : '') +
      tabs +
      '<div id="rpTabRoles" style="display:' + (activeTab === 'roles' ? 'block' : 'none') + ';">' + rolesTabHtml() + '</div>' +
      '<div id="rpTabUsers" style="display:' + (activeTab === 'users' ? 'block' : 'none') + ';">' + usersTabHtml() + '</div>';
  }

  function rolesTabHtml() {
    const rows = RP.roles.map(function (r) {
      const users = usersOfRole(r.id, r.role_key).length;
      const perms = r.role_key === 'admin' ? RP.perms.length : permKeysOfRole(r.id).length;
      const isAdminRole = r.role_key === 'admin';
      const locked = isAdminRole || Boolean(r.is_system);
      return '' +
        '<tr>' +
          '<td><strong>' + escapeHtml(roleNameOf(r)) + '</strong>' +
            (r.description ? '<div style="font-size:11px;color:var(--muted);margin-top:2px;">' + escapeHtml(r.description) + '</div>' : '') +
          '</td>' +
          '<td><span style="font-size:11.5px;color:var(--muted);">' + escapeHtml(r.role_key) + '</span></td>' +
          '<td>' + users + '</td>' +
          '<td><span class="badge b-blue">' + perms + ' / ' + RP.perms.length + '</span>' + (isAdminRole ? ' <span class="badge b-gray">كل الصلاحيات</span>' : '') + '</td>' +
          '<td><div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="btn-primary" style="padding:4px 10px;font-size:11px;" data-onclick="rpEditRole(' + r.id + ')">الصلاحيات</button>' +
            '<button type="button" class="btn-light" style="padding:4px 10px;font-size:11px;" data-onclick="rpRenameRole(' + r.id + ')">تعديل الاسم</button>' +
            '<button type="button" class="btn-danger" style="padding:4px 10px;font-size:11px;" data-onclick="rpDeleteRole(' + r.id + ')" ' + (locked || users > 0 ? 'disabled title="' + (users > 0 ? 'فيه مستخدمين على الدور' : 'دور أساسي') + '"' : '') + '>حذف</button>' +
          '</div></td>' +
        '</tr>';
    }).join('');

    return '' +
      '<div class="sub-panel open" style="margin-top:0;">' +
        '<strong>إضافة دور جديد</strong>' +
        '<div class="grid-3" style="margin-top:8px;">' +
          '<div class="field"><label for="rpNewRoleName">اسم الدور</label>' +
            '<input type="text" id="rpNewRoleName" value="' + escapeHtml(newRoleName) + '" placeholder="مثال: سينيور مراجعة" autocomplete="off" data-oninput="rpRememberNewRole()" />' +
          '</div>' +
          '<div class="field"><label for="rpNewRoleDesc">وصف (اختياري)</label>' +
            '<input type="text" id="rpNewRoleDesc" value="' + escapeHtml(newRoleDesc) + '" placeholder="بيراجع النقدي والآجل" autocomplete="off" data-oninput="rpRememberNewRole()" />' +
          '</div>' +
          '<div class="field" style="justify-content:flex-end;">' +
            '<button type="button" class="btn-primary" data-onclick="rpCreateRole()">إضافة الدور</button>' +
          '</div>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--muted);">الدور الجديد بيبدأ من غير أي صلاحية — علّم اللي تحبه بعد كده. ' +
          'اسم الدور هو اللي هيظهر في كل الشاشات، والمفتاح الإنجليزي بيتولّد تلقائيًا في القاعدة.</div>' +
      '</div>' +
      '<div class="table-wrap">' +
        '<table><thead><tr><th>الدور</th><th>المفتاح</th><th>المستخدمون</th><th>الصلاحيات</th><th>إجراءات</th></tr></thead>' +
        '<tbody>' + (rows || '<tr><td colspan="5" style="text-align:center;color:var(--muted);">مفيش أدوار</td></tr>') + '</tbody></table>' +
      '</div>' +
      roleEditorHtml();
  }

  function roleEditorHtml() {
    const role = editingRoleId ? roleById(editingRoleId) : null;
    if (!role) return '';
    const current = new Set(permKeysOfRole(role.id));
    const all = role.role_key === 'admin';
    const body = groups().map(function (g, gi) {
      const boxes = g.perms.map(function (p) {
        return '<label style="display:flex;gap:8px;align-items:center;font-weight:600;color:var(--text);font-size:12px;margin:0;">' +
          '<input type="checkbox" class="rp-perm-box" data-rp-perm="' + escapeHtml(p.key) + '" ' + (all || current.has(p.key) ? 'checked' : '') + (all ? ' disabled' : '') + ' data-onchange="rpCountPerms()" />' +
          escapeHtml(p.label) + '</label>';
      }).join('');
      return '<div style="margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
          '<strong>' + escapeHtml(g.group) + '</strong>' +
          '<span style="display:flex;gap:6px;">' +
            '<button type="button" class="btn-light" style="padding:3px 8px;font-size:11px;" data-onclick="rpToggleGroup(' + gi + ', true)" ' + (all ? 'disabled' : '') + '>تحديد الكل</button>' +
            '<button type="button" class="btn-light" style="padding:3px 8px;font-size:11px;" data-onclick="rpToggleGroup(' + gi + ', false)" ' + (all ? 'disabled' : '') + '>مسح</button>' +
          '</span>' +
        '</div>' +
        '<div class="grid-2" data-rp-group="' + gi + '">' + boxes + '</div>' +
      '</div>';
    }).join('');
    const checked = all ? RP.perms.length : current.size;
    return '' +
      '<div class="sub-panel open" style="margin-top:14px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<strong>صلاحيات دور: ' + escapeHtml(roleNameOf(role)) + '</strong>' +
          '<span style="display:flex;gap:6px;flex-wrap:wrap;">' +
            (all ? '' : '<button type="button" class="btn-primary" data-onclick="rpSaveRolePerms()">حفظ صلاحيات الدور</button>') +
            '<button type="button" class="btn-light" data-onclick="rpCancelEdit()">إغلاق</button>' +
          '</span>' +
        '</div>' +
        (all
          ? '<p class="muted" style="margin:8px 0 0;font-size:12px;">دور مدير النظام بيملك كل الصلاحيات دايمًا، فمش محتاج تعليم — أي مفتاح جديد يتضاف للبرنامج بيبقى معاه تلقائيًا.</p>'
          : '<p class="muted" style="margin:8px 0 0;font-size:12px;">المحدد: <strong id="rpPermCount">' + checked + '</strong> من ' + RP.perms.length + '. الحفظ بيستبدل صلاحيات الدور باللي معلّم عليه دلوقتي.</p>') +
        body +
      '</div>';
  }

  function usersTabHtml() {
    if (!RP.profiles.length) return '<p class="muted">مفيش مستخدمين.</p>';
    const rows = RP.profiles.map(function (p) {
      const key = roleKeyOf(p);
      const role = roleOfProfile(p);
      const ov = overridesOfUser(p.id);
      const ovCount = ov.grants.length + ov.revokes.length;
      const options = RP.roles.map(function (r) {
        const selected = String(r.id) === String(role ? role.id : '') ? ' selected' : '';
        return '<option value="' + r.id + '"' + selected + '>' + escapeHtml(roleNameOf(r)) + '</option>';
      }).join('');
      return '' +
        '<tr>' +
          '<td><strong>' + escapeHtml(p.full_name || p.username || 'مستخدم') + '</strong>' +
            '<div style="font-size:11px;color:var(--muted);">' + escapeHtml(p.username || '') + '</div></td>' +
          '<td><select data-onchange="rpSetUserRole(\'' + escapeHtml(p.id) + '\', this.value)" style="padding:5px 8px;min-width:150px;">' + options + '</select></td>' +
          '<td>' + (key === 'admin' ? '<span class="badge b-purple">كل الصلاحيات</span>' : '<span class="badge b-blue">' + permCountOfUser(p) + ' / ' + RP.perms.length + '</span>') + '</td>' +
          '<td><span class="badge ' + (p.is_active === false ? 'b-red' : 'b-green') + '">' + (p.is_active === false ? 'معطل' : 'نشط') + '</span></td>' +
          '<td>' + (ovCount ? '<span class="badge b-amber">' + ovCount + '</span>' : '<span style="color:var(--muted);">—</span>') + '</td>' +
          '<td><button type="button" class="btn-primary" style="padding:4px 10px;font-size:11px;" data-onclick="rpEditUserPerms(\'' + escapeHtml(p.id) + '\')">الصلاحيات الخاصة</button></td>' +
        '</tr>';
    }).join('');
    return '' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
        '<p class="muted" style="margin:0;font-size:12.5px;">دور كل مستخدم بيتغير من القايمة على طول. ' +
          '«الصلاحيات الخاصة» بتفتح أو تقفل مفتاح لمستخدم واحد بس، من غير ما يتغير دوره.</p>' +
        '<button type="button" class="btn-light" data-onclick="rpGotoCreateUser()">إضافة مستخدم جديد</button>' +
      '</div>' +
      '<div class="table-wrap"><table>' +
        '<thead><tr><th>المستخدم</th><th>الدور</th><th>الصلاحيات</th><th>الحالة</th><th>خاصة</th><th>إجراء</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table></div>' +
      userEditorHtml();
  }

  function userEditorHtml() {
    const p = editingUserId ? profileById(editingUserId) : null;
    if (!p) return '';
    const role = roleOfProfile(p);
    const base = new Set(permKeysOfRole((role || {}).id));
    const ov = overridesOfUser(p.id);
    const grantSet = new Set(ov.grants);
    const revokeSet = new Set(ov.revokes);
    const isAdminRole = roleKeyOf(p) === 'admin';
    const body = groups().map(function (g) {
      const head = '<tr><td colspan="3" style="background:var(--panel,#f4f6f8);font-weight:700;font-size:12px;">' + escapeHtml(g.group) + '</td></tr>';
      const rows = g.perms.map(function (perm) {
        let state = 'role';
        if (grantSet.has(perm.key)) state = 'grant';
        else if (revokeSet.has(perm.key)) state = 'revoke';
        const inRole = base.has(perm.key);
        return '<tr>' +
          '<td style="font-size:12px;">' + escapeHtml(perm.label) + '</td>' +
          '<td style="font-size:11.5px;color:var(--muted);white-space:nowrap;">' + (inRole ? 'معاه من الدور' : 'مش معاه') + '</td>' +
          '<td style="width:150px;"><select class="rp-ov-select" data-rp-ov="' + escapeHtml(perm.key) + '" style="padding:4px 6px;font-size:12px;width:140px;">' +
            '<option value="role"' + (state === 'role' ? ' selected' : '') + '>حسب الدور</option>' +
            '<option value="grant"' + (state === 'grant' ? ' selected' : '') + '>مسموح دائمًا</option>' +
            '<option value="revoke"' + (state === 'revoke' ? ' selected' : '') + '>ممنوع دائمًا</option>' +
          '</select></td>' +
        '</tr>';
      }).join('');
      return head + rows;
    }).join('');
    return '' +
      '<div class="sub-panel open" style="margin-top:14px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<strong>الصلاحيات الخاصة: ' + escapeHtml(p.full_name || p.username || '') + '</strong>' +
          '<span style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="btn-primary" data-onclick="rpSaveUserOverrides()">حفظ الصلاحيات الخاصة</button>' +
            '<button type="button" class="btn-light" data-onclick="rpCloseUserPerms()">إغلاق</button>' +
          '</span>' +
        '</div>' +
        '<p class="muted" style="margin:8px 0 0;font-size:12px;">' +
          (isAdminRole
            ? 'المستخدم ده مدير نظام، فكل الصلاحيات معاه دايمًا مهما اتقفلت هنا.'
            : 'دوره الحالي: <strong>' + escapeHtml(roleNameOf(role) || '—') + '</strong>. «حسب الدور» معناها ياخد زي باقي الدور، و«مسموح/ممنوع دائمًا» بيخصه هو لوحده.') +
        '</p>' +
        '<div class="table-wrap" style="margin-top:8px;"><table>' +
          '<thead><tr><th>الصلاحية</th><th>من الدور</th><th>القرار</th></tr></thead>' +
          '<tbody>' + body + '</tbody></table></div>' +
      '</div>';
  }

  /* ---------------- الأحداث ---------------- */
  function refresh(message, kind) {
    dirty = true;
    try { renderAll(); } catch (e) { renderRolesPermissions(true); }
    if (message) setMsg(kind || 'ok', message);
  }

  window.rpShowTab = guard(function (tab) {
    activeTab = tab === 'users' ? 'users' : 'roles';
    const panel = el(TAB);
    if (!panel) return;
    panel.querySelectorAll('[data-rptab]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-rptab') === activeTab);
    });
    const r = el('rpTabRoles'), u = el('rpTabUsers');
    if (r) r.style.display = activeTab === 'roles' ? 'block' : 'none';
    if (u) u.style.display = activeTab === 'users' ? 'block' : 'none';
  });

  window.rpRememberNewRole = guard(function () {
    const n = el('rpNewRoleName'), d = el('rpNewRoleDesc');
    newRoleName = n ? n.value : '';
    newRoleDesc = d ? d.value : '';
  });

  window.rpCreateRole = guard(async function () {
    if (!canManage()) { showToast('ليس لديك صلاحية إدارة الأدوار'); return; }
    const nameInput = el('rpNewRoleName');
    const descInput = el('rpNewRoleDesc');
    const name = String((nameInput ? nameInput.value : newRoleName) || '').trim();
    const desc = String((descInput ? descInput.value : newRoleDesc) || '').trim();
    if (name.length < 2) { setMsg('err', 'اكتب اسم الدور (حرفين على الأقل).'); return; }
    try {
      const out = await rpc(RPC.create, { p_name_ar: name, p_description: desc || null });
      newRoleName = ''; newRoleDesc = '';
      editingRoleId = out && out.id ? out.id : null;
      await loadRp();
      refresh('تمت إضافة الدور «' + name + '». علّم صلاحياته دلوقتي من الزرار اللي تحت.', 'ok');
      showToast('تمت إضافة الدور');
    } catch (e) {
      setMsg('err', dbError(e));
    }
  });

  window.rpRenameRole = guard(async function (roleId) {
    if (!canManage()) return;
    const role = roleById(roleId);
    if (!role) return;
    const next = window.prompt('الاسم الجديد للدور «' + roleNameOf(role) + '»:', roleNameOf(role));
    if (next == null) return;
    const name = String(next).trim();
    if (name.length < 2) { setMsg('err', 'اكتب اسم الدور (حرفين على الأقل).'); return; }
    if (name === roleNameOf(role)) return;
    try {
      await rpc(RPC.rename, { p_role_id: Number(roleId), p_name_ar: name });
      await loadRp();
      refresh('تم تعديل اسم الدور إلى «' + name + '».', 'ok');
    } catch (e) {
      setMsg('err', dbError(e));
    }
  });

  window.rpDeleteRole = guard(async function (roleId) {
    if (!canManage()) return;
    const role = roleById(roleId);
    if (!role) return;
    const ok = typeof alfaConfirm === 'function'
      ? await alfaConfirm({
          title: 'حذف دور',
          text: 'هيتشال الدور «' + roleNameOf(role) + '» وصلاحياته. المستخدمين مش هيتأثروا لأن الدور اللي عليه مستخدمين مبيتحذفش.',
          okText: 'حذف',
          danger: true
        })
      : window.confirm('حذف الدور «' + roleNameOf(role) + '»؟');
    if (!ok) return;
    try {
      await rpc(RPC.del, { p_role_id: Number(roleId) });
      if (String(editingRoleId) === String(roleId)) editingRoleId = null;
      await loadRp();
      refresh('تم حذف الدور «' + roleNameOf(role) + '».', 'ok');
    } catch (e) {
      setMsg('err', dbError(e));
    }
  });

  window.rpEditRole = guard(function (roleId) {
    editingRoleId = Number(roleId);
    dirty = true;
    renderRolesPermissions(true);
    const box = el('rpTabRoles');
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  window.rpCancelEdit = guard(function () {
    editingRoleId = null;
    dirty = true;
    renderRolesPermissions(true);
  });

  window.rpToggleGroup = guard(function (gi, value) {
    const box = document.querySelector('#rpTabRoles [data-rp-group="' + gi + '"]');
    if (!box) return;
    box.querySelectorAll('input.rp-perm-box').forEach(function (cb) { if (!cb.disabled) cb.checked = Boolean(value); });
    rpCountPerms();
  });

  window.rpCountPerms = guard(function () {
    const counter = el('rpPermCount');
    if (!counter) return;
    const n = document.querySelectorAll('#rpTabRoles input.rp-perm-box:checked').length;
    counter.textContent = String(n);
  });

  window.rpSaveRolePerms = guard(async function () {
    if (!canManage()) { showToast('ليس لديك صلاحية إدارة الأدوار'); return; }
    const role = editingRoleId ? roleById(editingRoleId) : null;
    if (!role) return;
    const keys = Array.from(document.querySelectorAll('#rpTabRoles input.rp-perm-box'))
      .filter(function (cb) { return cb.checked; })
      .map(function (cb) { return cb.getAttribute('data-rp-perm'); });
    try {
      const out = await rpc(RPC.setPerms, { p_role_id: Number(role.id), p_perm_keys: keys });
      await loadRp();
      refresh('تم حفظ صلاحيات دور «' + roleNameOf(role) + '»: ' + ((out && out.count) != null ? out.count : keys.length) + ' مفتاح.', 'ok');
      showToast('تم حفظ صلاحيات الدور');
    } catch (e) {
      setMsg('err', dbError(e));
    }
  });

  window.rpSetUserRole = guard(async function (userId, roleId) {
    if (!canManage()) { showToast('ليس لديك صلاحية تعديل الأدوار'); return; }
    const p = profileById(userId);
    const role = roleById(roleId);
    if (!p || !role) return;
    if (String(p.role_id || '') === String(role.id)) return;
    const ok = typeof alfaConfirm === 'function'
      ? await alfaConfirm({
          title: 'تغيير دور مستخدم',
          text: 'دور ' + (p.full_name || p.username) + ' هيتغير من «' + roleNameOf(roleOfProfile(p) || roleKeyOf(p)) + '» إلى «' + roleNameOf(role) + '».',
          okText: 'تغيير الدور'
        })
      : window.confirm('تغيير دور ' + (p.full_name || p.username) + '؟');
    if (!ok) { dirty = true; renderRolesPermissions(true); return; }
    try {
      await rpc(RPC.setUserRole, { p_user_id: userId, p_role_id: Number(role.id) });
      await loadRp();
      refresh('تم تغيير دور ' + (p.full_name || p.username) + ' إلى «' + roleNameOf(role) + '».', 'ok');
    } catch (e) {
      setMsg('err', dbError(e));
      dirty = true;
      renderRolesPermissions(true);
    }
  });

  window.rpEditUserPerms = guard(function (userId) {
    editingUserId = String(userId);
    dirty = true;
    renderRolesPermissions(true);
    const box = el('rpTabUsers');
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  window.rpCloseUserPerms = guard(function () {
    editingUserId = null;
    dirty = true;
    renderRolesPermissions(true);
  });

  window.rpSaveUserOverrides = guard(async function () {
    if (!canManage()) { showToast('ليس لديك صلاحية تعديل الصلاحيات'); return; }
    const p = editingUserId ? profileById(editingUserId) : null;
    if (!p) return;
    const grants = [], revokes = [];
    document.querySelectorAll('#rpTabUsers select.rp-ov-select').forEach(function (sel) {
      const key = sel.getAttribute('data-rp-ov');
      if (!key) return;
      if (sel.value === 'grant') grants.push(key);
      else if (sel.value === 'revoke') revokes.push(key);
    });
    try {
      await rpc(RPC.setOverrides, { p_user_id: p.id, p_grants: grants, p_revokes: revokes });
      await loadRp();
      refresh('تم حفظ الصلاحيات الخاصة لـ ' + (p.full_name || p.username) + ' (' + grants.length + ' مسموح · ' + revokes.length + ' ممنوع).', 'ok');
      showToast('تم حفظ الصلاحيات الخاصة');
    } catch (e) {
      setMsg('err', dbError(e));
    }
  });

  window.rpGotoCreateUser = guard(function () {
    const btn = document.querySelector('[data-admintab="adm_users"]');
    if (btn) btn.click();
    const field = el('newUserFullName');
    if (field) { try { field.focus(); } catch (e) {} }
    /* الدور في النموذج القديم بيتعبّى من نفس قايمة الأدوار */
    fillCreateUserRoles();
  });
  /* ---------------- إنشاء مستخدم بالدور الجديد ----------------
     النموذج في تبويب «المستخدمون والصلاحيات» بيفضل زي ما هو، بس خانة الدور
     بتتعبّى من جدول roles، والإنشاء بيكمل بدالة القاعدة عشان الدور الجديد
     يتسجّل حتى لو دالة الحافة admin-create-user لسه متعرفوش. */
  let lastRoleOptionsSignature = '';
  function fillCreateUserRoles() {
    const sel = el('newUserRole');
    if (!sel || !RP.roles.length) return;
    const signature = RP.roles.map(function (r) { return r.role_key + ':' + roleNameOf(r); }).join('|');
    if (signature === lastRoleOptionsSignature) return;
    lastRoleOptionsSignature = signature;
    const current = String(sel.value || '');
    sel.innerHTML = RP.roles.map(function (r) {
      return '<option value="' + escapeHtml(r.role_key) + '">' + escapeHtml(roleNameOf(r)) + '</option>';
    }).join('');
    if (current && RP.roles.some(function (r) { return r.role_key === current; })) sel.value = current;
  }

  async function createUserWithRole() {
    if (!canManage()) { root.setNewUserMessage('err', 'إضافة المستخدمين بالأدوار متاحة لمدير النظام صاحب صلاحية إدارة الأدوار.'); return; }
    const fullName = String((el('newUserFullName') || {}).value || '').trim();
    const username = String((el('newUserUsername') || {}).value || '').trim().toLowerCase();
    const email = String((el('newUserEmail') || {}).value || '').trim().toLowerCase();
    const password = String((el('newUserPassword') || {}).value || '');
    const roleKey = String((el('newUserRole') || {}).value || '').trim();
    const role = RP.roles.find(function (r) { return r.role_key === roleKey; }) || null;

    if (!fullName) { root.setNewUserMessage('err', 'اكتب اسم الموظف.'); return; }
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      root.setNewUserMessage('err', 'اسم المستخدم لازم من 3 إلى 32 حرف إنجليزي صغير أو رقم أو . _ - بدون مسافات.');
      return;
    }
    if (!email) { root.setNewUserMessage('err', 'اكتب الإيميل، أو اكتب اسم المستخدم في خانة الإيميل.'); return; }
    if (password.length < 8) { root.setNewUserMessage('err', 'كلمة المرور لازم 8 أحرف على الأقل.'); return; }
    if (!role) { root.setNewUserMessage('err', 'اختر الدور من القايمة.'); return; }

    const btn = el('btnCreateUser');
    if (btn) btn.disabled = true;
    root.setNewUserMessage('info', 'جارٍ إنشاء الحساب على Supabase...');
    try {
      const edgeRole = EDGE_SAFE_ROLES.indexOf(role.role_key) >= 0 ? role.role_key : 'reviewer';
      const result = await root.callAdminUserFunction({
        full_name: fullName, username: username, email: email, password: password, role: edgeRole
      });
      const created = result.user;
      const needsRole = String(created.role_id || '') !== String(role.id) || created.role !== role.role_key;
      if (needsRole) {
        await rpc(RPC.setUserRole, { p_user_id: created.id, p_role_id: Number(role.id) });
      }
      await loadRp();
      if (state && Array.isArray(state.users)) {
        const p = profileById(created.id);
        const perms = p ? effectiveKeys(p) : [];
        const existing = state.users.find(function (u) { return String(u.id) === String(created.id); });
        if (existing) {
          existing.role = role.role_key; existing.roleId = role.id;
          existing.permissions = perms;
          existing.dataScope = role.role_key === 'admin' || role.role_key === 'supervisor' ? 'all' : 'own';
        } else {
          state.users.push({
            id: created.id,
            username: created.username,
            fullName: created.full_name,
            role: role.role_key,
            roleId: role.id,
            active: true,
            dataScope: role.role_key === 'admin' || role.role_key === 'supervisor' ? 'all' : 'own',
            permissions: perms
          });
        }
        try { root.profileNames[created.id] = created.full_name; } catch (e) {}
        try { saveState(); } catch (e) {}
      }
      ['newUserFullName', 'newUserUsername', 'newUserEmail', 'newUserPassword'].forEach(function (id) {
        const f = el(id); if (f) f.value = '';
      });
      root.setNewUserMessage('ok', 'تم إنشاء المستخدم ' + created.full_name + ' بدور «' + roleNameOf(role) + '». يدخل بالإيميل ' +
        created.email + ' أو باسم المستخدم ' + created.username + ' مع كلمة المرور التي كتبتها.');
      showToast('تمت إضافة المستخدم');
      refresh();
    } catch (e) {
      root.setNewUserMessage('err', dbError(e) || 'تعذر إنشاء المستخدم.');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* بنستقبل ضغطة «إضافة المستخدم» قبل ما توصل للزرار نفسه (مرحلة الالتقاط)،
     فالنموذج بيفضل زي ما هو ومفيش مستمعين اتنين على نفس الزرار. */
  function installCreateUserInterceptor() {
    if (root.__rpCreateUserHooked) return;
    root.__rpCreateUserHooked = true;
    document.addEventListener('click', function (ev) {
      const target = ev.target && ev.target.closest ? ev.target.closest('#btnCreateUser') : null;
      if (!target) return;
      ev.preventDefault();
      ev.stopPropagation();
      createUserWithRole();
    }, true);
  }

  function init() {
    installCreateUserInterceptor();
    fillCreateUserRoles();
    /* تبويب «الأدوار والصلاحيات» جوه لوحة الأدمن — بيتحكم بمفتاح إدارة الأدوار */
    if (root.ADMIN_TAB_PERMS) root.ADMIN_TAB_PERMS[TAB] = function () { return canManage(); };
    if (root.stateStore && typeof root.stateStore.subscribe === 'function') {
      root.stateStore.subscribe(function () { fillCreateUserRoles(); });
    }
  }

  root.renderRolesPermissions = renderRolesPermissions;
  root.rpReload = function () { return loadRp().then(function () { refresh(); }); };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
