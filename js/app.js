// app.js
import { fetchDashboardData, fetchUnpaidCommissions, fetchRecentActivity } from './db.js';

const formatRupiah = (angka) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka);
};

const formatDate = (dateString) => {
    if (!dateString) return '-';
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('id-ID', options);
};

function initChart() {
    const canvas = document.getElementById('revenueChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // PERBAIKAN: Gradient height disesuaikan dengan container (250px)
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
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { grid: { display: false }, border: { display: false } },
                y: { 
                    grid: { color: 'rgba(0,0,0,0.05)' }, 
                    border: { display: false },
                    ticks: { callback: function(value) { return value + 'M'; } }
                }
            }
        }
    });
}

async function loadDashboard() {
    // 1. Load Stats
    const stats = await fetchDashboardData();
    document.getElementById('total-hotels').innerText = stats.hotelCount;
    document.getElementById('total-bookings').innerText = stats.totalBookings;
    document.getElementById('total-revenue').innerText = formatRupiah(stats.totalRevenue);

    // 2. Load Unpaid Commissions
    const unpaidList = document.getElementById('unpaid-list');
    const unpaidData = await fetchUnpaidCommissions();
    
    if (unpaidData.length === 0) {
        unpaidList.innerHTML = '<p class="text-gray text-center" style="font-size:12px;">Tidak ada tagihan tertunggak</p>';
    } else {
        unpaidList.innerHTML = '';
        unpaidData.forEach(item => {
            // PERBAIKAN: Optional chaining (?) untuk mencegah crash jika data relasi null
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

    // 3. Load Recent Activity
    const activityList = document.getElementById('recent-activity');
    const activityData = await fetchRecentActivity();
    
    if (activityData.length === 0) {
        activityList.innerHTML = '<p class="text-gray text-center" style="font-size:12px;">Belum ada aktivitas</p>';
    } else {
        activityList.innerHTML = '';
        const colors = ['blue', 'purple', 'orange'];
        activityData.forEach((item, index) => {
            const color = colors[index % colors.length];
            // PERBAIKAN: Optional chaining (?) 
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

document.addEventListener('DOMContentLoaded', () => {
    initChart();
    loadDashboard();

    document.querySelector('.notification')?.addEventListener('click', () => {
        alert('Cek menu "Unpaid Commissions" untuk melihat tagihan!');
        const badge = document.getElementById('notif-badge');
        if(badge) badge.style.display = 'none';
    });
});
