import { 
    fetchDashboardData, fetchMonthlyRevenue, fetchUnpaidCommissions, 
    countUnpaidCommissions, fetchRecentActivity, fetchHotels, 
    createHotel, subscribeToReservations, subscribeToHotels,
    SUPABASE_URL 
} from './db.js';
import { SUPABASE_URL as CFG_URL, SUPABASE_ANON_KEY as CFG_KEY } from './config.js';

// ============= UTILS =============
const formatRupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n);
const formatDate = (s) => !s ? '-' : new Date(s).toLocaleDateString('id-ID', { day:'numeric', month:'short', year:'numeric' });

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fa-solid ${type==='success'?'fa-check-circle':type==='error'?'fa-circle-exclamation':'fa-info-circle'}"></i> ${message}`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
}

function setButtonLoading(btn, loading, textLoading = 'Menyimpan...') {
    if (loading) { btn.disabled = true; btn.dataset.original = btn.innerHTML; btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${textLoading}`; }
    else { btn.disabled = false; if (btn.dataset.original) btn.innerHTML = btn.dataset.original; }
}

// ============= CONFIG CHECK =============
function checkConfig() {
    const bad = !CFG_URL || CFG_URL.includes('PROJECT-ID') || !CFG_KEY || CFG_KEY.length < 50;
    if (bad) {
        document.body.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;background:#e0eafc;">
                <div style="max-width:550px;background:white;padding:40px;border-radius:20px;box-shadow:0 10px 40px rgba(0,0,0,0.1);">
                    <h2 style="color:#ef4444;margin-bottom:20px;">⚠️ Setup Diperlukan</h2>
                    <p style="margin-bottom:15px;">Konfigurasi Supabase belum diisi dengan benar.</p>
                    <p style="margin-bottom:15px;">Buka file <code style="background:#f3f4f6;padding:2px 6px;border-radius:4px;">js/config.js</code> dan isi:</p>
                    <ul style="text-align:left;margin-bottom:20px;padding-left:20px;">
                        <li><code>SUPABASE_URL</code> (format: https://xxx.supabase.co)</li>
                        <li><code>SUPABASE_ANON_KEY</code> (panjang JWT)</li>
                    </ul>
                    <p style="font-size:12px;color:#6b7280;">Ambil dari Supabase Dashboard → Settings → API</p>
                </div>
            </div>`;
        return false;
    }
    return true;
}

// ============= ROUTER =============
function initRouter() {
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const target = item.getAttribute('data-target');
            document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
            item.classList.add('active');
            const view = document.getElementById(`view-${target}`);
            if (view) view.classList.add('active');
            // Load data sesuai halaman
            if (target === 'hotels') loadHotels();
        });
    });
}

// ============= MODALS =============
function openModal(id) { document.getElementById(id)?.classList.add('active'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('active'); }

function initModals() {
    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
    });
    // Klik backdrop untuk close
    document.querySelectorAll('.modal').forEach(m => {
        m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('active'); });
    });
    // ESC untuk close
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') document.querySelectorAll('.modal.active').forEach(m => m.classList.remove('active'));
    });
}

