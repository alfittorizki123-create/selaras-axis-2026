import { registerPlugin } from '../../core/pluginRegistry.js';
import { NotificationActions } from './NotificationActions.jsx';
import { isHighSignalEvent } from './notificationLogic.js';

const recentSignals = [];

function handleSignal(eventName, payload) {
  if (!isHighSignalEvent(eventName, payload)) return;
  recentSignals.unshift({
    eventName,
    payload,
    receivedAt: new Date().toISOString(),
  });
  if (recentSignals.length > 50) {
    recentSignals.length = 50;
  }
}

export const notificationPlugin = {
  id: 'notification-handoff',
  name: 'Notification Smart Handoff (WA & Email)',
  enabled: true,
  hooks: {
    'task:reassigned': (payload) => handleSignal('task:reassigned', payload),
    'task:statusChanged': (payload) => handleSignal('task:statusChanged', payload),
  },
  slots: {
    'taskDrawer.actions': NotificationActions,
  },
};

export function initNotificationPlugin() {
  return registerPlugin(notificationPlugin);
}

export function getRecentNotificationSignals() {
  return [...recentSignals];
}
