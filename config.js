// config.js
// Konfigurasi publik untuk frontend
const CONFIG = {
  SUPABASE_URL: 'https://deaudlnrvzsvdescmurm.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_1HjQl2aFsdTEGiqSODhc5A_f2kSy-_e', // Kunci ini aman untuk publik
};

// Ekspos ke window agar bisa diakses dari index.html
window.APP_CONFIG = CONFIG;
