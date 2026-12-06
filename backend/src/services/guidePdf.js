/**
 * User Guide → professional A4 PDF (PDFKit).
 * Cover · contents with page numbers · chapters with steps, tables, tips, warnings, screenshots · header/footer on every page.
 */
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const FONT_DIR = path.join(__dirname, '../assets/fonts');
const IMG_DIR = path.join(__dirname, '../guide/img');
const C = { navy: '#0b1f3a', navy2: '#142a4a', green: '#0e7c66', mint: '#ecfdf7', sun: '#f5c542', sunSoft: '#fef3c7', ink: '#0b1f3a', text: '#334155', muted: '#64748b', line: '#e2e8f0', soft: '#f3f6fb', amber: '#92400e' };
const A4 = { w: 595.28, h: 841.89 };
const M = { l: 56, r: 56, t: 70, b: 64 };
const CW = A4.w - M.l - M.r;
const cache = new Map();

function emblem(doc, x, y, s = 1) {
  doc.save().translate(x, y).scale(s);
  doc.roundedRect(0, 0, 64, 64, 16).fill(C.navy);
  doc.polygon([32, 11], [50, 21.5], [50, 42.5], [32, 53], [14, 42.5], [14, 21.5]).lineWidth(4).lineJoin('round').stroke(C.sun);
  doc.moveTo(32, 32).lineTo(32, 19).moveTo(32, 32).lineTo(43, 38.5).moveTo(32, 32).lineTo(21, 38.5).lineWidth(3).lineCap('round').stroke('#30c9a6');
  doc.circle(32, 32, 6).fill('#10ad8c');
  [[32, 19], [43, 38.5], [21, 38.5]].forEach(([cx, cy]) => doc.circle(cx, cy, 3.2).fill('#ffffff'));
  doc.restore();
}

