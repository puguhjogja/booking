import { DB, today, addDays, nightsBetween, ACTIVE } from './db.js';
import { CONFIG } from './config.js';

/* ============ util ============ */
const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const short = n => { n = Number(n) || 0; return n >= 1e9 ? (n / 1e9).toFixed(1) + 'M' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'jt' : n >= 1e3 ? Math.round(n / 1e3) + 'rb' : String(n); };
const dshort = s => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
const dow = s => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'short' });
const initials = n => String(n || '?').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const PAL = ['#3b6cf0', '#7c5cf0', '#e0457b', '#16a34a', '#e0a010', '#0ea5b7', '#d9480f'];
const hue = s => PAL[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % PAL.length];
const CHCOL = { traveloka: '#2aa7e8', tiketcom: '#2d5be3', agoda: '#e0457b', booking: '#1f3f8f', direct: '#16a34a' };
const ICON = {
  dash: '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  book: '<path d="M4 6h16v12H4zM8 6v12M4 12h4"/>',
  hk: '<path d="M4 20l3-9 5 2 5-2 3 9zM9 7a3 3 0 016 0"/>',
  ch: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7.5 8l3.5 8M16.5 8L13 16M8.5 6h7"/>',
  rep: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  set: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  bell: '<path d="M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4"/>',
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
const STATUS = { confirmed: ['Terkonfirmasi', ''], checked_in: ['Menginap', 'g'], checked_out: ['Selesai', 'v'], cancelled: ['Batal', 'r'], no_show: ['No show', 'w'] };
const HK = { clean: ['Bersih', '#16a34a'], dirty: ['Kotor', '#e0a010'], inspected: ['Diperiksa', '#3b6cf0'], out_of_order: ['Rusak / OOO', '#e5484d'] };

function toast(msg, bad) {
  const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg;
  $('#toast').append(t); setTimeout(() => t.remove(), 3600);
}
function modal(title, body, onMount) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-bg"><div class="modal"><h3>${title}<button class="x" data-act="closemodal">✕</button></h3>${body}</div></div>`;
  $('.modal-bg', root).addEventListener('mousedown', e => { if (e.target.classList.contains('modal-bg')) closeModal(); });
  onMount && onMount($('.modal', root));
}
const closeModal = () => { $('#modal-root').innerHTML = ''; };
const fd = form => Object.fromEntries(new FormData(form));
const fail = e => toast(e.message || String(e), true);

/* ============ state ============ */
const S = { types: [], rooms: [], plans: [], channels: [], map: [], rates: [], guests: [], res: [], folio: [], maint: [], sync: [] };
const UI = { route: 'dash', calStart: addDays(today(), -1), resTab: 'all', q: '', rtype: null, rplan: null, chTab: 'channels', repRange: 'month' };

async function load() {
  const names = ['room_types', 'rooms', 'rate_plans', 'channels', 'channel_room_map', 'rates', 'guests', 'reservations', 'folio_items', 'maintenance_logs', 'sync_log'];
  const r = await Promise.all(names.map(n => DB.list(n)));
  [S.types, S.rooms, S.plans, S.channels, S.map, S.rates, S.guests, S.res, S.folio, S.maint, S.sync] = r;
  S.types.sort((a, b) => a.base_price - b.base_price);
  S.rooms.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  UI.rtype ||= S.types[0]?.id; UI.rplan ||= S.plans[0]?.id;
}

/* ============ helper domain ============ */
const act = r => ACTIVE.includes(r.status);
const typeOf = id => S.types.find(x => x.id === id);
const roomOf = id => S.rooms.find(x => x.id === id);
const guestOf = id => S.guests.find(x => x.id === id);
const chOf = id => S.channels.find(x => x.id === id);
const chName = r => r.channel_id ? (chOf(r.channel_id)?.name || 'OTA') : 'Direct';
const chColor = r => r.channel_id ? (CHCOL[chOf(r.channel_id)?.code] || hue(r.channel_id)) : CHCOL.direct;
const totalRooms = tid => S.rooms.filter(r => r.room_type_id === tid && r.hk_status !== 'out_of_order').length;
const soldOn = (tid, d) => S.res.filter(r => act(r) && r.room_type_id === tid && r.check_in <= d && d < r.check_out).length;
const availOn = (tid, d) => Math.max(0, totalRooms(tid) - soldOn(tid, d));
const occOn = d => { const n = S.rooms.length || 1; return S.res.filter(r => act(r) && r.check_in <= d && d < r.check_out).length / n; };
function rateFor(tid, pid, d) {
  const row = S.rates.find(x => x.room_type_id === tid && x.rate_plan_id === pid && x.date === d);
  if (row) return row;
  return { price: Number(typeOf(tid)?.base_price || 0) + Number(S.plans.find(p => p.id === pid)?.addon_price || 0), min_stay: 1, stop_sell: false, _def: true };
}
function quote(tid, pid, ci, co) { let t = 0; for (let d = ci; d < co; d = addDays(d, 1)) t += Number(rateFor(tid, pid, d).price); return t; }
const freeRooms = (ci, co, excl) => S.rooms.filter(r => r.hk_status !== 'out_of_order' &&
  !S.res.some(x => x.id !== excl && x.room_id === r.id && act(x) && x.check_in < co && ci < x.check_out));
const folioTotal = rid => S.folio.filter(f => f.reservation_id === rid).reduce((a, f) => a + f.qty * f.price, 0);

/* ============ layout ============ */
const NAV = [['dash', 'Dashboard', 'dash'], ['cal', 'Kalender', 'cal'], ['res', 'Reservasi', 'book'], ['hk', 'Housekeeping', 'hk'], ['ch', 'Channel', 'ch'], ['rep', 'Laporan', 'rep'], ['set', 'Pengaturan', 'set']];

