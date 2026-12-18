# SELARAS — Platform Kolaborasi Proyek, Manajemen Beban Kerja, dan Ringkasan Aktivitas Tim

> AXIS 2026 | Frontend Development Competition | GALAKSI 2026

**Kategori:** C. Collaborative Digital Enterprise Platform

**Tim:** [Isi sebelum pengumpulan: Nama Tim]

**Perguruan Tinggi:** [Isi sebelum pengumpulan: Nama Perguruan Tinggi]

**Status proyek:** Siap dinilai

## 1. Ringkasan Proyek

Tim lintas fungsi di organisasi, perusahaan rintisan, maupun unit kampus sering menghadapi koordinasi proyek yang tersebar di berbagai kanal percakapan, ketimpangan beban kerja antaranggota, serta keterlambatan tenggat yang baru disadari di akhir periode. Akibatnya, manajer proyek kesulitan memantau progres secara menyeluruh dan anggota tim tidak memiliki satu sumber kebenaran untuk prioritas harian mereka.

**SELARAS** hadir sebagai platform kolaborasi kerja digital berbasis web yang menyatukan manajemen proyek, daftar tugas lintas proyek, kalender tenggat, pemantauan beban kerja anggota tim, dan ringkasan aktivitas dalam satu ruang kerja yang ringkas, responsif, dan ramah aksesibilitas. Dengan fitur perpindahan peran pengguna aktif secara instan, notifikasi tenggat, pencarian/penyaringan lintas halaman, serta ekspor laporan cetak/Excel (`.xlsx`), SELARAS membantu tim menjaga transparansi progres dan keseimbangan beban kerja tanpa kompleksitas berlebihan.

## 2. Kategori Studi Kasus

Kategori yang dipilih:

- **A. Business & Enterprise Digitalization:** digitalisasi proses bisnis, produk, transaksi, dan persediaan.
- **B. Organizational Management & Governance:** pengajuan layanan, persetujuan, dan pemantauan administrasi organisasi.
- **C. Collaborative Digital Enterprise Platform:** manajemen proyek, kolaborasi, pembagian tugas, dan ringkasan aktivitas.

**Kategori terpilih:** **C. Collaborative Digital Enterprise Platform** — SELARAS secara langsung menjawab kebutuhan kolaborasi tim modern melalui pengelolaan proyek terstruktur, pembagian dan pelacakan tugas per anggota, pemantauan beban kerja, catatan diskusi pada detail tugas, serta ringkasan aktivitas dan laporan kinerja yang dapat dicetak maupun diekspor.

## 3. Fitur Utama

| No. | Fitur | Peran pengguna | Keterangan |
| --- | --- | --- | --- |
| 1 | Navigasi ruang kerja terpadu (7 halaman, View Transitions API, & mode gelap/terang) | Semua anggota tim | Akses cepat ke 7 halaman dengan transisi *Quiet Spatial Blur* + *Depth Zoom*, *Circular Theme Ripple*, **Global Command Palette (`⌘K` / `Ctrl+K`)**, shortcut buat tugas cepat (`C`), modal pintasan (`?`), efek suara taktil Web Audio API (toggle mute), serta *skip-to-content*. |
| 2 | Multi-view tugas (**Daftar \| Kanban \| Peta Proses**), pencarian, & tambah cepat | Koordinator & anggota tim | 3 mode tampilan di **Semua Tugas**: **Daftar**, **Kanban** (drag-and-drop & tambah cepat inline), dan **Peta Proses (Process Genealogy Tree)** dengan 5-Status Colors (`green`/`red`/`yellow`/`blue`/`gray`), 4 Stage horizontal, serta kontrol zoom (`50%`–`150%`). Dilengkapi pencarian (`/`), filter proyek/status/tenggat, dan kartu *Editorial Alert*. |
| 3 | Manajemen proyek, **Task Dependency**, **Blocker Reason**, & detail kolaborasi | Koordinator & anggota tim | CRUD proyek, sub-tugas, komentar & lampiran pada `TaskDetailDrawer`, **Task Dependency** (deteksi circular dependency), **Blocker Reason wajib isi** (min. 5 karakter) yang mencegah penyelesaian tugas terhambat, serta validasi tenggat tugas terhadap tenggat proyek di `TaskFormModal`. |
| 4 | Visualisasi progres, **Capacity Soft Guard**, & penyeimbangan 1-klik | Pimpinan proyek & anggota tim | Dial 40-tick `TickGauge`, `ActiveTaskBarChart`, sparkline 7 hari, **Capacity Soft Guard** (peringatan overload real-time saat assign/reassign tugas), **Deteksi Beban Timpang & Penyeimbangan 1-Klik**, workload meter, serta kalender bulanan interaktif. |
| 5 | Arsitektur Micro-Kernel + Plugin, notifikasi WA/Email, & **Export/Import JSON** | Semua anggota tim & juri | Arsitektur ekstensi `EventBus`, `PluginRegistry`, dan `<PluginSlot />` dengan 2 plugin aktif (`process-tree` dan `notification-handoff` untuk tombol **Kirim WA** `wa.me` & **Kirim Email** `mailto:`). Dilengkapi perpindahan pengguna aktif, ekspor Excel (`.xlsx`), **Export/Import JSON** bervalidasi, cetak ramah mode terang, dan reset data demo. |

