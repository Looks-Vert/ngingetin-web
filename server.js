const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function offsetDateISO(daysOffset, timeStr = '23:59') {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}T${timeStr}`;
}

function defaultSettings(viewMode = 'mobile') {
  return {
    viewMode,
    darkMode: false,
    soundEnabled: true,
    defaultReminders: { h3: true, h1: true, h2j: true }
  };
}

function createGuestSeedData() {
  const now = new Date();
  const twoHoursLater = new Date(now.getTime() + 95 * 60 * 1000);
  const twoHoursISO = `${twoHoursLater.getFullYear()}-${String(twoHoursLater.getMonth() + 1).padStart(2, '0')}-${String(twoHoursLater.getDate()).padStart(2, '0')}T${String(twoHoursLater.getHours()).padStart(2, '0')}:${String(twoHoursLater.getMinutes()).padStart(2, '0')}`;

  return {
    settings: defaultSettings('mobile'),
    courses: [
      'Interaksi Manusia & Komputer',
      'Pengantar Bisnis',
      'Basis Data Lanjut',
      'Rekayasa Perangkat Lunak',
      'Jaringan Komputer'
    ],
    tasks: [
      {
        id: 't1',
        title: 'Tugas Besar UI/UX: Prototype & Flow',
        course: 'Interaksi Manusia & Komputer',
        deadline: twoHoursISO,
        priority: 'Tinggi',
        reminders: ['H-3', 'H-1', '2 Jam'],
        notes: 'Export PDF & kumpulkan di Google Drive UAS.',
        done: false
      },
      {
        id: 't2',
        title: 'Makalah Pengantar Bisnis',
        course: 'Pengantar Bisnis',
        deadline: offsetDateISO(1, '23:59'),
        priority: 'Tinggi',
        reminders: ['H-3', 'H-1', '2 Jam'],
        notes: 'Minimal 10 halaman + daftar pustaka APA.',
        done: false
      },
      {
        id: 't3',
        title: 'Normalisasi ERD Studi Kasus Kampus',
        course: 'Basis Data Lanjut',
        deadline: offsetDateISO(3, '18:00'),
        priority: 'Sedang',
        reminders: ['H-3', 'H-1'],
        notes: 'Gunakan draw.io atau Lucidchart.',
        done: false
      },
      {
        id: 't4',
        title: 'Review Jurnal Agile & Scrum',
        course: 'Rekayasa Perangkat Lunak',
        deadline: offsetDateISO(5, '21:00'),
        priority: 'Rendah',
        reminders: ['H-1'],
        notes: 'Ringkasan 2 halaman.',
        done: false
      },
      {
        id: 't5',
        title: 'Praktikum Subnetting IPv4',
        course: 'Jaringan Komputer',
        deadline: offsetDateISO(-1, '17:00'),
        priority: 'Sedang',
        reminders: ['H-1'],
        notes: 'Sudah diunggah ke e-learning.',
        done: true
      }
    ],
    groupTasks: [
      {
        id: 'g1',
        title: 'Presentasi Studi Kasus Design Thinking',
        course: 'Interaksi Manusia & Komputer',
        deadline: offsetDateISO(2, '20:00').slice(0, 10),
        roles: [
          { name: 'Ketua & Flow (Tamu 1)', done: true },
          { name: 'Riset & Persona (Tamu 2)', done: true },
          { name: 'Prototype UI (Tamu 3)', done: false },
          { name: 'Slide PPTX (Tamu 4)', done: false }
        ]
      }
    ]
  };
}

function createEmptyUserData(viewMode = 'mobile') {
  return {
    settings: defaultSettings(viewMode),
    courses: [],
    tasks: [],
    groupTasks: []
  };
}

function createSeedDB() {
  return {
    users: [],
    currentUserId: null,
    guestData: createGuestSeedData()
  };
}

function readDB() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDB();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  // Migrate old structure cleanly if needed
  if (!parsed.guestData) {
    const seed = createSeedDB();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  return parsed;
}

function writeDB(data) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function getActiveContext(db) {
  if (db.currentUserId) {
    const user = (db.users || []).find((u) => u.id === db.currentUserId);
    if (user) {
      if (!user.data) user.data = createEmptyUserData();
      return { user, space: user.data };
    }
  }
  return { user: null, space: db.guestData };
}

function buildStateResponse(db) {
  const { user, space } = getActiveContext(db);
  return {
    currentUser: user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null,
    settings: space.settings,
    courses: space.courses,
    tasks: space.tasks,
    groupTasks: space.groupTasks
  };
}

// REST API Endpoints
app.get('/api/state', (req, res) => {
  const db = readDB();
  res.json(buildStateResponse(db));
});

app.post('/api/auth/register', (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const role = (req.body.role || 'Mahasiswa Aktif').trim();

  if (name.length < 2 || !email.includes('@') || password.length < 4) {
    return res.status(400).json({ error: 'Nama (min. 2 huruf), email valid, dan password (min. 4 karakter) wajib diisi.' });
  }

  const db = readDB();
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk.' });
  }

  const currentViewMode = db.guestData?.settings?.viewMode || 'mobile';
  const newUser = {
    id: 'u_' + Date.now(),
    name,
    email,
    password,
    role,
    data: createEmptyUserData(currentViewMode)
  };

  db.users.push(newUser);
  db.currentUserId = newUser.id;
  writeDB(db);
  res.status(201).json(buildStateResponse(db));
});

app.post('/api/auth/login', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const db = readDB();
  const user = db.users.find((u) => u.email === email && u.password === password);
  if (!user) {
    return res.status(401).json({ error: 'Email atau password salah, atau akun belum terdaftar.' });
  }
  db.currentUserId = user.id;
  writeDB(db);
  res.json(buildStateResponse(db));
});

app.post('/api/auth/logout', (req, res) => {
  const db = readDB();
  db.currentUserId = null;
  writeDB(db);
  res.json(buildStateResponse(db));
});

app.post('/api/tasks', (req, res) => {
  const { title, course, deadline, priority, reminders, notes } = req.body;
  if (!title || title.trim().length < 3 || !deadline) {
    return res.status(400).json({ error: 'Judul (min. 3 karakter) dan deadline wajib diisi.' });
  }
  const db = readDB();
  const { space } = getActiveContext(db);
  const cleanCourse = (course || '').trim() || 'Umum';
  if (cleanCourse !== 'Umum' && !space.courses.includes(cleanCourse)) {
    space.courses.push(cleanCourse);
  }
  const newTask = {
    id: 't_' + Date.now(),
    title: title.trim(),
    course: cleanCourse,
    deadline,
    priority: priority || 'Sedang',
    reminders: Array.isArray(reminders) ? reminders : ['H-3', 'H-1', '2 Jam'],
    notes: notes ? notes.trim() : '',
    done: false
  };
  space.tasks.unshift(newTask);
  writeDB(db);
  res.status(201).json({ task: newTask, courses: space.courses });
});

app.patch('/api/tasks/:id', (req, res) => {
  const db = readDB();
  const { space } = getActiveContext(db);
  const task = space.tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
  if (typeof req.body.done === 'boolean') task.done = req.body.done;
  writeDB(db);
  res.json(task);
});

app.delete('/api/tasks/:id', (req, res) => {
  const db = readDB();
  const { space } = getActiveContext(db);
  const before = space.tasks.length;
  space.tasks = space.tasks.filter((t) => t.id !== req.params.id);
  if (space.tasks.length === before) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
  writeDB(db);
  res.json({ deleted: true });
});

app.post('/api/groups', (req, res) => {
  const { title, course, deadline, roles } = req.body;
  if (!title || !course || !deadline) {
    return res.status(400).json({ error: 'Data proyek kelompok tidak lengkap.' });
  }
  const db = readDB();
  const { space } = getActiveContext(db);
  const newGroup = {
    id: 'g_' + Date.now(),
    title: title.trim(),
    course: course.trim(),
    deadline,
    roles: Array.isArray(roles) ? roles : []
  };
  space.groupTasks.unshift(newGroup);
  writeDB(db);
  res.status(201).json(newGroup);
});

app.patch('/api/groups/:id/roles/:index', (req, res) => {
  const db = readDB();
  const { space } = getActiveContext(db);
  const grp = space.groupTasks.find((g) => g.id === req.params.id);
  const idx = Number(req.params.index);
  if (!grp || !grp.roles[idx]) return res.status(404).json({ error: 'Peran tidak ditemukan.' });
  grp.roles[idx].done = !grp.roles[idx].done;
  writeDB(db);
  res.json(grp);
});

app.patch('/api/settings', (req, res) => {
  const db = readDB();
  const { space } = getActiveContext(db);
  space.settings = { ...space.settings, ...req.body };
  writeDB(db);
  res.json(space.settings);
});

app.post('/api/courses', (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Nama mata kuliah kosong.' });
  const db = readDB();
  const { space } = getActiveContext(db);
  if (!space.courses.includes(name)) space.courses.push(name);
  writeDB(db);
  res.json(space.courses);
});

app.delete('/api/courses/:index', (req, res) => {
  const db = readDB();
  const { space } = getActiveContext(db);
  const idx = Number(req.params.index);
  if (idx >= 0 && idx < space.courses.length) space.courses.splice(idx, 1);
  writeDB(db);
  res.json(space.courses);
});

app.listen(PORT, () => {
  console.log(`NgingetIn server berjalan di http://localhost:${PORT}`);
});
