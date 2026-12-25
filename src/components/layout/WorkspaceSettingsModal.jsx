import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, HardDrive, RotateCcw, Upload } from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { offsetDate } from '../../utils/format.js';
import { parseAndValidateWorkspaceBackup } from '../../utils/workspaceBackup.js';
import { Button } from '../ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../ui/Modal.jsx';

const MAX_BACKUP_FILE_BYTES = 2 * 1024 * 1024;

export function WorkspaceSettingsModal({ open, onClose, onRequestReset }) {
  const {
    tasks,
    isLead,
    exportWorkspaceData,
    importWorkspaceData,
    notify,
  } = useWorkspace();

  const fileInputRef = useRef(null);
  const [pendingImport, setPendingImport] = useState(null);

  useEffect(() => {
    if (!isLead) {
      setPendingImport(null);
      if (open) {
        onClose?.();
      }
    }
  }, [isLead, open, onClose]);

  useEffect(() => {
    if (!open) {
      setPendingImport(null);
    }
  }, [open]);

  const localFileAttachmentCount = useMemo(
    () =>
      tasks.reduce(
        (sum, t) =>
          sum +
          (Array.isArray(t.attachments)
            ? t.attachments.filter((a) => a && a.kind === 'file').length
            : 0),
        0
      ),
    [tasks]
  );

  const importedFileMetaCount = useMemo(() => {
    if (!pendingImport?.data) return 0;
    return pendingImport.data.tasks.reduce(
      (sum, t) =>
        sum +
        (Array.isArray(t.attachments)
          ? t.attachments.filter((a) => a && a.kind === 'file').length
          : 0),
      0
    );
  }, [pendingImport]);

  if (!isLead) return null;

  const handleDownloadBackup = () => {
    const res = exportWorkspaceData();
    if (!res?.ok) return;
    const blob = new Blob([res.json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `selaras-backup-${offsetDate(0)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(
      localFileAttachmentCount > 0
        ? `Cadangan data berhasil diunduh. Catatan: ${localFileAttachmentCount} file lampiran lokal di browser tidak ikut masuk ke file cadangan.`
        : 'Cadangan data ruang kerja berhasil diunduh.',
      'success'
    );
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      notify('Ukuran file cadangan melebihi batas maksimal 2 MB.', 'warning');
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseAndValidateWorkspaceBackup(text);
      if (!parsed.valid) {
        notify(parsed.error || 'File cadangan tidak valid atau rusak.', 'warning');
        return;
      }
      setPendingImport({
        fileName: file.name,
        data: parsed.data,
      });
    } catch {
      notify('Gagal membaca file cadangan.', 'warning');
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Pengaturan Ruang Kerja"
        subtitle="Kelola cadangan data lokal dan pemulihan data contoh (khusus Lead)."
        maxWidth="max-w-lg"
      >
        <div className="space-y-5">
          {/* Bagian 1: Cadangan Data */}
          <section
            aria-labelledby="ws-settings-backup-title"
            className="rounded-2xl border border-neutral-200/80 bg-[#F4F4F4]/60 p-4 dark:border-neutral-800 dark:bg-[#141413]"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#1F1F1F] shadow-2xs dark:bg-[#191918] dark:text-[#F6F7ED]">
                <HardDrive className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3
                  id="ws-settings-backup-title"
                  className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]"
                >
                  Cadangan Data
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  Data pekerjaan Anda tersimpan di browser pada perangkat ini. Unduh cadangan untuk
                  memulihkan data ketika diperlukan.
                </p>
              </div>
            </div>

            <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                onClick={handleDownloadBackup}
                className="flex-1 justify-center"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Unduh Cadangan</span>
              </Button>

              <Button
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 justify-center"
              >
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Pulihkan Data</span>
              </Button>

              <input
                id="v2-backup-json-input"
                name="workspaceBackupFile"
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                aria-label="Pilih file cadangan data SELARAS"
                onChange={handleFileChange}
              />
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
              Cadangan mencakup proyek, tugas, sub-tugas beserta kontributornya, prasyarat,
              komentar, anggota tim, tautan lampiran, dan linimasa aktivitas. File fisik yang
              diunggah (PDF, gambar, dokumen di browser lokal) tidak ikut tersimpan di file
              cadangan.
            </p>
          </section>

          {/* Bagian 2: Kembalikan Data Contoh */}
          <section
            aria-labelledby="ws-settings-reset-title"
            className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-900/50 dark:bg-rose-950/20"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#BE123C] shadow-2xs dark:bg-[#191918] dark:text-rose-400">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3
                  id="ws-settings-reset-title"
                  className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]"
                >
                  Data Contoh
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  Menghapus seluruh proyek, tugas, komentar, lampiran file lokal, dan linimasa saat
                  ini secara permanen lalu mengembalikan ruang kerja ke data contoh awal.
                </p>
              </div>
            </div>

            <div className="mt-3.5">
              <Button
                variant="danger"
                onClick={() => {
                  onClose?.();
                  onRequestReset?.();
                }}
                className="w-full justify-center sm:w-auto"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kembalikan Data Contoh</span>
              </Button>
            </div>
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport?.data) {
            importWorkspaceData(pendingImport.data);
          }
          setPendingImport(null);
        }}
        title="Konfirmasi Pemulihan Data"
        message={
          pendingImport?.data
            ? `File "${pendingImport.fileName}" berisi ${pendingImport.data.projects.length} proyek, ${pendingImport.data.tasks.length} tugas, dan ${pendingImport.data.members.length} anggota. Melanjutkan pemulihan akan menggantikan seluruh data ruang kerja saat ini.`
            : ''
        }
        confirmLabel="Ya, Pulihkan Data"
        confirmVariant="danger"
      >
        {pendingImport?.data && (
          <div className="mt-3 rounded-xl border border-amber-200/90 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="font-semibold">Perhatian Lampiran File Lokal:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px]">
              <li>
                {localFileAttachmentCount > 0
                  ? `${localFileAttachmentCount} file lampiran lokal di browser saat ini akan terhapus setelah pemulihan berhasil.`
                  : 'Tidak ada file lampiran lokal aktif yang terhapus saat ini.'}
              </li>
              <li>
                File cadangan hanya menyimpan tautan URL dan struktur data (bukan isi file unggahan
                fisik).
                {importedFileMetaCount > 0
                  ? ` Cadangan ini mencatat ${importedFileMetaCount} referensi file yang perlu diunggah ulang jika dibutuhkan.`
                  : ''}
              </li>
            </ul>
          </div>
        )}
      </ConfirmDialog>
    </>
  );
}
