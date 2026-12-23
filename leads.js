// Lead capture: every <form data-lead-form> on the site saves to Supabase (leads table).
(function () {
  const cfg = window.AES_CONFIG || {};
  const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") && window.supabase;
  const sb = ready ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const loadedAt = Date.now();

  // Remember campaign attribution for the whole visit
  const store = { get(k){ try { return sessionStorage.getItem(k); } catch(e){ return null; } },
                  set(k,v){ try { sessionStorage.setItem(k,v); } catch(e){} } };
  const q = new URLSearchParams(location.search);
  ["utm_source","utm_medium","utm_campaign"].forEach(k => { if (q.get(k)) store.set(k, q.get(k)); });
  if (!store.get("first_ref") && document.referrer) store.set("first_ref", document.referrer);

  document.querySelectorAll("form[data-lead-form]").forEach(form => {
    const msg = form.querySelector(".form-msg");
    const say = (t, ok) => { msg.textContent = t; msg.className = "form-msg " + (ok ? "ok" : "err"); };

    form.addEventListener("submit", async e => {
      e.preventDefault();
      const d = new FormData(form);
      if (d.get("website")) return;                       // honeypot: bots fill this
      if (Date.now() - loadedAt < 3000) return say("Please take a moment and try again.", false);
      const email = (d.get("email") || "").trim(), phone = (d.get("phone") || "").trim();
      if (!email && !phone) return say("Please share an email or a phone number so we can reach you.", false);
      if (!d.get("consent")) return say("Please tick the consent box.", false);

      const lead = {
        name: d.get("name").trim().slice(0,120), email: email || null, phone: phone || null,
        interest: d.get("interest") || null, message: (d.get("message") || "").trim().slice(0,2000) || null,
        source_page: location.pathname, referrer: store.get("first_ref") || null,
        utm_source: store.get("utm_source"), utm_medium: store.get("utm_medium"),
        utm_campaign: store.get("utm_campaign"), consent: true
      };
      const btn = form.querySelector("button[type=submit]"); btn.disabled = true;

      if (!sb) {   // Supabase not configured yet: fall back to email
        const body = encodeURIComponent(`Name: ${lead.name}\nPhone: ${phone}\nEmail: ${email}\nInterest: ${lead.interest||""}\n\n${lead.message||""}`);
        location.href = `mailto:${cfg.NOTIFY_EMAIL}?subject=${encodeURIComponent("Website enquiry")}&body=${body}`;
        btn.disabled = false; return;
      }
      const { error } = await sb.from("leads").insert(lead);   // no .select(): visitors cannot read rows
      btn.disabled = false;
      if (error) { console.error(error); return say("Sorry, something went wrong. Please WhatsApp us or email " + cfg.NOTIFY_EMAIL + ".", false); }
      form.reset(); say("Thank you! Our team will contact you shortly.", true);
    });
  });

  // ---- In-site WhatsApp chat widget ----
  // Visitor types a message here -> it is saved as a lead in the CRM -> WhatsApp opens with the message pre-filled.
  if (cfg.WHATSAPP_NUMBER) {
    const ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C9 3 3.3 8.6 3.3 15.5c0 2.4.7 4.7 1.9 6.6L3 29l7.1-2.1c1.8 1 3.9 1.5 5.9 1.5 7 0 12.7-5.6 12.7-12.5S23 3 16 3zm0 22.8c-1.9 0-3.7-.5-5.300-1.500l-.4-.2-4.200 1.200 1.300-4-.3-.4a10.200 10.200 0 0 1-1.600-5.400C5.500 9.900 10.200 5.300 16 5.300s10.500 4.600 10.500 10.200S21.800 25.800 16 25.800zm5.800-7.600c-.3-.2-1.900-.9-2.200-1s-.5-.2-.7.200-.8 1-1 1.200-.4.200-.7.100a8.500 8.500 0 0 1-4.200-3.700c-.3-.6.300-.5.900-1.700.1-.2 0-.4 0-.5l-1-2.300c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.100-.9.400s-1.200 1.200-1.200 2.800 1.200 3.300 1.400 3.500 2.400 3.700 5.800 5.100c2.100.9 2.900.9 4 .8.600-.1 1.900-.8 2.200-1.500s.3-1.400.2-1.500-.3-.2-.6-.4z"/></svg>';
    const w = document.createElement("div");
    w.className = "wa-wrap";
    w.innerHTML = `
      <div class="wa-panel" hidden role="dialog" aria-label="Chat with AES on WhatsApp">
        <div class="wa-top"><div><b>Chat with AES</b><small>on WhatsApp</small></div><button class="wa-x" aria-label="Close">&times;</button></div>
        <form class="wa-body" novalidate>
          <div class="wa-bubble">Hi! \u{1F44B} How can we help you today? Leave your details and we will continue the chat on WhatsApp.</div>
          <input name="name" placeholder="Your name" required autocomplete="name">
          <input name="phone" type="tel" placeholder="Your WhatsApp number" required autocomplete="tel">
          <textarea name="message" rows="2" placeholder="Type your message..."></textarea>
          <div class="hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div>
          <label class="consent"><input type="checkbox" name="consent" value="1"><span>I agree to AES contacting me and storing my details (<a href="privacy.html">Privacy</a>).</span></label>
          <button class="btn wa-go" type="submit">Start WhatsApp chat</button>
          <p class="wa-msg" role="status"></p>
        </form>
      </div>
      <button class="wa-launch" aria-label="Chat with us on WhatsApp"><span class="wa-tip">Need Help? <b>Chat with us</b></span><span class="wa-btn">${ICON}</span></button>`;
    document.body.appendChild(w);
    const panel = w.querySelector(".wa-panel"), form = w.querySelector("form"), msg = w.querySelector(".wa-msg");
    const toggle = open => { panel.hidden = !open; w.querySelector(".wa-tip").style.display = open ? "none" : ""; };
    w.querySelector(".wa-launch").onclick = () => toggle(panel.hidden);
    w.querySelector(".wa-x").onclick = () => toggle(false);

    form.addEventListener("submit", async e => {
      e.preventDefault(); msg.textContent = "";
      const d = new FormData(form);
      if (d.get("website")) return;
      const name = d.get("name").trim(), phone = d.get("phone").trim(), text = (d.get("message") || "").trim();
      if (!name || phone.replace(/\D/g, "").length < 7) { msg.textContent = "Please enter your name and WhatsApp number."; return; }
      if (!d.get("consent")) { msg.textContent = "Please tick the consent box."; return; }
      const tab = window.open("about:blank", "_blank");          // open now so popup blockers allow it
      const go = () => {
        const num = ((window.AES_CMS && window.AES_CMS.get("whatsapp_1")) || cfg.WHATSAPP_NUMBER).replace(/\D/g, "");
        const url = "https://wa.me/" + num + "?text=" +
          encodeURIComponent(`Hi AES, I'm ${name}. ${text || "I'd like to know more."}`);
        if (tab) tab.location.href = url; else location.href = url;
      };
      const btn = form.querySelector("button[type=submit]"); btn.disabled = true;
      if (sb) {
        const lead = { name: name.slice(0,120), phone: phone.slice(0,40), interest: "WhatsApp chat", message: text.slice(0,2000) || null,
          source_page: location.pathname, referrer: store.get("first_ref") || null, utm_source: store.get("utm_source"),
          utm_medium: store.get("utm_medium"), utm_campaign: store.get("utm_campaign"), consent: true };
        try { await Promise.race([sb.from("leads").insert(lead), new Promise(r => setTimeout(r, 3000))]); } catch (err) { console.error(err); }
      }
      btn.disabled = false; form.reset(); toggle(false); go();
    });
  }
})();
