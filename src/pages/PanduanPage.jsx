import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  FolderKanban,
  HelpCircle,
  Keyboard,
  LayoutDashboard,
  Link2,
  ListTodo,
  Moon,
  PanelLeftClose,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button, Card, Kbd } from '../components/ui/Primitives.jsx';

const DETAILED_GUIDES = [
  {
    step: '01',
    pageId: 'ringkasan',
    title: 'Ringkasan Kerja Tim & Fokus Pribadi',
    menuLabel: 'Menu Ringkasan',
    ctaLabel: 'Buka Ringkasan',
    Icon: LayoutDashboard,
    summary:
      'Pantau kondisi proyek, pembagian tugas anggota, progres selesai, hambatan aktif, dan antrean kerja harian secara adaptif sesuai peran.',
    steps: [
      'Saat pertama kali membuka SELARAS, perhatikan banner Mode Demo Lokal di bagian atas untuk melihat akun aktif Anda (Lead atau Anggota) atau klik "Pilih Akun" untuk langsung berganti peran.',
      'Tampilan Ringkasan menyesuaikan peran: Lead melihat analitik beban kerja tim dan grafik aktivitas terlebih dahulu; Anggota langsung melihat Fokus Anggota dan Antrean Tugas pribadi di bagian atas.',
      'Gunakan tombol aksi utama di kanan atas yang menyesuaikan kondisi: Lead diarahkan membuat atau membuka Proyek, sedangkan Anggota diarahkan ke Tugas Saya atau Proyek Tim.',
      'Pantau pita "Tugas Terhambat" dan "Prioritas Mendesak" (lewat tenggat) lalu klik judul tugas untuk langsung membuka panel detailnya.',
      'Periksa "Aktivitas Terbaru" di bagian bawah untuk mengikuti 5 pembaruan terakhir dari seluruh ruang kerja.',
    ],
  },
  {
    step: '02',
    pageId: 'proyek',
    title: 'Mengelola Proyek, Detail Proyek & Peta Proses',
    menuLabel: 'Menu Proyek',
    ctaLabel: 'Buka Proyek',
    Icon: FolderKanban,
    summary:
      'Buat proyek baru, buka halaman Detail Proyek dengan 4 tab (Ringkasan, Tugas, Peta Proses, Aktivitas), dan pantau kelulusan proyek 100%.',
    steps: [
      'Khusus Lead: klik "Proyek Baru", isi Nama Proyek (minimal 3 karakter), Bidang/Label, Target Tenggat, dan Deskripsi. Perubahan tenggat proyek akan otomatis dicek agar tidak lebih awal dari tenggat tugas yang sudah ada.',
      'Klik nama kartu proyek atau tombol "Buka proyek" untuk masuk ke halaman Detail Proyek yang memuat informasi status, target tenggat, progres, dan 4 tab khusus proyek tersebut.',
      'Tab Ringkasan menampilkan statistik proyek, anggota terlibat, dan daftar hambatan; tab Tugas mengelola papan Kanban/Daftar khusus proyek itu (termasuk tambah cepat otomatis terikat proyek).',
      'Tab Peta Proses menampilkan graf ketergantungan berarah berbasis prasyarat nyata antar-tugas dalam proyek (lengkap dengan kontrol zoom), sementara tab Aktivitas mencatat linimasa proyek tersebut.',
      'Proyek otomatis berstatus Selesai (100%) ketika seluruh tugas di dalamnya selesai (minimal 1 tugas), dan kembali Aktif jika ada tugas baru atau tugas yang dibuka kembali.',
    ],
  },
  {
    step: '03',
    pageId: 'tugas',
    title: 'Tugas Saya, Semua Tugas, Kanban, Sub-tugas & Hambatan',
    menuLabel: 'Menu Tugas',
    ctaLabel: 'Buka Menu Tugas',
    Icon: ListTodo,
    summary:
      'Kerjakan tugas dalam 3 status utama (Belum Dimulai → Sedang Dikerjakan → Selesai), lengkapi sub-tugas, unggah hasil kerja, serta laporkan hambatan.',
    steps: [
      'Gunakan pemilih cakupan "Tugas Saya" dan "Semua Tugas" di kanan atas: Anggota otomatis dibuka di "Tugas Saya" agar fokus, sedangkan Lead dibuka di "Semua Tugas" untuk memantau lintas proyek.',
      'Saring pekerjaan memakai pencarian ("/"), Proyek, Anggota, Status (Belum Dimulai/Sedang Dikerjakan/Selesai), atau Tenggat, lalu pilih tampilan "Kanban" (seret kartu atau geser di HP) atau "Daftar".',
      'Lead dapat membuat tugas lewat "Tugas Baru" atau Quick-Add di kolom Belum Dimulai (wajib memilih proyek tujuan), serta menautkan prasyarat tugas agar urutan pengerjaan terjaga dan tidak melingkar.',
      'Buka Panel Detail Tugas untuk mencentang sub-tugas (jika masih ada sub-tugas belum dicentang saat menyelesaikan tugas, muncul dialog konfirmasi) dan mengunggah lampiran hasil kerja berupa file maks 5 MB (PDF, Office, gambar, ZIP) atau tautan.',
      'Jika menemui kendala, klik "Lapor Hambatan" dan tuliskan alasan (minimal 5 karakter). Tugas terhambat otomatis mengirim notifikasi ke seluruh Lead dan tidak dapat diselesaikan sampai hambatan dicabut.',
    ],
  },
  {
    step: '04',
    pageId: 'kalender',
    title: 'Memantau Tenggat di Kalender',
    menuLabel: 'Menu Kalender',
    ctaLabel: 'Buka Kalender',
    Icon: CalendarDays,
    summary:
      'Melihat jadwal jatuh tempo bulanan, memfilter tugas berdasarkan status tenggat, dan menjadwalkan tugas pada tanggal pilihan.',
    steps: [
      'Gunakan tombol panah "<" dan ">" untuk berpindah bulan, atau klik "Hari Ini" untuk kembali ke tanggal sekarang.',
      'Perhatikan indikator status pada kalender: lewat tenggat, terhambat, aktif, dan selesai ditampilkan jelas agar prioritas harian mudah terbaca.',
      'Saring kalender memakai filter Proyek, "Tugas Saya", Anggota, atau status Tenggat agar fokus pada jadwal tertentu.',
      'Klik tanggal mana pun untuk melihat daftar tugas pada hari tersebut di panel "Agenda Tenggat" sebelah kanan.',
      'Khusus Lead: klik "+ Tambah" di panel agenda (atau "Jadwalkan Tugas") untuk membuat tugas baru dengan tenggat otomatis mengikuti tanggal terpilih.',
    ],
  },
  {
    step: '05',
    pageId: 'tim',
    title: 'Anggota Tim, Beban Kerja & Pengalihan Tugas',
    menuLabel: 'Menu Anggota Tim',
    ctaLabel: 'Buka Anggota Tim',
    Icon: Users,
    summary:
      'Pantau beban kerja anggota, undang rekan baru, kelola peran Lead/Anggota, dan alihkan tugas secara terpandu dengan alasan wajib.',
    steps: [
      'Daftar tugas pada kartu anggota diringkas secara default agar halaman lebih bersih, sementara anggota dengan beban padat atau memiliki tugas lewat tenggat otomatis terbuka sebagai prioritas.',
      'Khusus Lead: klik "Undang Anggota" untuk menambah rekan (salin tautan ?invite=... untuk mencoba alur bergabung) atau ubah peran Lead/Anggota — Lead terakhir dilindungi agar tidak dapat diturunkan.',
      'Gunakan "1-Click Smart Workload Rebalance" saat beban tim timpang untuk memindahkan tugas dari anggota terpadat ke anggota yang lebih luang secara terukur.',
      'Lead dapat mengalihkan tugas secara individual maupun massal (centang beberapa kartu di menu Tugas) dengan alasan serah terima wajib minimal 5 karakter.',
      'Saat tugas dialihkan, riwayat progres, sub-tugas, komentar, lampiran, dan status hambatan tetap utuh; baik pemilik lama maupun penerima baru menerima notifikasi personal.',
    ],
  },
  {
    step: '06',
    pageId: 'aktivitas',
    title: 'Laporan Excel, Salin Ringkasan, Backup JSON & Linimasa',
    menuLabel: 'Menu Aktivitas & Laporan',
    ctaLabel: 'Buka Laporan',
    Icon: Activity,
    summary:
      'Unduh laporan Excel (.xlsx), salin ringkasan rapat, cadangkan/pulihkan data ruang kerja (JSON khusus Lead), dan telusuri linimasa aktivitas.',
    steps: [
      'Pada tab "Laporan Progres", pilih cakupan "Semua Proyek" atau 1 proyek tertentu untuk melihat ringkasan progres, status proyek, hambatan, dan tabel rincian tugas.',
      'Baik Lead maupun Anggota dapat mengklik "Salin Ringkasan" untuk menyalin laporan teks siap kirim ke WhatsApp/email, serta "Unduh Excel (.xlsx)" berisi 3 lembar rapi (Ringkasan, Rincian Tugas, Beban Kerja).',
      'Khusus Lead: gunakan "Ekspor JSON" untuk mencadangkan struktur ruang kerja dan "Impor JSON" untuk memulihkannya. Sebelum menimpa data, aplikasi memberi peringatan jika terdapat lampiran file lokal.',
      'Catatan lampiran pada backup JSON: metadata lampiran tersimpan di JSON, sedangkan isi biner file unggahan berada di IndexedDB browser lokal sehingga tidak ikut terbawa ke perangkat lain.',
      'Buka tab "Linimasa Aktivitas" untuk menyaring seluruh jejak perubahan tim berdasarkan kata kunci, proyek, atau anggota.',
    ],
  },
];

