import { eventBus } from './eventBus.js';

const pluginsById = new Map();
const registryListeners = new Set();
let registryVersion = 0;

function notifyRegistryChange() {
  registryVersion += 1;
  for (const listener of [...registryListeners]) {
    try {
      listener();
    } catch (error) {
      console.error('[PluginRegistry] Subscriber error:', error);
    }
  }
}

function attachPluginHooks(plugin) {
  if (!plugin.hooks) return;
  for (const [eventName, handler] of Object.entries(plugin.hooks)) {
    if (typeof handler === 'function') {
      eventBus.on(eventName, handler);
    }
  }
}

function detachPluginHooks(plugin) {
  if (!plugin.hooks) return;
  for (const [eventName, handler] of Object.entries(plugin.hooks)) {
    if (typeof handler === 'function') {
      eventBus.off(eventName, handler);
    }
  }
}

/**
 * Mendaftarkan plugin baru. Jika id sudah ada, registrasi lama dibersihkan terlebih dahulu.
 * @param {{ id: string, name: string, enabled: boolean, hooks?: Record<string, Function>, slots?: Record<string, any> }} plugin
 */
export function registerPlugin(plugin) {
  if (!plugin || typeof plugin.id !== 'string' || !plugin.id.trim()) {
    throw new Error('Plugin wajib memiliki id string yang valid.');
  }

  const id = plugin.id.trim();
  if (pluginsById.has(id)) {
    unregisterPlugin(id);
  }

  const record = {
    id,
    name: typeof plugin.name === 'string' && plugin.name.trim() ? plugin.name.trim() : id,
    enabled: Boolean(plugin.enabled),
    hooks:
      plugin.hooks && typeof plugin.hooks === 'object'
        ? Object.assign(Object.create(null), plugin.hooks)
        : Object.create(null),
    slots:
      plugin.slots && typeof plugin.slots === 'object'
        ? Object.assign(Object.create(null), plugin.slots)
        : Object.create(null),
  };

  pluginsById.set(id, record);
  if (record.enabled) {
    attachPluginHooks(record);
  }
  notifyRegistryChange();
  return record;
}

/**
 * Menghapus plugin dari registry dan melepas seluruh hook-nya.
 * @param {string} id
 */
export function unregisterPlugin(id) {
  const existing = pluginsById.get(id);
  if (!existing) return false;

  detachPluginHooks(existing);
  pluginsById.delete(id);
  notifyRegistryChange();
  return true;
}

/**
 * Mengaktifkan atau menonaktifkan plugin beserta seluruh hook dan slot-nya.
 * @param {string} id
 * @param {boolean} enabled
 */
export function togglePlugin(id, enabled) {
  const existing = pluginsById.get(id);
  if (!existing) return false;

  const nextEnabled = Boolean(enabled);
  if (existing.enabled === nextEnabled) return true;

  existing.enabled = nextEnabled;
  if (nextEnabled) {
    attachPluginHooks(existing);
  } else {
    detachPluginHooks(existing);
  }
  notifyRegistryChange();
  return true;
}

/**
 * Mengembalikan daftar plugin yang sedang aktif.
 */
export function getActivePlugins() {
  return [...pluginsById.values()].filter((plugin) => plugin.enabled);
}

/**
 * Mengembalikan daftar entri slot ({ pluginId, Component }) milik plugin aktif untuk slotName tertentu.
 * @param {string} slotName
 */
export function getSlotEntriesByName(slotName) {
  if (typeof slotName !== 'string' || !slotName) return [];
  const entries = [];
  for (const plugin of pluginsById.values()) {
    if (!plugin.enabled || !plugin.slots || !Object.hasOwn(plugin.slots, slotName)) continue;
    const comp = plugin.slots[slotName];
    if (comp) {
      entries.push({ pluginId: plugin.id, Component: comp });
    }
  }
  return entries;
}

/**
 * Mengembalikan daftar komponen slot milik plugin aktif untuk slotName tertentu.
 * @param {string} slotName
 */
export function getSlotsByName(slotName) {
  return getSlotEntriesByName(slotName).map((entry) => entry.Component);
}

/**
 * Subscribe perubahan registry untuk kebutuhan re-render UI Slot.
 * @param {() => void} listener
 */
export function subscribeRegistry(listener) {
  if (typeof listener !== 'function') return () => {};
  registryListeners.add(listener);
  return () => registryListeners.delete(listener);
}

export function getRegistryVersion() {
  return registryVersion;
}
