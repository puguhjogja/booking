if (typeof CONFIG === 'undefined') throw new Error('js/config.js belum termuat atau berisi kesalahan penulisan (periksa tanda kutip & koma).');
const clone = x => JSON.parse(JSON.stringify(x));
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const nightsBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Math.random().toString(36).slice(2) + Date.now());
const ACTIVE = ['confirmed', 'checked_in'];
const overlap = (r, ci, co) => r.check_in < co && ci < r.check_out;

const LS = 'freedom_demo_v2';
/* localStorage bisa diblokir (mode privat, kebijakan browser) -> cadangan di memori agar halaman tetap jalan */
const store = (() => {
  try { localStorage.setItem('__f', '1'); localStorage.removeItem('__f'); return localStorage; }
  catch (_) { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
})();
const CODE_RE = /^[a-z0-9][a-z0-9_-]{1,39}$/;

/* Fitur yang bisa dinyalakan/dimatikan pusat untuk tiap hotel (default: SEMUA menyala) */
const FEATURES = {
  dashboard: 'Dashboard', calendar: 'Kalender', reservations: 'Reservasi & front desk', folio: 'Folio / POS',
  housekeeping: 'Housekeeping & maintenance', channel_manager: 'Channel manager (OTA)', reports: 'Laporan', booking_engine: 'Booking engine publik',
};
const ROLES = { owner: 'Owner', manager: 'Manager', frontdesk: 'Front Desk', housekeeping: 'Housekeeping' };
const allFeatures = () => Object.fromEntries(Object.keys(FEATURES).map(k => [k, true]));
const OTAS = [['traveloka', 'Traveloka'], ['tiketcom', 'Tiket.com'], ['agoda', 'Agoda'], ['booking', 'Booking.com']];


/* Pemeriksaan config.js sebelum menghubungi Supabase: pesan yang jelas, bukan "Unregistered API key" mentah */
function readConfig() {
  const url = String(CONFIG.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/(rest|auth|functions)\/v1.*$/i, '');
  const key = String(CONFIG.SUPABASE_ANON_KEY || '').trim().replace(/^["'`]+|["'`,;]+$/g, '');
  const err = m => ({ url, key, error: m });
  if (!/^https?:\/\/[^/\s]+$/i.test(url)) return err('SUPABASE_URL tidak valid. Isi dengan Project URL dari Supabase > Project Settings > API, contoh: https://abcdefghijkl.supabase.co');
  if (!key) return err('SUPABASE_ANON_KEY kosong. Salin "anon public" key (atau publishable key) dari Supabase > Project Settings > API.');
  if (/\s/.test(key)) return err('SUPABASE_ANON_KEY mengandung spasi/baris baru. Tempel ulang key dalam satu baris tanpa jeda.');
  if (/^sb_secret_/.test(key)) return err('Yang terisi adalah SECRET key. Jangan pernah memasangnya di frontend — pakai anon public / publishable key.');
  if (key.split('.').length === 3) {
    let p = null;
    try { p = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (_) { return err('SUPABASE_ANON_KEY bukan JWT yang valid (kemungkinan terpotong saat disalin). Salin ulang seluruh key.'); }
    if (p.role === 'service_role') return err('Yang terisi adalah service_role key. Itu kunci rahasia admin — JANGAN dipasang di frontend. Pakai key "anon public".');
    if (p.role && p.role !== 'anon') return err('Key ini berperan "' + p.role + '", bukan "anon". Pakai key "anon public".');
    const host = url.replace(/^https?:\/\//, '').split('.')[0];
    if (p.ref && /\.supabase\.(co|in)$/i.test(url) && p.ref !== host) return err('Key dan URL berasal dari project berbeda (key milik "' + p.ref + '", URL menunjuk "' + host + '"). Salin URL dan key dari halaman API project yang sama.');
  } else if (/^eyJ/.test(key)) return err('SUPABASE_ANON_KEY tampaknya terpotong (key lengkap terdiri dari 3 bagian dipisah titik). Salin ulang seluruh key.');
  else if (!/^sb_publishable_/.test(key)) return err('Format SUPABASE_ANON_KEY tidak dikenali. Salin "anon public" key (diawali eyJ…) atau publishable key (sb_publishable_…) dari Supabase > Project Settings > API.');
  return { url, key, error: null };
}

/* Pesan error RPC/trigger Supabase -> bahasa Indonesia */
function friendly(error) {
  const m = (error && error.message) || String(error || '');
  if (/unregistered api key|invalid api key|no api key|apikey/i.test(m)) return new Error('Supabase menolak API key ("' + m + '"). Periksa js/config.js: SUPABASE_URL dan SUPABASE_ANON_KEY harus disalin dari project yang sama (Project Settings > API), key "anon public" utuh tanpa spasi, lalu muat ulang (Ctrl+F5).');
  if (/invalid login credentials/i.test(m)) return new Error('Email atau kata sandi salah.');
  if (m.includes('NO_AVAILABILITY')) return new Error('Tidak ada kamar tersedia — overbooking dicegah.');
  if (m.includes('STOP_SELL')) return new Error('Stop sell aktif pada tanggal tersebut.');
  if (m.includes('INVALID_DATES')) return new Error('Tanggal check-out harus setelah check-in.');
  if (m.includes('HOTEL_INACTIVE')) return new Error('Hotel ini sedang dinonaktifkan.');
  if (m.includes('BOOKING_DISABLED')) return new Error('Pemesanan online untuk hotel ini sedang ditutup.');
  if (m.includes('FORBIDDEN')) return new Error('Akses ditolak untuk akun ini.');
  if (m.includes('ALREADY_PAID')) return new Error('Sewa periode ini sudah dibayar dan nota sudah terbit.');
  if (m.includes('PERIOD_NOT_CLOSED')) return new Error('Sewa baru bisa dibayar setelah bulan berakhir.');
  if (m.includes('NOTHING_DUE')) return new Error('Tidak ada uang sewa yang harus dibayar (belum ada malam terjual atau harga asli 0).');
  if (m.includes('INVALID_')) return new Error('Data pembayaran tidak valid.');
  if (m.includes('CROSS_HOTEL')) return new Error('Data tidak boleh lintas hotel.');
  if (m.includes('USER_NOT_FOUND')) return new Error('Akun dengan email itu belum ada. Isi kata sandi untuk membuat akun baru.');
  if (m.includes('no_overlap')) return new Error('Kamar tujuan bentrok dengan reservasi lain.');
  if (m.includes('uq_rooms_hotel_number')) return new Error('Nomor kamar sudah ada di hotel ini.');
  if (m.includes('hotels_code_key')) return new Error('Kode hotel sudah dipakai.');
  if (m.includes('violates foreign key')) return new Error('Data masih dipakai (mis. kamar punya riwayat reservasi), tidak bisa dihapus.');
  if (m.includes('row-level security')) return new Error('Akses ditolak: peran Anda tidak boleh mengubah data ini.');
  return error instanceof Error ? error : new Error(m);
}
async function fnError(error) {
  try { const j = await error.context.json(); if (j && j.error) return new Error(j.error); } catch (_) { /* abaikan */ }
  return friendly(error);
}

/* ------------------------------------------------------------------ DEMO */
const HOTEL_SEEDS = [
  {
    code: 'jogja', name: 'FREEDOM Hotel Jogja', city: 'Yogyakarta', address: 'Jl. Malioboro No. 10', phone: '0274-555-010', comm: 20, pic: ['Ibu Ratna Wulandari', '081234560001'],
    markups: [10, 10, 12, 15], bb: 80000,
    types: [
      { name: 'Standard', price: 450000, owner: 375000, cap: 2, floor: 1, rooms: [101, 102, 103, 104, 105, 106] },
      { name: 'Deluxe', price: 650000, owner: 540000, cap: 3, floor: 2, rooms: [201, 202, 203, 204] },
      { name: 'Suite', price: 1200000, owner: 1000000, cap: 4, floor: 3, rooms: [301, 302] },
    ],
    hk: { 103: 'dirty', 204: 'out_of_order', 105: 'inspected' },
    // [kamar, offset hari, malam, tamu, indeks OTA (null = direct), status, indeks rate plan]
    res: [[101, -1, 3, 'Budi Santoso', 0, 'checked_in'], [102, 0, 2, 'Siti Rahma', 1, 'confirmed'], [104, -2, 4, 'Agus Wijaya', null, 'checked_in', 1],
      [106, 2, 3, 'Linda Kusuma', 2, 'confirmed'], [201, 0, 3, 'Michael Tan', 3, 'confirmed', 1], [202, -1, 2, 'Dewi Lestari', 0, 'checked_in'],
      [203, 3, 2, 'Rudi Hartono', null, 'confirmed'], [301, 0, 2, 'Sarah Chen', 3, 'confirmed', 1], [302, -3, 3, 'Hendra Gunawan', 2, 'checked_out']],
    maint: [[204, 'AC bocor, menunggu teknisi', 'progress']],
  },
  {
    code: 'semarang', name: 'FREEDOM Hotel Semarang', city: 'Semarang', address: 'Jl. Pemuda No. 25', phone: '024-555-025', comm: 15, pic: ['Bapak Hendra Saputra', '081234560002'],
    markups: [10, 10, 12, 14], bb: 75000,
    types: [
      { name: 'Standard', price: 400000, owner: 350000, cap: 2, floor: 1, rooms: [101, 102, 103, 104, 105, 106, 107, 108] },
      { name: 'Deluxe', price: 575000, owner: 500000, cap: 3, floor: 2, rooms: [201, 202, 203, 204, 205] },
      { name: 'Suite', price: 950000, owner: 825000, cap: 4, floor: 3, rooms: [301] },
    ],
    hk: { 102: 'dirty', 205: 'out_of_order' },
    res: [[101, -2, 3, 'Andi Prasetyo', 1, 'checked_in'], [103, 0, 2, 'Maya Sari', 0, 'confirmed'], [104, 1, 2, 'Tono Wibowo', null, 'confirmed'],
      [105, -1, 2, 'Rina Marlina', 2, 'checked_in', 1], [106, 2, 4, 'Fajar Nugroho', 3, 'confirmed'], [201, 0, 3, 'Yuli Astuti', 0, 'confirmed', 1],
      [202, -1, 1, 'Hasan Basri', null, 'checked_in'], [203, 4, 2, 'Grace Tanoto', 1, 'confirmed'], [301, -2, 4, 'Wijaya Kusumo', null, 'checked_in', 1]],
    maint: [[205, 'Lampu kamar mandi mati', 'open']],
  },
  {
    code: 'bali', name: 'FREEDOM Resort Bali', city: 'Ubud, Bali', address: 'Jl. Raya Ubud No. 8', phone: '0361-555-008', comm: 25, pic: ['Ibu Made Ayu', '081234560003'],
    markups: [12, 12, 15, 18], bb: 120000,
    types: [
      { name: 'Garden Room', price: 800000, owner: 640000, cap: 2, floor: 1, rooms: [101, 102, 103, 104, 105, 106] },
      { name: 'Pool Villa', price: 1800000, owner: 1440000, cap: 4, floor: 1, rooms: [201, 202, 203] },
      { name: 'Ocean Suite', price: 2600000, owner: 2080000, cap: 4, floor: 2, rooms: [301, 302] },
    ],
    hk: { 104: 'dirty', 203: 'inspected' },
    res: [[101, -1, 4, 'James Miller', 3, 'checked_in'], [102, 0, 3, 'Emma Wilson', 2, 'confirmed', 1], [103, 1, 5, 'Kenji Tanaka', 3, 'confirmed', 1],
      [105, -2, 3, 'Sophie Martin', 2, 'checked_in'], [201, 0, 4, 'Luca Rossi', 3, 'confirmed', 1], [202, -1, 2, 'Anna Schmidt', null, 'checked_in', 1],
      [301, 2, 3, 'Daniel Kim', 3, 'confirmed', 1], [302, -4, 3, 'Olivia Brown', 2, 'checked_out']],
    maint: [],
  },
];

const nowIso = () => new Date().toISOString();
const nextMonth = p => { const [y, m] = p.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`; };
const monthOf = (offset, base = new Date()) => { const d = new Date(base.getFullYear(), base.getMonth() + offset, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const RENT_STATUS_REV = ['confirmed', 'checked_in', 'checked_out'];

/* Data kosong untuk satu hotel (rate plan & kanal OTA bawaan, sama seperti fungsi create_hotel di SQL) */
function blankData(p, bb = 80000, markups = [0, 0, 0, 0]) {
  return {
    room_types: [], rooms: [], channel_room_map: [], rates: [], guests: [], reservations: [], folio_items: [], maintenance_logs: [], sync_log: [],
    rate_plans: [{ id: p + 'p1', code: 'RO', name: 'Room Only', addon_price: 0 }, { id: p + 'p2', code: 'BB', name: 'Dengan Sarapan', addon_price: bb }],
    channels: OTAS.map(([code, name], i) => ({ id: `${p}c${i + 1}`, code, name, kind: 'ota', active: true, markup_pct: markups[i] || 0, config: {}, last_sync_at: null })),
  };
}

function seedHotel(cfg) {
  const p = cfg.code + '-', t = today();
  const d = blankData(p, cfg.bb, cfg.markups);
  d.channels.forEach(c => { c.last_sync_at = nowIso(); });
  cfg.types.forEach((x, i) => {
    const ty = { id: `${p}t${i + 1}`, name: x.name, base_price: x.price, owner_price: x.owner ?? null, capacity: x.cap, description: null };
    d.room_types.push(ty);
    x.rooms.forEach(n => d.rooms.push({ id: `${p}r${n}`, number: String(n), room_type_id: ty.id, floor: x.floor, hk_status: (cfg.hk || {})[n] || 'clean' }));
  });
  d.channels.forEach(c => d.room_types.forEach(ty => d.channel_room_map.push({ id: uid(), channel_id: c.id, room_type_id: ty.id, ext_room_id: `${c.code.toUpperCase()}-${ty.name.toUpperCase()}`, ext_rate_id: '' })));
  cfg.res.forEach(([room, off, len, name, ch, status, plan = 0]) => {
    const g = { id: uid(), name, phone: '08' + Math.floor(1e9 + Math.random() * 8e9), email: '', created_at: nowIso() };
    d.guests.push(g);
    const rm = d.rooms.find(r => r.number === String(room)), ty = d.room_types.find(x => x.id === rm.room_type_id), pl = d.rate_plans[plan];
    d.reservations.push({
      id: uid(), code: Math.random().toString(36).slice(2, 10).toUpperCase(), guest_id: g.id, room_id: rm.id, room_type_id: ty.id,
      rate_plan_id: pl.id, channel_id: ch === null ? null : d.channels[ch].id, ext_ref: ch === null ? null : 'EXT' + Math.floor(Math.random() * 9e6),
      check_in: addDays(t, off), check_out: addDays(t, off + len), adults: 2, status, total: (ty.base_price + pl.addon_price) * len, deposit: 0, paid: 0,
      created_at: new Date(Date.now() - Math.random() * 6e7).toISOString(),
    });
  });
  /* riwayat 3 bulan (selesai menginap) agar buku sewa & laporan punya isi */
  for (let mo = 0; mo <= 3; mo++) {
    const base = new Date(new Date().getFullYear(), new Date().getMonth() - mo, 1);
    d.rooms.forEach((rm, i) => [[2 + (i % 3), 2 + (i % 3)], [10, 3], [19, 2 + ((i + 1) % 2)], [14, 3]].forEach(([day, len], k) => {
      if ((i + k + mo) % 4 === 0) return;
      const ci = iso(new Date(base.getFullYear(), base.getMonth(), day)), co = iso(new Date(base.getFullYear(), base.getMonth(), day + len));
      if (mo === 0 && co > addDays(t, -4)) return;                       /* bulan berjalan: hanya yang sudah selesai & tidak bentrok dengan reservasi contoh */
      const ty = d.room_types.find(x => x.id === rm.room_type_id), pl = d.rate_plans[(i + k) % 2], ch = (i + k) % 3 === 0 ? null : (i + k) % d.channels.length;
      const g = { id: uid(), name: 'Tamu ' + (i + 1) + '-' + k, phone: '', email: '', created_at: nowIso() }; d.guests.push(g);
      d.reservations.push({ id: uid(), code: Math.random().toString(36).slice(2, 10).toUpperCase(), guest_id: g.id, room_id: rm.id, room_type_id: ty.id, rate_plan_id: pl.id,
        channel_id: ch === null ? null : d.channels[ch].id, ext_ref: ch === null ? null : 'EXT' + Math.floor(Math.random() * 9e6), check_in: ci, check_out: co, adults: 2,
        status: 'checked_out', total: (ty.base_price + pl.addon_price) * len, deposit: 0, paid: 0, created_at: nowIso() });
    }));
  }
  (cfg.maint || []).forEach(([room, issue, status]) => d.maintenance_logs.push({ id: uid(), room_id: `${p}r${room}`, issue, status, reported_by: 'Housekeeping', created_at: nowIso() }));
  d.channels.forEach(c => d.sync_log.push({ id: uid(), channel_id: c.id, direction: 'out', event: 'ARI update', status: 'ok', message: 'Sinkron awal', created_at: nowIso() }));
  return d;
}

/* nota contoh: bulan tertua semua hotel sudah dibayar; Jogja juga bulan kedua; sisanya sengaja belum (menampilkan notifikasi) */
function seedPayments(root) {
  const cur = monthOf(0), pay = (h, period) => {
    const a = monthAgg(root.data[h.id], h)[period]; if (!a || a.rent <= 0) return;
    root.rcpt++;
    root.rent_payments.push({ id: uid(), hotel_id: h.id, period, receipt_no: `NSW-${cur.slice(2, 4)}${cur.slice(5)}-${String(root.rcpt).padStart(5, '0')}`, nights: a.nights, revenue: a.sales, percent: h.commission_percent,
      amount: a.rent, commission: commOf(a, h), detail: detailList(a), method: 'transfer', reference: 'TRF-' + (100200 + root.rcpt), note: null,
      paid_at: new Date(Date.now() - root.rcpt * 864e5).toISOString(), paid_by_email: 'admin@freedom.local' });
  };
  root.hotels.forEach(h => { pay(h, monthOf(-3)); if (h.code === 'jogja') pay(h, monthOf(-2)); });
}
/* harga asli efektif per malam & harga jual dari harga asli (sama dengan owner_rate() di SQL) */
function ownerRate(rt, h) {
  if (rt.owner_price !== null && rt.owner_price !== undefined && rt.owner_price !== '') return Number(rt.owner_price);
  const p = Number(h.commission_percent) || 0;
  return h.commission_base === 'penjualan' ? Number(rt.base_price) * (1 - p / 100) : Number(rt.base_price) / (1 + p / 100);
}
function sellFromOwner(owner, h) {
  const p = Number(h.commission_percent) || 0;
  return Math.round(h.commission_base === 'penjualan' ? owner / (1 - p / 100) : owner * (1 + p / 100));
}
/* agregat per bulan: penjualan, malam, UANG SEWA (harga asli x malam, paket tambahan diteruskan), rincian per tipe */
function monthAgg(d, h) {
  const out = {};
  d.reservations.filter(r => RENT_STATUS_REV.includes(r.status)).forEach(r => {
    const rt = d.room_types.find(x => x.id === r.room_type_id), pl = d.rate_plans.find(x => x.id === r.rate_plan_id), add = Number(pl?.addon_price) || 0;
    if (!rt) return;
    const price = Math.round(ownerRate(rt, h) + add), label = rt.name + (add > 0 ? ' + ' + pl.name : ''), n = nightsBetween(r.check_in, r.check_out);
    for (let x = r.check_in; x < r.check_out; x = addDays(x, 1)) {
      const k = x.slice(0, 7); const o = out[k] || (out[k] = { sales: 0, nights: 0, rent: 0, det: {} });
      o.sales += r.total / n; o.nights++; o.rent += price;
      const dk = label + '|' + price; const e = o.det[dk] || (o.det[dk] = { label, price, nights: 0, amount: 0 }); e.nights++; e.amount += price;
    }
  });
  return out;
}
/* komisi pusat = persen x uang yang diterima hotel (uang sewa) — atau x penjualan bila dasar 'penjualan' */
const commOf = (a, h) => Math.round((h.commission_base === 'penjualan' ? a.sales : a.rent) * (Number(h.commission_percent) || 0) / 100);
const detailList = a => Object.values(a.det).sort((x, y) => x.label.localeCompare(y.label) || x.price - y.price);

function seedRoot() {
  const root = { hotels: [], data: {}, members: [] };
  HOTEL_SEEDS.forEach(cfg => {
    const id = 'h-' + cfg.code;
    root.hotels.push({ id, code: cfg.code, name: cfg.name, city: cfg.city, address: cfg.address, phone: cfg.phone, active: true, features: allFeatures(), created_at: nowIso(),
      commission_percent: cfg.comm, commission_base: 'sewa', rent_due_day: 10, rent_start: monthOf(-3) + '-01', pic_name: cfg.pic[0], pic_phone: cfg.pic[1] });
    root.data[id] = seedHotel(cfg);
  });
  root.rent_payments = []; root.rcpt = 0;
  root.members = [
    { user_id: 'u-1', email: 'manager.jogja@freedom.local', hotel_id: 'h-jogja', role: 'manager' },
    { user_id: 'u-2', email: 'fo.jogja@freedom.local', hotel_id: 'h-jogja', role: 'frontdesk' },
    { user_id: 'u-3', email: 'manager.semarang@freedom.local', hotel_id: 'h-semarang', role: 'manager' },
    { user_id: 'u-4', email: 'owner.bali@freedom.local', hotel_id: 'h-bali', role: 'owner' },
  ];
  seedPayments(root);
  return root;
}

/* kolom sewa pada hotel (nilai dibersihkan) */
function rentFields(h) {
  const o = {};
  if (h.commission_percent !== undefined) { const p = Number(h.commission_percent); if (!(p >= 0 && p < 100)) throw new Error('Persentase komisi harus 0 sampai kurang dari 100.'); o.commission_percent = p; }
  if (h.commission_base !== undefined) { if (!['sewa', 'penjualan'].includes(h.commission_base)) throw new Error('Dasar komisi tidak valid.'); o.commission_base = h.commission_base; }
  if (h.rent_due_day !== undefined) { const d = Math.round(Number(h.rent_due_day)); if (!(d >= 1 && d <= 28)) throw new Error('Tanggal jatuh tempo harus 1–28.'); o.rent_due_day = d; }
  if (h.rent_start !== undefined) o.rent_start = h.rent_start || null;
  if (h.pic_name !== undefined) o.pic_name = h.pic_name || null;
  if (h.pic_phone !== undefined) o.pic_phone = h.pic_phone || null;
  return o;
}

class Demo {
  mode = 'demo';
  listeners = [];
  hid = null;
  get hotelId() { return this.hid; }
  get s() { return this.root.data[this.hid]; }
  async init() {
    const raw = store.getItem(LS);
    this.root = raw ? JSON.parse(raw) : seedRoot();
    this.hid = this.root.hotels[0]?.id || null;
    this.save(false);
    window.addEventListener('storage', e => { if (e.key === LS && e.newValue) { this.root = JSON.parse(e.newValue); this.emit(); } });
  }
  save(emit = true) { store.setItem(LS, JSON.stringify(this.root)); if (emit) this.emit(); }
  emit() { this.listeners.forEach(f => f()); }
  subscribe(f) { this.listeners.push(f); }
  setHotel(id) { if (!this.root.data[id]) throw new Error('Hotel tidak dikenal.'); this.hid = id; }
  watch() {}
  async session() { return { user: { email: 'admin@freedom.local' } }; }
  async signIn() {} async signOut() {}
  async context() { return { is_central: true, memberships: [], hotels: clone(this.root.hotels) }; }

  /* --- data hotel aktif (terisolasi: hanya this.s) --- */
  async list(t) { return clone(this.s[t] || []); }
  async insert(t, row) {
    if (t === 'rooms' && this.s.rooms.some(r => r.number === row.number)) throw new Error('Nomor kamar sudah ada di hotel ini.');
    const r = { id: uid(), created_at: nowIso(), ...row }; this.s[t].push(r); this.save(); return r;
  }
  async update(t, id, patch) { const r = this.s[t].find(x => x.id === id); if (r) Object.assign(r, patch); this.save(); return r; }
  async remove(t, id) {
    if (t === 'rooms' && this.s.reservations.some(r => r.room_id === id)) throw new Error('Data masih dipakai (mis. kamar punya riwayat reservasi), tidak bisa dihapus.');
    this.s[t] = this.s[t].filter(x => x.id !== id); this.save();
  }
  async upsertRate(r) {
    const f = this.s.rates.find(x => x.room_type_id === r.room_type_id && x.rate_plan_id === r.rate_plan_id && x.date === r.date);
    if (f) Object.assign(f, r); else this.s.rates.push({ id: uid(), ...r });
    this.save();
  }
  freeRoom(typeId, ci, co, excludeId) {
    return this.s.rooms.find(r => r.room_type_id === typeId && r.hk_status !== 'out_of_order' &&
      !this.s.reservations.some(x => x.id !== excludeId && x.room_id === r.id && ACTIVE.includes(x.status) && overlap(x, ci, co)));
  }
  async availability(typeId, from, to) {
    const out = []; const total = this.s.rooms.filter(r => r.room_type_id === typeId && r.hk_status !== 'out_of_order').length;
    for (let d = from; d < to; d = addDays(d, 1)) {
      const sold = this.s.reservations.filter(r => ACTIVE.includes(r.status) && r.room_type_id === typeId && r.check_in <= d && d < r.check_out).length;
      out.push({ day: d, total, sold, available: Math.max(0, total - sold) });
    }
    return out;
  }
  async book(p) {
    if (p.check_out <= p.check_in) throw new Error('Tanggal check-out harus setelah check-in.');
    const hotel = this.root.hotels.find(h => h.id === this.hid);
    if (!hotel || !hotel.active) throw new Error('Hotel ini sedang dinonaktifkan.');
    if (!this.s.room_types.some(x => x.id === p.room_type_id)) throw new Error('Data tidak boleh lintas hotel.');
    if (p.channel_id && p.ext_ref) {
      const ex = this.s.reservations.find(r => r.channel_id === p.channel_id && r.ext_ref === p.ext_ref);
      if (ex) return ex;
    }
    if (p.channel_id && this.s.rates.some(r => r.room_type_id === p.room_type_id && r.stop_sell && r.date >= p.check_in && r.date < p.check_out))
      throw new Error('Stop sell aktif pada tanggal tersebut.');
    const room = this.freeRoom(p.room_type_id, p.check_in, p.check_out);
    if (!room) throw new Error('Tidak ada kamar tersedia — overbooking dicegah.');
    const g = { id: uid(), name: p.name, phone: p.phone || '', email: p.email || '', created_at: nowIso() };
    this.s.guests.push(g);
    const r = {
      id: uid(), code: Math.random().toString(36).slice(2, 10).toUpperCase(), guest_id: g.id, room_id: room.id, room_type_id: p.room_type_id,
      rate_plan_id: p.rate_plan_id || null, channel_id: p.channel_id || null, ext_ref: p.ext_ref || null,
      check_in: p.check_in, check_out: p.check_out, adults: p.adults || 1, status: 'confirmed', total: p.total || 0,
      deposit: p.deposit || 0, paid: p.deposit || 0, created_at: nowIso(),
    };
    this.s.reservations.push(r);
    this.save();
    return r;
  }
  async moveRoom(resId, roomId) {
    const r = this.s.reservations.find(x => x.id === resId);
    const room = this.s.rooms.find(x => x.id === roomId);
    if (!r || !room) throw new Error('Data tidak boleh lintas hotel.');
    const clash = this.s.reservations.some(x => x.id !== resId && x.room_id === roomId && ACTIVE.includes(x.status) && overlap(x, r.check_in, r.check_out));
    if (clash) throw new Error('Kamar tujuan bentrok dengan reservasi lain.');
    r.room_id = roomId; r.room_type_id = room.room_type_id;
    this.save();
  }
  async pushSync() {
    this.s.channels.filter(c => c.active).forEach(c => {
      c.last_sync_at = nowIso();
      this.s.sync_log.push({ id: uid(), channel_id: c.id, direction: 'out', event: 'ARI update', status: 'ok', message: 'Stok & tarif terkirim (simulasi demo)', created_at: nowIso() });
    });
    this.save();
  }
  async reset() { store.removeItem(LS); location.reload(); }

  /* --- pusat grup --- */
  async listHotels() { return clone(this.root.hotels); }
  async saveHotel(h) {
    if (h.id) {
      const x = this.root.hotels.find(y => y.id === h.id); if (!x) throw new Error('Hotel tidak ditemukan.');
      Object.assign(x, { name: h.name, city: h.city, address: h.address, phone: h.phone, active: h.active, features: { ...allFeatures(), ...h.features }, ...rentFields(h) });
      this.save(); return clone(x);
    }
    const code = String(h.code || '').toLowerCase();
    if (!CODE_RE.test(code)) throw new Error('Kode hotel: huruf kecil/angka/-/_ (2–40 karakter).');
    if (this.root.hotels.some(y => y.code === code)) throw new Error('Kode hotel sudah dipakai.');
    const id = 'h-' + code;
    const row = { id, code, name: h.name, city: h.city || '', address: h.address || '', phone: h.phone || '', active: h.active !== false, features: { ...allFeatures(), ...h.features }, created_at: nowIso(), commission_percent: 0, commission_base: 'sewa', rent_due_day: 10, rent_start: null, pic_name: '', pic_phone: '', ...rentFields(h) };
    this.root.hotels.push(row); this.root.data[id] = blankData(code + '-');
    this.save(); return clone(row);
  }
  /* --- sewa hotel, nota, laporan pusat --- */
  async rentLedger(todayStr, hotelId = null) {
    const cur = todayStr.slice(0, 7), floor = monthOf(-35, new Date(todayStr + 'T00:00:00')), out = [];
    for (const h of this.root.hotels) {
      if (hotelId && h.id !== hotelId) continue;
      const agg = monthAgg(this.root.data[h.id], h);
      let start = (h.rent_start || String(h.created_at).slice(0, 10)).slice(0, 7); if (start < floor) start = floor;
      for (let p = start; p <= cur; p = nextMonth(p)) {
        const pay = this.root.rent_payments.find(x => x.hotel_id === h.id && x.period === p), a = agg[p];
        if (!pay && !(a && a.sales > 0)) continue;
        const revenue = pay ? pay.revenue : a.sales, amount = pay ? pay.amount : a.rent, commission = pay ? pay.commission : commOf(a, h), due = addDays(nextMonth(p) + '-01', h.rent_due_day - 1);
        out.push({ hotel_id: h.id, code: h.code, name: h.name, period: p, nights: pay ? pay.nights : a.nights, revenue, percent: pay ? pay.percent : h.commission_percent, amount, commission,
          detail: pay ? pay.detail : detailList(a), due_date: due, receipt_no: pay?.receipt_no || null, paid_at: pay?.paid_at || null, method: pay?.method || null, reference: pay?.reference || null,
          note: pay?.note || null, paid_by_email: pay?.paid_by_email || null, status: pay ? 'paid' : p === cur ? 'running' : amount <= 0 ? 'none' : due < todayStr ? 'overdue' : 'unpaid' });
      }
    }
    return out.sort((a, b) => b.period.localeCompare(a.period) || a.name.localeCompare(b.name));
  }
  async payRent({ hotel_id, period, method = 'transfer', reference, note }, todayStr) {
    const h = this.root.hotels.find(x => x.id === hotel_id); if (!h) throw new Error('Hotel tidak ditemukan.');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new Error('Data pembayaran tidak valid.');
    if (period >= todayStr.slice(0, 7)) throw new Error('Sewa baru bisa dibayar setelah bulan berakhir.');
    if (this.root.rent_payments.some(x => x.hotel_id === hotel_id && x.period === period)) throw new Error('Sewa periode ini sudah dibayar dan nota sudah terbit.');
    const a = monthAgg(this.root.data[hotel_id], h)[period];
    if (!a || a.rent <= 0) throw new Error('Tidak ada uang sewa yang harus dibayar (belum ada malam terjual atau harga asli 0).');
    this.root.rcpt = (this.root.rcpt || 0) + 1;
    const t = new Date(), row = { id: uid(), hotel_id, period, receipt_no: `NSW-${String(t.getFullYear()).slice(2)}${pad(t.getMonth() + 1)}-${String(this.root.rcpt).padStart(5, '0')}`, nights: a.nights, revenue: a.sales, percent: h.commission_percent,
      amount: a.rent, commission: commOf(a, h), detail: detailList(a), method, reference: (reference || '').trim() || null, note: (note || '').trim() || null, paid_at: t.toISOString(), paid_by_email: 'admin@freedom.local' };
    this.root.rent_payments.push(row); this.save(); return clone(row);
  }
  async revenueReport(group, from, to) {
    const len = group === 'day' ? 10 : group === 'month' ? 7 : 4, acc = {};
    this.root.hotels.forEach(h => { const d = this.root.data[h.id]; d.reservations.filter(r => RENT_STATUS_REV.includes(r.status)).forEach(r => {
      const rt = d.room_types.find(x => x.id === r.room_type_id), pl = d.rate_plans.find(x => x.id === r.rate_plan_id); if (!rt) return;
      const price = Math.round(ownerRate(rt, h) + (Number(pl?.addon_price) || 0)), n = nightsBetween(r.check_in, r.check_out);
      for (let x = r.check_in; x < r.check_out; x = addDays(x, 1)) if (x >= from && x <= to) {
        const k = x.slice(0, len) + '|' + h.id; if (!acc[k]) acc[k] = { period: x.slice(0, len), hotel_id: h.id, revenue: 0, rent: 0, comm: 0, nights: 0 };
        acc[k].revenue += r.total / n; acc[k].rent += price; acc[k].nights++;
        acc[k].comm += (Number(h.commission_percent) || 0) / 100 * (h.commission_base === 'penjualan' ? r.total / n : price);
      }
    }); });
    return Object.values(acc).sort((a, b) => a.period.localeCompare(b.period) || a.hotel_id.localeCompare(b.hotel_id));
  }
  async groupOverview(todayStr, from, to) {
    return this.root.hotels.map(h => {
      const d = this.root.data[h.id]; let revenue = 0, sold = 0;
      d.reservations.filter(r => ['confirmed', 'checked_in', 'checked_out'].includes(r.status)).forEach(r => {
        const n = Math.max(1, nightsBetween(r.check_in, r.check_out));
        for (let x = r.check_in; x < r.check_out; x = addDays(x, 1)) if (x >= from && x < to) { revenue += r.total / n; sold++; }
      });
      return {
        hotel_id: h.id, code: h.code, name: h.name, city: h.city, active: h.active, rooms: d.rooms.length,
        occupied: d.reservations.filter(r => ACTIVE.includes(r.status) && r.check_in <= todayStr && todayStr < r.check_out).length,
        arrivals: d.reservations.filter(r => r.status === 'confirmed' && r.check_in === todayStr).length,
        departures: d.reservations.filter(r => r.status === 'checked_in' && r.check_out === todayStr).length,
        revenue, sold_nights: sold,
      };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }
  async listMembers(hotelId) { return this.root.members.filter(m => m.hotel_id === hotelId).map(m => ({ user_id: m.user_id, email: m.email, role: m.role })); }
  async setMember(email, hotelId, role) {
    const e = String(email).trim().toLowerCase();
    const m = this.root.members.find(x => x.hotel_id === hotelId && x.email === e);
    if (m) m.role = role; else this.root.members.push({ user_id: 'u-' + uid(), email: e, hotel_id: hotelId, role });
    this.save();
  }
  async createUser({ email, hotel_id, role }) { await this.setMember(email, hotel_id, role); return { created: true }; }
  async removeMember(hotelId, userId) { this.root.members = this.root.members.filter(m => !(m.hotel_id === hotelId && m.user_id === userId)); this.save(); }

  /* --- publik (booking engine) --- */
  async publicHotels() {
    return this.root.hotels.filter(h => h.active && h.features.booking_engine !== false).map(h => ({ id: h.id, code: h.code, name: h.name, city: h.city }));
  }
  async publicHotel(code) {
    const h = this.root.hotels.find(x => x.code === String(code).toLowerCase() && x.active && x.features.booking_engine !== false);
    return h ? { id: h.id, code: h.code, name: h.name, city: h.city, address: h.address, phone: h.phone } : null;
  }
}

/* -------------------------------------------------------------- SUPABASE */
const WATCH_TABLES = ['rooms', 'channels', 'rates', 'reservations', 'folio_items', 'maintenance_logs', 'sync_log'];

class Sb {
  mode = 'supabase';
  listeners = [];
  hid = null;
  get hotelId() { return this.hid; }
  async init() {
    const cfg = readConfig(); if (cfg.error) throw new Error(cfg.error);
    await new Promise((ok, no) => { if (window.supabase) return ok(); const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; sc.onload = ok; sc.onerror = () => no(new Error('Gagal memuat supabase-js (cek koneksi internet)')); document.head.append(sc); });
    const { createClient } = window.supabase;
    this.c = createClient(cfg.url, cfg.key);
  }
  emit() { clearTimeout(this._t); this._t = setTimeout(() => this.listeners.forEach(f => f()), 250); }
  subscribe(f) { this.listeners.push(f); }
  setHotel(id) { this.hid = id; if (this._watching) this.watch(); }
  /* realtime hanya untuk hotel aktif */
  watch() {
    if (!this.hid) return;
    this._watching = true;
    if (this.rt) this.c.removeChannel(this.rt);
    let ch = this.c.channel('freedom-' + this.hid + '-' + Date.now());
    WATCH_TABLES.forEach(table => { ch = ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `hotel_id=eq.${this.hid}` }, () => this.emit()); });
    this.rt = ch.subscribe();
  }
  async session() { const { data } = await this.c.auth.getSession(); return data.session; }
  async signIn(email, password) { const { error } = await this.c.auth.signInWithPassword({ email, password }); if (error) throw friendly(error); }
  async signOut() { await this.c.auth.signOut(); location.reload(); }
  async context() {
    const { data: ctx, error } = await this.c.rpc('my_context'); if (error) throw friendly(error);
    const { data: hotels, error: e2 } = await this.c.from('hotels').select('*').order('name'); if (e2) throw friendly(e2);
    return { is_central: !!ctx.is_central, memberships: ctx.memberships || [], hotels };
  }
  need() { if (!this.hid) throw new Error('Belum ada hotel aktif.'); }

  async list(t) { this.need(); const { data, error } = await this.c.from(t).select('*').eq('hotel_id', this.hid); if (error) throw friendly(error); return data; }
  async insert(t, row) { this.need(); const { data, error } = await this.c.from(t).insert({ ...row, hotel_id: this.hid }).select().single(); if (error) throw friendly(error); return data; }
  async update(t, id, patch) { this.need(); const { error } = await this.c.from(t).update(patch).eq('id', id).eq('hotel_id', this.hid); if (error) throw friendly(error); }
  async remove(t, id) { this.need(); const { error } = await this.c.from(t).delete().eq('id', id).eq('hotel_id', this.hid); if (error) throw friendly(error); }
  async upsertRate(r) { this.need(); const { error } = await this.c.from('rates').upsert({ ...r, hotel_id: this.hid }, { onConflict: 'room_type_id,rate_plan_id,date' }); if (error) throw friendly(error); }
  async availability(typeId, from, to) {
    const { data, error } = await this.c.rpc('availability', { p_room_type: typeId, p_from: from, p_to: to });
    if (error) throw friendly(error); return data;
  }
  async book(p) {
    const { data, error } = await this.c.rpc('book_room', {
      p_room_type: p.room_type_id, p_check_in: p.check_in, p_check_out: p.check_out, p_name: p.name,
      p_phone: p.phone || null, p_email: p.email || null, p_channel: p.channel_id || null, p_ext_ref: p.ext_ref || null,
      p_rate_plan: p.rate_plan_id || null, p_total: p.total || 0, p_deposit: p.deposit || 0, p_adults: p.adults || 1,
    });
    if (error) throw friendly(error);
    return data;
  }
  async moveRoom(resId, roomId) {
    this.need();
    const { data: room, error: e1 } = await this.c.from('rooms').select('room_type_id').eq('id', roomId).eq('hotel_id', this.hid).single();
    if (e1) throw friendly(e1);
    const { error } = await this.c.from('reservations').update({ room_id: roomId, room_type_id: room.room_type_id }).eq('id', resId).eq('hotel_id', this.hid);
    if (error) throw friendly(error);
  }
  async pushSync(opts = {}) {
    this.need();
    const { error } = await this.c.functions.invoke('channel-sync', { body: { action: 'push', hotel_id: this.hid, ...opts } });
    if (error) throw await fnError(error);
  }

  /* --- pusat grup --- */
  async listHotels() { const { data, error } = await this.c.from('hotels').select('*').order('name'); if (error) throw friendly(error); return data; }
  async saveHotel(h) {
    if (h.id) {
      const { data, error } = await this.c.from('hotels').update({ name: h.name, city: h.city, address: h.address, phone: h.phone, active: h.active, features: h.features, ...rentFields(h) }).eq('id', h.id).select().single();
      if (error) throw friendly(error); return data;
    }
    const extra = rentFields(h);
    const { data, error } = await this.c.rpc('create_hotel', { p_code: h.code, p_name: h.name, p_city: h.city || null, p_address: h.address || null, p_phone: h.phone || null, p_features: h.features || null });
    if (error) throw friendly(error);
    if (Object.keys(extra).length) { const { data: d2, error: e2 } = await this.c.from('hotels').update(extra).eq('id', data.id).select().single(); if (e2) throw friendly(e2); return d2; }
    return data;
  }
  async rentLedger(todayStr, hotelId = null) {
    const { data, error } = await this.c.rpc('rent_ledger', { p_today: todayStr, p_hotel: hotelId });
    if (error) throw friendly(error);
    return (data || []).map(r => ({ ...r, nights: Number(r.nights), revenue: Number(r.revenue), percent: Number(r.percent), amount: Number(r.amount), commission: Number(r.commission) }));
  }
  async payRent(p, todayStr) {
    const { data, error } = await this.c.rpc('pay_rent', { p_hotel: p.hotel_id, p_period: p.period, p_method: p.method || 'transfer', p_reference: p.reference || null, p_note: p.note || null, p_today: todayStr });
    if (error) throw friendly(error);
    return { ...data, nights: Number(data.nights), revenue: Number(data.revenue), percent: Number(data.percent), amount: Number(data.amount), commission: Number(data.commission) };
  }
  async revenueReport(group, from, to) {
    const { data, error } = await this.c.rpc('revenue_report', { p_group: group, p_from: from, p_to: to });
    if (error) throw friendly(error);
    return (data || []).map(r => ({ ...r, revenue: Number(r.revenue), rent: Number(r.rent), comm: Number(r.comm), nights: Number(r.nights) }));
  }
  async groupOverview(todayStr, from, to) {
    const { data, error } = await this.c.rpc('group_overview', { p_today: todayStr, p_from: from, p_to: to });
    if (error) throw friendly(error);
    return data.map(r => ({ ...r, revenue: Number(r.revenue), rooms: Number(r.rooms), occupied: Number(r.occupied), arrivals: Number(r.arrivals), departures: Number(r.departures), sold_nights: Number(r.sold_nights) }));
  }
  async listMembers(hotelId) { const { data, error } = await this.c.rpc('members_list', { p_hotel: hotelId }); if (error) throw friendly(error); return data; }
  async setMember(email, hotelId, role) { const { error } = await this.c.rpc('member_set', { p_email: email, p_hotel: hotelId, p_role: role }); if (error) throw friendly(error); }
  async createUser(p) {
    const { data, error } = await this.c.functions.invoke('central-admin', { body: { action: 'create_user', ...p } });
    if (error) throw await fnError(error); return data;
  }
  async removeMember(hotelId, userId) { const { error } = await this.c.rpc('member_remove', { p_hotel: hotelId, p_user: userId }); if (error) throw friendly(error); }

  /* --- publik (booking engine) --- */
  async publicHotels() { const { data, error } = await this.c.rpc('public_hotels'); if (error) throw friendly(error); return data || []; }
  async publicHotel(code) { const { data, error } = await this.c.rpc('public_hotel', { p_code: code }); if (error) throw friendly(error); return (data && data[0]) || null; }
}

const DB = CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY ? new Sb() : new Demo();
