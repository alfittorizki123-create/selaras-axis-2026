import { Keyboard } from 'lucide-react';
import { Modal } from '../ui/Modal.jsx';
import { Kbd } from '../ui/Primitives.jsx';

const SHORTCUT_GROUPS = [
  {
    id: 'global',
    title: 'Navigasi & Kendali Global',
    items: [
      {
        id: 'cmd-k',
        label: 'Buka Command Palette',
        description: 'Cari halaman, proyek, tugas, anggota, atau aksi cepat',
        combos: [
          ['⌘', 'K'],
          ['Ctrl', 'K'],
        ],
      },
      {
        id: 'help',
        label: 'Panduan Pintasan Keyboard',
        description: 'Tampilkan jendela bantuan pintasan ini kapan saja',
        combos: [['?']],
      },
      {
        id: 'esc',
        label: 'Tutup Panel atau Menu',
        description: 'Tutup modal, laci detail tugas, Command Palette, atau popover',
        combos: [['Esc']],
      },
    ],
  },
  {
    id: 'workspace',
    title: 'Tugas & Interaksi Daftar',
    items: [
      {
        id: 'quick-create-task',
        label: 'Buat Tugas Cepat (Lead)',
        description: 'Buka formulir tugas baru dari halaman mana saja saat tidak mengetik',
        combos: [['C']],
      },
      {
        id: 'search-tasks',
        label: 'Fokus Pencarian Tugas',
        description: 'Langsung mengarahkan kursor ke kotak cari di halaman tugas',
        combos: [['/']],
      },
      {
        id: 'tabs',
        label: 'Pindah Tab Segmen',
        description: 'Geser antar tab filter atau tampilan Laporan & Linimasa',
        combos: [['←', '→']],
      },
      {
        id: 'menu-nav',
        label: 'Navigasi Daftar & Menu',
        description: 'Pilih item pada Command Palette atau pemilih pengguna aktif',
        combos: [['↑', '↓'], ['↵']],
      },
    ],
  },
];

export function ShortcutHelpModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pintasan Keyboard"
      subtitle="Kendalikan ruang kerja SELARAS lebih cepat tanpa melepas tangan dari papan ketik."
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`shortcut-group-${group.id}`}>
            <h3
              id={`shortcut-group-${group.id}`}
              className="editorial-eyebrow text-neutral-500 dark:text-neutral-400"
            >
              {group.title}
            </h3>

            <div className="mt-2 divide-y divide-neutral-200/75 rounded-2xl border border-neutral-200/80 bg-[#FAF9F5]/65 dark:divide-neutral-800 dark:border-neutral-800 dark:bg-[#141413]/80">
              {group.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {item.combos.map((combo, comboIdx) => (
                      <span key={combo.join('+')} className="inline-flex items-center gap-1">
                        {comboIdx > 0 && (
                          <span className="px-0.5 text-[10px] text-neutral-400 dark:text-neutral-500">
                            /
                          </span>
                        )}
                        {combo.map((keyLabel, keyIdx) => (
                          <span key={keyLabel} className="inline-flex items-center gap-0.5">
                            {keyIdx > 0 && combo.length === 2 && keyLabel === 'K' && (
                              <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                                +
                              </span>
                            )}
                            <Kbd>{keyLabel}</Kbd>
                          </span>
                        ))}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}

        <div className="flex items-start gap-2.5 rounded-xl border border-neutral-200/80 bg-[#F6F7ED]/80 px-3.5 py-2.5 text-[11px] leading-relaxed text-neutral-600 dark:border-neutral-800 dark:bg-[#20201C] dark:text-neutral-300">
          <Keyboard
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F1F1F] dark:text-[#F6F7ED]"
            aria-hidden="true"
          />
          <p>
            Pintasan satu tombol seperti <Kbd>?</Kbd> dan <Kbd>/</Kbd> otomatis dinonaktifkan saat
            Anda sedang mengetik di kolom input atau catatan.
          </p>
        </div>
      </div>
    </Modal>
  );
}
