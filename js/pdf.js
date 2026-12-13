/* FREEDOM — pembuat PDF mini (tanpa library), nota sewa & laporan.
   Font standar PDF (Helvetica / Courier) sehingga tidak butuh internet. Teks non-ASCII disederhanakan. */

/* ---------- format ---------- */
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN = BULAN.map(b => b.slice(0, 3));
const idr = n => 'Rp ' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const num = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const periodLabel = p => { const [y, m] = String(p).split('-'); return `${BULAN[+m - 1] || m} ${y}`; };
const periodShort = p => { const [y, m] = String(p).split('-'); return `${BLN[+m - 1] || m} ${y}`; };
const dmy = s => { const d = String(s).slice(0, 10).split('-'); return d.length === 3 ? `${d[2]}/${d[1]}/${d[0]}` : String(s); };
const dmyHm = iso => { const d = new Date(iso); const p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };

function terbilang(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return 'nol';
  const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const t = x => {
    if (x < 12) return s[x];
    if (x < 20) return s[x - 10] + ' belas';
    if (x < 100) return s[Math.floor(x / 10)] + ' puluh' + (x % 10 ? ' ' + s[x % 10] : '');
    if (x < 200) return 'seratus' + (x - 100 ? ' ' + t(x - 100) : '');
    if (x < 1000) return s[Math.floor(x / 100)] + ' ratus' + (x % 100 ? ' ' + t(x % 100) : '');
    if (x < 2000) return 'seribu' + (x - 1000 ? ' ' + t(x - 1000) : '');
    if (x < 1e6) return t(Math.floor(x / 1e3)) + ' ribu' + (x % 1e3 ? ' ' + t(x % 1e3) : '');
    if (x < 1e9) return t(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + t(x % 1e6) : '');
    if (x < 1e12) return t(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + t(x % 1e9) : '');
    return t(Math.floor(x / 1e12)) + ' triliun' + (x % 1e12 ? ' ' + t(x % 1e12) : '');
  };
  return t(n);
}
const terbilangRp = n => { const w = terbilang(n) + ' rupiah'; return w.charAt(0).toUpperCase() + w.slice(1); };

function wrapText(s, width) {
  const out = []; let line = '';
  String(s).split(/\s+/).filter(Boolean).forEach(w => {
    while (w.length > width) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, width)); w = w.slice(width); }
    if (!line) line = w; else if ((line + ' ' + w).length <= width) line += ' ' + w; else { out.push(line); line = w; }
  });
  if (line) out.push(line);
  return out.length ? out : [''];
}

/* ---------- PDF writer ---------- */
const PW = {
  r: '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584',
  b: '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584',
};
Object.keys(PW).forEach(k => { PW[k] = PW[k].split(' ').map(Number); });
const FONT_ID = { r: 'F1', b: 'F2', m: 'F3', mb: 'F4' };
const pf = n => String(Math.round(n * 100) / 100);
const pcol = c => `${pf(c[0])} ${pf(c[1])} ${pf(c[2])}`;

