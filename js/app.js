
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
  grp: '<path d="M4 21V5a1 1 0 011-1h8a1 1 0 011 1v16M14 9h5a1 1 0 011 1v11M3 21h18M8 8h2M8 12h2M8 16h2"/>',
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
const S = { types: [], rooms: [], plans: [], channels: [], map: [], rates: [], guests: [], res: [], folio: [], maint: [], sync: [],
  hotels: [], hotel: null, me: { is_central: false, memberships: [] }, group: [], members: [] };
const UI = { route: 'dash', calStart: addDays(today(), -1), resTab: 'all', q: '', rtype: null, rplan: null, chTab: 'channels', repRange: 'month', cTab: 'overview', cRange: 'month', memberHotel: null };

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
const NAV = [['central', 'Pusat Grup', 'grp'], ['dash', 'Dashboard', 'dash'], ['cal', 'Kalender', 'cal'], ['res', 'Reservasi', 'book'], ['hk', 'Housekeeping', 'hk'], ['ch', 'Channel', 'ch'], ['rep', 'Laporan', 'rep'], ['set', 'Pengaturan', 'set']];
const ROUTE_FEATURE = { dash: 'dashboard', cal: 'calendar', res: 'reservations', hk: 'housekeeping', ch: 'channel_manager', rep: 'reports' };
const ROLE_ROUTES = { central: null, owner: null, manager: null, frontdesk: ['dash', 'cal', 'res', 'hk'], housekeeping: ['hk'] }; // null = semua menu
const myRole = () => S.me.is_central ? 'central' : (S.me.memberships.find(m => m.hotel_id === S.hotel?.id)?.role || null);
const featOn = k => !S.hotel || S.hotel.features?.[k] !== false;
const canManage = () => ['central', 'owner', 'manager'].includes(myRole());
const roleLabel = r => r === 'central' ? 'Admin Pusat' : (ROLES[r] || '-');
function allowedRoutes() {
  const out = [], role = myRole();
  const allow = role in ROLE_ROUTES ? ROLE_ROUTES[role] : [];
  for (const [k] of NAV) {
    if (k === 'central') { if (S.me.is_central) out.push(k); continue; }
    if (!S.hotel) continue;
    if (allow && !allow.includes(k)) continue;
    if (ROUTE_FEATURE[k] && !featOn(ROUTE_FEATURE[k])) continue;
    out.push(k);
  }
  return out;
}

