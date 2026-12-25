# SELARAS — Platform Kolaborasi Proyek, Manajemen Beban Kerja, dan Ringkasan Aktivitas Tim

> **AXIS 2026** | *Application eXcellence in Information Systems* — Frontend Development Competition (**GALAKSI 2026**)

[Coba Website SELARAS](https://selaras-axis-2026.vercel.app/) | [Video Demonstrasi](https://drive.google.com/file/d/1of-V13KUTCrrI0i1RKQOSWlI39GvV1eS/view?usp=drive_link) | [Dokumen Ringkasan Karya](https://drive.google.com/file/d/1Y-pgyEC5tvJln8u96L8Vus2rSD-RGGSm/view?usp=sharing)

| Informasi | Keterangan |
| :--- | :--- |
| **Nama Aplikasi** | **SELARAS** |
| **Kompetisi** | **AXIS 2026 — Frontend Development Competition** |
| **Kategori Studi Kasus** | **Kategori C — Collaborative Digital Enterprise Platform** |
| **Nama Tim** | **Lupa Commit** |
| **Perguruan Tinggi** | **Universitas Islam Negeri Sultan Syarif Kasim Riau** |
| **Program Studi** | **Sistem Informasi** |
| **Website Live Deployment** | [https://selaras-axis-2026.vercel.app/](https://selaras-axis-2026.vercel.app/) |
| **Arsitektur** | Frontend-only SPA (React 19 + Vite 8 + Tailwind CSS v4) |
| **Status Proyek** | Siap dievaluasi |

---

## Daftar Isi

1. [Deskripsi Produk](#1-deskripsi-produk)
2. [Latar Belakang, Tujuan, dan Solusi](#2-latar-belakang-tujuan-dan-solusi)
3. [Target Pengguna](#3-target-pengguna)
4. [Fitur Utama dan Nilai Inovasi](#4-fitur-utama-dan-nilai-inovasi)
5. [Alur Penggunaan Lead dan Anggota](#5-alur-penggunaan-lead-dan-anggota)
6. [Diagram Alur Sistem](#6-diagram-alur-sistem)
7. [Matriks Hak Akses](#7-matriks-hak-akses)
8. [Sistem Dependensi dan Peta Proses](#8-sistem-dependensi-dan-peta-proses)
9. [Penyeimbangan Beban Kerja](#9-penyeimbangan-beban-kerja)
10. [Pengalihan Tugas dan Pencatatan Kontribusi](#10-pengalihan-tugas-dan-pencatatan-kontribusi)
11. [Teknologi dan Arsitektur Frontend](#11-teknologi-dan-arsitektur-frontend)
12. [Struktur Folder Repository](#12-struktur-folder-repository)
13. [Mekanisme Penyimpanan Lokal](#13-mekanisme-penyimpanan-lokal)
14. [Cadangan dan Pemulihan Data](#14-cadangan-dan-pemulihan-data)
15. [Instalasi dan Menjalankan Aplikasi](#15-instalasi-dan-menjalankan-aplikasi)
16. [Menjalankan Pengujian](#16-menjalankan-pengujian)
17. [Panduan Simulasi untuk Juri](#17-panduan-simulasi-untuk-juri)
18. [Keterbatasan Aplikasi Frontend-Only](#18-keterbatasan-aplikasi-frontend-only)
19. [Identitas Tim](#19-identitas-tim)
20. [Tautan Karya](#20-tautan-karya)
21. [Lisensi dan Atribusi](#21-lisensi-dan-atribusi)

---

## 1. Deskripsi Produk

**SELARAS** adalah platform kolaborasi kerja digital berbasis web untuk pengelolaan proyek, pembagian tugas, pemantauan ketergantungan proses, penyeimbangan beban kerja tim, serta penyusunan ringkasan aktivitas dan laporan kinerja. Aplikasi ini dirancang untuk menjawab **Kategori C (Collaborative Digital Enterprise Platform)** pada kompetisi AXIS 2026 dengan menekankan kejelasan alur kerja peran (**Lead** dan **Anggota**), responsivitas lintas perangkat, serta keterbacaan informasi tanpa kompleksitas berlebih.

---

## 2. Latar Belakang, Tujuan, dan Solusi

### Latar Belakang Permasalahan
Tim lintas fungsi di organisasi, perusahaan rintisan, maupun unit kegiatan kampus sering mengalami hambatan operasional berikut:
- Informasi proyek, daftar tugas, dan diskusi tersebar di berbagai grup percakapan sehingga sulit ditelusuri.
- Pembagian tugas tidak merata karena koordinator tidak memiliki gambaran cepat mengenai jumlah tugas aktif tiap anggota.
- Ketergantungan antartugas dan hambatan lapangan (*blocker*) sering baru terdeteksi menjelang tenggat.
- Saat tugas dialihkan ke anggota lain, riwayat progres sub-tugas dan kontribusi anggota sebelumnya kerap tidak terdokumentasi dengan jelas.

### Tujuan dan Solusi
SELARAS menyatukan seluruh koordinasi tersebut ke dalam satu ruang kerja web terpadu yang menyediakan:
- **Pemisahan peran yang jelas** antara Lead (koordinator) dan Anggota (pelaksana) pada antarmuka maupun validasi aksi.
- **Tampilan kerja kontekstual** mulai dari `Ringkasan`, `Proyek` beserta `Detail Proyek` (4 tab), `Tugas` (Daftar & Kanban), `Peta Proses`, `Kalender`, `Anggota Tim`, hingga `Aktivitas & Laporan`.
- **Mekanisme penjagaan alur kerja (*workflow guards*)** untuk mencegah siklus dependensi, mencegah penyelesaian tugas yang masih terhambat atau prasyaratnya belum selesai, serta memberi peringatan beban berlebih.
- **Pelaporan siap pakai** berupa ringkasan teks siap salin (`Salin Ringkasan`), ekspor spreadsheet (`Unduh Excel (.xlsx)`), dan cadangan data lokal melalui `Pengaturan Ruang Kerja`.

---

## 3. Target Pengguna

- **Koordinator / Pimpinan Proyek (`Lead`):** Mengelola struktur proyek, membagi dan mengalihkan tugas, memantau keterlambatan serta hambatan, menyeimbangkan beban kerja tim, mengelola daftar anggota, dan mengatur cadangan data ruang kerja.
- **Anggota Tim (`Anggota`):** Memantau prioritas pekerjaan pribadi, memperbarui status dan sub-tugas pada tugas yang ditugaskan, melaporkan hambatan, berdiskusi melalui komentar, mengunggah lampiran hasil kerja, serta meninjau jadwal dan laporan tim.
- **Organisasi, UKM, dan Tim Kampus:** Unit kerja berukuran kecil hingga menengah yang membutuhkan alat koordinasi proyek yang ringan, langsung dapat dijalankan di browser, dan mudah dipahami oleh pengguna nonteknis.

---

## 4. Fitur Utama dan Nilai Inovasi

| Bidang | Fitur Utama | Nilai Inovasi |
| :--- | :--- | :--- |
| **Ruang Kerja Adaptif Peran** | Tampilan `Ringkasan` dan `Tugas` menyesuaikan peran aktif (`Lead` vs `Anggota`), dilengkapi tombol pintasan global (`Ctrl+K` / `⌘K`), `?` untuk bantuan pintasan, serta mode terang/gelap. | Perpindahan peran instan melalui dropdown profil di bilah atas dengan penutupan otomatis modal/seleksi yang tidak lagi berhak diakses. |
| **Detail Proyek 4 Tab** | Halaman `Detail Proyek` (`#/proyek/:projectId`) dengan tab `Ringkasan`, `Tugas`, `Peta Proses`, dan `Aktivitas`. | Menjaga pengguna tetap dalam konteks proyek tanpa terlempar ke daftar tugas global, lengkap dengan dukungan deep link dan riwayat navigasi browser. |
| **Multi-View Tugas & Bulk Action** | Halaman `Tugas` dengan mode `Daftar` dan `Kanban` (drag-and-drop), filter multi-kriteria, pencarian cepat (`/`), dan aksi massal (selesaikan, buka kembali, alihkan). | Validasi aturan status konsisten (`todo`, `in_progress`, `done`) di seluruh tampilan dan aksi massal. |
| **Peta Proses (Process Tree)** | Visualisasi ketergantungan antartugas secara grafis pada tab `Peta Proses` dengan kontrol zoom (`50%`–`150%`). | Deteksi preventif *circular dependency* langsung pada pemilih prasyarat maupun action layer. |
| **Penyeimbangan Beban Kerja** | `Capacity Soft Guard`, deteksi beban timpang, dan rekomendasi pengalihan pada `Anggota Tim` maupun `Ringkasan`. | Simulasi perubahan beban kerja secara langsung (`A: 3 → 2`, `B: 1 → 2`) sebelum konfirmasi pengalihan. |
| **Handover & Jejak Kontribusi** | Pengalihan individual & massal dengan alasan terstruktur, catatan serah terima, dan riwayat serah terima. | Mencatat identitas penyelesai tiap sub-tugas (`completedById`, `completedAt`) sehingga kontribusi pemilik sebelumnya tetap terlihat setelah tugas dialihkan. |
| **Arsitektur Micro-Kernel + Plugin** | `EventBus`, `PluginRegistry`, dan `<PluginSlot />` dengan 2 plugin aktif (`process-tree` dan `notification-handoff` untuk tautan WhatsApp `wa.me` & Email `mailto:`). | Ekstensibilitas modular tanpa mengotori komponen inti. |
| **Pelaporan & Pengaturan Nonteknis** | `Aktivitas & Laporan` fokus pada filter proyek, `Salin Ringkasan`, `Unduh Excel (.xlsx)`, dan `Linimasa Aktivitas`. | Pengelolaan cadangan (`Unduh Cadangan`, `Pulihkan Data`) dan `Kembalikan Data Contoh` dipusatkan di `Pengaturan Ruang Kerja` dengan konfirmasi tahan 1 detik (*hold-to-confirm*) untuk aksi destruktif. |

---

## 5. Alur Penggunaan Lead dan Anggota

### Alur Koordinator (`Lead`)
1. **Memantau kondisi tim (`Ringkasan`):** Melihat progres tim, tugas aktif per anggota, tugas pribadi Lead, serta daftar tugas terlambat atau terhambat.
2. **Mengelola proyek (`Proyek` → `Detail Proyek`):** Membuat atau menyunting proyek, lalu membuka `Detail Proyek` untuk meninjau ringkasan, daftar tugas proyek, `Peta Proses`, dan aktivitas khusus proyek tersebut.
3. **Membagi & mengatur tugas (`Tugas`):** Membuat tugas baru, menentukan penanggung jawab, tenggat, sub-tugas, dan prasyarat; memantau papan `Kanban` atau melakukan aksi massal.
4. **Menangani hambatan & beban kerja (`Anggota Tim` / `Detail Tugas`):** Meninjau saran penyeimbangan beban, mengalihkan tugas kepada anggota yang lebih longgar dengan catatan serah terima, dan menghubungi anggota via tautan WA/Email.
5. **Menyusun laporan & cadangan (`Aktivitas & Laporan` & `Pengaturan Ruang Kerja`):** Menyalin ringkasan rapat, mengunduh laporan `.xlsx` per proyek atau seluruh proyek, serta mengunduh/memulihkan cadangan data ruang kerja.

### Alur Pelaksana (`Anggota`)
1. **Memeriksa prioritas harian (`Ringkasan`):** Melihat daftar tugas aktif pribadi, tenggat terdekat, dan progres penyelesaian pribadi.
2. **Mengerjakan tugas (`Tugas` → `Detail Tugas`):** Memulai tugas (`Sedang Dikerjakan`), mencentang sub-tugas satu per satu, mengunggah lampiran berkas/tautan hasil kerja, dan menuliskan perkembangan di komentar.
3. **Melaporkan kendala:** Menandai tugas sebagai terhambat dengan alasan minimal 5 karakter agar Lead segera menerima sinyal tindak lanjut.
4. **Menyelesaikan pekerjaan:** Menandai tugas `Selesai` setelah seluruh prasyarat terpenuhi dan tidak dalam kondisi terhambat.
5. **Memantau jadwal & laporan (`Kalender` & `Aktivitas & Laporan`):** Memantau sebaran tenggat bulanan, membaca linimasa aktivitas, menyalin ringkasan, atau mengunduh Excel sesuai cakupan proyek.

---

## 6. Diagram Alur Sistem

```mermaid
flowchart TD
    A["Buka Aplikasi SELARAS"] --> B["Pilih Peran Aktif (Dropdown Profil)"]
    B --> C{"Peran Pengguna"}

    C -->|"Lead"| L1["Ringkasan Tim & Radar Keterlambatan"]
    L1 --> L2["Kelola Proyek & Detail Proyek (4 Tab)"]
    L2 --> L3["Buat Tugas, Atur Prasyarat & Peta Proses"]
    L3 --> L4["Pantau Beban Kerja & Alihkan Tugas"]
    L4 --> L5["Aktivitas & Laporan (Salin Ringkasan / Excel)"]
    L5 --> L6["Pengaturan Ruang Kerja (Cadangan & Data Contoh)"]

    C -->|"Anggota"| M1["Ringkasan Tugas Pribadi"]
    M1 --> M2["Buka Detail Tugas Milik Sendiri"]
    M2 --> M3["Kerjakan Sub-tugas, Lampiran & Komentar"]
    M3 --> M4{"Ada Kendala?"}
    M4 -->|"Ya"| M5["Tandai Terhambat (Alasan Wajib >= 5 Karakter)"]
    M4 -->|"Tidak"| M6{"Prasyarat Terpenuhi?"}
    M6 -->|"Ya"| M7["Tandai Tugas Selesai"]
    M6 -->|"Belum"| M3
    M5 --> L4
    M7 --> L5
```

---

## 7. Matriks Hak Akses

SELARAS menerapkan validasi peran pada lapisan antarmuka (UI) sekaligus lapisan aksi (`WorkspaceContext.jsx`):

| Aksi / Fitur | Lead | Anggota (Pemilik Tugas) | Anggota (Bukan Pemilik) |
| :--- | :---: | :---: | :---: |
| Melihat Ringkasan, Proyek, Detail Proyek, Tugas, Peta Proses, Kalender, Panduan | Ya | Ya | Ya |
| Membuat, mengedit, dan menghapus proyek | Ya | Tidak | Tidak |
| Membuat dan menghapus tugas | Ya | Tidak | Tidak |
| Mengedit judul, deskripsi, tenggat, dan prasyarat tugas | Ya | Tidak | Tidak |
| Mengubah status tugas (`Belum Dimulai`, `Sedang Dikerjakan`, `Selesai`) | Ya | Ya | Tidak |
| Menambah, mencentang, dan menghapus sub-tugas | Ya | Ya | Tidak |
| Melaporkan / mencabut status hambatan (`blocker`) | Ya | Ya | Tidak |
| Mengunggah / menambah lampiran (file lokal & tautan URL) | Ya | Ya | Tidak |
| Membaca detail tugas dan menulis komentar diskusi | Ya | Ya | Ya |
| Mengalihkan tugas (individual & massal) dan penyeimbangan beban | Ya | Tidak | Tidak |
| Mengelola anggota tim (undang, edit, ubah peran, hapus) | Ya | Tidak | Tidak |
| Menurunkan peran Lead terakhir yang aktif | Diblokir | Tidak | Tidak |
| Menyalin ringkasan (`Salin Ringkasan`) & `Unduh Excel (.xlsx)` | Ya | Ya | Ya |
| Mengakses `Pengaturan Ruang Kerja` (`Unduh Cadangan`, `Pulihkan Data`, `Kembalikan Data Contoh`) | Ya | Tidak | Tidak |

---

## 8. Sistem Dependensi dan Peta Proses

- **Relasi Prasyarat (`dependencies`):** Setiap tugas dapat menautkan satu atau lebih tugas lain sebagai prasyarat yang harus diselesaikan terlebih dahulu.
- **Pencegahan Siklus (*Circular Dependency Guard*):** Pada pemilih prasyarat di `TaskDetailDrawer`, kandidat tugas yang akan membentuk siklus (misalnya `A → B → A`) dinonaktifkan secara preventif dengan keterangan **"Memicu siklus"**, dan tetap dijaga oleh validasi di action layer.
- **Perlindungan Penyelesaian:** Tugas yang masih memiliki prasyarat berstatus belum selesai tidak dapat ditandai `Selesai` sampai seluruh prasyaratnya selesai. Jika sebuah tugas prasyarat dihapus oleh Lead, referensi prasyarat tersebut dibersihkan otomatis dari tugas-tugas yang bergantung padanya.
- **Visualisasi `Peta Proses`:** Plugin `process-tree` merender graf ketergantungan antartugas secara terstruktur dengan indikator status (selesai, berjalan, menunggu prasyarat, terhambat, terlambat) serta kontrol zoom (`50%`–`150%`).

---

## 9. Penyeimbangan Beban Kerja

- **Perhitungan Tugas Aktif:** Sistem menghitung jumlah tugas aktif (`status !== 'done'`) tiap anggota secara real-time untuk memetakan distribusi beban pada `Ringkasan` dan `Anggota Tim`.
- **Capacity Soft Guard:** Ketika Lead menugaskan atau mengalihkan pekerjaan kepada anggota yang sudah mendekati/melebihi ambang beban aktif, sistem menampilkan peringatan kapasitas secara langsung tanpa memblokir keputusan manajerial yang memang dibutuhkan.
- **Deteksi Ketimpangan & Tinjau Saran:** Pada halaman `Anggota Tim`, sistem mendeteksi selisih beban kerja yang timpang dan menawarkan rekomendasi pengalihan melalui tombol `Tinjau Saran` yang langsung membuka dialog pengalihan dengan penerima rekomendasi dan simulasi beban kerja sebelum/sesudah.

---

## 10. Pengalihan Tugas dan Pencatatan Kontribusi

- **Pengalihan Individual & Massal:** Lead dapat mengalihkan tugas aktif secara individual (`ReassignTaskModal`) maupun massal (`BatchReassignModal`). Pengalihan terhadap tugas berstatus `done` ditolak di UI maupun action layer (tugas harus dibuka kembali terlebih dahulu).
- **Simulasi Beban & Catatan Serah Terima:** Pada pengalihan individual, Lead memilih penerima baru secara sadar (atau mengikuti rekomendasi `Tinjau Saran`), melihat simulasi perubahan jumlah tugas aktif kedua pihak, memilih kategori alasan pengalihan, dan menuliskan catatan serah terima.
- **Integritas Kontribusi Sub-Tugas:** Setiap sub-tugas yang dicentang menyimpan metadata `completedById` dan `completedAt` sesuai aktor yang benar-benar menyelesaikannya. Saat tugas dialihkan ke anggota lain, progres sub-tugas, lampiran, komentar, dan identitas kontributor sebelumnya tetap utuh dan ditampilkan secara transparan pada detail tugas serta riwayat pengalihan.

---

## 11. Teknologi dan Arsitektur Frontend

### Stack Teknologi (`package.json`)
- **UI Library:** React `^19.3.1` (`react`, `react-dom`)
- **Build Tool & Dev Server:** Vite `^8.4.1` (`@vitejs/plugin-react` `^6.3.1`)
- **Styling:** Tailwind CSS v4 (`tailwindcss` `^4.3.5`, `@tailwindcss/vite` `^4.3.5`)
- **Ikonografi:** Lucide React `^1.87.0`
- **Tipografi:** DM Sans, DM Mono, dan Instrument Serif (Google Fonts)
- **Pengujian Otomatis:** Vitest `^5.1.2`

### Arsitektur Aplikasi
- **State Management Terpusat:** `WorkspaceContext.jsx` mengelola seluruh state domain, business guards, migrasi skema (`schemaVersion: 3`), persistensi lokal, serta sinkronisasi antar-tab melalui event `storage`.
- **Routing Berbasis Hash:** Navigasi klien ringan (`#/ringkasan`, `#/proyek`, `#/proyek/:projectId`, `#/tugas`, `#/kalender`, `#/tim`, `#/aktivitas`, `#/panduan`) yang kompatibel dengan static hosting tanpa konfigurasi server rewrite, dilengkapi transisi halaman berbasis View Transitions API dengan fallback aman.
- **Code Splitting:** Halaman dan modal besar dimuat secara *lazy-loaded* sehingga ukuran entry bundle tetap efisien (`index.js` ~229 kB / gzip ~61 kB, 0 build warning).
- **Micro-Kernel + Plugin:** Modul `src/core/eventBus.js`, `src/core/pluginRegistry.js`, dan `<PluginSlot />` memisahkan ekstensi `process-tree` dan `notification` dari komponen inti.

---

## 12. Struktur Folder Repository

```text
.
├── .gitignore
├── LICENSE
├── README.md
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── public/
│   ├── THIRD_PARTY_NOTICES.txt
│   ├── favicon.png
│   └── favicon.svg
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   ├── index.css
│   ├── components/
│   │   ├── layout/      # AppShell, CommandPalette, NotificationMenu, ShortcutHelpModal, WorkspaceSettingsModal
│   │   ├── tasks/       # BatchReassignModal, ReassignTaskModal, TaskCalendarView, TaskDetailDrawer, TaskFloatingToolbar, TaskFormModal
│   │   └── ui/          # EditorialCharts, Modal, PluginSlot, Primitives, SwipeableTaskCard, ToastContainer
│   ├── core/            # eventBus.js, pluginRegistry.js
│   ├── data/            # seedData.js
│   ├── hooks/           # useCountUpRef.js, usePresence.js
│   ├── pages/           # AktivitasLaporanPage, AnggotaTimPage, KalenderPage, PanduanPage, ProjectDetailPage, ProyekListPage, RingkasanPage, TugasPage
│   ├── plugins/         # index.js, notification/, process-tree/
│   ├── store/           # WorkspaceContext.jsx
│   └── utils/           # attachments, format, inputLimits, notifications, particleBurst, scrollLock, soundFx, summary, taskGuards, taskStatus, viewTransitions, workspaceBackup, xlsxExport
└── tests/
    ├── core/            # 8 file regression & flow test
    ├── plugins/         # 2 file plugin test
    └── utils/           # 3 file utility test
```

---

## 13. Mekanisme Penyimpanan Lokal

SELARAS bekerja sepenuhnya di sisi browser (**frontend-only**) menggunakan dua lapisan penyimpanan lokal:
1. **`localStorage` (`selaras_v2_workspace`, `schemaVersion: 3`):** Menyimpan seluruh state terstruktur (anggota, undangan, proyek, tugas, sub-tugas beserta kontributornya, prasyarat, komentar, metadata lampiran, linimasa aktivitas, status baca notifikasi per pengguna, akun aktif, dan preferensi tema). Mendukung migrasi otomatis dari data skema v1/v2.
2. **`IndexedDB` (`selaras_attachments_db`, object store `files`):** Menyimpan isi biner file lampiran lokal yang diunggah pengguna (maksimal **5 MB per file**, hingga **10 lampiran per tugas**).

---

## 14. Cadangan dan Pemulihan Data

Lead dapat mengakses **`Pengaturan Ruang Kerja`** melalui dropdown profil di pojok kanan atas untuk mengelola data lokal:

- **`Unduh Cadangan`:** Mengekspor snapshot ruang kerja ke file lokal berformat JSON internal (`schemaVersion: 3`).
- **`Pulihkan Data`:** Mengimpor file cadangan (batas maksimal **2 MB**), memvalidasi struktur sebelum mutasi, lalu meminta konfirmasi tahan 1 detik (`Konfirmasi Pemulihan Data`) karena pemulihan akan menggantikan seluruh data ruang kerja saat ini.
- **`Kembalikan Data Contoh`:** Menghapus seluruh data lokal saat ini (termasuk lampiran file lokal) dan mengembalikan ruang kerja ke data demonstrasi awal setelah konfirmasi tahan 1 detik.

### Batasan Cakupan Cadangan
- **Termasuk dalam file cadangan:** Proyek, tugas, sub-tugas beserta metadata kontributor, prasyarat, status hambatan, komentar, anggota tim, undangan, lampiran bertipe **tautan URL**, linimasa aktivitas, status baca notifikasi, pengguna aktif, dan tema.
- **Tidak termasuk dalam file cadangan:** **File fisik lampiran** (PDF, gambar, dokumen) yang tersimpan di IndexedDB browser lokal. Jika data dipulihkan di perangkat atau browser lain, file fisik tersebut perlu diunggah ulang secara terpisah.

---

## 15. Instalasi dan Menjalankan Aplikasi

### Prasyarat
- **Node.js** versi `20.x` atau lebih baru (disarankan LTS) beserta `npm`.

### Langkah Menjalankan Lokal

```bash
# 1. Klon repositori
git clone https://github.com/alfittorizki123-create/selaras-axis-2026.git
cd selaras-axis-2026

# 2. Instal dependensi
npm install

# 3. Jalankan server pengembangan lokal
npm run dev
```

Buka URL lokal yang ditampilkan oleh Vite (umumnya `http://localhost:5173`).

### Build Produksi dan Pratinjau

```bash
# Bangun berkas produksi ke folder dist/
npm run build

# Pratinjau hasil build produksi secara lokal
npm run preview
```

---

## 16. Menjalankan Pengujian

SELARAS dilengkapi suite pengujian unit dan regresi menggunakan **Vitest**:

```bash
npm test
```

Suite pengujian mencakup **13 file uji (92 test case)** yang memverifikasi:
- `tests/core/pluginSystem.test.js` — kontrak `EventBus` dan `PluginRegistry`.
- `tests/core/rolePermissions.test.js` — pembatasan hak akses Lead vs Anggota dan notifikasi personal.
- `tests/core/batch1Flow.test.js` — konsistensi status tugas, transisi, dan alur kerja.
- `tests/core/projectDetail.test.js` — navigasi dan konteks halaman `Detail Proyek`.
- `tests/core/uxFlow.test.js` — alur navigasi, cakupan tugas, dan preferensi antarmuka.
- `tests/core/handoverContribution.test.js` — pengalihan tugas, blokir alih tugas selesai, kontribusi sub-tugas, dan aksesibilitas form.
- `tests/core/p0FixesRegression.test.js` — guard fokus input `TaskFormModal` dan pembukaan tab aman `noopener,noreferrer` untuk WhatsApp & pratinjau PDF.
- `tests/core/issue1Regression.test.js` — regresi fungsional lintas fitur.
- `tests/plugins/processTreePlugin.test.js` & `tests/plugins/notificationPlugin.test.js` — logika plugin aktif.
- `tests/utils/taskGuards.test.js`, `tests/utils/workspaceBackup.test.js`, & `tests/utils/inputLimits.test.js` — deteksi siklus dependensi, guard blocker, validasi cadangan data, batas karakter input (Unicode/emoji), serta perlindungan data lama.

### Pengujian Fungsional Manual

| Skenario | Hasil yang Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :--- | :---: |
| Buka menu utama | Seluruh 8 rute navigasi tampil utuh termasuk setelah refresh | `Ringkasan`, `Proyek`, `Detail Proyek`, `Tugas`, `Kalender`, `Anggota Tim`, `Aktivitas & Laporan`, dan `Panduan` tampil stabil tanpa error | Lulus |
| Coba fitur utama | CRUD proyek/tugas, Kanban, prasyarat, Peta Proses, handover, laporan, dan cadangan berjalan konsisten | Seluruh alur Lead & Anggota berfungsi penuh, validasi batas input & fokus form terjaga, perubahan persisten di `localStorage`/`IndexedDB` | Lulus |
| Navigasi papan ketik | Skip-to-content, pintasan (`Ctrl+K`, `?`), focus trap modal, dan `Escape` berfungsi | Fokus terjaga di dalam modal/drawer, auto-focus & pemulihan fokus berjalan normal | Lulus |
| Tampilan mobile | Antarmuka responsif di desktop maupun smartphone (`320px`–`1920px`) | Drawer mobile, layout kartu, grafik, dan modal beradaptasi proporsional dengan `0` overflow horizontal pada mode terang maupun gelap | Lulus |

---

## 17. Panduan Simulasi untuk Juri

SELARAS **tidak memerlukan login atau kredensial privat** agar dewan juri dapat langsung mengevaluasi seluruh alur menggunakan data contoh bawaan (**3 proyek**, **5 anggota tim**, **11 tugas awal**):

### Akun Simulasi Bawaan (Dropdown Profil Pojok Kanan Atas)
| Nama | Peran | Jabatan |
| :--- | :--- | :--- |
| **Nadia Pratama** | `Lead` | Koordinator Operasional |
| **Raka Wijaya** | `Anggota` | Produk & Konten |
| **Siti Rahma** | `Anggota` | Desain & Komunikasi |
| **Budi Santoso** | `Anggota` | Teknis & Logistik |
| **Dina Lestari** | `Anggota` | Administrasi & Riset |

### Skenario Uji Cepat (±3 Menit)
1. **Evaluasi sebagai Lead (`Nadia Pratama`):**
   - Tinjau `Ringkasan` untuk melihat progres tim, beban aktif per anggota, dan tugas lewat tenggat.
   - Buka `Proyek` → klik salah satu proyek untuk masuk ke `Detail Proyek` dan coba 4 tab (`Ringkasan`, `Tugas`, `Peta Proses`, `Aktivitas`).
   - Buka `Tugas` → coba mode `Daftar`, `Kanban` (drag-and-drop), dan klik tugas untuk membuka `Detail Tugas` (coba tambah prasyarat, lihat deteksi siklus, atau alihkan tugas dengan simulasi beban).
   - Buka `Anggota Tim` untuk melihat distribusi beban kerja dan fitur `Tinjau Saran`.
   - Buka `Aktivitas & Laporan` → pilih cakupan proyek, klik `Salin Ringkasan` atau `Unduh Excel (.xlsx)`.
   - Buka dropdown profil → **`Pengaturan Ruang Kerja`** → coba `Unduh Cadangan`, `Pulihkan Data`, atau `Kembalikan Data Contoh`.
2. **Evaluasi sebagai Anggota (`Raka Wijaya`):**
   - Ganti akun melalui dropdown profil di pojok kanan atas.
   - Amati perubahan tampilan `Ringkasan` dan pembatasan kontrol administratif (tidak ada tombol buat proyek/tugas, tidak ada `Pengaturan Ruang Kerja`).
   - Buka tugas milik Raka → centang sub-tugas, tulis komentar, unggah lampiran, atau laporkan hambatan.
   - Buka tugas milik anggota lain → pastikan hanya dapat membaca dan berkomentar tanpa mengubah status atau sub-tugas.

---

## 18. Keterbatasan Aplikasi Frontend-Only

Sesuai arsitektur frontend-only tanpa server backend:
- **Tidak ada backend, basis data server, atau autentikasi nyata:** Perpindahan akun berfungsi sebagai simulasi peran di browser lokal, bukan sistem login berbasis token/password server.
- **Tidak ada sinkronisasi real-time antarperangkat:** Perubahan data tersimpan di browser perangkat masing-masing (sinkronisasi otomatis hanya berlaku antar-tab pada browser yang sama).
- **Lampiran file fisik bersifat lokal:** File yang diunggah disimpan di IndexedDB browser dan tidak ikut masuk ke dalam file cadangan JSON.
- **Notifikasi WhatsApp & Email bersifat *handoff*:** Tombol kirim membuka aplikasi/tautan `wa.me` atau `mailto:` dengan pesan yang sudah disiapkan, bukan pengiriman otomatis dari server.

---

## 19. Identitas Tim

- **Nama Tim:** Lupa Commit
- **Perguruan Tinggi:** Universitas Islam Negeri Sultan Syarif Kasim Riau
- **Program Studi:** Sistem Informasi
- **Kompetisi:** AXIS 2026 — Frontend Development Competition
- **Kategori:** C — Collaborative Digital Enterprise Platform

| No. | Nama Anggota |
| :---: | :--- |
| 1 | Al Fitto Rizki |
| 2 | Ragel Ardiyan |
| 3 | Muhammad Sayyid Aly |

---

## 20. Tautan Karya

| Luaran | Tautan |
| :--- | :--- |
| **Website Live Deployment** | [https://selaras-axis-2026.vercel.app/](https://selaras-axis-2026.vercel.app/) |
| **Repository Source Code** | [https://github.com/alfittorizki123-create/selaras-axis-2026](https://github.com/alfittorizki123-create/selaras-axis-2026) |
| **Video Demonstrasi (maks. 3 menit)** | [https://drive.google.com/file/d/1of-V13KUTCrrI0i1RKQOSWlI39GvV1eS/view?usp=drive_link](https://drive.google.com/file/d/1of-V13KUTCrrI0i1RKQOSWlI39GvV1eS/view?usp=drive_link) |
| **Dokumen Ringkasan Karya (PDF)** | [https://drive.google.com/file/d/1Y-pgyEC5tvJln8u96L8Vus2rSD-RGGSm/view?usp=sharing](https://drive.google.com/file/d/1Y-pgyEC5tvJln8u96L8Vus2rSD-RGGSm/view?usp=sharing) |

---

## 21. Lisensi dan Atribusi

- **Lisensi Proyek:** [MIT License](./LICENSE) (sesuai `package.json`).
- **Pemberitahuan Lisensi Pihak Ketiga (termasuk dalam build produksi):** [THIRD_PARTY_NOTICES.txt](./public/THIRD_PARTY_NOTICES.txt) (juga tersedia pada `/THIRD_PARTY_NOTICES.txt` di hasil build).
- **Pustaka & Aset Sumber Terbuka:**
  - **React** (`19.3.1`), **React DOM** (`19.3.1`), & **Scheduler** (`0.28.0`) (Meta Platforms, Inc.) — MIT License
  - **Lucide React** (`1.87.0`) — ISC License (serta MIT License — Cole Bemis untuk ikon turunan proyek Feather)
  - **Tailwind CSS** (`4.3.5`) & **@tailwindcss/vite** (`4.3.5`) — MIT License
  - **Vite** (`8.4.1`) & **@vitejs/plugin-react** (`6.3.1`) — MIT License *(alat build/pengembangan)*
  - **Vitest** (`5.1.2`) — MIT License *(alat pengujian)*
  - **DM Sans**, **DM Mono**, & **Instrument Serif** (Google Fonts CDN) — SIL Open Font License 1.1
  - **Logo & Ikon SELARAS** (`public/favicon.svg`, `public/favicon.png` yang dirender dari `public/favicon.svg`, serta logo SVG inline) merupakan aset orisinal untuk proyek ini.

---

**AXIS 2026** — *Where Innovation Meets Web Technology.*
