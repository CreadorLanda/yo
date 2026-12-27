import { NitroModules } from 'react-native-nitro-modules';

import type { ModEngine } from './specs/ModEngine.nitro';

export type { ModEngine } from './specs/ModEngine.nitro';

/**
 * A new engine for a mod (cpp/mod-engine.hpp), or null. Optional, like the other
 * modules of this app: a build from before it, and the tests, have no native
 * side, and mods are then something that this app does not have.
 *
 * What JavaScript makes of it is in data/mods/engine, and not here: whatever
 * changes in this folder asks for a new build in the stores.
 */
export function makeModEngine(): ModEngine | null {
  try {
    return NitroModules.createHybridObject<ModEngine>('ModEngine');
  } catch {
    return null;
  }
}