function build(g, langLabel) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: M.t, bottom: M.b, left: M.l, right: M.r }, bufferPages: true, autoFirstPage: false,
    info: { Title: `${g.title} — ${g.subtitle} (${langLabel} · ${g.edition?.name || ''})`, Author: 'PSF Ngoma', Subject: g.subtitle, Keywords: 'PSF Ngoma, user guide' } });
  doc.registerFont('R', path.join(FONT_DIR, 'Jakarta-400.woff'));
  doc.registerFont('S', path.join(FONT_DIR, 'Jakarta-600.woff'));
  doc.registerFont('B', path.join(FONT_DIR, 'Jakarta-700.woff'));
  doc.registerFont('X', path.join(FONT_DIR, 'Jakarta-800.woff'));
  doc.registerFont('D', path.join(FONT_DIR, 'Fraunces-600.woff'));
  const L = g.labels;
  const bottom = () => A4.h - M.b;
  const space = (h) => { if (doc.y + h > bottom()) { doc.addPage(); doc.y = M.t; } };
  const audienceLabel = { all: L.forAll, owner: L.forOwners, staff: L.forStaff, public: L.forPublic };

  /* ---------------- Cover ---------------- */
  doc.addPage({ size: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } });
  doc.rect(0, 0, A4.w, A4.h).fill(C.navy);
  doc.rect(0, A4.h - 14, A4.w, 14).fill(C.green);
  doc.rect(56, 120, 4, 250).fill(C.sun);
  emblem(doc, 56, 48, 0.9);
  doc.font('X').fontSize(16).fillColor('#ffffff').text('PSF ', 120, 62, { continued: true }).fillColor(C.sun).text('Ngoma');
  doc.font('S').fontSize(9).fillColor('#9fb1cc').text(g.tagline.toUpperCase(), 120, 84, { characterSpacing: 1.2 });
  doc.font('S').fontSize(11).fillColor(C.sun).text(L.preparedFor.toUpperCase() + ' · PSF NGOMA', 76, 140, { characterSpacing: 2 });
  doc.font('D').fontSize(40).fillColor('#ffffff').text(g.subtitle, 76, 168, { width: 440, lineGap: 2 });
  doc.font('S').fontSize(18).fillColor('#c9d4e5').text(g.title, 76, doc.y + 8, { width: 440 });
  doc.font('R').fontSize(11).fillColor('#9fb1cc').text(g.intro, 76, doc.y + 22, { width: 430, lineGap: 3 });
  // Info chips
  const chipY = 600;
  const chipLabels = { en: ['Language', 'Updated'], rw: ['Ururimi', 'Cyavuguruwe'], fr: ['Langue', 'Mis à jour'] }[g.lang];
  const updated = new Date().toLocaleDateString(g.lang === 'fr' ? 'fr-FR' : 'en-GB', { year: 'numeric', month: 'long' });
  const chips = [[chipLabels[0], langLabel, 120], [g.edition?.label || '', g.edition?.name || '', 196], [chipLabels[1], updated, 128]];
  let cx = 76;
  chips.forEach(([label, txt, w], i) => {
    doc.roundedRect(cx, chipY, w, 46, 10).fill(i === 1 ? C.green : C.navy2);
    doc.font('S').fontSize(8).fillColor(i === 1 ? '#d7f5ec' : '#9fb1cc').text(label.toUpperCase(), cx + 14, chipY + 10, { width: w - 28, characterSpacing: 1, lineBreak: false });
    doc.font('B').fontSize(11).fillColor('#ffffff').text(txt, cx + 14, chipY + 23, { width: w - 28, lineBreak: false, ellipsis: true });
    cx += w + 12;
  });
  if (g.edition?.note) doc.font('R').fontSize(9.5).fillColor('#c9d4e5').text(g.edition.note, 76, chipY + 62, { width: 440 });
  doc.font('R').fontSize(9).fillColor('#6b82a6').text(`${g.version} · Private Sector Federation · Ngoma District · Eastern Province · Rwanda`, 76, A4.h - 60, { width: 440, lineBreak: false });

  /* ---------------- Contents placeholder (filled at the end) ---------------- */
  doc.addPage();
  const tocPage = doc.bufferedPageRange().count - 1;

  /* ---------------- Chapters ---------------- */
  const toc = [];
  g.sections.forEach((s, idx) => {
    doc.addPage();
    const pageNo = doc.bufferedPageRange().count; // 1-based
    toc.push({ n: idx + 1, title: s.title, page: pageNo, audience: audienceLabel[s.audience] });
    doc.outline.addItem(`${idx + 1}. ${s.title}`);

    // Chapter header block
    const top = M.t;
    doc.roundedRect(M.l, top, 46, 46, 12).fill(s.audience === 'staff' ? C.navy : C.green);
    doc.font('X').fontSize(18).fillColor('#ffffff').text(String(idx + 1).padStart(2, '0'), M.l, top + 13, { width: 46, align: 'center' });
    doc.font('S').fontSize(9).fillColor(C.green).text(`${L.chapter.toUpperCase()} ${idx + 1}  ·  ${L.audience.toUpperCase()}: ${audienceLabel[s.audience].toUpperCase()}`, M.l + 62, top + 2, { characterSpacing: 1 });
    doc.font('D').fontSize(24).fillColor(C.ink).text(s.title, M.l + 62, top + 16, { width: CW - 62 });
    doc.y = Math.max(doc.y, top + 50) + 14;
    doc.moveTo(M.l, doc.y).lineTo(A4.w - M.r, doc.y).lineWidth(1).stroke(C.line);
    doc.y += 16;

    if (s.intro) { doc.font('R').fontSize(11).fillColor(C.text).text(s.intro, M.l, doc.y, { width: CW, lineGap: 3 }); doc.y += 12; }

    // Screenshot
    const img = s.image && path.join(IMG_DIR, g.lang, `${s.image}.jpg`);
    if (img && fs.existsSync(img)) {
      const im = doc.openImage(img);
      const w = CW, h = Math.min((im.height / im.width) * w, 300);
      const iw = (im.width / im.height) * h;
      space(h + 34);
      const x = M.l + (CW - iw) / 2;
      doc.roundedRect(x - 4, doc.y - 4, iw + 8, h + 8, 8).fill(C.soft);
      doc.image(im, x, doc.y, { width: iw, height: h });
      doc.rect(x, doc.y, iw, h).lineWidth(0.6).stroke(C.line);
      doc.y += h + 8;
      doc.font('R').fontSize(8.5).fillColor(C.muted).text(`${L.screen}: ${s.title}`, M.l, doc.y, { width: CW, align: 'center' });
      doc.y += 14;
    }

    // Bullets
    (s.bullets || []).forEach((b) => {
      const h = doc.font('R').fontSize(10.5).heightOfString(b, { width: CW - 22, lineGap: 2.5 });
      space(h + 8);
      const y = doc.y;
      doc.circle(M.l + 5, y + 6.5, 3).fill(C.green);
      doc.fillColor(C.text).text(b, M.l + 18, y, { width: CW - 22, lineGap: 2.5 });
      doc.y += 6;
    });
    if (s.bullets) doc.y += 6;

    // Steps
    (s.steps || []).forEach((st, i) => {
      const hT = doc.font('B').fontSize(11.5).heightOfString(st.t, { width: CW - 46 });
      const hD = doc.font('R').fontSize(10.5).heightOfString(st.d, { width: CW - 46, lineGap: 2.5 });
      space(hT + hD + 18);
      const y = doc.y;
      doc.circle(M.l + 13, y + 11, 13).fill(C.navy);
      doc.font('B').fontSize(11).fillColor(C.sun).text(String(i + 1), M.l, y + 4.5, { width: 26, align: 'center' });
      doc.font('B').fontSize(11.5).fillColor(C.ink).text(st.t, M.l + 40, y + 3, { width: CW - 46 });
      doc.font('R').fontSize(10.5).fillColor(C.text).text(st.d, M.l + 40, doc.y + 2, { width: CW - 46, lineGap: 2.5 });
      if (i < s.steps.length - 1) doc.moveTo(M.l + 13, y + 26).lineTo(M.l + 13, doc.y + 6).lineWidth(1.2).dash(2, { space: 2 }).stroke('#c9d4e5').undash();
      doc.y += 12;
    });

    // Table
    if (s.table) {
      const cols = s.table.head.length;
      const colW = cols === 2 ? [CW * 0.34, CW * 0.66] : Array(cols).fill(CW / cols);
      const rowH = (cells, font, size) => Math.max(...cells.map((c, i) => doc.font(font).fontSize(size).heightOfString(String(c), { width: colW[i] - 20 }))) + 16;
      doc.y += 4;
      const hh = rowH(s.table.head, 'B', 9.5);
      space(hh + 30);
      let y = doc.y;
      doc.roundedRect(M.l, y, CW, hh, 6).fill(C.navy);
      let x = M.l;
      s.table.head.forEach((c, i) => { doc.font('B').fontSize(9.5).fillColor('#ffffff').text(String(c), x + 10, y + 8, { width: colW[i] - 20 }); x += colW[i]; });
      y += hh;
      s.table.rows.forEach((r, ri) => {
        const rh = rowH(r, 'R', 10);
        if (y + rh > bottom()) { doc.addPage(); y = M.t; }
        doc.rect(M.l, y, CW, rh).fill(ri % 2 ? '#ffffff' : C.soft);
        x = M.l;
        r.forEach((c, i) => { doc.font(i === 0 ? 'S' : 'R').fontSize(10).fillColor(i === 0 ? C.ink : C.text).text(String(c), x + 10, y + 8, { width: colW[i] - 20 }); x += colW[i]; });
        y += rh;
      });
      doc.rect(M.l, doc.y, 0, 0);
      doc.y = y + 14;
    }

    // Callout boxes
    const callout = (label, body, bg, bar, fg) => {
      const h = doc.font('R').fontSize(10).heightOfString(body, { width: CW - 40, lineGap: 2.5 }) + 34;
      space(h + 10);
      const y = doc.y;
      doc.roundedRect(M.l, y, CW, h, 8).fill(bg);
      doc.rect(M.l, y, 4, h).fill(bar);
      doc.font('B').fontSize(9).fillColor(fg).text(label.toUpperCase(), M.l + 20, y + 10, { characterSpacing: 1 });
      doc.font('R').fontSize(10).fillColor(C.text).text(body, M.l + 20, y + 24, { width: CW - 40, lineGap: 2.5 });
      doc.y = y + h + 10;
    };
    if (s.warn) callout(L.important, s.warn, C.sunSoft, '#e0a91c', C.amber);
    (s.tips || []).forEach((tp) => callout(L.tip, tp, C.mint, C.green, C.green));

    // FAQ
    (s.faq || []).forEach(([q, a]) => {
      const h = doc.font('B').fontSize(11).heightOfString(q, { width: CW }) + doc.font('R').fontSize(10.5).heightOfString(a, { width: CW - 14, lineGap: 2.5 }) + 22;
      space(h);
      doc.font('B').fontSize(11).fillColor(C.ink).text(q, M.l, doc.y, { width: CW });
      doc.font('R').fontSize(10.5).fillColor(C.text).text(a, M.l + 14, doc.y + 3, { width: CW - 14, lineGap: 2.5 });
      doc.y += 12;
    });
  });

  /* ---------------- Contents page ---------------- */
  doc.switchToPage(tocPage);
  doc.font('D').fontSize(28).fillColor(C.ink).text(L.contents, M.l, M.t);
  doc.y += 6;
  doc.font('R').fontSize(10.5).fillColor(C.muted).text(`${g.title} · ${g.subtitle} · ${langLabel} · ${g.edition?.label || ''}: ${g.edition?.name || ''}`, M.l, doc.y, { width: CW });
  doc.y += 18;
  let lastAud = null;
  toc.forEach((e) => {
    if (e.audience !== lastAud && (e.audience === L.forStaff)) {
      doc.y += 6;
      doc.font('B').fontSize(9).fillColor(C.green).text(L.forStaff.toUpperCase(), M.l, doc.y, { characterSpacing: 1.5 });
      doc.y += 4;
    }
    lastAud = e.audience;
    const y = doc.y;
    doc.font('B').fontSize(10.5).fillColor(C.green).text(String(e.n).padStart(2, '0'), M.l, y, { width: 26 });
    doc.font('S').fontSize(11).fillColor(C.ink).text(e.title, M.l + 30, y, { width: CW - 90 });
    const tw = doc.widthOfString(e.title);
    const dotsStart = M.l + 30 + Math.min(tw, CW - 90) + 8;
    doc.save().moveTo(dotsStart, y + 10).lineTo(A4.w - M.r - 34, y + 10).lineWidth(0.8).dash(1, { space: 3 }).stroke('#9fb1cc').undash().restore();
    doc.font('B').fontSize(10.5).fillColor(C.ink).text(String(e.page), A4.w - M.r - 30, y, { width: 30, align: 'right' });
    doc.y = y + 22;
  });

  /* ---------------- Header & footer on all pages except cover ---------------- */
  const range = doc.bufferedPageRange();
  for (let i = 1; i < range.count; i++) {
    doc.switchToPage(i);
    const keepY = doc.y;
    doc.page.margins.bottom = 0;
    emblem(doc, M.l, 26, 0.3);
    doc.font('B').fontSize(9).fillColor(C.ink).text('PSF Ngoma', M.l + 26, 28, { lineBreak: false });
    doc.font('R').fontSize(9).fillColor(C.muted).text(` · ${g.subtitle}`, M.l + 26 + doc.font('B').fontSize(9).widthOfString('PSF Ngoma'), 28, { lineBreak: false });
    doc.font('R').fontSize(8.5).fillColor(C.muted).text(g.edition ? `${g.edition.name} · ${langLabel}` : langLabel, A4.w - M.r - 220, 28, { width: 220, align: 'right', lineBreak: false });
    doc.moveTo(M.l, 48).lineTo(A4.w - M.r, 48).lineWidth(0.6).stroke(C.line);
    doc.moveTo(M.l, A4.h - 42).lineTo(A4.w - M.r, A4.h - 42).lineWidth(0.6).stroke(C.line);
    doc.font('R').fontSize(8).fillColor(C.muted).text(g.tagline, M.l, A4.h - 34, { width: CW - 80, lineBreak: false });
    doc.font('B').fontSize(8.5).fillColor(C.ink).text(`${L.page} ${i + 1} / ${range.count}`, A4.w - M.r - 100, A4.h - 34, { width: 100, align: 'right', lineBreak: false });
    doc.page.margins.bottom = M.b;
    doc.y = keepY;
  }
  return doc;
}

/** Returns a Buffer (cached per language until restart). */
async function guidePdf(g, langLabel) {
  const key = `${g.lang}:${g.edition?.role || 'all'}`;
  if (cache.has(key)) return cache.get(key);
  const doc = build(g, langLabel);
  const buf = await new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
  cache.set(key, buf);
  return buf;
}

module.exports = { guidePdf, clearGuideCache: () => cache.clear() };
