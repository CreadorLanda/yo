import { Platform } from 'react-native';

import { getLocale } from '@/i18n';

import { api } from './client';

export type NotifPlatform = 'ios' | 'android' | 'web' | 'unknown';

export type NotifCategory = 'messages' | 'groups' | 'calls' | 'stories' | 'lives' | 'channels' | 'games';

/** Something a notification can come from. The name and the photo only come from the server. */
export interface NotifSource {
  kind: 'person' | 'group' | 'channel' | 'game';
  id: string;
  name?: string;
  username?: string;
  avatar?: string;
}

export interface NotifPrefs {
  user_id: string;
  messages: boolean;
  groups: boolean;
  calls: boolean;
  stories: boolean;
  /** Someone went live, or invited me to one. Older servers send none: on. */
  lives?: boolean;
  /** Posts and answers in channels, and invitations to play. Older servers send none: on. */
  channels?: boolean;
  games?: boolean;
  /** The categories that notify only of some. One that is not here notifies of everybody. */
  only?: Partial<Record<NotifCategory, NotifSource[]>>;
  /** When a pause of every notification ends (#718). Null: none. Older servers send none. */
  paused_until?: string | null;
}

export interface PushDevice {
  id: string;
  user_id: string;
  device_id: string;
  platform: NotifPlatform;
  token: string;
  created_at: string;
  updated_at: string;
}

export function getNotifPrefs() {
  return api.get<NotifPrefs>('/api/notifications/prefs');
}

/** `pause_seconds` pauses everything for that long from now, and 0 ends the pause. */
export function patchNotifPrefs(patch: Partial<Record<NotifCategory, boolean>> & { pause_seconds?: number }) {
  return api.patch<NotifPrefs>('/api/notifications/prefs', patch);
}

/** Be notified only of these, which turns the category on. An empty list is everybody again. */
export function putNotifOnly(category: NotifCategory, chosen: NotifSource[]) {
  return api.put<NotifPrefs>(`/api/notifications/only/${category}`, {
    chosen: chosen.map(({ kind, id }) => ({ kind, id })),
  });
}

export function registerPushDevice(token: string, platform?: NotifPlatform) {
  const plat: NotifPlatform =
    platform ??
    (Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'unknown');
  return api.put<PushDevice>('/api/notifications/devices', {
    token,
    platform: plat,
    // Pushes written on the server (activity, collaborative stories) read
    // in the app's language (#654).
    locale: getLocale(),
  });
}

/** This iPhone's PushKit token, for calls that ring with the app closed (#402). */
export function registerVoipToken(token: string) {
  return api.put<void>('/api/notifications/voip-token', { token });
}

export function unregisterPushDevice() {
  return api.del<void>('/api/notifications/devices');
}

export function testPush() {
  return api.post<{ queued: boolean }>('/api/notifications/test');
}

export function apiSaveOnboardingChoices(data: { contacts_visible: boolean }) {
  return api.post<{ success: boolean }>('/api/users/onboarding/preferences', data);
}

export function apiLoadOnboardingChoices() {
  return api.get<{ contacts_visible: boolean }>('/api/users/onboarding/preferences');
}
