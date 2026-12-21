import { getTaskStatusLabel } from '../../utils/taskStatus.js';

/**
 * Menentukan apakah sebuah event termasuk High-Signal Event yang layak memicu notifikasi handoff.
 * @param {string} eventName
 * @param {object} payload
 * @returns {boolean}
 */
export function isHighSignalEvent(eventName, payload) {
  if (!payload || typeof payload !== 'object') return false;

  if (eventName === 'task:reassigned') {
    return Boolean(
      payload.fromAssigneeId !== undefined &&
        payload.toAssigneeId !== undefined &&
        payload.fromAssigneeId !== payload.toAssigneeId
    );
  }

  if (eventName === 'task:statusChanged') {
    return Boolean(payload.fromStatus !== payload.toStatus && payload.toStatus === 'done');
  }

  return false;
}

/**
 * Menyusun pesan notifikasi handoff berbahasa Indonesia dari detail tugas.
 * @param {{ task: object, projectName?: string, assigneeName?: string }} params
 * @returns {string}
 */
export function buildNotificationMessage({ task, projectName = '', assigneeName = '' }) {
  const safeTask = task && typeof task === 'object' ? task : {};
  const statusLabel = getTaskStatusLabel(safeTask.status);
  const lines = [
    `[SELARAS] Pembaruan Tugas`,
    `Proyek: ${projectName || '-'}`,
    `Tugas: ${safeTask.title || '-'}`,
    `Penanggung Jawab: ${assigneeName || '-'}`,
    `Tenggat: ${safeTask.dueDate || '-'}`,
    `Status: ${statusLabel}`,
  ];

  if (safeTask.blocked === true) {
    lines.push(`Hambatan: ${safeTask.blockerReason || 'Sedang terhambat'}`);
  }

  return lines.join('\n');
}

/**
 * Membentuk URL WhatsApp (wa.me) dengan normalisasi nomor 08 -> 62.
 * @param {string} message
 * @param {string} [phone]
 * @returns {string}
 */
export function buildWhatsAppUrl(message, phone = '') {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  }
  const encoded = encodeURIComponent(String(message || ''));
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

const SAFE_EMAIL_PATTERN = /^[^\s@?,;#\r\n]+@[^\s@?,;#\r\n]+\.[^\s@?,;#\r\n]+$/;

/**
 * Membentuk URL mailto: dengan subject dan body ter-encode.
 * @param {{ email?: string, subject?: string, body?: string }} params
 * @returns {string}
 */
export function buildMailtoUrl({ email = '', subject = '', body = '' }) {
  const cleanEmail = String(email || '').trim();
  let safeEmail = '';
  if (SAFE_EMAIL_PATTERN.test(cleanEmail)) {
    const [localPart, domainPart] = cleanEmail.split('@');
    safeEmail = `${encodeURIComponent(localPart)}@${encodeURIComponent(domainPart)}`;
  }
  const encodedSubject = encodeURIComponent(String(subject || ''));
  const encodedBody = encodeURIComponent(String(body || ''));
  return `mailto:${safeEmail}?subject=${encodedSubject}&body=${encodedBody}`;
}
