# FREEDOM — PMS Multi Hotel + Channel Manager

Frontend statis (GitHub Pages) + backend Supabase. Tanpa build step.
Satu aplikasi untuk **banyak hotel**, dikelola **terpusat** oleh admin pusat, dengan **data terisolasi per hotel**.
Semua fitur FREEDOM asli dipertahankan (dashboard, kalender, reservasi/front desk, folio/POS, housekeeping, channel manager, laporan, booking engine).

## Model pengelolaan (central)
| Peran | Akses |
|---|---|
| **Admin Pusat** (`central_admins`) | Semua hotel: buat/ubah hotel, nyalakan-matikan fitur per hotel, kelola staf, ikhtisar grup, ganti hotel aktif |
| **Owner / Manager** | Hanya hotel yang ditugaskan: semua menu + pengaturan tipe kamar, kamar, tarif, kanal |
| **Front Desk** | Dashboard, kalender, reservasi, housekeeping (tanpa tarif/kanal/laporan/pengaturan) |
| **Housekeeping** | Housekeeping & maintenance saja |

**Fitur: all** — setiap hotel baru otomatis memiliki seluruh fitur (dashboard, kalender, reservasi, folio, housekeeping, channel manager, laporan, booking engine). Pusat dapat mematikan fitur tertentu per hotel di *Pusat Grup → Hotel → Ubah & fitur*.

## Cara data diisolasi
- Semua tabel punya `hotel_id`; **RLS** hanya mengizinkan anggota hotel itu (atau admin pusat).
- Trigger `enforce_same_hotel` menolak relasi lintas hotel (mis. reservasi yang menunjuk kamar hotel lain) dan `hotel_id` tidak bisa dipindah.
- Nomor kamar, kode rate plan, dan kode kanal unik **per hotel** (hotel berbeda boleh sama-sama punya kamar 101 / kanal `traveloka`).
- `book_room` menurunkan hotel dari tipe kamar, mengunci per tipe kamar, dan menolak pemesanan kanal oleh pihak yang bukan staf hotel itu.
- Tipe kamar, tarif, kanal & mapping hanya bisa diubah owner/manager/pusat (RLS, bukan sekadar menu).
- Webhook OTA & push sinkron memakai secret / endpoint **per hotel & per kanal**; push butuh login staf hotel itu.
- Catatan: peran Front Desk masih bisa memperbarui kolom kamar lain (mis. nomor) lewat API langsung; yang dikunci ketat di database adalah tambah/hapus kamar dan seluruh konfigurasi tarif/kanal.

## Struktur
```
index.html                aplikasi staf (Pusat Grup, dashboard, kalender, reservasi, housekeeping, channel, laporan, pengaturan)
booking.html              booking engine publik: booking.html?h=<kode-hotel>  (tanpa ?h= -> daftar hotel grup)
css/style.css             tema glass, responsif
js/config.js              URL & anon key Supabase, nama grup
js/db.js                  lapisan data: Supabase atau Mode Demo (3 hotel contoh di localStorage)
js/app.js                 seluruh UI
supabase/schema.sql       skema v2: hotel, anggota, RLS per hotel, anti-overbooking, RPC (instal baru ATAU upgrade v1)
supabase/functions/channel-sync/    push stok/tarif ke OTA + webhook reservasi masuk (per hotel)
supabase/functions/central-admin/   membuat akun staf baru (khusus admin pusat)
```

## Cara pakai
1. **Coba dulu**: klik dua kali `index.html` — Mode Demo dengan 3 hotel (Jogja, Semarang, Bali) dan Anda sebagai admin pusat. Ganti hotel lewat pilihan di bagian atas; data tiap hotel terpisah.
2. **Supabase**: buat project → SQL Editor → jalankan `supabase/schema.sql`.
   - *Upgrade dari FREEDOM v1*: jalankan file yang sama. Data lama otomatis masuk ke hotel bawaan **"Hotel Utama"** (kode `hotel-utama`); ubah namanya di Pusat Grup.
