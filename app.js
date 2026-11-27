const ZONES = ["Quiet Zone", "Tech Pod", "Group Table"];

function initSeats() {
  const saved = localStorage.getItem("libSeats");
  if (saved) return JSON.parse(saved);

  const seats = [];
  for (let i = 1; i <= 24; i++) {
    seats.push({
      id: `S-${i.toString().padStart(2, "0")}`,
      zone: ZONES[(i - 1) % ZONES.length],
      status: i === 7 || i === 19 ? "maintenance" : "available",
      studentName: null,
      regNumber: null,
      expiresAt: null
    });
  }
  localStorage.setItem("libSeats", JSON.stringify(seats));
  return seats;
}

let seats = initSeats();
let selectedSeatId = null;
let currentFilter = "all";

function saveSeats() {
  localStorage.setItem("libSeats", JSON.stringify(seats));
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 3000);
}

function formatRemaining(ms) {
  if (ms <= 0) return "Expired";
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${secs.toString().padStart(2, "0")}s`;
}

function renderAll() {
  renderSeatGrid();
  renderActiveSessions();
  renderAdminDashboard();
}

function renderSeatGrid() {
  const grid = document.getElementById("seatGrid");
  grid.innerHTML = "";

  seats
    .filter(s => currentFilter === "all" || s.zone === currentFilter)
    .forEach(seat => {
      const div = document.createElement("div");
      const isSelected = seat.id === selectedSeatId;
      div.className = `seat ${seat.status} ${isSelected ? "selected" : ""}`;

      const timeLeft = seat.expiresAt ? formatRemaining(seat.expiresAt - Date.now()) : "";
      div.innerHTML = `
        <div class="seat-id">${seat.id}</div>
        <div class="seat-zone">${seat.zone}</div>
        <div class="seat-timer">${seat.status === "occupied" ? timeLeft : seat.status.toUpperCase()}</div>
      `;

      div.onclick = () => {
        if (seat.status !== "available") return;
        selectedSeatId = seat.id;
        document.getElementById("selectedSeatInput").value = `${seat.id} (${seat.zone})`;
        renderSeatGrid();
      };
      grid.appendChild(div);
    });
}

function renderActiveSessions() {
  const list = document.getElementById("activeSessionsList");
  const active = seats.filter(s => s.status === "occupied");
  if (!active.length) {
    list.innerHTML = `<p style="color:var(--muted);font-size:0.85rem;margin-top:0.5rem;">No active reservations.</p>`;
    return;
  }

  list.innerHTML = active.map(s => `
    <div class="session-item">
      <div>
        <strong>${s.id}</strong> — ${s.studentName} (${s.regNumber})<br/>
        <small style="color:var(--amber)">Releases in: ${formatRemaining(s.expiresAt - Date.now())}</small>
      </div>
      <button onclick="releaseSeat('${s.id}')" style="background:none;border:1px solid var(--red);color:var(--red);padding:4px 8px;border-radius:4px;cursor:pointer;">Check Out</button>
    </div>
  `).join("");
}

function renderAdminDashboard() {
  const available = seats.filter(s => s.status === "available").length;
  const occupied = seats.filter(s => s.status === "occupied").length;
  const rate = Math.round((occupied / seats.length) * 100);

  document.getElementById("statTotal").textContent = seats.length;
  document.getElementById("statAvailable").textContent = available;
  document.getElementById("statOccupied").textContent = occupied;
  document.getElementById("statRate").textContent = `${rate}%`;

  const tbody = document.getElementById("adminTableBody");
  tbody.innerHTML = seats.map(s => `
    <tr>
      <td><strong>${s.id}</strong></td>
      <td>${s.zone}</td>
      <td>${s.status.toUpperCase()}</td>
      <td>${s.studentName || "-"}</td>
      <td>${s.regNumber || "-"}</td>
      <td>${s.expiresAt ? formatRemaining(s.expiresAt - Date.now()) : "-"}</td>
      <td>
        ${s.status === "occupied"
          ? `<button onclick="releaseSeat('${s.id}')" style="color:var(--red);background:none;border:none;cursor:pointer;">Force Release</button>`
          : `<button onclick="toggleMaintenance('${s.id}')" style="color:var(--amber);background:none;border:none;cursor:pointer;">Toggle Maint.</button>`
        }
      </td>
    </tr>
  `).join("");
}

window.releaseSeat = function(id) {
  const seat = seats.find(s => s.id === id);
  if (!seat) return;
  seat.status = "available";
  seat.studentName = null;
  seat.regNumber = null;
  seat.expiresAt = null;
  saveSeats();
  renderAll();
  showToast(`Seat ${id} is now available.`);
};

window.toggleMaintenance = function(id) {
  const seat = seats.find(s => s.id === id);
  if (!seat || seat.status === "occupied") return;
  seat.status = seat.status === "maintenance" ? "available" : "maintenance";
  saveSeats();
  renderAll();
};

document.getElementById("bookingForm").addEventListener("submit", e => {
  e.preventDefault();
  if (!selectedSeatId) return showToast("Please click an available seat first!");

  const seat = seats.find(s => s.id === selectedSeatId);
  const name = document.getElementById("studentName").value.trim();
  const reg = document.getElementById("regNumber").value.trim();
  const mins = parseFloat(document.getElementById("durationSelect").value);

  seat.status = "occupied";
  seat.studentName = name;
  seat.regNumber = reg;
  seat.expiresAt = Date.now() + mins * 60 * 1000;

  saveSeats();
  selectedSeatId = null;
  e.target.reset();
  renderAll();

  document.getElementById("passDetails").innerHTML = `
    <strong>Pass ID:</strong> LIB-${Math.floor(1000 + Math.random() * 9000)}<br/>
    <strong>Seat:</strong> ${seat.id} (${seat.zone})<br/>
    <strong>Student:</strong> ${name}<br/>
    <strong>Reg. No:</strong> ${reg}<br/>
    <strong>Valid Until:</strong> ${new Date(seat.expiresAt).toLocaleTimeString()}
  `;
  document.getElementById("passModal").classList.remove("hidden");
  showToast(`Seat ${seat.id} reserved!`);
});

document.querySelectorAll(".filter-btn").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.zone;
    renderSeatGrid();
  };
});

document.getElementById("btnStudentView").onclick = () => {
  document.getElementById("studentView").classList.add("active");
  document.getElementById("adminView").classList.remove("active");
  document.getElementById("btnStudentView").classList.add("active");
  document.getElementById("btnAdminView").classList.remove("active");
};

document.getElementById("btnAdminView").onclick = () => {
  document.getElementById("adminView").classList.add("active");
  document.getElementById("studentView").classList.remove("active");
  document.getElementById("btnAdminView").classList.add("active");
  document.getElementById("btnStudentView").classList.remove("active");
};

document.getElementById("closeModal").onclick = () => document.getElementById("passModal").classList.add("hidden");

document.getElementById("resetAllBtn").onclick = () => {
  localStorage.removeItem("libSeats");
  seats = initSeats();
  renderAll();
  showToast("All seats reset to default.");
};

// Auto-Release Background Interval (runs every 1 second)
setInterval(() => {
  let changed = false;
  seats.forEach(seat => {
    if (seat.status === "occupied" && seat.expiresAt && Date.now() >= seat.expiresAt) {
      seat.status = "available";
      seat.studentName = null;
      seat.regNumber = null;
      seat.expiresAt = null;
      changed = true;
      showToast(`Auto-released expired seat ${seat.id}`);
    }
  });
  if (changed) saveSeats();
  renderAll();
}, 1000);

renderAll();
