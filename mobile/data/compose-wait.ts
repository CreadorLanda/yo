import type { ComposeJob } from '@/data/api/compose';
import type { MediaObject } from '@/data/api/media';

const POLL_MS = 1500;
const BUSY_MS = 6000;
const GIVE_UP_MS = 12 * 60_000;

const statusOf = (e: unknown) => (e as { status?: number } | null)?.status;

/**
 * Ask for the video and wait until it is made.
 *
 * Patient with what passes (a full queue, a dropped connection, a server that
 * restarted and forgot) and quick to give up on what does not.
 */
export async function waitForCompose({
  start,
  status,
  wait = (ms) => new Promise<void>((done) => setTimeout(done, ms)),
  now = Date.now,
}: {
  start: () => Promise<ComposeJob>;
  status: (id: string) => Promise<ComposeJob>;
  wait?: (ms: number) => Promise<void>;
  now?: () => number;
}): Promise<MediaObject> {
  const until = now() + GIVE_UP_MS;
  let id: string | null = null;
  let forgotten = false;
  while (now() < until) {
    if (!id) {
      try {
        id = (await start()).id;
      } catch (e) {
        if (statusOf(e) !== 429) throw e;
        await wait(BUSY_MS);
        continue;
      }
    }
    await wait(POLL_MS);
    let job: ComposeJob;
    try {
      job = await status(id);
    } catch (e) {
      const code = statusOf(e);
      if (code === 404 && !forgotten) {
        forgotten = true;
        id = null;
      } else if (code && code >= 400 && code < 500 && code !== 429) {
        throw e;
      }
      continue;
    }
    if (job.state === 'done' && job.media) return job.media;
    if (job.state === 'failed') throw new Error('compose_failed');
  }
  throw new Error('compose_timeout');
}
