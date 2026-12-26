/* ===== v216 — لوحة الأدمن: ترتيب القائمة، إضافة مستخدم، كلمة المرور والأرشفة =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 2309–2843 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل admin. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('admin-panel.js', 'admin');


    /* ============================================================
       v30 — إضافة مستخدم من داخل البرنامج
       الحساب والملف بيتعملوا سوا من دالة Edge اسمها admin-create-user،
       والدالة نفسها تتأكد إن اللي بيطلبها أدمن نشط قبل أي خطوة.
       ============================================================ */
    function setNewUserMessage(kind, text) {
      const el = document.getElementById("newUserMessage");
      if (!el) return;
      el.className = "form-msg show " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "info");
      el.textContent = text;
    }

    /* صلاحيات الدور كما هي في قاعدة البيانات، وإلا صلاحيات الدور المضمنة */
    function permsForRoleId(roleId, roleKey) {
      if (roleKey === "admin") return ["*"];
      const keys = new Set();
      (rolePermLinks || []).forEach(function (link) {
        if (String(link.role_id) !== String(roleId)) return;
        const perm = (permCatalog || []).find(function (p) { return String(p.id) === String(link.permission_id); });
        if (perm && perm.perm_key) keys.add(perm.perm_key);
      });
      if (keys.size) return Array.from(keys);
      return [...(DEFAULT_ROLE_PERMS[roleKey] || DEFAULT_ROLE_PERMS.reviewer)];
    }

    async function callAdminUserFunction(payload) {
      if (!sb || !sb.functions || typeof sb.functions.invoke !== "function") {
        throw new Error("مكتبة Supabase المحمّلة قديمة ومفيش فيها استدعاء الدوال. حدّث الصفحة، ولو المشكلة استمرت راجع نسخة المكتبة.");
      }
      let res = null;
      try {
        res = await sb.functions.invoke("admin-create-user", { body: payload });
      } catch (e) {
        throw new Error("تعذر الوصول لدالة إضافة المستخدمين (admin-create-user). اتأكد إنها اتنشرت على Supabase. " + ((e && e.message) || ""));
      }
      let data = res ? res.data : null;
      const error = res ? res.error : null;
      if (error) {
        let parsed = null;
        try {
          if (error.context && typeof error.context.json === "function") parsed = await error.context.json();
        } catch (e) {
          parsed = null;
        }
        const message = (parsed && (parsed.message || parsed.error)) || error.message || "";
        if (!message || /failed to send a request|404|not found/i.test(message)) {
          throw new Error("دالة إضافة المستخدمين (admin-create-user) مش موجودة على Supabase. انشرها من لوحة Supabase ثم جرب تاني.");
        }
        throw new Error(message);
      }
      if (!data || data.ok !== true || !data.user || !data.user.id) {
        throw new Error((data && data.message) || "استجابة غير متوقعة من دالة إضافة المستخدمين.");
      }
      return data;
    }

    function activeAdminCount() {
      return state.users.filter(
        (u) => u.active && u.role === "admin" && (Array.isArray(u.permissions) && (u.permissions.includes("*") || u.permissions.includes("admin.users")))
      ).length;
    }


    /* ============================================================
       v31 — كلمة المرور
       v46: الأرشفة والإخراج على شاشات التحويلات والأخطاء والإنزال، بعد تركيب هجرة v46.
       v45: الأرشفة والإخراج لازم لهم سبب مكتوب. السبب ووقت الإخراج والمستخدم بيتحفظوا مع السجل.
            يلزم مراجعة وتركيب هجرة v45 قبل تشغيل النسخة. المراجع يتعامل مع سجلاته فقط بلا شرط اليوم للأرشيف.
       v44: «تم الحل» مبقاش بيأرشف السجل: بيغيّر الحالة بس (is_resolved + resolved_at) والأرشفة
             بتبقى بإيدك من زرار الأرشيف. شيت الأخطاء لسه شغل مفتوح (المحلول مش بيظهر فيه).
             التقارير بتعرض المحلول والمقبول بحالته، وفيه فلتر حالة جوه التقرير، وتقرير الأخطاء بقى
             فيه معلق/تم الحل لكل فرع وجدول تفاصيل بحالة كل خطأ.
       v43 — التقارير: خانة بحث (كود/فرع/مريض/مسؤول) بتفلتر وانت بتكتب وبتقول «مطابق X من Y»،
             وخانة «اعرض المؤرشف» (مقفولة تلقائي)، وعلامة النطاق «كل البيانات / بياناتك بس».
             والتقرير الفاضي بقى بيقول ليه: الفترة بالتاريخ، وعدد السجلات المؤرشفة والخارجة عن الفترة،
             وإنك بتشوف سجلاتك بس، مع زرار «مسح الفترة» و«مسح البحث».
       v42 — أزرار «تعديل» و«تم الحل» (وأرشفة وتعديل حالة واستلام العلاقات وغيرهم) كانت
             بتتجاهل الضغط في صمت: معرّف الصف رقم من القاعدة والزرار بيبعته نص، والمقارنة
             الصارمة === كانت بتفشل. دلوقتي sameId() بتقارن كنص، وأي سجل مش متلاقي بيطلع
             رسالة، وأي خطأ برمجي بيطلع رسالة عربي بدل الصمت.
       v41 — إصلاح إنشاء صف قائمة جانبية جديد: icon_name و route_path بيتبعتوا "" بدل null
             (عمودين NOT NULL من غير قيمة افتراضية)، من نفس الدالة في الترتيب وفي حفظ البند،
             والترتيب بيكمّل لو صف فشل ويقول مين اللي فشل في الآخر.
       v40 — زرار «تاريخ الكود» جنب خانة الكود في شاشة الاستلام، بيفتح تاريخ الكود
             من دالة القاعدة code_timeline (أحدث 200 حركة) من غير أي قراءة مباشرة
             للجدول، وبنفس صلاحية الشاشة screen.receiving. من غير مفتاح جديد.
       v39 — (1) حدث الحل بقى بيتكتب ERROR_RESOLVED (القيد في القاعدة مش بيقبل
             ERROR_RESOLVED_DELIVERED)، وفيه قائمة بأنواع الأحداث المسموحة ومنع لأي نوع بره القائمة.
             (2) النطاق بيتحدد بالدور زي can_read_all(): أدمن/مشرف = كل البيانات، غيرهم = بياناته،
             واتشال اختيار «كل البيانات / بياناته فقط» من نافذة الصلاحيات. النطاق اتطبق كمان على
             سجل متابعة الأخطاء ومعلقات العلاقات وتقريرها وسجل الاستثناءات والأرشيف وتاريخ الكود.
       v38 — شاشة جديدة «سجل متابعة الأخطاء»: كل حركة على أي خطأ (تسجيل،
             تعديل، حل، أرشفة) بالمسؤول والوقت والتفاصيل، الأحدث فوق، مع
             بحث بالكود أو جزء منه أو اسم المريض أو الفرع. قراءة فقط،
             وبصلاحية شاشة الأخطاء نفسها من غير مفتاح جديد.
       v37 — شاشة تسجيل الخطأ بقى فيها قائمة فرع واحدة (اتشالت خانة
             «كود أو اسم الفرع» الزيادة)، وفرع الخطأ بيتسجل من الاختيار ده
             في العمودين branch_code و branch. وسطر «فرع الكود عند المسح»
             في الإنزال بقى يظهر بس لما يكون فيه فرع معروف. وكمان خانة
             بحث في معلقات العلاقات: بالكود (أي جزء منه) أو اسم المريض
             أو الفرع أو مسؤول العلاقات أو الملاحظات، وبتفلتر وانت بتكتب
             مع عدد النتائج وحالة فاضية لو مفيش مطابقة.
       v36 — ترتيب القائمة الجانبية من الشاشة: سهم فوق وسهم تحت لكل بند،
             والترتيب بيتحفظ في ui_navigation_items.sort_order.
       v35 — «تم الحل» بقى عليه تأكيد بسيط (موافق / إلغاء) من غير أي كتابة.
       v34 — «تم الحل» بقى ضغطة واحدة من غير كلمة تأكيد، و«تعديل» بيفتح نافذة
             فيها نوع الخطأ والمطلوب/الملاحظات بدل الـ prompt.
       v33 — صفحة إدارة الأخطاء: عمود حالة وعمود إجراءات (تعديل / تم الحل)،
             و«تم الحل» بقى بيتحقق بـ transfer.resolve_pending (كان من غير أي فحص)،
             وبيقفل السجل ويحوّل التحويل لمستلم صحيح، وبعدها التعديل بيمشي على
             canEditSameDay بس، يعني نفس يوم التسجيل وبعد كده مقفول.
       v32 — تنضيف مفاتيح الصلاحيات، وفصل تنظيف البيانات:
             الحذف بقى بيتحقق بـ admin.cleanup (المفتاح اللي القاعدة بتفرضه)،
             والمعاينة والتصدير فضلوا على admin.cleanup_preview.
             الأسماء اللي اتشالت من الجدول بقت مترجمة
             للبديل في LEGACY_PERM_ALIASES، والأربعة اللي مفيش لها بديل بترجع
             فاضية، والكتالوج بقى 37 مفتاح. مفيش أي تغيير تاني في البرنامج.
       كل مستخدم يغيّر كلمة مروره لنفسه عبر sb.auth.updateUser، وهي
       عملية على جلسته هو فقط ولا تحتاج أي صلاحية إدارية. تصفير كلمة
       مرور موظف آخر لا يتم إلا من دالة admin-create-user بعد أن
       تتحقق بنفسها أن صاحب الطلب أدمن نشط.
       ============================================================ */
    let passwordModalTargetId = null;

    function setPasswordMessage(kind, text) {
      const el = document.getElementById("passwordMessage");
      if (!el) return;
      el.className = "form-msg show " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "info");
      el.textContent = text;
    }

    function passwordErrorText(error) {
      const msg = String((error && (error.message || error.msg)) || "");
      if (/session|jwt|not authenticated|missing/i.test(msg)) return "الجلسة انتهت. سجّل خروج ودخول تاني ثم أعد المحاولة.";
      if (/different from the old/i.test(msg)) return "كلمة المرور الجديدة لازم تكون مختلفة عن القديمة.";
      if (/password/i.test(msg) && /(short|least|weak|characters|strength)/i.test(msg)) return "كلمة المرور ضعيفة. لازم 8 أحرف على الأقل.";
      if (/rate limit|too many/i.test(msg)) return "محاولات كثيرة في وقت قصير. استنى شوية وجرب تاني.";
      return msg || "تعذر تغيير كلمة المرور.";
    }

    function resetPasswordModalFields() {
      const p1 = document.getElementById("passwordNew");
      const p2 = document.getElementById("passwordConfirm");
      if (p1) p1.value = "";
      if (p2) p2.value = "";
      const msg = document.getElementById("passwordMessage");
      if (msg) { msg.className = "form-msg"; msg.textContent = ""; }
    }

    window.openPasswordModal = function () {
      const user = getCurrentUser();
      if (!user || !user.active) { showToast("لازم تسجل دخول الأول"); return; }
      passwordModalTargetId = null;
      document.getElementById("passwordModalTitle").textContent = "تغيير كلمة المرور";
      document.getElementById("passwordModalWho").textContent = user.fullName || "";
      resetPasswordModalFields();
      document.getElementById("passwordModal").classList.add("open");
    };

    window.openResetPasswordModal = function (userId) {
      if (!isActiveAdmin()) { showToast("تصفير كلمات المرور متاح لمدير النظام فقط"); return; }
      const target = (state.users || []).find(function (u) { return String(u.id) === String(userId); });
      if (!target) { showToast("المستخدم غير موجود في القائمة، حدّث الصفحة"); return; }
      passwordModalTargetId = target.id;
      document.getElementById("passwordModalTitle").textContent = "تصفير كلمة مرور مستخدم";
      document.getElementById("passwordModalWho").textContent = target.fullName;
      resetPasswordModalFields();
      document.getElementById("passwordModal").classList.add("open");
    };

    window.closePasswordModal = function () {
      passwordModalTargetId = null;
      const modal = document.getElementById("passwordModal");
      if (modal) modal.classList.remove("open");
      resetPasswordModalFields();
    };

    window.savePasswordModal = async function () {
      const p1 = document.getElementById("passwordNew").value;
      const p2 = document.getElementById("passwordConfirm").value;
      if (p1.length < 8) { setPasswordMessage("err", "كلمة المرور لازم 8 أحرف على الأقل."); return; }
      if (p1 !== p2) { setPasswordMessage("err", "كلمتا المرور غير متطابقتين."); return; }
      const btn = document.getElementById("btnSavePassword");
      if (btn) btn.disabled = true;
      setPasswordMessage("info", "جارٍ الحفظ...");
      try {
        if (passwordModalTargetId) {
          const target = (state.users || []).find(function (u) { return String(u.id) === String(passwordModalTargetId); });
          await callAdminUserFunction({ action: "reset_password", user_id: passwordModalTargetId, password: p1 });
          addAuditLog("الإدارة", "تصفير كلمة مرور مستخدم", "-", target ? target.fullName : passwordModalTargetId);
          saveState();
          setPasswordMessage("ok", "تم تغيير كلمة مرور " + (target ? target.fullName : "المستخدم") + ". سلّمها له بشكل آمن.");
          showToast("تم تصفير كلمة المرور");
        } else {
          const res = await sb.auth.updateUser({ password: p1 });
          if (res && res.error) throw res.error;
          addAuditLog("الإدارة", "تغيير كلمة المرور الشخصية", "-", (getCurrentUser().fullName || "-"));
          saveState();
          setPasswordMessage("ok", "تم تغيير كلمة المرور. استخدمها في تسجيل الدخول القادم.");
          showToast("تم تغيير كلمة المرور");
        }
        document.getElementById("passwordNew").value = "";
        document.getElementById("passwordConfirm").value = "";
      } catch (e) {
        setPasswordMessage("err", passwordErrorText(e));
      } finally {
        if (btn) btn.disabled = false;
      }
    };

    window.openUserPermsModal = function (userId) {
      if (!canManagePermissions()) {
        showToast("ليس لديك صلاحية تعديل الصلاحيات");
        return;
      }
      const u = state.users.find((x) => sameId(x.id, userId));
      if (!u) return;
      permsModalUserId = userId;
      const current = Array.isArray(u.permissions) ? u.permissions : [];
      const isAll = current.includes("*");
      document.getElementById("permsModalUser").textContent = u.fullName;
      const scopeHtml = `
        <div class="sub-panel open" style="margin-top:10px;">
          <strong>نطاق البيانات</strong>
          <p style="margin:6px 0 0; font-size:12px; color:var(--muted); line-height:1.7;">
            ${scopeOfUser(u) === "all" ? "كل البيانات" : "بياناته فقط (اللي هو سجله)"} — بيتحدد من الدور مش من هنا:
            الأدمن والمشرف بيشوفوا كل البيانات، وأي دور تاني بيشوف اللي سجله بس. نفس القاعدة اللي في قاعدة البيانات.
          </p>
        </div>`;
      document.getElementById("permsModalBody").innerHTML = scopeHtml + PERM_GROUPS.map(
        (g, gi) => `
        <div class="sub-panel open" style="margin-top:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <strong>${escapeHtml(g.group)}</strong>
            <span style="display:flex; gap:6px;">
              <button type="button" class="btn-light" style="padding:3px 8px; font-size:11px;" data-onclick="togglePermGroup(${gi}, true)">تحديد الكل</button>
              <button type="button" class="btn-light" style="padding:3px 8px; font-size:11px;" data-onclick="togglePermGroup(${gi}, false)">مسح</button>
            </span>
          </div>
          <div class="grid-2" data-perm-group="${gi}">
            ${g.perms
              .map(
                (p) => `<label style="display:flex; gap:8px; align-items:center; font-weight:600; color:var(--text); font-size:12px; margin:0;">
                  <input type="checkbox" class="perm-box" data-perm-key="${escapeHtml(p.key)}" ${isAll || current.includes(p.key) ? "checked" : ""} />
                  ${escapeHtml(p.label)}
                </label>`
              )
              .join("")}
          </div>
        </div>`
      ).join("");
      document.getElementById("permsModal").classList.add("open");
    };

    window.togglePermGroup = function (groupIndex, value) {
      const wrap = document.querySelector(`#permsModalBody [data-perm-group="${groupIndex}"]`);
      if (!wrap) return;
      wrap.querySelectorAll("input.perm-box").forEach((cb) => {
        cb.checked = !!value;
      });
    };

    window.closePermsModal = function () {
      document.getElementById("permsModal").classList.remove("open");
      permsModalUserId = null;
    };

    window.saveUserPermsModal = function () {
      if (!canManagePermissions()) {
        showToast("ليس لديك صلاحية تعديل الصلاحيات");
        return;
      }
      const u = state.users.find((x) => x.id === permsModalUserId);
      if (!u) return;
      const perms = Array.from(document.querySelectorAll("#permsModalBody input.perm-box"))
        .filter((cb) => cb.checked)
        .map((cb) => cb.dataset.permKey);
      const keepsAdmin = perms.includes("admin.users");
      if (u.active && u.role === "admin" && !keepsAdmin && activeAdminCount() <= 1) {
        showToast("لا يمكن إزالة صلاحية إدارة المستخدمين من آخر أدمن نشط");
        return;
      }
      u.permissions = perms;
      if (state.currentUser && state.currentUser.id === u.id) {
        state.currentUser.permissions = [...perms];
        state.currentUser.dataScope = scopeOfUser(state.currentUser);
      }
      const actor = getCurrentUser();

      enqueueWrite("حفظ صلاحيات " + u.fullName, async () => {
        if (!permCatalog.length) {
          throw new Error("جدول permissions فارغ أو غير مقروء، لذلك لا يمكن حفظ الصلاحيات في قاعدة البيانات");
        }
        const roleRow = u.roleId
          ? roleCatalog.find((r) => r.id === u.roleId)
          : roleCatalog.find((r) => r.role_key === u.role);
        const base = new Set();
        if (roleRow) {
          rolePermLinks.filter((l) => l.role_id === roleRow.id).forEach((l) => {
            const p = permCatalog.find((x) => x.id === l.permission_id);
            if (p) base.add(p.perm_key);
          });
        }
        const desired = new Set(perms.includes("*") ? permCatalog.map((p) => p.perm_key) : perms);
        const rows = permCatalog
          .filter((p) => desired.has(p.perm_key) !== base.has(p.perm_key))
          .map((p) => ({
            user_id: u.id,
            permission_id: p.id,
            is_granted: desired.has(p.perm_key),
            updated_by: actor.id || null,
            updated_at: nowIso()
          }));
        const del = await sb.from("user_permission_overrides").delete().eq("user_id", u.id);
        if (del.error) throw del.error;
        if (rows.length) {
          const ins = await sb.from("user_permission_overrides").insert(rows).select();
          if (ins.error) throw ins.error;
          if (!ins.data || ins.data.length !== rows.length) {
            throw new Error("لم يتم حفظ كل صفوف الصلاحيات في user_permission_overrides");
          }
        }
      });

      addAuditLog("الإدارة", `تحديث صلاحيات المستخدم (${u.fullName})`, "-", perms.join(", "));
      saveState();
      renderAll();
      closePermsModal();
      showToast(`تم حفظ ${perms.length} صلاحية لـ ${u.fullName}`);
    };

    window.saveUserPermissions = function (userId) {
      window.openUserPermsModal(userId);
    };

    /* ============================================================
       v36 — ترتيب القائمة الجانبية من الشاشة.
       بنعيد ترقيم القائمة كلها 1..n في كتابة واحدة بدل تبديل رقمين،
       عشان لو رقمين متساويين في القاعدة الترتيب يبقى واضح دايمًا.
       البنود اللي مالهاش صف في ui_navigation_items بيتعمل لها صف واحد
       وقت أول تحريك، وإلا ترتيبها مش هيفضل بعد الـ Refresh.
       مابنغيّرش ظهور أي بند ولا صلاحيته، الترتيب بس.
       ============================================================ */
    /* v41 — صف جديد في ui_navigation_items.
       icon_name و route_path عمودين NOT NULL من غير قيمة افتراضية في الجدول، والبرنامج
       مفيهوش أي بيانات أيقونة أو مسار (القائمة نصوص بس، والشاشة بتتفتح من مفتاح البند).
       فالقيمة الفاضية "" مقصودة، مش نسيان. باقي الأعمدة: id و sort_order و is_visible
       ليهم قيم افتراضية، و required_perm_key و badge_color بيقبلوا null. */
    const NAV_INSERT_FALLBACKS = { icon_name: "", route_path: "" };

    function buildNavInsertRow(item, sortOrder) {  /* بياخد label و visible من البند نفسه، وده اللي saveNavRow بيعدله قبل الحفظ */
      return {
        nav_key: item.key,
        label_ar: item.label,
        required_perm_key: item.perm || null,
        is_visible: item.visible !== false,
        sort_order: sortOrder,
        icon_name: NAV_INSERT_FALLBACKS.icon_name,
        route_path: NAV_INSERT_FALLBACKS.route_path
      };
    }

    window.moveNavRow = function (idx, dir) {
      if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة والقوائم")) return;
      const nav = state.ui.nav;
      const to = idx + dir;
      if (!Array.isArray(nav) || to < 0 || to >= nav.length) return;
      const moved = nav[idx];
      nav[idx] = nav[to];
      nav[to] = moved;
      nav.forEach(function (n, i) { n.sortOrder = i + 1; });
      const order = nav.map(function (n) { return n.key; }).join(" > ");
      enqueueWrite("ترتيب القائمة الجانبية", async () => {
        /* صف واحد بايظ ميوقفش الباقي: بنكمل، ونجمع اللي فشل، ونبلّغ في الآخر */
        const failed = [];
        for (let i = 0; i < nav.length; i++) {
          const n = nav[i];
          try {
            if (n.id) {
              await dbUpdate("ui_navigation_items", n.id, { sort_order: i + 1 });
            } else {
              const created = await dbInsert("ui_navigation_items", buildNavInsertRow(n, i + 1));
              if (created && created.id) n.id = created.id;
            }
          } catch (e) {
            failed.push({ label: n.label || n.key, error: e });
          }
        }
        if (failed.length) {
          const first = failed[0].error;
          const err = new Error("فشل حفظ ترتيب " + failed.length + " من " + nav.length + " بند: " +
            failed.map(function (f) { return f.label; }).join("، ") +
            " (" + String((first && first.message) || first || "") + "). أعد التحريك بعد الإصلاح.");
          err.failedItems = failed;
          throw err;
        }
      });
      addAuditLog("الإدارة", "ترتيب القائمة الجانبية", "-", order);
      saveState();
      renderAll();
      showToast("تم حفظ ترتيب القائمة");
    };

    window.saveNavRow = function (idx) {
      if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة والقوائم")) return;
      const row = state.ui.nav[idx];
      if (!row) return;
      row.label = document.getElementById(`navLabel_${idx}`).value.trim() || row.label;
      row.visible = document.getElementById(`navVis_${idx}`).value === "true";
      enqueueWrite("حفظ إعدادات القائمة (" + row.key + ")", async () => {
        const patch = { label_ar: row.label, is_visible: row.visible, sort_order: idx };
        if (row.id) {
          await dbUpdate("ui_navigation_items", row.id, patch);
          return;
        }
        const created = await dbInsert("ui_navigation_items", buildNavInsertRow(row, patch.sort_order));
        row.id = created.id;
      });
      saveState();
      renderAll();
      showToast("تم تحديث إعدادات القائمة");
      /* v151 — تعديل صف في القائمة الجانبية حركة إدارية بتتسجل */
      addAuditLog("الإدارة", "تعديل صف في القائمة الجانبية (" + row.key + ")", "-", row.label);
    };

    window.toggleUserActive = function (userId) {
      /* كل كتابة على profiles في RLS تحتاج is_active_admin() فقط */
      if (!isActiveAdmin()) { showToast("تفعيل وتعطيل المستخدمين متاح لمدير النظام فقط"); return; }
      const u = state.users.find((x) => sameId(x.id, userId));
      if (!u) return;
      if (u.active && u.role === "admin" && activeAdminCount() <= 1) {
        showToast("لا يمكن تعطيل آخر أدمن نشط");
        return;
      }
      u.active = !u.active;
      if (state.currentUser && state.currentUser.id === u.id) {
        state.currentUser.active = u.active;
      }
      enqueueWrite("تغيير حالة المستخدم " + u.fullName, () => dbUpdate("profiles", u.id, { is_active: u.active }));
      addAuditLog("الإدارة", u.active ? "تفعيل مستخدم" : "تعطيل مستخدم", "-", u.fullName);
      saveState();
      renderAll();
    };

    function canRestoreArchived(entry) {
      const policy = entry && Object.values(ARCHIVE_UI_POLICY).find((rule) => rule.table === entry.table);
      if (!policy || !(isActiveAdmin() || policy.restore.some((key) => hasPerm(key)))) return false;
      const row = state[policy.collection].find((item) => sameId(item.id, entry.rawId));
      return canUseArchiveRow(policy, row, false);
    }

    window.restoreArchived = function (idx) { restoreWholeCode(state.archivedItems[idx]); };

    function restoreArchiveEntry(entry) {
      restoreWholeCode(entry);
      return;
    }

    /* v63 — إخراج سطر واحد: مش مستخدمة بعد قاعدة «الكود كله»، ومحفوظة كمرجع. */
    function restoreSingleRowLegacy(entry) {
      if (!entry) return;
      if (!canRestoreArchived(entry)) { showToast("ليست لديك صلاحية إخراج هذا السجل من الأرشيف"); return; }
      const policy = Object.values(ARCHIVE_UI_POLICY).find((rule) => rule.table === entry.table);
      const item = state[policy.collection].find((x) => sameId(x.id, entry.rawId));
      const pendingKey = entry.table + ":" + entry.rawId;
      if (!item || !item.archived || archiveWritesPending.has(pendingKey)) return;
      if (entry.table === "branch_dispatches" && item.hasRestoreMetadata === false) {
        showToast("إخراج الإنزال يحتاج ترحيل الأرشيف v46 لحفظ السبب. لم يتغيّر السجل.");
        return;
      }
      const kind = Object.keys(ARCHIVE_UI_POLICY).find((key) => ARCHIVE_UI_POLICY[key].table === entry.table) || "";
      const note = archiveNoteInput(true);
      if (note === null) return;
      const reason = composeArchiveReason(kind, item, note, true);
      const user = getCurrentUser();
      const now = nowIso();
      // أعمدة الإخراج على transfer_errors وbranch_dispatches يضيفها سكربت v45 قبل استخدام الواجهة.
      const patch = { is_archived: false, unarchive_reason: reason, unarchived_at: now,
        unarchived_by: user.id || null, updated_by: user.id || null, updated_at: now };
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      enqueueWrite("إخراج السجل من الأرشيف " + entry.ref, async () => {
        try {
          await writeArchiveTransition(policy, entry.rawId, patch);
          item.archived = false;
          item.archiveReason = "";
          item.unarchiveReason = reason;
          item.unarchivedAt = now;
          item.unarchivedByName = user.fullName;
          /* v69 — اتشال سطر المراجعة: أعمدة الإخراج على الصف + حدث UNARCHIVED
             اللي بيكتبه تريجر الجدول نفسه. */
          state.archivedItems = buildArchiveList();
          saveState(); renderAll(); showToast("تم إخراج السجل من الأرشيف");
        } catch (error) { showWriteIssue(screen, writeIssueText("إخراج السجل من الأرشيف",error)); }
        finally { archiveWritesPending.delete(pendingKey); }
      });
    };

    /* v66 — حذف كود مؤرشف بقى حذف الكود كله في كتابة واحدة مؤكدة: التحويل وسطوره
       (أخطاء، علاقات، استثناءات، إنزال) وحركات تاريخه. قبل كده كان بيشيل صف التحويل
       لوحده ويسيب باقي السطور معلقة على تحويل مش موجود. */
    const CODE_CHILD_DELETES = [
      ["transfer_errors", "acc_n"],
      ["relations_cases", "barcode_full"],
      ["transfer_exceptions", "barcode_full"],
      ["branch_dispatches", "barcode_full"],
      ["transfer_lifecycle_events", "barcode_full"]
    ];

    /* ============================================================
       v233 — حذف نهائي من الأرشيف: تأكيد واحد بس (موافق / إلغاء)، من غير
       كتابة كلمة «حذف» ولا خانة سبب. النافذة موحّدة (js/screens/confirm-dialog.js)
       وبتستخدمها كل مسارات الحذف من الأرشيف، فردي أو متعدد.
       ============================================================ */
    function archiveAsk(options) {
      if (typeof window.alfaConfirm === "function") return window.alfaConfirm(options);
      const text = String((options && options.text) || "");
      return Promise.resolve(typeof window.confirm === "function" ? window.confirm(text) : false);
    }

    /* التحديد المتعدد: المفتاح table:rawId مش ترتيب الصف، فمايتأثرش بالترتيب
       ولا بإعادة الرسم، وبيتفضّى لما السجل يختفي من القايمة. */
    const archivePicked = new Set();
    function archiveKeyOf(entry) {
      const table = String((entry && entry.table) || "");
      const id = (entry && entry.rawId == null) ? "" : String(entry.rawId);
      return table + ":" + id;
    }
    function archiveCanDelete(entry) {
      /* v233 — السطور المؤرشفة لوحدها (orphan) بقت تتحذف كمان، بكودها وبزرار
         حذف نهائي. اللي ماينفعش يتحدد هو السجل اللي مالوش معرّف في القاعدة. */
      if (!entry || entry.rawId == null) return false;
      return Boolean(isActiveAdmin() || hasPerm("archive.delete"));
    }
    function archivePickPrune() {
      const live = new Set((state.archivedItems || []).map(archiveKeyOf));
      Array.from(archivePicked).forEach(function (k) { if (!live.has(k)) archivePicked.delete(k); });
    }
    function archivePickedEntries() {
      archivePickPrune();
      return (state.archivedItems || []).filter(function (a) { return archivePicked.has(archiveKeyOf(a)); });
    }
    function archiveSyncPickBar() {
      archivePickPrune();
      const n = archivePicked.size;
      const btn = document.getElementById("btnArchiveDeleteSelected");
      if (btn) {
        btn.textContent = "حذف المحدد (" + n + ")";
        btn.disabled = n === 0;
      }
      const all = document.getElementById("archivePickAll");
      if (all) {
        const list = (state.archivedItems || []).filter(archiveCanDelete);
        const picked = list.filter(function (a) { return archivePicked.has(archiveKeyOf(a)); }).length;
        all.checked = list.length > 0 && picked === list.length;
        all.indeterminate = picked > 0 && picked < list.length;
        all.disabled = list.length === 0;
      }
    }
    root.archiveKeyOf = archiveKeyOf;
    root.archiveCanDelete = archiveCanDelete;
    root.archiveSyncPickBar = archiveSyncPickBar;
    root.archivePickedKeys = function () { return Array.from(archivePicked); };
    root.archiveIsPicked = function (key) { return archivePicked.has(String(key || "")); };
    root.archiveClearPicked = function () { archivePicked.clear(); archiveSyncPickBar(); };

    window.archiveTogglePick = function (el) {
      if (!el) return;
      const key = String(el.dataset.archiveKey || "");
      if (!key) return;
      if (el.checked) archivePicked.add(key); else archivePicked.delete(key);
      archiveSyncPickBar();
    };

    window.archiveToggleAll = function (el) {
      const list = (state.archivedItems || []).filter(archiveCanDelete);
      if (el && el.checked) list.forEach(function (a) { archivePicked.add(archiveKeyOf(a)); });
      else list.forEach(function (a) { archivePicked.delete(archiveKeyOf(a)); });
      try { renderAdminPanels(); } catch (e) { archiveSyncPickBar(); }
    };

    async function deleteArchivedCodeWork(entry) {
      const code = String(entry.ref || "");
      const transferId = entry.rawId;
      if (!code || transferId == null) throw new Error("الكود غير معروف — مفيش حذف");
      for (const pair of CODE_CHILD_DELETES) {
        await dbDeleteWhere(pair[0], pair[1], [code]);
      }
      await dbDeleteIds("transfers", [transferId]);
      stateStore.update("archive.transferDeleted", function () {
        state.transfers = state.transfers.filter(x => !sameId(x.id, transferId));
        state.errors = state.errors.filter(x => String(x.accN || "") !== code);
        state.relationsCases = state.relationsCases.filter(x => String(x.barcode || "") !== code);
        state.exceptions = state.exceptions.filter(x => String(x.barcode || "") !== code);
        state.dispatches = state.dispatches.filter(x => String(x.barcode || "") !== code);
        state.lifecycle = state.lifecycle.filter(x => String(x.barcode || "") !== code);
      });
      addAuditLog("الأرشيف", "حذف نهائي من الأرشيف", code, "-");
    }

    async function deleteArchivedRowWork(entry) {
      const id = entry.rawId;
      if (id == null) throw new Error("السجل غير معروف — مفيش حذف");
      await dbDeleteIds(entry.table, [id]);
      if (entry.table === "transfer_errors") state.errors = state.errors.filter(x => !sameId(x.id, id));
      else if (entry.table === "relations_cases") state.relationsCases = state.relationsCases.filter(x => !sameId(x.id, id));
      else if (entry.table === "transfer_exceptions") state.exceptions = state.exceptions.filter(x => !sameId(x.id, id));
      else if (entry.table === "branch_dispatches") state.dispatches = state.dispatches.filter(x => !sameId(x.id, id));
      addAuditLog("الأرشيف", "حذف نهائي من الأرشيف", entry.ref, "-");
    }

    /* الحذف بيمشي في طابور الكتابة زي باقي البرنامج، وبيرجع true لو نجح.
       أخطاء القاعدة بتتعرض من الطابور نفسه (showWriteIssue + تقرير الأعطال). */
    function deleteArchivedEntry(entry) {
      return new Promise(function (resolve) {
        let ok = false;
        enqueueWrite("حذف نهائي من الأرشيف " + (entry.ref || ""), async function () {
          try {
            if (entry.table === "transfers") await deleteArchivedCodeWork(entry);
            else await deleteArchivedRowWork(entry);
            ok = true;
          } finally {
            resolve(ok);
          }
        });
      });
    }

    async function archiveDeleteAfterConfirm(entries) {
      let done = 0;
      for (const entry of entries) {
        const ok = await deleteArchivedEntry(entry);
        if (ok) done += 1;
      }
      state.archivedItems = buildArchiveList();
      entries.forEach(function (e) { archivePicked.delete(archiveKeyOf(e)); });
      saveState(); renderAll();
      archiveSyncPickBar();
      if (done === entries.length) {
        showToast(entries.length === 1 ? "اتحذف نهائي من الأرشيف" : ("اتحذف " + done + " سجل من الأرشيف"));
      } else if (done) {
        showToast("اتحذف " + done + " من " + entries.length + " — الباقي فشل، راجع رسالة الخطأ");
      } else {
        showToast("مفيش حاجة اتحذفت — راجع رسالة الخطأ");
      }
      return done;
    }

    function archiveConfirmText(entries) {
      const codes = entries.map(function (e) { return String(e.ref || "-"); });
      const head = entries.length === 1
        ? ("هيتم حذف «" + codes[0] + "» نهائي من الأرشيف")
        : ("هيتم حذف " + entries.length + " سجل نهائي من الأرشيف:\n" + codes.slice(0, 8).join(" · ") + (codes.length > 8 ? " … وغيرهم" : ""));
      const extra = (entries.length === 1 && entries[0].withRows) ? ("\nمع سطوره المرتبطة: " + entries[0].withRows) : "";
      return head + extra + "\nالحذف نهائي ومش هينفع يترجع.";
    }

    window.deleteArchived = async function (idx) {
      if (!isActiveAdmin() && !hasPerm("archive.delete")) { showToast("الحذف من الأرشيف متاح لمدير النظام أو صاحب الصلاحية فقط"); return; }
      const entry = state.archivedItems[idx];
      if (!entry) return;
      if (!archiveCanDelete(entry)) { showToast("السجل ده مالوش معرّف في القاعدة — مفيش حذف"); return; }
      const ok = await archiveAsk({
        title: "حذف نهائي من الأرشيف",
        badge: String(entry.ref || ""),
        text: archiveConfirmText([entry]),
        okText: "موافق — احذف"
      });
      if (!ok) return;
      await archiveDeleteAfterConfirm([entry]);
    };

    window.archiveDeleteSelected = async function () {
      if (!isActiveAdmin() && !hasPerm("archive.delete")) { showToast("الحذف من الأرشيف متاح لمدير النظام أو صاحب الصلاحية فقط"); return; }
      const picked = archivePickedEntries();
      if (!picked.length) { showToast("مفيش سجلات محددة"); return; }
      /* كلهم أو مفيش: لو سجل واحد مش مسموح، العملية كلها بتتلغي وبنسمّيه */
      const blocked = picked.filter(function (a) { return !archiveCanDelete(a); });
      if (blocked.length) {
        const names = blocked.slice(0, 5).map(function (a) { return String(a.ref || "-"); }).join(" · ");
        showToast("مش هينفع تحذف: " + names + (blocked.length > 5 ? " وغيرهم" : "") + " — العملية اتلغت كلها، شيلهم من التحديد وجرّب تاني");
        return;
      }
      const ok = await archiveAsk({
        title: "حذف نهائي من الأرشيف",
        badge: picked.length + " سجل",
        text: archiveConfirmText(picked),
        okText: "موافق — احذف " + picked.length
      });
      if (!ok) return;
      await archiveDeleteAfterConfirm(picked);
    };

    function syncBranchLookupFields(){
      const isBranch=document.getElementById("lookupTypeSelect").value==="branch";
      document.getElementById("branchCodeField").style.display=isBranch?"flex":"none";
      document.getElementById("lookupValueInput").placeholder=isBranch?"اكتب اسم الفرع...":"اكتب الاسم أو نوع الخطأ...";
      document.querySelectorAll(".lookup-template-link").forEach(a => a.style.display = a.dataset.templateType === document.getElementById("lookupImportType").value ? "inline-flex" : "none");
    }
    function normalizeHeader(v){return String(v||"").trim().toLowerCase().replace(/\s+/g,"_");}
    function lookupSpec(type, value) {
      const id = uuid();
      if (type === "mistake") return { table: "error_catalog", row: { id, mistake_title: value, is_active: true }, idMap: "mistakes" };
      if (type === "relations_rep") return { table: "relations_reps", row: { id, rep_name: value, is_active: true }, idMap: "relationsReps" };
      if (type === "contract") return { table: "contracts", row: { id, contract_name: value, is_active: true }, idMap: "contracts" };
      if (type === "authority") return { table: "exception_authorities", row: { id, person_name: value, is_active: true }, idMap: "authorities" };
      return null;
    }

    /* كتابة القوائم المرجعية: error_catalog تقبل errors.manage_types أو المدير،
       أما branches / contracts / relations_reps / exception_authorities فلا تقبل
       إلا is_active_admin() لأن lookups.manage غير موجود في جدول permissions. */
    function canWriteLookup(type) {
      if (isActiveAdmin()) return true;
      if (type === "mistake") return hasPerm("errors.manage_types");
      return false;
    }

    function publishSavedLookup(spec, saved) {
      if (spec.table === "branches") {
        /* v155 — نفس الكود ما يتكررش: لو موجود (زي القايمة المضمنة) بيتحدّث اسمه */
        const at = BRANCHES.findIndex(function (b) { return String(b.code) === String(spec.row.branch_code); });
        const entry = { code: spec.row.branch_code, name: spec.row.branch_name, id: saved.id };
        if (at >= 0) BRANCHES[at] = entry; else BRANCHES.push(entry);
        stateStore.update("admin.branchSaved", function () { state.branches = BRANCHES; });
        syncParserBranches();
      } else {
        const val = spec.value;
        const arr = state.lookups[spec.idMap];
        if (arr && !arr.includes(val)) arr.push(val);
        lookupIds[spec.idMap][val] = saved.id;
      }
    }
    const pendingLookupCreates = new Set();

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.canRestoreArchived = canRestoreArchived;
  root.canWriteLookup = canWriteLookup;
  root.lookupSpec = lookupSpec;
  root.normalizeHeader = normalizeHeader;
  root.pendingLookupCreates = pendingLookupCreates;
  root.publishSavedLookup = publishSavedLookup;
  root.restoreArchiveEntry = restoreArchiveEntry;
  root.syncBranchLookupFields = syncBranchLookupFields;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.canRestoreArchived = canRestoreArchived;
  root.restoreArchiveEntry = restoreArchiveEntry;
  root.syncBranchLookupFields = syncBranchLookupFields;
  root.normalizeHeader = normalizeHeader;
  root.lookupSpec = lookupSpec;
  root.canWriteLookup = canWriteLookup;
  root.publishSavedLookup = publishSavedLookup;
  root.pendingLookupCreates = pendingLookupCreates;

    /* v216 — لوحة الإدارة: اتقسمت من bindEvents زي ما هي، بنفس الترتيب. */
    function bindAdminPanelEvents() {
      document.getElementById("btnSaveUiConfig").addEventListener("click", guard(() => {
        if (!requirePerm("admin.manage_ui", "ليس لديك صلاحية تعديل إعدادات الواجهة")) return;
        state.ui.appTitle = document.getElementById("cfgAppTitle").value.trim() || "نظام استلام ومتابعة التحويلات";
        state.ui.companyName = document.getElementById("cfgCompanyName").value.trim() || "إدارة المراجعة والفرز";
        state.ui.primaryColor = document.getElementById("cfgPrimaryColor").value || "#0f4c81";
        state.ui.bannerActive = document.getElementById("cfgBannerActive").value === "true";
        state.ui.bannerText = document.getElementById("cfgBannerText").value.trim();
        const actor = getCurrentUser();
        const patch = {
          app_title: state.ui.appTitle,
          company_name: state.ui.companyName,
          primary_color: state.ui.primaryColor,
          theme_mode: state.ui.darkMode ? "dark" : "light",
          announcement_banner: state.ui.bannerText || null,
          is_banner_active: state.ui.bannerActive,
          updated_by: actor.id || null,
          updated_at: nowIso()
        };
        const saveButton = document.getElementById("btnSaveUiConfig");
        if (saveButton.disabled) return;
        saveButton.disabled = true;
        showWriteIssue("admin", "");
        enqueueWrite("حفظ إعدادات الواجهة", async () => {
          try {
            if (uiSettingsId) { await dbUpdate("ui_settings", uiSettingsId, patch); }
            else { const created = await dbInsert("ui_settings", patch); uiSettingsId = created.id; }
          } catch (error) {
            showWriteIssue("admin", writeIssueText("حفظ إعدادات الواجهة", error));
            return;
          } finally { saveButton.disabled = false; }
          addAuditLog("الإدارة", "تحديث إعدادات الواجهة", "-", "-");
          saveState();
          showToast("تم حفظ إعدادات الواجهة");
        });
        applyUiTheme();
      }));
      document.getElementById("lookupTypeSelect").addEventListener("change", guard(syncBranchLookupFields));
      syncBranchLookupFields();
      document.getElementById("lookupImportType").addEventListener("change", guard(syncBranchLookupFields));
      document.getElementById("btnImportLookupExcel").addEventListener("click", guard(importLookupExcel));
      document.getElementById("btnAddLookupItem").addEventListener("click", guard(() => {
        const type=document.getElementById("lookupTypeSelect").value;
        if (!canWriteLookup(type)) { showToast("ليس لديك صلاحية إضافة عناصر لهذه القائمة"); return; }
        const field=document.getElementById("lookupValueInput"), val=field.value.trim();
        if (!val) return;
        const codeField=document.getElementById("lookupBranchCodeInput"), code=codeField.value.trim();
        let spec, key=type+":"+(type==="branch" ? code : val);
        if (pendingLookupCreates.has(key)) return;
        if (type==="branch") {
          if (!/^[1-9]\d{0,2}$/.test(code)) { showToast("كود الفرع يجب أن يكون من رقم إلى 3 أرقام وألا يبدأ بصفر"); return; }
          if (lookupAdminList("branch").some(b=>String(b.code)===String(code))) { showToast("كود الفرع مستخدم بالفعل"); return; }
          spec={table:"branches",row:{id:uuid(),branch_code:code,branch_name:val,is_active:true}};
        } else {
          spec=lookupSpec(type,val);
          if (!spec) return;
          if (lookupAdminList(type).some(x=>x.value===val)) { showToast("القيمة دي موجودة بالفعل في القائمة"); return; }
          spec.value=val;
        }
        pendingLookupCreates.add(key);
        enqueueWrite("إضافة عنصر للقائمة المرجعية",async()=>{
          try {
            const saved=await dbInsert(spec.table,spec.row);
            publishSavedLookup(spec,saved);
            /* v153 — العنصر الجديد يظهر في قائمة الإدارة على طول */
            lookupAdminList(type).push({ id: (saved && saved.id) || spec.row.id,
              value: type === "branch" ? spec.row.branch_name : spec.value,
              code: type === "branch" ? String(spec.row.branch_code) : "", active: true });
            addAuditLog("الإدارة","إضافة عنصر للقائمة",type==="branch"?code:"-",val);
            if (field.value.trim()===val) field.value="";
            if (type==="branch" && codeField.value.trim()===code) codeField.value="";
            saveState(); renderAll(); showToast("تمت إضافة السجل بعد تأكيد الحفظ");
          } finally { pendingLookupCreates.delete(key); }
        });
      }));
      document.getElementById("btnCreateUser").addEventListener("click", guard(async () => {
        if (!isActiveAdmin()) {
          setNewUserMessage("err", "إضافة المستخدمين متاحة لمدير النظام النشط فقط.");
          return;
        }
        const fullName = document.getElementById("newUserFullName").value.trim();
        const username = document.getElementById("newUserUsername").value.trim().toLowerCase();
        const email = document.getElementById("newUserEmail").value.trim().toLowerCase();
        const password = document.getElementById("newUserPassword").value;
        const role = document.getElementById("newUserRole").value;

        if (!fullName) { setNewUserMessage("err", "اكتب اسم الموظف."); return; }
        if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
          setNewUserMessage("err", "اسم المستخدم لازم من 3 إلى 32 حرف إنجليزي صغير أو رقم أو . _ - بدون مسافات.");
          return;
        }
        if (!email) { setNewUserMessage("err", "اكتب الإيميل، أو اكتب اسم المستخدم في خانة الإيميل."); return; }
        if (password.length < 8) { setNewUserMessage("err", "كلمة المرور لازم 8 أحرف على الأقل."); return; }

        const btn = document.getElementById("btnCreateUser");
        btn.disabled = true;
        setNewUserMessage("info", "جارٍ إنشاء الحساب على Supabase...");
        try {
          const result = await callAdminUserFunction({
            full_name: fullName,
            username: username,
            email: email,
            password: password,
            role: role
          });
          const created = result.user;
          state.users.push({
            id: created.id,
            username: created.username,
            fullName: created.full_name,
            role: created.role,
            roleId: created.role_id,
            active: true,
            dataScope: created.role === "admin" || created.role === "supervisor" ? "all" : "own",
            permissions: permsForRoleId(created.role_id, created.role)
          });
          profileNames[created.id] = created.full_name;
          addAuditLog("الإدارة", "إضافة مستخدم جديد", "-", `${created.full_name} (${created.role})`);
          saveState();
          renderAll();
          document.getElementById("newUserFullName").value = "";
          document.getElementById("newUserUsername").value = "";
          document.getElementById("newUserEmail").value = "";
          document.getElementById("newUserPassword").value = "";
          setNewUserMessage("ok", "تم إنشاء المستخدم " + created.full_name + " بحساب دخول على Supabase. يدخل بالإيميل " +
            created.email + " أو باسم المستخدم " + created.username + " مع كلمة المرور التي كتبتها.");
          showToast("تمت إضافة المستخدم");
        } catch (e) {
          setNewUserMessage("err", (e && e.message) || "تعذر إنشاء المستخدم.");
        } finally {
          btn.disabled = false;
        }
      }));
      const changePasswordBtn = document.getElementById("btnChangePassword");
      if (changePasswordBtn) changePasswordBtn.addEventListener("click", guard(() => { window.openPasswordModal(); }));
      const savePasswordBtn = document.getElementById("btnSavePassword");
      if (savePasswordBtn) savePasswordBtn.addEventListener("click", guard(() => { window.savePasswordModal(); }));
      const cancelPasswordBtn = document.getElementById("btnCancelPassword");
      if (cancelPasswordBtn) cancelPasswordBtn.addEventListener("click", guard(() => { window.closePasswordModal(); }));
      const saveErrorEditBtn = document.getElementById("btnSaveErrorEdit");
      if (saveErrorEditBtn) saveErrorEditBtn.addEventListener("click", guard(() => { window.saveErrorEdit(); }));
      const cancelErrorEditBtn = document.getElementById("btnCancelErrorEdit");
      if (cancelErrorEditBtn) cancelErrorEditBtn.addEventListener("click", guard(() => { window.closeErrorEditModal(); }));
      const confirmResolveBtn = document.getElementById("btnConfirmResolve");
      if (confirmResolveBtn) confirmResolveBtn.addEventListener("click", guard(() => { window.confirmErrorResolved(); }));
      const cancelResolveBtn = document.getElementById("btnCancelResolve");
      if (cancelResolveBtn) cancelResolveBtn.addEventListener("click", guard(() => { window.closeResolveConfirm(); }));
      const confirmTransferCaseBtn = document.getElementById("btnConfirmTransferCase");
      if (confirmTransferCaseBtn) confirmTransferCaseBtn.addEventListener("click", guard(() => { window.confirmTransferCase(); }));
      const cancelTransferCaseBtn = document.getElementById("btnCancelTransferCase");
      if (cancelTransferCaseBtn) cancelTransferCaseBtn.addEventListener("click", guard(() => { window.closeTransferCaseModal(); }));
      document.getElementById("btnRefreshMonitor").addEventListener("click", guard(renderAdminPanels));
      const refreshStorageBtn = document.getElementById("btnRefreshStorage");
      if (refreshStorageBtn) refreshStorageBtn.addEventListener("click", guard(() => { loadStorageStats(); }));
      document.getElementById("btnSavePermsModal").addEventListener("click", guard(saveUserPermsModal));
      document.getElementById("btnCancelPermsModal").addEventListener("click", guard(closePermsModal));
    }

  root.bindAdminPanelEvents = bindAdminPanelEvents;
  })(window);
