import { describe, expect, it } from 'vitest';
import {
  countChars,
  getCharCounterMeta,
  INPUT_LIMITS,
  validateMaxLength,
} from '../../src/utils/inputLimits.js';
import {
  validateBlockerUpdate,
  validateHandoverReason,
} from '../../src/utils/taskGuards.js';
import {
  parseAndValidateWorkspaceBackup,
  serializeWorkspaceBackup,
} from '../../src/utils/workspaceBackup.js';
import { createSeedData } from '../../src/data/seedData.js';

describe('AUD-C-03 — Input Limits & Existing Data Protection', () => {
  it('menerapkan batas tepat di maksimal dan menolak 1 karakter melebihi batas untuk seluruh 10 field', () => {
    const cases = [
      ['PROJECT_NAME', 120],
      ['PROJECT_DESCRIPTION', 2000],
      ['TASK_TITLE', 150],
      ['TASK_DESCRIPTION', 3000],
      ['MEMBER_NAME', 100],
      ['MEMBER_TITLE', 100],
      ['SUBTASK_TEXT', 200],
      ['COMMENT_TEXT', 2000],
      ['BLOCKER_REASON', 1000],
      ['HANDOVER_NOTE', 2000],
    ];

    for (const [key, limit] of cases) {
      expect(INPUT_LIMITS[key]).toBe(limit);
      const exact = 'a'.repeat(limit);
      const overByOne = 'a'.repeat(limit + 1);
      const hugePaste = 'x'.repeat(limit + 2500);

      expect(validateMaxLength(exact, key).ok).toBe(true);

      const resOver = validateMaxLength(overByOne, key);
      expect(resOver.ok).toBe(false);
      expect(resOver.length).toBe(limit + 1);
      expect(resOver.error).toContain('Maksimal');

      const resHuge = validateMaxLength(hugePaste, key);
      expect(resHuge.ok).toBe(false);
      expect(resHuge.length).toBe(limit + 2500);
    }
  });

  it('menghitung karakter Unicode dan emoji sebagai 1 karakter per code point', () => {
    const emojiExact = '🚀'.repeat(150);
    const emojiOver = '🚀'.repeat(151);

    expect(emojiExact.length).toBe(300); // UTF-16 length
    expect(countChars(emojiExact)).toBe(150); // Unicode code point length
    expect(validateMaxLength(emojiExact, 'TASK_TITLE').ok).toBe(true);
    expect(validateMaxLength(emojiOver, 'TASK_TITLE').ok).toBe(false);
  });

  it('menangani input kosong dan hanya spasi tanpa memotong diam-diam', () => {
    expect(validateMaxLength('', 'PROJECT_NAME').ok).toBe(true);
    expect(validateMaxLength('     ', 'TASK_TITLE').ok).toBe(true);
    expect(validateMaxLength(`  ${'a'.repeat(150)}  `, 'TASK_TITLE').ok).toBe(true);
    expect(validateMaxLength(`  ${'a'.repeat(151)}  `, 'TASK_TITLE').ok).toBe(false);
  });

  it('melindungi data lama yang sudah melebihi batas saat field lain diedit', () => {
    const legacyLongTitle = 'L'.repeat(210);
    // Tidak diubah -> tetap diizinkan agar pengguna bisa mengubah tenggat/deskripsi
    expect(
      validateMaxLength(legacyLongTitle, 'TASK_TITLE', { existingValue: legacyLongTitle }).ok
    ).toBe(true);
    // Diubah menjadi teks lain yang masih melebihi batas -> ditolak
    expect(
      validateMaxLength(`${legacyLongTitle}X`, 'TASK_TITLE', { existingValue: legacyLongTitle }).ok
    ).toBe(false);
    // Dipersingkat sesuai batas -> diizinkan
    expect(
      validateMaxLength('L'.repeat(150), 'TASK_TITLE', { existingValue: legacyLongTitle }).ok
    ).toBe(true);
  });

  it('memvalidasi batas alasan hambatan (1.000 karakter) melalui validateBlockerUpdate', () => {
    expect(validateBlockerUpdate(true, 'b'.repeat(1000)).valid).toBe(true);
    const over = validateBlockerUpdate(true, 'b'.repeat(1001));
    expect(over.valid).toBe(false);
    expect(over.error).toContain('1.000');
  });

  it('memvalidasi batas catatan serah terima (2.000 karakter) untuk pengalihan individual & massal', () => {
    const inProgressTask = { id: 't-1', status: 'in_progress', subtasks: [], blocked: false };
    const todoTask = { id: 't-2', status: 'todo', subtasks: [], blocked: false };

    // Individual tepat batas & melebihi batas
    expect(
      validateHandoverReason(inProgressTask, 'c'.repeat(2000), {
        handoverNote: 'c'.repeat(2000),
      }).valid
    ).toBe(true);
    expect(
      validateHandoverReason(inProgressTask, 'c'.repeat(2001), {
        handoverNote: 'c'.repeat(2001),
      }).valid
    ).toBe(false);

    // Massal tepat batas & melebihi batas
    expect(validateHandoverReason([todoTask, inProgressTask], 'd'.repeat(2000)).valid).toBe(true);
    expect(validateHandoverReason([todoTask, inProgressTask], 'd'.repeat(2001)).valid).toBe(false);
  });

  it('menampilkan counter halus hanya saat mendekati (>=80%) atau melebihi batas', () => {
    expect(getCharCounterMeta('Pendek', 'TASK_TITLE').show).toBe(false);
    const near = getCharCounterMeta('a'.repeat(120), 'TASK_TITLE');
    expect(near.show).toBe(true);
    expect(near.exceeded).toBe(false);

    const over = getCharCounterMeta('a'.repeat(151), 'TASK_TITLE');
    expect(over.show).toBe(true);
    expect(over.exceeded).toBe(true);
  });

  it('menjaga kompatibilitas penuh backup dan restore JSON terhadap data lama yang panjang', () => {
    const seed = createSeedData();
    const legacyLongDesc = 'Deskripsi lama '.repeat(300); // > 3.000 karakter
    seed.tasks[0].description = legacyLongDesc;

    const json = serializeWorkspaceBackup(seed);
    const parsed = parseAndValidateWorkspaceBackup(json);
    expect(parsed.valid).toBe(true);
    expect(parsed.data.tasks[0].description).toBe(legacyLongDesc);
  });
});
