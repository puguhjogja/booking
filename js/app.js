// ✅ PERBAIKAN: import hanya yang benar-benar di-export dari db.js
import {
    SUPABASE_URL, SUPABASE_ANON_KEY,  // sekarang sudah di-export dari db.js
    fetchDashboardData, fetchMonthlyRevenue,
    fetchUnpaidCommissions, countUnpaidCommissions, fetchRecentActivity,
    fetchHotels, createHotel,
    subscribeToReservations, subscribeToHotels
} from './db.js';

// ============= GLOBAL ERROR HANDLER =============
// PERBAIKAN: tampilkan error di layar agar user tahu ada masalah
function showFatalError(msg) {
    console.error('[FATAL]', msg);
    let box = document.getElementById('fatal-error-box');
    if (!box) {
        box = document.createElement('div');
        box.id = 'fatal-error-box';
        box.style.cssText = 'position:fixed;bottom:20px;left:20px;right:20px;background:#ef4444;color:#fff;padding:16px;border-radius:12px;z-index:99999;font-family:monospace;font-size:12px;box-shadow:0 10px 30px rgba(0,0,0,0.3);max-height:200px;overflow:auto;';
        document.body.appendChild(box);
    }
    box.innerHTML += `[${new Date().toLocaleTimeString()}] ${msg}<br>`;
}

window.addEventListener('error', (e) => {
    showFatalError(`JS Error: ${e.message} (${e.filename}:${e.lineno})`);
});
window.addEventListener('unhandledrejection', (e) => {
    showFatalError(`Promise Error: ${e.reason}`);
});

// ============= UTILS =============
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

// ============= CONFIG CHECK =============
function checkConfig() {
    const bad = !SUPABASE_URL || SUPABASE_URL.includes('PROJECT-ID') || !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.length < 50;
    if (!bad) return true;
    document.body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;background:#e0eafc;">
            <div style="max-width:600px;background:white;padding:40px;border-radius:20px;box-shadow:0 10px 40px rgba(0,0,0,0.1);font-family:sans-serif;">
                <h2 style="color:#ef4444;margin-bottom:20px;">⚠️ Setup Diperlukan</h2>
                <p style="margin-bottom:15px;">Konfigurasi Supabase belum diisi di <code style="background:#f3f4f6;padding:2px 6px;border-radius:4px;">js/config.js</code></p>
                <ol style="text-align:left;margin-bottom:20px;padding-left:25px;line-height:1.8;">
                    <li>Buka project Supabase Anda</li>
                    <li>Menu <b>Settings</b> → <b>API</b></li>
                    <li>Copy <b>Project URL</b> → tempel ke <code>SUPABASE_URL</code></li>
                    <li>Copy <b>anon public key</b> → tempel ke <code>SUPABASE_ANON_KEY</code></li>
                    <li>Refresh halaman ini</li>
                </ol>
            </div>
        </div>`;
    return false;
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
}

// ============= CHART =============
let chartInstance = null;
async function initChart() {
    const canvas = document.getElementById('revenueChart');
    if (!canvas || typeof Chart === 'undefined') return;
    try {
        const monthly = await fetchMonthlyRevenue();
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
    } catch (e) { console.error('Chart error:', e); }
}

// ============= LOAD DASHBOARD =============
async function loadDashboard() {
    try {
        const stats = await fetchDashboardData();
        const elHotel = document.getElementById('total-hotels');
        const elBook = document.getElementById('total-bookings');
        const elRev = document.getElementById('total-revenue');
        if (elHotel) elHotel.innerText = stats.hotelCount;
        if (elBook) elBook.innerText = stats.totalBookings;
        if (elRev) elRev.innerText = formatRupiah(stats.totalRevenue);
    } catch (e) { console.error(e); }

    try {
        const unpaidCount = await countUnpaidCommissions();
        const badge = document.getElementById('notif-badge');
        if (badge) {
            if (unpaidCount > 0) { badge.innerText = unpaidCount; badge.classList.remove('hidden'); }
            else badge.classList.add('hidden');
        }
    } catch (e) { console.error(e); }

    try {
        const unpaidList = document.getElementById('unpaid-list');
        const unpaidData = await fetchUnpaidCommissions(3);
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
    } catch (e) { console.error(e); }

    try {
        const activityList = document.getElementById('recent-activity');
        const activityData = await fetchRecentActivity();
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
    } catch (e) { console.error(e); }
}

// ============= LOAD HOTELS =============
async function loadHotels() {
    const tbody = document.getElementById('hotels-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height:20px;margin:10px 0;"></div></td></tr>`;
    try {
        const hotels = await fetchHotels();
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
            await createHotel({ name: fd.get('name'), owner_phone: fd.get('owner_phone'), address: fd.get('address') });
            showToast('Hotel berhasil ditambahkan!', 'success');
            closeModal('modal-add-hotel');
            await loadHotels();
            await loadDashboard();
            await initChart();
        } catch (err) {
            showToast('Gagal: ' + err.message, 'error');
        } finally { setBtnLoading(submitBtn, false); }
    });
}

// ============= MODAL UNPAID =============
async function openUnpaidModal() {
    openModal('modal-unpaid');
    const tbody = document.getElementById('all-unpaid-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height:20px;margin:10px 0;"></div></td></tr>`;
    try {
        const data = await fetchUnpaidCommissions(null);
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
}

// ============= REALTIME =============
function initRealtime() {
    try {
        subscribeToReservations(() => { loadDashboard(); initChart(); });
        subscribeToHotels(() => {
            if (document.getElementById('view-hotels')?.classList.contains('active')) loadHotels();
            loadDashboard();
        });
    } catch (e) { console.warn('Realtime error:', e); }
}

// ============= BOOT =============
async function boot() {
    if (!checkConfig()) return;
    window.__APP_INITIALIZED__ = true;

    initRouter();
    initModals();
    initAddHotelForm();
    initSearch();
    initRealtime();

    await loadDashboard();
    await initChart();

    const btnViewAll = document.getElementById('btn-view-all-unpaid');
    if (btnViewAll) btnViewAll.addEventListener('click', openUnpaidModal);
    const btnNotif = document.getElementById('btn-notif');
    if (btnNotif) btnNotif.addEventListener('click', openUnpaidModal);

    showToast('Aplikasi siap digunakan', 'info');
    console.log('✅ FREEDOM-MULTI initialized successfully');
}

// Menjalankan boot: pastikan DOM siap
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
} else {
    boot();
}

// Watchdog: jika 6 detik belum init, tampilkan error
setTimeout(() => {
    if (!window.__APP_INITIALIZED__) {
        showFatalError('Aplikasi gagal inisialisasi. Buka DevTools (F12) → Console untuk detail error.');
    }
}, 6000);
