import { describe, expect, it } from 'vitest';
import {
  BACKUP_SCHEMA_VERSION,
  MAX_BACKUP_BYTES,
  parseAndValidateWorkspaceBackup,
  serializeWorkspaceBackup,
} from '../../src/utils/workspaceBackup.js';

describe('Workspace Backup JSON (Export / Import)', () => {
  it('Test Case 1: menolak JSON rusak dan struktur non-SELARAS', () => {
    const brokenJson = parseAndValidateWorkspaceBackup('{ rusak');
    expect(brokenJson.valid).toBe(false);
    expect(brokenJson.error).toBeTruthy();

    const foreignAppJson = parseAndValidateWorkspaceBackup(
      JSON.stringify({
        app: 'OTHER',
        data: { members: [], projects: [], tasks: [] },
      })
    );
    expect(foreignAppJson.valid).toBe(false);
    expect(foreignAppJson.error).toBeTruthy();
  });

  it('Test Case 2: melakukan round-trip serialize dan parse backup SELARAS dengan utuh', () => {
    const state = {
      members: [{ id: 'm-1', name: 'Nadia', role: 'lead' }],
      invitations: [],
      projects: [{ id: 'p-1', name: 'Web' }],
      tasks: [{ id: 't-1', title: 'Setup' }],
      activities: [],
      activeUserId: 'm-1',
      theme: 'light',
    };

    const json = serializeWorkspaceBackup(state, '2026-12-13T10:00:00Z');
    const res = parseAndValidateWorkspaceBackup(json);

    expect(res.valid).toBe(true);
    expect(res.error).toBeNull();
    expect(res.data.tasks[0].id).toBe('t-1');
    expect(res.data.members).toHaveLength(1);
  });

  it('Test Case 3: menolak members kosong, schemaVersion tidak valid, dan ukuran melebihi batas', () => {
    const emptyMembers = parseAndValidateWorkspaceBackup(
      JSON.stringify({
        app: 'SELARAS',
        schemaVersion: BACKUP_SCHEMA_VERSION,
        data: { members: [], projects: [], tasks: [] },
      })
    );
    expect(emptyMembers.valid).toBe(false);

    const futureSchema = parseAndValidateWorkspaceBackup(
      JSON.stringify({
        app: 'SELARAS',
        schemaVersion: BACKUP_SCHEMA_VERSION + 10,
        data: { members: [{ id: 'm-1', name: 'Nadia' }], projects: [], tasks: [] },
      })
    );
    expect(futureSchema.valid).toBe(false);

    const oversized = parseAndValidateWorkspaceBackup('x'.repeat(MAX_BACKUP_BYTES + 16));
    expect(oversized.valid).toBe(false);
  });

  it('Test Case 4: membersihkan kunci berbahaya (__proto__, constructor, prototype) saat parse JSON', () => {
    const raw =
      '{"app":"SELARAS","schemaVersion":2,"data":{"members":[{"id":"m-1","name":"Nadia","__proto__":{"polluted":true}}],"projects":[],"tasks":[],"__proto__":{"isAdmin":true}}}';
    const res = parseAndValidateWorkspaceBackup(raw);

    expect(res.valid).toBe(true);
    expect(({}).polluted).toBeUndefined();
    expect(({}).isAdmin).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(res.data, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(res.data.members[0], '__proto__')).toBe(false);
  });

  it('Test Case 5: menjaga readNotifKeysByUser dan menyaring lampiran kind file sambil mempertahankan link', () => {
    const state = {
      members: [{ id: 'm-1', name: 'Nadia', role: 'lead' }],
      invitations: [],
      projects: [{ id: 'p-1', name: 'Web' }],
      tasks: [
        {
          id: 't-1',
          title: 'Dokumen',
          attachments: [
            { id: 'a-1', kind: 'file', name: 'local.pdf' },
            { id: 'a-2', kind: 'link', name: 'Figma', url: 'https://figma.com/file/demo' },
          ],
        },
      ],
      activities: [],
      activeUserId: 'm-1',
      theme: 'dark',
      readNotifKeysByUser: { 'm-1': ['notif-1', 'notif-2'] },
    };

    const json = serializeWorkspaceBackup(state, '2026-12-13T10:00:00Z');
    const res = parseAndValidateWorkspaceBackup(json);

    expect(res.valid).toBe(true);
    expect(res.data.readNotifKeysByUser).toEqual({ 'm-1': ['notif-1', 'notif-2'] });
    expect(res.data.tasks[0].attachments).toHaveLength(1);
    expect(res.data.tasks[0].attachments[0].kind).toBe('link');
  });
});
