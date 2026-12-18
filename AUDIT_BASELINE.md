# AUDIT BASELINE — SELARAS (AXIS 2026)

> **Catatan Historis (Snapshot Pra-v1.0):** Dokumen ini adalah arsip audit read-only awal (**SLICE-00**) sebelum implementasi arsitektur plugin, Process Tree, task guards, JSON backup, dan unit test suite di rilis `v1.0`. Untuk status implementasi dan cakupan pengujian terkini, rujuk [`PROGRESS.md`](./PROGRESS.md), [`README.md`](./README.md), dan direktori [`tests/`](./tests/).

> **Konteks:** Audit read-only (SLICE-00) terhadap codebase `selaras-axis-2026`.
> **Status `PROGRESS.md` saat SLICE-00:** `PROGRESS.md: Tidak ditemukan` di root repositori (kini tersedia di root).

---

## 1. Tech Stack & Dependensi

Berdasarkan `package.json` (`selaras-axis-2026` v1.0.0, `"type": "module"`) dan `vite.config.js`:

- **Framework UI:** `react` (`^19.3.1`), `react-dom` (`^19.3.1`)
- **Build Tool & Dev Server:** `vite` (`^8.4.1`) dengan `@vitejs/plugin-react` (`^6.3.1`), konfigurasi `base: './'`
- **Styling:** `tailwindcss` (`^4.3.5`) terintegrasi melalui `@tailwindcss/vite` (`^4.3.5`)
- **Ikon:** `lucide-react` (`^1.87.0`)
- **Backend / Eksternal SDK:** Tidak ada (aplikasi berjalan 100% client-side; ekspor `.xlsx` dibangun manual via `TextEncoder` + ZIP STORE di `src/utils/xlsxExport.js`)
- **Scripts (`package.json`):** `dev` (`vite`), `build` (`vite build`), `preview` (`vite preview`)

---

## 2. Peta Struktur & Entry Point

### Tree Direktori (Kedalaman Maksimal 3 Level, mengabaikan `node_modules`, `.git`, `dist`)

```text
.
├── CHECKLIST-PENGUMPULAN.md
├── PANDUAN-PENGGUNAAN.md
├── README.md
├── index.html
├── package-lock.json
├── package.json
├── vite.config.js
├── public/
│   ├── favicon.png
│   └── favicon.svg
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── assets/
    │   └── selaras-logo.png
    ├── components/
    │   ├── layout/
    │   │   ├── AppShell.jsx
    │   │   ├── CommandPalette.jsx
    │   │   ├── NotificationMenu.jsx
    │   │   └── ShortcutHelpModal.jsx
    │   ├── tasks/
    │   │   ├── ReassignTaskModal.jsx
    │   │   ├── TaskCalendarView.jsx
    │   │   ├── TaskDetailDrawer.jsx
    │   │   └── TaskFormModal.jsx
    │   └── ui/
    │       ├── EditorialCharts.jsx
    │       ├── Modal.jsx
    │       ├── Primitives.jsx
    │       └── ToastContainer.jsx
    ├── data/
    │   └── seedData.js
    ├── hooks/
    │   ├── useCountUpRef.js
    │   └── usePresence.js
    ├── pages/
    │   ├── AktivitasLaporanPage.jsx
    │   ├── AnggotaTimPage.jsx
    │   ├── KalenderPage.jsx
    │   ├── PanduanPage.jsx
    │   ├── ProyekListPage.jsx
    │   ├── RingkasanPage.jsx
    │   └── TugasPage.jsx
    ├── store/
    │   └── WorkspaceContext.jsx
    └── utils/
        ├── attachments.js
        ├── format.js
        ├── soundFx.js
        ├── summary.js
        ├── viewTransitions.js
        └── xlsxExport.js
```

### Daftar File Inti & Tanggung Jawab

