// Invoices tab for the AES admin.
// Create/edit invoices, generate an AES-branded PDF, share by WhatsApp/email,
// record part/full payments and keep payment-proof / VAT receipt files.
//
// Money rules (also in SETUP.md):
// - Currency AED. Discount is a fixed amount in AED (not a percentage).
// - AES is NOT VAT registered yet (registration in progress), so PDFs are
//   titled "INVOICE", print no TRN, and VAT defaults OFF. Supplier / VAT
//   settings are editable in the Invoices tab (invoice_settings table);
//   when VAT registered is switched on there AND a VAT TRN is entered,
//   PDFs become "TAX INVOICE" with the supplier TRN and VAT defaults on.
//   Never print the Corporate Tax TRN as a VAT TRN.
// - VAT 5% toggle per invoice, charged on (subtotal - discount).
// - Stored status is only draft/sent. Partially Paid, Paid and Overdue are
//   derived from recorded payments and the due date.
// - Invoice numbers AES-YYYY-NNNN are generated from the highest existing
//   number for the year; the database unique constraint is the backstop and
//   creation retries with the next number if two people save at once.
(function () {
  "use strict";
  // Supplier defaults; overridden by the invoice_settings row when present.
  const SUPPLIER_DEFAULTS = {
    legal_name: "AES Edu Marketing Events Network (FZE)",
    trading_name: "AES Empowers",
    address: "A39, Ghoroob, Mirdiff, Dubai, UAE",
    licence_info: "Licensed by Sharjah Research Technology and Innovation Park",
    vat_registered: false,
    vat_trn: ""
  };
  let supplier = Object.assign({}, SUPPLIER_DEFAULTS);
  const vatActive = sup => !!(sup && sup.vat_registered &&
    String(sup.vat_trn || "").trim());
  const round2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const money = n => "AED " + round2(n).toLocaleString("en-AE",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const today = () => new Date().toISOString().slice(0, 10);

  function computeTotals(items, discountAmount, vatEnabled, vatRate) {
    const subtotal = round2((items || []).reduce(
      (sum, it) => sum + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0));
    const discount = Math.min(round2(Math.max(0, Number(discountAmount) || 0)), subtotal);
    const taxable = round2(subtotal - discount);
    const vat = vatEnabled ? round2(taxable * (Number(vatRate) || 0) / 100) : 0;
    return { subtotal, discount, taxable, vat, total: round2(taxable + vat) };
  }

  function paidFor(invoice, payments) {
    return round2((payments || [])
      .filter(p => p.invoice_id === invoice.id)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0));
  }

  // draft | sent | partially_paid | paid | overdue
  function displayStatus(invoice, payments, todayStr) {
    const paid = paidFor(invoice, payments);
    const total = Number(invoice.total) || 0;
    if (total > 0 && paid >= total - 0.005) return "paid";
    if (paid > 0) return "partially_paid";
    if (invoice.status === "sent" && invoice.due_date &&
        invoice.due_date < (todayStr || today())) return "overdue";
    return invoice.status === "sent" ? "sent" : "draft";
  }
  const STATUS_LABELS = {
    draft: "Draft", sent: "Sent", partially_paid: "Partially Paid",
    paid: "Paid", overdue: "Overdue"
  };

  function nextInvoiceNumber(invoices, year) {
    const prefix = "AES-" + year + "-";
    let max = 0;
    (invoices || []).forEach(inv => {
      const n = String(inv.invoice_number || "");
      if (n.startsWith(prefix)) max = Math.max(max, parseInt(n.slice(prefix.length), 10) || 0);
    });
    return prefix + String(max + 1).padStart(4, "0");
  }

  // ---------- Invoice PDF (minimal writer, same approach as admin-export.js) ----------
  const pdfEsc = s => String(s ?? "").replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  function wrap(text, max) {
    const words = String(text ?? "").split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    for (const w of words) {
      if ((line + " " + w).trim().length > max && line) { lines.push(line); line = w; }
      else line = (line + " " + w).trim();
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  // Returns the PDF as a string. Portrait A4 (595 x 842 pt).
  function buildInvoicePdf(inv, payments, sup) {
    sup = Object.assign({}, SUPPLIER_DEFAULTS, sup || supplier);
    const isTaxInvoice = vatActive(sup);
    const items = Array.isArray(inv.items) ? inv.items : [];
    const totals = computeTotals(items, inv.discount_amount, inv.vat_enabled, inv.vat_rate);
    const paid = paidFor(inv, payments);
    const balance = round2(totals.total - paid);
    const L = []; // {t, x, size, bold, gap, align right edge}
    const add = (t, o) => L.push(Object.assign({ t, x: 48, size: 10.5, gap: 15 }, o || {}));

    add(sup.legal_name, { size: 16, bold: true, gap: 22 });
    if (sup.trading_name) add(sup.trading_name, { size: 11, gap: 16 });
    if (sup.address) wrap(sup.address, 72).forEach(l => add(l));
    if (sup.licence_info) wrap(sup.licence_info, 72).forEach(l => add(l));
    if (isTaxInvoice) add("TRN: " + String(sup.vat_trn).trim());
    add(isTaxInvoice ? "TAX INVOICE" : "INVOICE", { size: 20, bold: true, gap: 30 });
    add("Invoice number: " + inv.invoice_number, { bold: true });
    add("Issue date: " + (inv.issue_date || "-") +
        "    Due date: " + (inv.due_date || "-"));
    if (inv.date_of_supply && inv.date_of_supply !== inv.issue_date)
      add("Date of supply: " + inv.date_of_supply);
    add("Status: " + STATUS_LABELS[displayStatus(inv, payments)], { gap: 22 });
    add("Billed to", { bold: true, size: 12, gap: 17 });
    add(inv.client_name || "", { bold: true });
    if (inv.client_company) add(inv.client_company);
    if (inv.client_address) wrap(inv.client_address, 72).forEach(l => add(l));
    if (inv.client_email) add(inv.client_email);
    if (inv.client_phone) add(inv.client_phone);
    if (inv.client_trn) add("TRN: " + inv.client_trn);
    add("", { gap: 14 });

    // Items table: Description | Qty | Rate | [VAT %] | Amount (AED)
    const showVat = !!inv.vat_enabled;
    add("Description", { bold: true });
    L[L.length - 1].cols = showVat
      ? [["Qty", 360], ["Rate", 430], ["VAT %", 480], ["Amount", 547]]
      : [["Qty", 390], ["Rate", 465], ["Amount", 547]];
    items.forEach(it => {
      const desc = wrap(it.description || "", showVat ? 46 : 52);
      desc.forEach((l, i) => {
        add(l, { gap: 14 });
        if (i === 0) {
          const cols = [
            [String(Number(it.qty) || 0), showVat ? 360 : 390],
            [money(it.rate).replace("AED ", ""), showVat ? 430 : 465]];
          if (showVat) cols.push([String(Number(inv.vat_rate) || 5) + "%", 480]);
          cols.push([money((Number(it.qty) || 0) * (Number(it.rate) || 0))
            .replace("AED ", ""), 547]);
          L[L.length - 1].cols = cols;
        }
      });
    });
    if (!items.length) add("(no items)");
    add("", { gap: 10 });

    const totalLine = (label, value, bold) => {
      add(label, { x: 360, bold: !!bold, gap: 16 });
      L[L.length - 1].cols = [[value, 547]];
    };
    totalLine("Subtotal", money(totals.subtotal));
    if (totals.discount > 0) totalLine("Discount", "- " + money(totals.discount));
    if (inv.vat_enabled) {
      totalLine("Taxable amount", money(totals.taxable));
      totalLine("VAT (" + (Number(inv.vat_rate) || 5) + "%)", money(totals.vat));
    }
    totalLine("Total", money(totals.total), true);
    totalLine("Amount paid", money(paid));
    totalLine("Balance due", money(balance), true);
    add("", { gap: 12 });
    if (inv.notes) {
      add("Notes / payment terms", { bold: true, size: 12, gap: 17 });
      String(inv.notes).split(/\n/).forEach(p => wrap(p, 92).forEach(l => add(l)));
    }
    add("", { gap: 18 });
    add("Thank you for your business.", { gap: 15 });
    add(sup.legal_name, { size: 9 });

    // Paginate + emit, brand bar on each page.
    const pages = [[]];
    let y = 782;
    for (const line of L) {
      if (y - line.gap < 48) { pages.push([]); y = 782; }
      y -= line.gap;
      pages[pages.length - 1].push(Object.assign({}, line, { y }));
    }
    const objects = [];
    const addObj = body => { objects.push(body); return objects.length; };
    const fontId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    const boldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
    const pageIds = [];
    const textAt = (t, x, yy, size, bold) =>
      `BT /${bold ? "F2" : "F1"} ${size} Tf ${x} ${yy} Td (${pdfEsc(t)}) Tj ET\n`;
    const widthOf = (t, size, bold) => t.length * size * (bold ? 0.56 : 0.52);
    pages.forEach((page, p) => {
      let stream = "0.79 0.31 0.23 rg 0 812 595 30 re f\n"; // AES brand bar #c9503a
      for (const line of page) {
        if (line.t) stream += textAt(line.t, line.x, line.y, line.size, line.bold);
        (line.cols || []).forEach(([t, right]) => {
          stream += textAt(t, Math.max(48, right - widthOf(t, line.size, line.bold)),
            line.y, line.size, line.bold);
        });
      }
      stream += textAt("Page " + (p + 1) + " of " + pages.length, 48, 28, 8, false);
      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
      pageIds.push({ contentId });
    });
    const pagesId = objects.length + pageIds.length + 1;
    pageIds.forEach(pg => {
      pg.id = addObj(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] ` +
        `/Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldId} 0 R >> >> /Contents ${pg.contentId} 0 R >>`);
    });
    addObj(`<< /Type /Pages /Kids [${pageIds.map(p => p.id + " 0 R").join(" ")}] /Count ${pageIds.length} >>`);
    const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
    let out = "%PDF-1.4\n";
    const offsets = [];
    objects.forEach((body, i) => { offsets[i] = out.length; out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach(off => { out += String(off).padStart(10, "0") + " 00000 n \n"; });
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return out;
  }

  const api = { computeTotals, paidFor, displayStatus, nextInvoiceNumber,
    buildInvoicePdf, money, STATUS_LABELS, SUPPLIER_DEFAULTS, vatActive };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window === "undefined" || typeof document === "undefined") return;
  window.AESInvoices = api;

  // ---------- Admin UI ----------
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let sb = null, me = "", invoices = [], payments = [], current = null, proofIds = {};

  const msg = (t, err) => {
    const m = $("#inv-msg");
    if (m) { m.textContent = t || ""; m.className = "form-msg " + (err ? "err" : "ok"); }
  };

  async function loadSupplier() {
    try {
      const { data, error } = await sb.from("invoice_settings").select("*").limit(1);
      if (!error && data && data[0])
        supplier = Object.assign({}, SUPPLIER_DEFAULTS, data[0]);
    } catch (e) { /* settings table not migrated yet: use defaults */ }
    fillSupplierForm();
  }
  function fillSupplierForm() {
    if (!$("#sup-name")) return;
    $("#sup-name").value = supplier.legal_name || "";
    $("#sup-address").value = supplier.address || "";
    $("#sup-licence").value = supplier.licence_info || "";
    $("#sup-vat-registered").checked = !!supplier.vat_registered;
    $("#sup-vat-trn").value = supplier.vat_trn || "";
    $("#sup-note").textContent = vatActive(supplier)
      ? "VAT registered: PDFs will say TAX INVOICE with this TRN, VAT defaults on."
      : "Not VAT registered: PDFs say INVOICE, no TRN printed, VAT defaults off. " +
        "Switch this on only when the VAT certificate arrives.";
  }
  async function saveSupplier(e) {
    e.preventDefault();
    const row = {
      id: 1,
      legal_name: $("#sup-name").value.trim() || SUPPLIER_DEFAULTS.legal_name,
      trading_name: "AES Empowers",
      address: $("#sup-address").value.trim(),
      licence_info: $("#sup-licence").value.trim(),
      vat_registered: $("#sup-vat-registered").checked,
      vat_trn: $("#sup-vat-trn").value.trim(),
      updated_at: new Date().toISOString(), updated_by: me
    };
    if (row.vat_registered && !row.vat_trn) {
      $("#sup-msg").textContent = "Enter the VAT TRN from the VAT certificate, or switch VAT registered off.";
      return;
    }
    $("#sup-msg").textContent = "Saving...";
    let { error } = await sb.from("invoice_settings").update(row).eq("id", 1);
    if (!error) {
      const check = await sb.from("invoice_settings").select("id").limit(1);
      if (!check.data || !check.data.length)
        ({ error } = await sb.from("invoice_settings").insert(row));
    }
    if (error) { $("#sup-msg").textContent = "Could not save: " + error.message +
      " (has the latest invoices SQL been run?)"; return; }
    supplier = Object.assign({}, SUPPLIER_DEFAULTS, row);
    fillSupplierForm();
    $("#sup-msg").textContent = "Supplier settings saved.";
  }

  async function load() {
    loadSupplier();
    const [invRes, payRes] = await Promise.all([
      sb.from("invoices").select("*").order("issue_date", { ascending: false }).limit(2000),
      sb.from("invoice_payments").select("*").order("paid_on").limit(5000)
    ]);
    if (invRes.error) return msg("Could not load invoices: " + invRes.error.message +
      " (has the invoices SQL migration been run?)", true);
    if (payRes.error) return msg("Could not load payments: " + payRes.error.message, true);
    invoices = invRes.data || [];
    payments = payRes.data || [];
    render();
  }

  function summary() {
    // Overall totals (not affected by search/filter).
    let invoiced = 0, paid = 0, vatCollected = 0;
    invoices.forEach(inv => {
      const total = Number(inv.total) || 0;
      const p = Math.min(paidFor(inv, payments), total);
      invoiced += total; paid += p;
      if (total > 0) vatCollected += (Number(inv.vat_amount) || 0) * p / total;
    });
    return { invoiced: round2(invoiced), paid: round2(paid),
      outstanding: round2(invoiced - paid), vat: round2(vatCollected) };
  }

  function filtered() {
    const q = ($("#inv-q").value || "").toLowerCase();
    const st = $("#inv-f-status").value;
    return invoices.filter(inv =>
      (!st || displayStatus(inv, payments) === st) &&
      (!q || [inv.client_name, inv.invoice_number, inv.client_phone,
        inv.client_email, inv.client_company].join(" ").toLowerCase().includes(q)));
  }

  function render() {
    const s = summary();
    $("#inv-stats").innerHTML = [
      [money(s.invoiced), "Total invoiced"], [money(s.paid), "Total paid"],
      [money(s.outstanding), "Outstanding"], [money(s.vat), "VAT collected"]
    ].map(([n, t]) => `<div><b>${esc(n)}</b><span>${t}</span></div>`).join("");
    const rows = filtered();
    $("#inv-empty").classList.toggle("hidden", rows.length > 0);
    $("#inv-rows").innerHTML = rows.map(inv => {
      const paid = paidFor(inv, payments);
      const st = displayStatus(inv, payments);
      return `<tr data-id="${esc(inv.id)}">
        <td><b>${esc(inv.invoice_number)}</b><br><span class="muted">${esc(inv.issue_date || "")}</span></td>
        <td><b>${esc(inv.client_name)}</b>${inv.client_company ? `<br><span class="muted">${esc(inv.client_company)}</span>` : ""}
          ${inv.client_email ? `<br><span class="muted">${esc(inv.client_email)}</span>` : ""}
          ${inv.client_phone ? `<br><span class="muted">${esc(inv.client_phone)}</span>` : ""}</td>
        <td>${esc(money(inv.total))}</td>
        <td>${esc(money(paid))}</td>
        <td>${esc(money(round2((Number(inv.total) || 0) - paid)))}</td>
        <td class="${st === "overdue" ? "due" : ""}">${esc(STATUS_LABELS[st])}${inv.due_date ? `<br><span class="muted">due ${esc(inv.due_date)}</span>` : ""}</td>
        <td><button class="btn ghost sm inv-open">Open</button></td></tr>`;
    }).join("");
  }

  // ----- editor dialog -----
  function itemRow(it) {
    return `<div class="inv-item">
      <input class="ii-desc" placeholder="Description" value="${esc(it.description || "")}">
      <input class="ii-qty" type="number" min="0" step="any" placeholder="Qty" value="${esc(it.qty ?? 1)}">
      <input class="ii-rate" type="number" min="0" step="any" placeholder="Rate (AED)" value="${esc(it.rate ?? "")}">
      <span class="ii-amount">${esc(money((Number(it.qty) || 0) * (Number(it.rate) || 0)))}</span>
      <button type="button" class="btn ghost sm ii-remove" aria-label="Remove item">&times;</button>
    </div>`;
  }
  function readItems() {
    return [...document.querySelectorAll("#inv-items .inv-item")].map(row => ({
      description: row.querySelector(".ii-desc").value.trim(),
      qty: Number(row.querySelector(".ii-qty").value) || 0,
      rate: Number(row.querySelector(".ii-rate").value) || 0
    })).filter(it => it.description || it.qty || it.rate);
  }
  function refreshTotals() {
    document.querySelectorAll("#inv-items .inv-item").forEach(row => {
      row.querySelector(".ii-amount").textContent = money(
        (Number(row.querySelector(".ii-qty").value) || 0) *
        (Number(row.querySelector(".ii-rate").value) || 0));
    });
    const t = computeTotals(readItems(), $("#inv-discount").value,
      $("#inv-vat").checked, 5);
    $("#inv-totals").innerHTML =
      `Subtotal <b>${esc(money(t.subtotal))}</b>` +
      (t.discount ? ` &middot; Discount <b>- ${esc(money(t.discount))}</b>` : "") +
      ($("#inv-vat").checked ? ` &middot; Taxable amount <b>${esc(money(t.taxable))}</b>` +
        ` &middot; VAT 5% <b>${esc(money(t.vat))}</b>` : "") +
      ` &middot; Total <b>${esc(money(t.total))}</b>`;
    return t;
  }

  function openEditor(inv) {
    current = inv || null;
    $("#inv-dlg-title").textContent = inv ? "Invoice " + inv.invoice_number : "New invoice";
    $("#inv-number").textContent = inv ? inv.invoice_number
      : nextInvoiceNumber(invoices, new Date().getFullYear()) + " (assigned on save)";
    $("#inv-client").value = inv?.client_name || "";
    $("#inv-email").value = inv?.client_email || "";
    $("#inv-phone").value = inv?.client_phone || "";
    $("#inv-company").value = inv?.client_company || "";
    $("#inv-address").value = inv?.client_address || "";
    $("#inv-trn").value = inv?.client_trn || "";
    $("#inv-items").innerHTML =
      ((inv && inv.items && inv.items.length) ? inv.items : [{}]).map(itemRow).join("");
    $("#inv-discount").value = inv?.discount_amount ?? 0;
    $("#inv-vat").checked = inv ? !!inv.vat_enabled : vatActive(supplier);
    $("#inv-issue").value = inv?.issue_date || today();
    $("#inv-supply").value = inv?.date_of_supply || inv?.issue_date || today();
    $("#inv-due").value = inv?.due_date || "";
    $("#inv-status").value = inv?.status || "draft";
    $("#inv-notes").value = inv?.notes || "";
    $("#inv-delete").classList.toggle("hidden", !inv);
    $("#inv-payments-wrap").classList.toggle("hidden", !inv);
    $("#inv-dlg-msg").textContent = "";
    refreshTotals();
    updateShareLinks();
    if (inv) renderPayments();
    $("#inv-dlg").showModal();
  }

  function formInvoice() {
    const items = readItems();
    const t = computeTotals(items, $("#inv-discount").value, $("#inv-vat").checked, 5);
    return {
      client_name: $("#inv-client").value.trim(),
      client_email: $("#inv-email").value.trim() || null,
      client_phone: $("#inv-phone").value.trim() || null,
      client_company: $("#inv-company").value.trim() || null,
      client_address: $("#inv-address").value.trim() || null,
      client_trn: $("#inv-trn").value.trim() || null,
      items, currency: "AED",
      discount_amount: t.discount, vat_enabled: $("#inv-vat").checked, vat_rate: 5,
      subtotal: t.subtotal, vat_amount: t.vat, total: t.total,
      issue_date: $("#inv-issue").value || today(),
      date_of_supply: $("#inv-supply").value || $("#inv-issue").value || today(),
      due_date: $("#inv-due").value || null,
      status: $("#inv-status").value,
      notes: $("#inv-notes").value.trim() || null,
      updated_at: new Date().toISOString()
    };
  }

  async function save(e) {
    e.preventDefault();
    const dlgMsg = $("#inv-dlg-msg");
    const row = formInvoice();
    if (!row.client_name) { dlgMsg.textContent = "Client name is required."; return; }
    if (!row.items.length) { dlgMsg.textContent = "Add at least one invoice item."; return; }
    dlgMsg.textContent = "Saving...";
    if (current) {
      const { error } = await sb.from("invoices").update(row).eq("id", current.id);
      if (error) { dlgMsg.textContent = "Could not save: " + error.message; return; }
      Object.assign(current, row);
    } else {
      // Generate the number, retrying if someone else took it meanwhile
      // (the database unique constraint on invoice_number is the backstop).
      let saved = null, lastError = null;
      for (let attempt = 0; attempt < 5 && !saved; attempt++) {
        const number = nextInvoiceNumber(invoices, new Date().getFullYear());
        const id = (crypto.randomUUID ? crypto.randomUUID()
          : "inv-" + Date.now() + "-" + Math.random().toString(36).slice(2));
        const { error } = await sb.from("invoices")
          .insert(Object.assign({ id, invoice_number: number, created_by: me }, row));
        if (!error) saved = Object.assign({ id, invoice_number: number }, row);
        else {
          lastError = error;
          if (!/unique|duplicate|already exists/i.test(error.message || "")) break;
          await load(); // refresh numbers, then retry with the next one
        }
      }
      if (!saved) { dlgMsg.textContent = "Could not save: " + (lastError?.message || "unknown error"); return; }
      current = saved;
      invoices.unshift(saved);
      $("#inv-dlg-title").textContent = "Invoice " + saved.invoice_number;
      $("#inv-number").textContent = saved.invoice_number;
      $("#inv-delete").classList.remove("hidden");
      $("#inv-payments-wrap").classList.remove("hidden");
      renderPayments();
    }
    dlgMsg.textContent = "Saved.";
    updateShareLinks();
    render();
  }

  function downloadPdf() {
    if (!current) { $("#inv-dlg-msg").textContent = "Save the invoice first, then download the PDF."; return; }
    const inv = Object.assign({}, current, formInvoice());
    const blob = new Blob([buildInvoicePdf(inv, payments)], { type: "application/pdf" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = current.invoice_number + ".pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  function updateShareLinks() {
    const wa = $("#inv-whatsapp"), mail = $("#inv-email-link");
    if (!current) { wa.classList.add("hidden"); mail.classList.add("hidden"); return; }
    const paid = paidFor(current, payments);
    const balance = round2((Number(current.total) || 0) - paid);
    const text = `Hello ${current.client_name}, please find invoice ${current.invoice_number} ` +
      `from ${supplier.legal_name}. Total ${money(current.total)}` +
      (balance > 0 ? `, balance due ${money(balance)}` : ", paid in full") +
      (current.due_date ? `, due ${current.due_date}` : "") +
      `. I am attaching the PDF here. Thank you.`;
    const phone = String(current.client_phone || "").replace(/\D/g, "");
    // wa.me cannot attach files: this opens a chat with the message ready;
    // attach the downloaded PDF manually in WhatsApp.
    wa.href = "https://wa.me/" + phone + "?text=" + encodeURIComponent(text);
    wa.classList.toggle("hidden", !phone);
    mail.href = "mailto:" + encodeURIComponent(current.client_email || "") +
      "?subject=" + encodeURIComponent("Invoice " + current.invoice_number + " - " + supplier.legal_name) +
      "&body=" + encodeURIComponent(text + "\n\n(Please attach the downloaded PDF.)");
    mail.classList.toggle("hidden", !current.client_email);
  }

  // ----- payments -----
  async function renderPayments() {
    const mine = payments.filter(p => p.invoice_id === current.id);
    const paid = paidFor(current, payments);
    $("#inv-paid-line").innerHTML =
      `Total <b>${esc(money(current.total))}</b> &middot; Paid <b>${esc(money(paid))}</b>` +
      ` &middot; Balance <b>${esc(money(round2((Number(current.total) || 0) - paid)))}</b>` +
      ` &middot; Status <b>${esc(STATUS_LABELS[displayStatus(current, payments)])}</b>`;
    // Which payments have a proof file? (IDs only; files load on demand.)
    const { data: proofs } = await sb.from("invoice_payment_proofs")
      .select("id,payment_id,file_name").limit(5000);
    proofIds = {};
    (proofs || []).forEach(p => { proofIds[p.payment_id] = p; });
    $("#inv-pay-list").innerHTML = mine.length ? mine.map(p => `
      <div class="note-item" data-pay="${esc(p.id)}">
        <b>${esc(money(p.amount))}</b> &middot; ${esc(p.paid_on || "")} &middot; ${esc(p.method || "")}
        ${p.reference ? `<br>${esc(p.reference)}` : ""}
        <small>${esc(p.created_by || "")}</small>
        <div class="inv-pay-acts">
          ${proofIds[p.id]
            ? `<button type="button" class="btn ghost sm pay-proof-view">View proof</button>
               <button type="button" class="btn ghost sm pay-proof-dl">Download proof</button>`
            : `<label class="btn ghost sm">Upload proof / VAT PDF
                 <input type="file" class="pay-proof-file hidden" accept="application/pdf,image/png,image/jpeg,image/webp"></label>`}
          <button type="button" class="btn ghost sm danger pay-delete">Delete payment</button>
        </div>
      </div>`).join("")
      : '<p class="muted">No payments recorded yet.</p>';
    updateShareLinks();
  }

  const MAX_PROOF_BYTES = 1500000; // ~2 MB once base64-encoded
  function readProof(file) {
    return new Promise((resolve, reject) => {
      if (file.size > MAX_PROOF_BYTES)
        return reject(new Error("File is too large (max about 1.5 MB). Please compress the PDF or upload a smaller scan."));
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read that file."));
      reader.readAsDataURL(file);
    });
  }

  async function fetchProof(paymentId) {
    const meta = proofIds[paymentId];
    if (!meta) return null;
    const { data, error } = await sb.from("invoice_payment_proofs")
      .select("*").eq("id", meta.id);
    if (error || !data || !data[0]) throw new Error(error?.message || "Proof file not found.");
    return data[0];
  }

  function init(client, email) {
    sb = client; me = email || "";
    const statusSel = $("#inv-f-status");
    if (!statusSel || statusSel.dataset.wired) { load(); return; }
    statusSel.dataset.wired = "1";
    statusSel.innerHTML = '<option value="">All statuses</option>' +
      Object.entries(STATUS_LABELS).map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
    ["#inv-q", "#inv-f-status"].forEach(s => $(s).addEventListener("input", render));
    if ($("#sup-form")) $("#sup-form").addEventListener("submit", saveSupplier);
    $("#inv-reload").addEventListener("click", load);
    $("#inv-new").addEventListener("click", () => openEditor(null));
    $("#inv-rows").addEventListener("click", e => {
      const tr = e.target.closest("tr[data-id]");
      if (tr) openEditor(invoices.find(i => i.id === tr.dataset.id));
    });
    $("#inv-add-item").addEventListener("click", () => {
      $("#inv-items").insertAdjacentHTML("beforeend", itemRow({}));
      refreshTotals();
    });
    $("#inv-items").addEventListener("input", refreshTotals);
    $("#inv-items").addEventListener("click", e => {
      if (!e.target.classList.contains("ii-remove")) return;
      e.target.closest(".inv-item").remove();
      if (!document.querySelector("#inv-items .inv-item"))
        $("#inv-items").innerHTML = itemRow({});
      refreshTotals();
    });
    ["#inv-discount", "#inv-vat"].forEach(s => $(s).addEventListener("input", refreshTotals));
    $("#inv-form").addEventListener("submit", save);
    $("#inv-pdf").addEventListener("click", downloadPdf);
    $("#inv-close").addEventListener("click", () => $("#inv-dlg").close());
    $("#inv-delete").addEventListener("click", async () => {
      if (!current || !confirm("Permanently delete invoice " + current.invoice_number +
          " and its payments/proofs?")) return;
      const { error } = await sb.from("invoices").delete().eq("id", current.id);
      if (error) { $("#inv-dlg-msg").textContent = "Could not delete: " + error.message; return; }
      invoices = invoices.filter(i => i.id !== current.id);
      payments = payments.filter(p => p.invoice_id !== current.id);
      current = null;
      $("#inv-dlg").close();
      render();
    });
    $("#inv-pay-form").addEventListener("submit", async e => {
      e.preventDefault();
      if (!current) return;
      const amount = round2($("#inv-pay-amount").value);
      if (!(amount > 0)) { $("#inv-dlg-msg").textContent = "Enter a payment amount above zero."; return; }
      const file = $("#inv-pay-proof").files[0];
      let dataUrl = null;
      try { if (file) dataUrl = await readProof(file); }
      catch (err) { $("#inv-dlg-msg").textContent = err.message; return; }
      const payment = {
        id: crypto.randomUUID ? crypto.randomUUID() : undefined,
        invoice_id: current.id, amount,
        paid_on: $("#inv-pay-date").value || today(),
        method: $("#inv-pay-method").value,
        reference: $("#inv-pay-ref").value.trim() || null,
        created_by: me
      };
      const { error } = await sb.from("invoice_payments").insert(payment);
      if (error) { $("#inv-dlg-msg").textContent = "Could not record payment: " + error.message; return; }
      payments.push(payment);
      if (dataUrl) {
        const { error: proofError } = await sb.from("invoice_payment_proofs").insert({
          payment_id: payment.id, file_name: file.name,
          mime_type: file.type, data_url: dataUrl
        });
        if (proofError) $("#inv-dlg-msg").textContent =
          "Payment recorded, but proof upload failed: " + proofError.message;
      }
      e.target.reset();
      $("#inv-pay-date").value = today();
      renderPayments();
      render();
    });
    $("#inv-pay-date").value = today();
    $("#inv-pay-list").addEventListener("click", async e => {
      const wrap = e.target.closest("[data-pay]");
      if (!wrap) return;
      const paymentId = wrap.dataset.pay;
      try {
        if (e.target.classList.contains("pay-delete")) {
          if (!confirm("Delete this payment record (and its proof file)?")) return;
          const { error } = await sb.from("invoice_payments").delete().eq("id", paymentId);
          if (error) throw new Error(error.message);
          payments = payments.filter(p => p.id !== paymentId);
          renderPayments(); render();
        } else if (e.target.classList.contains("pay-proof-view") ||
                   e.target.classList.contains("pay-proof-dl")) {
          const proof = await fetchProof(paymentId);
          const a = document.createElement("a");
          a.href = proof.data_url;
          if (e.target.classList.contains("pay-proof-dl"))
            a.download = proof.file_name || "payment-proof.pdf";
          else { a.target = "_blank"; a.rel = "noopener"; }
          a.click();
        }
      } catch (err) {
        $("#inv-dlg-msg").textContent = err.message;
      }
    });
    $("#inv-pay-list").addEventListener("change", async e => {
      if (!e.target.classList.contains("pay-proof-file")) return;
      const paymentId = e.target.closest("[data-pay]").dataset.pay;
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await readProof(file);
        const { error } = await sb.from("invoice_payment_proofs").insert({
          payment_id: paymentId, file_name: file.name,
          mime_type: file.type, data_url: dataUrl
        });
        if (error) throw new Error(error.message);
        renderPayments();
      } catch (err) {
        $("#inv-dlg-msg").textContent = err.message;
      }
    });
    load();
  }

  api.init = init;
  api.reload = () => { if (sb) load(); };
})();
