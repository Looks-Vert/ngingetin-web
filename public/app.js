/* NgingetIn Client — Auth (Guest/Login/Register) + Mobile/Desktop Mode */

let state = {
  currentUser: null,
  settings: { viewMode: 'mobile', darkMode: false, soundEnabled: true, defaultReminders: { h3: true, h1: true, h2j: true } },
  courses: [],
  tasks: [],
  groupTasks: []
};

let currentTab = 'home';
let currentFilter = 'all';
let searchQuery = '';
let calViewDate = new Date();
let selectedCalDate = new Date().toISOString().slice(0, 10);
let timerInterval = null;
let timerSeconds = 25 * 60;
let timerRunning = false;

const TAB_TITLES = {
  home: ['Ringkasan Hari Ini', 'Pantau semua deadline kuliahmu dalam satu dasbor'],
  tugas: ['Daftar Semua Tugas', 'Cari, filter, dan kelola prioritas tugas kuliah'],
  kalender: ['Kalender Deadline', 'Visualisasi jadwal pengumpulan tugas per bulan'],
  kelompok: ['Koordinasi Kelompok', 'Pantau pembagian peran dan tenggat internal tim'],
  pengaturan: ['Pengaturan Aplikasi', 'Kelola akun, mode tampilan, pengingat, dan mata kuliah']
};

const LOCAL_DB_KEY = 'ngingetin_static_db_v1';

function createLocalSeedDB() {
  const now = new Date();
  const twoHoursLater = new Date(now.getTime() + 95 * 60 * 1000);
  const twoHoursISO = `${twoHoursLater.getFullYear()}-${String(twoHoursLater.getMonth() + 1).padStart(2, '0')}-${String(twoHoursLater.getDate()).padStart(2, '0')}T${String(twoHoursLater.getHours()).padStart(2, '0')}:${String(twoHoursLater.getMinutes()).padStart(2, '0')}`;
  return {
    users: [],
    currentUserId: null,
    guestData: {
      settings: { viewMode: 'mobile', darkMode: false, soundEnabled: true, defaultReminders: { h3: true, h1: true, h2j: true } },
      courses: ['Interaksi Manusia & Komputer', 'Pengantar Bisnis', 'Basis Data Lanjut', 'Rekayasa Perangkat Lunak', 'Jaringan Komputer'],
      tasks: [
        { id: 't1', title: 'Tugas Besar UI/UX: Prototype & Flow', course: 'Interaksi Manusia & Komputer', deadline: twoHoursISO, priority: 'Tinggi', reminders: ['H-3', 'H-1', '2 Jam'], notes: 'Export PDF & kumpulkan di Google Drive UAS.', done: false },
        { id: 't2', title: 'Makalah Pengantar Bisnis', course: 'Pengantar Bisnis', deadline: `${offsetDateISO(1)}T23:59`, priority: 'Tinggi', reminders: ['H-3', 'H-1', '2 Jam'], notes: 'Minimal 10 halaman + daftar pustaka APA.', done: false },
        { id: 't3', title: 'Normalisasi ERD Studi Kasus Kampus', course: 'Basis Data Lanjut', deadline: `${offsetDateISO(3)}T18:00`, priority: 'Sedang', reminders: ['H-3', 'H-1'], notes: 'Gunakan draw.io atau Lucidchart.', done: false },
        { id: 't4', title: 'Review Jurnal Agile & Scrum', course: 'Rekayasa Perangkat Lunak', deadline: `${offsetDateISO(5)}T21:00`, priority: 'Rendah', reminders: ['H-1'], notes: 'Ringkasan 2 halaman.', done: false },
        { id: 't5', title: 'Praktikum Subnetting IPv4', course: 'Jaringan Komputer', deadline: `${offsetDateISO(-1)}T17:00`, priority: 'Sedang', reminders: ['H-1'], notes: 'Sudah diunggah ke e-learning.', done: true }
      ],
      groupTasks: [
        {
          id: 'g1',
          title: 'Presentasi Studi Kasus Design Thinking',
          course: 'Interaksi Manusia & Komputer',
          deadline: offsetDateISO(2),
          roles: [
            { name: 'Ketua & Flow (Tamu 1)', done: true },
            { name: 'Riset & Persona (Tamu 2)', done: true },
            { name: 'Prototype UI (Tamu 3)', done: false },
            { name: 'Slide PPTX (Tamu 4)', done: false }
          ]
        }
      ]
    }
  };
}

function getLocalDB() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  const seed = createLocalSeedDB();
  saveLocalDB(seed);
  return seed;
}

function saveLocalDB(db) {
  try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db)); } catch { /* ignore */ }
}

