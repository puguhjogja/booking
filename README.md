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
js/embed.js               skrip embed booking engine untuk website hotel (popup / tertanam)
js/pdf.js                 pembuat PDF mini (tanpa library), nota thermal 58 mm & A5, laporan PDF/CSV/cetak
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

## Error "DB is not defined"
Artinya `js/db.js` tidak termuat atau gagal dijalankan sebelum `js/app.js` berjalan. Penyebab umum:
1. Hanya `index.html` yang diunggah/dibuka (folder `js/` dan `css/` tidak ikut) — termasuk saat dibuka dari pratinjau zip atau penampil HTML online.
2. File `js/*.js` bercampur versi lama dan baru (cache) — tekan **Ctrl+F5** dan pastikan `config.js`, `db.js`, `app.js` berasal dari zip yang sama.
3. `js/config.js` salah ketik (tanda kutip/koma kurang) sehingga `db.js` ikut gagal.

**Solusi tercepat:** buka **`index-standalone.html`** (semua CSS & JS sudah di dalam satu file) dan **`booking-standalone.html`** untuk booking engine. Keduanya bisa dipakai tanpa folder lain. Versi standalone dibuat dari file di folder `js/` — jika Anda mengubah `config.js`, ubah juga blok `CONFIG` di dalam kedua file standalone.

## Error "Unregistered API key" / "Invalid API key"
Supabase menolak kunci di `js/config.js`. Aplikasi kini memeriksa isian sebelum menghubungi Supabase dan menjelaskan masalahnya. Langkah memperbaiki:
1. Buka Supabase → **Project Settings → API**.
2. Salin **Project URL** (`https://xxxx.supabase.co`, tanpa `/rest/v1`) ke `SUPABASE_URL`.
3. Salin key **anon public** (diawali `eyJ…`, atau *publishable key* `sb_publishable_…`) ke `SUPABASE_ANON_KEY`. Satu baris, tanpa spasi, utuh sampai akhir.
4. URL dan key harus dari **project yang sama**. **Jangan** memakai `service_role` / secret key di frontend.
5. Jika memakai file standalone, ubah blok `CONFIG` di dalam `index-standalone.html` dan `booking-standalone.html` juga. Lalu muat ulang dengan Ctrl+F5.


## Uang sewa, komisi pusat, nota, dan laporan
**Model (sesuai ketentuan):**
- **Uang sewa** = **harga asli per kamar** milik tiap hotel (per tipe kamar, kolom *Harga asli*). Pusat membayarkannya ke hotel untuk setiap **malam terjual** — ini uang yang diterima hotel. Paket tambahan (mis. sarapan) diteruskan penuh ke hotel.
- **Komisi pusat** = pendapatan jasa pusat karena menyewakan kamar hotel lewat aplikasi ini dan OTA = **persen komisi × uang yang diterima hotel**. **Persen ditentukan dan diedit manual oleh admin pusat untuk setiap hotel**: langsung di kartu hotel (*Pusat Grup → Hotel*, kolom *Komisi pusat*; simpan otomatis saat angka diubah) atau lewat *Ubah & fitur*.
- **Dasar komisi** (per hotel, bawaan = uang sewa):
  - *Uang yang diterima hotel (uang sewa)*: komisi = % × (harga asli × malam terjual). Contoh 20%: sewa Rp42.170.000 → komisi Rp8.434.000.
  - *Penjualan (uang dari tamu / OTA)*: komisi = % × total penjualan. Pilih ini bila komisi harus dihitung dari harga yang dibayar tamu.
- Persen komisi juga dipakai menurunkan **harga jual** dari harga asli (dasar *sewa*: asli × (1 + %); dasar *penjualan*: asli ÷ (1 − %)). Perubahan persen tidak mengubah harga jual yang sudah ada kecuali Anda menekan *Hitung ulang harga jual* (Pengaturan → Tipe kamar).
- Nota yang sudah terbit menyimpan persen & komisi saat dibayar, sehingga tidak berubah bila persen diedit kemudian. Tagihan yang belum dibayar dan laporan memakai persen terbaru. Penjualan dihitung sebelum potongan OTA.