// ============= CHART =============
let chartInstance = null;
async function initChart() {
    const canvas = document.getElementById('revenueChart');
    if (!canvas) return;
    const monthly = await fetchMonthlyRevenue();
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 250);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.5)');
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');
    
    if (chartInstance) chartInstance.destroy();
    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: monthly.map(m => m.label),
            datasets: [{
                label: 'Revenue (Juta Rp)',
                data: monthly.map(m => m.value),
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
}

// ============= LOAD DASHBOARD =============
async function loadDashboard() {
    const stats = await fetchDashboardData();
    document.getElementById('total-hotels').innerText = stats.hotelCount;
    document.getElementById('total-bookings').innerText = stats.totalBookings;
    document.getElementById('total-revenue').innerText = formatRupiah(stats.totalRevenue);

    // Update badge notifikasi
    const unpaidCount = await countUnpaidCommissions();
    const badge = document.getElementById('notif-badge');
    if (unpaidCount > 0) { badge.innerText = unpaidCount; badge.classList.remove('hidden'); }
    else badge.classList.add('hidden');

    // Unpaid list
    const unpaidList = document.getElementById('unpaid-list');
    const unpaidData = await fetchUnpaidCommissions(3);
    if (unpaidData.length === 0) {
        unpaidList.innerHTML = '<p class="text-gray text-center" style="font-size:12px;padding:20px 0;">Tidak ada tagihan tertunggak 🎉</p>';
    } else {
        unpaidList.innerHTML = unpaidData.map(item => `
            <div class="list-item">
                <div class="list-icon" style="background:#ef4444;"></div>
                <div class="list-details">
                    <h4>${item.hotels?.name || 'Unknown Hotel'}</h4>
                    <p>${item.guest_name} • ${formatDate(item.created_at)}</p>
                </div>
                <span class="tag red">${formatRupiah(item.commission_amount)}</span>
            </div>`).join('');
    }

    // Activity
    const activityList = document.getElementById('recent-activity');
    const activityData = await fetchRecentActivity();
    if (activityData.length === 0) {
        activityList.innerHTML = '<p class="text-gray text-center" style="font-size:12px;padding:20px 0;">Belum ada aktivitas</p>';
    } else {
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

// ============= LOAD HOTELS =============
async function loadHotels() {
    const tbody = document.getElementById('hotels-table-body');
    tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height:20px;margin:10px 0;"></div></td></tr>`;
    
    const hotels = await fetchHotels();
    if (hotels.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center text-gray" style="padding:40px;">Belum ada hotel. Klik "Add Hotel" untuk menambahkan.</td></tr>`;
        return;
    }
    tbody.innerHTML = hotels.map(h => `
        <tr>
            <td><b>${h.name}</b></td>
            <td>${h.owner_phone || '-'}</td>
            <td>${h.address || '-'}</td>
            <td><span class="tag green">Active</span></td>
        </tr>`).join('');
}

// ============= FORM ADD HOTEL =============
function initAddHotelForm() {
    const btn = document.getElementById('btn-add-hotel');
    const form = document.getElementById('form-add-hotel');
    btn?.addEventListener('click', () => {
        form.reset();
        openModal('modal-add-hotel');
    });
    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-submit-hotel');
        setButtonLoading(submitBtn, true);
        try {
            const fd = new FormData(form);
            await createHotel({
                name: fd.get('name'),
                owner_phone: fd.get('owner_phone'),
                address: fd.get('address')
            });
            showToast('Hotel berhasil ditambahkan!', 'success');
            closeModal('modal-add-hotel');
            await loadHotels();
            await loadDashboard();
            await initChart();
        } catch (err) {
            showToast('Gagal: ' + err.message, 'error');
        } finally {
            setButtonLoading(submitBtn, false);
        }
    });
}

// ============= MODAL UNPAID =============
async function openUnpaidModal() {
    openModal('modal-unpaid');
    const tbody = document.getElementById('all-unpaid-body');
    tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height:20px;margin:10px 0;"></div></td></tr>`;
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
}

// ============= SEARCH =============
function initSearch() {
    const input = document.getElementById('global-search');
    input?.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase().trim();
        const activeView = document.querySelector('.view.active');
        if (!activeView) return;
        activeView.querySelectorAll('table tbody tr').forEach(row => {
            row.style.display = row.textContent.toLowerCase().includes(term) ? '' : 'none';
        });
        activeView.querySelectorAll('.list-item, .activity-item').forEach(item => {
            item.style.display = item.textContent.toLowerCase().includes(term) ? '' : 'none';
        });
    });
}

// ============= REALTIME =============
function initRealtime() {
    subscribeToReservations(() => {
        loadDashboard();
        initChart();
    });
    subscribeToHotels(() => {
        if (document.getElementById('view-hotels')?.classList.contains('active')) loadHotels();
        loadDashboard();
    });
}

// ============= BOOT =============
document.addEventListener('DOMContentLoaded', async () => {
    if (!checkConfig()) return;
    
    initRouter();
    initModals();
    initAddHotelForm();
    initSearch();
    initRealtime();
    
    await loadDashboard();
    await initChart();
    
    document.getElementById('btn-view-all-unpaid')?.addEventListener('click', openUnpaidModal);
    document.getElementById('btn-notif')?.addEventListener('click', openUnpaidModal);
    
    showToast('Aplikasi siap digunakan', 'info');
});