const HEADER_CONTROLS = [
  {
    Icon: Bell,
    title: 'Notifikasi Personal (Lonceng Kanan Atas)',
    detail:
      'Menampilkan notifikasi personal sesuai akun aktif: penugasan baru, pengalihan tugas (untuk pemilik lama & baru), laporan hambatan (untuk Lead), perubahan peran, penghapusan tugas, dan pengingat tenggat. Klik notifikasi untuk langsung membuka detail tugas terkait.',
  },
  {
    Icon: Users,
    title: 'Switch User / Ganti Akun Demo (Kanan Atas)',
    detail:
      'Klik nama pengguna di kanan atas untuk berganti akun Lead atau Anggota secara instan. Hak akses, urutan Ringkasan, cakupan default menu Tugas, dan notifikasi personal otomatis menyesuaikan akun aktif.',
  },
  {
    Icon: Moon,
    title: 'Mode Terang & Mode Gelap (Kanan Atas)',
    detail:
      'Klik ikon bulan/matahari di pojok kanan atas untuk mengganti tema terang atau gelap secara instan di seluruh halaman.',
  },
  {
    Icon: PanelLeftClose,
    title: 'Buka / Tutup Sidebar (Desktop & Seluler)',
    detail:
      'Di desktop, sidebar terbuka otomatis agar seluruh menu langsung terbaca dan dapat diperkecil lewat tombol panah ← / → (pilihan disimpan). Di seluler, klik tombol ☰ untuk membuka laci navigasi.',
  },
  {
    Icon: RotateCcw,
    title: 'Reset Data Demo (Khusus Lead)',
    detail:
      'Tersedia khusus Lead di bagian bawah sidebar dan Command Palette. Mengembalikan seluruh proyek, tugas, anggota, dan linimasa ke data contoh awal setelah konfirmasi.',
  },
  {
    Icon: Keyboard,
    title: 'Pintasan Keyboard & Command Palette',
    detail: (
      <>
        Tekan <Kbd>⌘K</Kbd> (atau <Kbd>Ctrl K</Kbd>) untuk pencarian cepat proyek, tugas, dan ganti
        akun; <Kbd>?</Kbd> untuk lembar pintasan; <Kbd>/</Kbd> di menu Tugas untuk fokus pencarian;
        serta <Kbd>Esc</Kbd> untuk menutup modal, panel detail, atau seleksi massal.
      </>
    ),
  },
];

