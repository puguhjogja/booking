import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function fetchDashboardData() {
    try {
        const { count: hotelCount } = await supabase.from('hotels').select('*', { count: 'exact', head: true });
        const { data: reservations } = await supabase.from('reservations').select('total_price');
        const totalBookings = reservations?.length || 0;
        const totalRevenue = (reservations || []).reduce((s, r) => s + Number(r.total_price || 0), 0);
        return { hotelCount: hotelCount || 0, totalBookings, totalRevenue };
    } catch (error) {
        console.error("fetchDashboardData:", error);
        return { hotelCount: 0, totalBookings: 0, totalRevenue: 0 };
    }
}

export async function fetchMonthlyRevenue() {
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const now = new Date();
    const result = [];
    const { data } = await supabase.from('reservations').select('total_price, check_in');
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const total = (data || []).filter(r => {
            const rd = new Date(r.check_in);
            return rd.getMonth() === d.getMonth() && rd.getFullYear() === d.getFullYear();
        }).reduce((s, r) => s + Number(r.total_price || 0), 0);
        result.push({ label: months[d.getMonth()], value: Number((total / 1000000).toFixed(1)) });
    }
    return result;
}

export async function fetchUnpaidCommissions(limit = 3) {
    let q = supabase.from('reservations')
        .select('id, guest_name, commission_amount, created_at, hotels (name)')
        .eq('payment_status', 'UNPAID')
        .order('created_at', { ascending: false });
    if (limit) q = q.limit(limit);
    const { data, error } = await q;
    if (error) { console.error(error); return []; }
    return data || [];
}

export async function countUnpaidCommissions() {
    const { count } = await supabase.from('reservations')
        .select('*', { count: 'exact', head: true })
        .eq('payment_status', 'UNPAID');
    return count || 0;
}

export async function fetchRecentActivity() {
    const { data, error } = await supabase
        .from('reservations')
        .select('id, guest_name, created_at, status, room_types (name)')
        .order('created_at', { ascending: false }).limit(3);
    if (error) { console.error(error); return []; }
    return data || [];
}

export async function fetchHotels() {
    const { data, error } = await supabase.from('hotels')
        .select('*').order('created_at', { ascending: false });
    if (error) { console.error(error); return []; }
    return data || [];
}

export async function getDefaultOrganization() {
    const { data, error } = await supabase.from('organizations').select('*').limit(1);
    if (error || !data || data.length === 0) return null;
    return data[0];
}

export async function createHotel({ name, owner_phone, address }) {
    // Ambil organization default
    let org = await getDefaultOrganization();
    if (!org) {
        // Buat jika belum ada
        const { data: newOrg } = await supabase.from('organizations')
            .insert({ name: 'FREEDOM-MULTI Central', commission_percentage: 10 })
            .select().single();
        org = newOrg;
    }
    if (!org) throw new Error('Gagal menyiapkan organisasi pusat.');

    const { data, error } = await supabase.from('hotels')
        .insert({
            name: name.trim(),
            owner_phone: owner_phone?.trim() || null,
            address: address?.trim() || null,
            organization_id: org.id
        }).select().single();

    if (error) throw error;
    return data;
}

// Realtime subscription
export function subscribeToReservations(callback) {
    return supabase.channel('reservations-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, callback)
        .subscribe();
}

export function subscribeToHotels(callback) {
    return supabase.channel('hotels-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'hotels' }, callback)
        .subscribe();
}
