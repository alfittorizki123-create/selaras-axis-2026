import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildMailtoUrl,
  buildNotificationMessage,
  buildWhatsAppUrl,
} from '../../src/plugins/notification/notificationLogic.js';
import { validateMaxLength } from '../../src/utils/inputLimits.js';

describe('Opsi A — P0 Regression Guards (TaskFormModal focus & noopener popup)', () => {
  it('TaskFormModal tidak meremount input via dynamic key saat error validasi dan tetap menjaga AUD-C-03', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/tasks/TaskFormModal.jsx'),
      'utf8'
    );
    expect(src).not.toMatch(/key=\{errors\.(title|dueDate)/);
    expect(src).toContain('titleInputRef');
    expect(src).toContain('dueInputRef');
    expect(src).toContain('isShaking');
    expect(src).toContain('validateMaxLength');
    expect(src).toContain('CharLimitHint');
    expect(validateMaxLength('a'.repeat(151), 'TASK_TITLE').ok).toBe(false);
  });

  it('NotificationActions mempertahankan noopener,noreferrer tanpa false-positive cek return value window.open', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/plugins/notification/NotificationActions.jsx'),
      'utf8'
    );
    expect(src).toContain("'noopener,noreferrer'");
    expect(src).not.toMatch(/if\s*\(\s*!opened\s*\)/);
    expect(src).toContain('Kirim Email');

    const msg = buildNotificationMessage({
      task: { title: 'Uji Handoff', dueDate: '2026-12-30', status: 'in_progress' },
      projectName: 'Proyek Uji',
      assigneeName: 'Raka Wijaya',
    });
    expect(buildWhatsAppUrl(msg)).toContain('https://wa.me/');
    expect(buildMailtoUrl({ email: 'raka@timselaras.id', subject: 'Uji', body: msg })).toContain(
      'mailto:raka@timselaras.id'
    );
  });

  it('TaskDetailDrawer mempertahankan noopener,noreferrer pada pratinjau PDF tanpa false-positive unduhan ganda', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/tasks/TaskDetailDrawer.jsx'),
      'utf8'
    );
    expect(src).toContain("'noopener,noreferrer'");
    expect(src).not.toMatch(/if\s*\(\s*!popup\s*\)/);
    expect(src).toContain('URL.revokeObjectURL');
  });
});
