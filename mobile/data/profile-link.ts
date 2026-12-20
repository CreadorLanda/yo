/**
 * What opening a shared profile link does (#285). Pure, so the mapping and
 * the signed-out rule are testable without a device.
 */
import { parseOfficialLink } from '@/data/link-policy';

/** The username in a profile link (`https://<host>/u/ana` or `zwosocial://u/ana`), or null. */
export function profileLinkUsername(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const link = parseOfficialLink(raw);
  return link?.type === 'profile' ? link.id.toLowerCase() : null;
}

/** Route that resolves a username; the path param is encoded. */
export function profileLinkRoute(username: string): string {
  return `/u/${encodeURIComponent(username)}`;
}

/**
 * Without a session the link opens nothing private: the person is sent to
 * onboarding and the link is dropped (not resumed after sign-up).
 */
export function profileLinkAction(signedIn: boolean): 'lookup' | 'onboarding' {
  return signedIn ? 'lookup' : 'onboarding';
}
