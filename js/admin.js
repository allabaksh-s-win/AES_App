(function () {
  const cfg = window.AES_CONFIG || {};
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const STATUSES = [["new","New"],["contacted","Contacted"],["qualified","Qualified"],["demo_booked","Demo booked"],["won","Won"],["lost","Lost"]];
  const INTERESTS = ["Edtech - book a demo for my child","ClassSy / ExamSy (SaaS platforms)","IT services","Events & marketing","Community clubs / membership","Partnership / sponsorship","WhatsApp chat","Other"];
  const label = v => (STATUSES.find(s => s[0] === v) || [v, v])[1];
  const today = () => new Date().toISOString().slice(0, 10);

  const demo = new URLSearchParams(location.search).has("demo");
  const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") && !cfg.SUPABASE_URL.includes("__AMPLIFY_") && !cfg.SUPABASE_ANON_KEY.includes("__AMPLIFY_");
  if (!configured && !demo) {
    document.body.innerHTML = `<div class="login"><div class="contact-box" style="width:min(560px,92%)">
      <h2>CRM is not connected yet</h2>
      <p>The dashboard is installed, but it needs a free Supabase database to store leads. Takes about 15 minutes:</p>
      <ol><li>Create a project at supabase.com</li><li>Run <code>supabase/schema.sql</code> in its SQL editor</li>
      <li>Add your staff under Authentication &rarr; Users, then add their email to the <code>staff</code> table</li>
      <li>Paste the Project URL and anon key into <code>js/config.js</code> and redeploy</li></ol>
      <p>Full guide: <code>docs/CRM_SETUP.md</code> in the repo.</p>
      <p><a class="btn" href="admin.html?demo=1">Preview dashboard with sample data</a></p>
      <a href="index.html">&larr; Back to website</a></div></div>`;
    return;
  }

  // Demo mode: in-memory sample data so the dashboard can be previewed with no backend. Nothing is saved.
  function makeDemoClient() {
    const ago = d => new Date(Date.now() - d * 864e5).toISOString(), ymd = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
    const T = {
      leads: [
        { id: "1", created_at: ago(0.1), name: "Sample Parent A", email: "parent.a@example.com", phone: "+971500000001", interest: "Edtech - book a demo for my child", message: "Interested in a phonics demo for my 6 year old.", status: "new", assigned_to: null, follow_up_date: null, source_page: "/index.html", referrer: "https://instagram.com/", utm_source: "instagram", utm_medium: "bio", utm_campaign: "phonics" },
        { id: "2", created_at: ago(1), name: "Sample Entrepreneur B", email: "b@example.com", phone: "+971500000002", interest: "Events & marketing", message: "Want a stand at your next networking meet.", status: "contacted", assigned_to: "Team member", follow_up_date: ymd(-1), source_page: "/contact.html", referrer: null, utm_source: null, utm_medium: null, utm_campaign: null },
        { id: "3", created_at: ago(2), name: "Sample School C", email: "c@example.com", phone: null, interest: "ClassSy / ExamSy (SaaS platforms)", message: "We would like a ClassSy demo for our school.", status: "qualified", assigned_to: "Team member", follow_up_date: ymd(3), source_page: "/classsy.html", referrer: "https://google.com/", utm_source: null, utm_medium: null, utm_campaign: null },
        { id: "4", created_at: ago(3), name: "Sample Parent D", email: null, phone: "+971500000004", interest: "WhatsApp chat", message: "Do you have Arabic classes?", status: "demo_booked", assigned_to: null, follow_up_date: ymd(1), source_page: "/index.html", referrer: null, utm_source: "facebook", utm_medium: "ad", utm_campaign: "back-to-school" },
        { id: "5", created_at: ago(6), name: "Sample Partner E", email: "e@example.com", phone: "+971500000005", interest: "Partnership / sponsorship", message: "Sponsorship packages please.", status: "won", assigned_to: "Team member", follow_up_date: null, source_page: "/contact.html", referrer: null, utm_source: null, utm_medium: null, utm_campaign: null },
        { id: "6", created_at: ago(9), name: "Sample Visitor F", email: "f@example.com", phone: null, interest: "IT services", message: "Need a website quote.", status: "lost", assigned_to: null, follow_up_date: null, source_page: "/services.html", referrer: null, utm_source: null, utm_medium: null, utm_campaign: null }
      ],
      lead_notes: [{ id: "n1", lead_id: "2", body: "Called, asked to follow up with the price list.", author: "demo@example.com", created_at: ago(1) }],
      site_content: [],
      invoices: [{ id: "i1", invoice_number: "AES-2026-0001", client_name: "Sample Client", client_email: "client@example.com", client_phone: "+971500000009", client_company: "Sample School LLC", client_address: "Dubai, UAE", client_trn: null, items: [{ description: "Edtech programme", qty: 2, rate: 500 }], currency: "AED", discount_amount: 0, vat_enabled: false, vat_rate: 5, subtotal: 1000, vat_amount: 0, total: 1000, issue_date: ymd(-5), date_of_supply: ymd(-5), due_date: ymd(9), status: "sent", notes: "Bank transfer within 14 days.", created_by: "demo@example.com" }],
      invoice_payments: [{ id: "pay1", invoice_id: "i1", amount: 500, paid_on: ymd(-1), method: "bank", reference: "Demo transfer", created_by: "demo@example.com" }],
      invoice_payment_proofs: [],
      posts: [{ id: "p1", created_at: ago(2), post_date: ymd(-2), title: "Sample update: new phonics batch starting", body: "This is a demo post.\n\nSecond paragraph.", image_url: null, published: true }]
    };
    const urls = {};
    const query = table => {
      let mode = "select", patch = null, filters = [], ord = null;
      const api = {
        select() { mode = "select"; return api; }, limit() { return api; },
        order(c, o) { ord = [c, o && o.ascending === false ? -1 : 1]; return api; },
        eq(c, v) { filters.push([c, v]); return api; },
        update(p) { mode = "update"; patch = p; return api; }, delete() { mode = "delete"; return api; },
        insert(row) { [].concat(row).forEach(r => T[table].push({ id: "d" + Math.random().toString(36).slice(2), created_at: new Date().toISOString(), ...r })); return Promise.resolve({ data: null, error: null }); },
        upsert(row) { [].concat(row).forEach(r => { const x = T[table].find(y => y.key === r.key); if (x) Object.assign(x, r); else T[table].push({ ...r }); }); return Promise.resolve({ data: null, error: null }); },
        then(resolve) {
          const m = x => filters.every(([c, v]) => x[c] === v); let data = null;
          if (mode === "select") { data = T[table].filter(m); if (ord) data.sort((a, b) => (a[ord[0]] > b[ord[0]] ? 1 : -1) * ord[1]); }
          if (mode === "update") T[table].filter(m).forEach(x => Object.assign(x, patch));
          if (mode === "delete") T[table] = T[table].filter(x => !m(x));
          resolve({ data, error: null });
        }
      };
      return api;
    };
    const res = data => Promise.resolve({ data, error: null });
    return {
      from: query, rpc: () => res(true),
      storage: { from: () => ({ upload: (path, file) => { urls[path] = URL.createObjectURL(file); return res({ path }); }, getPublicUrl: path => ({ data: { publicUrl: urls[path] } }) }) },
      auth: { getSession: () => res({ session: { user: { email: "demo@example.com" } } }), signOut: () => res(null), signInWithPassword: () => res(null) }
    };
  }
  if (!demo && (!window.supabase || typeof window.supabase.createClient !== "function")) {
    document.body.innerHTML = '<div class="login"><div class="contact-box"><h2>Admin connection unavailable</h2><p>The backend authentication library did not load. Check <code>js/backend-shim.js</code> and its deployment.</p><a href="index.html">Back to website</a></div></div>';
    return;
  }
  let sb;
  try {
    sb = demo ? makeDemoClient() : window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  } catch (err) {
    // Never leave a blank page if the backend config is invalid (e.g. build
    // placeholders were not replaced during deployment).
    console.error("AES admin could not start:", err);
    document.body.innerHTML = '<div class="login"><div class="contact-box"><h2>Admin connection unavailable</h2><p>The admin backend is not configured correctly, so sign-in cannot start. Please check the deployed <code>js/config.js</code> values and redeploy.</p><a href="index.html">Back to website</a></div></div>';
    return;
  }
  if (demo) setTimeout(() => {
    const b = document.createElement("div"); b.className = "demo-banner";
    b.textContent = "DEMO MODE - sample data only, nothing is saved. Connect Supabase (docs/CRM_SETUP.md) to use real leads."; document.body.prepend(b);
  }, 0);
  let leads = [], current = null, me = "", myRole = "", myFeatures = [];
  // Access levels + per-user tabs/features (enforced in the database by
  // row-level security; the UI hiding below is only for clarity).
  // Role defaults: super_admin = all tabs, admin = leads/content/posts,
  // content/staff = content/posts. The Super Admin can tick exact tabs
  // per person in Users & access (stored in staff.permissions).
  const ROLE_LABELS = { super_admin: "Super Admin", admin: "Admin", content: "Content", staff: "Staff" };
  const FEATURES = [["leads", "Leads (CRM)"], ["content", "Website content"],
    ["posts", "Updates & news"], ["invoices", "Invoices"], ["users", "Users & access"]];
  const GROUPS = {
    all_access: ["leads", "content", "posts", "invoices", "users"],
    leads_team: ["leads"],
    leads_and_content: ["leads", "content", "posts"],
    content_team: ["content", "posts"],
    content_only: ["content"],
    updates_only: ["posts"]
  };
  const GROUP_LABELS = {
    all_access: "All Access", leads_team: "Leads Team",
    leads_and_content: "Leads + Content", content_team: "Content Team",
    content_only: "Content Only", updates_only: "Updates Only", custom: "Custom"
  };
  const groupForFeatures = feats => Object.keys(GROUPS).find(g =>
    GROUPS[g].length === feats.length && GROUPS[g].every(f => feats.includes(f))) || "custom";
  const roleFeatures = role => role === "super_admin" ? FEATURES.map(f => f[0])
    : role === "admin" ? ["leads", "content", "posts", "invoices"] : ["content", "posts"];
  const effectiveFeatures = u => u.role === "super_admin" ? FEATURES.map(f => f[0])
    : Array.isArray(u.permissions) ? u.permissions : roleFeatures(u.role);
  const canSeeLeads = () => myFeatures.includes("leads");

  const statusOpts = sel => STATUSES.map(([v, l]) => `<option value="${v}"${v === sel ? " selected" : ""}>${l}</option>`).join("");
  $("#f-status").innerHTML = `<option value="">All statuses</option>` + statusOpts("");
  $("#f-interest").innerHTML = `<option value="">All interests</option>` + INTERESTS.map(i => `<option>${esc(i)}</option>`).join("");
  $("#d-status").innerHTML = statusOpts("");

  // ---- auth ----
  async function boot() {
    try {
      const { data, error } = await sb.auth.getSession();
      if (error) throw new Error(error.message || "Could not check your session.");
      if (!data || !data.session) return show("login");
      // Authorisation + access level come from the public.staff table:
      // the signed-in user's id must have a row there, with a role.
      let role = demo ? "super_admin" : "", staffRow = null;
      if (!demo) {
        const { data: rows, error: staffError } = await sb.from("staff").select("*").eq("user_id", data.session.user.id);
        if (staffError) throw new Error(staffError.message || "Could not check staff access.");
        staffRow = rows && rows[0] ? rows[0] : null;
        role = staffRow ? String(staffRow.role || "staff").toLowerCase() : "";
      }
      if (!ROLE_LABELS[role]) { await sb.auth.signOut(); show("login"); $("#login-msg").textContent = "This account is not authorised as staff."; return; }
      myRole = role;
      myFeatures = demo ? FEATURES.map(f => f[0]) : effectiveFeatures({ ...staffRow, role });
      me = data.session.user.email;
      $("#who").textContent = me + " (" + ROLE_LABELS[myRole] + ")";
      show("app");
      applyRoleAccess();
      if (canSeeLeads()) load();
      if (window.AESAdminCms && (myFeatures.includes("content") || myFeatures.includes("posts")))
        AESAdminCms.init(sb, me, myFeatures);
      if (window.AESInvoices && myFeatures.includes("invoices"))
        AESInvoices.init(sb, me);
    } catch (err) {
      // Always fall back to the sign-in form instead of a blank page.
      console.error("AES admin session check failed:", err);
      show("login");
      $("#login-msg").textContent = "Could not connect to the admin backend. Please try again, or check the deployment configuration.";
    }
  }
  const show = id => { $("#login").classList.toggle("hidden", id !== "login"); $("#app").classList.toggle("hidden", id !== "app"); };
  const ALL_TABS = ["dashboard", ...FEATURES.map(f => f[0])];
  function applyRoleAccess() {
    // Dashboard is for every staff member; it only shows data for the
    // tabs/features that person is allowed to access.
    document.querySelectorAll(".tabs button").forEach(btn =>
      btn.classList.toggle("hidden", btn.dataset.tab !== "dashboard" && !myFeatures.includes(btn.dataset.tab)));
    if (myFeatures.includes("users")) loadUsers();
    document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x.dataset.tab === "dashboard"));
    ALL_TABS.forEach(tab => $("#tab-" + tab).classList.toggle("hidden", tab !== "dashboard"));
    renderDashboard();
  }
  function goTab(tab) {
    document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x.dataset.tab === tab));
    ALL_TABS.forEach(x => $("#tab-" + x).classList.toggle("hidden", x !== tab));
    if (tab === "dashboard") renderDashboard();
    if (tab === "users") loadUsers();
    if (tab === "invoices" && window.AESInvoices) AESInvoices.reload();
  }

  // ---- Dashboard overview ----
  async function renderDashboard() {
    const title = $("#dash-title"); if (!title) return;
    const hour = new Date().getHours();
    title.textContent = (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") +
      (me ? ", " + me.split("@")[0] : "");
    $("#dash-sub").textContent = new Date().toLocaleDateString(undefined,
      { weekday: "long", day: "numeric", month: "long", year: "numeric" }) +
      "  |  " + ROLE_LABELS[myRole] + "  |  Tabs: " + myFeatures.join(", ");

    const hasLeads = myFeatures.includes("leads");
    ["dash-status-card", "dash-interest-card", "dash-due-card", "dash-recent-card"]
      .forEach(id => $("#" + id).classList.toggle("hidden", !hasLeads));
    $("#dash-posts-card").classList.toggle("hidden", !myFeatures.includes("posts"));

    if (hasLeads) {
      const weekAgo = Date.now() - 7 * 864e5;
      const stats = [
        [leads.length, "Total leads"],
        [leads.filter(l => (l.created_at || "").slice(0, 10) === today()).length, "New today"],
        [leads.filter(l => new Date(l.created_at) >= weekAgo).length, "New this week"],
        [leads.filter(l => l.status === "new").length, "New / untouched"],
        [leads.filter(isDue).length, "Follow-ups due"],
        [leads.filter(l => l.status === "won").length, "Won"]
      ];
      $("#dash-stats").innerHTML = stats.map(([n, s]) => `<div><b>${n}</b><span>${s}</span></div>`).join("");

      const bars = (rows, el) => {
        const max = Math.max(1, ...rows.map(r => r[1]));
        el.innerHTML = rows.length ? rows.map(([name, n]) =>
          `<div class="dash-bar"><span>${esc(name)}</span><span class="track"><span class="fill" style="display:block;width:${Math.round(n / max * 100)}%"></span></span><b>${n}</b></div>`).join("")
          : '<p class="muted">No leads yet.</p>';
      };
      bars(STATUSES.map(([v, l]) => [l, leads.filter(x => x.status === v).length]).filter(r => r[1]), $("#dash-status"));
      const byInterest = {};
      leads.forEach(l => { const k = l.interest || "(blank)"; byInterest[k] = (byInterest[k] || 0) + 1; });
      bars(Object.entries(byInterest).sort((a, b) => b[1] - a[1]).slice(0, 6), $("#dash-interest"));

      const due = leads.filter(isDue).sort((a, b) => a.follow_up_date.localeCompare(b.follow_up_date)).slice(0, 8);
      $("#dash-due").innerHTML = due.length ? due.map(l =>
        `<div class="dash-item"><button data-lead="${esc(l.id)}">${esc(l.name || "(no name)")}</button><span class="due">${esc(l.follow_up_date)}</span></div>`).join("")
        : '<p class="muted">Nothing due. All caught up.</p>';
      $("#dash-recent").innerHTML = leads.slice(0, 8).map(l =>
        `<div class="dash-item"><button data-lead="${esc(l.id)}">${esc(l.name || "(no name)")}</button><span class="muted">${esc(label(l.status))} | ${esc((l.created_at || "").slice(0, 10))}</span></div>`).join("")
        || '<p class="muted">No leads yet.</p>';
    } else {
      $("#dash-stats").innerHTML = "";
    }

    if (myFeatures.includes("posts")) {
      const { data, error } = await sb.from("posts").select("*").order("post_date", { ascending: false }).limit(5);
      $("#dash-posts").innerHTML = error ? `<p class="muted">${esc(error.message)}</p>`
        : (data || []).length ? data.map(post =>
          `<div class="dash-item"><span>${esc(post.title)}</span><span class="muted">${esc(post.post_date || "")} | ${post.published ? "Published" : "Draft"}</span></div>`).join("")
        : '<p class="muted">No updates yet.</p>';
    }

    const actions = [["__addlead", "+ Add lead manually"]];
    if (hasLeads) actions.push(["leads", "Open Leads (CRM)"], ["__excel", "Export Excel"], ["__pdf", "PDF report"]);
    if (myFeatures.includes("content")) actions.push(["content", "Edit website content"]);
    if (myFeatures.includes("posts")) actions.push(["posts", "Add an update"]);
    if (myFeatures.includes("invoices")) actions.push(["invoices", "Invoices"]);
    if (myFeatures.includes("users")) actions.push(["users", "Manage users & access"]);
    actions.push(["__site", "View live website"]);
    $("#dash-actions").innerHTML = actions.map(([go, text]) =>
      `<button class="btn ghost sm" data-go="${go}">${text}</button>`).join("");
  }
  $("#dash-refresh").addEventListener("click", async () => { if (canSeeLeads()) await load(); renderDashboard(); });
  $("#tab-dashboard").addEventListener("click", e => {
    const leadBtn = e.target.closest("[data-lead]");
    if (leadBtn) return openLead(leadBtn.dataset.lead);
    const go = e.target.closest("[data-go]")?.dataset.go;
    if (!go) return;
    if (go === "__addlead") openAddLead();
    else if (go === "__excel") $("#export-excel").click();
    else if (go === "__pdf") $("#export-pdf").click();
    else if (go === "__site") window.open("index.html", "_blank");
    else goTab(go);
  });

  // ---- Users & access (Super Admin only; enforced by database policies) ----
  const umsg = (t, err) => { const m = $("#u-msg"); if (m) { m.textContent = t; m.className = "form-msg " + (err ? "err" : "ok"); } };
  async function loadUsers() {
    if (demo) { $("#u-rows").innerHTML = '<tr><td colspan="6" class="muted">User management is not available in demo mode.</td></tr>'; return; }
    const { data, error } = await sb.from("staff").select("*").order("email");
    if (error) return umsg("Could not load users: " + error.message, true);
    const roleOpts = sel => [["super_admin", "Super Admin"], ["admin", "Admin"], ["content", "Content"]]
      .map(([v, l]) => `<option value="${v}"${v === sel || (sel === "staff" && v === "content") ? " selected" : ""}>${l}</option>`).join("");
    const permBoxes = u => {
      const feats = effectiveFeatures(u), lock = u.email === me || u.role === "super_admin";
      return `<div class="u-perms">` + FEATURES.map(([v, l]) =>
        `<label><input type="checkbox" class="u-perm" value="${v}"${feats.includes(v) ? " checked" : ""}${lock ? " disabled" : ""}> ${l}</label>`).join("") + "</div>";
    };
    const query = ($("#u-search").value || "").trim().toLowerCase();
    const groupOpts = u => {
      const current = u.staff_group || groupForFeatures(effectiveFeatures(u));
      return Object.keys(GROUP_LABELS).map(g =>
        `<option value="${g}"${g === current ? " selected" : ""}>${GROUP_LABELS[g]}</option>`).join("");
    };
    $("#u-rows").innerHTML = (data || [])
      .filter(u => !query || String(u.email || "").toLowerCase().includes(query))
      .map(u => {
      const isMe = u.email === me;
      return `<tr data-id="${esc(u.user_id)}"><td>${esc(u.email)}${isMe ? " (you)" : ""}</td>
        <td><select class="u-role" ${isMe ? "disabled" : ""}>${roleOpts(u.role)}</select></td>
        <td><select class="u-group" ${isMe ? "disabled" : ""}>${groupOpts(u)}</select></td>
        <td>${permBoxes(u)}</td>
        <td><button class="btn sm u-save" ${isMe ? "disabled" : ""}>Save</button></td>
        <td><button class="btn ghost sm danger u-remove" ${isMe ? "disabled" : ""}>Remove access</button></td></tr>`;
    }).join("") || '<tr><td colspan="6" class="muted">No staff users match.</td></tr>';
  }
  $("#u-rows").addEventListener("change", e => {
    const tr = e.target.closest("tr[data-id]"); if (!tr) return;
    if (e.target.classList.contains("u-group") && GROUPS[e.target.value]) {
      tr.querySelectorAll(".u-perm").forEach(x => { x.checked = GROUPS[e.target.value].includes(x.value); });
    } else if (e.target.classList.contains("u-perm")) {
      const feats = [...tr.querySelectorAll(".u-perm:checked")].map(x => x.value);
      tr.querySelector(".u-group").value = groupForFeatures(feats);
    }
  });
  $("#u-search").addEventListener("input", () => loadUsers());
  $("#u-rows").addEventListener("click", async e => {
    const tr = e.target.closest("tr[data-id]"); if (!tr) return;
    const userId = tr.dataset.id, email = tr.querySelector("td").textContent;
    if (e.target.classList.contains("u-save")) {
      const role = tr.querySelector(".u-role").value;
      const permissions = role === "super_admin" ? FEATURES.map(f => f[0])
        : [...tr.querySelectorAll(".u-perm:checked")].map(x => x.value);
      if (!permissions.length) return umsg("Choose at least one tab/feature for this user, or remove their access.", true);
      const staff_group = role === "super_admin" ? "all_access" : groupForFeatures(permissions);
      const { error } = await sb.from("staff").update({ role, permissions, staff_group }).eq("user_id", userId);
      if (error) return umsg("Could not update: " + error.message, true);
      umsg(`Updated ${email} to ${ROLE_LABELS[role]}. They should sign out and back in to see the change.`);
      loadUsers();
    } else if (e.target.classList.contains("u-remove")) {
      if (!confirm(`Remove admin access for ${email}? Their login account stays in Amplify Authentication, but they will no longer be authorised as staff.`)) return;
      const { error } = await sb.from("staff").delete().eq("user_id", userId);
      if (error) return umsg("Could not remove: " + error.message, true);
      umsg(`Removed access for ${email}.`);
      loadUsers();
    }
  });
  // Role presets tick the matching tabs; the Super Admin can then adjust.
  const setCreatePerms = feats => {
    document.querySelectorAll("#u-create-perms input").forEach(x => { x.checked = feats.includes(x.value); });
    $("#u-create-group").value = groupForFeatures(feats);
  };
  $("#u-create-role").addEventListener("change", e => setCreatePerms(roleFeatures(e.target.value)));
  $("#u-create-group").addEventListener("change", e => {
    if (GROUPS[e.target.value]) setCreatePerms(GROUPS[e.target.value]);
  });
  document.querySelectorAll("#u-create-perms input").forEach(x => x.addEventListener("change", () => {
    const feats = [...document.querySelectorAll("#u-create-perms input:checked")].map(i => i.value);
    $("#u-create-group").value = groupForFeatures(feats);
  }));
  $("#u-create").addEventListener("submit", async e => {
    e.preventDefault();
    const name = $("#u-create-name").value.trim(), email = $("#u-create-email").value.trim();
    const password = $("#u-create-password").value, role = $("#u-create-role").value;
    const permissions = role === "super_admin" ? FEATURES.map(f => f[0])
      : [...document.querySelectorAll("#u-create-perms input:checked")].map(x => x.value);
    if (!permissions.length) return umsg("Choose at least one tab/feature for the new user.", true);
    umsg("Creating user...");
    const { data, error } = await sb.auth.createUser({ name, email, password });
    if (error) return umsg("Could not create user: " + error.message, true);
    const staff_group = role === "super_admin" ? "all_access" : groupForFeatures(permissions);
    const { error: staffError } = await sb.from("staff")
      .insert({ user_id: data.user.id, email, role, permissions, staff_group });
    if (staffError) return umsg(`Login account created for ${email}, but access could not be saved: ${staffError.message}. Add them with the form below using their user ID from Amplify > Authentication.`, true);
    umsg(`Created ${email} as ${ROLE_LABELS[role]} in group ${GROUP_LABELS[staff_group]} with tabs: ${permissions.join(", ")}. Share the temporary password securely; they may need to verify their email before first sign-in.`);
    e.target.reset();
    setCreatePerms(GROUPS.content_team);
    loadUsers();
  });
  $("#u-add").addEventListener("submit", async e => {
    e.preventDefault();
    const row = { user_id: $("#u-new-id").value.trim(), email: $("#u-new-email").value.trim(), role: $("#u-new-role").value };
    const { error } = await sb.from("staff").insert(row);
    if (error) return umsg("Could not add: " + error.message + " (if this user already has access, change their level in the list above instead)", true);
    umsg(`Added ${row.email} as ${ROLE_LABELS[row.role]}.`);
    e.target.reset(); loadUsers();
  });
  $("#login-form").addEventListener("submit", async e => {
    e.preventDefault(); $("#login-msg").textContent = "";
    try {
      const { error } = await sb.auth.signInWithPassword({ email: $("#email").value.trim(), password: $("#password").value });
      if (error) return $("#login-msg").textContent = error.message;
      boot();
    } catch (err) {
      console.error("AES admin sign-in failed:", err);
      $("#login-msg").textContent = "Could not connect to the admin backend. Please try again.";
    }
  });
  $("#logout").onclick = async () => { await sb.auth.signOut(); if (demo) location.href = "index.html"; else location.reload(); };

  // ---- data ----
  async function load() {
    const { data, error } = await sb.from("leads").select("*").order("created_at", { ascending: false }).limit(2000);
    if (error) { alert("Could not load leads: " + error.message); return; }
    leads = data; render(); renderDashboard();
  }
  const isDue = l => l.follow_up_date && l.follow_up_date <= today() && !["won", "lost"].includes(l.status);
  const filtered = () => {
    const q = $("#q").value.toLowerCase(), st = $("#f-status").value, it = $("#f-interest").value, due = $("#f-due").checked;
    return leads.filter(l => (!st || l.status === st) && (!it || l.interest === it) && (!due || isDue(l)) &&
      (!q || [l.name, l.email, l.phone, l.message, l.utm_source].join(" ").toLowerCase().includes(q)));
  };
  function render() {
    const week = Date.now() - 7 * 864e5, won = leads.filter(l => l.status === "won").length;
    $("#stats").innerHTML = [
      [leads.length, "Total leads"], [leads.filter(l => l.status === "new").length, "New / untouched"],
      [leads.filter(l => new Date(l.created_at) > week).length, "Last 7 days"], [leads.filter(isDue).length, "Follow-ups due"],
      [won, "Won"], [leads.length ? Math.round(won / leads.length * 100) + "%" : "0%", "Conversion"]
    ].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join("");
    const rows = filtered();
    $("#empty").classList.toggle("hidden", rows.length > 0);
    $("#rows").innerHTML = rows.map(l => `<tr data-id="${l.id}">
      <td>${new Date(l.created_at).toLocaleDateString()}<br><span class="muted">${new Date(l.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></td>
      <td><b>${esc(l.name)}</b></td>
      <td>${l.email ? `<a href="mailto:${esc(l.email)}">${esc(l.email)}</a><br>` : ""}${l.phone ? `<a target="_blank" rel="noopener" href="https://wa.me/${esc(l.phone.replace(/\D/g, ""))}">${esc(l.phone)}</a>` : ""}</td>
      <td>${esc(l.interest || "-")}</td>
      <td><span class="pill">${esc(l.utm_source || (l.referrer ? safeHost(l.referrer) : "direct"))}</span><br><span class="muted">${esc(l.source_page || "")}</span></td>
      <td><select class="st">${statusOpts(l.status)}</select></td>
      <td class="${isDue(l) ? "due" : ""}">${esc(l.follow_up_date || "-")}</td>
      <td><button class="btn ghost sm open">Open</button></td></tr>`).join("");
  }
  const safeHost = u => { try { return new URL(u).hostname; } catch (e) { return "referral"; } };
  ["#q", "#f-status", "#f-interest", "#f-due"].forEach(s => $(s).addEventListener("input", render));
  $("#reload").onclick = load;

  $("#rows").addEventListener("change", async e => {
    if (!e.target.classList.contains("st")) return;
    const id = e.target.closest("tr").dataset.id, status = e.target.value;
    const { error } = await sb.from("leads").update({ status }).eq("id", id);
    if (error) return alert(error.message);
    leads.find(l => l.id === id).status = status; render();
  });
  $("#rows").addEventListener("click", e => { if (e.target.classList.contains("open")) openLead(e.target.closest("tr").dataset.id); });

  // ---- detail dialog ----
  async function openLead(id) {
    current = leads.find(l => l.id === id); const l = current;
    $("#d-name").textContent = l.name;
    $("#d-info").innerHTML = [["Email", l.email], ["Phone", l.phone], ["Interest", l.interest], ["Message", l.message],
      ["Page", l.source_page], ["Referrer", l.referrer], ["Campaign", [l.utm_source, l.utm_medium, l.utm_campaign].filter(Boolean).join(" / ")],
      ["Received", new Date(l.created_at).toLocaleString()]].map(([k, v]) => `<span class="k">${k}</span><span>${esc(v || "-")}</span>`).join("");
    $("#d-status").value = l.status; $("#d-assigned").value = l.assigned_to || ""; $("#d-follow").value = l.follow_up_date || "";
    $("#d-newnote").value = ""; $("#dlg").showModal(); loadNotes();
  }
  async function loadNotes() {
    const { data, error } = await sb.from("lead_notes").select("*").eq("lead_id", current.id).order("created_at");
    $("#d-notes").innerHTML = error ? esc(error.message) : data.length ? data.map(n => `<div class="note-item">${esc(n.body)}<small>${esc(n.author || "")} &middot; ${new Date(n.created_at).toLocaleString()}</small></div>`).join("") : '<p class="muted">No notes yet.</p>';
  }
  $("#d-save").onclick = async () => {
    const patch = { status: $("#d-status").value, assigned_to: $("#d-assigned").value.trim() || null, follow_up_date: $("#d-follow").value || null };
    const { error } = await sb.from("leads").update(patch).eq("id", current.id);
    if (error) return alert(error.message);
    Object.assign(current, patch); render(); $("#dlg").close();
  };
  $("#d-addnote").onclick = async () => {
    const body = $("#d-newnote").value.trim(); if (!body) return;
    const { error } = await sb.from("lead_notes").insert({ lead_id: current.id, body, author: me });
    if (error) return alert(error.message);
    $("#d-newnote").value = ""; loadNotes();
  };
  $("#d-delete").onclick = async () => {
    if (!confirm("Permanently delete this lead and its notes?")) return;
    const { error } = await sb.from("leads").delete().eq("id", current.id);
    if (error) return alert(error.message);
    leads = leads.filter(l => l.id !== current.id); render(); $("#dlg").close();
  };

  // ---- Add a lead manually (admin + all staff) ----
  $("#al-interest").innerHTML = INTERESTS.map(i => `<option>${esc(i)}</option>`).join("");
  $("#al-status").innerHTML = statusOpts("new");
  function openAddLead() {
    $("#al-msg").textContent = "";
    $("#add-lead-dlg").showModal();
  }
  $("#add-lead").addEventListener("click", openAddLead);
  $("#al-cancel").addEventListener("click", () => $("#add-lead-dlg").close());
  $("#add-lead-form").addEventListener("submit", async e => {
    e.preventDefault();
    const msg = $("#al-msg");
    const email = $("#al-email").value.trim() || null;
    const phone = $("#al-phone").value.trim() || null;
    if (!email && !phone) { msg.textContent = "Please add an email address or a phone number."; msg.className = "form-msg err"; return; }
    const source = $("#al-source").value.trim();
    const lead = {
      name: $("#al-name").value.trim(),
      email, phone,
      interest: $("#al-interest").value,
      message: $("#al-message").value.trim() || null,
      status: $("#al-status").value,
      assigned_to: $("#al-assigned").value.trim() || null,
      follow_up_date: $("#al-follow").value || null,
      source_page: "admin manual entry",
      utm_source: source ? source.slice(0, 80) : "manual",
      consent: $("#al-consent").value === "true"
    };
    msg.textContent = "Saving..."; msg.className = "form-msg";
    const { error } = await sb.from("leads").insert(lead);
    if (error) { msg.textContent = "Could not save lead: " + error.message; msg.className = "form-msg err"; return; }
    e.target.reset();
    $("#al-interest").selectedIndex = 0; $("#al-status").value = "new";
    $("#add-lead-dlg").close();
    if (canSeeLeads()) { await load(); goTab("leads"); }
    else alert("Lead saved. Thank you - the team with Leads access will follow up.");
  });

  // ---- Excel + PDF report (respect the current search/filters) ----
  $("#export-excel").onclick = () => {
    if (window.AESExport) AESExport.excel(filtered());
  };
  $("#export-pdf").onclick = () => {
    if (!window.AESExport) return;
    const rows = filtered();
    const countBy = key => {
      const counts = {};
      rows.forEach(l => { const k = l[key] || "(blank)"; counts[k] = (counts[k] || 0) + 1; });
      return Object.entries(counts).sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k}: ${v}`).join(", ") || "none";
    };
    AESExport.pdf(rows, [
      ["Total leads (all)", leads.length],
      ["Leads in this report (current filters)", rows.length],
      ["Follow-ups due", rows.filter(isDue).length],
      ["By status", countBy("status")],
      ["By interest", countBy("interest")]
    ]);
  };

  document.querySelectorAll(".tabs button").forEach(b =>
    b.addEventListener("click", () => goTab(b.dataset.tab)));
  boot();
})();
