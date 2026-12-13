import { initProcessTreePlugin } from './process-tree/index.js';
import { initNotificationPlugin } from './notification/index.js';

export function registerAllPlugins() {
  initProcessTreePlugin();
  initNotificationPlugin();
}

registerAllPlugins();