const FAQ_ITEMS = [
  {
    id: 'faq-apa-itu',
    question: 'Apa itu SELARAS dan siapa penggunanya?',
    answer:
      'SELARAS adalah platform kolaborasi kerja tim untuk mengelola proyek, membagi tugas, memantau progres, dan menyusun laporan aktivitas dalam satu ruang kerja. Cocok untuk tim proyek, organisasi, maupun unit kerja dengan pembagian peran Lead dan Anggota.',
  },
  {
    id: 'faq-roles',
    question: 'Apa perbedaan hak akses antara Lead dan Anggota?',
    answer:
      'Lead dapat membuat/mengedit/menghapus proyek dan tugas, mengatur prasyarat, mengalihkan tugas, mengundang/mengelola anggota, melakukan Ekspor/Impor JSON, serta Reset Data Demo. Anggota fokus mengerjakan tugas miliknya (ubah status, sub-tugas, unggah lampiran, lapor hambatan), melihat proyek dan tugas tim, berdiskusi di komentar, serta mengunduh Excel dan menyalin ringkasan.',
  },
  {
    id: 'faq-status',
    question: 'Bagaimana pembagian 3 status tugas dan indikator kondisinya?',
    answer:
      'Setiap tugas memiliki 3 status utama: Belum Dimulai, Sedang Dikerjakan, dan Selesai. Kondisi khusus seperti Terhambat, Menunggu Prasyarat, dan Lewat Tenggat ditampilkan sebagai indikator terpisah. Tugas yang masih Terhambat atau memiliki Prasyarat belum selesai tidak dapat diselesaikan sampai kendalanya dibereskan.',
  },
  {
    id: 'faq-storage',
    question: 'Bagaimana cara kerja Mode Demo Lokal, lampiran file, dan Backup JSON?',
    answer:
      'SELARAS berjalan sepenuhnya di browser (frontend-only) tanpa server backend. Data proyek dan tugas tersimpan di localStorage, sedangkan file lampiran unggahan (maks 5 MB/file) disimpan di IndexedDB browser perangkat ini dan tidak tersinkronisasi otomatis ke perangkat lain. Lead dapat mencadangkan data struktur melalui Ekspor/Impor JSON (file lampiran lokal perlu disimpan terpisah jika berpindah perangkat).',
  },
];

