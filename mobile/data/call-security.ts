export type CallSecurityState = 'encrypted' | 'securing' | 'group-unencrypted' | 'unencrypted';

/** Classify what the call screen can truthfully tell the person using it. */
export function getCallSecurityState(
  isGroup: boolean,
  e2eeKey: string | null,
  /** The key is on its way, and nothing that can be read is sent meanwhile. */
  securing = false,
): CallSecurityState {
  if (e2eeKey) return 'encrypted';
  if (securing) return 'securing';
  return isGroup ? 'group-unencrypted' : 'unencrypted';
}
