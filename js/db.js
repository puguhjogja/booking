// db.js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ... (fungsi fetchDashboardData, fetchUnpaidCommissions, fetchRecentActivity tetap sama) ...

export async function fetchDashboardData() {
    try {
        const { count: hotelCount, error: hError } = await supabase
            .from('hotels')
            .select('*', { count: 'exact', head: true });
        if (hError) throw hError;

        const { data: reservations, error: resError } = await supabase
            .from('reservations')
            .select('total_price');
        if (resError) throw resError;

        const totalBookings = reservations.length;
        const totalRevenue = reservations.reduce((sum, r) => sum + Number(r.total_price || 0), 0);

        return { hotelCount: hotelCount || 0, totalBookings, totalRevenue };
    } catch (error) {
        console.error("Error fetching dashboard data:", error);
        return { hotelCount: 0, totalBookings: 0, totalRevenue: 0 };
    }
}

export async function fetchUnpaidCommissions() {
    const { data, error } = await supabase
        .from('reservations')
        .select(`
            id, guest_name, commission_amount, created_at,
            hotels (name)
        `)
        .eq('payment_status', 'UNPAID')
        .limit(3);

    if (error) { console.error(error); return []; }
    return data || [];
}

export async function fetchRecentActivity() {
    const { data, error } = await supabase
        .from('reservations')
        .select(`
            id, guest_name, created_at, status,
            room_types (name)
        `)
        .order('created_at', { ascending: false })
        .limit(3);

    if (error) { console.error(error); return []; }
    return data || [];
}

// FUNGSI BARU: Mengambil daftar hotel
export async function fetchHotels() {
    const { data, error } = await supabase
        .from('hotels')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) { console.error("Error fetching hotels:", error); return []; }
    return data || [];
}
