import { Component, useSyncExternalStore } from 'react';
import {
  getRegistryVersion,
  getSlotEntriesByName,
  subscribeRegistry,
} from '../../core/pluginRegistry.js';

class PluginErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error(`[PluginSlot:${this.props.slotName}] Plugin "${this.props.pluginId}" error:`, error, info);
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

/**
 * Titik mount UI untuk merender komponen dari plugin aktif berdasarkan nama slot.
 */
export function PluginSlot({ name, context }) {
  useSyncExternalStore(subscribeRegistry, getRegistryVersion, getRegistryVersion);
  const slotEntries = getSlotEntriesByName(name);

  if (slotEntries.length === 0) {
    return null;
  }

  return (
    <>
      {slotEntries.map(({ pluginId, Component: SlotComponent }) => (
        <PluginErrorBoundary key={`${name}-${pluginId}`} slotName={name} pluginId={pluginId}>
          <SlotComponent context={context} />
        </PluginErrorBoundary>
      ))}
    </>
  );
}
