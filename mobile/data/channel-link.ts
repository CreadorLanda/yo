/**
 * What the preview of a shared channel link offers (#349). Pure, so the
 * choice is testable without a device.
 *
 * Opening a link never joins: following is its own tap, and only for a
 * channel anyone may join. Approval-only and invite-only channels say so
 * instead of offering a button that would fail.
 */
export type ChannelLinkAction = 'open' | 'follow' | 'request' | 'invite';

export function channelLinkAction(c: {
  following: boolean;
  join_mode: 'open' | 'request' | 'invite' | string;
  role?: string;
}): ChannelLinkAction {
  if (c.following || (c.role && c.role !== 'none')) return 'open';
  if (c.join_mode === 'request') return 'request';
  if (c.join_mode === 'invite') return 'invite';
  return 'follow';
}