function shell(inner, user) {
  const name = (user?.email || 'Staf').split('@')[0];
  return `<div class="frame"><div class="shell">
  <aside class="side">
    <div class="brand"><div class="logo">F</div><div><b>FREEDOM</b><small>PMS · CHANNEL MANAGER</small></div></div>
    <nav class="nav">${NAV.map(([k, l, i]) => `<a data-act="go" data-r="${k}" class="${UI.route === k ? 'on' : ''}">${ico(i)}<span>${l}</span></a>`).join('')}</nav>
    <div class="foot"><span class="badge-mode ${DB.mode === 'supabase' ? 'live' : ''}">${DB.mode === 'supabase' ? '● Supabase live' : 'Mode demo'}</span></div>
  </aside>
  <main class="main">
    <div class="top">
      <div class="avatar">${esc(initials(name))}</div>
      <div class="welcome"><small>Selamat datang,</small><b>${esc(name)}</b></div><div class="sp"></div>
      <form class="search" data-form="search">${ico('search').replace('<svg', '<svg width="16" height="16"')}<input name="q" placeholder="Cari tamu / kode…" value="${esc(UI.q)}"></form>
      <div class="iconbtn" data-act="go" data-r="res" title="Reservasi">${ico('chat')}</div>
      <div class="iconbtn" data-act="go" data-r="ch" title="Log sinkron">${ico('bell')}${S.sync.some(s => s.status === 'error') ? '<i></i>' : ''}</div>
    </div>
    <div id="view">${inner}</div>
  </main></div></div>`;
}