- `index.html`: Dokumen HTML root yang memuat titik mount `#root` dan `src/main.jsx`.
- `vite.config.js`: Konfigurasi Vite (`base: './'`, plugin React dan Tailwind CSS v4).
- `src/main.jsx`: Entry point React (`createRoot`), membungkus `<App />` dengan `ErrorBoundary` (termasuk aksi reset data demo).
- `src/App.jsx`: Routing berbasis hash (`#/ringkasan`, `#/proyek`, `#/tugas`, `#/kalender`, `#/tim`, `#/aktivitas`, `#/panduan`), lazy loading + preloading halaman, penanganan query `?invite=`, serta `<TaskDetailDrawer />`.
- `src/store/WorkspaceContext.jsx`: State global workspace (`useReducer`), RBAC (`isLead`, `canManageTask`), toast notification, dan sinkronisasi `localStorage`.
- `src/data/seedData.js`: Generator data demo awal (`createSeedData`) untuk anggota, undangan, proyek, tugas, komentar, sub-tugas, dan lampiran.
- `src/components/layout/AppShell.jsx`: Kerangka navigasi utama (`NAV_ITEMS`), sidebar responsif, switcher pengguna aktif, toggle tema, dan pintasan keyboard global.
- `src/components/layout/CommandPalette.jsx`: Pencarian cepat dan eksekusi navigasi/aksi lintas proyek, tugas, dan anggota.
- `src/components/layout/NotificationMenu.jsx`: Menu notifikasi tugas/aktivitas per pengguna beserta status baca.
- `src/components/layout/ShortcutHelpModal.jsx`: Modal daftar pintasan keyboard aplikasi.
- `src/components/tasks/TaskDetailDrawer.jsx`: Panel samping detail tugas (edit info, sub-tugas, komentar, lampiran file/tautan, pratinjau gambar/PDF).
- `src/components/tasks/TaskFormModal.jsx` & `ReassignTaskModal.jsx`: Modal pembuatan tugas baru dan pengalihan penanggung jawab tugas.
- `src/components/tasks/TaskCalendarView.jsx`: Komponen tampilan kalender bulanan dan agenda tugas per tanggal.
- `src/components/ui/Primitives.jsx`, `Modal.jsx`, `EditorialCharts.jsx`, `ToastContainer.jsx`: Pustaka komponen UI dasar, dialog konfirmasi/modal, grafik SVG kustom, dan kontainer toast.
- `src/pages/RingkasanPage.jsx`: Dashboard ringkasan beban kerja tim, metrik progres, grafik, dan radar tenggat.
- `src/pages/ProyekListPage.jsx`: Daftar proyek beserta CRUD proyek (khusus Lead) dan navigasi ke tugas proyek.
- `src/pages/TugasPage.jsx`: Pengelolaan semua tugas dalam mode daftar/papan, filter, tambah tugas, dan ubah status/assignee.
- `src/pages/KalenderPage.jsx`: Halaman kalender tenggat tugas dengan filter proyek, anggota, dan status tenggat.
- `src/pages/AnggotaTimPage.jsx`: Manajemen anggota tim, undangan tautan, distribusi beban kerja per anggota, dan riwayat aktivitas anggota.
- `src/pages/AktivitasLaporanPage.jsx`: Tab laporan progres tim (salin teks, ekspor CSV/XLSX) dan tab linimasa aktivitas.
- `src/pages/PanduanPage.jsx`: Halaman dokumentasi interaktif cara penggunaan fitur SELARAS.
- `src/utils/summary.js`, `format.js`, `attachments.js`, `xlsxExport.js`, `viewTransitions.js`, `soundFx.js`: Utilitas rekap & CSV, format tanggal/ID, penyimpanan blob IndexedDB, generator ZIP/XLSX, transisi halaman/tema, dan efek suara Web Audio.

---

## 3. Aliran Data & Persistensi

- **State Utama:** Dikelola terpusat di `src/store/WorkspaceContext.jsx` menggunakan `useReducer` dalam `WorkspaceProvider` (`WorkspaceContext` dan `ToastContext`). Routing halaman dan filter proyek aktif (`selectedProjectId`) disimpan di state lokal `WorkspaceApp` (`src/App.jsx`) yang disinkronkan dengan `window.location.hash`.
- **Mekanisme Penyimpanan:**
  1. `localStorage` dengan key `selaras_v2_workspace` (`STORAGE_KEY` di `src/store/WorkspaceContext.jsx`) menyimpan seluruh objek state (`schemaVersion: 2`, `members`, `invitations`, `projects`, `tasks`, `activities`, `readNotifKeysByUser`, `activeUserId`, `theme`) setiap kali `state` berubah, serta mendengarkan event `window` `storage` untuk sinkronisasi antar-tab.
  2. `localStorage` dengan key `selaras_v2_sidebar_open` (`SIDEBAR_STORAGE_KEY` di `src/components/layout/AppShell.jsx`) menyimpan status buka/tutup sidebar.
  3. `IndexedDB` dengan database `selaras_attachments_db` dan object store `files` (`src/utils/attachments.js`) menyimpan blob file lampiran (batas 5 MB/file, maks 10 lampiran/tugas), disertai fallback in-memory `Map` (`memoryBlobFallback`) jika IndexedDB tidak tersedia.
  4. **API / Backend Eksternal:** Tidak ditemukan pemanggilan `fetch()`, `XMLHttpRequest`, maupun koneksi database server.
- **Data Mock / Hardcoded (`src/data/seedData.js`):**
  - `createSeedData()` menyediakan data awal saat `localStorage` kosong/rusak atau saat reset demo:
    - 5 anggota tim (`m-1` Nadia Pratama sebagai `lead`, serta `m-2` Raka Wijaya, `m-3` Siti Rahma, `m-4` Budi Santoso, `m-5` Dina Lestari sebagai `member`).
    - 1 undangan tertunda (`inv-1` Arina Kusuma dengan token `gabung-arina-k52a`).
    - 3 proyek (`p-1` Peluncuran Website & Kampanye Produk, `p-2` Seminar & Workshop Tahunan, `p-3` Pembaruan SOP & Arsip Digital).
    - Daftar tugas demo (`t-1`, `t-2`, dst.) beserta sub-tugas, komentar, dan tautan/lampiran demo.