function localApi(url, options = {}) {
  const db = getLocalDB();
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const activeUser = db.currentUserId ? db.users.find((u) => u.id === db.currentUserId) : null;
  const space = activeUser ? activeUser.data : db.guestData;

  const buildResp = () => {
    const u = db.currentUserId ? db.users.find((x) => x.id === db.currentUserId) : null;
    const sp = u ? u.data : db.guestData;
    return {
      currentUser: u ? { id: u.id, name: u.name, email: u.email, role: u.role } : null,
      settings: sp.settings,
      courses: sp.courses,
      tasks: sp.tasks,
      groupTasks: sp.groupTasks
    };
  };

  if (url === '/api/state' && method === 'GET') return buildResp();

  if (url === '/api/auth/register' && method === 'POST') {
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const role = (body.role || 'Mahasiswa Aktif').trim();
    if (name.length < 2 || !email.includes('@') || password.length < 4) {
      throw new Error('Nama (min. 2 huruf), email valid, dan password (min. 4 karakter) wajib diisi.');
    }
    if (db.users.some((u) => u.email === email)) throw new Error('Email sudah terdaftar. Silakan masuk.');
    const newUser = {
      id: 'u_' + Date.now(), name, email, password, role,
      data: { settings: { ...db.guestData.settings }, courses: [], tasks: [], groupTasks: [] }
    };
    db.users.push(newUser);
    db.currentUserId = newUser.id;
    saveLocalDB(db);
    return buildResp();
  }

  if (url === '/api/auth/login' && method === 'POST') {
    const email = (body.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email === email && u.password === body.password);
    if (!user) throw new Error('Email atau password salah, atau akun belum terdaftar.');
    db.currentUserId = user.id;
    saveLocalDB(db);
    return buildResp();
  }

  if (url === '/api/auth/logout' && method === 'POST') {
    db.currentUserId = null;
    saveLocalDB(db);
    return buildResp();
  }

  if (url === '/api/tasks' && method === 'POST') {
    const cleanCourse = (body.course || '').trim() || 'Umum';
    if (cleanCourse !== 'Umum' && !space.courses.includes(cleanCourse)) space.courses.push(cleanCourse);
    const newTask = {
      id: 't_' + Date.now(),
      title: (body.title || '').trim(),
      course: cleanCourse,
      deadline: body.deadline,
      priority: body.priority || 'Sedang',
      reminders: Array.isArray(body.reminders) ? body.reminders : ['H-3', 'H-1', '2 Jam'],
      notes: (body.notes || '').trim(),
      done: false
    };
    space.tasks.unshift(newTask);
    saveLocalDB(db);
    return { task: newTask, courses: space.courses };
  }

  if (url.startsWith('/api/tasks/') && method === 'PATCH') {
    const id = url.split('/').pop();
    const task = space.tasks.find((t) => t.id === id);
    if (!task) throw new Error('Tugas tidak ditemukan.');
    if (typeof body.done === 'boolean') task.done = body.done;
    saveLocalDB(db);
    return task;
  }

  if (url.startsWith('/api/tasks/') && method === 'DELETE') {
    const id = url.split('/').pop();
    space.tasks = space.tasks.filter((t) => t.id !== id);
    saveLocalDB(db);
    return { deleted: true };
  }

  if (url === '/api/groups' && method === 'POST') {
    const newGroup = { id: 'g_' + Date.now(), title: body.title.trim(), course: body.course.trim(), deadline: body.deadline, roles: body.roles || [] };
    space.groupTasks.unshift(newGroup);
    saveLocalDB(db);
    return newGroup;
  }

  if (url.startsWith('/api/groups/') && method === 'PATCH') {
    const parts = url.split('/');
    const grp = space.groupTasks.find((g) => g.id === parts[3]);
    const idx = Number(parts[5]);
    if (grp && grp.roles[idx]) grp.roles[idx].done = !grp.roles[idx].done;
    saveLocalDB(db);
    return grp;
  }

  if (url === '/api/settings' && method === 'PATCH') {
    space.settings = { ...space.settings, ...body };
    saveLocalDB(db);
    return space.settings;
  }

  if (url === '/api/courses' && method === 'POST') {
    const name = (body.name || '').trim();
    if (name && !space.courses.includes(name)) space.courses.push(name);
    saveLocalDB(db);
    return space.courses;
  }

  if (url.startsWith('/api/courses/') && method === 'DELETE') {
    const idx = Number(url.split('/').pop());
    if (idx >= 0 && idx < space.courses.length) space.courses.splice(idx, 1);
    saveLocalDB(db);
    return space.courses;
  }

  throw new Error('Endpoint tidak dikenal');
}

async function api(url, options = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return localApi(url, options);
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan server');
    return data;
  } catch (err) {
    if (err instanceof TypeError || err.message.includes('Failed to fetch')) {
      return localApi(url, options);
    }
    throw err;
  }
}

