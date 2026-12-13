# PROGRESS — Upgrade SELARAS (Plugin & Kanban Architecture)

## Arsitektur Terkunci
- **Base Stack:** React 19, Vite 8, Tailwind CSS v4, Lucide React (100% Static-Ready).
- **Pola Ekstensi:** Lightweight Hook & Slot Registry (`src/core/eventBus.js`, `src/core/pluginRegistry.js`, `src/components/ui/PluginSlot.jsx`).
- **Testing:** Vitest (unit test deterministik untuk core & plugin).
- **Aturan Emas:** Fitur eksisting AXIS 2026 (7 halaman, Kanban, Penyeimbangan 1-Klik, ekspor XLSX/CSV, Reset Demo) tidak boleh regresi.

## Status Vertical Slice
- [x] **SLICE-00:** Read-Only Audit (`AUDIT_BASELINE.md` selesai).
- [x] **SLICE-01:** Core Plugin Host (`EventBus`, `PluginRegistry`, `PluginSlot`), integrasi event Kanban di `WorkspaceContext.jsx`, dan setup `Vitest`.
- [x] **SLICE-02:** Plugin **Peta Proses (Process Genealogy Tree)** (`src/plugins/process-tree/`), 5-Status Colors, 4 Stage horizontal, kontrol zoom, dan switcher 3 mode (`Daftar | Kanban | Peta Proses`) di `TugasPage.jsx`.
- [x] **SLICE-03:** Task Dependency, Blocker Reason wajib isi (`taskGuards.js`), dan Capacity Soft Guard (`TaskDetailDrawer.jsx`, `TaskFormModal.jsx`, `ReassignTaskModal.jsx`).
- [x] **SLICE-04:** Export/Import JSON bervalidasi (`workspaceBackup.js`), shortcut keyboard `C` buat tugas cepat (`AppShell.jsx`, `ShortcutHelpModal.jsx`), dan validasi tenggat tugas terhadap tenggat proyek (`TaskFormModal.jsx`).
- [x] **SLICE-05:** Plugin **Notification Smart Handoff (WhatsApp & Email)** (`src/plugins/notification/`) menyimak *High-Signal Events* (`task:reassigned`, `task:statusChanged`) dan menyuntikkan tombol **Kirim WA** & **Kirim Email** ke slot `taskDrawer.actions`.
- [x] **SLICE-06:** Sinkronisasi dokumentasi `README.md` dan `CHECKLIST-PENGUMPULAN.md` dengan seluruh pembaruan aktual SLICE-01 s.d. SLICE-05 tanpa mengubah kode sumber di `src/` maupun `tests/`.

## Daftar Event Inti (Core -> Plugin)
- `task:created` — `{ task, actorId, timestamp }`
- `task:statusChanged` — `{ taskId, fromStatus, toStatus, actorId, timestamp }`
- `task:reassigned` — `{ taskId, fromAssigneeId, toAssigneeId, actorId, timestamp }`

## Daftar UI Mount Slots
- `kanban.header.actions` — Area aksi tambahan di header papan Kanban (`TugasPage.jsx`).
- `tugas.view.processTree` — Kanvas tampilan **Peta Proses (Process Genealogy Tree)** di halaman Tugas (`TugasPage.jsx`).
- `taskDrawer.actions` — Area aksi tambahan di laci detail tugas (`TaskDetailDrawer.jsx`).
