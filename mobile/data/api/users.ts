import { api } from './client';
import type { ApiUser, Verification } from './auth';

export type Availability = {
  username: string;
  available: boolean;
};

export type Visibility = 'everyone' | 'contacts' | 'nobody';

/** Who may put a person in a group. With `invite`, nobody: they join by a link. */
export type GroupAddPolicy = 'everyone' | 'contacts' | 'invite';

export type UserPatch = Partial<{
  username: string;
  display_name: string;
  bio: string;
  avatar_uri: string;
  username_public: boolean;
  last_seen_visibility: Visibility;
  photo_visibility: Visibility;
  /** Reciprocal: off means you neither send nor see read receipts. */
  read_receipts: boolean;
  group_add_policy: GroupAddPolicy;
  /**
   * The wider switch: no read receipts, no typing, no recording indicator.
   * Reciprocal on the same terms, and enforced on the server — a client that
   * simply does not send is defeated by a client that would rather.
   */
  ghost_mode: boolean;
  /** Default for new stories: the people they mention may add them to their own (#655). */
  story_mention_reshare: boolean;
  /** Their character in the 3D games (data/character). Empty takes it away. */
  look: string;
  /** One more than the last turn of it that this phone knows of. Taken already, it is `409 older` with the one that stays. */
  look_turn: number;
}>;

export const me = () => api.get<ApiUser>('/api/users/me');

export const patchMe = (patch: UserPatch) => api.patch<ApiUser>('/api/users/me', patch);

export const activateGhostMode = () => api.post<ApiUser>('/api/users/me/ghost-mode');

export const deactivateGhostMode = () => api.del<ApiUser>('/api/users/me/ghost-mode');

/**
 * Erase the account for good.
 *
 * No grace period: an account that is "deleted" but still there is a lie
 * told to someone who asked to be gone. Everything that references the user
 * goes with it.
 */
export const deleteMe = () => api.del<void>('/api/users/me');

export const checkAvailability = (username: string) =>
  api.get<Availability>(`/api/users/availability?username=${encodeURIComponent(username)}`);

export const userByUsername = (username: string) =>
  api.get<PublicUser>(`/api/users/by-username/${encodeURIComponent(username)}`);

/**
 * What the server is willing to say about somebody else.
 *
 * Narrower than `ApiUser` on purpose, and it matches `PublicView` on the
 * server. The wide type carries privacy settings, and search used to hand
 * them over: whether a person had read receipts off, or ghost mode on, was
 * readable by anyone who typed their name. Typing these calls as `ApiUser`
 * would invite code that reads a field the server no longer sends.
 *
 * `avatar_uri` is absent when they have hidden their photo — not empty, which
 * is why it is optional here.
 */
export type PublicUser = {
  id: string;
  username: string;
  display_name: string;
  bio?: string;
  avatar_uri?: string;
  /** The badge, shown to everyone. Absent on servers before badges. */
  verification?: Verification;
};

export const searchUsers = (q: string) =>
  api.get<PublicUser[]>(`/api/users/search?q=${encodeURIComponent(q)}`);