function playSplashAnimation(statusText = 'Memuat ruang kerjamu...', duration = 2700) {
  const overlay = document.getElementById('auth-splash-overlay');
  const statusEl = document.getElementById('splash-status');
  const fillEl = document.getElementById('splash-loader-fill');
  const pctEl = document.getElementById('splash-percent');
  if (!overlay) return Promise.resolve();

  statusEl.textContent = statusText;
  if (fillEl) fillEl.style.width = '1%';
  if (pctEl) pctEl.textContent = '1%';

  // Reset CSS animations cleanly on replay
  overlay.classList.remove('active');
  void overlay.offsetWidth;
  overlay.classList.add('active');

  const start = performance.now();
  return new Promise((resolve) => {
    function tick(now) {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      // Ease-out progress from 1 to 100%
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      const pct = Math.max(1, Math.min(100, Math.round(eased * 100)));
      if (fillEl) fillEl.style.width = `${pct}%`;
      if (pctEl) pctEl.textContent = `${pct}%`;

      if (ratio < 1) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          overlay.classList.remove('active');
          resolve();
        }, 220);
      }
    }
    requestAnimationFrame(tick);
  });
}

async function fetchInitialState() {
  try {
    const [fetched] = await Promise.all([
      api('/api/state'),
      playSplashAnimation('Menyiapkan NgingetIn...', 2800)
    ]);
    state = fetched;
    renderAll();
  } catch (err) {
    showToast(err.message);
  }
}

function offsetDateISO(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function playSuccessChime() {
  if (!state.settings.soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.08, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.26);
    });
  } catch {
    // Ignore audio restriction
  }
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

function getDeadlineMeta(task) {
  if (task.done) return { label: 'Selesai', badgeClass: 'badge-done', level: 'done', hoursLeft: 9999 };
  const diffMs = new Date(task.deadline).getTime() - Date.now();
  const hours = diffMs / (1000 * 60 * 60);
  if (hours <= 0) return { label: 'Terlewat!', badgeClass: 'badge-red', level: 'critical', hoursLeft: hours };
  if (hours <= 3) {
    const mins = Math.max(1, Math.round(diffMs / 60000));
    return { label: mins < 60 ? `${mins} Menit Lagi` : 'H-2 Jam', badgeClass: 'badge-red', level: 'critical', hoursLeft: hours };
  }
  if (hours <= 24) return { label: 'Hari Ini / H-1', badgeClass: 'badge-yellow', level: 'warn', hoursLeft: hours };
  const days = Math.ceil(hours / 24);
  if (days <= 3) return { label: `H-${days} Hari`, badgeClass: 'badge-yellow', level: 'warn', hoursLeft: hours };
  return { label: `${days} Hari Lagi`, badgeClass: 'badge-teal', level: 'safe', hoursLeft: hours };
}

function formatReadableDate(isoStr) {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }) +
    ' · ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createTaskCard(task) {
  const meta = getDeadlineMeta(task);
  const card = document.createElement('div');
  card.className = `task-card lvl-${meta.level} ${task.done ? 'is-done' : ''}`;
  card.innerHTML = `
    <button class="task-check-btn" aria-label="${task.done ? 'Batalkan selesai' : 'Tandai selesai'}">
      <span class="check-circle">${task.done ? '✓' : ''}</span>
    </button>
    <div class="task-body">
      <div class="task-top-meta">
        <span class="course-chip">${escapeHtml(task.course)}</span>
        <span class="status-badge ${meta.badgeClass}">${meta.label}</span>
      </div>
      <div class="task-title">${escapeHtml(task.title)}</div>
      <div class="task-meta-line">
        <span>🕒 ${formatReadableDate(task.deadline)}</span>
        <span>• ${escapeHtml(task.priority)}</span>
      </div>
    </div>
  `;

  card.querySelector('.task-check-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleTaskDone(task.id);
  });
  card.addEventListener('click', () => openTaskDetail(task.id));
  return card;
}

async function toggleTaskDone(id) {
  const t = state.tasks.find((item) => item.id === id);
  if (!t) return;
  try {
    const updated = await api(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ done: !t.done })
    });
    t.done = updated.done;
    renderAll();
    if (t.done) {
      playSuccessChime();
      showToast(`Mantap! "${t.title}" selesai 🎉`);
    } else {
      showToast('Tugas dikembalikan ke daftar aktif');
    }
  } catch (err) {
    showToast(err.message);
  }
}

function renderAll() {
  applyModeThemeAndAuth();
  renderHome();
  renderAllTasks();
  renderCalendar();
  renderGroupTasks();
  renderCoursesSettings();
  renderNotificationsBadge();
}