---

## 4. Logika Inti & Status Testing

- **Lokasi Aturan Bisnis & Kalkulasi Utama:**
  - `src/store/WorkspaceContext.jsx`: Validasi & normalisasi skema state (`normalizeState`, proteksi `FORBIDDEN_KEYS`), aturan peran (`isLead`, `canManageTask`), alur undangan token (`inviteMember`, `acceptInvitation`, `cancelInvitation`), dan pembatasan riwayat aktivitas (`MAX_ACTIVITIES = 300`).
  - `src/utils/summary.js`: Kalkulasi statistik beban kerja anggota (`getMemberTaskStats`), progres proyek (`getProjectProgress`), penyusunan ringkasan teks tim (`buildTeamSummary`), dan ekspor CSV ber-BOM UTF-8 dengan sanitasi formula injection (`buildTasksCsv`, `escapeCsvCell`).
  - `src/utils/xlsxExport.js`: Pembentukan file Excel `.xlsx` murni di client-side (CRC32 + arsip ZIP STORE + XML worksheet).
  - `src/utils/attachments.js`: Validasi ekstensi/ukuran file (`validateAttachmentFile`), sanitasi URL `http:`/`https:` (`sanitizeHttpUrl`), dan operasi CRUD blob IndexedDB.
  - `src/utils/format.js`: Perhitungan tanggal relatif (`offsetDate`), deteksi lewat tenggat (`isOverdue`) dan tenggat dekat (`isDueSoon`).
- **Status Testing:** `Status Testing: Tidak ditemukan automated test` — tidak ada direktori `tests/` maupun file `*.test.*`/`*.spec.*`, dan `package.json` tidak memiliki skrip `test` ataupun dependensi testing framework.

---

## 5. Temuan Risiko & Bottleneck

- **File Monolitik (>300 baris di `src/`):**
  1. `src/store/WorkspaceContext.jsx` (1388 baris)
  2. `src/pages/AnggotaTimPage.jsx` (1150 baris)
  3. `src/components/tasks/TaskDetailDrawer.jsx` (1055 baris)
  4. `src/pages/TugasPage.jsx` (858 baris)
  5. `src/components/layout/AppShell.jsx` (784 baris)
  6. `src/pages/AktivitasLaporanPage.jsx` (708 baris)
  7. `src/components/layout/CommandPalette.jsx` (697 baris)
  8. `src/pages/RingkasanPage.jsx` (671 baris)
  9. `src/components/ui/EditorialCharts.jsx` (636 baris)
  10. `src/components/ui/Primitives.jsx` (618 baris)
  11. `src/index.css` (529 baris)
  12. `src/pages/PanduanPage.jsx` (469 baris)
  13. `src/pages/ProyekListPage.jsx` (461 baris)
  14. `src/utils/xlsxExport.js` (457 baris)
  15. `src/components/tasks/TaskCalendarView.jsx` (449 baris)
  16. `src/utils/attachments.js` (390 baris)
  17. `src/App.jsx` (353 baris)
  18. `src/data/seedData.js` (314 baris)
- **Dead UI / Handler Kosong:** Tidak ditemukan handler UI kosong (`() => {}`) maupun placeholder `TODO`/`FIXME` pada komponen/halaman; pemakaian `() => {}` hanya ditemukan pada `.catch(() => {})` untuk meredam error non-kritis di `src/App.jsx` (`preloadPage`), `src/main.jsx` (`clearAllAttachmentBlobs`), dan `src/utils/viewTransitions.js`.
- **Coupling Ketat & Risiko Upgrade:**
  - `WorkspaceContext.jsx` menggabungkan seluruh domain (proyek, tugas, anggota, undangan, aktivitas, notifikasi, tema, drawer selection, dan persistensi `localStorage` + `IndexedDB`) dalam satu provider dan satu objek `value` memoized; perubahan pada satu entitas `state` memicu re-render di seluruh konsumen `useWorkspace()`.
  - Halaman besar seperti `AnggotaTimPage.jsx` (1150 baris) dan `TaskDetailDrawer.jsx` (1055 baris) mencampur state UI lokal, validasi form, modal konfirmasi, dan logika bisnis dalam satu file sehingga berisiko saat refactoring atau penambahan fitur.
  - Serialisasi penuh `JSON.stringify(state)` ke `localStorage` pada setiap perubahan state berpotensi menjadi bottleneck performa atau mencapai kuota penyimpanan browser jika volume tugas/komentar/aktivitas bertambah.
