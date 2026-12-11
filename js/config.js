// Isi dua nilai ini dari Supabase > Project Settings > API.
// Anon key aman dipublikasikan di GitHub karena data dilindungi RLS (lihat supabase/schema.sql):
// setiap staf hanya bisa membaca/menulis data hotel yang ditugaskan kepadanya.
// Jika dikosongkan, FREEDOM berjalan dalam MODE DEMO (3 hotel contoh, data tersimpan di browser).
const CONFIG = {
  SUPABASE_URL: 'https://ycpkfomswnrjmsrtdltm.supabase.co',
  SUPABASE_ANON_KEY: 'curl -L -X POST 'https://ycpkfomswnrjmsrtdltm.supabase.co/functions/v1/swift-worker' \
  -H 'Authorization: Bearer SUPABASE_PUBLISHABLE_KEY' \
  -H 'apikey: SUPABASE_PUBLISHABLE_KEY' \
  -H 'Content-Type: application/json' \
  --data '{"name":"Functions"}'',
  GROUP_NAME: 'FREEDOM Hotel Group',
};
