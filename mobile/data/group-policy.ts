/**
 * Who may change what in a group (#587). The server decides; this mirrors it
 * so the screen shows a field as editable only when the save would be allowed.
 */
export type GroupRole = 'member' | 'moderator' | 'admin';

const RANK: Record<GroupRole, number> = { member: 1, moderator: 2, admin: 3 };

function rank(role: string | undefined): number {
  return RANK[role as GroupRole] ?? 0;
}

/** Name, photo and description: admins unless the group opened them up. */
export function canEditGroupInfo(role: string | undefined, editInfo: string | undefined): boolean {
  if (!role) return false;
  return rank(role) >= rank(editInfo ?? 'admin');
}

/** History and the permissions themselves are always the admins'. */
export function canEditGroupRules(role: string | undefined): boolean {
  return role === 'admin';
}
