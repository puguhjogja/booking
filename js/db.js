import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export { SUPABASE_URL, SUPABASE_ANON_KEY };
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===== DASHBOARD =====
export async function fetchDashboardData() {
    try {
        const { count: hotelCount } = await supabase.from('hotels').select('*', { count: 'exact', head: true });
        const { data: reservations } = await supabase.from('reservations').select('total_price');
        const totalBookings = reservations?.length || 0;
        const totalRevenue = (reservations || []).reduce((s, r) => s + Number(r.total_price || 0), 0);
        return { hotelCount: hotelCount || 0, totalBookings, totalRevenue };
    } catch (e) { console.error(e); return { hotelCount: 0, totalBookings: 0, totalRevenue: 0 }; }
}

export async function fetchMonthlyRevenue() {
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const now = new Date();
    const result = [];
    try {
        const { data } = await supabase.from('reservations').select('total_price, check_in');
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const total = (data || []).filter(r => {
                if (!r.check_in) return false;
                const rd = new Date(r.check_in);
                return rd.getMonth() === d.getMonth() && rd.getFullYear() === d.getFullYear();
            }).reduce((s, r) => s + Number(r.total_price || 0), 0);
            result.push({ label: months[d.getMonth()], value: Number((total / 1000000).toFixed(1)) });
        }
    } catch (e) { console.error(e); }
    return result;
}

export async function fetchUnpaidCommissions(limit = 3) {
    try {
        let q = supabase.from('reservations')
            .select('id, guest_name, commission_amount, created_at, hotels (name)')
            .eq('payment_status', 'UNPAID').order('created_at', { ascending: false });
        if (limit) q = q.limit(limit);
        const { data, error } = await q;
        if (error) throw error;
        return data || [];
    } catch (e) { console.error(e); return []; }
}

export async function countUnpaidCommissions() {
    try {
        const { count } = await supabase.from('reservations')
            .select('*', { count: 'exact', head: true }).eq('payment_status', 'UNPAID');
        return count || 0;
    } catch (e) { return 0; }
}

export async function fetchRecentActivity() {
    try {
        const { data } = await supabase.from('reservations')
            .select('id, guest_name, created_at, status, room_types (name)')
            .order('created_at', { ascending: false }).limit(3);
        return data || [];
    } catch (e) { console.error(e); return []; }
}

// ===== HOTELS =====
export async function fetchHotels() {
    try {
        const { data } = await supabase.from('hotels').select('*').order('created_at', { ascending: false });
        return data || [];
    } catch (e) { console.error(e); return []; }
}

export async function getDefaultOrganization() {
    try {
        const { data } = await supabase.from('organizations').select('*').limit(1);
        return (data && data.length > 0) ? data[0] : null;
    } catch (e) { return null; }
}

export async function createHotel({ name, owner_phone, address }) {
    let org = await getDefaultOrganization();
    if (!org) {
        const { data: newOrg, error } = await supabase.from('organizations')
            .insert({ name: 'FREEDOM-MULTI Central', commission_percentage: 10 }).select().single();
        if (error) throw new Error('Gagal membuat organisasi: ' + error.message);
        org = newOrg;
    }
    if (!org) throw new Error('Organisasi pusat tidak ditemukan.');
    const { data, error } = await supabase.from('hotels')
        .insert({ name: name.trim(), owner_phone: owner_phone?.trim() || null, address: address?.trim() || null, organization_id: org.id })
        .select().single();
    if (error) throw new Error(error.message);
    return data;
}

// ===== ANALYTICS =====
export async function fetchChannelPerformance() {
    try {
        const { data } = await supabase.from('reservations').select('total_price, channel_id, channels(name)');
        const map = {};
        (data || []).forEach(r => {
            const name = r.channels?.name || 'Direct';
            map[name] = (map[name] || 0) + Number(r.total_price || 0);
        });
        return Object.entries(map)
            .map(([channel, revenue]) => ({ channel, revenue: Number((revenue / 1000000).toFixed(2)) }))
            .sort((a, b) => b.revenue - a.revenue);
    } catch (e) { console.error(e); return []; }
}

