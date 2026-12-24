// Admin: "Website content" and "Updates & news" tabs.
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const F = window.AES_FIELDS || [];
  const byKey = Object.fromEntries(F.map(f => [f.key, f]));
  let sb, me = "", saved = {}, dirty = {}, built = false, postImage = null, editingId = null, posts = [];

  const val = k => (k in dirty ? dirty[k] : (k in saved ? saved[k] : byKey[k].default));
  const baseline = k => (k in saved ? saved[k] : byKey[k].default);

  // Photo uploads: the Amplify backend has no file-storage bucket connected,
  // so images are resized/compressed in the browser and stored with the
  // content itself (as a data URL in site_content / posts.image_url).
  // This works immediately with no extra AWS setup. If an S3 bucket is
  // connected later, this is the one function to swap for real uploads.
  async function upload(file) {
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error("Please choose a PNG, JPG or WebP image.");
    if (file.size > 12 * 1024 * 1024) throw new Error("Image is larger than 12 MB. Please compress it first.");
    const bitmap = await createImageBitmap(file).catch(() => null);
    const img = bitmap || await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read that image. Please try another file."));
      el.src = URL.createObjectURL(file);
    });
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    // Keep PNG for logos/transparency when it stays reasonably small.
    if (file.type === "image/png") {
      const png = canvas.toDataURL("image/png");
      if (png.length < 700000) return png;
    }
    let quality = 0.85, out = canvas.toDataURL("image/webp", quality);
    if (!out.startsWith("data:image/webp")) out = canvas.toDataURL("image/jpeg", quality);
    while (out.length > 900000 && quality > 0.45) {
      quality -= 0.1;
      out = canvas.toDataURL(out.startsWith("data:image/webp") ? "image/webp" : "image/jpeg", quality);
    }
    if (out.length > 1400000) throw new Error("That image is too detailed to store. Please use a smaller photo (under about 2 MB).");
    return out;
  }

  // ---------------- Website content ----------------
  function fieldHtml(f) {
    const v = val(f.key), hint = f.hint ? `<p class="hint">${esc(f.hint)}</p>` : "";
    let ctl;
    if (f.type === "image")
      ctl = `<div class="imgfield"><img src="${esc(v)}" alt=""><input type="file" accept="image/png,image/jpeg,image/webp"><button type="button" class="btn ghost sm reset">Reset</button></div>`;
    else if (f.type === "textarea")
      ctl = `<div class="rowx"><textarea rows="${Math.min(10, Math.max(3, Math.ceil(String(v).length / 90)))}">${esc(v)}</textarea><button type="button" class="btn ghost sm reset">Reset</button></div>`;
    else ctl = `<div class="rowx"><input value="${esc(v)}"><button type="button" class="btn ghost sm reset">Reset</button></div>`;
    return `<div class="fld" data-key="${esc(f.key)}"><label class="l">${esc(f.label)}</label>${ctl}${hint}</div>`;
  }
  function build() {
    const groups = {}; F.forEach(f => (groups[f.group] = groups[f.group] || []).push(f));
    $("#c-groups").innerHTML = Object.entries(groups).map(([g, fs], i) =>
      `<details${i < 2 ? " open" : ""}><summary>${esc(g)}<span>${fs.length} fields</span></summary><div class="fgroup">${fs.map(fieldHtml).join("")}</div></details>`).join("");
    const box = $("#c-groups");
    box.addEventListener("input", e => { const d = e.target.closest(".fld"); if (d && e.target.matches("input[type=text],input:not([type]),textarea")) setDirty(d.dataset.key, e.target.value); });
    box.addEventListener("click", e => {
      if (!e.target.classList.contains("reset")) return;
      const d = e.target.closest(".fld"), k = d.dataset.key, f = byKey[k];
      setDirty(k, f.default); render(d);
    });
    box.addEventListener("change", async e => {
      if (e.target.type !== "file" || !e.target.files[0]) return;
      const d = e.target.closest(".fld"), k = d.dataset.key; status("Uploading photo...");
      try { const url = await upload(e.target.files[0]); setDirty(k, url); render(d); status(""); }
      catch (err) { status(err.message || String(err), true); }
      e.target.value = "";
    });
    $("#c-search").addEventListener("input", filter);
    $("#c-save").onclick = save;
    window.addEventListener("beforeunload", e => { if (Object.keys(dirty).length) { e.preventDefault(); e.returnValue = ""; } });
  }
  function render(d) {   // refresh one field's controls from state
    const k = d.dataset.key, f = byKey[k], v = val(k);
    if (f.type === "image") d.querySelector("img").src = v;
    else d.querySelector("input,textarea").value = v;
    d.classList.toggle("dirty", k in dirty);
  }
  function setDirty(k, v) {
    if (v === baseline(k)) delete dirty[k]; else dirty[k] = v;
    const d = document.querySelector(`.fld[data-key="${CSS.escape(k)}"]`); if (d) d.classList.toggle("dirty", k in dirty);
    const n = Object.keys(dirty).length; $("#c-save").disabled = !n;
    status(n ? `${n} unsaved change${n > 1 ? "s" : ""}` : "");
  }
  const status = (t, err) => { const s = $("#c-status"); s.textContent = t; s.style.color = err ? "#b3261e" : ""; };
  function filter() {
    const q = $("#c-search").value.trim().toLowerCase();
    document.querySelectorAll("#c-groups details").forEach(det => {
      let any = false;
      det.querySelectorAll(".fld").forEach(d => {
        const f = byKey[d.dataset.key], hit = !q || (f.label + " " + f.key + " " + f.group + " " + (f.type === "image" ? "photo image" : f.default)).toLowerCase().includes(q);
        d.hidden = !hit; any = any || hit;
      });
      det.hidden = !any; if (q && any) det.open = true;
    });
  }
  async function save() {
    const keys = Object.keys(dirty); if (!keys.length) return;
    $("#c-save").disabled = true; status("Saving...");
    const toDelete = keys.filter(k => dirty[k] === byKey[k].default);
    const toSave = keys.filter(k => !toDelete.includes(k)).map(k => ({ key: k, value: dirty[k], updated_at: new Date().toISOString(), updated_by: me }));
    try {
      // Insert new keys / update existing keys (the Amplify bridge has no upsert).
      for (const row of toSave) {
        const q = row.key in saved
          ? sb.from("site_content").update(row).eq("key", row.key)
          : sb.from("site_content").insert(row);
        const { error } = await q; if (error) throw error;
      }
      for (const k of toDelete) { const { error } = await sb.from("site_content").delete().eq("key", k); if (error) throw error; }
      toSave.forEach(r => { saved[r.key] = r.value; }); toDelete.forEach(k => { delete saved[k]; });
      dirty = {}; document.querySelectorAll(".fld.dirty").forEach(d => d.classList.remove("dirty"));
      status("Saved. The live website is updated.");
    } catch (err) { status("Could not save: " + (err.message || err), true); $("#c-save").disabled = false; }
  }

  // ---------------- Updates & news ----------------
  const pmsg = (t, err) => { const m = $("#p-msg"); m.textContent = t; m.className = "form-msg " + (err ? "err" : "ok"); };
  function setPostImage(url) {
    postImage = url || null; const i = $("#p-preview");
    i.classList.toggle("hidden", !url); if (url) i.src = url; $("#p-rmimg").classList.toggle("hidden", !url);
  }
  function clearForm() {
    editingId = null; $("#p-form").reset(); $("#p-heading").textContent = "New update"; $("#p-pub").checked = true;
    $("#p-date").value = new Date().toISOString().slice(0, 10); setPostImage(null); pmsg("");
  }
  async function loadPosts() {
    const { data, error } = await sb.from("posts").select("*").order("post_date", { ascending: false });
    if (error) { $("#p-list").textContent = error.message; return; }
    posts = data || [];
    $("#p-list").innerHTML = posts.length ? posts.map(p => `<div class="pitem" data-id="${esc(p.id)}"><h4>${esc(p.title)}</h4>
      <span class="muted">${esc(p.post_date || "")} &middot; ${p.published ? "Published" : "Draft"}</span>
      <p class="muted">${esc((p.body || "").slice(0, 140))}</p>
      <div class="acts"><button class="btn ghost sm edit">Edit</button><button class="btn ghost sm tog">${p.published ? "Unpublish" : "Publish"}</button><button class="btn ghost sm danger del">Delete</button></div></div>`).join("")
      : '<p class="muted">No updates yet. Add your first one on the left.</p>';
  }
  function wirePosts() {
    clearForm();
    $("#p-clear").onclick = clearForm;
    $("#p-rmimg").onclick = () => setPostImage(null);
    $("#p-file").addEventListener("change", async e => {
      const f = e.target.files[0]; if (!f) return; pmsg("Uploading photo...");
      try { setPostImage(await upload(f)); pmsg(""); } catch (err) { pmsg(err.message || String(err), true); }
      e.target.value = "";
    });
    $("#p-form").addEventListener("submit", async e => {
      e.preventDefault();
      const row = { title: $("#p-title").value.trim(), post_date: $("#p-date").value || null, body: $("#p-body").value.trim() || null, image_url: postImage, published: $("#p-pub").checked };
      if (!row.post_date) delete row.post_date;
      const q = editingId ? sb.from("posts").update(row).eq("id", editingId) : sb.from("posts").insert(row);
      const { error } = await q; if (error) return pmsg(error.message, true);
      clearForm(); pmsg("Saved.", false); loadPosts();
    });
    $("#p-list").addEventListener("click", async e => {
      const el = e.target.closest(".pitem"); if (!el) return; const p = posts.find(x => x.id === el.dataset.id); if (!p) return;
      if (e.target.classList.contains("edit")) {
        editingId = p.id; $("#p-heading").textContent = "Edit update"; $("#p-title").value = p.title; $("#p-date").value = p.post_date || "";
        $("#p-body").value = p.body || ""; $("#p-pub").checked = !!p.published; setPostImage(p.image_url); pmsg(""); scrollTo({ top: 0, behavior: "smooth" });
      } else if (e.target.classList.contains("tog")) {
        const { error } = await sb.from("posts").update({ published: !p.published }).eq("id", p.id); if (error) return alert(error.message); loadPosts();
      } else if (e.target.classList.contains("del")) {
        if (!confirm("Delete this update permanently?")) return;
        const { error } = await sb.from("posts").delete().eq("id", p.id); if (error) return alert(error.message); loadPosts();
      }
    });
  }

  window.AESAdminCms = {
    async init(client, email, features) {
      sb = client; me = email;
      const canContent = !features || features.includes("content");
      const canPosts = !features || features.includes("posts");
      if (canContent) {
        const { data } = await sb.from("site_content").select("key,value");
        saved = {}; (data || []).forEach(r => { saved[r.key] = r.value; });
        dirty = {};
      }
      if (!built) { build(); wirePosts(); built = true; }
      else if (canContent) { document.querySelectorAll("#c-groups .fld").forEach(d => render(d)); }
      if (canPosts) loadPosts();
    }
  };
})();
