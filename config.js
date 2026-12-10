// config.js
// Pastikan script Supabase CDN dimuat SEBELUM file ini di index.html

const SUPABASE_URL = "https://zmiozzjzycwbjwirbhzd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_jRpmR_Vze5hPjyarmssEPw_hWEvW7zb";

if (!SUPABASE_URL.includes("supabase.co")) {
    console.error("⚠️ Peringatan: URL Supabase belum dikonfigurasi di config.js");
}

// Gunakan window.supabase dari CDN
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
