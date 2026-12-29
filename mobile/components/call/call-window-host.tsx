import { Platform } from 'react-native';

import { useActiveCall } from '@/data/active-call';

/** The small window of a call over other apps. Last of all, over the lock too: only the call is in it. */
export function CallWindowHost() {
  const call = useActiveCall();
  if (!call?.room || Platform.OS !== 'android') return null;
  // As the call itself, it brings WebRTC with it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { CallWindow } = require('./call-window') as typeof import('./call-window');
  return <CallWindow call={call} />;
}
