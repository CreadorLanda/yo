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
  // The rest open their own screens (#349). Ids are the ones the server
  // uses, and each screen asks the server for what it shows, so a link to
  // something the person may not see says so there rather than leaking here.
  const id = encodeURIComponent(link.id);
  // The channel link shows what it is first; it does not join or open it.
  if (link.type === 'channel') return `/channel-link/${id}`;
  // Bot and live links show what they are first: `/bots/:id` is the owner's
  // management screen, and `/live/:id` joins the broadcast the moment it opens.
  if (link.type === 'bot') {
    // A bot asking to use one of the person's accounts: the screen where they
    // link it and say yes or no. Opening it allows nothing by itself.
    if (link.connect) return `/connections?toolkit=${encodeURIComponent(link.connect)}&bot=${id}`;
    return `/bot-link/${id}`;
  }
  if (link.type === 'live') return `/live-link/${id}`;
  if (link.type === 'post') return `/post/${id}`;
  if (link.type === 'story') return `/story/${id}`;
  // What people make. A code runs nothing by itself: each of these screens says
  // first what it is, and whose, and waits for a yes.
  if (link.type === 'gallery') return '/gallery';
  if (link.type === 'creation') return `/gallery/${id}`;
  if (link.type === 'maker') return `/gallery/by/${id}`;
  if (link.type === 'computer') return `/developer/login/${id}`;
  if (link.type === 'session') return `/developer/preview/${id}`;
  if (link.type === 'trial') return `/testing/invite/${id}`;
  return null;
}

/** The route for a raw URL (a cold-start deep link, a tapped message link). */
export function routeForUrl(raw: string | null | undefined, hosts?: string[]): string | null {
  if (!raw) return null;
  return officialLinkRoute(hosts ? parseOfficialLink(raw, hosts) : parseOfficialLink(raw));
}