export async function calculateKPI() {
    try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const cutoff = thirtyDaysAgo.toISOString().slice(0, 10);

        const { data: reservations } = await supabase.from('reservations')
            .select('total_price, check_in, check_out, status')
            .gte('check_in', cutoff).neq('status', 'CANCELLED');

        const { data: rooms } = await supabase.from('room_types').select('total_rooms');
        const totalRooms = (rooms || []).reduce((s, r) => s + (r.total_rooms || 0), 0);
        const availableNights = totalRooms * 30;

        const totalRev = (reservations || []).reduce((s, r) => s + Number(r.total_price || 0), 0);
        const roomNights = (reservations || []).reduce((s, r) => {
            if (!r.check_in || !r.check_out) return s;
            const days = Math.max(1, Math.ceil((new Date(r.check_out) - new Date(r.check_in)) / 86400000));
            return s + days;
        }, 0);

        const occupancy = availableNights > 0 ? (roomNights / availableNights * 100) : 0;
        const adr = roomNights > 0 ? (totalRev / roomNights) : 0;
        const revpar = availableNights > 0 ? (totalRev / availableNights) : 0;

        return { occupancy: occupancy.toFixed(1), adr, revpar, totalRev, roomNights, totalRooms };
    } catch (e) { console.error(e); return { occupancy: '0.0', adr: 0, revpar: 0, totalRev: 0, roomNights: 0, totalRooms: 0 }; }
}

// ===== TEAMS / STAFF =====
export async function fetchStaff() {
    try {
        const { data } = await supabase.from('staff').select('*, hotels(name)').order('created_at', { ascending: false });
        return data || [];
    } catch (e) { console.error(e); return []; }
}

export async function createStaff({ name, email, phone, role, hotel_id }) {
    const { data, error } = await supabase.from('staff').insert({
        name: name.trim(),
        email: email?.trim() || null,
        phone: phone?.trim() || null,
        role: role || 'staff',
        hotel_id: hotel_id || null
    }).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function deleteStaff(id) {
    const { error } = await supabase.from('staff').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
}

// ===== REPORTS =====
export async function fetchFinancialReport({ startDate, endDate, hotelId } = {}) {
    try {
        let q = supabase.from('reservations')
            .select('*, hotels(name), channels(name), room_types(name)')
            .order('created_at', { ascending: false });
        if (startDate) q = q.gte('check_in', startDate);
        if (endDate) q = q.lte('check_in', endDate);
        if (hotelId) q = q.eq('hotel_id', hotelId);
        const { data, error } = await q;
        if (error) throw error;
        return data || [];
    } catch (e) { console.error(e); return []; }
}

// ===== SETTINGS =====
export async function updateCommission(pct) {
    const org = await getDefaultOrganization();
    if (!org) throw new Error('Organisasi pusat tidak ditemukan.');
    const { error } = await supabase.from('organizations')
        .update({ commission_percentage: Number(pct) }).eq('id', org.id);
    if (error) throw new Error(error.message);
}

export async function fetchChannels() {
    try {
        const { data } = await supabase.from('channels').select('*').order('name');
        return data || [];
    } catch (e) { console.error(e); return []; }
}

export async function toggleChannel(id, active) {
    const { error } = await supabase.from('channels').update({ is_active: active }).eq('id', id);
    if (error) throw new Error(error.message);
}

// ===== REALTIME =====
export function subscribeToReservations(cb) {
    try {
        return supabase.channel('res-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, cb).subscribe();
    } catch (e) { console.warn(e); }
}

export function subscribeToHotels(cb) {
    try {
        return supabase.channel('hot-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'hotels' }, cb).subscribe();
    } catch (e) { console.warn(e); }
}
