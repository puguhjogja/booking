// ============= BOOT LOGGER =============
const LOG = (msg, data) => console.log(`%c[BOOT] ${msg}`, 'color:#6366f1;font-weight:bold', data || '');

// Cek protocol SEBELUM apapun
if (location.protocol === 'file:') {
    document.body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;background:#e0eafc;font-family:sans-serif;">
            <div style="max-width:600px;background:white;padding:40px;border-radius:20px;box-shadow:0 10px 40px rgba(0,0,0,0.15);">
                <h2 style="color:#ef4444;margin-bottom:20px;">⚠️ Anda membuka file langsung (file://)</h2>
                <p style="margin-bottom:15px;">Aplikasi ini menggunakan <b>ES Modules</b> yang <b>diblokir browser</b> jika dibuka via <code style="background:#f3f4f6;padding:2px 6px;border-radius:4px;">file://</code>.</p>
                <p style="margin-bottom:15px;"><b>Solusi cepat (pilih salah satu):</b></p>
                <ol style="text-align:left;padding-left:25px;line-height:2;">
                    <li><b>VS Code</b> → install ekstensi <b>Live Server</b> → klik kanan <code>index.html</code> → <b>Open with Live Server</b></li>
                    <li><b>Python</b>: buka terminal di folder project → jalankan <code>python -m http.server 8000</code> → buka <code>http://localhost:8000</code></li>
                    <li><b>Node.js</b>: jalankan <code>npx serve</code> di folder project → buka URL yang muncul</li>
                    <li><b>Deploy</b> ke GitHub Pages / Vercel / Netlify</li>
                </ol>
            </div>
        </div>`;
    throw new Error('Cannot run ES Modules on file:// protocol');
}

// ============= WATCHDOG =============
// Ubah logika: watchdog hanya muncul jika benar-benar gagal,
// dan tidak muncul saat config belum diisi
let watchdogActive = true;
setTimeout(() => {
    if (watchdogActive && !window.__APP_INITIALIZED__) {
        document.body.insertAdjacentHTML('beforeend', `
            <div id="watchdog-box" style="position:fixed;bottom:0;left:0;right:0;background:#ef4444;color:#fff;padding:16px;z-index:99999;font-family:monospace;font-size:13px;box-shadow:0 -4px 20px rgba(0,0,0,0.2);">
                <b>⚠️ Aplikasi gagal inisialisasi setelah 6 detik.</b><br>
                Buka DevTools (F12) → tab Console → cari tulisan merah.<br>
                Kirim screenshot console ke developer.
            </div>
        `);
        LOG('WATCHDOG TRIGGERED - boot() tidak selesai dalam 6 detik');
    }
}, 6000);

// ============= INIT SYNC (dijalankan lebih awal) =============
async function initApp() {
    LOG('Starting boot sequence...');
    
    // 🔥 FIX: Set flag SEBELUM network call, karena JS sudah pasti jalan di sini
    window.__APP_INITIALIZED__ = true;
    watchdogActive = false;  // Matikan watchdog sejak dini

    // Import dengan try-catch agar error jelas
    let dbModule;
    try {
        LOG('Importing db.js module...');
        dbModule = await import('./db.js');
        LOG('✅ db.js imported successfully');
    } catch (err) {
        LOG('❌ GAGAL import db.js:', err);
        document.body.innerHTML = `
            <div style="padding:40px;font-family:sans-serif;max-width:700px;margin:0 auto;">
                <h2 style="color:#ef4444;">Gagal memuat modul database</h2>
                <p style="margin:15px 0;">Kemungkinan penyebab:</p>
                <ul style="line-height:1.8;">
                    <li>CDN Supabase tidak bisa diakses (cek koneksi internet)</li>
                    <li>File <code>js/db.js</code> tidak ada</li>
                    <li>Syntax error di <code>db.js</code> atau <code>config.js</code></li>
                </ul>
                <pre style="background:#f3f4f6;padding:15px;border-radius:8px;overflow:auto;font-size:12px;">${err.message}\n\n${err.stack || ''}</pre>
            </div>`;
        return;
    }

    const {
        SUPABASE_URL, SUPABASE_ANON_KEY,
        fetchDashboardData, fetchMonthlyRevenue,
        fetchUnpaidCommissions, countUnpaidCommissions, fetchRecentActivity,
        fetchHotels, createHotel,
        subscribeToReservations, subscribeToHotels
    } = dbModule;

        // ============= CEK CONFIG (LEBIH CERDAS + DIAGNOSTIK) =============
    LOG('📋 Config yang terbaca:', {
        url: SUPABASE_URL,
        url_tipe: typeof SUPABASE_URL,
        url_panjang: SUPABASE_URL?.length,
        url_diawali_https: SUPABASE_URL?.startsWith('https://'),
        key_tipe: typeof SUPABASE_ANON_KEY,
        key_panjang: SUPABASE_ANON_KEY?.length,
        key_prefix: SUPABASE_ANON_KEY?.substring(0, 25) + '...'
    });

    // Validasi LENIENT — hanya tolak jika benar-benar placeholder/kosong
    const urlBad = !SUPABASE_URL 
        || typeof SUPABASE_URL !== 'string'
        || SUPABASE_URL.trim() === ''
        || SUPABASE_URL.includes('PROJECT-ID-ANDA')
        || SUPABASE_URL.includes('xxxxx')
        || !SUPABASE_URL.startsWith('http');
    
    const keyBad = !SUPABASE_ANON_KEY
        || typeof SUPABASE_ANON_KEY !== 'string'
        || SUPABASE_ANON_KEY.trim() === ''
        || SUPABASE_ANON_KEY.startsWith('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.....')
        || SUPABASE_ANON_KEY.length < 20;  // ← diturunkan dari 50 ke 20

    if (urlBad || keyBad) {
        LOG('❌ Config invalid. Alasan:');
        if (urlBad) LOG('   → SUPABASE_URL bermasalah. Nilai saat ini:', JSON.stringify(SUPABASE_URL));
        if (keyBad) LOG('   → SUPABASE_ANON_KEY bermasalah. Panjang saat ini:', SUPABASE_ANON_KEY?.length, 'Prefix:', SUPABASE_ANON_KEY?.substring(0, 30));
        
        document.body.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;background:#e0eafc;font-family:sans-serif;">
                <div style="max-width:700px;background:white;padding:40px;border-radius:20px;box-shadow:0 10px 40px rgba(0,0,0,0.1);">
                    <h2 style="color:#ef4444;margin-bottom:20px;">⚠️ Setup Diperlukan</h2>
                    
                    <div style="background:#fef2f2;border:1px solid #fecaca;padding:15px;border-radius:8px;margin-bottom:20px;">
                        <b>Nilai yang terbaca dari config.js:</b>
                        <pre style="margin-top:10px;font-size:12px;overflow:auto;white-space:pre-wrap;">SUPABASE_URL = ${JSON.stringify(SUPABASE_URL)}
   → Tipe: ${typeof SUPABASE_URL}, Panjang: ${SUPABASE_URL?.length || 0}

SUPABASE_ANON_KEY = ${SUPABASE_ANON_KEY ? SUPABASE_ANON_KEY.substring(0, 30) + '...' : '(kosong)'}
   → Tipe: ${typeof SUPABASE_ANON_KEY}, Panjang: ${SUPABASE_ANON_KEY?.length || 0}</pre>
                    </div>
                    
                    <p style="margin-bottom:10px;"><b>Masalah yang terdeteksi:</b></p>
                    <ul style="text-align:left;padding-left:25px;margin-bottom:20px;line-height:1.8;color:#dc2626;">
                        ${urlBad ? '<li>SUPABASE_URL tidak valid (kosong, bukan diawali <code>http</code>, atau masih placeholder)</li>' : ''}
                        ${keyBad ? '<li>SUPABASE_ANON_KEY tidak valid (kosong atau terlalu pendek)</li>' : ''}
                    </ul>
                    
                    <p style="margin-bottom:10px;"><b>Perbaiki:</b></p>
                    <ol style="text-align:left;padding-left:25px;line-height:1.9;">
                        <li>Buka <code>js/config.js</code> di editor</li>
                        <li>Pastikan ada kata <code>export</code>: <code>export const SUPABASE_URL = "..."</code></li>
                        <li>Ambil nilai dari <a href="https://supabase.com/dashboard" target="_blank" style="color:#6366f1;">Supabase Dashboard → Settings → API</a></li>
                        <li>Simpan file (Ctrl+S)</li>
                        <li><b>Hard refresh halaman ini</b> (Ctrl+Shift+R) atau buka di Incognito</li>
                    </ol>
                    
                    <p style="margin-top:20px;font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:15px;">
                        💡 <b>Tips:</b> Buka DevTools (F12) → tab Sources → cari <code>config.js</code> → pastikan isi yang dimuat adalah yang terbaru (bukan cache lama).
                    </p>
                </div>
            </div>`;
        return;
    }
    LOG('✅ Config valid');

    // ============= FUNGSI UTILS =============
    const formatRupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
    const formatDate = (s) => !s ? '-' : new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

    function showToast(msg, type = 'success') {
        const c = document.getElementById('toast-container');
        if (!c) return;
        const t = document.createElement('div');
        t.className = `toast ${type}`;
        t.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-circle-exclamation' : 'fa-info-circle'}"></i> ${msg}`;
        c.appendChild(t);
        setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3000);
    }

    function setBtnLoading(btn, loading, text = 'Menyimpan...') {
        if (!btn) return;
        if (loading) { btn.disabled = true; btn.dataset.orig = btn.innerHTML; btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${text}`; }
        else { btn.disabled = false; if (btn.dataset.orig) btn.innerHTML = btn.dataset.orig; }
    }

    // ============= WRAPPER DENGAN TIMEOUT =============
    function withTimeout(promise, ms = 5000, label = 'operation') {
        return Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timeout setelah ${ms}ms`)), ms))
        ]);
    }

    // ============= ROUTER =============
    function navigateTo(target) {
        document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        const menu = document.querySelector(`.menu-item[data-target="${target}"]`);
        const view = document.getElementById(`view-${target}`);
        if (menu) menu.classList.add('active');
        if (view) view.classList.add('active');
        if (target === 'hotels') loadHotels().catch(e => console.error(e));
    }

    function initRouter() {
        document.querySelectorAll('.menu-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const target = item.getAttribute('data-target');
                if (target) navigateTo(target);
            });
        });
        LOG('✅ Router initialized');
    }

    // ============= MODALS =============
    function openModal(id) { const m = document.getElementById(id); if (m) m.classList.add('active'); }
    function closeModal(id) { const m = document.getElementById(id); if (m) m.classList.remove('active'); }

    function initModals() {
        document.querySelectorAll('[data-close]').forEach(btn => {
            btn.addEventListener('click', (e) => { e.preventDefault(); closeModal(btn.getAttribute('data-close')); });
        });
        document.querySelectorAll('.modal').forEach(m => {
            m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('active'); });
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') document.querySelectorAll('.modal.active').forEach(m => m.classList.remove('active'));
        });
        LOG('✅ Modals initialized');
    }

    // ============= CHART =============
    let chartInstance = null;
    async function initChart() {
        const canvas = document.getElementById('revenueChart');
        if (!canvas || typeof Chart === 'undefined') { LOG('⚠️ Chart.js tidak tersedia'); return; }
        try {
            const monthly = await withTimeout(fetchMonthlyRevenue(), 5000, 'fetchMonthlyRevenue');
            const ctx = canvas.getContext('2d');
            const gradient = ctx.createLinearGradient(0, 0, 0, 250);
            gradient.addColorStop(0, 'rgba(99, 102, 241, 0.5)');
            gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');
            if (chartInstance) chartInstance.destroy();
            chartInstance = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: monthly.length ? monthly.map(m => m.label) : ['Jan','Feb','Mar','Apr','May','Jun'],
                    datasets: [{
                        label: 'Revenue (Juta Rp)',
                        data: monthly.length ? monthly.map(m => m.value) : [0,0,0,0,0,0],
                        borderColor: '#6366f1', backgroundColor: gradient,
                        borderWidth: 3, tension: 0.4, fill: true,
                        pointBackgroundColor: '#fff', pointBorderColor: '#6366f1',
                        pointBorderWidth: 2, pointRadius: 4
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { grid: { display: false }, border: { display: false } },
                        y: { grid: { color: 'rgba(0,0,0,0.05)' }, border: { display: false } }
                    }
                }
            });
            LOG('✅ Chart initialized');
        } catch (e) { console.error('Chart error:', e); LOG('❌ Chart error: ' + e.message); }
    }

    // ============= LOAD DASHBOARD =============
    async function loadDashboard() {
        try {
            const stats = await withTimeout(fetchDashboardData(), 5000, 'fetchDashboardData');
            const elHotel = document.getElementById('total-hotels');
            const elBook = document.getElementById('total-bookings');
            const elRev = document.getElementById('total-revenue');
            if (elHotel) elHotel.innerText = stats.hotelCount;
            if (elBook) elBook.innerText = stats.totalBookings;
            if (elRev) elRev.innerText = formatRupiah(stats.totalRevenue);
            LOG('✅ Stats loaded');
        } catch (e) { console.error('Stats error:', e); }

        try {
            const unpaidCount = await withTimeout(countUnpaidCommissions(), 5000, 'countUnpaid');
            const badge = document.getElementById('notif-badge');
            if (badge) {
                if (unpaidCount > 0) { badge.innerText = unpaidCount; badge.classList.remove('hidden'); }
                else badge.classList.add('hidden');
            }
        } catch (e) { console.error('Badge error:', e); }

        try {
            const unpaidList = document.getElementById('unpaid-list');
            const unpaidData = await withTimeout(fetchUnpaidCommissions(3), 5000, 'fetchUnpaid');
            if (unpaidList) {
                if (unpaidData.length === 0) unpaidList.innerHTML = '<p class="text-gray text-center" style="font-size:12px;padding:20px 0;">Tidak ada tagihan 🎉</p>';
                else unpaidList.innerHTML = unpaidData.map(item => `
                    <div class="list-item">
                        <div class="list-icon" style="background:#ef4444;"></div>
                        <div class="list-details">
                            <h4>${item.hotels?.name || 'Unknown Hotel'}</h4>
                            <p>${item.guest_name} • ${formatDate(item.created_at)}</p>
                        </div>
                        <span class="tag red">${formatRupiah(item.commission_amount)}</span>
                    </div>`).join('');
            }
        } catch (e) { console.error('Unpaid error:', e); }

        try {
            const activityList = document.getElementById('recent-activity');
            const activityData = await withTimeout(fetchRecentActivity(), 5000, 'fetchActivity');
            if (activityList) {
                if (activityData.length === 0) activityList.innerHTML = '<p class="text-gray text-center" style="font-size:12px;padding:20px 0;">Belum ada aktivitas</p>';
                else {
                    const colors = ['blue', 'purple', 'orange'];
                    activityList.innerHTML = activityData.map((item, i) => {
                        const diffMins = Math.floor((new Date() - new Date(item.created_at)) / 60000);
                        const timeText = diffMins < 1 ? 'Baru saja' : diffMins < 60 ? `${diffMins} mnt lalu` : `${Math.floor(diffMins/60)} jam lalu`;
                        return `<div class="activity-item">
                            <div class="activity-icon ${colors[i % 3]}"><i class="fa-solid fa-check"></i></div>
                            <p class="activity-text">Booking <b>${item.guest_name}</b> (${item.room_types?.name || 'Room'}).</p>
                            <span class="activity-time">${timeText}</span>
                        </div>`;
                    }).join('');
                }
            }
        } catch (e) { console.error('Activity error:', e); }
    }

    // ============= LOAD HOTELS =============
    async function loadHotels() {
        const tbody = document.getElementById('hotels-table-body');
        if (!tbody) return;
        tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height:20px;margin:10px 0;"></div></td></tr>`;
        try {
            const hotels = await withTimeout(fetchHotels(), 5000, 'fetchHotels');
            if (hotels.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" class="text-center text-gray" style="padding:40px;">Belum ada hotel. Klik "Add Hotel".</td></tr>`;
                return;
            }
            tbody.innerHTML = hotels.map(h => `
                <tr>
                    <td><b>${h.name}</b></td>
                    <td>${h.owner_phone || '-'}</td>
                    <td>${h.address || '-'}</td>
                    <td><span class="tag green">Active</span></td>
                </tr>`).join('');
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color:#ef4444;">Error: ${e.message}</td></tr>`;
        }
    }

    // ============= FORM ADD HOTEL =============
    function initAddHotelForm() {
        const btn = document.getElementById('btn-add-hotel');
        const form = document.getElementById('form-add-hotel');
        if (btn) btn.addEventListener('click', () => { if (form) form.reset(); openModal('modal-add-hotel'); });
        if (form) form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = document.getElementById('btn-submit-hotel');
            setBtnLoading(submitBtn, true);
            try {
                const fd = new FormData(form);
                await withTimeout(createHotel({ name: fd.get('name'), owner_phone: fd.get('owner_phone'), address: fd.get('address') }), 8000, 'createHotel');
                showToast('Hotel berhasil ditambahkan!', 'success');
                closeModal('modal-add-hotel');
                await loadHotels();
                await loadDashboard();
                await initChart();
            } catch (err) {
                showToast('Gagal: ' + err.message, 'error');
            } finally { setBtnLoading(submitBtn, false); }
        });
        LOG('✅ Add hotel form initialized');
    }

    // ============= MODAL UNPAID =============
    async function openUnpaidModal() {
        openModal('modal-unpaid');
        const tbody = document.getElementById('all-unpaid-body');
        if (!tbody) return;
        tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height:20px;margin:10px 0;"></div></td></tr>`;
        try {
            const data = await withTimeout(fetchUnpaidCommissions(null), 5000, 'fetchUnpaidAll');
            if (data.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" class="text-center text-gray" style="padding:30px;">Tidak ada komisi tertunggak 🎉</td></tr>`;
                return;
            }
            tbody.innerHTML = data.map(r => `
                <tr>
                    <td><b>${r.hotels?.name || 'Unknown'}</b></td>
                    <td>${r.guest_name}</td>
                    <td>${formatDate(r.created_at)}</td>
                    <td><span class="tag red">${formatRupiah(r.commission_amount)}</span></td>
                </tr>`).join('');
        } catch (e) { tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color:#ef4444;">${e.message}</td></tr>`; }
    }

    // ============= SEARCH =============
    function initSearch() {
        const input = document.getElementById('global-search');
        if (!input) return;
        input.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase().trim();
            const activeView = document.querySelector('.view.active');
            if (!activeView) return;
            activeView.querySelectorAll('table tbody tr').forEach(r => { r.style.display = r.textContent.toLowerCase().includes(term) ? '' : 'none'; });
            activeView.querySelectorAll('.list-item, .activity-item').forEach(i => { i.style.display = i.textContent.toLowerCase().includes(term) ? '' : 'none'; });
        });
        LOG('✅ Search initialized');
    }

    // ============= REALTIME =============
    function initRealtime() {
        try {
            subscribeToReservations(() => { loadDashboard(); initChart(); });
            subscribeToHotels(() => {
                if (document.getElementById('view-hotels')?.classList.contains('active')) loadHotels();
                loadDashboard();
            });
            LOG('✅ Realtime subscribed');
        } catch (e) { console.warn('Realtime error:', e); }
    }

    // ============= JALANKAN SEMUA =============
    LOG('Initializing UI handlers...');
    initRouter();
    initModals();
    initAddHotelForm();
    initSearch();

    const btnViewAll = document.getElementById('btn-view-all-unpaid');
    if (btnViewAll) btnViewAll.addEventListener('click', openUnpaidModal);
    const btnNotif = document.getElementById('btn-notif');
    if (btnNotif) btnNotif.addEventListener('click', openUnpaidModal);

    LOG('UI handlers ready. Starting data load...');

    // Load data TANPA await (agar tidak memblokir boot)
    loadDashboard().catch(e => LOG('loadDashboard error: ' + e.message));
    initChart().catch(e => LOG('initChart error: ' + e.message));
    initRealtime();

    showToast('Aplikasi siap digunakan', 'info');
    LOG('🎉 FREEDOM-MULTI FULLY INITIALIZED');
}

// Jalankan
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