## 4. Teknologi yang Digunakan

- **Teknologi frontend:** React 19 (`react` ^19.3.1, `react-dom` ^19.3.1), Vite 8 (`vite` ^8.4.1, `@vitejs/plugin-react` ^6.3.1), Tailwind CSS v4 (`tailwindcss` ^4.3.5, `@tailwindcss/vite` ^4.3.5), dan Lucide React (`lucide-react` ^1.87.0) untuk ikonografi.
- **Pengujian otomatis:** Vitest (`vitest` devDependency) untuk unit testing deterministik pada core plugin host, logika Peta Proses, task guards, backup JSON, dan plugin notifikasi.
- **Sumber data:** Data simulasi kolaborasi realistis (3 proyek, 5 anggota tim, daftar tugas, komentar, dan log aktivitas) yang dipersistensikan secara lokal di `localStorage` dengan tombol **Reset Data Demo** untuk mengembalikan kondisi awal kapan saja.
- **Hosting:** [Isi sebelum pengumpulan: Nama layanan hosting, mis. Vercel / Netlify / Cloudflare Pages]

## 5. Alur Pengguna

1. **Memantau ringkasan harian:** Pengguna membuka halaman **Ringkasan** untuk melihat KPI tugas aktif, progres penyelesaian (`TickGauge`), distribusi beban kerja (`ActiveTaskBarChart`), serta daftar tugas prioritas yang perlu segera ditindaklanjuti.
2. **Mengelola proyek dan tugas:** Dari halaman **Proyek** atau **Semua Tugas**, pengguna membuat proyek baru atau menambah tugas lengkap dengan penanggung jawab dan tenggat waktu, lalu memfilter tugas berdasarkan status, proyek, atau keterlambatan.
3. **Berkolaborasi pada detail tugas:** Pengguna mengklik kartu/baris tugas untuk membuka laci detail tugas, memperbarui informasi, menandai status selesai, atau menambahkan komentar tindak lanjut yang otomatis tercatat di log aktivitas.
4. **Memantau jadwal & beban kerja tim:** Pengguna membuka **Kalender** untuk melihat sebaran tenggat bulanan dan **Anggota Tim** untuk mengevaluasi beban kerja masing-masing anggota serta menambah/mengelola data anggota.
5. **Beralih peran & mengunduh laporan:** Pengguna dapat berganti peran melalui menu **Pilih Pengguna Aktif** di bilah atas, memantau notifikasi, lalu membuka **Aktivitas & Laporan** untuk meninjau riwayat kolaborasi, mencetak laporan, atau mengekspor data ke Excel (`.xlsx`).

## 6. Menjalankan Karya

### Prasyarat
- Node.js versi **20.x** atau lebih baru (disarankan LTS) beserta `npm`.

### Instalasi dan Menjalankan Lokal

```bash
# 1. Instal seluruh dependensi
npm install

# 2. Jalankan server pengembangan lokal
npm run dev
```

Buka URL lokal yang ditampilkan Vite di terminal (umumnya `http://localhost:5173`).

### Build Produksi, Pengujian, dan Pratinjau

