import { CONFIG } from './config.js';

const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const nightsBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Math.random().toString(36).slice(2) + Date.now());
export const ACTIVE = ['confirmed', 'checked_in'];
const overlap = (r, ci, co) => r.check_in < co && ci < r.check_out;

const LS = 'freedom_demo_v1';

/* ------------------------------------------------------------------ DEMO */
function seed() {
  const t = today();
  const types = [
    { id: 't1', name: 'Standard', base_price: 450000, capacity: 2 },
    { id: 't2', name: 'Deluxe', base_price: 650000, capacity: 3 },
    { id: 't3', name: 'Suite', base_price: 1200000, capacity: 4 },
  ];
  const rooms = [];
  const mk = (typeId, nums, floor) => nums.forEach(n => rooms.push({ id: 'r' + n, number: String(n), room_type_id: typeId, floor, hk_status: 'clean' }));
  mk('t1', [101, 102, 103, 104, 105, 106], 1);
  mk('t2', [201, 202, 203, 204], 2);
  mk('t3', [301, 302], 3);
  rooms.find(r => r.number === '103').hk_status = 'dirty';
  rooms.find(r => r.number === '204').hk_status = 'out_of_order';
  rooms.find(r => r.number === '105').hk_status = 'inspected';
  const plans = [
    { id: 'p1', code: 'RO', name: 'Room Only', addon_price: 0 },
    { id: 'p2', code: 'BB', name: 'Dengan Sarapan', addon_price: 80000 },
  ];
  const channels = [
    { id: 'c1', code: 'traveloka', name: 'Traveloka', kind: 'ota', active: true, markup_pct: 10, config: {}, last_sync_at: new Date().toISOString() },
    { id: 'c2', code: 'tiketcom', name: 'Tiket.com', kind: 'ota', active: true, markup_pct: 10, config: {}, last_sync_at: new Date().toISOString() },
    { id: 'c3', code: 'agoda', name: 'Agoda', kind: 'ota', active: true, markup_pct: 12, config: {}, last_sync_at: new Date().toISOString() },
    { id: 'c4', code: 'booking', name: 'Booking.com', kind: 'ota', active: true, markup_pct: 15, config: {}, last_sync_at: new Date().toISOString() },
  ];
  const map = [];
  channels.forEach(c => types.forEach(ty => map.push({ id: uid(), channel_id: c.id, room_type_id: ty.id, ext_room_id: `${c.code.toUpperCase()}-${ty.name.toUpperCase()}`, ext_rate_id: '' })));
  const guests = [], res = [];
  const add = (roomNum, typeId, off, len, name, ch, status, plan = 'p1') => {
    const g = { id: uid(), name, phone: '08' + Math.floor(1e9 + Math.random() * 8e9), email: '', created_at: new Date().toISOString() };
    guests.push(g);
    const ty = types.find(x => x.id === typeId);
    const pl = plans.find(x => x.id === plan);
    const price = ty.base_price + pl.addon_price;
    res.push({
      id: uid(), code: Math.random().toString(36).slice(2, 10).toUpperCase(), guest_id: g.id, room_id: 'r' + roomNum, room_type_id: typeId,
      rate_plan_id: plan, channel_id: ch, ext_ref: ch ? 'EXT' + Math.floor(Math.random() * 9e6) : null,
      check_in: addDays(t, off), check_out: addDays(t, off + len), adults: 2, status, total: price * len, deposit: 0, paid: 0,
      created_at: new Date(Date.now() - Math.random() * 6e7).toISOString(),
    });
  };
  add(101, 't1', -1, 3, 'Budi Santoso', 'c1', 'checked_in');
  add(102, 't1', 0, 2, 'Siti Rahma', 'c2', 'confirmed');
  add(104, 't1', -2, 4, 'Agus Wijaya', null, 'checked_in', 'p2');
  add(106, 't1', 2, 3, 'Linda Kusuma', 'c3', 'confirmed');
  add(201, 't2', 0, 3, 'Michael Tan', 'c4', 'confirmed', 'p2');
  add(202, 't2', -1, 2, 'Dewi Lestari', 'c1', 'checked_in');
  add(203, 't2', 3, 2, 'Rudi Hartono', null, 'confirmed');
  add(301, 't3', 0, 2, 'Sarah Chen', 'c4', 'confirmed', 'p2');
  add(302, 't3', -3, 3, 'Hendra Gunawan', 'c3', 'checked_out');
  const sync = channels.map(c => ({ id: uid(), channel_id: c.id, direction: 'out', event: 'ARI update', status: 'ok', message: 'Sinkron awal', created_at: new Date().toISOString() }));
  return {
    room_types: types, rooms, rate_plans: plans, channels, channel_room_map: map, rates: [], guests,
    reservations: res, folio_items: [], maintenance_logs: [
      { id: uid(), room_id: 'r204', issue: 'AC bocor, menunggu teknisi', status: 'progress', reported_by: 'Housekeeping', created_at: new Date().toISOString() },
    ], sync_log: sync,
  };
}

