import type { GroupDTO } from '@/data/api/groups';

/**
 * Which groups a contact's info screen shows, from the caller's own group
 * list (GET /api/groups, which carries every member and their role).
 *
 * Pure, so the rules are tested without a server.
 */

function isMember(group: GroupDTO, userId: string): boolean {
  return (group.members ?? []).some((m) => m.user_id === userId);
}

/** Groups that both the caller and the contact are in. */
export function groupsInCommon(groups: readonly GroupDTO[], peerId: string): GroupDTO[] {
  return groups.filter((g) => isMember(g, peerId));
}

/**
 * Groups the contact can be added to: the caller is an admin there (only
 * admins may add members; the server refuses anyone else) and the contact is
 * not in it yet.
 */
export function groupsToAddTo(groups: readonly GroupDTO[], meId: string, peerId: string): GroupDTO[] {
  return groups.filter(
    (g) =>
      (g.members ?? []).some((m) => m.user_id === meId && m.role === 'admin') &&
      !isMember(g, peerId),
  );
}