/* ============ charts ============ */
function smooth(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
}
function lineChart(days, s1, s2) {
  const W = 640, H = 220, L = 34, B = 26, T = 12, R = 12, iw = W - L - R, ih = H - T - B;
  const x = i => L + (iw * i) / (days.length - 1), y = v => T + ih - (ih * v) / 100;
  const p1 = s1.map((v, i) => [x(i), y(v)]), p2 = s2.map((v, i) => [x(i), y(v)]);
  const grid = [0, 25, 50, 75, 100].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(110,125,185,.2)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#7b84a3">${v}</text>`).join('');
  const labels = days.map((d, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#7b84a3">${dow(d)} ${new Date(d + 'T00:00:00').getDate()}</text>`).join('');
  const area = smooth(p1) + ` L${x(days.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Okupansi dan pendapatan">
  <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b82f6" stop-opacity=".3"/><stop offset="1" stop-color="#3b82f6" stop-opacity="0"/></linearGradient></defs>
  ${grid}<path d="${area}" fill="url(#ga)"/><path d="${smooth(p2)}" fill="none" stroke="#7c5cf0" stroke-width="2.4"/>
  <path d="${smooth(p1)}" fill="none" stroke="#2f7be8" stroke-width="2.6"/>
  ${p1.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#fff" stroke="#2f7be8" stroke-width="2"/>`).join('')}${labels}</svg>`;
}

/* ============ views ============ */
function vDash() {
  const t = today(), n = S.rooms.length || 1;
  const occNow = S.res.filter(r => act(r) && r.check_in <= t && t < r.check_out).length;
  const occPct = Math.round((occNow / n) * 100), yPct = Math.round(occOn(addDays(t, -1)) * 100);
  const bars = Array.from({ length: 14 }, (_, i) => Math.max(6, occOn(addDays(t, i - 6)) * 34)).map(h => `<i style="height:${h}px"></i>`).join('');
  const logs = S.sync.slice(-20), okp = logs.length ? Math.round((logs.filter(l => l.status === 'ok').length / logs.length) * 100) : 100;
  const ring = p => `conic-gradient(#3b82f6 0, #8b5cf6 ${p * .35}%, #ec4899 ${p * .7}%, #f59e0b ${p}%, #dfe5f8 ${p}%)`;
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 3));
  const occS = days.map(d => occOn(d) * 100);
  const revD = d => S.res.filter(r => act(r) && r.check_in <= d && d < r.check_out).reduce((a, r) => a + r.total / Math.max(1, nightsBetween(r.check_in, r.check_out)), 0);
  const revs = days.map(revD), mx = Math.max(1, ...revs), revS = revs.map(v => (v / mx) * 100);
  const totalRev = revs.reduce((a, b) => a + b, 0), avgOcc = Math.round(occS.reduce((a, b) => a + b, 0) / 7);
  const arrivals = S.res.filter(r => r.status === 'confirmed' && r.check_in === t);
  const deps = S.res.filter(r => r.status === 'checked_in' && r.check_out === t);
  const dl = [...arrivals.map(r => ['', 'Check-in', r]), ...deps.map(r => ['w', 'Check-out', r])].slice(0, 4);
  const feed = [...S.sync.map(s => ({ t: s.created_at, who: chOf(s.channel_id)?.name || 'Sistem', txt: `${s.direction === 'in' ? '↓' : '↑'} ${s.event}${s.status === 'error' ? ' — GAGAL' : ''}` })),
  ...S.res.map(r => ({ t: r.created_at, who: chName(r), txt: `Reservasi ${r.code} · ${esc(guestOf(r.guest_id)?.name || '')}` }))]
    .sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 4);
  const hk = Object.entries(HK).map(([k, [l, c]]) => [l, c, S.rooms.filter(r => r.hk_status === k).length]);
  return `
  <div class="grid g3">
    <div class="card"><div class="ctitle"><span>Kamar Terisi</span><span class="more">⋮</span></div>
      <div class="stat"><div class="v">${occNow}<small>${occPct - yPct >= 0 ? '+' : ''}${occPct - yPct}%</small></div><div class="bars">${bars}</div></div></div>
    <div class="card"><div class="ctitle">Okupansi Hari Ini</div>
      <div class="stat"><div class="v">${occPct}%</div><div class="donut" style="background:${ring(Math.max(occPct, 2))}"></div></div></div>
    <div class="card"><div class="ctitle"><span>Kesehatan Sinkron OTA</span>${ico('rep').replace('<svg', '<svg width="16" height="16"')}</div>
      <div class="stat"><div class="v">${okp}%</div><div style="flex:1;max-width:110px"><div class="hbar"><i style="width:${okp}%"></i></div></div></div></div>
  </div>
  <div class="grid g-main" style="margin-top:16px">
    <div class="card"><h3>Ikhtisar Okupansi &amp; Pendapatan
      <span class="legend"><span>Pendapatan<b>${rp(totalRev)}</b></span><span>Okupansi<b>${avgOcc}%</b></span></span></h3>${lineChart(days, occS, revS)}</div>
    <div class="card"><h3>Kedatangan &amp; Keberangkatan <span class="more">⋯</span></h3>
      <div class="list">${dl.map(([c, l, r]) => `<div class="dl ${c}" style="cursor:pointer" data-act="resview" data-id="${r.id}"><div class="row"><b>${esc(guestOf(r.guest_id)?.name)}</b><span class="pill ${c ? 'w' : ''}">${l}</span></div><small>Kamar ${esc(roomOf(r.room_id)?.number)} · ${chName(r)}</small></div>`).join('') || '<span class="muted">Tidak ada jadwal hari ini.</span>'}</div>
      <div class="center"><button class="btn sm" data-act="go" data-r="res">Lihat Semua</button></div></div>
  </div>
  <div class="grid g-main" style="margin-top:16px">
    <div class="card"><h3>Aktivitas Terbaru <span class="more">⋯</span></h3>
      <div class="list">${feed.map(f => `<div class="row"><div class="row"><span class="av" style="background:${hue(f.who)}">${esc(initials(f.who))}</span><div><div>${f.txt}</div><small class="muted">${esc(f.who)}</small></div></div><small class="muted">${new Date(f.t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('')}</div></div>
    <div class="card"><h3>Status Kamar <span class="more">⋯</span></h3>
      <div class="list">${hk.map(([l, c, n]) => `<div class="row"><span><span class="dot" style="background:${c}"></span>${l}</span><b>${n}</b></div>`).join('')}</div></div>
  </div>`;
}

function vCal() {
  const start = UI.calStart, N = 14, t = today();
  const days = Array.from({ length: N }, (_, i) => addDays(start, i)), end = addDays(start, N);
  let body = '';
  S.types.forEach(ty => {
    body += `<tr><td class="grp rn" colspan="${N + 1}">${esc(ty.name)} · sisa pooled hari ini: ${availOn(ty.id, t)}/${totalRooms(ty.id)}</td></tr>`;
    S.rooms.filter(r => r.room_type_id === ty.id).forEach(room => {
      let cells = '', i = 0;
      while (i < N) {
        const d = days[i];
        const r = S.res.find(x => x.room_id === room.id && act(x) && x.check_in <= d && d < x.check_out);
        if (r) {
          const span = Math.min(nightsBetween(d, r.check_out), N - i);
          cells += `<td colspan="${span}"><span class="bar ${r.status === 'checked_in' ? 'in' : ''}" style="background:${chColor(r)}" data-act="resview" data-id="${r.id}" title="${esc(chName(r))}">${esc(guestOf(r.guest_id)?.name)}</span></td>`;
          i += span;
        } else {
          const blocked = room.hk_status === 'out_of_order';
          cells += `<td class="${blocked ? '' : 'empty'}" ${blocked ? 'style="background:repeating-linear-gradient(45deg,#fde5e5,#fde5e5 6px,#fff 6px,#fff 12px)"' : `data-act="newres" data-type="${ty.id}" data-date="${d}"`}></td>`;
          i++;
        }
      }
      body += `<tr><td class="rn">${esc(room.number)} ${room.hk_status === 'dirty' ? '🧹' : ''}</td>${cells}</tr>`;
    });
  });
  const legend = [...S.channels.map(c => [c.name, CHCOL[c.code] || hue(c.id)]), ['Direct', CHCOL.direct]].map(([n, c]) => `<span class="row" style="gap:5px"><span class="dot" style="background:${c}"></span>${esc(n)}</span>`).join('');
  return `<div class="pagehead"><h2>Kalender Reservasi</h2><div class="row"><button class="btn ghost sm" data-act="calprev">‹ 7 hari</button><button class="btn ghost sm" data-act="caltoday">Hari ini</button><button class="btn ghost sm" data-act="calnext">7 hari ›</button><button class="btn sm" data-act="newres">+ Reservasi</button></div></div>
  <div class="card"><div class="tablewrap"><table class="cal"><thead><tr><th class="rn">Kamar</th>${days.map(d => `<th class="${d === t ? 'today' : ''}">${dow(d)}<br>${dshort(d)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>
  <div class="row" style="justify-content:flex-start;flex-wrap:wrap;gap:14px;margin-top:12px;font-size:12px">${legend}</div></div>`;
}

function vRes() {
  const t = today(), q = UI.q.trim().toLowerCase();
  const tabs = { all: 'Semua', arr: 'Datang hari ini', stay: 'Menginap', dep: 'Pulang hari ini' };
  let list = S.res.filter(r => r.status !== 'cancelled' || UI.resTab === 'all');
  if (UI.resTab === 'arr') list = list.filter(r => r.status === 'confirmed' && r.check_in === t);
  if (UI.resTab === 'stay') list = list.filter(r => r.status === 'checked_in');
  if (UI.resTab === 'dep') list = list.filter(r => r.status === 'checked_in' && r.check_out === t);
  if (q) list = list.filter(r => (guestOf(r.guest_id)?.name || '').toLowerCase().includes(q) || r.code.toLowerCase().includes(q) || String(r.ext_ref || '').toLowerCase().includes(q));
  list.sort((a, b) => b.check_in.localeCompare(a.check_in));
  return `<div class="pagehead"><h2>Reservasi &amp; Front Desk</h2><button class="btn" data-act="newres">+ Reservasi baru</button></div>
  <div class="tabs">${Object.entries(tabs).map(([k, l]) => `<button class="${UI.resTab === k ? 'on' : ''}" data-act="restab" data-k="${k}">${l}</button>`).join('')}</div>
  <div class="card"><div class="tablewrap"><table><thead><tr><th>Kode</th><th>Tamu</th><th>Kamar</th><th>Check-in</th><th>Check-out</th><th>Kanal</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map(r => { const [sl, sc] = STATUS[r.status] || [r.status, '']; return `<tr><td><b>${esc(r.code)}</b></td><td>${esc(guestOf(r.guest_id)?.name)}</td><td>${esc(roomOf(r.room_id)?.number)} · ${esc(typeOf(r.room_type_id)?.name)}</td><td>${dshort(r.check_in)}</td><td>${dshort(r.check_out)}</td><td><span class="dot" style="background:${chColor(r)}"></span>${esc(chName(r))}</td><td>${rp(r.total)}</td><td><span class="pill ${sc}">${sl}</span></td><td><button class="btn ghost sm" data-act="resview" data-id="${r.id}">Detail</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">Tidak ada data.</td></tr>'}
  </tbody></table></div></div>`;
}

function vHk() {
  const open = S.maint.filter(m => m.status !== 'done');
  return `<div class="pagehead"><h2>Housekeeping &amp; Maintenance</h2><button class="btn" data-act="newmaint">+ Laporan perbaikan</button></div>
  <div class="rooms">${S.rooms.map(r => `<div class="room ${r.hk_status}"><div class="row"><b>${esc(r.number)}</b><small class="muted">${esc(typeOf(r.room_type_id)?.name)}</small></div>
    <select data-change="hk" data-id="${r.id}">${Object.entries(HK).map(([k, [l]]) => `<option value="${k}" ${r.hk_status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}</div>
  <div class="card" style="margin-top:16px"><h3>Log perbaikan (${open.length} terbuka)</h3><div class="tablewrap"><table><thead><tr><th>Kamar</th><th>Masalah</th><th>Pelapor</th><th>Status</th><th></th></tr></thead><tbody>
  ${[...S.maint].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map(m => `<tr><td>${esc(roomOf(m.room_id)?.number)}</td><td>${esc(m.issue)}</td><td>${esc(m.reported_by || '-')}</td>
  <td><select data-change="maint" data-id="${m.id}" style="padding:4px 6px">${[['open', 'Terbuka'], ['progress', 'Dikerjakan'], ['done', 'Selesai']].map(([k, l]) => `<option value="${k}" ${m.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Belum ada log.</td></tr>'}
  </tbody></table></div></div>`;
}

function vCh() {
  const tabs = { channels: 'Kanal OTA', rates: 'Rate & Restriksi', log: 'Log Sinkron' };
  let body = '';
  if (UI.chTab === 'channels') {
    body = `<div class="grid g3">${S.channels.map(c => `<div class="card chcard"><div class="row"><div class="row"><span class="av" style="background:${CHCOL[c.code] || hue(c.id)}">${esc(initials(c.name))}</span><div><b>${esc(c.name)}</b><br><small class="muted">Markup ${c.markup_pct || 0}%</small></div></div>
      <label class="sw"><input type="checkbox" data-change="chactive" data-id="${c.id}" ${c.active ? 'checked' : ''}><span></span></label></div>
      <small class="muted">Sinkron terakhir: ${c.last_sync_at ? new Date(c.last_sync_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : 'belum pernah'}</small>
      <div class="actions" style="margin:0"><button class="btn sm" data-act="syncnow" data-id="${c.id}">Sinkron sekarang</button><button class="btn ghost sm" data-act="chedit" data-id="${c.id}">Pengaturan &amp; mapping</button><button class="btn ghost sm" data-act="simota" data-id="${c.id}" title="Uji: buat booking dari kanal ini">Uji booking</button></div></div>`).join('')}
      <div class="card chcard" style="border-style:dashed;justify-content:center;align-items:center;min-height:150px;cursor:pointer" data-act="chadd"><b style="font-size:26px">＋</b><b>Tambah OTA baru</b><small class="muted">Sinkronisasi kanal lain (Expedia, Pegipegi, dll.)</small></div></div>
      <div class="card" style="margin-top:16px"><h3>Pooled inventory — sisa kamar saat ini (berlaku sama untuk semua kanal)</h3>
      <div class="list">${S.types.map(ty => `<div class="row"><span>${esc(ty.name)}</span><span><b>${availOn(ty.id, today())}</b> dari ${totalRooms(ty.id)} kamar tersedia malam ini</span></div>`).join('')}</div></div>`;
  } else if (UI.chTab === 'rates') {
    const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i));
    body = `<div class="card"><div class="form" style="margin-bottom:12px"><div><label>Tipe kamar</label><select data-change="rtype">${S.types.map(t => `<option value="${t.id}" ${UI.rtype === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
    <div><label>Rate plan</label><select data-change="rplan">${S.plans.map(p => `<option value="${p.id}" ${UI.rplan === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div></div>
    <div class="tablewrap"><table class="rategrid"><thead><tr><th>14 hari ke depan</th>${days.map(d => `<th>${dow(d)}<br>${dshort(d)}</th>`).join('')}</tr></thead><tbody>
    <tr><td>Sisa kamar</td>${days.map(d => { const a = availOn(UI.rtype, d); return `<td class="avl ${a ? '' : 'z'}">${a}</td>`; }).join('')}</tr>
    <tr><td>Harga (Rp)</td>${days.map(d => `<td><input type="number" min="0" step="1000" value="${rateFor(UI.rtype, UI.rplan, d).price}" data-change="rate" data-f="price" data-d="${d}"></td>`).join('')}</tr>
    <tr><td>Min. menginap</td>${days.map(d => `<td><input type="number" min="1" value="${rateFor(UI.rtype, UI.rplan, d).min_stay}" data-change="rate" data-f="min_stay" data-d="${d}"></td>`).join('')}</tr>
    <tr><td>Stop sell</td>${days.map(d => `<td style="text-align:center"><input type="checkbox" style="width:18px;height:18px" ${rateFor(UI.rtype, UI.rplan, d).stop_sell ? 'checked' : ''} data-change="rate" data-f="stop_sell" data-d="${d}"></td>`).join('')}</tr>
    </tbody></table></div><p class="muted" style="margin-bottom:0">Setiap perubahan otomatis dikirim ke semua OTA aktif (harga OTA = harga dasar + markup kanal).</p></div>`;
  } else {
    body = `<div class="card"><div class="tablewrap"><table><thead><tr><th>Waktu</th><th>Kanal</th><th>Arah</th><th>Kejadian</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>
    ${[...S.sync].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 60).map(l => `<tr><td>${new Date(l.created_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' })}</td><td>${esc(chOf(l.channel_id)?.name || '-')}</td><td>${l.direction === 'in' ? '↓ Masuk' : '↑ Keluar'}</td><td>${esc(l.event)}</td><td><span class="pill ${l.status === 'ok' ? 'g' : 'r'}">${l.status}</span></td><td>${esc(l.message || '')}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  }
  return `<div class="pagehead"><h2>Channel Manager</h2><button class="btn" data-act="syncall">Sinkron semua kanal</button></div>
  <div class="tabs">${Object.entries(tabs).map(([k, l]) => `<button class="${UI.chTab === k ? 'on' : ''}" data-act="chtab" data-k="${k}">${l}</button>`).join('')}</div>${body}`;
}

function reportData() {
  const t = today(); const from = UI.repRange === 'month' ? t.slice(0, 8) + '01' : addDays(t, -29); const to = addDays(t, 1);
  const nR = S.rooms.length || 1; const days = nightsBetween(from, to);
  const by = {}; let rev = 0, sold = 0;
  S.res.filter(act.bind(null)).concat(S.res.filter(r => r.status === 'checked_out')).forEach(r => {
    const n = nightsBetween(r.check_in, r.check_out), per = r.total / Math.max(1, n);
    for (let d = r.check_in; d < r.check_out; d = addDays(d, 1)) if (d >= from && d < to) {
      const k = chName(r); by[k] ||= { rev: 0, nights: 0 }; by[k].rev += per; by[k].nights++; rev += per; sold++;
    }
  });
  return { from, to, days, rev, sold, occ: sold / (nR * days), adr: sold ? rev / sold : 0, revpar: rev / (nR * days), by };
}
function vRep() {
  const d = reportData(); const mx = Math.max(1, ...Object.values(d.by).map(x => x.rev));
  return `<div class="pagehead"><h2>Laporan Okupansi &amp; Keuangan</h2><div class="row"><select data-change="reprange" style="width:auto"><option value="month" ${UI.repRange === 'month' ? 'selected' : ''}>Bulan ini</option><option value="30" ${UI.repRange === '30' ? 'selected' : ''}>30 hari terakhir</option></select><button class="btn ghost" data-act="csv">Ekspor CSV</button></div></div>
  <div class="grid g3"><div class="card"><div class="ctitle">Occupancy rate</div><div class="stat"><div class="v">${(d.occ * 100).toFixed(1)}%</div></div></div>
  <div class="card"><div class="ctitle">ADR (rata-rata tarif)</div><div class="stat"><div class="v" style="font-size:24px">${rp(d.adr)}</div></div></div>
  <div class="card"><div class="ctitle">RevPAR</div><div class="stat"><div class="v" style="font-size:24px">${rp(d.revpar)}</div></div></div></div>
  <div class="card" style="margin-top:16px"><h3>Performa per kanal penjualan <span class="muted">Total ${rp(d.rev)}</span></h3><div class="list">
  ${Object.entries(d.by).sort((a, b) => b[1].rev - a[1].rev).map(([k, v]) => `<div><div class="row"><span><span class="dot" style="background:${CHCOL[k.toLowerCase().replace(/[^a-z]/g, '').replace('bookingcom', 'booking').replace('tiketcom', 'tiketcom')] || hue(k)}"></span>${esc(k)}</span><span>${rp(v.rev)} · ${v.nights} malam</span></div><div class="hbar"><i style="width:${(v.rev / mx) * 100}%"></i></div></div>`).join('') || '<span class="muted">Belum ada data.</span>'}</div></div>`;
}

function vSet() {
  const base = location.href.replace(/index\.html.*$/, '').replace(/[#?].*$/, '');
  return `<div class="pagehead"><h2>Pengaturan</h2></div>
  <div class="grid g3" style="grid-template-columns:1fr 1fr">
  <div class="card"><h3>Koneksi</h3><p>Mode: <span class="badge-mode ${DB.mode === 'supabase' ? 'live' : ''}">${DB.mode === 'supabase' ? 'Supabase live' : 'Demo (data di browser ini)'}</span></p>
  <p class="muted">${DB.mode === 'supabase' ? 'Terhubung ke ' + esc(CONFIG.SUPABASE_URL) : 'Isi SUPABASE_URL dan SUPABASE_ANON_KEY di js/config.js untuk memakai database sungguhan.'}</p>
  <div class="actions">${DB.mode === 'supabase' ? '<button class="btn ghost" data-act="logout">Keluar</button>' : '<button class="btn bad" data-act="resetdemo">Reset data demo</button>'}</div></div>
  <div class="card"><h3>Booking engine langsung</h3><p class="muted">Halaman pemesanan publik yang memakai stok yang sama (bebas komisi OTA &amp; aman dari overbooking).</p>
  <input readonly value="${esc(base)}booking.html" onclick="this.select()"><p class="muted">Pasang di website hotel: <code>&lt;iframe src="…/booking.html"&gt;</code></p><a class="btn" href="booking.html" target="_blank" style="display:inline-block;text-decoration:none;margin-top:6px">Buka halaman booking</a></div>
  <div class="card"><h3>Tipe kamar &amp; rate plan</h3><div class="list">${S.types.map(t => `<div class="row"><span>${esc(t.name)} · ${totalRooms(t.id)} kamar</span><span>${rp(t.base_price)}</span></div>`).join('')}${S.plans.map(p => `<div class="row"><span>${esc(p.name)}</span><span>+${rp(p.addon_price)}</span></div>`).join('')}</div></div>
  <div class="card"><h3>Catatan harga &amp; kanal</h3><p class="muted">Biaya langganan channel manager pihak ketiga biasanya dihitung per kamar/properti/akun staf. FREEDOM berjalan di akun Supabase Anda sendiri, jadi biayanya mengikuti paket Supabase.</p></div></div>`;
}

const VIEWS = { dash: vDash, cal: vCal, res: vRes, hk: vHk, ch: vCh, rep: vRep, set: vSet };
let USER = null;
function render() {
  const keep = window.scrollY;
  $('#root').innerHTML = shell(VIEWS[UI.route](), USER);
  window.scrollTo(0, keep);
}

/* ============ modal forms ============ */
function resForm(pre = {}) {
  const ci = pre.date || today();
  modal('Reservasi baru', `<form data-form="newres" class="form">
    <div class="full"><label>Nama tamu</label><input name="name" required></div>
    <div><label>Telepon</label><input name="phone"></div><div><label>Email</label><input name="email" type="email"></div>
    <div><label>Tipe kamar</label><select name="room_type_id">${S.types.map(t => `<option value="${t.id}" ${pre.type === t.id ? 'selected' : ''}>${esc(t.name)} — ${rp(t.base_price)}</option>`).join('')}</select></div>
    <div><label>Rate plan</label><select name="rate_plan_id">${S.plans.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
    <div><label>Check-in</label><input type="date" name="check_in" value="${ci}" required></div><div><label>Check-out</label><input type="date" name="check_out" value="${addDays(ci, 1)}" required></div>
    <div><label>Tamu dewasa</label><input type="number" name="adults" min="1" value="2"></div><div><label>Deposit (Rp)</label><input type="number" name="deposit" min="0" value="0"></div>
    <div class="full muted" id="quote"></div>
    <div class="full actions"><button class="btn" type="submit">Simpan reservasi</button><button type="button" class="btn ghost" data-act="closemodal">Batal</button></div></form>`, m => {
    const f = $('form', m), upd = () => {
      const v = fd(f); if (v.check_out <= v.check_in) { $('#quote', m).textContent = 'Check-out harus setelah check-in.'; return; }
      const a = Math.min(...Array.from({ length: nightsBetween(v.check_in, v.check_out) }, (_, i) => availOn(v.room_type_id, addDays(v.check_in, i))));
      $('#quote', m).innerHTML = `Total: <b>${rp(quote(v.room_type_id, v.rate_plan_id, v.check_in, v.check_out))}</b> · ${nightsBetween(v.check_in, v.check_out)} malam · sisa kamar: <b style="color:${a ? 'var(--ok)' : 'var(--bad)'}">${a}</b>`;
    };
    f.addEventListener('input', upd); upd();
  });
}

function resDetail(id) {
  const r = S.res.find(x => x.id === id); if (!r) return;
  const g = guestOf(r.guest_id) || {}, room = roomOf(r.room_id), [sl, sc] = STATUS[r.status] || [r.status, ''];
  const hist = S.res.filter(x => x.guest_id !== r.guest_id && g.phone && guestOf(x.guest_id)?.phone === g.phone).length;
  modal(`Reservasi ${esc(r.code)}`, `<div class="list">
    <div class="row"><b>${esc(g.name)}</b><span class="pill ${sc}">${sl}</span></div>
    <div class="row"><span class="muted">Kontak</span><span>${esc(g.phone || '-')} ${esc(g.email || '')}</span></div>
    <div class="row"><span class="muted">Kamar</span><span>${esc(room?.number)} · ${esc(typeOf(r.room_type_id)?.name)}</span></div>
    <div class="row"><span class="muted">Menginap</span><span>${dshort(r.check_in)} → ${dshort(r.check_out)} (${nightsBetween(r.check_in, r.check_out)} malam)</span></div>
    <div class="row"><span class="muted">Kanal</span><span>${esc(chName(r))} ${r.ext_ref ? '· ' + esc(r.ext_ref) : ''}</span></div>
    <div class="row"><span class="muted">Total kamar</span><b>${rp(r.total)}</b></div>
    ${hist ? `<div class="row"><span class="muted">Riwayat tamu</span><span>${hist} menginap lain</span></div>` : ''}</div>
    <div class="actions">
      ${r.status === 'confirmed' ? `<button class="btn" data-act="checkin" data-id="${r.id}">Check-in</button>` : ''}
      ${r.status === 'checked_in' ? `<button class="btn" data-act="checkout" data-id="${r.id}">Check-out</button>` : ''}
      ${act(r) ? `<button class="btn ghost" data-act="moveroom" data-id="${r.id}">Pindah kamar</button>` : ''}
      <button class="btn ghost" data-act="folio" data-id="${r.id}">Folio / POS</button>
      ${act(r) ? `<button class="btn bad" data-act="cancelres" data-id="${r.id}">Batalkan</button>` : ''}</div>`);
}

function folioModal(id) {
  const r = S.res.find(x => x.id === id), items = S.folio.filter(f => f.reservation_id === id);
  const extra = folioTotal(id), grand = Number(r.total) + extra, paid = Number(r.paid || 0), bal = grand - paid;
  modal(`Folio ${esc(r.code)} — ${esc(guestOf(r.guest_id)?.name)}`, `
  <div class="tablewrap"><table><thead><tr><th>Item</th><th>Kategori</th><th>Qty</th><th>Harga</th><th>Jumlah</th><th></th></tr></thead><tbody>
  <tr><td>Kamar ${esc(roomOf(r.room_id)?.number)} (${nightsBetween(r.check_in, r.check_out)} malam)</td><td>room</td><td>1</td><td>${rp(r.total)}</td><td>${rp(r.total)}</td><td></td></tr>
  ${items.map(f => `<tr><td>${esc(f.description)}</td><td>${esc(f.category)}</td><td>${f.qty}</td><td>${rp(f.price)}</td><td>${rp(f.qty * f.price)}</td><td><button class="btn ghost sm" data-act="delfolio" data-id="${f.id}" data-res="${id}">✕</button></td></tr>`).join('')}</tbody></table></div>
  <div class="list" style="margin:12px 0"><div class="row"><span>Total tagihan</span><b>${rp(grand)}</b></div><div class="row"><span>Sudah dibayar / deposit</span><span>${rp(paid)}</span></div><div class="row"><span>Sisa</span><b style="color:${bal > 0 ? 'var(--bad)' : 'var(--ok)'}">${rp(bal)}</b></div></div>
  <form data-form="folioadd" data-id="${id}" class="form"><div><label>Kategori</label><select name="category"><option value="restaurant">Restoran</option><option value="minibar">Minibar</option><option value="laundry">Laundry</option><option value="addon">Add-on</option><option value="other">Lainnya</option></select></div>
  <div><label>Deskripsi</label><input name="description" required></div><div><label>Qty</label><input type="number" name="qty" value="1" min="1" step="any"></div><div><label>Harga satuan</label><input type="number" name="price" min="0" required></div>
  <div class="full actions"><button class="btn" type="submit">+ Tambah ke folio</button></div></form>
  <form data-form="pay" data-id="${id}" class="form" style="margin-top:10px"><div><label>Catat pembayaran / deposit (Rp)</label><input type="number" name="amt" min="1" required></div><div style="align-self:end"><button class="btn ghost" type="submit">Catat</button></div></form>
  <div class="row" style="margin-top:12px"><label style="margin:0">Split bill menjadi</label><input type="number" id="split" min="1" value="1" style="width:70px"><b id="splitout">${rp(grand)}</b><span class="muted">/ orang</span></div>`, m => {
    $('#split', m).addEventListener('input', e => { $('#splitout', m).textContent = rp(grand / Math.max(1, +e.target.value)); });
  });
}

function chModal(id) {
  const c = id ? chOf(id) : null;
  modal(c ? `Pengaturan ${esc(c.name)}` : 'Tambah OTA baru', `<form data-form="chsave" data-id="${id || ''}" class="form">
    <div><label>Nama OTA</label><input name="name" required value="${esc(c?.name || '')}"></div><div><label>Kode (unik, huruf kecil)</label><input name="code" required pattern="[a-z0-9_]+" value="${esc(c?.code || '')}" ${c ? 'readonly' : ''}></div>
    <div><label>Markup harga (%)</label><input type="number" name="markup_pct" step="0.5" value="${c?.markup_pct ?? 0}"></div><div><label>Hotel ID di OTA</label><input name="hotel_id" value="${esc(c?.config?.hotel_id || '')}"></div>
    <div class="full"><label>Endpoint API / webhook OTA</label><input name="endpoint" placeholder="https://…" value="${esc(c?.config?.endpoint || '')}"></div>
    <div class="full muted">API key OTA jangan diisi di sini — simpan sebagai secret Supabase (<code>OTA_${esc((c?.code || 'KODE').toUpperCase())}_KEY</code>).</div>
    ${c ? `<div class="full"><label>Mapping tipe kamar → ID kamar di OTA</label>${S.types.map(t => { const m = S.map.find(x => x.channel_id === c.id && x.room_type_id === t.id); return `<div class="row" style="margin-bottom:6px"><span style="min-width:90px">${esc(t.name)}</span><input name="map_${t.id}" value="${esc(m?.ext_room_id || '')}" placeholder="ID kamar OTA"></div>`; }).join('')}</div>` : ''}
    <div class="full actions"><button class="btn" type="submit">Simpan</button>${c && !['traveloka', 'tiketcom', 'agoda', 'booking'].includes(c.code) ? `<button type="button" class="btn bad" data-act="chdel" data-id="${c.id}">Hapus kanal</button>` : ''}</div></form>`);
}

/* ============ actions ============ */
async function refresh() { await load(); render(); }
async function pushSync(opts) { try { await DB.pushSync(opts); } catch (e) { toast('Sinkron OTA gagal: ' + (e.message || e), true); } }

const A = {
  go: (d) => { UI.route = d.r; render(); window.scrollTo(0, 0); },
  closemodal: closeModal,
  calprev: () => { UI.calStart = addDays(UI.calStart, -7); render(); }, calnext: () => { UI.calStart = addDays(UI.calStart, 7); render(); },
  caltoday: () => { UI.calStart = addDays(today(), -1); render(); },
  newres: d => resForm({ type: d.type, date: d.date }),
  resview: d => resDetail(d.id),
  restab: d => { UI.resTab = d.k; render(); },
  chtab: d => { UI.chTab = d.k; render(); },
  checkin: async d => { try { await DB.update('reservations', d.id, { status: 'checked_in' }); closeModal(); toast('Check-in berhasil'); await refresh(); } catch (e) { fail(e); } },
  checkout: async d => {
    try {
      const r = S.res.find(x => x.id === d.id);
      await DB.update('reservations', d.id, { status: 'checked_out' }); await DB.update('rooms', r.room_id, { hk_status: 'dirty' });
      closeModal(); toast('Check-out selesai — kamar ditandai kotor'); await refresh(); await pushSync({ room_type_id: r.room_type_id });
    } catch (e) { fail(e); }
  },
  cancelres: async d => {
    if (!confirm('Batalkan reservasi ini? Kamar akan dibuka kembali di semua kanal.')) return;
    try { const r = S.res.find(x => x.id === d.id); await DB.update('reservations', d.id, { status: 'cancelled' }); closeModal(); toast('Reservasi dibatalkan'); await refresh(); await pushSync({ room_type_id: r.room_type_id }); } catch (e) { fail(e); }
  },
  moveroom: d => {
    const r = S.res.find(x => x.id === d.id), opts = freeRooms(r.check_in, r.check_out, r.id).filter(x => x.id !== r.room_id);
    modal('Pindah kamar', `<form data-form="move" data-id="${r.id}" class="form"><div class="full"><label>Kamar tujuan (kosong pada ${dshort(r.check_in)}–${dshort(r.check_out)})</label>
    <select name="room_id">${opts.map(x => `<option value="${x.id}">${esc(x.number)} · ${esc(typeOf(x.room_type_id)?.name)}</option>`).join('') || '<option value="">Tidak ada kamar kosong</option>'}</select></div>
    <div class="full actions"><button class="btn" type="submit" ${opts.length ? '' : 'disabled'}>Pindahkan</button></div></form>`);
  },
  folio: d => folioModal(d.id),
  delfolio: async d => { try { await DB.remove('folio_items', d.id); await load(); folioModal(d.res); render(); } catch (e) { fail(e); } },
  newmaint: () => modal('Laporan perbaikan', `<form data-form="maint" class="form"><div><label>Kamar</label><select name="room_id">${S.rooms.map(r => `<option value="${r.id}">${esc(r.number)}</option>`).join('')}</select></div><div><label>Pelapor</label><input name="by"></div><div class="full"><label>Masalah</label><textarea name="issue" rows="3" required></textarea></div><div class="full"><label><input type="checkbox" name="ooo" style="width:auto"> Tandai kamar Out of Order (stok dikurangi di semua kanal)</label></div><div class="full actions"><button class="btn" type="submit">Simpan</button></div></form>`),
  syncnow: async d => { await pushSync({ channel_codes: [chOf(d.id).code] }); toast('Sinkron dikirim'); await refresh(); },
  syncall: async () => { await pushSync(); toast('Sinkron semua kanal dikirim'); await refresh(); },
  chadd: () => chModal(null), chedit: d => chModal(d.id),
  chdel: async d => { if (!confirm('Hapus kanal ini?')) return; try { await DB.remove('channels', d.id); closeModal(); await refresh(); } catch (e) { fail(e); } },
  simota: async d => {
    const c = chOf(d.id), ty = S.types.find(t => availOn(t.id, today())) || S.types[0], ci = today(), co = addDays(ci, 1);
    try {
      await DB.book({ room_type_id: ty.id, check_in: ci, check_out: co, name: 'Tamu ' + c.name + ' ' + Math.floor(Math.random() * 90 + 10), channel_id: c.id, ext_ref: 'TEST' + Date.now(), rate_plan_id: S.plans[0]?.id, total: quote(ty.id, S.plans[0]?.id, ci, co) });
      await DB.insert('sync_log', { channel_id: c.id, direction: 'in', event: 'Reservasi baru (uji)', status: 'ok', message: ty.name });
      toast(`Booking uji dari ${c.name} masuk — sisa ${ty.name} otomatis berkurang di semua kanal`); await refresh(); await pushSync({ room_type_id: ty.id });
    } catch (e) { fail(e); }
  },
  csv: () => {
    const d = reportData(), rows = [['Kanal', 'Pendapatan', 'Malam'], ...Object.entries(d.by).map(([k, v]) => [k, Math.round(v.rev), v.nights]), [], ['Occupancy %', (d.occ * 100).toFixed(1)], ['ADR', Math.round(d.adr)], ['RevPAR', Math.round(d.revpar)]];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })); a.download = `laporan-freedom-${today()}.csv`; a.click();
  },
  logout: () => DB.signOut(), resetdemo: () => confirm('Hapus semua data demo?') && DB.reset(),
};

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; e.preventDefault(); A[el.dataset.act]?.(el.dataset, el); });

document.addEventListener('change', async e => {
  const el = e.target, k = el.dataset.change; if (!k) return;
  try {
    if (k === 'hk') { await DB.update('rooms', el.dataset.id, { hk_status: el.value }); await refresh(); await pushSync(); }
    else if (k === 'maint') { await DB.update('maintenance_logs', el.dataset.id, { status: el.value, resolved_at: el.value === 'done' ? new Date().toISOString() : null }); await refresh(); }
    else if (k === 'chactive') { await DB.update('channels', el.dataset.id, { active: el.checked }); await refresh(); }
    else if (k === 'rtype') { UI.rtype = el.value; render(); }
    else if (k === 'rplan') { UI.rplan = el.value; render(); }
    else if (k === 'reprange') { UI.repRange = el.value; render(); }
    else if (k === 'rate') {
      const cur = rateFor(UI.rtype, UI.rplan, el.dataset.d);
      const row = { room_type_id: UI.rtype, rate_plan_id: UI.rplan, date: el.dataset.d, price: cur.price, min_stay: cur.min_stay, stop_sell: cur.stop_sell };
      row[el.dataset.f] = el.type === 'checkbox' ? el.checked : Number(el.value);
      await DB.upsertRate(row); await refresh(); await pushSync({ room_type_id: UI.rtype, from: el.dataset.d });
      toast('Tarif tersimpan & dikirim ke OTA');
    }
  } catch (err) { fail(err); }
});

document.addEventListener('submit', async e => {
  const f = e.target, k = f.dataset.form; if (!k) return; e.preventDefault(); const v = fd(f);
  try {
    if (k === 'search') { UI.q = v.q; UI.route = 'res'; UI.resTab = 'all'; render(); }
    else if (k === 'newres') {
      const total = quote(v.room_type_id, v.rate_plan_id, v.check_in, v.check_out);
      await DB.book({ ...v, adults: +v.adults, deposit: +v.deposit, total });
      closeModal(); toast('Reservasi tersimpan'); await refresh(); await pushSync({ room_type_id: v.room_type_id, from: v.check_in });
    } else if (k === 'move') { await DB.moveRoom(f.dataset.id, v.room_id); closeModal(); toast('Kamar dipindahkan'); await refresh(); }
    else if (k === 'folioadd') { await DB.insert('folio_items', { reservation_id: f.dataset.id, category: v.category, description: v.description, qty: +v.qty, price: +v.price }); await load(); folioModal(f.dataset.id); render(); }
    else if (k === 'pay') { const r = S.res.find(x => x.id === f.dataset.id); await DB.update('reservations', r.id, { paid: Number(r.paid || 0) + Number(v.amt) }); await load(); folioModal(r.id); render(); }
    else if (k === 'maint') {
      await DB.insert('maintenance_logs', { room_id: v.room_id, issue: v.issue, reported_by: v.by, status: 'open' });
      if (v.ooo) { await DB.update('rooms', v.room_id, { hk_status: 'out_of_order' }); await pushSync(); }
      closeModal(); await refresh();
    } else if (k === 'chsave') {
      const cfg = { hotel_id: v.hotel_id, endpoint: v.endpoint }; let id = f.dataset.id;
      if (id) await DB.update('channels', id, { name: v.name, markup_pct: +v.markup_pct, config: cfg });
      else { const c = await DB.insert('channels', { code: v.code, name: v.name, kind: 'ota', active: true, markup_pct: +v.markup_pct, config: cfg }); id = c.id; }
      for (const t of S.types) {
        const val = v['map_' + t.id] ?? (f.dataset.id ? undefined : `${v.code.toUpperCase()}-${t.name.toUpperCase()}`);
        if (val === undefined) continue;
        const ex = S.map.find(x => x.channel_id === id && x.room_type_id === t.id);
        if (ex) await DB.update('channel_room_map', ex.id, { ext_room_id: val }); else await DB.insert('channel_room_map', { channel_id: id, room_type_id: t.id, ext_room_id: val });
      }
      closeModal(); toast('Kanal tersimpan'); await refresh();
    } else if (k === 'login') { await DB.signIn(v.email, v.password); start(); }
  } catch (err) { fail(err); }
});

/* ============ start ============ */
function loginView() {
  $('#root').innerHTML = `<div class="card login"><div class="brand"><div class="logo">F</div><div><b>FREEDOM</b><small>PMS · CHANNEL MANAGER</small></div></div>
  <form data-form="login" class="list"><div><label>Email staf</label><input name="email" type="email" required></div><div><label>Kata sandi</label><input name="password" type="password" required></div><button class="btn" type="submit">Masuk</button></form></div>`;
}
async function start() {
  const s = await DB.session();
  if (!s) return loginView();
  USER = s.user;
  try { await load(); } catch (e) { $('#root').innerHTML = `<div class="card login"><b>Gagal memuat data</b><p class="muted">${esc(e.message)}<br>Pastikan supabase/schema.sql sudah dijalankan.</p></div>`; return; }
  render();
}
let started = false;
(async () => {
  await DB.init();
  let t; DB.subscribe(() => { if (!USER) return; clearTimeout(t); t = setTimeout(async () => { if ($('#modal-root').innerHTML) return; await load(); render(); }, 200); });
  await start(); started = true;
})();
