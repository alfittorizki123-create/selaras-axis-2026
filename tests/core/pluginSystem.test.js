import { afterEach, describe, expect, it, vi } from 'vitest';
import { emit, off, on } from '../../src/core/eventBus.js';
import {
  getActivePlugins,
  getSlotEntriesByName,
  getSlotsByName,
  registerPlugin,
  togglePlugin,
  unregisterPlugin,
} from '../../src/core/pluginRegistry.js';

describe('Core Plugin System (EventBus & PluginRegistry)', () => {
  const registeredIds = new Set();
  const cleanupHandlers = [];

  afterEach(() => {
    for (const { eventName, handler } of cleanupHandlers) {
      off(eventName, handler);
    }
    cleanupHandlers.length = 0;

    for (const id of registeredIds) {
      unregisterPlugin(id);
    }
    registeredIds.clear();
    vi.restoreAllMocks();
  });

  it('Test Case 1: mengisolasi error handler EventBus agar handler lain tetap berjalan', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const results = [];

    const handlerA = () => {
      throw new Error('Plugin A crash');
    };
    const handlerB = (payload) => {
      results.push(payload.toStatus);
    };

    on('task:statusChanged', handlerA);
    on('task:statusChanged', handlerB);
    cleanupHandlers.push(
      { eventName: 'task:statusChanged', handler: handlerA },
      { eventName: 'task:statusChanged', handler: handlerB }
    );

    expect(() => {
      emit('task:statusChanged', {
        taskId: 't-1',
        fromStatus: 'todo',
        toStatus: 'done',
      });
    }).not.toThrow();

    expect(results).toEqual(['done']);
    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });

  it('Test Case 2: togglePlugin(id, false) melepas hook dari EventBus dan menyembunyikan slot', () => {
    const spyFn = vi.fn();
    const DummyComp = () => null;

    registeredIds.add('notif');
    registerPlugin({
      id: 'notif',
      name: 'Notif',
      enabled: true,
      hooks: {
        'task:reassigned': spyFn,
      },
      slots: {
        'taskDrawer.actions': DummyComp,
      },
    });

    togglePlugin('notif', false);
    emit('task:reassigned', { taskId: 't-2' });

    expect(spyFn).toHaveBeenCalledTimes(0);
    expect(getSlotsByName('taskDrawer.actions')).toEqual([]);
  });

  it('Test Case 3: mencegah duplikasi registrasi plugin dengan id yang sama', () => {
    const firstHandler = vi.fn();
    const secondHandler = vi.fn();

    registeredIds.add('kanban-helper');
    registerPlugin({
      id: 'kanban-helper',
      name: 'Kanban Helper v1',
      enabled: true,
      hooks: { 'task:created': firstHandler },
    });
    registerPlugin({
      id: 'kanban-helper',
      name: 'Kanban Helper v2',
      enabled: true,
      hooks: { 'task:created': secondHandler },
    });

    const activeMatches = getActivePlugins().filter((p) => p.id === 'kanban-helper');
    expect(activeMatches).toHaveLength(1);
    expect(activeMatches[0].name).toBe('Kanban Helper v2');

    emit('task:created', { task: { id: 't-3' } });
    expect(firstHandler).toHaveBeenCalledTimes(0);
    expect(secondHandler).toHaveBeenCalledTimes(1);
  });

  it('Test Case 4: getSlotsByName dan getSlotEntriesByName aman terhadap kunci Object.prototype', () => {
    const DummyComp = () => null;
    registeredIds.add('proto-check');
    registerPlugin({
      id: 'proto-check',
      name: 'Proto Check',
      enabled: true,
      slots: {
        'taskDrawer.actions': DummyComp,
      },
    });

    expect(getSlotsByName('toString')).toEqual([]);
    expect(getSlotsByName('constructor')).toEqual([]);
    expect(getSlotEntriesByName('toString')).toEqual([]);

    const entries = getSlotEntriesByName('taskDrawer.actions');
    expect(entries).toEqual([{ pluginId: 'proto-check', Component: DummyComp }]);
  });

  it('Test Case 5: togglePlugin(id, true) mengaktifkan kembali hook dan slot setelah dimatikan', () => {
    const spyFn = vi.fn();
    const DummyComp = () => null;

    registeredIds.add('reenable-plugin');
    registerPlugin({
      id: 'reenable-plugin',
      name: 'Re-enable Plugin',
      enabled: true,
      hooks: { 'task:reassigned': spyFn },
      slots: { 'taskDrawer.actions': DummyComp },
    });

    togglePlugin('reenable-plugin', false);
    emit('task:reassigned', { taskId: 't-off' });
    expect(spyFn).toHaveBeenCalledTimes(0);
    expect(getSlotsByName('taskDrawer.actions')).toEqual([]);

    togglePlugin('reenable-plugin', true);
    emit('task:reassigned', { taskId: 't-on' });
    expect(spyFn).toHaveBeenCalledTimes(1);
    expect(getSlotsByName('taskDrawer.actions')).toEqual([DummyComp]);
  });
});