class Demo {
  mode = 'demo';
  listeners = [];
  async init() {
    const s = localStorage.getItem(LS);
    this.s = s ? JSON.parse(s) : seed();
    this.save(false);
    window.addEventListener('storage', e => { if (e.key === LS) { this.s = JSON.parse(e.newValue); this.emit(); } });
  }
  save(emit = true) { localStorage.setItem(LS, JSON.stringify(this.s)); if (emit) this.emit(); }
  emit() { this.listeners.forEach(f => f()); }
  subscribe(f) { this.listeners.push(f); }
  async session() { return { user: { email: 'demo@freedom.local' } }; }
  async signIn() {} async signOut() {}
  async list(t) { return structuredClone(this.s[t] || []); }
  async insert(t, row) { const r = { id: uid(), created_at: new Date().toISOString(), ...row }; this.s[t].push(r); this.save(); return r; }
  async update(t, id, patch) { const r = this.s[t].find(x => x.id === id); if (r) Object.assign(r, patch); this.save(); return r; }
  async remove(t, id) { this.s[t] = this.s[t].filter(x => x.id !== id); this.save(); }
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
    if (p.channel_id && p.ext_ref) {
      const ex = this.s.reservations.find(r => r.channel_id === p.channel_id && r.ext_ref === p.ext_ref);
      if (ex) return ex;
    }
    if (p.channel_id && this.s.rates.some(r => r.room_type_id === p.room_type_id && r.stop_sell && r.date >= p.check_in && r.date < p.check_out))
      throw new Error('Stop sell aktif pada tanggal tersebut.');
    const room = this.freeRoom(p.room_type_id, p.check_in, p.check_out);
    if (!room) throw new Error('Tidak ada kamar tersedia — overbooking dicegah.');
    const g = { id: uid(), name: p.name, phone: p.phone || '', email: p.email || '', created_at: new Date().toISOString() };
    this.s.guests.push(g);
    const r = {
      id: uid(), code: Math.random().toString(36).slice(2, 10).toUpperCase(), guest_id: g.id, room_id: room.id, room_type_id: p.room_type_id,
      rate_plan_id: p.rate_plan_id || null, channel_id: p.channel_id || null, ext_ref: p.ext_ref || null,
      check_in: p.check_in, check_out: p.check_out, adults: p.adults || 1, status: 'confirmed', total: p.total || 0,
      deposit: p.deposit || 0, paid: p.deposit || 0, created_at: new Date().toISOString(),
    };
    this.s.reservations.push(r);
    this.save();
    return r;
  }
  async moveRoom(resId, roomId) {
    const r = this.s.reservations.find(x => x.id === resId);
    const room = this.s.rooms.find(x => x.id === roomId);
    const clash = this.s.reservations.some(x => x.id !== resId && x.room_id === roomId && ACTIVE.includes(x.status) && overlap(x, r.check_in, r.check_out));
    if (clash) throw new Error('Kamar tujuan bentrok dengan reservasi lain.');
    r.room_id = roomId; r.room_type_id = room.room_type_id;
    this.save();
  }
  async pushSync() {
    this.s.channels.filter(c => c.active).forEach(c => {
      c.last_sync_at = new Date().toISOString();
      this.s.sync_log.push({ id: uid(), channel_id: c.id, direction: 'out', event: 'ARI update', status: 'ok', message: 'Stok & tarif terkirim (simulasi demo)', created_at: new Date().toISOString() });
    });
    this.save();
  }
  async reset() { localStorage.removeItem(LS); location.reload(); }
}

