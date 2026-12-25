/**
 * Sumber kebenaran tunggal untuk batas panjang karakter input SELARAS (AUD-C-03).
 *
 * Prinsip:
 * - Menghitung karakter berbasis code point Unicode (Array.from) agar emoji/surrogate pair
 *   dihitung sebagai 1 karakter, bukan 2 unit UTF-16.
 * - Tidak memotong teks secara diam-diam; validasi menolak input melebihi batas dengan pesan jelas.
 * - Saat mengedit data lama yang sudah melebihi batas, batas hanya diberlakukan apabila pengguna
 *   benar-benar mengubah field tersebut (existing data protection).
 */

export const INPUT_LIMITS = Object.freeze({
  PROJECT_NAME: 120,
  PROJECT_DESCRIPTION: 2000,
  TASK_TITLE: 150,
  TASK_DESCRIPTION: 3000,
  MEMBER_NAME: 100,
  MEMBER_TITLE: 100,
  SUBTASK_TEXT: 200,
  COMMENT_TEXT: 2000,
  BLOCKER_REASON: 1000,
  HANDOVER_NOTE: 2000,
});

export const INPUT_FIELD_LABELS = Object.freeze({
  PROJECT_NAME: 'Nama proyek',
  PROJECT_DESCRIPTION: 'Deskripsi proyek',
  TASK_TITLE: 'Judul tugas',
  TASK_DESCRIPTION: 'Deskripsi tugas',
  MEMBER_NAME: 'Nama anggota',
  MEMBER_TITLE: 'Jabatan anggota',
  SUBTASK_TEXT: 'Sub-tugas',
  COMMENT_TEXT: 'Komentar',
  BLOCKER_REASON: 'Alasan hambatan',
  HANDOVER_NOTE: 'Catatan serah terima',
});

/**
 * Menghitung jumlah karakter Unicode (code points) secara aman.
 */
export function countChars(value) {
  if (value == null) return 0;
  return Array.from(String(value)).length;
}

/**
 * Memformat angka ribuan menggunakan pemisah titik gaya Bahasa Indonesia (mis. 2.000).
 */
export function formatLimitNumber(n) {
  return Number(n).toLocaleString('id-ID');
}

/**
 * Memvalidasi panjang maksimum suatu field teks.
 *
 * @param {string} value - Nilai input yang akan divalidasi.
 * @param {keyof typeof INPUT_LIMITS} limitKey - Kunci batas dari INPUT_LIMITS.
 * @param {{ existingValue?: string, trim?: boolean }} [options]
 * @returns {{ ok: boolean, length: number, limit: number, error: string }}
 */
export function validateMaxLength(value, limitKey, options = {}) {
  const limit = INPUT_LIMITS[limitKey];
  const label = INPUT_FIELD_LABELS[limitKey] || 'Teks';
  if (!limit) {
    return { ok: true, length: countChars(value), limit: Infinity, error: '' };
  }

  const raw = String(value ?? '');
  const normalized = options.trim === false ? raw : raw.trim();
  const length = countChars(normalized);

  // Perlindungan data lama: jika saat edit nilai tidak diubah dari data existing, tetap izinkan.
  if (options.existingValue !== undefined) {
    const existingNorm =
      options.trim === false
        ? String(options.existingValue ?? '')
        : String(options.existingValue ?? '').trim();
    if (normalized === existingNorm) {
      return { ok: true, length, limit, error: '' };
    }
  }

  if (length > limit) {
    return {
      ok: false,
      length,
      limit,
      error: `${label} terlalu panjang (${formatLimitNumber(length)}/${formatLimitNumber(limit)} karakter). Maksimal ${formatLimitNumber(limit)} karakter.`,
    };
  }

  return { ok: true, length, limit, error: '' };
}

/**
 * Menentukan apakah penghitung karakter halus perlu ditampilkan
 * (muncul saat >= 80% batas atau saat sudah melebihi batas).
 */
export function getCharCounterMeta(value, limitKey) {
  const limit = INPUT_LIMITS[limitKey];
  if (!limit) return { show: false, length: 0, limit: 0, exceeded: false, near: false, text: '' };
  const length = countChars(String(value ?? '').trim());
  const rawLength = countChars(String(value ?? ''));
  const effectiveLength = Math.max(length, rawLength);
  const exceeded = length > limit;
  const near = effectiveLength >= Math.floor(limit * 0.8);
  return {
    show: near || exceeded,
    length,
    rawLength,
    limit,
    exceeded,
    near,
    text: `${formatLimitNumber(length)} / ${formatLimitNumber(limit)} karakter`,
  };
}