class Pdf {
  constructor(w, h) { this.w = w; this.h = h; this.pages = []; this.newPage(); }
  newPage(h) { this.p = { h: h || this.h, ops: [] }; this.pages.push(this.p); return this; }
  setHeight(h) { this.p.h = h; }
  static asc(s) {
    const map = { '–': '-', '—': '-', '→': '>', '·': '-', '“': '"', '”': '"', '‘': "'", '’': "'", '•': '*', '…': '...', '×': 'x' };
    return String(s ?? '').replace(/[–—→·“”‘’•…×]/g, c => map[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?');
  }
  static q(s) { return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  static width(s, font, size) {
    if (font === 'm' || font === 'mb') return s.length * 0.6 * size;
    const t = PW[font === 'b' ? 'b' : 'r']; let w = 0;
    for (const ch of s) { const c = ch.charCodeAt(0) - 32; w += (t[c] ?? 556); }
    return w * size / 1000;
  }
  text(x, y, s, o = {}) {
    const { size = 10, font = 'r', align = 'left', color = [0, 0, 0] } = o;
    s = Pdf.asc(s); const w = Pdf.width(s, font, size);
    if (align === 'center') x -= w / 2; else if (align === 'right') x -= w;
    this.p.ops.push(H => `BT /${FONT_ID[font]} ${size} Tf ${pcol(color)} rg 1 0 0 1 ${pf(x)} ${pf(H - y)} Tm (${Pdf.q(s)}) Tj ET`);
    return w;
  }
  line(x1, y1, x2, y2, o = {}) {
    const { w = 0.5, color = [0, 0, 0], dash = null } = o;
    this.p.ops.push(H => `q ${pf(w)} w ${pcol(color)} RG ${dash ? `[${dash}] 0 d ` : ''}${pf(x1)} ${pf(H - y1)} m ${pf(x2)} ${pf(H - y2)} l S Q`);
  }
  rect(x, y, w, h, o = {}) {
    const { fill = null, stroke = null, lw = 0.7 } = o;
    this.p.ops.push(H => `q ${fill ? pcol(fill) + ' rg ' : ''}${stroke ? pcol(stroke) + ' RG ' + pf(lw) + ' w ' : ''}${pf(x)} ${pf(H - y - h)} ${pf(w)} ${pf(h)} re ${fill && stroke ? 'B' : fill ? 'f' : 'S'} Q`);
  }
  /* cap bulat miring (mis. TERBAYAR): kotak + teks diputar derajat */
  stamp(cx, cy, s, deg, color, size = 26) {
    s = Pdf.asc(s); const w = Pdf.width(s, 'b', size), a = deg * Math.PI / 180, c = Math.cos(a), si = Math.sin(a);
    this.p.ops.push(H => `q ${pf(c)} ${pf(si)} ${pf(-si)} ${pf(c)} ${pf(cx)} ${pf(H - cy)} cm ${pcol(color)} RG ${pcol(color)} rg 2.4 w ${pf(-w / 2 - 12)} ${pf(-size * 0.35 - 8)} ${pf(w + 24)} ${pf(size + 4)} re S BT /F2 ${size} Tf 1 0 0 1 ${pf(-w / 2)} ${pf(-size * 0.35)} Tm (${Pdf.q(s)}) Tj ET Q`);
  }
  build() {
    const objs = []; const add = s => { objs.push(s); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>'); add('');
    ['Helvetica', 'Helvetica-Bold', 'Courier', 'Courier-Bold'].forEach(n => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`));
    const kids = [];
    for (const pg of this.pages) {
      const content = pg.ops.map(o => o(pg.h)).join('\n');
      const cid = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      const pid = add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pf(this.w)} ${pf(pg.h)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${cid} 0 R >>`);
      kids.push(pid + ' 0 R');
    }
    objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n'; const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return out;
  }
  blob() { return new Blob([this.build()], { type: 'application/pdf' }); }
}

/* ---------- nota pembayaran sewa ---------- */
const THERMAL_COLS = 32; // 58 mm ≈ 32 karakter per baris

function receiptModel(p, hotel, group) {
  return {
    group: group || 'FREEDOM Hotel Group', no: p.receipt_no, paidAt: p.paid_at, hotel: hotel?.name || p.name || '-', hotelCode: hotel?.code || p.code || '',
    city: hotel?.city || '', pic: hotel?.pic_name || '', picPhone: hotel?.pic_phone || '', period: p.period, nights: Number(p.nights) || 0, sales: Number(p.revenue) || 0,
    amount: Number(p.amount), detail: Array.isArray(p.detail) ? p.detail : [], method: p.method || 'transfer', reference: p.reference || '', note: p.note || '', by: p.paid_by_email || '',
  };
}
const METHOD = { transfer: 'Transfer bank', tunai: 'Tunai', lainnya: 'Lainnya' };

/* baris teks 32 kolom untuk printer thermal 58 mm */
function thermalLines(m) {
  const W = THERMAL_COLS, L = [];
  const add = (t, o = {}) => L.push({ t: Pdf.asc(t), ...o });
  const center = t => { t = Pdf.asc(t); return ' '.repeat(Math.max(0, Math.floor((W - t.length) / 2))) + t; };
  const lr = (a, b) => { a = Pdf.asc(a); b = Pdf.asc(b); if (a.length + b.length + 1 <= W) return [a + ' '.repeat(W - a.length - b.length) + b]; return [a, ' '.repeat(Math.max(0, W - b.length)) + b]; };
  const kv = (k, v) => wrapText(Pdf.asc(v), W - k.length).map((x, i) => (i ? ' '.repeat(k.length) : k) + x);
  wrapText(m.group.toUpperCase(), W).forEach(x => add(center(x), { b: true }));
  add(center('NOTA PEMBAYARAN UANG SEWA'), { b: true });
  add('='.repeat(W));
  kv('No   : ', m.no).forEach(x => add(x));
  kv('Tgl  : ', dmyHm(m.paidAt)).forEach(x => add(x));
  kv('Hotel: ', m.hotel).forEach(x => add(x));
  if (m.pic) kv('PIC  : ', m.pic).forEach(x => add(x));
  add('-'.repeat(W));
  lr('Periode', periodShort(m.period)).forEach(x => add(x));
  lr('Malam terjual', num(m.nights)).forEach(x => add(x));
  if (m.detail.length) {
    add('Rincian harga asli:', { b: true });
    m.detail.forEach(d => { wrapText(d.label, W).forEach(x => add(x)); lr(' ' + num(d.nights) + ' mlm x ' + num(d.price), num(d.amount)).forEach(x => add(x)); });
  }
  add('-'.repeat(W));
  add('TOTAL UANG SEWA DIBAYAR', { b: true });
  add(' '.repeat(Math.max(0, W - idr(m.amount).length)) + idr(m.amount), { b: true, big: true });
  wrapText('Terbilang: ' + terbilangRp(m.amount), W).forEach(x => add(x));
  add('-'.repeat(W));
  lr('Metode', METHOD[m.method] || m.method).forEach(x => add(x));
  if (m.reference) kv('Ref  : ', m.reference).forEach(x => add(x));
  if (m.by) kv('Oleh : ', m.by).forEach(x => add(x));
  add('');
  add(center('*** TERBAYAR ***'), { b: true });
  add(center('Terima kasih'));
  add(center('FREEDOM PMS'));
  add(''); add('');
  return L;
}

function receiptThermalPdf(m) {
  const lines = thermalLines(m), W = 164.41, size = 8, lh = 10, top = 10;
  const pdf = new Pdf(W, 100); let y = top;
  const x0 = (W - THERMAL_COLS * 0.6 * size) / 2;
  lines.forEach(l => {
    const big = l.big, sz = big ? 10 : size;
    const adv = big ? 13 : lh;
    y += adv - 2;
    if (big) pdf.text(W - x0, y, l.t.trim(), { font: 'mb', size: sz, align: 'right' });
    else pdf.text(x0, y, l.t, { font: l.b ? 'mb' : 'm', size: sz });
    y += 2;
  });
  pdf.setHeight(y + 8);
  return pdf;
}

function receiptThermalHtml(m) {
  const body = thermalLines(m).map(l => l.big ? `<div class="b big">${escHtml(l.t.trim())}</div>` : `<div class="${l.b ? 'b' : ''}">${escHtml(l.t) || '&nbsp;'}</div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(m.no)}</title><style>
@page{size:58mm auto;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}
body{width:58mm;padding:2mm 4.5mm 6mm 4.5mm;font-family:"Courier New",Courier,monospace;font-size:9.4px;line-height:1.28;color:#000}
div{white-space:pre;overflow:hidden}.b{font-weight:700}.big{font-size:12.5px;line-height:1.5;text-align:right;white-space:nowrap}
</style></head><body>${body}</body></html>`;
}

const escHtml = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* nota A5 (untuk dikirim lewat WhatsApp / arsip); tinggi halaman menyesuaikan jumlah rincian */
function receiptA5Pdf(m) {
  const W = 419.53, pdf = new Pdf(W, 595.28), blue = [0.18, 0.26, 0.72], grey = [0.42, 0.45, 0.58], ink = [0.08, 0.1, 0.2], green = [0.09, 0.55, 0.28], rule = [0.85, 0.87, 0.94];
  pdf.rect(0, 0, W, 92, { fill: blue });
  pdf.text(30, 40, m.group, { font: 'b', size: 17, color: [1, 1, 1] });
  pdf.text(30, 60, 'NOTA PEMBAYARAN UANG SEWA HOTEL', { size: 9.5, color: [0.85, 0.9, 1] });
  pdf.text(W - 30, 40, 'No. ' + m.no, { font: 'b', size: 10, align: 'right', color: [1, 1, 1] });
  pdf.text(W - 30, 58, dmyHm(m.paidAt), { size: 9.5, align: 'right', color: [0.85, 0.9, 1] });
  pdf.text(30, 128, 'DIBAYARKAN KEPADA', { font: 'b', size: 8, color: grey });
  pdf.text(30, 148, m.hotel, { font: 'b', size: 15, color: ink });
  let y = 164;
  if (m.city) { pdf.text(30, y, m.city, { size: 9.5, color: grey }); y += 14; }
  if (m.pic) { pdf.text(30, y, 'U.p. ' + m.pic + (m.picPhone ? '  -  ' + m.picPhone : ''), { size: 9.5, color: grey }); y += 14; }
  y = Math.max(y + 12, 196);
  const row = (k, v, bold) => { pdf.text(30, y + 16, k, { size: 9.5, color: grey }); pdf.text(W - 30, y + 16, v, { font: bold ? 'b' : 'r', size: 10, align: 'right', color: ink }); y += 22; pdf.line(30, y, W - 30, y, { color: rule }); };
  pdf.line(30, y, W - 30, y, { color: rule });
  row('Periode sewa', periodLabel(m.period), true); row('Malam terjual', num(m.nights) + ' malam', true);
  /* rincian harga asli per tipe kamar */
  if (m.detail.length) {
    y += 8; pdf.text(30, y + 10, 'RINCIAN HARGA ASLI (UANG SEWA)', { font: 'b', size: 8, color: grey }); y += 16;
    m.detail.slice(0, 14).forEach(d => { pdf.text(30, y + 11, d.label, { size: 9.5, color: ink }); pdf.text(W - 150, y + 11, num(d.nights) + ' x ' + num(d.price), { size: 9, align: 'right', color: grey }); pdf.text(W - 30, y + 11, idr(d.amount), { size: 9.5, align: 'right', color: ink }); y += 16; });
    if (m.detail.length > 14) { pdf.text(30, y + 11, `... dan ${m.detail.length - 14} rincian lainnya`, { size: 8.5, color: grey }); y += 16; }
    pdf.line(30, y + 2, W - 30, y + 2, { color: rule }); y += 4;
  }
  row('Metode pembayaran', METHOD[m.method] || m.method, false);
  if (m.reference) row('Referensi', m.reference, false);
  if (m.by) row('Dicatat oleh', m.by, false);
  y += 14; const boxY = y;
  pdf.rect(30, y, W - 60, 66, { fill: [0.93, 0.95, 1], stroke: [0.7, 0.76, 0.95] });
  pdf.text(46, y + 20, 'TOTAL UANG SEWA DIBAYAR', { font: 'b', size: 8.5, color: blue });
  pdf.text(46, y + 48, idr(m.amount), { font: 'b', size: 24, color: ink });
  pdf.stamp(W - 112, boxY + 36, 'TERBAYAR', -14, green, 20);
  y += 84;
  pdf.text(30, y, 'Terbilang:', { font: 'b', size: 9, color: grey });
  const tb = wrapText(terbilangRp(m.amount), 68); tb.forEach((ln, i) => pdf.text(30, y + 14 + i * 12, ln, { size: 10, color: ink })); y += 14 + tb.length * 12;
  if (m.note) { pdf.text(30, y + 8, 'Catatan: ' + m.note.slice(0, 80), { size: 9, color: grey }); y += 14; }
  const sy = y + 34;
  pdf.text(95, sy, 'Pusat', { size: 9.5, align: 'center', color: grey }); pdf.text(W - 95, sy, 'Penerima (Hotel)', { size: 9.5, align: 'center', color: grey });
  pdf.line(45, sy + 46, 145, sy + 46, { color: ink }); pdf.line(W - 145, sy + 46, W - 45, sy + 46, { color: ink });
  pdf.text(95, sy + 58, m.by ? m.by.split('@')[0] : '', { size: 8.5, align: 'center', color: grey }); pdf.text(W - 95, sy + 58, m.pic || '', { size: 8.5, align: 'center', color: grey });
  const H = Math.max(595.28, sy + 100); pdf.setHeight(H);
  pdf.text(W / 2, H - 22, 'Dokumen ini dibuat otomatis oleh FREEDOM PMS dan sah tanpa tanda tangan basah apabila nomor nota terdaftar.', { size: 6.8, align: 'center', color: grey });
  return pdf;
}

/* ---------- laporan pendapatan pusat ---------- */
/* rep: { group, title, subtitle, generated, kpi:{gross,rent,comm,nights}, rows:[{label,nights,gross,rent,comm}], hotels:[{name,percent,nights,gross,rent,comm}] }
   gross = penjualan kamar, rent = uang sewa ke hotel (harga asli), comm = komisi / pendapatan jasa pusat */
const REPORT_NOTE = 'Penjualan = pendapatan kamar per malam menginap lewat aplikasi & OTA (sebelum potongan OTA). Uang sewa = harga asli kamar milik hotel x malam terjual (uang yang diterima hotel). Komisi pusat = persen komisi tiap hotel (diatur admin pusat) x dasar komisi hotel (uang sewa, atau penjualan bila dipilih).';
function reportPdf(rep) {
  const W = 595.28, H = 841.89, M = 40, pdf = new Pdf(W, H), blue = [0.18, 0.26, 0.72], grey = [0.42, 0.45, 0.58], ink = [0.08, 0.1, 0.2];
  const header = () => {
    pdf.rect(0, 0, W, 6, { fill: blue });
    pdf.text(M, 36, rep.group, { font: 'b', size: 15, color: ink });
    pdf.text(M, 52, rep.title, { size: 10.5, color: grey });
    pdf.text(W - M, 36, 'Dicetak ' + dmyHm(rep.generated), { size: 8.5, align: 'right', color: grey });
    pdf.text(W - M, 50, rep.subtitle, { size: 8.5, align: 'right', color: grey });
    return 70;
  };
  let y = header();
  const foot = () => pdf.pages.forEach((pg, i) => { pdf.p = pg; pdf.text(W / 2, H - 20, `Halaman ${i + 1} dari ${pdf.pages.length}  -  FREEDOM PMS`, { size: 7.5, align: 'center', color: grey }); });
  const ensure = need => { if (y + need > H - 44) { pdf.newPage(); y = header(); return true; } return false; };
  const cw = (W - 2 * M - 20) / 3;
  [['Penjualan kamar', rep.kpi.gross], ['Uang sewa ke hotel', rep.kpi.rent], ['Komisi pusat', rep.kpi.comm]].forEach(([k, v], i) => {
    const x = M + i * (cw + 10);
    pdf.rect(x, y, cw, 50, { fill: [0.94, 0.96, 1], stroke: [0.82, 0.87, 0.98] });
    pdf.text(x + 10, y + 17, k, { size: 8, color: grey }); pdf.text(x + 10, y + 38, idr(v), { font: 'b', size: 13, color: ink });
  });
  y += 70;
  const table = (title, cols, rows, total) => {
    ensure(70); pdf.text(M, y + 10, title, { font: 'b', size: 11, color: ink }); y += 20;
    const tw = W - 2 * M, sum = cols.reduce((a, c) => a + c.w, 0), xs = []; let acc = M;
    cols.forEach(c => { xs.push(acc); acc += c.w / sum * tw; });
    const drawHead = () => { pdf.rect(M, y, tw, 20, { fill: blue }); cols.forEach((c, i) => pdf.text(c.a === 'r' ? xs[i] + c.w / sum * tw - 6 : xs[i] + 6, y + 13.5, c.h, { font: 'b', size: 8.5, color: [1, 1, 1], align: c.a === 'r' ? 'right' : 'left' })); y += 20; };
    drawHead();
    const line = (r, bold, fill) => {
      if (y + 18 > H - 44) { pdf.newPage(); y = header(); drawHead(); }
      if (fill) pdf.rect(M, y, tw, 18, { fill });
      cols.forEach((c, i) => { const v = String(r[i] ?? ''); pdf.text(c.a === 'r' ? xs[i] + c.w / sum * tw - 6 : xs[i] + 6, y + 12.5, v.slice(0, c.max || 60), { font: bold ? 'b' : 'r', size: 8.5, color: ink, align: c.a === 'r' ? 'right' : 'left' }); });
      y += 18; pdf.line(M, y, M + tw, y, { color: [0.88, 0.9, 0.96], w: 0.4 });
    };
    rows.forEach((r, i) => line(r, false, i % 2 ? [0.975, 0.98, 0.995] : null));
    if (!rows.length) line(['Tidak ada data pada periode ini.'], false, null);
    if (total) line(total, true, [0.9, 0.93, 1]);
    y += 16;
  };
  table('Pendapatan per periode', [{ h: 'Periode', w: 1.5, max: 22 }, { h: 'Malam', w: 0.7, a: 'r' }, { h: 'Penjualan kamar', w: 1.6, a: 'r' }, { h: 'Uang sewa hotel', w: 1.6, a: 'r' }, { h: 'Komisi pusat', w: 1.5, a: 'r' }],
    rep.rows.map(r => [r.label, num(r.nights), idr(r.gross), idr(r.rent), idr(r.comm)]), ['TOTAL', num(rep.kpi.nights), idr(rep.kpi.gross), idr(rep.kpi.rent), idr(rep.kpi.comm)]);
  table('Rincian per hotel', [{ h: 'Hotel', w: 2.1, max: 28 }, { h: 'Komisi', w: 0.7, a: 'r' }, { h: 'Malam', w: 0.7, a: 'r' }, { h: 'Penjualan kamar', w: 1.6, a: 'r' }, { h: 'Uang sewa hotel', w: 1.6, a: 'r' }, { h: 'Komisi pusat', w: 1.5, a: 'r' }],
    rep.hotels.map(h => [h.name, pf(h.percent) + '%', num(h.nights), idr(h.gross), idr(h.rent), idr(h.comm)]), ['TOTAL', '', num(rep.kpi.nights), idr(rep.kpi.gross), idr(rep.kpi.rent), idr(rep.kpi.comm)]);
  ensure(30);
  wrapText(REPORT_NOTE, 130).forEach((ln, i) => pdf.text(M, y + 8 + i * 10, ln, { size: 7.5, color: grey }));
  foot();
  return pdf;
}

function reportHtml(rep) {
  const t = (cols, rows, total) => `<table><thead><tr>${cols.map(c => `<th class="${c.a || ''}">${escHtml(c.h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((v, i) => `<td class="${cols[i].a || ''}">${escHtml(v)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}">Tidak ada data.</td></tr>`}${total ? `<tr class="tot">${total.map((v, i) => `<td class="${cols[i].a || ''}">${escHtml(v)}</td>`).join('')}</tr>` : ''}</tbody></table>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(rep.title)}</title><style>
@page{size:A4;margin:14mm}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#14182f;font-size:11px}
h1{font-size:18px;margin:0}.sub{color:#667091;margin:2px 0 14px}.kpi{display:flex;gap:10px;margin:0 0 16px}.kpi div{flex:1;border:1px solid #cfd8f6;background:#f0f4ff;border-radius:8px;padding:8px 10px}.kpi small{color:#667091;display:block}.kpi b{font-size:15px}
h2{font-size:13px;margin:16px 0 6px}table{width:100%;border-collapse:collapse}th{background:#2e43b8;color:#fff;text-align:left;padding:6px 8px;font-size:10.5px}td{padding:5px 8px;border-bottom:1px solid #e1e5f3}
.r{text-align:right}tr:nth-child(even) td{background:#f8f9fe}.tot td{font-weight:700;background:#e6ecff!important}.note{color:#667091;font-size:9.5px;margin-top:14px}
</style></head><body><h1>${escHtml(rep.group)}</h1><div class="sub">${escHtml(rep.title)} - ${escHtml(rep.subtitle)} - dicetak ${dmyHm(rep.generated)}</div>
<div class="kpi"><div><small>Penjualan kamar</small><b>${idr(rep.kpi.gross)}</b></div><div><small>Uang sewa ke hotel</small><b>${idr(rep.kpi.rent)}</b></div><div><small>Komisi pusat</small><b>${idr(rep.kpi.comm)}</b></div></div>
<h2>Pendapatan per periode</h2>${t([{ h: 'Periode' }, { h: 'Malam', a: 'r' }, { h: 'Penjualan kamar', a: 'r' }, { h: 'Uang sewa hotel', a: 'r' }, { h: 'Komisi pusat', a: 'r' }], rep.rows.map(r => [r.label, num(r.nights), idr(r.gross), idr(r.rent), idr(r.comm)]), ['TOTAL', num(rep.kpi.nights), idr(rep.kpi.gross), idr(rep.kpi.rent), idr(rep.kpi.comm)])}
<h2>Rincian per hotel</h2>${t([{ h: 'Hotel' }, { h: 'Komisi', a: 'r' }, { h: 'Malam', a: 'r' }, { h: 'Penjualan kamar', a: 'r' }, { h: 'Uang sewa hotel', a: 'r' }, { h: 'Komisi pusat', a: 'r' }], rep.hotels.map(h => [h.name, pf(h.percent) + '%', num(h.nights), idr(h.gross), idr(h.rent), idr(h.comm)]), ['TOTAL', '', num(rep.kpi.nights), idr(rep.kpi.gross), idr(rep.kpi.rent), idr(rep.kpi.comm)])}
<div class="note">${escHtml(REPORT_NOTE)}</div></body></html>`;
}

function reportCsv(rep) {
  const c = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const rows = [[rep.group], [rep.title], [rep.subtitle], [], ['Periode', 'Malam terjual', 'Penjualan kamar', 'Uang sewa ke hotel', 'Komisi pusat'],
    ...rep.rows.map(r => [r.label, r.nights, Math.round(r.gross), Math.round(r.rent), Math.round(r.comm)]), ['TOTAL', rep.kpi.nights, Math.round(rep.kpi.gross), Math.round(rep.kpi.rent), Math.round(rep.kpi.comm)], [],
    ['Hotel', 'Persen komisi', 'Malam terjual', 'Penjualan kamar', 'Uang sewa ke hotel', 'Komisi pusat'],
    ...rep.hotels.map(h => [h.name, h.percent, h.nights, Math.round(h.gross), Math.round(h.rent), Math.round(h.comm)]), ['TOTAL', '', rep.kpi.nights, Math.round(rep.kpi.gross), Math.round(rep.kpi.rent), Math.round(rep.kpi.comm)], [], [REPORT_NOTE]];
  return '\ufeff' + rows.map(r => r.map(c).join(',')).join('\r\n');
}

/* ---------- unduh / cetak / WhatsApp ---------- */
function saveBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
function printHtml(html) {
  const fr = document.createElement('iframe'); fr.setAttribute('aria-hidden', 'true');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.append(fr);
  const d = fr.contentWindow.document; d.open(); d.write(html); d.close();
  const done = () => setTimeout(() => fr.remove(), 500);
  fr.contentWindow.addEventListener('afterprint', done);
  setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (_) { done(); } }, 350);
  setTimeout(() => fr.remove(), 120000);
}
function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d;
  return d;
}
const waLink = (phone, text) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
function waMessage(m) {
  return `Yth. ${m.pic || 'Bapak/Ibu penanggung jawab'},\n\nNota pembayaran *uang sewa kamar* ${m.hotel} periode *${periodLabel(m.period)}* sebesar *${idr(m.amount)}* (${num(m.nights)} malam terjual, harga asli kamar) telah dibayarkan oleh ${m.group}.\n\nNo. nota: ${m.no}\nTanggal bayar: ${dmyHm(m.paidAt)}\n\nPDF nota terlampir. Terima kasih.`;
}
/* Bagikan file PDF lewat lembar bagikan perangkat (WhatsApp muncul sebagai pilihan) */
async function sharePdf(blob, name, text) {
  try {
    const file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title: name }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return true; }
  return false;
}