/* -------------------------------------------------------------- SUPABASE */
class Sb {
  mode = 'supabase';
  listeners = [];
  async init() {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    this.c = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
    this.c.channel('freedom-rt').on('postgres_changes', { event: '*', schema: 'public' }, () => this.emit()).subscribe();
  }
  emit() { clearTimeout(this._t); this._t = setTimeout(() => this.listeners.forEach(f => f()), 250); }
  subscribe(f) { this.listeners.push(f); }
  async session() { const { data } = await this.c.auth.getSession(); return data.session; }
  async signIn(email, password) { const { error } = await this.c.auth.signInWithPassword({ email, password }); if (error) throw error; }
  async signOut() { await this.c.auth.signOut(); location.reload(); }
  async list(t) { const { data, error } = await this.c.from(t).select('*'); if (error) throw error; return data; }
  async insert(t, row) { const { data, error } = await this.c.from(t).insert(row).select().single(); if (error) throw error; return data; }
  async update(t, id, patch) { const { error } = await this.c.from(t).update(patch).eq('id', id); if (error) throw error; }
  async remove(t, id) { const { error } = await this.c.from(t).delete().eq('id', id); if (error) throw error; }
  async upsertRate(r) { const { error } = await this.c.from('rates').upsert(r, { onConflict: 'room_type_id,rate_plan_id,date' }); if (error) throw error; }
  async availability(typeId, from, to) {
    const { data, error } = await this.c.rpc('availability', { p_room_type: typeId, p_from: from, p_to: to });
    if (error) throw error; return data;
  }
  async book(p) {
    const { data, error } = await this.c.rpc('book_room', {
      p_room_type: p.room_type_id, p_check_in: p.check_in, p_check_out: p.check_out, p_name: p.name,
      p_phone: p.phone || null, p_email: p.email || null, p_channel: p.channel_id || null, p_ext_ref: p.ext_ref || null,
      p_rate_plan: p.rate_plan_id || null, p_total: p.total || 0, p_deposit: p.deposit || 0, p_adults: p.adults || 1,
    });
    if (error) {
      const m = error.message || '';
      if (m.includes('NO_AVAILABILITY')) throw new Error('Tidak ada kamar tersedia — overbooking dicegah.');
      if (m.includes('STOP_SELL')) throw new Error('Stop sell aktif pada tanggal tersebut.');
      if (m.includes('INVALID_DATES')) throw new Error('Tanggal check-out harus setelah check-in.');
      throw error;
    }
    return data;
  }
  async moveRoom(resId, roomId) {
    const { data: room } = await this.c.from('rooms').select('room_type_id').eq('id', roomId).single();
    const { error } = await this.c.from('reservations').update({ room_id: roomId, room_type_id: room.room_type_id }).eq('id', resId);
    if (error) throw new Error(error.message.includes('no_overlap') ? 'Kamar tujuan bentrok dengan reservasi lain.' : error.message);
  }
  async pushSync(opts = {}) {
    const { error } = await this.c.functions.invoke('channel-sync', { body: { action: 'push', ...opts } });
    if (error) throw error;
  }
}

export const DB = CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY ? new Sb() : new Demo();
