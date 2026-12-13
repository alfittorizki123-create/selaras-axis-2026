/**
 * Lightweight EventBus untuk komunikasi terisolasi dari Core SELARAS ke Plugin.
 */
const listenersByEvent = new Map();

/**
 * Mendaftarkan handler pada sebuah event.
 * @param {string} eventName
 * @param {(payload: any) => void} handler
 * @returns {() => void} Fungsi unsubscribe
 */
export function on(eventName, handler) {
  if (typeof eventName !== 'string' || !eventName || typeof handler !== 'function') {
    return () => {};
  }
  let handlers = listenersByEvent.get(eventName);
  if (!handlers) {
    handlers = new Set();
    listenersByEvent.set(eventName, handlers);
  }
  handlers.add(handler);
  return () => off(eventName, handler);
}

/**
 * Melepas handler dari sebuah event.
 * @param {string} eventName
 * @param {(payload: any) => void} handler
 */
export function off(eventName, handler) {
  const handlers = listenersByEvent.get(eventName);
  if (!handlers) return;
  handlers.delete(handler);
  if (handlers.size === 0) {
    listenersByEvent.delete(eventName);
  }
}

/**
 * Memancarkan event ke seluruh handler terdaftar dengan isolasi error per handler.
 * @param {string} eventName
 * @param {any} payload
 */
export function emit(eventName, payload) {
  const handlers = listenersByEvent.get(eventName);
  if (!handlers || handlers.size === 0) return;

  for (const handler of [...handlers]) {
    try {
      handler(payload);
    } catch (error) {
      console.error(`[EventBus] Handler error on "${eventName}":`, error);
    }
  }
}

export const eventBus = {
  on,
  off,
  emit,
};
