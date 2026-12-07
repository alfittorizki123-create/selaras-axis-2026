const DB_NAME = 'selaras_attachments_db';
const DB_VERSION = 1;
const STORE_NAME = 'files';

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB per file
export const MAX_ATTACHMENTS_PER_TASK = 10;

export const ALLOWED_ATTACHMENT_MIME_BY_EXT = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain',
  csv: 'text/csv',
  zip: 'application/zip',
};

export const ATTACHMENT_ACCEPT_ATTR = Object.keys(ALLOWED_ATTACHMENT_MIME_BY_EXT)
  .map((ext) => `.${ext}`)
  .join(',');

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp']);
const OFFICE_EXTS = new Set(['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx']);

const memoryBlobFallback = new Map();

function getFileExtension(name = '') {
  const clean = String(name).trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  if (idx === -1 || idx === clean.length - 1) return '';
  return clean.slice(idx + 1);
}

export function isImageAttachment(attachment) {
  if (!attachment || attachment.kind !== 'file') return false;
  const mime = String(attachment.mimeType || '').toLowerCase();
  const ext = getFileExtension(attachment.name);
  return (
    mime === 'image/png' ||
    mime === 'image/jpeg' ||
    mime === 'image/webp' ||
    IMAGE_EXTS.has(ext)
  );
}

export function isPdfAttachment(attachment) {
  if (!attachment || attachment.kind !== 'file') return false;
  const mime = String(attachment.mimeType || '').toLowerCase();
  const ext = getFileExtension(attachment.name);
  return mime === 'application/pdf' || ext === 'pdf';
}

export function getAttachmentCategory(attachment) {
  if (!attachment) return 'file';
  if (attachment.kind === 'link') return 'link';
  if (isPdfAttachment(attachment)) return 'pdf';
  if (isImageAttachment(attachment)) return 'image';
  const ext = getFileExtension(attachment.name);
  if (ext === 'zip') return 'archive';
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return 'sheet';
  if (OFFICE_EXTS.has(ext) || ext === 'txt') return 'doc';
  return 'file';
}

export function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return '0 B';
  if (size < 1024) return `${Math.round(size)} B`;
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1).replace('.', ',')} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

export function sanitizeHttpUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Tautan URL wajib diisi.' };
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Tautan harus diawali https:// atau http://.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Protokol tautan harus http:// atau https://.' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { ok: false, error: 'Masukkan alamat tautan yang valid (contoh: https://docs.google.com/...).' };
    }
    return { ok: true, url: parsed.toString(), hostname: parsed.hostname.replace(/^www\./i, '') };
  } catch {
    return { ok: false, error: 'Format tautan URL tidak valid.' };
  }
}

export function validateAttachmentFile(file) {
  if (!file) {
    return { ok: false, error: 'Pilih file terlebih dahulu.' };
  }
  if (typeof file.size !== 'number' || file.size <= 0) {
    return { ok: false, error: 'File kosong (0 byte) tidak dapat diunggah.' };
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      error: `Ukuran file "${file.name}" (${formatFileSize(file.size)}) melebihi batas maksimal 5 MB.`,
    };
  }
  const ext = getFileExtension(file.name);
  const expectedMime = ALLOWED_ATTACHMENT_MIME_BY_EXT[ext];
  if (!expectedMime) {
    return {
      ok: false,
      error:
        'Format file tidak didukung. Gunakan PDF, Office (DOCX/XLSX/PPTX), Gambar (PNG/JPG/WEBP), TXT/CSV, atau ZIP.',
    };
  }
  return {
    ok: true,
    mimeType: file.type || expectedMime,
    ext,
  };
}

export function normalizeAttachments(rawAttachments) {
  if (!Array.isArray(rawAttachments)) return [];
  const forbidden = new Set(['__proto__', 'constructor', 'prototype']);
  return rawAttachments
    .filter((att) => {
      if (!att || typeof att !== 'object' || Array.isArray(att)) return false;
      for (const key of Object.keys(att)) {
        if (forbidden.has(key)) return false;
      }
      if (typeof att.id !== 'string' || !att.id.trim()) return false;
      if (typeof att.name !== 'string' || !att.name.trim()) return false;
      if (att.kind === 'link') {
        return typeof att.url === 'string' && sanitizeHttpUrl(att.url).ok;
      }
      return att.kind === 'file';
    })
    .slice(0, MAX_ATTACHMENTS_PER_TASK)
    .map((att) => {
      if (att.kind === 'link') {
        const cleanUrl = sanitizeHttpUrl(att.url).url;
        return {
          id: att.id,
          kind: 'link',
          name: att.name.trim().slice(0, 140),
          url: cleanUrl,
          mimeType: '',
          size: 0,
          demoSeedKey: '',
          uploadedById: typeof att.uploadedById === 'string' ? att.uploadedById : '',
          uploadedAt: typeof att.uploadedAt === 'string' ? att.uploadedAt : new Date().toISOString(),
        };
      }
      return {
        id: att.id,
        kind: 'file',
        name: att.name.trim().slice(0, 140),
        url: '',
        mimeType:
          typeof att.mimeType === 'string' && att.mimeType.trim()
            ? att.mimeType
            : ALLOWED_ATTACHMENT_MIME_BY_EXT[getFileExtension(att.name)] || 'application/octet-stream',
        size: Number.isFinite(Number(att.size)) ? Math.max(0, Number(att.size)) : 0,
        demoSeedKey: typeof att.demoSeedKey === 'string' ? att.demoSeedKey : '',
        uploadedById: typeof att.uploadedById === 'string' ? att.uploadedById : '',
        uploadedAt: typeof att.uploadedAt === 'string' ? att.uploadedAt : new Date().toISOString(),
      };
    });
}