3. Authentication → Users → *Add user* untuk akun admin pusat, lalu di SQL Editor:
   ```sql
   insert into central_admins(user_id) select id from auth.users where email = 'admin@contoh.com';
   ```
4. Isi `js/config.js` (Project URL, anon key, nama grup).
5. Masuk → **Pusat Grup → Hotel → + Tambah hotel** (rate plan RO/BB & kanal OTA bawaan dibuat otomatis). Lalu buka hotelnya → **Pengaturan → Tipe kamar & kamar** untuk mengisi kamar.
6. **Pusat Grup → Pengguna**: tugaskan staf ke hotel. Isi kata sandi untuk membuat akun baru (butuh function `central-admin`); kosongkan jika akun sudah ada.
7. **GitHub Pages**: push repo → Settings → Pages → branch `main`, folder `/`.
8. **Edge functions**:
   ```
   supabase functions deploy channel-sync
   supabase functions deploy central-admin
   # secret per HOTEL dan per KANAL (kode huruf besar, selain A-Z0-9 menjadi "_"):
   supabase secrets set OTA_JOGJA_TRAVELOKA_KEY=... WEBHOOK_SECRET_JOGJA_TRAVELOKA=...
   ```
   Webhook masuk dari OTA: `POST https://<project>.functions.supabase.co/channel-sync?hotel=<kode-hotel>&channel=<kode-kanal>` dengan header `x-webhook-secret`.
   > Perubahan dari v1: parameter `hotel` wajib, dan nama secret kini memuat kode hotel (`WEBHOOK_SECRET_<HOTEL>_<KANAL>`, `OTA_<HOTEL>_<KANAL>_KEY`). Secret lama tanpa kode hotel tidak lagi dipakai, agar satu secret tidak bisa menembus hotel lain.

## Booking engine per hotel
`booking.html?h=jogja` — hanya menampilkan kamar, tarif, dan stok hotel itu. Hotel yang dinonaktifkan, atau yang fitur *booking engine*-nya dimatikan pusat, tidak muncul dan menolak pemesanan (dicek di database). Tanpa `?h=`, pengunjung melihat daftar hotel grup.

## Cara overbooking dicegah
- Semua pemesanan (OTA, direct, front desk) lewat `book_room`, yang mengunci per tipe kamar lalu memilih kamar kosong atau menolak.
- Lapis kedua: *exclusion constraint* `no_overlap` — database menolak dua reservasi aktif yang tumpang tindih pada kamar yang sama.
- Setiap perubahan stok memicu push ke kanal lain milik hotel yang sama (pooled inventory per hotel).

## Penting: koneksi OTA
Koneksi langsung ke Traveloka, Tiket.com, Agoda dan Booking.com butuh akses partner/API dari masing-masing OTA (atau provider seperti SiteMinder/RateGain). `channel-sync` memakai *adapter*: yang bawaan mengirim JSON ternormalisasi ke endpoint kanal; ganti dengan format resmi OTA di objek `registry`. Kanal baru cukup ditambah lewat menu **Channel → Tambah OTA baru** di hotel yang bersangkutan.

## Jika halaman tampak kosong
- `index.html` kini selalu menampilkan "Memuat FREEDOM…" dan, bila gagal, **pesan penyebabnya** (bukan layar kosong).
- Pesan *"File aplikasi tidak ditemukan"* → folder `css/` dan `js/` belum ikut diunggah. Unggah seluruh isi zip dengan struktur yang sama.
- Pesan *"Gagal memuat supabase-js"* → perangkat tidak bisa mengakses internet/CDN, atau `js/config.js` terisi tetapi belum dipakai di jaringan yang benar. Kosongkan `config.js` untuk Mode Demo.
- Pesan *"Gagal memuat data"* di Mode Supabase → pastikan `supabase/schema.sql` (v2) sudah dijalankan dan akun sudah ditugaskan ke hotel / dijadikan admin pusat.
