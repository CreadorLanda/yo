import { useActiveLive } from '@/data/active-live';

/**
 * Keeps the live alive above every screen, and draws the small window while its
 * own screen is not showing.
 *
 * The runner is required only once there is a live: it pulls in WebRTC, which
 * has no business being loaded on every launch of the app.
 */
export function LiveHost() {
  const live = useActiveLive();
  if (!live) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { LiveRunner } = require('./live-runner') as typeof import('./live-runner');
  return <LiveRunner key={live.key} live={live} />;
}
