// config.js
// Ganti dengan URL dan Anon Key dari project Supabase Anda (Settings -> API)
const SUPABASE_URL = "https://rbgacmoasekoiqbzlfwr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_H6rc9It9C5gqeSAocJdKug_k0izZv5X";

// Inisialisasi Supabase Client
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
