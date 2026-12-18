import { describe, expect, it } from 'vitest';
import {
  buildMailtoUrl,
  buildNotificationMessage,
  buildWhatsAppUrl,
  isHighSignalEvent,
} from '../../src/plugins/notification/notificationLogic.js';

describe('Notification Smart Handoff Plugin Logic', () => {
  it('Test Case 1: memfilter High-Signal Event secara akurat', () => {
    expect(
      isHighSignalEvent('task:reassigned', { fromAssigneeId: 'm-1', toAssigneeId: 'm-2' })
    ).toBe(true);
    expect(
      isHighSignalEvent('task:reassigned', { fromAssigneeId: 'm-1', toAssigneeId: 'm-1' })
    ).toBe(false);
    expect(
      isHighSignalEvent('task:statusChanged', { fromStatus: 'active', toStatus: 'done' })
    ).toBe(true);
    expect(
      isHighSignalEvent('task:statusChanged', { fromStatus: 'done', toStatus: 'active' })
    ).toBe(false);
  });

  it('Test Case 2: memformat URL WhatsApp dengan normalisasi 08 -> 62 dan fallback kosong', () => {
    expect(buildWhatsAppUrl('Halo Tim & Lead', '0812-3456-7890')).toBe(
      'https://wa.me/6281234567890?text=Halo%20Tim%20%26%20Lead'
    );
    expect(buildWhatsAppUrl('Halo Tim', '')).toBe('https://wa.me/?text=Halo%20Tim');
  });

  it('Test Case 3: memformat URL mailto: dengan subject dan body ter-encode', () => {
    expect(
      buildMailtoUrl({
        email: 'raka@selaras.id',
        subject: 'Tugas: UI/UX',
        body: 'Cek tenggat 2026-12-20',
      })
    ).toBe('mailto:raka@selaras.id?subject=Tugas%3A%20UI%2FUX&body=Cek%20tenggat%202026-12-20');

    const msg = buildNotificationMessage({
      task: {
        title: 'Finalisasi UI',
        dueDate: '2026-12-20',
        status: 'active',
        blocked: true,
        blockerReason: 'Menunggu aset',
      },
      projectName: 'Website',
      assigneeName: 'Raka',
    });
    expect(msg).toContain('[SELARAS]');
    expect(msg).toContain('Menunggu aset');
  });

  it('Test Case 4: mencegah injeksi header/parameter pada alamat email buildMailtoUrl (CWE-74)', () => {
    const injected = buildMailtoUrl({
      email: 'raka@selaras.id?bcc=attacker@evil.test',
      subject: 'Update',
      body: 'Halo',
    });
    expect(injected).toBe('mailto:?subject=Update&body=Halo');
    expect(injected).not.toContain('bcc=');

    const crlfInjected = buildMailtoUrl({
      email: 'raka@selaras.id\r\nBcc:evil@test.com',
      subject: 'Update',
      body: 'Halo',
    });
    expect(crlfInjected).toBe('mailto:?subject=Update&body=Halo');
  });
});
