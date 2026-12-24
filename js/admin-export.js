// Admin exports: Excel (.xlsx) and PDF report, generated in the browser.
// No external libraries: a minimal XLSX (zip of XML) and PDF writer.
(function () {
  const COLUMNS = [
    ["Received", l => (l.created_at || "").slice(0, 10)],
    ["Name", l => l.name || ""],
    ["Email", l => l.email || ""],
    ["Phone", l => l.phone || ""],
    ["Interest", l => l.interest || ""],
    ["Status", l => l.status || ""],
    ["Assigned to", l => l.assigned_to || ""],
    ["Follow-up", l => l.follow_up_date || ""],
    ["Source", l => [l.utm_source, l.utm_medium, l.utm_campaign].filter(Boolean).join(" / ")],
    ["Page", l => l.page_url || ""],
    ["Message", l => l.message || ""]
  ];

  function download(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const stamp = () => new Date().toISOString().slice(0, 10);

  // ---------- Excel (.xlsx) ----------
  const CRC_TABLE = (() => {
    const t = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    const u16 = v => [v & 255, (v >> 8) & 255];
    const u32 = v => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255];
    for (const [name, text] of files) {
      const nameBytes = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const local = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
        u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0));
      chunks.push(new Uint8Array(local), nameBytes, data);
      const cen = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
        u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length),
        u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset));
      central.push(new Uint8Array(cen), nameBytes);
      offset += local.length + nameBytes.length + data.length;
    }
    const centralSize = central.reduce((n, c) => n + c.length, 0);
    const end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0),
      u16(files.length), u16(files.length), u32(centralSize), u32(offset), u16(0)));
    return new Blob([...chunks, ...central, end],
      { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  const xmlEsc = s => String(s ?? "").replace(/[<>&"']/g,
    c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));
  const colName = i => { let s = ""; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; };

  function sheetXml(rows) {
    const body = rows.map((row, r) =>
      `<row r="${r + 1}">` + row.map((v, c) =>
        `<c r="${colName(c)}${r + 1}" t="inlineStr"${r === 0 ? ' s="1"' : ""}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`).join("") + "</row>").join("");
    const widths = COLUMNS.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${[12, 24, 28, 18, 24, 14, 16, 12, 24, 30, 50][i] || 18}" customWidth="1"/>`).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths}</cols><sheetData>${body}</sheetData></worksheet>`;
  }

  function excel(leads) {
    const rows = [COLUMNS.map(c => c[0])].concat(leads.map(l => COLUMNS.map(c => c[1](l))));
    const files = [
      ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Leads" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`],
      ["xl/worksheets/sheet1.xml", sheetXml(rows)]
    ];
    download(zipStore(files), `aes-leads-${stamp()}.xlsx`);
  }

  // ---------- PDF report ----------
  const pdfEsc = s => String(s ?? "").replace(/[^\x20-\x7E]/g, " ").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const clip = (s, n) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n - 3) + "..." : s; };

  function pdf(leads, summary) {
    const lines = [];
    lines.push({ t: "AES Empowers - Leads Report", size: 18, bold: true, gap: 26 });
    lines.push({ t: `Generated ${new Date().toLocaleString()}  |  ${leads.length} lead(s) in this report`, size: 10, gap: 18 });
    for (const [label, value] of summary) lines.push({ t: `${label}: ${value}`, size: 11, gap: 15 });
    lines.push({ t: "", size: 10, gap: 12 });
    lines.push({ t: "Name / Status / Interest / Contact / Follow-up", size: 11, bold: true, gap: 16 });
    for (const l of leads) {
      lines.push({ t: `${clip(l.name, 28)}  |  ${clip(l.status, 12)}  |  ${clip(l.interest, 26)}`, size: 10, gap: 13 });
      lines.push({ t: `    ${clip(l.email, 34)}  ${clip(l.phone, 20)}  Follow-up: ${l.follow_up_date || "-"}  Received: ${(l.created_at || "").slice(0, 10)}`, size: 9, gap: 15 });
    }
    if (!leads.length) lines.push({ t: "No leads match the current filters.", size: 11, gap: 15 });

    // Paginate: A4-ish page, 842 x 595 pt landscape for table width.
    const pages = [[]];
    let y = 545;
    for (const line of lines) {
      if (y - line.gap < 40) { pages.push([]); y = 545; }
      y -= line.gap;
      pages[pages.length - 1].push({ ...line, y });
    }

    const objects = [];
    const add = body => { objects.push(body); return objects.length; };
    const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    const boldId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
    const pageIds = [];
    for (let p = 0; p < pages.length; p++) {
      let stream = "";
      for (const line of pages[p]) {
        if (!line.t) continue;
        stream += `BT /${line.bold ? "F2" : "F1"} ${line.size} Tf 40 ${line.y} Td (${pdfEsc(line.t)}) Tj ET\n`;
      }
      stream += `BT /F1 8 Tf 40 24 Td (Page ${p + 1} of ${pages.length}) Tj ET\n`;
      const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
      pageIds.push({ contentId });
    }
    const pagesId = objects.length + pageIds.length + 1;
    for (const pg of pageIds) {
      pg.id = add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 842 595] ` +
        `/Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldId} 0 R >> >> /Contents ${pg.contentId} 0 R >>`);
    }
    add(`<< /Type /Pages /Kids [${pageIds.map(p => p.id + " 0 R").join(" ")}] /Count ${pageIds.length} >>`);
    const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

    let out = "%PDF-1.4\n";
    const offsets = [];
    objects.forEach((body, i) => { offsets[i] = out.length; out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach(off => { out += String(off).padStart(10, "0") + " 00000 n \n"; });
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    download(new Blob([out], { type: "application/pdf" }), `aes-leads-report-${stamp()}.pdf`);
  }

  window.AESExport = { excel, pdf };
})();