function applyModeThemeAndAuth() {
  const s = state.settings;
  const mode = s.viewMode === 'desktop' ? 'desktop' : 'mobile';

  document.body.classList.remove('mode-mobile', 'mode-desktop');
  document.body.classList.add(`mode-${mode}`);
  document.body.classList.toggle('dark-mode', Boolean(s.darkMode));

  document.querySelectorAll('[data-viewmode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.viewmode === mode);
  });

  document.getElementById('pref-dark').checked = Boolean(s.darkMode);
  document.getElementById('pref-sound').checked = Boolean(s.soundEnabled);
  document.getElementById('pref-h3').checked = Boolean(s.defaultReminders?.h3);
  document.getElementById('pref-h1').checked = Boolean(s.defaultReminders?.h1);
  document.getElementById('pref-h2j').checked = Boolean(s.defaultReminders?.h2j);

  const user = state.currentUser;
  const headerAuthBtn = document.getElementById('header-auth-label');
  const heroBtn = document.getElementById('btn-hero-auth');
  const sidebarBox = document.getElementById('sidebar-user-box');
  const settingsAuthBox = document.getElementById('settings-auth-box');

  if (user) {
    document.getElementById('greeting-text').textContent = `Halo, ${user.name}!`;
    document.getElementById('greeting-sub').textContent = `${user.role} · Semua deadline tersinkronisasi di akunmu.`;
    heroBtn.textContent = `👤 ${user.role}`;
    headerAuthBtn.textContent = user.name.split(' ')[0];

    sidebarBox.innerHTML = `
      <div style="font-size:0.85rem;font-weight:700;">${escapeHtml(user.name)}</div>
      <div style="font-size:0.72rem;color:var(--text-muted);margin-bottom:8px;">${escapeHtml(user.email)}</div>
      <button type="button" class="btn-small-teal" style="width:100%;background:var(--bg-muted);color:var(--red-600);" onclick="logoutUser()">Keluar Akun</button>
    `;

    settingsAuthBox.innerHTML = `
      <div>
        <strong style="font-size:0.88rem;">${escapeHtml(user.name)}</strong>
        <div style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(user.email)} • ${escapeHtml(user.role)}</div>
      </div>
      <button type="button" class="btn-small-teal" style="background:var(--red-600);" onclick="logoutUser()">Keluar</button>
    `;
  } else {
    document.getElementById('greeting-text').textContent = 'Halo, Tamu (Guest)!';
    document.getElementById('greeting-sub').textContent = 'Anda sedang memakai Mode Guest. Daftar/Masuk agar data punya akun sendiri.';
    heroBtn.textContent = 'Mode Guest · Masuk / Daftar';
    headerAuthBtn.textContent = 'Masuk / Daftar';

    sidebarBox.innerHTML = `
      <div style="font-size:0.84rem;font-weight:700;">Mode Tamu (Guest)</div>
      <div style="font-size:0.72rem;color:var(--text-muted);margin-bottom:8px;">Belum masuk ke akun</div>
      <button type="button" class="btn-small-teal" style="width:100%;" onclick="openAuthModal('login')">Masuk / Daftar</button>
    `;

    settingsAuthBox.innerHTML = `
      <div>
        <strong style="font-size:0.88rem;">Mode Tamu (Guest)</strong>
        <div style="font-size:0.75rem;color:var(--text-muted);">Belum login. Masuk atau buat akun baru.</div>
      </div>
      <button type="button" class="btn-small-teal" onclick="openAuthModal('login')">Masuk / Daftar</button>
    `;
  }

  const total = state.tasks.length;
  const doneCount = state.tasks.filter((t) => t.done).length;
  const pct = total === 0 ? 0 : Math.round((doneCount / total) * 100);
  document.getElementById('progress-count').textContent = `${doneCount} dari ${total} Selesai (${pct}%)`;
  document.getElementById('progress-fill').style.width = `${pct}%`;
}

function renderHome() {
  const sortedActive = state.tasks
    .filter((t) => !t.done)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

  const urgent = sortedActive.filter((t) => getDeadlineMeta(t).hoursLeft <= 48);
  const upcoming = sortedActive.filter((t) => getDeadlineMeta(t).hoursLeft > 48);

  document.getElementById('stat-urgent-num').textContent = urgent.length;
  document.getElementById('stat-active-num').textContent = sortedActive.length;
  document.getElementById('stat-done-num').textContent = state.tasks.filter((t) => t.done).length;

  const urgentEl = document.getElementById('home-urgent-list');
  urgentEl.innerHTML = '';
  if (urgent.length === 0) {
    urgentEl.innerHTML = '<div class="empty-state">Tidak ada tugas mendesak dalam 48 jam ke depan. Mantap!</div>';
  } else {
    urgent.forEach((t) => urgentEl.appendChild(createTaskCard(t)));
  }

  const upcomingEl = document.getElementById('home-upcoming-list');
  upcomingEl.innerHTML = '';
  document.getElementById('upcoming-badge').textContent = upcoming.length;
  if (upcoming.length === 0) {
    upcomingEl.innerHTML = '<div class="empty-state">Belum ada tugas mendatang lainnya.</div>';
  } else {
    upcoming.slice(0, 4).forEach((t) => upcomingEl.appendChild(createTaskCard(t)));
  }
}

