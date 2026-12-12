// PERBAIKAN: gunakan esm.sh yang lebih stabil untuk module import
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

// PERBAIKAN: export config agar app.js bisa pakai
export { SUPABASE_URL, SUPABASE_ANON_KEY };

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function fetchDashboardData() {
    try {
        const { count: hotelCount } = await supabase.from('hotels').select('*', { count: 'exact', head: true });
        const { data: reservations } = await supabase.from('reservations').select('total_price');
        const totalBookings = reservations?.length || 0;
        const totalRevenue = (reservations || []).reduce((s, r) => s + Number(r.total_price || 0), 0);
        return { hotelCount: hotelCount || 0, totalBookings, totalRevenue };
    } catch (e) { console.error('fetchDashboardData:', e); return { hotelCount: 0, totalBookings: 0, totalRevenue: 0 }; }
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
    } catch (e) { console.error('fetchMonthlyRevenue:', e); }
    return result;
}

export async function fetchUnpaidCommissions(limit = 3) {
    try {
        let q = supabase.from('reservations')
            .select('id, guest_name, commission_amount, created_at, hotels (name)')
            .eq('payment_status', 'UNPAID')
            .order('created_at', { ascending: false });
        if (limit) q = q.limit(limit);
        const { data, error } = await q;
        if (error) throw error;
        return data || [];
    } catch (e) { console.error('fetchUnpaid:', e); return []; }
}

export async function countUnpaidCommissions() {
    try {
        const { count } = await supabase.from('reservations')
            .select('*', { count: 'exact', head: true })
            .eq('payment_status', 'UNPAID');
        return count || 0;
    } catch (e) { return 0; }
}

export async function fetchRecentActivity() {
    try {
        const { data } = await supabase.from('reservations')
            .select('id, guest_name, created_at, status, room_types (name)')
            .order('created_at', { ascending: false }).limit(3);
        return data || [];
    } catch (e) { console.error('fetchRecentActivity:', e); return []; }
}

export async function fetchHotels() {
    try {
        const { data } = await supabase.from('hotels').select('*').order('created_at', { ascending: false });
        return data || [];
    } catch (e) { console.error('fetchHotels:', e); return []; }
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
            .insert({ name: 'FREEDOM-MULTI Central', commission_percentage: 10 })
            .select().single();
        if (error) throw new Error('Gagal membuat organisasi: ' + error.message);
        org = newOrg;
    }
    if (!org) throw new Error('Organisasi pusat tidak ditemukan.');
    const { data, error } = await supabase.from('hotels')
        .insert({
            name: name.trim(),
            owner_phone: owner_phone?.trim() || null,
            address: address?.trim() || null,
            organization_id: org.id
        }).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export function subscribeToReservations(cb) {
    try {
        return supabase.channel('res-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, cb)
            .subscribe();
    } catch (e) { console.warn('Realtime reservations error:', e); }
}

export function subscribeToHotels(cb) {
    try {
        return supabase.channel('hot-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'hotels' }, cb)
            .subscribe();
    } catch (e) { console.warn('Realtime hotels error:', e); }
}
