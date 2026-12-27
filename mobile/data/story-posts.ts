import type { Post } from './post-store';

const DAY = 24 * 60 * 60 * 1000;

/** Only the appearance in Stories expires. Keep the post and all its slides together. */
export function storyPosts(posts: readonly Post[], now: number) {
  let nextExpiry: number | undefined;
  let reachedEnd = false;
  const recent = posts.filter((post) => {
    // A local upload belongs on the profile until the server accepts it.
    if (post.uploadStatus) return false;
    const expires = post.storiesUntil ?? Date.parse(post.createdAt) + DAY;
    if (!Number.isFinite(expires)) return false;
    if (expires <= now) {
      // Only legacy feeds have a uniform lifetime. An older post may outlive this one.
      if (post.storiesUntil == null) reachedEnd = true;
      return false;
    }
    nextExpiry = Math.min(nextExpiry ?? expires, expires);
    return true;
  });
  return { recent, nextExpiry, reachedEnd };
}
