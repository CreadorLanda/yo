import { LinkPreviewCard, LinkPreviewWait } from '@/components/chat/link-preview-card';
import { openInApp } from '@/data/browser';
import { cardOf } from '@/data/channel-card';
import type { ChannelPost } from '@/data/mock';

/** The card of a post's link, or its place while the author's phone makes it. */
export function PostLinkCard({ post }: { post: ChannelPost }) {
  const card = cardOf(post);
  if (card) return <LinkPreviewCard preview={card} mine={false} onOpen={(url) => void openInApp(url).catch(() => {})} style={IN_POST} />;
  return post.linkWait ? <LinkPreviewWait key={post.createdAt} since={post.createdAt} mine={false} style={IN_POST} /> : null;
}

const IN_POST = { marginHorizontal: 0, marginTop: 10 };
