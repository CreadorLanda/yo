/**
 * Group invite links (#565): the expiries on offer, the URL for a code, and
 * how an expiry reads. Pure, so it is testable without a device.
 */
import { officialHosts, officialLinkUrl } from '@/data/link-policy';

/** Seconds; 0 is "never". Must match the server's InviteTTLs. */
export const INVITE_TTLS = [3600, 86400, 7 * 86400, 0] as const;
export type InviteTTL = (typeof INVITE_TTLS)[number];
export const DEFAULT_INVITE_TTL: InviteTTL = 7 * 86400;

export function inviteUrl(code: string, host = officialHosts()[0]): string {
  return officialLinkUrl({ type: 'invite', id: code }, host);
}

/** i18n key for an expiry choice. */
export function inviteTtlKey(ttl: InviteTTL): string {
  switch (ttl) {
    case 3600:
      return 'group_invite.ttl_hour';
    case 86400:
      return 'group_invite.ttl_day';
    case 7 * 86400:
      return 'group_invite.ttl_week';
    default:
      return 'group_invite.ttl_never';
  }
}

/** The newest link that still works at `now`, or null. */
export function currentInvite<T extends { created_at: string; expires_at: string | null }>(
  invites: T[],
  now = Date.now(),
): T | null {
  const live = invites.filter((i) => !i.expires_at || Date.parse(i.expires_at) > now);
  live.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return live[0] ?? null;
}
