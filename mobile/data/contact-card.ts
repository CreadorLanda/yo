/**
 * A contact card is a person's name and @username sent as a message (#563).
 * Pure, so what goes into the card and where tapping it leads are testable
 * without a device. Nothing beyond what the profile shows publicly goes in.
 */
import { profileLinkRoute } from '@/data/profile-link';

export type ContactCard = { kind: 'contact'; name: string; detail: string; avatarUri?: string };

const handle = (username: string) => username.trim().replace(/^@/, '');

/** The card for a person; `detail` carries the bare username. */
export function contactCard(person: { name: string; username: string; avatarUri?: string }): ContactCard {
  const username = handle(person.username);
  return {
    kind: 'contact',
    name: person.name.trim() || username,
    detail: username,
    ...(person.avatarUri ? { avatarUri: person.avatarUri } : {}),
  };
}

/**
 * Where tapping a card goes: that person's profile, which offers a Message
 * button. Null when the card has no username to look up (old cards could
 * carry a phone number or nothing at all).
 */
export function contactCardRoute(card: { detail?: string }): string | null {
  const username = handle(card.detail ?? '');
  if (!/^[a-z0-9_]{3,32}$/i.test(username)) return null;
  return profileLinkRoute(username.toLowerCase());
}
