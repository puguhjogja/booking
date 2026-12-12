// app.js
import { fetchDashboardData, fetchUnpaidCommissions, fetchRecentActivity, fetchHotels } from './db.js';

const formatRupiah = (angka) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka);
};

const formatDate = (dateString) => {
    if (!dateString) return '-';
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('id-ID', options);
};

// ==========================================
// FITUR ROUTER (NAVIGASI MENU)
// ==========================================
function initRouter() {
    const menuItems = document.querySelectorAll('.menu-item');
    const views = document.querySelectorAll('.view');

    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault(); // Mencegah halaman reload / scroll ke atas

            const targetId = item.getAttribute('data-target');

            // 1. Hapus class 'active' dari semua menu dan view
            menuItems.forEach(m => m.classList.remove('active'));
            views.forEach(v => v.classList.remove('active'));

            // 2. Tambahkan class 'active' ke menu yang diklik dan view tujuannya
            item.classList.add('active');
            document.getElementById(`view-${targetId}`).classList.add('active');

            // 3. Load data spesifik jika menu tertentu diklik
            if (targetId === 'hotels') {
                loadHotels();
            }
        });
    });
}

// ==========================================
// CHART.JS
// ==========================================
function initChart() {
    const canvas = document.getElementById('revenueChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let gradient = ctx.createLinearGradient(0, 0, 0, 250);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.5)');   
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            datasets: [{
                label: 'Revenue',
                data: [120, 190, 150, 220, 180, 280], 
                borderColor: '#6366f1',
                backgroundColor: gradient,
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#fff',
                pointBorderColor: '#6366f1',
                pointBorderWidth: 2,
                pointRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, border: { display: false } },
                y: { grid: { color: 'rgba(0,0,0,0.05)' }, border: { display: false }, ticks: { callback: function(value) { return value + 'M'; } } }
            }
        }
    });
}

// ==========================================
// LOAD DATA DASHBOARD
// ==========================================
async function loadDashboard() {
    const stats = await fetchDashboardData();
    document.getElementById('total-hotels').innerText = stats.hotelCount;
    document.getElementById('total-bookings').innerText = stats.totalBookings;
    document.getElementById('total-revenue').innerText = formatRupiah(stats.totalRevenue);

    const unpaidList = document.getElementById('unpaid-list');
    const unpaidData = await fetchUnpaidCommissions();
    
    if (unpaidData.length === 0) {
        unpaidList.innerHTML = '<p class="text-gray text-center" style="font-size:12px;">Tidak ada tagihan tertunggak</p>';
    } else {
        unpaidList.innerHTML = '';
        unpaidData.forEach(item => {
            const hotelName = item.hotels?.name || 'Unknown Hotel';
            unpaidList.innerHTML += `
                <div class="list-item">
                    <div class="list-icon" style="background: #ef4444;"></div>
                    <div class="list-details">
                        <h4>${hotelName}</h4>
                        <p>Due: ${formatDate(item.created_at)}</p>
                    </div>
                    <span class="tag red">${formatRupiah(item.commission_amount)}</span>
                </div>
            `;
        });
    }

    const activityList = document.getElementById('recent-activity');
    const activityData = await fetchRecentActivity();
    
    if (activityData.length === 0) {
        activityList.innerHTML = '<p class="text-gray text-center" style="font-size:12px;">Belum ada aktivitas</p>';
    } else {
        activityList.innerHTML = '';
        const colors = ['blue', 'purple', 'orange'];
        activityData.forEach((item, index) => {
            const color = colors[index % colors.length];
            const roomName = item.room_types?.name || 'Room';
            
            const diffMins = Math.floor((new Date() - new Date(item.created_at)) / 60000);
            const timeText = diffMins < 60 ? `${diffMins} mnt lalu` : `${Math.floor(diffMins/60)} jam lalu`;

            activityList.innerHTML += `
                <div class="activity-item">
                    <div class="activity-icon ${color}"><i class="fa-solid fa-check"></i></div>
                    <p class="activity-text">Booking <b>${item.guest_name}</b> (${roomName}).</p>
                    <span class="activity-time">${timeText}</span>
                </div>
            `;
        });
    }
}

// ==========================================
// LOAD DATA HOTELS (Halaman Tabel)
// ==========================================
async function loadHotels() {
    const tbody = document.getElementById('hotels-table-body');
    
    // Tampilkan loading
    tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="skeleton-loading" style="height: 20px; margin: 10px 0;"></div></td></tr>`;
    
    const hotels = await fetchHotels();

    if (hotels.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center text-gray">Belum ada data hotel yang ditambahkan.</td></tr>`;
        return;
    }

    tbody.innerHTML = '';
    hotels.forEach(hotel => {
        tbody.innerHTML += `
            <tr>
                <td><b>${hotel.name}</b></td>
                <td>${hotel.owner_phone || '-'}</td>
                <td>${hotel.address || '-'}</td>
                <td><span class="tag" style="background:#d1fae5; color:#10b981;">Active</span></td>
            </tr>
        `;
    });
}

// ==========================================
// INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    initChart();
    loadDashboard();
    initRouter(); // Jalankan fungsi navigasi menu

    document.querySelector('.notification')?.addEventListener('click', () => {
        alert('Cek menu "Unpaid Commissions" untuk melihat tagihan!');
        const badge = document.getElementById('notif-badge');
        if(badge) badge.style.display = 'none';
    });
});
