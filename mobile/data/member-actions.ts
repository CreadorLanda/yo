/**
 * Which admin actions the member sheet offers (#374), as a pure rule so it
 * is tested and the same in groups and channels. Never on yourself; only
 * admins (and channel owners) manage people; an admin can make someone an
 * admin, a moderator or a plain member, or remove them.
 */
export type MemberAction = 'make_admin' | 'make_moderator' | 'make_publisher' | 'demote' | 'remove';

export function memberActions(input: {
  /** Groups have moderators; channels have publishers instead. */
  kind?: 'group' | 'channel';
  /** My role here. */
  myRole?: string;
  myId: string | null | undefined;
  target: { id: string; role?: string };
}): MemberAction[] {
  const { myRole, myId, target } = input;
  const middle = input.kind === 'channel' ? 'publisher' : 'moderator';
  if (!myId || target.id === myId) return [];
  if (myRole !== 'admin' && myRole !== 'owner') return [];
  if (target.role === 'owner') return [];
  const out: MemberAction[] = [];
  if (target.role !== 'admin') out.push('make_admin');
  if (target.role !== middle) out.push(middle === 'publisher' ? 'make_publisher' : 'make_moderator');
  if (target.role === 'admin' || target.role === middle) out.push('demote');
  out.push('remove');
  return out;
}
