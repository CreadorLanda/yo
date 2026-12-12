/**
 * Where one of our own links goes inside the app (#565). Pure, so the
 * mapping is testable. Links with no screen yet return null and keep their
 * old behaviour.
 */
import { parseOfficialLink, type OfficialLink } from '@/data/link-policy';
import { profileLinkRoute } from '@/data/profile-link';

export function officialLinkRoute(link: OfficialLink | null): string | null {
  if (!link) return null;
  if (link.type === 'profile') return profileLinkRoute(link.id.toLowerCase());
  // Codes are case-sensitive: they are random, not names.
  if (link.type === 'invite') return `/i/${encodeURIComponent(link.id)}`;
  return null;
}

/** The route for a raw URL (a cold-start deep link, a tapped message link). */
export function routeForUrl(raw: string | null | undefined, hosts?: string[]): string | null {
  if (!raw) return null;
  return officialLinkRoute(hosts ? parseOfficialLink(raw, hosts) : parseOfficialLink(raw));
}