function pdfEscape(text) {
  return String(text || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Membuat file PDF 1.4 valid secara lokal tanpa pustaka eksternal untuk dokumen contoh bawaan.
 */
export function createSamplePdfBlob({ title, subtitle, lines = [] }) {
  const streamParts = [
    'BT',
    '/F1 16 Tf',
    '54 770 Td',
    `(${pdfEscape(title)}) Tj`,
    '/F2 10 Tf',
    '0 -20 Td',
    `(${pdfEscape(subtitle)}) Tj`,
    'ET',
    '0.82 0.82 0.80 RG 1 w 54 736 m 541 736 l S',
    'BT',
    '/F2 11 Tf',
    '54 712 Td',
  ];

  lines.forEach((line, idx) => {
    if (idx > 0) streamParts.push('0 -18 Td');
    streamParts.push(`(${pdfEscape(line)}) Tj`);
  });

  streamParts.push('ET');
  const streamContent = streamParts.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdfText = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(pdfText.length);
    pdfText += obj;
  });

  const xrefOffset = pdfText.length;
  pdfText += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdfText += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdfText += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const bytes = new TextEncoder().encode(pdfText);
  return new Blob([bytes], { type: 'application/pdf' });
}

export const DEMO_SEED_PDFS = {
  'riset-audiens-pdf': {
    title: 'SELARAS - Ringkasan Riset Pesan & Segmen Audiens',
    subtitle: 'Proyek: Peluncuran Website & Kampanye Produk | Dokumen Contoh Siap Uji',
    lines: [
      '1. Ringkasan Temuan Utama:',
      '   - Tim operasional membutuhkan satu tempat untuk melihat tenggat & penanggung jawab.',
      '   - Komentar dan sub-tugas mengurangi miskomunikasi di grup chat terpisah.',
      '2. Segmen Prioritas:',
      '   - Tim proyek lintas divisi (5-20 orang) dan panitia kegiatan tahunan.',
      '3. Rekomendasi Pesan Halaman Utama:',
      '   - Fokus pada kejelasan tugas, alih tanggung jawab, dan laporan instan.',
    ],
  },
  'sop-internal-pdf': {
    title: 'SELARAS - Draf SOP Persetujuan Berkas Internal v1',
    subtitle: 'Proyek: Pembaruan SOP & Arsip Digital | Dokumen Contoh Siap Uji',
    lines: [
      '1. Tujuan Dokumen:',
      '   - Menyeragamkan alur pengajuan, pemeriksaan, dan persetujuan dokumen tim.',
      '2. Tahapan Verifikasi:',
      '   - Pemohon melampirkan berkas PDF/Dokumen pada tugas terkait di SELARAS.',
      '   - Koordinator memeriksa kelengkapan dan menandai sub-tugas verifikasi.',
      '3. Standar Penamaan File:',
      '   - Format: [DIVISI]-[NAMA-BERKAS]-v[NOMOR].pdf',
    ],
  },
};

export function getDemoSeedPdfSize(demoSeedKey) {
  const spec = DEMO_SEED_PDFS[demoSeedKey];
  if (!spec) return 0;
  return createSamplePdfBlob(spec).size;
}

function hasIndexedDb() {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openAttachmentDb() {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDb()) {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka IndexedDB'));
  });
}

export async function saveAttachmentBlob(id, blob) {
  if (!id || !blob) return;
  memoryBlobFallback.set(id, blob);
  if (!hasIndexedDb()) return;
  try {
    const db = await openAttachmentDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ id, blob, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Tetap aman memakai fallback memori sesi jika IndexedDB diblokir browser
  }
}

export async function getAttachmentBlob(attachment) {
  if (!attachment || attachment.kind !== 'file') return null;

  if (memoryBlobFallback.has(attachment.id)) {
    return memoryBlobFallback.get(attachment.id);
  }

  if (hasIndexedDb()) {
    try {
      const db = await openAttachmentDb();
      const record = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(attachment.id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (record?.blob) {
        memoryBlobFallback.set(attachment.id, record.blob);
        return record.blob;
      }
    } catch {
      // Lanjut cek fallback demo PDF bawaan
    }
  }

  if (attachment.demoSeedKey && DEMO_SEED_PDFS[attachment.demoSeedKey]) {
    const demoBlob = createSamplePdfBlob(DEMO_SEED_PDFS[attachment.demoSeedKey]);
    memoryBlobFallback.set(attachment.id, demoBlob);
    return demoBlob;
  }

  return null;
}

export async function deleteAttachmentBlobs(ids = []) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  ids.forEach((id) => memoryBlobFallback.delete(id));
  if (!hasIndexedDb()) return;
  try {
    const db = await openAttachmentDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      ids.forEach((id) => {
        if (id) store.delete(id);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Abaikan error pembersihan IndexedDB
  }
}

export async function clearAllAttachmentBlobs() {
  memoryBlobFallback.clear();
  if (!hasIndexedDb()) return;
  try {
    const db = await openAttachmentDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Abaikan error pembersihan IndexedDB
  }
}
