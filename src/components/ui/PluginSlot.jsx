import { useSyncExternalStore } from 'react';
import {
  getRegistryVersion,
  getSlotsByName,
  subscribeRegistry,
} from '../../core/pluginRegistry.js';

/**
 * Titik mount UI untuk merender komponen dari plugin aktif berdasarkan nama slot.
 */
export function PluginSlot({ name, context }) {
  useSyncExternalStore(subscribeRegistry, getRegistryVersion, getRegistryVersion);
  const slotComponents = getSlotsByName(name);

  if (slotComponents.length === 0) {
    return null;
  }

  return (
    <>
      {slotComponents.map((SlotComponent, index) => (
        <SlotComponent key={`${name}-${index}`} context={context} />
      ))}
    </>
  );
}
