// Isi dua nilai ini dari Supabase > Project Settings > API.
// Anon key aman dipublikasikan di GitHub karena data dilindungi RLS (lihat supabase/schema.sql):
// setiap staf hanya bisa membaca/menulis data hotel yang ditugaskan kepadanya.
// Jika dikosongkan, FREEDOM berjalan dalam MODE DEMO (3 hotel contoh, data tersimpan di browser).
const CONFIG = {
  SUPABASE_URL: 'https://otgphcaihhplitporoby.supabase.co',
  SUPABASE_ANON_KEY: 'sb_secret_TJV9m8sDRC2_K0dd2FNiog_qZ9fod3H',
  GROUP_NAME: 'FREEDOM Hotel Group',
};
