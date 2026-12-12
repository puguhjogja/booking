const LOG = (msg, data) => console.log(`%c[BOOT] ${msg}`, 'color:#6366f1;font-weight:bold', data || '');

// ============================================
// PROTOCOL CHECK (ES Modules butuh http/https)
// ============================================
if (location.protocol === 'file:') {
    document.body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;background:#e0eafc;font-family:sans-serif;">
            <div style="max-width:600px;background:#fff;padding:40px;border-radius:20px;box-shadow:0 10px 40px rgba(0,0,0,0.1);">
                <h2 style="color:#ef4444;margin-bottom:20px;">⚠️ Buka via HTTP Server</h2>
                <p style="margin-bottom:15px;">Aplikasi ini menggunakan <b>ES Modules</b> yang diblokir browser saat dibuka via <code>file://</code>.</p>
                <p style="margin-bottom:10px;"><b>Pilih salah satu:</b></p>
                <ol style="text-align:left;padding-left:25px;line-height:2;">
                    <li>VS Code → ekstensi <b>Live Server</b> → klik kanan <code>index.html</code> → <b>Open with Live Server</b></li>
                    <li>Terminal di folder project → <code>python -m http.server 8000</code> → buka <code>http://localhost:8000</code></li>
                    <li>Terminal → <code>npx serve</code> → buka URL yang muncul</li>
                    <li>Deploy ke GitHub Pages / Netlify / Vercel</li>
                </ol>
            </div>
        </div>`;
    throw new Error('ES Modules require http/https protocol');
}

// ============================================
// WATCHDOG
// ============================================
let watchdogActive = true;
setTimeout(() => {
    if (watchdogActive && !window.__APP_INITIALIZED__) {
        document.body.insertAdjacentHTML('beforeend', `
            <div style="position:fixed;bottom:0;left:0;right:0;background:#ef4444;color:#fff;padding:16px;z-index:99999;font-family:monospace;font-size:13px;">
                ⚠️ Aplikasi gagal init setelah 6 detik. Buka DevTools (F12) → Console.
            </div>`);
    }
}, 6000);

// ============================================
// MAIN
// ============================================
async function initApp() {
    LOG('Starting boot...');
    window.__APP_INITIALIZED__ = true;
    watchdogActive = false;

    let db;
    try {
        db = await import('./db.js');
        LOG('✅ db.js loaded');
    } catch (err) {
        LOG('❌ db.js failed:', err);
        document.body.innerHTML = `<div style="padding:40px;font-family:sans-serif;max-width:800px;margin:0 auto;">
            <h2 style="color:#ef4444;">Gagal memuat database module</h2>
            <p>Kemungkinan: CDN down, cache lama, atau syntax error di db.js.</p>
            <pre style="background:#f3f4f6;padding:15px;border-radius:8px;overflow:auto;font-size:12px;">${err.message}\n\n${err.stack || ''}</pre>
        </div>`;
        return;
    }

    const {
        SUPABASE_URL, SUPABASE_ANON_KEY,
        fetchDashboardData, fetchMonthlyRevenue,
        fetchUnpaidCommissions, countUnpaidCommissions, fetchRecentActivity,
        fetchHotels, createHotel,
        fetchChannelPerformance, calculateKPI,
        fetchStaff, createStaff, deleteStaff,
        fetchFinancialReport,
        updateCommission, fetchChannels, toggleChannel,
        getDefaultOrganization,
        subscribeToReservations, subscribeToHotels
    } = db;

    // Validasi config
    const urlBad = !SUPABASE_URL || !SUPABASE_URL.startsWith('http') || SUPABASE_URL.includes('YOUR-PROJECT');
    const keyBad = !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.length < 20 || SUPABASE_ANON_KEY.includes('YOUR-ANON-KEY');

    LOG('Config:', {
        url: SUPABASE_URL,
        url_ok: !urlBad,
        key_len: SUPABASE_ANON_KEY?.length || 0,
        key_ok: !keyBad
    });

    if (urlBad || keyBad) {
        document.body.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;background:#e0eafc;font-family:sans-serif;">
                <div style="max-width:650px;background:#fff;padding:40px;border-radius:20px;box-shadow:0 10px 40px rgba(0,0,0,0.1);">
                    <h2 style="color:#ef4444;margin-bottom:20px;">⚠️ Config Belum Diisi</h2>
                    <div style="background:#fef2f2;border:1px solid #fecaca;padding:15px;border-radius:8px;margin-bottom:20px;">
                        <b>Status config saat ini:</b>
                        <pre style="margin-top:10px;font-size:12px;white-space:pre-wrap;">SUPABASE_URL = ${JSON.stringify(SUPABASE_URL)}
Status: ${urlBad ? '❌ TIDAK VALID' : '✅ OK'}

SUPABASE_ANON_KEY = ${SUPABASE_ANON_KEY ? SUPABASE_ANON_KEY.substring(0, 25) + '...' : '(kosong)'}
Status: ${keyBad ? '❌ TIDAK VALID' : '✅ OK'}</pre>
                    </div>
                    <p style="margin-bottom:10px;"><b>Perbaiki:</b></p>
                    <ol style="text-align:left;padding-left:25px;line-height:1.9;">
                        <li>Buka <code>js/config.js</code></li>
                        <li>Isi <code>SUPABASE_URL</code> (format: <code>https://xxxx.supabase.co</code>)</li>
                        <li>Isi <code>SUPABASE_ANON_KEY</code> (dari Supabase → Settings → API)</li>
                        <li>Simpan file (Ctrl+S)</li>
                        <li>Hard refresh halaman (Ctrl+Shift+R)</li>
                    </ol>
                    <p style="margin-top:20px;font-size:12px;color:#6b7280;">
                        💡 Jika sudah diisi tapi masih muncul: buka DevTools → Sources → cek file <code>config.js</code> yang dimuat browser (kemungkinan cache lama).
                    </p>
                </div>
            </div>`;
        return;
    }
    LOG('✅ Config valid');

    // ============ UTILS ============
    const fmt = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
    const fdate = (s) => !s ? '-' : new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

    const toast = (msg, type = 'success') => {
        const c = document.getElementById('toast-container'); if (!c) return;
        const t = document.createElement('div'); t.className = `toast ${type}`;
        t.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-circle-exclamation' : 'fa-info-circle'}"></i> ${msg}`;
        c.appendChild(t);
        setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3000);
    };

    const setBtn = (btn, ld, txt = 'Loading...') => {
        if (!btn) return;
        if (ld) { btn.disabled = true; btn.dataset.orig = btn.innerHTML; btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${txt}`; }
        else { btn.disabled = false; if (btn.dataset.orig) btn.innerHTML = btn.dataset.orig; }
    };

    // Timeout wrapper yang bersih
    const withTimeout = (promise, ms = 8000, label = 'op') => new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`${label} timeout setelah ${ms}ms`)), ms);
        promise.then(
            v => { clearTimeout(timer); resolve(v); },
            e => { clearTimeout(timer); reject(e); }
        );
    });

    const openM = (id) => document.getElementById(id)?.classList.add('active');
    const closeM = (id) => document.getElementById(id)?.classList.remove('active');

    // ============ ROUTER ============
    async function navigateTo(t) {
        document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        const menu = document.querySelector(`.menu-item[data-target="${t}"]`);
        const view = document.getElementById(`view-${t}`);
        if (menu) menu.classList.add('active');
        if (view) view.classList.add('active');
        LOG('Navigate:', t);

        try {
            if (t === 'dashboard') { await loadDashboard(); await initChart(); }
            else if (t === 'hotels') await loadHotels();
            else if (t === 'analytics') await loadAnalytics();
            else if (t === 'teams') await loadTeams();
            else if (t === 'reports') { await populateReportFilters(); await loadReports(); }
            else if (t === 'settings') await loadSettings();
        } catch (e) { console.error('Navigate error:', e); }
    }

    function initRouter() {
        document.querySelectorAll('.menu-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const t = item.getAttribute('data-target');
                if (t) navigateTo(t);
            });
        });
        LOG('✅ Router');
    }

    // ============ MODALS ============
    function initModals() {
        document.querySelectorAll('[data-close]').forEach(btn => {
            btn.addEventListener('click', (e) => { e.preventDefault(); closeM(btn.getAttribute('data-close')); });
        });
        document.querySelectorAll('.modal').forEach(m => {
            m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('active'); });
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') document.querySelectorAll('.modal.active').forEach(m => m.classList.remove('active'));
        });
    }

    // ============ CHART ============
    let dashChart = null, channelChart = null;

    async function initChart() {
        const canvas = document.getElementById('revenueChart');
        if (!canvas || typeof Chart === 'undefined') return;
        try {
            const monthly = await withTimeout(fetchMonthlyRevenue(), 5000, 'monthly');
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, 0, 250);
            grad.addColorStop(0, 'rgba(99,102,241,0.5)');
            grad.addColorStop(1, 'rgba(99,102,241,0)');
            if (dashChart) dashChart.destroy();
            dashChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: monthly.length ? monthly.map(m => m.label) : ['Jan','Feb','Mar','Apr','May','Jun'],
                    datasets: [{
                        label: 'Revenue',
                        data: monthly.length ? monthly.map(m => m.value) : [0,0,0,0,0,0],
                        borderColor: '#6366f1', backgroundColor: grad,
                        borderWidth: 3, tension: 0.4, fill: true,
                        pointBackgroundColor: '#fff', pointBorderColor: '#6366f1',
                        pointBorderWidth: 2, pointRadius: 4
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(0,0,0,0.05)' } } }
                }
            });
        } catch (e) { console.error('Chart:', e); }
    }

    // ============ DASHBOARD ============
    async function loadDashboard() {
        try {
            const s = await withTimeout(fetchDashboardData(), 5000, 'dash');
            const eh = document.getElementById('total-hotels'); if (eh) eh.innerText = s.hotelCount;
            const eb = document.getElementById('total-bookings'); if (eb) eb.innerText = s.totalBookings;
            const er = document.getElementById('total-revenue'); if (er) er.innerText = fmt(s.totalRevenue);
        } catch (e) { console.error(e); }

        try {
            const c = await withTimeout(countUnpaidCommissions(), 5000, 'badge');
            const b = document.getElementById('notif-badge');
            if (b) { if (c > 0) { b.innerText = c; b.classList.remove('hidden'); } else b.classList.add('hidden'); }
        } catch (e) {}

        try {
            const list = document.getElementById('unpaid-list');
            const data = await withTimeout(fetchUnpaidCommissions(3), 5000, 'unpaid');
            if (list) {
                if (data.length === 0) list.innerHTML = '<p class="text-gray text-center" style="font-size:12px;padding:20px 0;">Tidak ada tagihan 🎉</p>';
                else list.innerHTML = data.map(i => `<div class="list-item">
                    <div class="list-icon" style="background:#ef4444;"></div>
                    <div class="list-details"><h4>${i.hotels?.name || 'Unknown'}</h4><p>${i.guest_name} • ${fdate(i.created_at)}</p></div>
                    <span class="tag red">${fmt(i.commission_amount)}</span></div>`).join('');
            }
        } catch (e) {}

        try {
            const list = document.getElementById('recent-activity');
            const data = await withTimeout(fetchRecentActivity(), 5000, 'act');
            if (list) {
                if (data.length === 0) list.innerHTML = '<p class="text-gray text-center" style="font-size:12px;padding:20px 0;">Belum ada aktivitas</p>';
                else {
                    const colors = ['blue','purple','orange'];
                    list.innerHTML = data.map((i, idx) => {
                        const mins = Math.floor((new Date() - new Date(i.created_at)) / 60000);
                        const tt = mins < 1 ? 'Baru saja' : mins < 60 ? `${mins}m lalu` : `${Math.floor(mins/60)}j lalu`;
                        return `<div class="activity-item">
                            <div class="activity-icon ${colors[idx % 3]}"><i class="fa-solid fa-check"></i></div>
                            <p class="activity-text">Booking <b>${i.guest_name}</b> (${i.room_types?.name || 'Room'}).</p>
                            <span class="activity-time">${tt}</span></div>`;
                    }).join('');
                }
            }
        } catch (e) {}
    }

    // ============ HOTELS ============
    async function loadHotels() {
        const tbody = document.getElementById('hotels-table-body'); if (!tbody) return;
        tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height:20px;margin:10px 0;"></div></td></tr>`;
        try {
            const hotels = await withTimeout(fetchHotels(), 5000, 'hotels');
            if (hotels.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" class="text-center text-gray" style="padding:40px;">Belum ada hotel. Klik "Add Hotel".</td></tr>`;
                return;
            }
            tbody.innerHTML = hotels.map(h => `<tr>
                <td><b>${h.name}</b></td><td>${h.owner_phone || '-'}</td>
                <td>${h.address || '-'}</td><td><span class="tag green">Active</span></td></tr>`).join('');
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color:#ef4444;">${e.message}</td></tr>`;
        }
    }

    function initAddHotelForm() {
        const btn = document.getElementById('btn-add-hotel');
        const form = document.getElementById('form-add-hotel');
        if (btn) btn.addEventListener('click', () => { form?.reset(); openM('modal-add-hotel'); });
        if (form) form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const sb = document.getElementById('btn-submit-hotel'); setBtn(sb, true);
            try {
                const fd = new FormData(form);
                await withTimeout(createHotel({
                    name: fd.get('name'),
                    owner_phone: fd.get('owner_phone'),
                    address: fd.get('address')
                }), 10000, 'create');
                toast('Hotel ditambahkan!', 'success');
                closeM('modal-add-hotel');
                await loadHotels();
                await loadDashboard();
                await initChart();
            } catch (err) { toast('Gagal: ' + err.message, 'error'); }
            finally { setBtn(sb, false); }
        });
    }

    // ============ UNPAID MODAL ============
    async function openUnpaid() {
        openM('modal-unpaid');
        const tb = document.getElementById('all-unpaid-body'); if (!tb) return;
        tb.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height:20px;"></div></td></tr>`;
        try {
            const d = await withTimeout(fetchUnpaidCommissions(null), 5000, 'unpaid');
            if (d.length === 0) tb.innerHTML = `<tr><td colspan="4" class="text-center text-gray" style="padding:30px;">Tidak ada tunggakan 🎉</td></tr>`;
            else tb.innerHTML = d.map(r => `<tr>
                <td><b>${r.hotels?.name || '-'}</b></td><td>${r.guest_name}</td>
                <td>${fdate(r.created_at)}</td><td><span class="tag red">${fmt(r.commission_amount)}</span></td></tr>`).join('');
        } catch (e) { tb.innerHTML = `<tr><td colspan="4" class="text-center" style="color:#ef4444;">${e.message}</td></tr>`; }
    }

    // ============ ANALYTICS ============
    async function loadAnalytics() {
        try {
            const kpi = await withTimeout(calculateKPI(), 8000, 'kpi');
            const eo = document.getElementById('kpi-occupancy'); if (eo) eo.innerText = kpi.occupancy + '%';
            const ea = document.getElementById('kpi-adr'); if (ea) ea.innerText = fmt(kpi.adr);
            const er = document.getElementById('kpi-revpar'); if (er) er.innerText = fmt(kpi.revpar);
        } catch (e) { console.error('KPI:', e); }

        const canvas = document.getElementById('channelChart');
        if (!canvas || typeof Chart === 'undefined') return;
        try {
            const perf = await withTimeout(fetchChannelPerformance(), 8000, 'perf');
            const ctx = canvas.getContext('2d');
            if (channelChart) channelChart.destroy();
            channelChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: perf.length ? perf.map(p => p.channel) : ['Belum ada data'],
                    datasets: [{
                        label: 'Revenue (Juta Rp)',
                        data: perf.length ? perf.map(p => p.revenue) : [0],
                        backgroundColor: ['#6366f1','#8b5cf6','#ec4899','#f59e0b','#10b981','#3b82f6','#06b6d4'],
                        borderRadius: 8
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(0,0,0,0.05)' } } }
                }
            });
        } catch (e) { console.error('Channel chart:', e); }
    }

    // ============ TEAMS ============
    async function loadTeams() {
        const tb = document.getElementById('staff-table-body'); if (!tb) return;
        tb.innerHTML = `<tr><td colspan="6" class="text-center"><div class="skeleton-loading" style="height:20px;"></div></td></tr>`;
        try {
            const staff = await withTimeout(fetchStaff(), 8000, 'staff');
            if (staff.length === 0) {
                tb.innerHTML = `<tr><td colspan="6" class="text-center text-gray" style="padding:40px;">Belum ada staff. Klik "Add Staff".</td></tr>`;
                return;
            }
            tb.innerHTML = staff.map(s => {
                const rc = `role-${s.role || 'staff'}`;
                return `<tr>
                    <td><b>${s.name}</b></td>
                    <td><span class="tag ${rc}">${(s.role || 'staff').toUpperCase()}</span></td>
                    <td>${s.hotels?.name || '<i class="text-gray">Pusat</i>'}</td>
                    <td>${s.email || s.phone || '-'}</td>
                    <td>${s.is_active ? '<span class="tag green">Active</span>' : '<span class="tag red">Inactive</span>'}</td>
                    <td><button class="btn-icon-danger" data-staff-id="${s.id}"><i class="fa-solid fa-trash"></i></button></td>
                </tr>`;
            }).join('');
        } catch (e) { tb.innerHTML = `<tr><td colspan="6" class="text-center" style="color:#ef4444;">${e.message}</td></tr>`; }
    }

    function initStaffForm() {
        const btn = document.getElementById('btn-add-staff');
        const form = document.getElementById('form-add-staff');
        if (btn) btn.addEventListener('click', async () => {
            form?.reset();
            try {
                const hotels = await fetchHotels();
                const sel = document.getElementById('staff-hotel-select');
                if (sel) sel.innerHTML = '<option value="">- Pusat (Semua) -</option>' +
                    hotels.map(h => `<option value="${h.id}">${h.name}</option>`).join('');
            } catch (e) {}
            openM('modal-add-staff');
        });
        if (form) form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const sb = document.getElementById('btn-submit-staff'); setBtn(sb, true);
            try {
                const fd = new FormData(form);
                await withTimeout(createStaff({
                    name: fd.get('name'), email: fd.get('email'),
                    phone: fd.get('phone'), role: fd.get('role'),
                    hotel_id: fd.get('hotel_id') || null
                }), 10000, 'staff');
                toast('Staff ditambahkan!', 'success');
                closeM('modal-add-staff');
                await loadTeams();
            } catch (err) { toast('Gagal: ' + err.message, 'error'); }
            finally { setBtn(sb, false); }
        });

        document.getElementById('staff-table-body')?.addEventListener('click', async (e) => {
            const btn = e.target.closest('[data-staff-id]');
            if (!btn) return;
            if (!confirm('Hapus staff ini?')) return;
            try {
                await deleteStaff(btn.dataset.staffId);
                toast('Staff dihapus', 'success');
                await loadTeams();
            } catch (err) { toast('Gagal: ' + err.message, 'error'); }
        });
    }

    // ============ REPORTS ============
    let cachedReports = [];

    async function populateReportFilters() {
        try {
            const hotels = await fetchHotels();
            const sel = document.getElementById('report-hotel');
            if (sel) sel.innerHTML = '<option value="">Semua Hotel</option>' +
                hotels.map(h => `<option value="${h.id}">${h.name}</option>`).join('');
        } catch (e) {}
    }

    async function loadReports() {
        const tb = document.getElementById('report-table-body'); if (!tb) return;
        tb.innerHTML = `<tr><td colspan="7" class="text-center"><div class="skeleton-loading" style="height:20px;"></div></td></tr>`;

        const startDate = document.getElementById('report-start')?.value || '';
        const endDate = document.getElementById('report-end')?.value || '';
        const hotelId = document.getElementById('report-hotel')?.value || '';

        try {
            cachedReports = await withTimeout(fetchFinancialReport({ startDate, endDate, hotelId }), 10000, 'reports');
            if (cachedReports.length === 0) {
                tb.innerHTML = `<tr><td colspan="7" class="text-center text-gray" style="padding:40px;">Tidak ada transaksi pada filter ini</td></tr>`;
                const sum = document.getElementById('report-summary'); if (sum) sum.innerText = '';
                return;
            }
            tb.innerHTML = cachedReports.map(r => `<tr>
                <td>${fdate(r.created_at)}</td>
                <td>${r.hotels?.name || '-'}</td>
                <td>${r.guest_name}</td>
                <td>${r.channels?.name || 'Direct'}</td>
                <td>${fmt(r.total_price)}</td>
                <td>${fmt(r.commission_amount)}</td>
                <td>${r.payment_status === 'PAID' ? '<span class="tag green">PAID</span>' : '<span class="tag red">UNPAID</span>'}</td>
            </tr>`).join('');

            const totRev = cachedReports.reduce((s, r) => s + Number(r.total_price || 0), 0);
            const totCom = cachedReports.reduce((s, r) => s + Number(r.commission_amount || 0), 0);
            const sum = document.getElementById('report-summary');
            if (sum) sum.innerHTML = `<b>${cachedReports.length}</b> transaksi • Total: <b>${fmt(totRev)}</b> • Komisi: <b>${fmt(totCom)}</b>`;
        } catch (e) { tb.innerHTML = `<tr><td colspan="7" class="text-center" style="color:#ef4444;">${e.message}</td></tr>`; }
    }

    function exportCSV() {
        if (!cachedReports.length) { toast('Tidak ada data untuk diexport', 'error'); return; }
        const headers = ['Tanggal','Hotel','Guest','Channel','Total','Komisi','Status'];
        const rows = cachedReports.map(r => [
            fdate(r.created_at), r.hotels?.name || '-', r.guest_name,
            r.channels?.name || 'Direct', r.total_price, r.commission_amount, r.payment_status
        ]);
        const csv = [headers, ...rows].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `laporan-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link); link.click(); document.body.removeChild(link);
        toast('CSV berhasil di-download!', 'success');
    }

    function initReports() {
        document.getElementById('btn-apply-filter')?.addEventListener('click', () => loadReports().catch(e => toast(e.message, 'error')));
        document.getElementById('btn-export-csv')?.addEventListener('click', exportCSV);
        document.getElementById('btn-print-pdf')?.addEventListener('click', () => {
            if (!cachedReports.length) { toast('Tidak ada data untuk dicetak', 'error'); return; }
            window.print();
        });
    }

    // ============ SETTINGS ============
    async function loadSettings() {
        try {
            const org = await withTimeout(getDefaultOrganization(), 5000, 'org');
            if (org) {
                const cc = document.getElementById('current-commission'); if (cc) cc.innerText = org.commission_percentage + '%';
                const sc = document.getElementById('setting-commission'); if (sc) sc.value = org.commission_percentage;
            }
        } catch (e) { console.error(e); }

        try {
            const channels = await withTimeout(fetchChannels(), 5000, 'channels');
            const list = document.getElementById('channels-list');
            if (list) {
                if (channels.length === 0) list.innerHTML = '<p class="text-gray" style="font-size:12px;">Belum ada channel.</p>';
                else {
                    list.innerHTML = channels.map(c => `
                        <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid rgba(0,0,0,0.05);">
                            <b style="font-size:14px;">${c.name}</b>
                            <label class="switch">
                                <input type="checkbox" ${c.is_active ? 'checked' : ''} data-ch-id="${c.id}">
                                <span class="slider"></span>
                            </label>
                        </div>`).join('');
                    list.querySelectorAll('input[data-ch-id]').forEach(cb => {
                        cb.addEventListener('change', async () => {
                            try {
                                await toggleChannel(cb.dataset.chId, cb.checked);
                                toast(`Channel ${cb.checked ? 'diaktifkan' : 'dinonaktifkan'}`, 'success');
                            } catch (err) { toast('Gagal: ' + err.message, 'error'); cb.checked = !cb.checked; }
                        });
                    });
                }
            }
        } catch (e) { console.error(e); }

        const waToken = localStorage.getItem('freedom_wa_token');
        const waInput = document.getElementById('setting-wa-token');
        if (waInput && waToken) waInput.value = waToken;
    }

    function initSettings() {
        document.getElementById('btn-save-commission')?.addEventListener('click', async () => {
            const pct = parseFloat(document.getElementById('setting-commission')?.value);
            if (isNaN(pct) || pct < 0 || pct > 100) { toast('Persentase harus 0-100', 'error'); return; }
            const btn = document.getElementById('btn-save-commission'); setBtn(btn, true);
            try {
                await withTimeout(updateCommission(pct), 10000, 'save');
                toast('Komisi berhasil disimpan!', 'success');
                await loadSettings();
            } catch (err) { toast('Gagal: ' + err.message, 'error'); }
            finally { setBtn(btn, false); }
        });

        document.getElementById('btn-save-wa')?.addEventListener('click', () => {
            const token = document.getElementById('setting-wa-token')?.value.trim();
            if (!token) { toast('Token kosong', 'error'); return; }
            localStorage.setItem('freedom_wa_token', token);
            toast('Token WhatsApp tersimpan', 'success');
        });
    }

    // ============ SEARCH ============
    function initSearch() {
        const input = document.getElementById('global-search'); if (!input) return;
        input.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase().trim();
            const active = document.querySelector('.view.active'); if (!active) return;
            active.querySelectorAll('table tbody tr').forEach(r => { r.style.display = r.textContent.toLowerCase().includes(term) ? '' : 'none'; });
            active.querySelectorAll('.list-item, .activity-item').forEach(i => { i.style.display = i.textContent.toLowerCase().includes(term) ? '' : 'none'; });
        });
    }

    // ============ REALTIME ============
    function initRealtime() {
        try {
            subscribeToReservations(() => {
                if (document.getElementById('view-dashboard')?.classList.contains('active')) { loadDashboard(); initChart(); }
            });
            subscribeToHotels(() => {
                if (document.getElementById('view-hotels')?.classList.contains('active')) loadHotels();
            });
            LOG('✅ Realtime subscribed');
        } catch (e) { console.warn(e); }
    }

    // ============ INIT ALL ============
    LOG('Wiring handlers...');
    initRouter();
    initModals();
    initAddHotelForm();
    initStaffForm();
    initReports();
    initSettings();
    initSearch();
    initRealtime();

    document.getElementById('btn-view-all-unpaid')?.addEventListener('click', openUnpaid);
    document.getElementById('btn-notif')?.addEventListener('click', openUnpaid);

    LOG('Loading data...');
    await loadDashboard();
    await initChart();

    toast('Aplikasi siap! 🚀', 'info');
    LOG('🎉 FULLY INITIALIZED');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
