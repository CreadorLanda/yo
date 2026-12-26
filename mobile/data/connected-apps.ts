/**
 * What the connected-apps screens show (#337). Pure, for tests: the server
 * says which apps and events there are, and this has the words and the order.
 */
import type { AppEventDTO, ToolkitDTO } from '@/data/api/integrations';

/** What each app is for, in the order the screen lists them. */
const GROUPS = ['social', 'calendar', 'mail', 'tasks', 'code', 'files', 'chat'] as const;
export type AppGroup = (typeof GROUPS)[number] | 'connected' | 'other';

/** The events this version has words for. A newer server may have more. */
const EVENTS = {
  starting_soon: 'alarm-outline',
  event_created: 'calendar-outline',
  new_message: 'mail-unread-outline',
  pull_request: 'git-pull-request-outline',
  issue: 'alert-circle-outline',
  commit: 'git-commit-outline',
  star: 'star-outline',
  assigned: 'checkbox-outline',
  new_card: 'albums-outline',
  comment: 'chatbubble-outline',
  meeting_booked: 'people-outline',
  meeting_canceled: 'close-circle-outline',
  direct_message: 'chatbubbles-outline',
} as const;
export type AppEventKey = keyof typeof EVENTS;

export const isAppEvent = (key: string): key is AppEventKey => Object.hasOwn(EVENTS, key);
export const appEventIcon = (key: AppEventKey) => EVENTS[key];

/** The events of an app that can be shown here. */
export function appEvents(app: ToolkitDTO): (AppEventDTO & { key: AppEventKey })[] {
  return (app.events ?? []).filter((e): e is AppEventDTO & { key: AppEventKey } => isAppEvent(e.key));
}

/**
 * The connected ones first, then by what they are for. One that cannot be
 * connected yet goes last in its group.
 */
export function appSections(apps: ToolkitDTO[]): { group: AppGroup; apps: ToolkitDTO[] }[] {
  const groupOf = (app: ToolkitDTO): AppGroup =>
    app.connection ? 'connected' : (GROUPS.find((g) => g === app.group) ?? 'other');
  return (['connected', ...GROUPS, 'other'] as const)
    .map((group) => ({
      group,
      apps: apps
        .filter((app) => groupOf(app) === group)
        .sort((a, b) => Number(b.available) - Number(a.available)),
    }))
    .filter((s) => s.apps.length > 0);
}

/** What an activity entry about an app carries. */
export type AppDetail = {
  app: string;
  name: string;
  event: string;
  /** The repository, or the board, it happened in. */
  where: string;
  /** Opens it at the app itself. */
  url: string;
  /** What was published there: "story", "post" or "reel". */
  what: string;
  /** Why it was not. */
  reason: string;
};

/** What went to another app from here, or did not. Not something to turn on. */
export type ShareEvent = 'shared' | 'share_failed';
export const isShareEvent = (event: string): event is ShareEvent => event === 'shared' || event === 'share_failed';

/** Null for what this version cannot read, never a crash. */
export function parseAppDetail(detail: string | undefined): AppDetail | null {
  let raw: unknown;
  try {
    raw = JSON.parse(detail ?? '');
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const s = (key: string) => {
    const v = (raw as Record<string, unknown>)[key];
    return typeof v === 'string' ? v : '';
  };
  if (!s('app')) return null;
  const url = s('url');
  return {
    app: s('app'),
    name: s('name') || s('app'),
    event: s('event'),
    where: s('where'),
    url: /^https:\/\//i.test(url) ? url : '',
    what: s('what'),
    reason: s('reason'),
  };
}

/** The screen of one app. */
export const appRoute = (slug: string) => `/connections/${encodeURIComponent(slug)}`;
