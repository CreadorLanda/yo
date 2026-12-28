import { restoreChannelPosts } from '@/data/channel-outbox';
import { sweepOnItsWay } from '@/data/on-its-way';
import { restorePosts } from '@/data/post-store';
import { restoreStories } from '@/data/story-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/**
 * What was being published when the system closed the app is where it was, to be
 * tried again, and is said once (#815). It is not sent by itself: it may be from
 * days ago, and whoever wrote it may not want it any more.
 */
export async function resumePublishing(): Promise<void> {
  // First: what is found to have arrived may still be on its way to other apps, with its files.
  await sweepOnItsWay();
  const left = [await restoreStories(), await restorePosts(), await restoreChannelPosts()].reduce((sum, n) => sum + n, 0);
  if (left > 0) showToast(t(left === 1 ? 'posts.left_one' : 'posts.left_many', { count: left }), 'error', 6000);
}