```bash
# Jalankan seluruh unit test otomatis (Vitest)
npm run test

# Bangun berkas produksi ke folder dist/
npm run build

# Pratinjau hasil build produksi secara lokal
npm run preview
```

## 7. Pengujian Fungsional

| Skenario | Hasil yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- |
| Buka menu utama (7 halaman navigasi) | Setiap halaman tujuan tampil dengan judul utama dan transisi halus | Seluruh 7 halaman (Ringkasan, Proyek, Semua Tugas, Kalender, Anggota Tim, Aktivitas & Laporan, Panduan) tampil sesuai navigasi | Lulus |
| Coba fitur utama (CRUD proyek/tugas, filter, komentar, reset demo) | Data langsung terbarui, tersimpan di `localStorage`, dan notifikasi toast muncul | Penambahan, penyuntingan, perubahan status, komentar tugas, filter, ekspor Excel (`.xlsx`), dan reset data demo berjalan konsisten | Lulus |
| Navigasi papan ketik & aksesibilitas | Skip-to-content, focus trap modal/laci, navigasi panah menu pengguna, dan tombol `Escape` berfungsi | Fokus terjaga di dalam modal/drawer, pemulihan fokus saat ditutup berjalan aman, dan navigasi keyboard dapat diikuti | Lulus |
| Tampilan mobile (mulai `320px`) & mode gelap/terang | Tata letak responsif tanpa overflow horizontal, kontras terbaca, dan cetak tetap terang | Drawer mobile, dropdown pengguna responsif, grafik scrollable, mode gelap/terang, dan gaya cetak berfungsi baik | Lulus |
| Unit Testing Otomatis (`npm run test`) | Seluruh kontrak logika core & plugin terverifikasi deterministik tanpa error | `26/26` test case lulus di 5 file uji (`pluginSystem`, `processTreePlugin`, `taskGuards`, `workspaceBackup`, `notificationPlugin`) | Lulus |

## 8. Tautan Karya

- **Website yang sudah di-deploy:** [Isi sebelum pengumpulan: https://...]
- **Repository source code:** [Isi sebelum pengumpulan: https://github.com/...]
- **Video demo (maksimal 3 menit):** [Isi sebelum pengumpulan: https://...]
- **Dokumen ringkasan PDF (3 sampai 5 halaman):** [Isi sebelum pengumpulan: Tautan atau nama file PDF]

Pastikan seluruh tautan dapat diakses oleh dewan juri selama penjurian.

## 9. Akun Demonstrasi untuk Juri

SELARAS **tidak memerlukan proses login atau kredensial privat** agar dewan juri dapat langsung mengevaluasi seluruh fitur. Juri cukup menggunakan pemilih **Pilih Pengguna Aktif** di pojok kanan atas untuk mensimulasikan sudut pandang seluruh 5 anggota tim secara langsung, dan dapat menekan **Reset Data Demo** di bagian bawah sidebar kapan saja untuk mengembalikan data awal.

## 10. Tim Pengembang

- [Isi sebelum pengumpulan: Nama Anggota 1 — Peran]
- [Isi sebelum pengumpulan: Nama Anggota 2 — Peran]
- [Isi sebelum pengumpulan: Nama Anggota 3 — Peran]

*(Hanya mencantumkan nama dan peran yang disetujui untuk publikasi, tanpa NIM, nomor telepon, atau data identitas pribadi sensitif.)*

## 11. Lisensi dan Atribusi

- **Lisensi karya:** Dirilis di bawah lisensi **MIT** (sesuai `package.json`).
- **Atribusi library & aset pihak ketiga:**
  - **React** & **React DOM** (Meta Platforms, Inc.) — Lisensi MIT
  - **Vite** & **@vitejs/plugin-react** — Lisensi MIT
  - **Tailwind CSS** & **@tailwindcss/vite** — Lisensi MIT
  - **Lucide React** (ikon antarmuka) — Lisensi ISC
  - **DM Sans**, **DM Mono**, & **Instrument Serif** (sistem 3 tipografi editorial, Google Fonts) — SIL Open Font License 1.1
  - Logo SELARAS (`src/assets/selaras-logo.png`) merupakan aset orisinal yang dibuat khusus untuk proyek ini.

---

**AXIS 2026**  
*Where Innovation Meets Web Technology.*