function renderAllTasks() {
  const listEl = document.getElementById('all-tasks-list');
  listEl.innerHTML = '';

  const filtered = state.tasks
    .filter((t) => {
      const q = searchQuery.trim().toLowerCase();
      if (q && !t.title.toLowerCase().includes(q) && !t.course.toLowerCase().includes(q)) return false;
      if (currentFilter === 'urgent') return !t.done && getDeadlineMeta(t).hoursLeft <= 48;
      if (currentFilter === 'high') return !t.done && t.priority === 'Tinggi';
      if (currentFilter === 'done') return t.done;
      return true;
    })
    .sort((a, b) => Number(a.done) - Number(b.done) || new Date(a.deadline) - new Date(b.deadline));

  if (filtered.length === 0) {
    listEl.innerHTML = '<div class="empty-state">Tidak ada tugas yang cocok dengan filter ini.</div>';
    return;
  }
  filtered.forEach((t) => listEl.appendChild(createTaskCard(t)));
}

function renderCalendar() {
  const year = calViewDate.getFullYear();
  const month = calViewDate.getMonth();
  const monthName = calViewDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  document.getElementById('cal-month-label').textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = document.getElementById('cal-grid');
  grid.innerHTML = '';

  for (let i = 0; i < firstDay; i++) grid.appendChild(document.createElement('div'));

  const todayISO = new Date().toISOString().slice(0, 10);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayTasks = state.tasks.filter((t) => !t.done && t.deadline.startsWith(iso));

    const btn = document.createElement('button');
    btn.className = 'cal-day';
    if (iso === selectedCalDate) btn.classList.add('selected');
    if (iso === todayISO) btn.classList.add('is-today');

    let dotsHtml = '';
    if (dayTasks.length > 0) {
      dotsHtml = '<div class="cal-dots">' + dayTasks.slice(0, 3).map((t) => {
        const lvl = getDeadlineMeta(t).level;
        const cls = lvl === 'critical' ? 'dot-red' : lvl === 'warn' ? 'dot-yellow' : 'dot-teal';
        return `<span class="dot ${cls}"></span>`;
      }).join('') + '</div>';
    }

    btn.innerHTML = `<span>${d}</span>${dotsHtml}`;
    btn.addEventListener('click', () => {
      selectedCalDate = iso;
      renderCalendar();
    });
    grid.appendChild(btn);
  }

  const selDateObj = new Date(selectedCalDate + 'T00:00:00');
  document.getElementById('cal-selected-title').textContent =
    'Deadline: ' + selDateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  const calTasks = state.tasks.filter((t) => t.deadline.startsWith(selectedCalDate));
  const calListEl = document.getElementById('cal-tasks-list');
  calListEl.innerHTML = '';
  if (calTasks.length === 0) {
    calListEl.innerHTML = '<div class="empty-state">Tidak ada deadline pada tanggal ini.</div>';
  } else {
    calTasks.forEach((t) => calListEl.appendChild(createTaskCard(t)));
  }
}

function renderGroupTasks() {
  const container = document.getElementById('group-tasks-list');
  container.innerHTML = '';
  if (state.groupTasks.length === 0) {
    container.innerHTML = '<div class="empty-state">Belum ada proyek kelompok. Tekan "+ Proyek" untuk membuat.</div>';
    return;
  }

  state.groupTasks.forEach((grp) => {
    const doneRoles = grp.roles.filter((r) => r.done).length;
    const card = document.createElement('div');
    card.className = 'group-card';
    card.innerHTML = `
      <div class="task-top-meta">
        <span class="course-chip">${escapeHtml(grp.course)}</span>
        <span class="status-badge badge-teal">${doneRoles}/${grp.roles.length} Peran Selesai</span>
      </div>
      <div class="task-title">${escapeHtml(grp.title)}</div>
      <div class="task-meta-line">📅 Tenggat Internal: ${escapeHtml(grp.deadline)}</div>
      <div class="role-list"></div>
    `;
    const roleList = card.querySelector('.role-list');
    grp.roles.forEach((role, idx) => {
      const item = document.createElement('div');
      item.className = `role-item ${role.done ? 'done' : ''}`;
      item.innerHTML = `<span>${escapeHtml(role.name)}</span><strong>${role.done ? '✓ Selesai' : '○ Proses'}</strong>`;
      item.addEventListener('click', async () => {
        try {
          const updated = await api(`/api/groups/${grp.id}/roles/${idx}`, { method: 'PATCH' });
          grp.roles = updated.roles;
          renderGroupTasks();
          if (grp.roles[idx].done) playSuccessChime();
        } catch (err) {
          showToast(err.message);
        }
      });
      roleList.appendChild(item);
    });
    container.appendChild(card);
  });
}

