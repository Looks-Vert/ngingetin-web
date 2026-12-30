# Panduan Menjalankan Aplikasi Web **NgingetIn**

**NgingetIn: Teman Pengingat Tugasmu** adalah aplikasi web pengelola deadline tugas mahasiswa berbasis **Node.js + Express** yang mendukung **Mode Mobile** dan **Mode Desktop**, serta sistem akun **Guest, Daftar, dan Masuk** dengan penyimpanan JSON terisolasi per akun.

---

## 1. Prasyarat Sistem
- **Node.js** versi 18 atau lebih baru (disarankan v20+).  
  Cek di terminal/CMD/PowerShell:
  ```bash
  node -v
  npm -v
  ```
- Browser modern (Google Chrome, Microsoft Edge, atau Firefox).

---

## 2. Cara Menjalankan Aplikasi
1. **Ekstrak** file `.zip` proyek ini ke folder tujuan (misal: `ngingetin-app`).
2. **Buka Terminal / PowerShell / Command Prompt** di dalam folder `ngingetin-app`.
3. *(Opsional jika folder `node_modules` tidak disertakan saat ZIP)* Instal dependency:
   ```bash
   npm install
   ```
4. **Jalankan server**:
   ```bash
   npm start
   ```
   Jika berhasil, akan muncul pesan:
   `NgingetIn server berjalan di http://localhost:3000`
5. **Buka browser** dan akses alamat:
   ```
   http://localhost:3000
   ```

---

## 3. Fitur Utama yang Dapat Diuji
- **Animasi Splash & Login**: Animasi logo NgingetIn, huruf per huruf, slogan, dan loading `1% – 100%` saat membuka aplikasi, login, daftar, atau keluar.
- **Mode Guest vs Akun Sendiri**:
  - Awal masuk berada di **Mode Guest** (berisi data contoh agar langsung bisa dieksplorasi).
  - Klik **Masuk / Daftar** untuk membuat akun baru (data akun baru dimulai dari 0 / kosong dan tersimpan terpisah di `data/db.json`).
- **Switch Mode Tampilan (`📱 Mobile` ↔ `🖥️ Desktop`)**:
  - Klik tombol **📱 / 🖥️** di pojok kanan atas header (atau di menu **Pengaturan**) untuk melihat tampilan **Mobile (Bottom Nav + FAB)** dan **Desktop (Sidebar + Dasbor 2 Kolom)**.
- **Sticky Header**: Di Mode Mobile, bilah header atas tetap menempel saat halaman digulir.
- **5 Menu Utama**: `Home`, `Tugas` (cari & filter), `Kalender` (dot warna deadline), `Kelompok` (pembagian peran tim), dan `Pengaturan` (Dark Mode, suara *chime*, pengingat default, kelola mata kuliah).
- **Mode Fokus (Pomodoro 25 Menit)**: Klik kartu **Mode Fokus** di Home atau klik tugas mana saja untuk membuka timer fokus.

---

## 4. Menghentikan Server
Tekan `Ctrl + C` di terminal tempat server berjalan.