function shell(inner, user) {
  const name = (user?.email || 'Staf').split('@')[0];
  const ar = allowedRoutes();
  const pick = S.hotels.filter(h => S.me.is_central || h.active);
  const sw = pick.length > 1 || (S.me.is_central && pick.length)
    ? `<select class="hotelsw" data-change="hotel" title="Hotel aktif">${pick.map(h => `<option value="${h.id}" ${S.hotel?.id === h.id ? 'selected' : ''}>${esc(h.name)}${h.active ? '' : ' (nonaktif)'}</option>`).join('')}</select>`
    : (S.hotel ? `<span class="hotelchip">${esc(S.hotel.name)}</span>` : '');
  const tools = S.hotel ? `<form class="search" data-form="search">${ico('search').replace('<svg', '<svg width="16" height="16"')}<input name="q" placeholder="Cari tamu / kode…" value="${esc(UI.q)}"></form>
      ${ar.includes('res') ? `<div class="iconbtn" data-act="go" data-r="res" title="Reservasi">${ico('chat')}</div>` : ''}
      ${ar.includes('ch') ? `<div class="iconbtn" data-act="go" data-r="ch" title="Log sinkron">${ico('bell')}${S.sync.some(s => s.status === 'error') ? '<i></i>' : ''}</div>` : ''}` : '';
  return `<div class="frame"><div class="shell">
  <aside class="side">
    <div class="brand"><div class="logo">F</div><div><b>FREEDOM</b><small>PMS · MULTI HOTEL</small></div></div>
    <nav class="nav">${NAV.filter(([k]) => ar.includes(k)).map(([k, l, i]) => `<a data-act="go" data-r="${k}" class="${UI.route === k ? 'on' : ''}">${ico(i)}<span>${l}</span></a>`).join('')}</nav>
    <div class="foot"><span class="badge-mode ${DB.mode === 'supabase' ? 'live' : ''}">${DB.mode === 'supabase' ? '● Supabase live' : 'Mode demo'}</span><span class="role">Peran: ${esc(roleLabel(myRole()))}</span></div>
  </aside>
  <main class="main">
    <div class="top">
      <div class="avatar">${esc(initials(name))}</div>
      <div class="welcome"><small>Selamat datang,</small><b>${esc(name)}</b></div>${sw}<div class="sp"></div>
      ${tools}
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

const rangeOf = k => { const t = today(); return { from: k === 'month' ? t.slice(0, 8) + '01' : addDays(t, -29), to: addDays(t, 1) }; };
const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

function vSet() {
  const base = location.href.replace(/index\.html.*$/, '').replace(/[#?].*$/, '');
  const h = S.hotel, manage = canManage(), link = `${base}booking.html?h=${h.code}`;
  return `<div class="pagehead"><h2>Pengaturan — ${esc(h.name)}</h2></div>
  <div class="grid g3" style="grid-template-columns:1fr 1fr">
  <div class="card"><h3>Profil hotel</h3><div class="list">
    <div class="row"><span class="muted">Nama</span><b>${esc(h.name)}</b></div><div class="row"><span class="muted">Kode</span><span>${esc(h.code)}</span></div>
    <div class="row"><span class="muted">Kota</span><span>${esc(h.city || '-')}</span></div><div class="row"><span class="muted">Telepon</span><span>${esc(h.phone || '-')}</span></div></div>
    ${S.me.is_central ? '<div class="actions"><button class="btn ghost sm" data-act="ctab" data-k="hotels">Kelola hotel & fitur (Pusat)</button></div>' : '<p class="muted">Profil & fitur hotel diatur oleh admin pusat.</p>'}</div>
  <div class="card"><h3>Koneksi</h3><p>Mode: <span class="badge-mode ${DB.mode === 'supabase' ? 'live' : ''}">${DB.mode === 'supabase' ? 'Supabase live' : 'Demo (data di browser ini)'}</span></p>
  <p class="muted">${DB.mode === 'supabase' ? 'Terhubung ke ' + esc(CONFIG.SUPABASE_URL) + '. Data dibatasi per hotel oleh RLS.' : 'Isi SUPABASE_URL dan SUPABASE_ANON_KEY di js/config.js untuk memakai database sungguhan.'}</p>
  <div class="actions">${DB.mode === 'supabase' ? '<button class="btn ghost" data-act="logout">Keluar</button>' : '<button class="btn bad" data-act="resetdemo">Reset data demo</button>'}</div></div>
  <div class="card"><h3>Booking engine langsung</h3>${featOn('booking_engine')
    ? `<p class="muted">Halaman pemesanan publik khusus <b>${esc(h.name)}</b> — memakai stok yang sama dengan OTA (bebas komisi &amp; aman dari overbooking).</p>
  <input readonly value="${esc(link)}" onclick="this.select()"><p class="muted">Pasang di website hotel: <code>&lt;iframe src="…/booking.html?h=${esc(h.code)}"&gt;</code></p><a class="btn" href="booking.html?h=${esc(h.code)}" target="_blank" style="display:inline-block;text-decoration:none;margin-top:6px">Buka halaman booking</a>`
    : '<p class="muted">Fitur booking engine dinonaktifkan oleh admin pusat untuk hotel ini.</p>'}</div>
  <div class="card"><h3>Tipe kamar &amp; rate plan ${manage ? '<span><button class="btn ghost sm" data-act="typeadd">+ Tipe</button> <button class="btn ghost sm" data-act="roomsmgr">Kelola kamar</button></span>' : ''}</h3>
  <div class="list">${S.types.map(t => `<div class="row"><span>${esc(t.name)} · ${totalRooms(t.id)} kamar · maks ${t.capacity} tamu</span><span>${rp(t.base_price)} ${manage ? `<button class="btn ghost sm" data-act="typeedit" data-id="${t.id}">Ubah</button>` : ''}</span></div>`).join('') || '<span class="muted">Belum ada tipe kamar. Tambahkan tipe, lalu kamarnya.</span>'}${S.plans.map(p => `<div class="row"><span>${esc(p.name)}</span><span>+${rp(p.addon_price)}</span></div>`).join('')}</div></div></div>`;
}

function vCentral() {
  const tabs = { overview: 'Ikhtisar grup', hotels: 'Hotel', users: 'Pengguna' };
  let body = '';
  if (UI.cTab === 'overview') {
    const g = S.group, rooms = g.reduce((a, x) => a + x.rooms, 0), occ = g.reduce((a, x) => a + x.occupied, 0), rev = g.reduce((a, x) => a + x.revenue, 0), sold = g.reduce((a, x) => a + x.sold_nights, 0);
    const { from, to } = rangeOf(UI.cRange), days = nightsBetween(from, to), mx = Math.max(1, ...g.map(x => x.revenue));
    body = `<div class="grid g3"><div class="card"><div class="ctitle">Hotel aktif · total kamar</div><div class="stat"><div class="v">${g.filter(x => x.active).length}<small style="color:var(--muted)">${rooms} kamar</small></div></div></div>
    <div class="card"><div class="ctitle">Okupansi grup hari ini</div><div class="stat"><div class="v">${rooms ? Math.round(occ / rooms * 100) : 0}%<small style="color:var(--muted)">${occ}/${rooms}</small></div></div></div>
    <div class="card"><div class="ctitle">Pendapatan kamar periode</div><div class="stat"><div class="v" style="font-size:24px">${rp(rev)}</div></div><small class="muted">ADR ${rp(sold ? rev / sold : 0)} · RevPAR ${rp(rooms ? rev / (rooms * days) : 0)}</small></div></div>
    <div class="card" style="margin-top:16px"><div class="tablewrap"><table><thead><tr><th>Hotel</th><th class="num">Kamar</th><th class="num">Terisi</th><th class="num">Okupansi</th><th class="num">Datang</th><th class="num">Pulang</th><th class="num">Pendapatan</th><th>Kontribusi</th><th></th></tr></thead><tbody>
    ${g.map(x => `<tr><td><b>${esc(x.name)}</b><br><small class="muted">${esc(x.city || '')}${x.active ? '' : ' · nonaktif'}</small></td><td class="num">${x.rooms}</td><td class="num">${x.occupied}</td><td class="num">${x.rooms ? Math.round(x.occupied / x.rooms * 100) : 0}%</td><td class="num">${x.arrivals}</td><td class="num">${x.departures}</td><td class="num">${rp(x.revenue)}</td><td><div class="hbar thin"><i style="width:${x.revenue / mx * 100}%"></i></div></td><td><button class="btn ghost sm" data-act="openhotel" data-id="${x.hotel_id}">Buka</button></td></tr>`).join('') || '<tr><td colspan="9" class="muted">Belum ada hotel. Buka tab Hotel untuk menambahkan.</td></tr>'}</tbody></table></div></div>`;
  } else if (UI.cTab === 'hotels') {
    body = `<div class="grid g3">${S.hotels.map(h => `<div class="card hcard ${h.active ? '' : 'off'}"><div class="row"><b>${esc(h.name)}</b><span class="pill ${h.active ? 'g' : 'r'}">${h.active ? 'Aktif' : 'Nonaktif'}</span></div>
      <small class="muted">${esc(h.code)} · ${esc(h.city || '-')}${h.phone ? ' · ' + esc(h.phone) : ''}</small>
      <div class="tag-list">${Object.entries(FEATURES).filter(([k]) => h.features?.[k] !== false).map(([, l]) => `<span>${esc(l)}</span>`).join('') || '<span>Tanpa fitur</span>'}</div>
      <div class="actions" style="margin:0"><button class="btn sm" data-act="openhotel" data-id="${h.id}">Buka</button><button class="btn ghost sm" data-act="hoteledit" data-id="${h.id}">Ubah &amp; fitur</button></div></div>`).join('')}
      <div class="card hcard" style="border-style:dashed;justify-content:center;align-items:center;min-height:150px;cursor:pointer" data-act="hotelnew"><b style="font-size:26px">＋</b><b>Tambah hotel</b><small class="muted">Semua fitur menyala secara bawaan</small></div></div>`;
  } else {
    const hid = UI.memberHotel;
    body = `<div class="card"><div class="form" style="margin-bottom:12px"><div><label>Hotel</label><select data-change="memhotel">${S.hotels.map(h => `<option value="${h.id}" ${hid === h.id ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select></div></div>
    <div class="tablewrap"><table><thead><tr><th>Email</th><th>Peran</th><th></th></tr></thead><tbody>
    ${S.members.map(m => `<tr><td>${esc(m.email)}</td><td><select data-change="memrole" data-email="${esc(m.email)}" style="padding:4px 6px">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${m.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td><button class="btn ghost sm" data-act="memrm" data-uid="${m.user_id}">Cabut akses</button></td></tr>`).join('') || '<tr><td colspan="3" class="muted">Belum ada staf di hotel ini.</td></tr>'}</tbody></table></div>
    <form data-form="member" class="form" style="margin-top:14px"><div><label>Email staf</label><input name="email" type="email" required></div><div><label>Peran</label><select name="role">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${k === 'frontdesk' ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="full"><label>Kata sandi — isi hanya untuk MEMBUAT akun baru (min. 8 karakter); kosongkan jika akun sudah ada</label><input name="password" type="password" minlength="8" autocomplete="new-password"></div>
    <div class="full actions"><button class="btn" type="submit">Tugaskan ke hotel ini</button></div></form>
    <p class="muted" style="margin-bottom:0">Staf hanya melihat data hotel yang ditugaskan. Admin pusat dikelola lewat tabel <code>central_admins</code> di database.</p></div>`;
  }
  const head = UI.cTab === 'overview' ? `<div class="row"><select data-change="crange" style="width:auto"><option value="month" ${UI.cRange === 'month' ? 'selected' : ''}>Bulan ini</option><option value="30" ${UI.cRange === '30' ? 'selected' : ''}>30 hari terakhir</option></select><button class="btn ghost" data-act="gcsv">Ekspor CSV</button></div>` : '';
  return `<div class="pagehead"><h2>Pusat Grup — ${esc(typeof CONFIG !== 'undefined' ? CONFIG.GROUP_NAME : 'FREEDOM')}</h2>${head}</div>
  <div class="tabs">${Object.entries(tabs).map(([k, l]) => `<button class="${UI.cTab === k ? 'on' : ''}" data-act="ctab" data-k="${k}">${l}</button>`).join('')}</div>${body}`;
}

const VIEWS = { central: vCentral, dash: vDash, cal: vCal, res: vRes, hk: vHk, ch: vCh, rep: vRep, set: vSet };
let USER = null;
function render() {
  const keep = window.scrollY, ar = allowedRoutes();
  if (!ar.includes(UI.route)) UI.route = ar[0] || null;
  const inner = UI.route ? VIEWS[UI.route]() : '<div class="card"><b>Tidak ada menu yang tersedia</b><p class="muted">Peran Anda tidak memiliki fitur yang aktif di hotel ini. Hubungi admin pusat.</p></div>';
  $('#root').innerHTML = shell(inner, USER);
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
      ${featOn('folio') ? `<button class="btn ghost" data-act="folio" data-id="${r.id}">Folio / POS</button>` : ''}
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

function hotelModal(id) {
  const h = id ? S.hotels.find(x => x.id === id) : null;
  modal(h ? `Ubah ${esc(h.name)}` : 'Tambah hotel baru', `<form data-form="hotelsave" data-id="${id || ''}" class="form">
    <div><label>Nama hotel</label><input name="name" required value="${esc(h?.name || '')}"></div>
    <div><label>Kode (unik, untuk link booking)</label><input name="code" required pattern="[a-z0-9][a-z0-9_\\-]{1,39}" placeholder="mis. bandung" value="${esc(h?.code || '')}" ${h ? 'readonly' : ''}></div>
    <div><label>Kota</label><input name="city" value="${esc(h?.city || '')}"></div><div><label>Telepon</label><input name="phone" value="${esc(h?.phone || '')}"></div>
    <div class="full"><label>Alamat</label><input name="address" value="${esc(h?.address || '')}"></div>
    <div class="full"><label class="chk"><input type="checkbox" name="active" ${!h || h.active ? 'checked' : ''}> Hotel aktif (nonaktif = staf & booking online ditutup)</label></div>
    <div class="full"><label>Fitur untuk hotel ini</label><div class="feat-grid">${Object.entries(FEATURES).map(([k, l]) => `<label><input type="checkbox" name="feat_${k}" ${h?.features?.[k] === false ? '' : 'checked'}> ${esc(l)}</label>`).join('')}</div></div>
    <div class="full actions"><button class="btn" type="submit">Simpan</button><button type="button" class="btn ghost" data-act="closemodal">Batal</button></div></form>`);
}

function typeModal(id) {
  const t = id ? typeOf(id) : null;
  modal(t ? `Ubah tipe ${esc(t.name)}` : 'Tipe kamar baru', `<form data-form="typesave" data-id="${id || ''}" class="form">
    <div><label>Nama tipe</label><input name="name" required value="${esc(t?.name || '')}"></div>
    <div><label>Harga dasar / malam (Rp)</label><input type="number" name="base_price" min="0" step="1000" required value="${t?.base_price ?? ''}"></div>
    <div><label>Kapasitas tamu</label><input type="number" name="capacity" min="1" value="${t?.capacity ?? 2}"></div>
    <div class="full"><label>Fasilitas (pisahkan dengan koma — tampil di booking engine)</label><input name="description" value="${esc(t?.description || '')}"></div>
    <div class="full actions"><button class="btn" type="submit">Simpan</button><button type="button" class="btn ghost" data-act="closemodal">Batal</button></div></form>`);
}

function parseRoomNumbers(str) {
  const out = [];
  String(str).split(/[,\s]+/).filter(Boolean).forEach(tok => {
    const m = tok.match(/^(\d+)-(\d+)$/);
    if (m) { const a = +m[1], b = +m[2]; if (b >= a && b - a <= 200) for (let n = a; n <= b; n++) out.push(String(n)); }
    else if (tok.length <= 10) out.push(tok);
  });
  return [...new Set(out)];
}

function roomsModal() {
  modal('Kelola kamar', `<div class="tablewrap" style="max-height:260px"><table><thead><tr><th>Kamar</th><th>Tipe</th><th>Lantai</th><th></th></tr></thead><tbody>
    ${S.rooms.map(r => `<tr><td><b>${esc(r.number)}</b></td><td>${esc(typeOf(r.room_type_id)?.name)}</td><td>${r.floor ?? '-'}</td><td><button class="btn ghost sm" data-act="roomdel" data-id="${r.id}">Hapus</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted">Belum ada kamar.</td></tr>'}</tbody></table></div>
    <form data-form="roomsadd" class="form" style="margin-top:12px"><div><label>Tipe kamar</label><select name="room_type_id">${S.types.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></div>
    <div><label>Lantai</label><input type="number" name="floor" value="1" min="0"></div>
    <div class="full"><label>Nomor kamar (contoh: 101-106, 201, 203)</label><input name="numbers" required></div>
    <div class="full actions"><button class="btn" type="submit" ${S.types.length ? '' : 'disabled'}>+ Tambah kamar</button></div></form>`);
}

/* ============ actions ============ */
async function refresh() { await load(); render(); }
async function pushSync(opts) { try { await DB.pushSync(opts); } catch (e) { toast('Sinkron OTA gagal: ' + (e.message || e), true); } }

const A = {
  go: async d => {
    if (!allowedRoutes().includes(d.r)) return toast('Menu tidak tersedia untuk peran / fitur hotel ini.', true);
    UI.route = d.r;
    if (d.r === 'central') { try { await loadGroup(); } catch (e) { fail(e); } }
    render(); window.scrollTo(0, 0);
  },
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
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })); a.download = `laporan-${S.hotel?.code || 'freedom'}-${today()}.csv`; a.click();
  },
  logout: () => DB.signOut(),
  resetdemo: () => confirm('Hapus semua data demo (semua hotel)?') && DB.reset(),
  ctab: async d => {
    UI.cTab = d.k; UI.route = 'central';
    try { if (d.k === 'users') { UI.memberHotel ||= S.hotel?.id || S.hotels[0]?.id; await loadMembers(); } else await loadGroup(); } catch (e) { fail(e); }
    render();
  },
  openhotel: async d => { try { await selectHotel(d.id); UI.route = 'dash'; render(); window.scrollTo(0, 0); } catch (e) { fail(e); } },
  hotelnew: () => hotelModal(null), hoteledit: d => hotelModal(d.id),
  memrm: async d => { if (!confirm('Cabut akses staf ini dari hotel?')) return; try { await DB.removeMember(UI.memberHotel, d.uid); await loadMembers(); render(); } catch (e) { fail(e); } },
  gcsv: () => {
    const { from, to } = rangeOf(UI.cRange);
    const rows = [['Hotel', 'Kota', 'Kamar', 'Terisi hari ini', 'Okupansi %', 'Datang', 'Pulang', `Pendapatan ${from} s/d ${addDays(to, -1)}`], ...S.group.map(x => [x.name, x.city || '', x.rooms, x.occupied, x.rooms ? Math.round(x.occupied / x.rooms * 100) : 0, x.arrivals, x.departures, Math.round(x.revenue)])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' })); a.download = `laporan-grup-${today()}.csv`; a.click();
  },
  typeadd: () => typeModal(null), typeedit: d => typeModal(d.id), roomsmgr: () => roomsModal(),
  roomdel: async d => {
    if (!confirm('Hapus kamar ini?')) return;
    try { await DB.remove('rooms', d.id); await load(); roomsModal(); render(); } catch (e) { fail(e); }
  },
};

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; e.preventDefault(); A[el.dataset.act]?.(el.dataset, el); });

document.addEventListener('change', async e => {
  const el = e.target, k = el.dataset.change; if (!k) return;
  try {
    if (k === 'hotel') { await selectHotel(el.value); render(); }
    else if (k === 'memhotel') { UI.memberHotel = el.value; await loadMembers(); render(); }
    else if (k === 'memrole') { await DB.setMember(el.dataset.email, UI.memberHotel, el.value); toast('Peran diperbarui'); await loadMembers(); render(); }
    else if (k === 'crange') { UI.cRange = el.value; await loadGroup(); render(); }
    else if (k === 'hk') { await DB.update('rooms', el.dataset.id, { hk_status: el.value }); await refresh(); await pushSync(); }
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
    }
    else if (k === 'login') { await DB.signIn(v.email, v.password); start(); }
    else if (k === 'hotelsave') {
      const features = {}; Object.keys(FEATURES).forEach(x => { features[x] = f.elements['feat_' + x].checked; });
      const saved = await DB.saveHotel({ id: f.dataset.id || undefined, code: v.code, name: v.name, city: v.city, address: v.address, phone: v.phone, active: f.elements.active.checked, features });
      closeModal(); toast(f.dataset.id ? 'Hotel diperbarui' : 'Hotel dibuat — rate plan & kanal OTA bawaan sudah disiapkan');
      await loadGroup(); if (S.hotel && saved.id === S.hotel.id) S.hotel = S.hotels.find(x => x.id === saved.id);
      if (!S.hotel && S.hotels[0]) await selectHotel(saved.id || S.hotels[0].id);
      render();
    } else if (k === 'member') {
      const hid = UI.memberHotel;
      if (v.password) { await DB.createUser({ email: v.email, password: v.password, hotel_id: hid, role: v.role }); toast('Akun dibuat & ditugaskan'); }
      else { await DB.setMember(v.email, hid, v.role); toast('Staf ditugaskan'); }
      await loadMembers(); render();
    } else if (k === 'typesave') {
      const row = { name: v.name, base_price: +v.base_price, capacity: +v.capacity || 2, description: v.description || null };
      if (f.dataset.id) await DB.update('room_types', f.dataset.id, row);
      else {
        const ty = await DB.insert('room_types', row);
        for (const c of S.channels) await DB.insert('channel_room_map', { channel_id: c.id, room_type_id: ty.id, ext_room_id: `${c.code.toUpperCase()}-${String(v.name).toUpperCase()}`, ext_rate_id: '' });
      }
      closeModal(); toast('Tipe kamar tersimpan'); await refresh();
    } else if (k === 'roomsadd') {
      const have = new Set(S.rooms.map(r => r.number)), nums = parseRoomNumbers(v.numbers).filter(n => !have.has(n));
      if (!nums.length) throw new Error('Tidak ada nomor kamar baru (mungkin sudah ada).');
      for (const n of nums) await DB.insert('rooms', { number: n, room_type_id: v.room_type_id, floor: +v.floor || 1, hk_status: 'clean' });
      toast(`${nums.length} kamar ditambahkan`); await load(); roomsModal(); render();
    }
  } catch (err) { fail(err); }
});

/* ============ start ============ */
function loginView() {
  $('#root').innerHTML = `<div class="card login"><div class="brand"><div class="logo">F</div><div><b>FREEDOM</b><small>PMS · MULTI HOTEL</small></div></div>
  <form data-form="login" class="list"><div><label>Email staf</label><input name="email" type="email" required></div><div><label>Kata sandi</label><input name="password" type="password" required></div><button class="btn" type="submit">Masuk</button></form></div>`;
}
const fatal = e => { $('#root').innerHTML = `<div class="card login"><b>Gagal memuat data</b><p class="muted">${esc(e.message || e)}<br>Periksa koneksi internet, isi js/config.js, dan pastikan supabase/schema.sql (v2) sudah dijalankan.</p><button class="btn" onclick="location.reload()">Muat ulang</button></div>`; };
async function selectHotel(id) {
  const h = S.hotels.find(x => x.id === id); if (!h) throw new Error('Hotel tidak ditemukan.');
  S.hotel = h; DB.setHotel(id); store.setItem('freedom_hotel', id);
  UI.rtype = null; UI.rplan = null; UI.q = ''; UI.resTab = 'all';
  await load();
}
async function loadGroup() {
  const { from, to } = rangeOf(UI.cRange);
  [S.group, S.hotels] = await Promise.all([DB.groupOverview(today(), from, to), DB.listHotels()]);
  if (S.hotel) S.hotel = S.hotels.find(x => x.id === S.hotel.id) || S.hotel;
}
async function loadMembers() { S.members = UI.memberHotel ? await DB.listMembers(UI.memberHotel) : []; }
async function start() {
  const s = await DB.session();
  if (!s) return loginView();
  USER = s.user;
  try {
    const ctx = await DB.context();
    S.me = { is_central: ctx.is_central, memberships: ctx.memberships }; S.hotels = ctx.hotels;
    const usable = S.hotels.filter(h => S.me.is_central || h.active);
    if (!usable.length && !S.me.is_central) {
      $('#root').innerHTML = '<div class="card login"><b>Belum ada hotel untuk akun ini</b><p class="muted">Akun Anda belum ditugaskan ke hotel mana pun (atau hotelnya dinonaktifkan). Hubungi admin pusat.</p><button class="btn ghost" data-act="logout">Keluar</button></div>'; return;
    }
    const first = usable.find(h => h.id === store.getItem('freedom_hotel')) || usable[0] || null;
    if (first) await selectHotel(first.id);
    if (S.me.is_central) { UI.route = 'central'; await loadGroup(); }
  } catch (e) { return fatal(e); }
  render();
  if (S.hotel) DB.watch();
}
let started = false;
(async () => {
  try { await DB.init(); } catch (e) { return fatal(e); }
  let t; DB.subscribe(() => { if (!USER || !S.hotel) return; clearTimeout(t); t = setTimeout(async () => { if ($('#modal-root').innerHTML) return; try { await load(); render(); } catch (_) { /* abaikan */ } }, 200); });
  try { await start(); started = true; } catch (e) { fatal(e); }
})();