function renderCoursesSettings() {
  const datalist = document.getElementById('course-datalist');
  if (datalist) {
    datalist.innerHTML = state.courses.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('');
  }

  const list = document.getElementById('courses-chip-list');
  list.innerHTML = '';
  if (state.courses.length === 0) {
    list.innerHTML = '<span style="font-size:0.78rem;color:var(--text-muted);">Belum ada mata kuliah. Tambahkan di bawah atau langsung saat membuat tugas.</span>';
    return;
  }
  state.courses.forEach((c, idx) => {
    const span = document.createElement('span');
    span.className = 'course-tag-rem';
    span.innerHTML = `${escapeHtml(c)} <button type="button" aria-label="Hapus ${escapeHtml(c)}">×</button>`;
    span.querySelector('button').addEventListener('click', async () => {
      try {
        state.courses = await api(`/api/courses/${idx}`, { method: 'DELETE' });
        renderCoursesSettings();
      } catch (err) {
        showToast(err.message);
      }
    });
    list.appendChild(span);
  });
}

function renderNotificationsBadge() {
  const activeAlerts = state.tasks.filter((t) => !t.done && getDeadlineMeta(t).hoursLeft <= 72);
  document.getElementById('notif-dot').classList.toggle('visible', activeAlerts.length > 0);
}

function openNotificationsModal() {
  const list = document.getElementById('notif-list');
  list.innerHTML = '';
  const alerts = state.tasks
    .filter((t) => !t.done && getDeadlineMeta(t).hoursLeft <= 72)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

  if (alerts.length === 0) {
    list.innerHTML = '<div class="empty-state">Semua deadline aman! Tidak ada pengingat mendesak.</div>';
  } else {
    alerts.forEach((t) => {
      const meta = getDeadlineMeta(t);
      const item = document.createElement('div');
      item.className = `notif-item level-${meta.level}`;
      item.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <strong style="font-size:0.86rem;">${escapeHtml(t.title)}</strong>
          <span class="status-badge ${meta.badgeClass}">${meta.label}</span>
        </div>
        <div style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(t.course)} • ${formatReadableDate(t.deadline)}</div>
        <div class="notif-actions">
          <button type="button" class="btn-snooze">Tunda 1 Jam</button>
          <button type="button" class="btn-done-notif">✓ Tandai Selesai</button>
        </div>
      `;
      item.querySelector('.btn-snooze').addEventListener('click', () => {
        showToast(`Pengingat "${t.title}" ditunda 1 jam`);
        closeOverlays();
      });
      item.querySelector('.btn-done-notif').addEventListener('click', async () => {
        await toggleTaskDone(t.id);
        openNotificationsModal();
      });
      list.appendChild(item);
    });
  }
  openOverlay('modal-notif');
}

function openTaskDetail(taskId) {
  const t = state.tasks.find((item) => item.id === taskId);
  if (!t) return;
  const meta = getDeadlineMeta(t);
  const body = document.getElementById('detail-body');
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <span class="course-chip">${escapeHtml(t.course)}</span>
      <span class="status-badge ${meta.badgeClass}">${meta.label}</span>
    </div>
    <h4 style="font-size:1.05rem;margin-bottom:6px;">${escapeHtml(t.title)}</h4>
    <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:8px;">
      🕒 ${formatReadableDate(t.deadline)} • Prioritas: <strong>${escapeHtml(t.priority)}</strong>
    </p>
    <p style="font-size:0.82rem;background:var(--bg-app);padding:10px;border-radius:10px;margin-bottom:10px;">
      📝 ${t.notes ? escapeHtml(t.notes) : 'Tidak ada catatan tambahan.'}
    </p>
    <p style="font-size:0.76rem;color:var(--text-muted);">
      🔔 Pengingat aktif: ${t.reminders.length ? t.reminders.join(', ') : 'Tidak ada'}
    </p>

    <div class="focus-timer-box">
      <div style="font-size:0.78rem;font-weight:700;">Mode Fokus Pomodoro</div>
      <div id="focus-timer-display" class="timer-display">${formatTimer(timerSeconds)}</div>
      <div class="timer-controls">
        <button type="button" id="btn-timer-toggle" class="btn-small-teal">${timerRunning ? 'Jeda' : 'Mulai Fokus'}</button>
        <button type="button" id="btn-timer-reset" class="close-btn" style="width:auto;padding:0 12px;font-size:0.78rem;">Reset</button>
      </div>
    </div>

    <button type="button" id="btn-detail-complete" class="btn-primary-full" style="margin-top:12px;">
      ${t.done ? 'Kembalikan ke Aktif' : '✓ Tandai Tugas Selesai'}
    </button>
    <button type="button" id="btn-detail-delete" class="btn-danger-outline">Hapus Tugas</button>
  `;

  body.querySelector('#btn-timer-toggle').addEventListener('click', toggleFocusTimer);
  body.querySelector('#btn-timer-reset').addEventListener('click', resetFocusTimer);
  body.querySelector('#btn-detail-complete').addEventListener('click', async () => {
    await toggleTaskDone(t.id);
    closeOverlays();
  });
  body.querySelector('#btn-detail-delete').addEventListener('click', async () => {
    try {
      await api(`/api/tasks/${t.id}`, { method: 'DELETE' });
      state.tasks = state.tasks.filter((x) => x.id !== t.id);
      renderAll();
      closeOverlays();
      showToast('Tugas dihapus');
    } catch (err) {
      showToast(err.message);
    }
  });

  openOverlay('modal-detail');
}

function formatTimer(sec) {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function toggleFocusTimer() {
  const btn = document.getElementById('btn-timer-toggle');
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;
    if (btn) btn.textContent = 'Lanjut Fokus';
    return;
  }
  timerRunning = true;
  if (btn) btn.textContent = 'Jeda';
  timerInterval = setInterval(() => {
    if (timerSeconds > 0) {
      timerSeconds--;
      const disp = document.getElementById('focus-timer-display');
      if (disp) disp.textContent = formatTimer(timerSeconds);
    } else {
      clearInterval(timerInterval);
      timerRunning = false;
      playSuccessChime();
      showToast('Sesi Fokus 25 menit selesai!');
    }
  }, 1000);
}

function resetFocusTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  timerSeconds = 25 * 60;
  const disp = document.getElementById('focus-timer-display');
  const btn = document.getElementById('btn-timer-toggle');
  if (disp) disp.textContent = formatTimer(timerSeconds);
  if (btn) btn.textContent = 'Mulai Fokus';
}

function openAuthModal(tab = 'login') {
  document.getElementById('login-error').classList.remove('visible');
  document.getElementById('reg-error').classList.remove('visible');
  switchAuthTab(tab);
  openOverlay('modal-auth');
}

function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.authtab === tab));
  document.getElementById('form-login').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('form-register').style.display = tab === 'register' ? 'block' : 'none';
}

