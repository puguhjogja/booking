// db.js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Fungsi Ambil Data Dashboard
export async function fetchDashboardData() {
    try {
        // 1. Ambil Total Hotel
        const { count: hotelCount } = await supabase
            .from('hotels')
            .select('*', { count: 'exact', head: true });

        // 2. Ambil Total Booking & Revenue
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

// Fungsi Ambil Komisi Belum Dibayar
export async function fetchUnpaidCommissions() {
    const { data, error } = await supabase
        .from('reservations')
        .select(`
            id, guest_name, commission_amount, created_at,
            hotels (name)
        `)
        .eq('payment_status', 'UNPAID')
        .limit(3);

    if (error) {
        console.error(error);
        return [];
    }
    return data;
}

// Fungsi Ambil Aktivitas Terbaru
export async function fetchRecentActivity() {
    const { data, error } = await supabase
        .from('reservations')
        .select(`
            id, guest_name, created_at, status,
            room_types (name)
        `)
        .order('created_at', { ascending: false })
        .limit(3);

    if (error) {
        console.error(error);
        return [];
    }
    return data;
}