**Langkah penggunaan**
1. *Pusat Grup → Hotel → Ubah*: isi **persen komisi**, cara hitung, jatuh tempo bayar (tanggal 1–28), bulan mulai ditagih, serta nama & **WhatsApp penanggung jawab**.
2. *Pengaturan → Tipe kamar → Ubah/+ Tipe*: isi **Harga asli** (hanya admin pusat yang bisa mengubahnya; ditegakkan di database). Harga jual dapat dihitung otomatis; tombol **Hitung ulang harga jual** memperbarui semua tipe setelah persen komisi diubah. Tipe tanpa harga asli diturunkan dari harga jual & komisi hotel.
3. Tab **Sewa & Nota**: uang sewa per hotel per bulan (malam terjual, penjualan, uang sewa, komisi pusat). Klik **Bayar** → pilih metode, isi referensi → **nota terbit** (`NSW-YYMM-xxxxx`). Nominal dihitung ulang oleh database saat disimpan, nota tidak bisa diubah, satu bulan hanya bisa dibayar sekali, dan bulan berjalan baru bisa dibayar setelah berakhir.
4. **Nota**: cetak thermal 58 mm (32 kolom), PDF 58 mm, PDF A5. Berisi malam terjual, **rincian harga asli per tipe kamar**, total uang sewa, terbilang, dan cap TERBAYAR. Komisi pusat tidak dicetak di nota hotel.
5. **WhatsApp**: tombol *WhatsApp ke …* membuka chat ke nomor penanggung jawab dengan pesan siap kirim dan mengunduh PDF-nya (lampirkan lewat ikon klip). Di HP, *Bagikan PDF…* langsung melampirkan file lewat menu bagikan. Pengiriman otomatis penuh butuh WhatsApp Business API (akun Meta + token), tidak termasuk paket ini.
6. **Notifikasi**: banner + angka di lonceng bila ada uang sewa belum dibayar (merah = lewat jatuh tempo). Admin pusat melihat semua hotel; owner/manager hanya hotelnya (Pengaturan → Uang sewa dari pusat) tanpa kolom penjualan/komisi; front desk tidak melihatnya.
7. **Laporan pusat** (tab *Laporan*): harian / bulanan / tahunan, rentang bebas, semua hotel atau satu hotel — **penjualan kamar, uang sewa ke hotel, dan komisi pusat (persen × uang yang diterima hotel)**, plus rincian per hotel. **Unduh PDF**, **Unduh CSV** (UTF-8, siap Excel), dan **Cetak**.

**Upgrade database:** jalankan ulang `supabase/schema.sql` (aman diulang). Menambah `commission_percent`, `commission_base`, `rent_due_day`, `rent_start`, `pic_name`, `pic_phone` pada `hotels`, `owner_price` pada `room_types`, tabel `rent_payments`, dan fungsi `rent_ledger`, `pay_rent`, `revenue_report`. Kolom `rent_percent` (v6) dan `commission_mode` (v7) dari model lama dihapus. Hanya admin pusat yang bisa mencatat pembayaran dan mengubah harga asli; owner/manager hanya membaca nota hotelnya.

## Tampilan & perangkat
Desain mengikuti referensi dashboard kaca *Astra Enterprise*: sidebar kiri, kartu statistik dengan mini-grafik dan donat, grafik garis dua seri dengan penanda nilai puncak, daftar jatuh tempo berpenanda warna, aktivitas terbaru, dan daftar hotel. Halaman **Pusat Grup** memakai susunan yang sama. Responsif: desktop (sidebar), tablet dan HP (menu bawah yang bisa digeser, kartu bertumpuk, tabel bisa digeser, grafik menyesuaikan lebar layar). Booking engine juga responsif.

## Kode embed untuk website hotel
Buka **Pengaturan → Booking engine langsung → Kode embed** (admin pusat juga dari *Pusat Grup → Hotel → Kode embed*). Isi **alamat situs aplikasi** (tempat `booking.html` dan folder `js/` di-hosting, mis. GitHub Pages) dan warna aksen bila perlu; kode otomatis menyesuaikan lalu tinggal **Salin**. Pilihan:
1. **Tombol popup melayang** — satu baris `<script … data-mode="float">` sebelum `</body>`; tombol “Pesan Sekarang” muncul di pojok kanan bawah.
2. **Tombol popup di tempat tertentu** — `data-mode="button"` (teks via `data-label`).
3. **Formulir tertanam** — `<div data-freedom-booking data-hotel="kode"></div>` + skrip; tinggi menyesuaikan otomatis.
4. **iframe biasa** — untuk website builder yang hanya menerima iframe (`booking.html?h=kode&embed=1`).
5. **Tautan langsung** — `booking.html?h=kode`.

Opsi: `data-accent="#0f766e"` (warna), `data-hero="0"` (sembunyikan header hero), `data-src` (alamat booking.html bila berbeda). API: `FreedomBooking.open('kode')`.
Semua cara memakai **stok yang sama dengan OTA** (satu sumber data), **bebas komisi OTA**, dan **overbooking dicegah database**; sudah responsif (HP, tablet, desktop). Hotel yang nonaktif atau fitur booking engine-nya dimatikan pusat otomatis menolak pemesanan. Embed hanya berfungsi bila file sudah di-hosting (bukan dibuka dari komputer lokal) dan `js/config.js` berisi URL & anon key Supabase.