async function logoutUser() {
  try {
    const nextState = await api('/api/auth/logout', { method: 'POST' });
    await playSplashAnimation('Beralih ke Mode Guest...', 2200);
    state = nextState;
    renderAll();
    showToast('Keluar dari akun. Sekarang dalam Mode Guest.');
  } catch (err) {
    showToast(err.message);
  }
}

window.openAuthModal = openAuthModal;
window.logoutUser = logoutUser;

function openAddTaskSheet() {
  document.getElementById('form-error').classList.remove('visible');
  document.getElementById('input-date').value = offsetDateISO(1);
  document.getElementById('chk-h3').checked = state.settings.defaultReminders.h3;
  document.getElementById('chk-h1').checked = state.settings.defaultReminders.h1;
  document.getElementById('chk-h2j').checked = state.settings.defaultReminders.h2j;
  openOverlay('sheet-add-task');
}

function openOverlay(id) {
  closeOverlays();
  document.getElementById('backdrop').classList.add('open');
  document.getElementById(id).classList.add('open');
}

function closeOverlays() {
  document.getElementById('backdrop').classList.remove('open');
  document.querySelectorAll('.bottom-sheet, .center-modal').forEach((el) => el.classList.remove('open'));
}

function switchTab(tabName) {
  currentTab = tabName;
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  document.getElementById(`tab-${tabName}`).classList.add('active');
  document.querySelectorAll('.nav-item, .side-nav-item').forEach((n) => n.classList.toggle('active', n.dataset.tab === tabName));
  document.getElementById('home-hero').classList.toggle('hidden', tabName !== 'home');

  const [title, sub] = TAB_TITLES[tabName] || TAB_TITLES.home;
  document.getElementById('desktop-page-title').textContent = title;
  document.getElementById('desktop-page-sub').textContent = sub;
}

async function setViewMode(mode) {
  try {
    state.settings = await api('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ viewMode: mode })
    });
    applyModeThemeAndAuth();
    showToast(`Tampilan diubah ke Mode ${mode === 'desktop' ? 'Desktop 🖥️' : 'Mobile 📱'}`);
  } catch (err) {
    showToast(err.message);
  }
}

