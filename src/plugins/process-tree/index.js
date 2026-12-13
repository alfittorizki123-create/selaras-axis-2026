import { registerPlugin } from '../../core/pluginRegistry.js';
import { ProcessTreeView } from './ProcessTreeView.jsx';

export const processTreePlugin = {
  id: 'process-tree',
  name: 'Peta Proses (Process Genealogy Tree)',
  enabled: true,
  slots: {
    'tugas.view.processTree': ProcessTreeView,
  },
};

export function initProcessTreePlugin() {
  return registerPlugin(processTreePlugin);
}
