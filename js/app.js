// app.js
import { fetchDashboardData, fetchUnpaidCommissions, fetchRecentActivity } from './db.js';

// Format Rupiah
const formatRupiah = (angka) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka);
};

// Format Tanggal
const formatDate = (dateString) => {
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('id-ID', options);
};

// Inisialisasi Chart
function initChart() {
    const ctx = document.getElementById('revenueChart').getContext('2d');
    
    // Gradient untuk chart
    let gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.5)');   
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            datasets: [{
                label: 'Revenue',
                data: [120, 190, 150, 220, 180, 280], // Data Mockup, ganti dengan data Supabase jika perlu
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
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { grid: { display: false }, border: { display: false } },
                y: { 
                    grid: { color: 'rgba(0,0,0,0.05)', drawBorder: false }, 
                    border: { display: false },
                    ticks: { callback: function(value) { return value + 'M'; } }
                }
            }
        }
    });
}

// Load Semua Data ke UI
async function loadDashboard() {
    // 1. Load Stats
    const stats = await fetchDashboardData();
    document.getElementById('total-hotels').innerText = stats.hotelCount;
    document.getElementById('total-bookings').innerText = stats.totalBookings;
    document.getElementById('total-revenue').innerText = formatRupiah(stats.totalRevenue);

    // 2. Load Unpaid Commissions (List Kiri Bawah)
    const unpaidList = document.getElementById('unpaid-list');
    const unpaidData = await fetchUnpaidCommissions();
    
    if (unpaidData.length === 0) {
        unpaidList.innerHTML = '<p class="text-gray" style="font-size:12px; text-align:center;">Tidak ada tagihan tertunggak</p>';
    } else {
        unpaidList.innerHTML = '';
        unpaidData.forEach(item => {
            const hotelName = item.hotels ? item.hotels.name : 'Unknown Hotel';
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

    // 3. Load Recent Activity
    const activityList = document.getElementById('recent-activity');
    const activityData = await fetchRecentActivity();
    
    if (activityData.length === 0) {
        activityList.innerHTML = '<p class="text-gray" style="font-size:12px; text-align:center;">Belum ada aktivitas</p>';
    } else {
        activityList.innerHTML = '';
        const colors = ['blue', 'purple', 'orange'];
        activityData.forEach((item, index) => {
            const color = colors[index % colors.length];
            const roomName = item.room_types ? item.room_types.name : 'Room';
            
            // Hitung waktu (simulasi menit lalu)
            const minutesAgo = Math.floor((new Date() - new Date(item.created_at)) / 60000);
            const timeText = minutesAgo < 60 ? `${minutesAgo} menit lalu` : `${Math.floor(minutesAgo/60)} jam lalu`;

            activityList.innerHTML += `
                <div class="activity-item">
                    <div class="activity-icon ${color}"><i class="fa-solid fa-check"></i></div>
                    <p class="activity-text">Booking <strong>${item.guest_name}</strong> (${roomName}) berhasil dibuat.</p>
                    <span class="activity-time">${timeText}</span>
                </div>
            `;
        });
    }
}

// Jalankan saat dokumen siap
document.addEventListener('DOMContentLoaded', () => {
    initChart();
    loadDashboard();

    // Simulasi Notifikasi Bell
    document.querySelector('.notification').addEventListener('click', () => {
        alert('Ada 3 tagihan komisi yang belum dibayarkan!');
        document.getElementById('notif-badge').style.display = 'none';
    });
});
