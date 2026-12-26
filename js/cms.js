// Website content system: applies text, numbers, photos and news posts edited in Admin > Website content.
// Default content is written into the HTML, so the site works (and is indexable) even if this script does nothing.
(function () {
  const cfg = window.AES_CONFIG || {};
  const ready = cfg.SUPABASE_URL && /^https?:/.test(cfg.SUPABASE_URL) && window.supabase;
  const vals = {};
  window.AES_CMS = { values: vals, get: k => vals[k] };
  const CACHE = "aes_cms_v1";
  const safeUrl = u => typeof u === "string" && (/^https:\/\//i.test(u) || /^assets\//.test(u)) && !/["'()\\\s]/.test(u);
  // Phase 1: ignore exact pre-Phase-1 seeded values so stale CMS rows cannot revert
  // the new Web Services / impact / founder copy. Any different admin edit still applies.
  const LEGACY = {
    svc1_title: ["Edtech Services"],
    founder_eyebrow: ["About AES Founder / Director"],
    services_eyebrow: ["Technology"],
    stat_students: ["5K+"], stat_events: ["100+"], stat_ventures: ["6"], stat_years: ["10+"],
    stat_students_label: ["Trained Students"], stat_events_label: ["Events & Workshops"],
    stat_ventures_label: ["Ventures"], stat_years_label: ["Years of Experience"],
    csr_heading: ["#AESteach1Millionstudents"], csr_title: ["#AESteach1Millionstudents"]
  };
  // Old hero/intro copy named the former service line; match it by pattern.
  const LEGACY_RE = /specializing in education, IT,|comprehensive IT\b|^\s*IT\s+(Services|solutions)\b/i;
  const isLegacy = (k, v) => (LEGACY[k] || []).includes(String(v).trim()) ||
    (["hero_text", "about_blurb", "about_body", "svc2_title", "svc2_text", "services_title", "it_intro"].includes(k) && LEGACY_RE.test(String(v)));

  function apply() {
    document.querySelectorAll("[data-cms]").forEach(el => {
      const k = el.dataset.cms; if (!(k in vals) || isLegacy(k, vals[k])) return; const v = String(vals[k]);
      if (el.hasAttribute("data-cms-paras")) {
        el.replaceChildren(...v.split(/\n{2,}/).map(t => t.trim()).filter(Boolean).map(t => { const p = document.createElement("p"); p.textContent = t; return p; }));
      } else el.textContent = v;
      if (el.hasAttribute("data-cms-wa")) el.href = "https://wa.me/" + v.replace(/\D/g, "");
      if (el.hasAttribute("data-cms-mail") && /^[^\s@<>]+@[^\s@<>]+$/.test(v)) el.href = "mailto:" + v;
      if (el.hasAttribute("data-cms-stat")) {          // "13,000+" -> animate to 13000, suffix "+"
        const m = v.trim().match(/^([\d,]+)(.*)$/);
        if (m) { el.dataset.target = m[1].replace(/,/g, ""); el.dataset.suffix = m[2]; } else el.dataset.target = "";
      }
    });
    document.querySelectorAll("[data-cms-img]").forEach(el => {
      const v = vals[el.dataset.cmsImg]; if (safeUrl(v)) el.src = v;
    });
    document.querySelectorAll("[data-cms-bg]").forEach(el => {
      const v = vals[el.dataset.cmsBg]; if (safeUrl(v)) el.style.setProperty("--hero-img", `url("${v}")`);
    });
    document.querySelectorAll("[data-cms-card]").forEach(c => {   // clearing a card's title hides the card
      const t = c.querySelector("[data-cms$='_title']");
      if (t && t.dataset.cms in vals) c.hidden = String(vals[t.dataset.cms]).trim() === "";
    });
  }

  async function load() {
    try { Object.assign(vals, JSON.parse(localStorage.getItem(CACHE) || "{}")); apply(); } catch (e) {}
    if (!ready) return;
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const { data, error } = await sb.from("site_content").select("key,value");
    if (!error && data) {
      Object.keys(vals).forEach(k => delete vals[k]);
      data.forEach(r => { vals[r.key] = r.value; });
      apply();
      try { localStorage.setItem(CACHE, JSON.stringify(vals)); } catch (e) {}
    }
    if (document.getElementById("posts")) loadPosts(sb);
  }

  async function loadPosts(sb) {
    const box = document.getElementById("posts");
    const { data, error } = await sb.from("posts").select("*").eq("published", true).order("post_date", { ascending: false }).limit(50);
    if (error || !data || !data.length) return;
    box.replaceChildren(...data.map(p => {
      const a = document.createElement("article"); a.className = "post";
      if (safeUrl(p.image_url)) { const i = document.createElement("img"); i.src = p.image_url; i.alt = ""; i.loading = "lazy"; a.appendChild(i); }
      const b = document.createElement("div"); b.className = "pb";
      const t = document.createElement("time"); t.textContent = p.post_date ? new Date(p.post_date + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "";
      const h = document.createElement("h3"); h.textContent = p.title;
      b.append(t, h);
      String(p.body || "").split(/\n{2,}/).map(x => x.trim()).filter(Boolean).forEach(x => { const q = document.createElement("p"); q.textContent = x; b.appendChild(q); });
      a.appendChild(b); return a;
    }));
  }
  load();
})();