export function PanduanPage({ onNavigate }) {
  const [openGuides, setOpenGuides] = useState({});
  const [kontrolOpen, setKontrolOpen] = useState(false);
  const [faqOpenMap, setFaqOpenMap] = useState({});

  const toggleGuide = (pageId) => {
    setOpenGuides((prev) => ({ ...prev, [pageId]: !prev[pageId] }));
  };

  const toggleFaq = (id) => {
    setFaqOpenMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Header + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="editorial-eyebrow text-neutral-500 dark:text-neutral-400">
            Dokumentasi Ruang Kerja
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-[26px] dark:text-[#F6F7ED]">
            Panduan{' '}
            <span className="font-editorial-serif text-[1.08em] font-normal">Penggunaan</span>
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            Klik bagian di bawah untuk membuka langkah-langkah tutorial, tombol kontrol, maupun tanya jawab.
          </p>
        </div>

        <Button onClick={() => onNavigate('ringkasan')} className="shrink-0">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>Mulai dari Ringkasan</span>
        </Button>
      </div>

      {/* Tips Cepat Produktivitas */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] px-4 py-3 text-xs text-neutral-700 dark:border-neutral-800 dark:bg-[#22221E] dark:text-neutral-200">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tips Cepat:</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>⌘K</Kbd>
            <span>Buka Command Palette</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>?</Kbd>
            <span>Lihat semua pintasan</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <strong className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              1-Click Smart Workload Rebalance
            </strong>
            <span>di menu Anggota Tim</span>
          </span>
        </div>
      </div>

      {/* Bagian 1: Akordeon Tutorial Per Menu */}
      <section aria-label="Tutorial penggunaan setiap menu" className="space-y-3">
        {DETAILED_GUIDES.map(({ step, pageId, title, menuLabel, ctaLabel, Icon, summary, steps }) => {
          const isOpen = Boolean(openGuides[pageId]);
          return (
            <Card key={pageId} id={`panduan-${pageId}`} className="scroll-mt-20 overflow-hidden">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGuide(pageId)}
                className="flex w-full items-start justify-between gap-3 p-4 text-left transition hover:bg-[#F4F4F4]/50 focus-visible:outline-offset-[-2px] sm:items-center sm:p-5 dark:hover:bg-[#20201E] cursor-pointer"
              >
                <div className="flex min-w-0 items-start gap-3 sm:items-center">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F7ED] text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                        Bagian {step} · {menuLabel}
                      </span>
                      <span className="rounded-full bg-[#F4F4F4] px-2 py-0.5 text-[10px] font-medium tabular-nums text-neutral-600 dark:bg-[#242422] dark:text-neutral-300">
                        {steps.length} langkah
                      </span>
                    </div>
                    <h3 className="mt-0.5 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                      {title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {summary}
                    </p>
                  </div>
                </div>

                <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-neutral-500 sm:mt-0 dark:text-neutral-400">
                  <span className="hidden sm:inline">{isOpen ? 'Tutup' : 'Lihat cara'}</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#1F1F1F] dark:text-[#F6F7ED]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease-out)] ${
                  isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
                aria-hidden={!isOpen}
                inert={!isOpen}
              >
                <div className="overflow-hidden">
                  <div className="border-t border-neutral-200/80 bg-[#F4F4F4]/30 px-4 py-4 sm:px-5 sm:py-5 dark:border-neutral-800 dark:bg-[#141413]/70">
                    <ol className="space-y-3">
                      {steps.map((stepText, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-xs leading-relaxed sm:text-[13px]">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1F1F1F] font-mono text-[10px] font-bold tabular-nums text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]">
                            {idx + 1}
                          </span>
                          <span className="text-neutral-700 dark:text-neutral-200">{stepText}</span>
                        </li>
                      ))}
                    </ol>

                    <div className="mt-4 flex justify-end border-t border-neutral-200/70 pt-3.5 dark:border-neutral-800">
                      <Button size="sm" variant="secondary" onClick={() => onNavigate(pageId)}>
                        <span>{ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </section>

      {/* Bagian 2: Kontrol Ruang Kerja (Dapat Diklik Buka/Tutup) */}
      <section
        id="panduan-kontrol"
        aria-label="Kontrol ruang kerja dan pintasan"
        className="scroll-mt-20 overflow-hidden rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] dark:border-neutral-800 dark:bg-[#22221E]"
      >
        <button
          type="button"
          aria-expanded={kontrolOpen}
          onClick={() => setKontrolOpen((prev) => !prev)}
          className="flex w-full items-start justify-between gap-3 p-4 text-left transition hover:bg-black/[0.02] focus-visible:outline-offset-[-2px] sm:items-center sm:p-5 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1F1F1F] dark:bg-[#191918] dark:text-[#F6F7ED]">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-neutral-700 dark:bg-[#191918] dark:text-neutral-300">
                  <Link2 className="h-3 w-3" aria-hidden="true" />
                  <span>Tersedia global</span>
                </span>
              </div>
              <h3 className="mt-0.5 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Kontrol Ruang Kerja (Bar Atas, Sidebar &amp; Pintasan)
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                Penjelasan Lonceng Notifikasi, Pilih Pengguna Aktif, Mode Gelap, Sidebar, Reset Data Demo, dan pintasan keyboard.
              </p>
            </div>
          </div>

          <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-neutral-600 sm:mt-0 dark:text-neutral-300">
            <span className="hidden sm:inline">{kontrolOpen ? 'Tutup' : 'Lihat detail'}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                kontrolOpen ? 'rotate-180 text-[#1F1F1F] dark:text-[#F6F7ED]' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        </button>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease-out)] ${
            kontrolOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
          aria-hidden={!kontrolOpen}
          inert={!kontrolOpen}
        >
          <div className="overflow-hidden">
            <div className="grid grid-cols-1 gap-3.5 border-t border-neutral-200/80 p-4 sm:p-5 md:grid-cols-2 lg:grid-cols-3 dark:border-neutral-800">
              {HEADER_CONTROLS.map(({ Icon, title, detail }) => (
                <div
                  key={title}
                  className="flex items-start gap-3 rounded-xl border border-neutral-200/80 bg-white/85 p-3.5 dark:border-neutral-800 dark:bg-[#191918]/90"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F4F4F4] text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">{title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                      {detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bagian 3: FAQ Singkat (Dapat Diklik Per Pertanyaan) */}
      <Card id="panduan-faq" className="scroll-mt-20 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#1F1F1F] dark:text-[#F6F7ED]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              Pertanyaan Umum (FAQ)
            </h3>
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            Klik pertanyaan untuk melihat jawaban
          </span>
        </div>

        <div className="mt-4 divide-y divide-neutral-200/80 dark:divide-neutral-800">
          {FAQ_ITEMS.map(({ id, question, answer }) => {
            const isOpen = Boolean(faqOpenMap[id]);
            return (
              <div key={id} className="py-1 first:pt-0 last:pb-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleFaq(id)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-[#F4F4F4]/60 focus-visible:outline-offset-[-2px] dark:hover:bg-[#20201E] cursor-pointer"
                >
                  <span className="text-xs font-semibold text-[#1F1F1F] sm:text-sm dark:text-[#F6F7ED]">
                    {question}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#1F1F1F] dark:text-[#F6F7ED]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease-out)] ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                  aria-hidden={!isOpen}
                  inert={!isOpen}
                >
                  <div className="overflow-hidden">
                    <p className="px-2 pb-3 text-xs leading-relaxed text-neutral-600 sm:text-[13px] dark:text-neutral-300">
                      {answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