function initEvents() {
  document.querySelectorAll('.nav-item, .side-nav-item, [data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab || btn.dataset.nav));
  });

  document.querySelectorAll('[data-viewmode]').forEach((btn) => {
    btn.addEventListener('click', () => setViewMode(btn.dataset.viewmode));
  });

  document.getElementById('btn-auth-header').addEventListener('click', () => {
    if (state.currentUser) switchTab('pengaturan');
    else openAuthModal('login');
  });
  document.getElementById('btn-hero-auth').addEventListener('click', () => {
    if (state.currentUser) switchTab('pengaturan');
    else openAuthModal('login');
  });

  document.querySelectorAll('.auth-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.authtab));
  });
  document.getElementById('btn-continue-guest').addEventListener('click', () => {
    closeOverlays();
    showToast('Melanjutkan dalam Mode Guest');
  });

  document.getElementById('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const errEl = document.getElementById('login-error');
    try {
      const nextState = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      e.target.reset();
      closeOverlays();
      await playSplashAnimation(`Selamat datang kembali, ${nextState.currentUser.name}!`, 2600);
      state = nextState;
      renderAll();
      showToast(`Masuk sebagai ${state.currentUser.name}`);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.add('visible');
    }
  });

  document.getElementById('form-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const role = document.getElementById('reg-role').value;
    const password = document.getElementById('reg-password').value;
    const errEl = document.getElementById('reg-error');
    try {
      const nextState = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, role, password })
      });
      e.target.reset();
      closeOverlays();
      await playSplashAnimation(`Menyiapkan akun baru untuk ${nextState.currentUser.name}...`, 2700);
      state = nextState;
      renderAll();
      showToast(`Akun baru siap! Silakan tambah mata kuliah & tugasmu.`);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.add('visible');
    }
  });

  document.getElementById('search-input').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderAllTasks();
  });
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      currentFilter = chip.dataset.filter;
      renderAllTasks();
    });
  });

  document.getElementById('cal-prev').addEventListener('click', () => {
    calViewDate.setMonth(calViewDate.getMonth() - 1);
    renderCalendar();
  });
  document.getElementById('cal-next').addEventListener('click', () => {
    calViewDate.setMonth(calViewDate.getMonth() + 1);
    renderCalendar();
  });

  document.getElementById('fab-add').addEventListener('click', openAddTaskSheet);
  document.getElementById('sidebar-add-btn').addEventListener('click', openAddTaskSheet);

  document.querySelectorAll('#priority-segment .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#priority-segment .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.getElementById('form-add-task').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('input-title').value.trim();
    const course = document.getElementById('input-course').value;
    const date = document.getElementById('input-date').value;
    const time = document.getElementById('input-time').value || '23:59';
    const notes = document.getElementById('input-notes').value.trim();
    const priority = document.querySelector('#priority-segment .seg-btn.active')?.dataset.val || 'Sedang';
    const errEl = document.getElementById('form-error');

    if (title.length < 3 || !date) {
      errEl.textContent = 'Mohon isi judul tugas (min. 3 karakter) dan tanggal deadline.';
      errEl.classList.add('visible');
      return;
    }
    errEl.classList.remove('visible');

    const reminders = [];
    if (document.getElementById('chk-h3').checked) reminders.push('H-3');
    if (document.getElementById('chk-h1').checked) reminders.push('H-1');
    if (document.getElementById('chk-h2j').checked) reminders.push('2 Jam');

    try {
      const res = await api('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ title, course, deadline: `${date}T${time}`, priority, reminders, notes })
      });
      state.tasks.unshift(res.task);
      state.courses = res.courses;
      renderAll();
      e.target.reset();
      closeOverlays();
      showToast('Tugas disimpan ke server & pengingat aktif!');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.add('visible');
    }
  });

  document.getElementById('btn-add-group').addEventListener('click', () => {
    document.getElementById('grp-deadline').value = offsetDateISO(4);
    openOverlay('modal-group');
  });

  document.getElementById('form-add-group').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('grp-title').value.trim();
    const course = document.getElementById('grp-course').value.trim();
    const deadline = document.getElementById('grp-deadline').value;
    const rolesRaw = document.getElementById('grp-roles').value;
    if (!title || !course || !deadline) {
      showToast('Lengkapi nama proyek, mata kuliah, dan tenggat');
      return;
    }
    const roles = rolesRaw.split(',').map((r) => r.trim()).filter(Boolean).map((name) => ({ name, done: false }));
    try {
      const created = await api('/api/groups', {
        method: 'POST',
        body: JSON.stringify({ title, course, deadline, roles })
      });
      state.groupTasks.unshift(created);
      renderGroupTasks();
      e.target.reset();
      closeOverlays();
      showToast('Proyek kelompok disimpan!');
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById('btn-notif').addEventListener('click', openNotificationsModal);
  document.getElementById('btn-open-focus-quick').addEventListener('click', () => {
    const firstActive = state.tasks.find((t) => !t.done);
    if (firstActive) openTaskDetail(firstActive.id);
    else showToast('Semua tugas sudah selesai!');
  });

  document.getElementById('pref-dark').addEventListener('change', async (e) => {
    state.settings = await api('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ darkMode: e.target.checked })
    });
    applyModeThemeAndAuth();
  });
  document.getElementById('pref-sound').addEventListener('change', async (e) => {
    state.settings = await api('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ soundEnabled: e.target.checked })
    });
  });
  ['h3', 'h1', 'h2j'].forEach((k) => {
    document.getElementById(`pref-${k}`).addEventListener('change', async (e) => {
      const next = { ...state.settings.defaultReminders, [k]: e.target.checked };
      state.settings = await api('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({ defaultReminders: next })
      });
    });
  });

  document.getElementById('btn-add-course').addEventListener('click', async () => {
    const input = document.getElementById('new-course-input');
    const name = input.value.trim();
    if (!name) return;
    try {
      state.courses = await api('/api/courses', { method: 'POST', body: JSON.stringify({ name }) });
      renderCoursesSettings();
      input.value = '';
      showToast('Mata kuliah ditambahkan');
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById('backdrop').addEventListener('click', closeOverlays);
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', closeOverlays);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initEvents();
  fetchInitialState();
});
