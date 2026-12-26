(function () {
  const cfg = window.AES_CONFIG || {};
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  // Status keeps its old values (plus Interested / Connect in future) so
  // existing leads, filters and reports keep working. Sales stage is the
  // same journey with "New lead" wording; the two are kept in sync on save.
  const STATUSES = [["new","New"],["contacted","Contacted"],["interested","Interested"],["qualified","Qualified"],["demo_booked","Demo booked"],["connect_future","Connect in future"],["won","Won"],["lost","Lost"]];
  const STAGES = [["new_lead","New lead"],["contacted","Contacted"],["interested","Interested"],["qualified","Qualified"],["demo_booked","Demo booked"],["connect_future","Connect in future"],["won","Won"],["lost","Lost"]];
  const INTERESTS = ["Edtech - book a demo for my child","ClassSy / ExamSy (SaaS platforms)","IT services","Events & marketing","Community clubs / membership","Partnership / sponsorship","WhatsApp chat","Other"];
  const VERTICALS = ["EdTech","Community Clubs & Chapters","Events & Marketing","Milestones","Podcast Chai Shai","Web Services","Ventures","CSR","Other"];
  const LEAD_SOURCES = ["Website","WhatsApp","Phone call","Walk-in","Event","Referral","Instagram","Facebook","LinkedIn","Google","Partner","Other"];
  const TEMPS = [["hot","Hot"],["warm","Warm"],["cold","Cold"]];
  const PAYMENT_TERMS = [["full","Full payment"],["instalments","Instalments"],["recurring","Recurring"]];
  // Columns added by migrations/20261226140000_crm_phase1.sql. Before that
  // SQL is run in production, saves retry without them (core lead kept).
  const CRM_COLUMNS = ["company_name","designation","lead_source","business_vertical","project_package","lead_temperature","sales_stage","original_package_price","quoted_amount","final_confirmed_amount","amount_received","payment_terms","payment_due_date","instalment_count","instalment_amount"];
  const CRM_SETUP_NOTICE = "Run CRM setup SQL to save commercial details (Amplify SQL Editor, production branch: migrations/20261226140000_crm_phase1.sql).";
  const label = v => (STATUSES.find(s => s[0] === v) || [v, v])[1];
  const stageLabel = v => (STAGES.find(s => s[0] === v) || [v, label(v)])[1];
  const tempLabel = v => (TEMPS.find(t => t[0] === v) || [v, v || ""])[1];
  const termsLabel = v => (PAYMENT_TERMS.find(t => t[0] === v) || [v, v || ""])[1];
  const stageForStatus = st => st === "new" ? "new_lead" : (st || "new_lead");
  const statusForStage = sg => sg === "new_lead" ? "new" : (sg || "new");
  // Pre-migration the database only accepts the old status list.
  const legacyStatus = st => ["interested","connect_future"].includes(st) ? "contacted" : st;
  const num = v => v === null || v === undefined || v === "" ? null : Number(v);
  const aed = v => v === null || v === undefined || isNaN(Number(v)) ? "-" :
    "AED " + Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 });
  const outstandingOf = l => num(l.final_confirmed_amount) === null ? null :
    num(l.final_confirmed_amount) - (num(l.amount_received) || 0);
  const discountOf = l => num(l.original_package_price) === null || num(l.final_confirmed_amount) === null ? null :
    num(l.original_package_price) - num(l.final_confirmed_amount);
  const isCrmSchemaError = error => {
    const m = String((error && error.message) || error || "");
    return /column|schema cache|does not exist|unknown field|pgrst204|42703|check constraint|leads_status_check/i.test(m) ||
      CRM_COLUMNS.some(c => m.includes(c));
  };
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
        { id: "1", created_at: ago(0.1), name: "Sample Parent A", email: "parent.a@example.com", phone: "+971500000001", interest: "Edtech - book a demo for my child", message: "Interested in a phonics demo for my 6 year old.", status: "new", assigned_to: null, follow_up_date: null, source_page: "/index.html", referrer: "https://instagram.com/", utm_source: "instagram", utm_medium: "bio", utm_campaign: "phonics", company_name: null, designation: "Parent", lead_source: "Instagram", business_vertical: "EdTech", project_package: "Phonics 1-to-1", lead_temperature: "hot", sales_stage: "new_lead", original_package_price: 1200, quoted_amount: 1000, final_confirmed_amount: null, amount_received: null, payment_terms: "instalments", payment_due_date: ymd(7), instalment_count: 3, instalment_amount: null },
        { id: "2", created_at: ago(1), name: "Sample Entrepreneur B", email: "b@example.com", phone: "+971500000002", interest: "Events & marketing", message: "Want a stand at your next networking meet.", status: "interested", assigned_to: "Team member", follow_up_date: ymd(-1), source_page: "/contact.html", referrer: null, utm_source: null, utm_medium: null, utm_campaign: null, company_name: "Sample Ventures LLC", designation: "Founder", lead_source: "Event", business_vertical: "Events & Marketing", project_package: "Founders Documentary Season 2", lead_temperature: "warm", sales_stage: "interested", original_package_price: 15000, quoted_amount: 12000, final_confirmed_amount: null, amount_received: null, payment_terms: "full", payment_due_date: null, instalment_count: null, instalment_amount: null },
        { id: "3", created_at: ago(2), name: "Sample School C", email: "c@example.com", phone: "+971500000003", interest: "ClassSy / ExamSy (SaaS platforms)", message: "We would like a demo for our school.", status: "qualified", assigned_to: "Team member", follow_up_date: ymd(3), source_page: "/classsy.html", referrer: "https://google.com/", utm_source: null, utm_medium: null, utm_campaign: null, company_name: "Sample School", designation: "Principal", lead_source: "Google", business_vertical: "EdTech", project_package: "School tutoring programme", lead_temperature: "warm", sales_stage: "qualified", original_package_price: null, quoted_amount: 8000, final_confirmed_amount: null, amount_received: null, payment_terms: null, payment_due_date: null, instalment_count: null, instalment_amount: null },
        { id: "4", created_at: ago(3), name: "Sample Parent D", email: null, phone: "+971500000004", interest: "WhatsApp chat", message: "Do you have Arabic classes?", status: "demo_booked", assigned_to: null, follow_up_date: ymd(1), source_page: "/index.html", referrer: null, utm_source: "facebook", utm_medium: "ad", utm_campaign: "back-to-school", company_name: null, designation: "Parent", lead_source: "WhatsApp", business_vertical: "EdTech", project_package: "Arabic classes", lead_temperature: "hot", sales_stage: "demo_booked", original_package_price: 900, quoted_amount: 900, final_confirmed_amount: 750, amount_received: 250, payment_terms: "instalments", payment_due_date: ymd(10), instalment_count: 3, instalment_amount: 250 },
        { id: "5", created_at: ago(6), name: "Sample Partner E", email: "e@example.com", phone: "+971500000005", interest: "Partnership / sponsorship", message: "Sponsorship packages please.", status: "won", assigned_to: "Team member", follow_up_date: null, source_page: "/contact.html", referrer: null, utm_source: null, utm_medium: null, utm_campaign: null, company_name: "Sample Holdings", designation: "CEO", lead_source: "Referral", business_vertical: "Ventures", project_package: "Annual sponsorship", lead_temperature: "hot", sales_stage: "won", original_package_price: 25000, quoted_amount: 20000, final_confirmed_amount: 18000, amount_received: 9000, payment_terms: "instalments", payment_due_date: ymd(14), instalment_count: 2, instalment_amount: 9000 },
        { id: "6", created_at: ago(9), name: "Sample Visitor F", email: "f@example.com", phone: "+971500000006", interest: "IT services", message: "Need a website quote, budget next quarter.", status: "connect_future", assigned_to: null, follow_up_date: ymd(30), source_page: "/services.html", referrer: null, utm_source: null, utm_medium: null, utm_campaign: null, company_name: "Sample Trading", designation: "Manager", lead_source: "Website", business_vertical: "Web Services", project_package: "Company website", lead_temperature: "cold", sales_stage: "connect_future", original_package_price: null, quoted_amount: 6000, final_confirmed_amount: null, amount_received: null, payment_terms: null, payment_due_date: null, instalment_count: null, instalment_amount: null },
        { id: "7", created_at: ago(12), name: "Sample Guest G", email: "g@example.com", phone: "+971500000007", interest: "Other", message: "Podcast guest enquiry, no reply.", status: "lost", assigned_to: null, follow_up_date: null, source_page: "/podcast.html", referrer: null, utm_source: null, utm_medium: null, utm_campaign: null, company_name: null, designation: null, lead_source: "LinkedIn", business_vertical: "Podcast Chai Shai", project_package: "Chai Shai guest slot", lead_temperature: "cold", sales_stage: "lost", original_package_price: null, quoted_amount: null, final_confirmed_amount: null, amount_received: null, payment_terms: null, payment_due_date: null, instalment_count: null, instalment_amount: null }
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
  $("#f-status").innerHTML = `<option value="">All stages / statuses</option>` + statusOpts("");
  $("#f-vertical").innerHTML = `<option value="">All verticals</option>` + VERTICALS.map(v => `<option>${esc(v)}</option>`).join("");
  $("#f-temp").innerHTML = `<option value="">All temperatures</option>` + TEMPS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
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
  // Save a lead with the CRM Phase 1 fields. If the production database
  // does not have those columns yet (setup SQL not run), retry with only
  // the legacy fields so the core lead is never lost, and tell the user.
  // Returns { error, usedFallback }.
  async function saveLeadRow(full, legacy, id) {
    const attempt = row => id ? sb.from("leads").update(row).eq("id", id) : sb.from("leads").insert(row);
    const { error } = await attempt(full);
    if (!error) return { error: null, usedFallback: false };
    if (!isCrmSchemaError(error)) return { error, usedFallback: false };
    const retry = await attempt(legacy);
    return { error: retry.error || null, usedFallback: !retry.error };
  }
  const legacyOf = row => {
    const out = {};
    Object.keys(row).forEach(k => { if (!CRM_COLUMNS.includes(k)) out[k] = row[k]; });
    if (out.status) out.status = legacyStatus(out.status);
    return out;
  };
  async function load() {
    const { data, error } = await sb.from("leads").select("*").order("created_at", { ascending: false }).limit(2000);
    if (error) { alert("Could not load leads: " + error.message); return; }
    leads = data || [];
    // select("*") is safe either way; missing keys mean setup SQL not run.
    const notice = $("#crm-notice");
    if (notice) {
      const missing = leads.length > 0 && !("business_vertical" in leads[0]);
      notice.classList.toggle("hidden", !missing);
      if (missing) notice.textContent = "CRM commercial fields are not set up in the database yet. Leads still save as before. " + CRM_SETUP_NOTICE;
    }
    render(); renderDashboard();
  }
  const isDue = l => l.follow_up_date && l.follow_up_date <= today() && !["won", "lost"].includes(l.status);
  const filtered = () => {
    const q = $("#q").value.toLowerCase(), st = $("#f-status").value, it = $("#f-interest").value,
      vt = $("#f-vertical").value, tp = $("#f-temp").value, due = $("#f-due").checked;
    return leads.filter(l => (!st || l.status === st) && (!it || l.interest === it) &&
      (!vt || l.business_vertical === vt) && (!tp || l.lead_temperature === tp) && (!due || isDue(l)) &&
      (!q || [l.name, l.company_name, l.designation, l.email, l.phone, l.message, l.business_vertical,
        l.project_package, l.lead_source, l.utm_source].join(" ").toLowerCase().includes(q)));
  };
  function render() {
    const week = Date.now() - 7 * 864e5, won = leads.filter(l => l.status === "won").length;
    const outstandingTotal = leads.reduce((sum, l) => sum + Math.max(0, outstandingOf(l) || 0), 0);
    const wonValue = leads.filter(l => l.status === "won")
      .reduce((sum, l) => sum + (num(l.final_confirmed_amount) || 0), 0);
    $("#stats").innerHTML = [
      [leads.length, "Total leads"], [leads.filter(l => l.status === "new").length, "New / untouched"],
      [leads.filter(l => new Date(l.created_at) > week).length, "Last 7 days"], [leads.filter(isDue).length, "Follow-ups due"],
      [leads.filter(l => l.lead_temperature === "hot").length, "Hot leads"],
      [won, "Won"], [leads.length ? Math.round(won / leads.length * 100) + "%" : "0%", "Conversion"],
      [aed(wonValue), "Won value (final)"], [aed(outstandingTotal), "Outstanding (AED)"]
    ].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join("");
    const rows = filtered();
    $("#empty").classList.toggle("hidden", rows.length > 0);
    $("#rows").innerHTML = rows.map(l => {
      const out = outstandingOf(l), fin = num(l.final_confirmed_amount), rec = num(l.amount_received);
      const comm = fin === null && num(l.quoted_amount) === null ? '<span class="muted">-</span>' :
        `<span class="comm">${fin !== null ? "Final " + aed(fin) : "Quoted " + aed(l.quoted_amount)}` +
        (rec !== null ? `<br>Received ${aed(rec)}` : "") +
        (out !== null ? (out > 0 ? `<br><span class="out">Outstanding ${aed(out)}</span>`
          : `<br><span class="paid">Paid in full</span>`) : "") + "</span>";
      return `<tr data-id="${l.id}">
      <td>${new Date(l.created_at).toLocaleDateString()}<br><span class="muted">${new Date(l.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></td>
      <td><b>${esc(l.name)}</b>${l.company_name ? `<br>${esc(l.company_name)}` : ""}${l.designation ? `<br><span class="muted">${esc(l.designation)}</span>` : ""}</td>
      <td>${l.email ? `<a href="mailto:${esc(l.email)}">${esc(l.email)}</a><br>` : ""}${l.phone ? `<a target="_blank" rel="noopener" href="https://wa.me/${esc(l.phone.replace(/\D/g, ""))}">${esc(l.phone)}</a>` : ""}</td>
      <td>${esc(l.business_vertical || l.interest || "-")}${l.project_package ? `<br><span class="muted">${esc(l.project_package)}</span>` : ""}</td>
      <td>${l.lead_temperature ? `<span class="pill ${esc(l.lead_temperature)}">${esc(tempLabel(l.lead_temperature))}</span>` : '<span class="muted">-</span>'}</td>
      <td><span class="pill">${esc(l.lead_source || l.utm_source || (l.referrer ? safeHost(l.referrer) : "direct"))}</span><br><span class="muted">${esc(l.source_page || "")}</span></td>
      <td><select class="st">${statusOpts(l.status)}</select></td>
      <td>${comm}</td>
      <td class="${isDue(l) ? "due" : ""}">${esc(l.follow_up_date || "-")}</td>
      <td><button class="btn ghost sm open">Open</button> <button class="btn ghost sm edit">Edit</button></td></tr>`;
    }).join("");
  }
  const safeHost = u => { try { return new URL(u).hostname; } catch (e) { return "referral"; } };
  ["#q", "#f-status", "#f-interest", "#f-vertical", "#f-temp", "#f-due"].forEach(s => $(s).addEventListener("input", render));
  $("#reload").onclick = load;

  $("#rows").addEventListener("change", async e => {
    if (!e.target.classList.contains("st")) return;
    const id = e.target.closest("tr").dataset.id, status = e.target.value;
    const full = { status, sales_stage: stageForStatus(status) };
    const { error, usedFallback } = await saveLeadRow(full, legacyOf(full), id);
    if (error) { alert(error.message); render(); return; }
    const lead = leads.find(l => l.id === id);
    lead.status = usedFallback ? legacyStatus(status) : status;
    if (!usedFallback) lead.sales_stage = full.sales_stage;
    if (usedFallback) alert("Status saved" + (lead.status !== status ? " as " + label(lead.status) : "") + ". " + CRM_SETUP_NOTICE);
    render();
  });
  $("#rows").addEventListener("click", e => {
    const tr = e.target.closest("tr"); if (!tr) return;
    if (e.target.classList.contains("open")) openLead(tr.dataset.id);
    if (e.target.classList.contains("edit")) openEditLead(tr.dataset.id);
  });

  // ---- detail dialog ----
  async function openLead(id) {
    current = leads.find(l => l.id === id); const l = current;
    $("#d-name").textContent = l.name;
    const out = outstandingOf(l), disc = discountOf(l);
    $("#d-info").innerHTML = [
      ["Company", l.company_name], ["Designation", l.designation],
      ["Email", l.email], ["Phone / WhatsApp", l.phone],
      ["Lead source", l.lead_source], ["Business vertical", l.business_vertical],
      ["Project / package", l.project_package], ["Interest", l.interest],
      ["Temperature", l.lead_temperature ? tempLabel(l.lead_temperature) : null],
      ["Sales stage", stageLabel(l.sales_stage || stageForStatus(l.status))],
      ["Original package price", num(l.original_package_price) !== null ? aed(l.original_package_price) : null],
      ["Amount quoted", num(l.quoted_amount) !== null ? aed(l.quoted_amount) : null],
      ["Final confirmed amount", num(l.final_confirmed_amount) !== null ? aed(l.final_confirmed_amount) : null],
      ["Amount received", num(l.amount_received) !== null ? aed(l.amount_received) : null],
      ["Outstanding payment", out !== null ? aed(out) + (out <= 0 ? " (paid in full)" : "") : null],
      ["Discount from original", disc !== null ? aed(disc) : null],
      ["Payment terms", l.payment_terms ? termsLabel(l.payment_terms) : null],
      ["Payment due date", l.payment_due_date],
      ["Instalments", l.instalment_count ? l.instalment_count + (num(l.instalment_amount) !== null ? " x " + aed(l.instalment_amount) : "") : null],
      ["Message", l.message], ["Page", l.source_page], ["Referrer", l.referrer],
      ["Campaign", [l.utm_source, l.utm_medium, l.utm_campaign].filter(Boolean).join(" / ")],
      ["Received", new Date(l.created_at).toLocaleString()]
    ].map(([k, v]) => `<span class="k">${k}</span><span>${esc(v || "-")}</span>`).join("");
    $("#d-msg").textContent = "";
    $("#d-status").value = l.status; $("#d-assigned").value = l.assigned_to || ""; $("#d-follow").value = l.follow_up_date || "";
    $("#d-newnote").value = ""; $("#dlg").showModal(); loadNotes();
  }
  async function loadNotes() {
    const { data, error } = await sb.from("lead_notes").select("*").eq("lead_id", current.id).order("created_at");
    $("#d-notes").innerHTML = error ? esc(error.message) : data.length ? data.map(n => `<div class="note-item">${esc(n.body)}<small>${esc(n.author || "")} &middot; ${new Date(n.created_at).toLocaleString()}</small></div>`).join("") : '<p class="muted">No notes yet.</p>';
  }
  $("#d-save").onclick = async () => {
    const patch = { status: $("#d-status").value, sales_stage: stageForStatus($("#d-status").value),
      assigned_to: $("#d-assigned").value.trim() || null, follow_up_date: $("#d-follow").value || null };
    const { error, usedFallback } = await saveLeadRow(patch, legacyOf(patch), current.id);
    if (error) { $("#d-msg").textContent = error.message; $("#d-msg").className = "form-msg err"; return; }
    Object.assign(current, usedFallback ? legacyOf(patch) : patch); render();
    if (usedFallback) { $("#d-msg").textContent = "Saved. " + CRM_SETUP_NOTICE; $("#d-msg").className = "form-msg err"; return; }
    $("#dlg").close();
  };
  $("#d-edit").onclick = () => { $("#dlg").close(); openEditLead(current.id); };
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

  // ---- Add / edit a lead (same full form; admin + all staff can add,
  // editing an existing lead needs the Leads tab, enforced by RLS) ----
  let editingLeadId = null;
  const opts = (list, blank) => (blank ? `<option value="">${blank}</option>` : "") +
    list.map(v => Array.isArray(v) ? `<option value="${v[0]}">${esc(v[1])}</option>` : `<option>${esc(v)}</option>`).join("");
  $("#al-interest").innerHTML = opts(INTERESTS);
  $("#al-vertical").innerHTML = opts(VERTICALS, "Select vertical *");
  $("#al-source").innerHTML = opts(LEAD_SOURCES, "Select source");
  $("#al-stage").innerHTML = opts(STAGES);
  $("#al-status").innerHTML = statusOpts("new");
  $("#al-terms").innerHTML = opts(PAYMENT_TERMS, "Select terms");
  // Sales stage and status are the same journey; keep them in sync.
  $("#al-stage").addEventListener("change", e => { $("#al-status").value = statusForStage(e.target.value); });
  $("#al-status").addEventListener("change", e => { $("#al-stage").value = stageForStatus(e.target.value); });

  const moneyVal = id => { const v = String($(id).value).trim(); return v === "" ? null : Math.max(0, Number(v) || 0); };
  function updateCommercial() {
    const draft = { original_package_price: moneyVal("#al-original"),
      final_confirmed_amount: moneyVal("#al-final"), amount_received: moneyVal("#al-received") };
    const out = outstandingOf(draft), disc = discountOf(draft);
    $("#al-outstanding").value = out === null ? "" : aed(out) + (out <= 0 ? " (paid in full)" : "");
    $("#al-discount").value = disc === null ? "" : aed(disc);
    const count = Number($("#al-inst-count").value) || 0;
    const hint = $("#al-inst-hint");
    const showHint = $("#al-terms").value === "instalments" && count > 0 && out !== null && out > 0;
    hint.classList.toggle("hidden", !showHint);
    if (showHint) hint.textContent = "Outstanding " + aed(out) + " over " + count +
      " instalments = " + aed(Math.round(out / count * 100) / 100) + " each" +
      (String($("#al-inst-amount").value).trim() ? "." : " (filled in automatically on save if left blank).");
  }
  ["#al-original", "#al-quoted", "#al-final", "#al-received", "#al-inst-count", "#al-inst-amount", "#al-terms"]
    .forEach(id => $(id).addEventListener("input", updateCommercial));

  function resetLeadForm() {
    $("#add-lead-form").reset();
    $("#al-interest").selectedIndex = 0;
    $("#al-stage").value = "new_lead"; $("#al-status").value = "new";
    $("#al-consent").value = "true";
    document.querySelector('input[name="al-temp"][value=""]').checked = true;
    $("#al-msg").textContent = "";
    updateCommercial();
  }
  function openAddLead() {
    editingLeadId = null;
    resetLeadForm();
    $("#al-title").textContent = "Add a lead manually";
    $("#al-save").textContent = "Save lead";
    $("#add-lead-dlg").showModal();
  }
  function setSelectValue(id, value) {
    const el = $(id);
    if (value && ![...el.options].some(o => o.value === value))
      el.insertAdjacentHTML("beforeend", `<option>${esc(value)}</option>`);
    el.value = value || "";
  }
  function openEditLead(id) {
    const l = leads.find(x => x.id === id); if (!l) return;
    editingLeadId = id;
    resetLeadForm();
    $("#al-title").textContent = "Edit lead";
    $("#al-save").textContent = "Save changes";
    $("#al-name").value = l.name || "";
    $("#al-company").value = l.company_name || "";
    $("#al-designation").value = l.designation || "";
    $("#al-phone").value = l.phone || "";
    $("#al-email").value = l.email || "";
    setSelectValue("#al-source", l.lead_source || (LEAD_SOURCES.includes(l.utm_source) ? l.utm_source : ""));
    setSelectValue("#al-vertical", l.business_vertical || "");
    $("#al-project").value = l.project_package || "";
    setSelectValue("#al-interest", l.interest || INTERESTS[0]);
    $("#al-stage").value = l.sales_stage || stageForStatus(l.status);
    $("#al-status").value = l.status || "new";
    const temp = document.querySelector(`input[name="al-temp"][value="${l.lead_temperature || ""}"]`);
    if (temp) temp.checked = true;
    $("#al-original").value = num(l.original_package_price) ?? "";
    $("#al-quoted").value = num(l.quoted_amount) ?? "";
    $("#al-final").value = num(l.final_confirmed_amount) ?? "";
    $("#al-received").value = num(l.amount_received) ?? "";
    $("#al-terms").value = l.payment_terms || "";
    $("#al-paydue").value = l.payment_due_date || "";
    $("#al-inst-count").value = l.instalment_count ?? "";
    $("#al-inst-amount").value = num(l.instalment_amount) ?? "";
    $("#al-assigned").value = l.assigned_to || "";
    $("#al-follow").value = l.follow_up_date || "";
    $("#al-consent").value = l.consent ? "true" : "false";
    $("#al-message").value = l.message || "";
    updateCommercial();
    $("#add-lead-dlg").showModal();
  }
  $("#add-lead").addEventListener("click", openAddLead);
  $("#al-cancel").addEventListener("click", () => $("#add-lead-dlg").close());
  $("#add-lead-form").addEventListener("submit", async e => {
    e.preventDefault();
    const msg = $("#al-msg");
    const fail = t => { msg.textContent = t; msg.className = "form-msg err"; };
    const name = $("#al-name").value.trim(), phone = $("#al-phone").value.trim() || null;
    const email = $("#al-email").value.trim() || null, vertical = $("#al-vertical").value;
    if (!name) return fail("Please add the client name.");
    if (!phone) return fail("Please add a phone / WhatsApp number.");
    if (!vertical) return fail("Please select the AES business vertical.");
    const terms = $("#al-terms").value || null;
    const finalAmt = moneyVal("#al-final"), received = moneyVal("#al-received");
    let instCount = terms === "instalments" ? (Number($("#al-inst-count").value) || null) : null;
    let instAmount = terms === "instalments" ? moneyVal("#al-inst-amount") : null;
    if (terms === "instalments" && instCount && instAmount === null && finalAmt !== null)
      instAmount = Math.round(Math.max(0, finalAmt - (received || 0)) / instCount * 100) / 100;
    const status = $("#al-status").value;
    const lead = {
      name, email, phone,
      interest: $("#al-interest").value,
      message: $("#al-message").value.trim() || null,
      status, assigned_to: $("#al-assigned").value.trim() || null,
      follow_up_date: $("#al-follow").value || null,
      consent: $("#al-consent").value === "true",
      company_name: $("#al-company").value.trim() || null,
      designation: $("#al-designation").value.trim() || null,
      lead_source: $("#al-source").value || null,
      business_vertical: vertical,
      project_package: $("#al-project").value.trim() || null,
      lead_temperature: document.querySelector('input[name="al-temp"]:checked')?.value || null,
      sales_stage: $("#al-stage").value,
      original_package_price: moneyVal("#al-original"),
      quoted_amount: moneyVal("#al-quoted"),
      final_confirmed_amount: finalAmt,
      amount_received: received,
      payment_terms: terms,
      payment_due_date: $("#al-paydue").value || null,
      instalment_count: instCount,
      instalment_amount: instAmount
    };
    if (!editingLeadId) {
      lead.source_page = "admin manual entry";
      lead.utm_source = lead.lead_source ? lead.lead_source.slice(0, 80) : "manual";
    }
    msg.textContent = "Saving..."; msg.className = "form-msg";
    const { error, usedFallback } = await saveLeadRow(lead, legacyOf(lead), editingLeadId);
    if (error) return fail("Could not save lead: " + error.message);
    const wasEdit = !!editingLeadId;
    editingLeadId = null;
    resetLeadForm();
    $("#add-lead-dlg").close();
    if (usedFallback) alert((wasEdit ? "Lead updated" : "Lead saved") +
      ", but the CRM/commercial details were not saved. " + CRM_SETUP_NOTICE);
    if (canSeeLeads()) { await load(); goTab("leads"); }
    else if (!usedFallback) alert("Lead saved. Thank you - the team with Leads access will follow up.");
  });

  // ---- Excel + PDF report (respect the current search/filters) ----
  // js/admin-export.js has fixed columns, so CRM Phase 1 fields ride along
  // in the exported copies: vertical/project in Interest, stage label in
  // Status, and the commercial summary appended to Message.
  const exportRows = rows => rows.map(l => {
    const out = outstandingOf(l), disc = discountOf(l);
    const crm = [
      l.company_name && "Company: " + l.company_name,
      l.designation && "Designation: " + l.designation,
      l.lead_source && "Lead source: " + l.lead_source,
      l.business_vertical && "Vertical: " + l.business_vertical,
      l.project_package && "Project/package: " + l.project_package,
      l.lead_temperature && "Temperature: " + tempLabel(l.lead_temperature),
      "Stage: " + stageLabel(l.sales_stage || stageForStatus(l.status)),
      num(l.original_package_price) !== null && "Original: " + aed(l.original_package_price),
      num(l.quoted_amount) !== null && "Quoted: " + aed(l.quoted_amount),
      num(l.final_confirmed_amount) !== null && "Final: " + aed(l.final_confirmed_amount),
      num(l.amount_received) !== null && "Received: " + aed(l.amount_received),
      out !== null && "Outstanding: " + aed(out),
      disc !== null && "Discount: " + aed(disc),
      l.payment_terms && "Terms: " + termsLabel(l.payment_terms),
      l.payment_due_date && "Payment due: " + l.payment_due_date,
      l.instalment_count && "Instalments: " + l.instalment_count +
        (num(l.instalment_amount) !== null ? " x " + aed(l.instalment_amount) : "")
    ].filter(Boolean).join(" | ");
    return { ...l,
      interest: [l.business_vertical, l.project_package].filter(Boolean).join(" - ") || l.interest,
      status: label(l.status),
      page_url: l.source_page || "",
      message: [l.message, crm].filter(Boolean).join("\n") };
  });
  $("#export-excel").onclick = () => {
    if (window.AESExport) AESExport.excel(exportRows(filtered()));
  };
  $("#export-pdf").onclick = () => {
    if (!window.AESExport) return;
    const rows = filtered();
    const countBy = (key, fmt) => {
      const counts = {};
      rows.forEach(l => { const k = (fmt ? fmt(l[key]) : l[key]) || "(blank)"; counts[k] = (counts[k] || 0) + 1; });
      return Object.entries(counts).sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k}: ${v}`).join(", ") || "none";
    };
    AESExport.pdf(exportRows(rows), [
      ["Total leads (all)", leads.length],
      ["Leads in this report (current filters)", rows.length],
      ["Follow-ups due", rows.filter(isDue).length],
      ["By stage / status", countBy("status", label)],
      ["By vertical", countBy("business_vertical")],
      ["By temperature", countBy("lead_temperature", tempLabel)],
      ["By interest", countBy("interest")],
      ["Outstanding total (AED)", aed(rows.reduce((sum, l) => sum + Math.max(0, outstandingOf(l) || 0), 0))],
      ["Won value, final confirmed (AED)", aed(rows.filter(l => l.status === "won")
        .reduce((sum, l) => sum + (num(l.final_confirmed_amount) || 0), 0))]
    ]);
  };

  document.querySelectorAll(".tabs button").forEach(b =>
    b.addEventListener("click", () => goTab(b.dataset.tab)));
  boot();
})();
