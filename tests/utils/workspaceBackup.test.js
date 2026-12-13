import { describe, expect, it } from 'vitest';
import {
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
});
