/**
 * Pure decisions for the account-PIN pad (#585) — no React Native, no storage,
 * no clock of its own, so every rule can be checked in `bun test` without a
 * device. Everything stateful lives in the screens / stores that consume it.
 *
 * The account PIN is a server-side credential for signing in on a *new*
 * device. It is deliberately unrelated to the app-lock code and to per-chat
 * lock codes: the client never persists it or a hash of it, in any form.
 */

/** Account PINs are 6 digits or more (issue #585 §1). */
export const PIN_MIN_LENGTH = 6;
/**
 * Client-side ceiling for entry. The server is the authority on its own
 * limits; this only stops the pad growing without bound on screen.
 */
export const PIN_MAX_LENGTH = 12;

/** One key of the pad: the digit, and the small letters printed under it. */
export type PinKey = { digit: string; letters: string };

export const PIN_KEY_ROWS: readonly (readonly PinKey[])[] = [
  [
    { digit: '1', letters: '' },
    { digit: '2', letters: 'ABC' },
    { digit: '3', letters: 'DEF' },
  ],
  [
    { digit: '4', letters: 'GHI' },
    { digit: '5', letters: 'JKL' },
    { digit: '6', letters: 'MNO' },
  ],
  [
    { digit: '7', letters: 'PQRS' },
    { digit: '8', letters: 'TUV' },
    { digit: '9', letters: 'WXYZ' },
  ],
];

export const PIN_ZERO_KEY: PinKey = { digit: '0', letters: '+' };

/** Append one digit, ignoring anything that is not a single 0–9. */
export function appendPinDigit(pin: string, digit: string, maxLength: number = PIN_MAX_LENGTH): string {
  if (!/^\d$/.test(digit) || pin.length >= maxLength) return pin;
  return pin + digit;
}

export function removePinDigit(pin: string): string {
  return pin.slice(0, -1);
}

/** Long enough to submit. The server still decides whether it is correct. */
export function canSubmitPin(pin: string, minLength: number = PIN_MIN_LENGTH): boolean {
  return pin.length >= minLength && /^\d+$/.test(pin);
}

/**
 * How many dots the row draws: the fixed length when the caller knows it,
 * otherwise at least the minimum, growing with what has been typed.
 */
export function pinDotCount(entered: number, expectedLength?: number, minLength: number = PIN_MIN_LENGTH): number {
  if (expectedLength != null) return expectedLength;
  return Math.max(minLength, entered);
}

// ── PIN status (GET /auth/pin/status) ────────────────────────────────────────

export type AccountPinStatus = {
  pinSet: boolean;
  /** When the PIN was set (RFC 3339), when the server says. */
  pinSetAt?: string;
};

function asRecord(raw: unknown): Record<string, unknown> {
  return raw != null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function firstString(raw: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = raw[key];
    if (typeof value === 'string' && value) return value;
  }
  return undefined;
}

/**
 * Tolerates the field-name variants a server may choose for the status
 * payload, so the client degrades to "unknown yet" instead of guessing:
 * `pin_set` / `set` / `has_pin` / `enabled`, and
 * `pin_set_at` / `set_at` / `activated_at` / `created_at`.
 */
export function normalizePinStatus(raw: unknown): AccountPinStatus {
  const record = asRecord(raw);
  const flag = record.pin_set ?? record.set ?? record.has_pin ?? record.enabled;
  return {
    pinSet: flag === true,
    pinSetAt: firstString(record, ['pin_set_at', 'set_at', 'activated_at', 'created_at']),
  };
}

/** "PIN active since 12 Mar 2026" — empty when there is no usable date. */
export function formatPinSetAt(iso: string | undefined, locale: string): string {
  if (!iso) return '';
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(when);
}

// ── Active sessions (GET /auth/sessions) ─────────────────────────────────────

export type AccountSession = {
  id: string;
  /** Device name when the server sends one, else the platform, else generic. */
  label: string;
  platform?: string;
  createdAt?: string;
  lastUsedAt?: string;
  isCurrent: boolean;
};

export function normalizeSession(raw: unknown): AccountSession | null {
  const record = asRecord(raw);
  const id = firstString(record, ['id', 'session_id']);
  if (!id) return null;
  const platform = firstString(record, ['platform']);
  const label =
    firstString(record, ['device_name', 'device', 'name', 'label']) ?? platform ?? '';
  return {
    id,
    label,
    platform,
    createdAt: firstString(record, ['created_at', 'started_at']),
    lastUsedAt: firstString(record, ['last_used_at', 'last_seen_at', 'updated_at']),
    isCurrent: record.is_current === true || record.current === true,
  };
}

/** Accepts a bare array or a `{ sessions: [...] }` envelope. */
export function normalizeSessions(raw: unknown): AccountSession[] {
  const record = asRecord(raw);
  const list = Array.isArray(raw) ? raw : Array.isArray(record.sessions) ? record.sessions : [];
  return list
    .map(normalizeSession)
    .filter((s): s is AccountSession => s != null);
}

/** Current session first, the rest newest-started first. */
export function sortSessionsCurrentFirst(sessions: readonly AccountSession[]): AccountSession[] {
  const byStartDesc = (a: AccountSession, b: AccountSession) =>
    (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
  return [...sessions].sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return byStartDesc(a, b);
  });
}

/** How a session's device is named in the list. */
export type SessionDevice = {
  /** The system: "iOS", "Android", "Web", "Desktop", or null when unknown. */
  system: string | null;
  /** The model the device reported ("iPhone 15", "SM-S911B"), or null. */
  model: string | null;
};

const SYSTEM_NAMES: Record<string, string> = {
  ios: 'iOS',
  android: 'Android',
  web: 'Web',
  desktop: 'Desktop',
};

/**
 * Older clients signed in with the literal device name "mobile", which said
 * nothing: such a label, or one that only repeats the platform, is not a
 * model and is left out (#653).
 */
export function sessionDevice(session: Pick<AccountSession, 'label' | 'platform'>): SessionDevice {
  const platform = (session.platform ?? '').trim().toLowerCase();
  const system = SYSTEM_NAMES[platform] ?? null;
  const raw = (session.label ?? '').trim();
  const generic = raw === '' || ['mobile', 'device', 'phone'].includes(raw.toLowerCase()) || raw.toLowerCase() === platform;
  return { system, model: generic ? null : raw };
}

/** "há 5 min" / "há 2 h" / "há 3 d" / a date, as a key and its count. */
export type ShortAgo =
  | { kind: 'now' }
  | { kind: 'minutes' | 'hours' | 'days'; count: number }
  | { kind: 'date'; iso: string };

/** A short relative time for a last-used line. Pure: the clock is passed in. */
export function shortAgo(iso: string, now: Date = new Date()): ShortAgo | null {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) return { kind: 'now' };
  if (minutes < 60) return { kind: 'minutes', count: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { kind: 'hours', count: hours };
  const days = Math.floor(hours / 24);
  if (days < 7) return { kind: 'days', count: days };
  return { kind: 'date', iso };
}

// ── PIN-creation reminders (chat list, day 3 / day 14) ───────────────────────

export type PinReminderStage = 'day3' | 'day14';

/**
 * Which one-off reminder, if any, is due. Each stage fires at most once per
 * account on this device (the caller records it in `shown`), and never when
 * a PIN is set — or when the status is merely unknown (`pinSet !== false`).
 * An account first seen after day 14 gets the day-14 card only, not both.
 */
export function pinReminderStage(
  createdAtIso: string,
  pinSet: boolean | null,
  shown: ReadonlySet<string>,
  now: Date = new Date(),
): PinReminderStage | null {
  if (pinSet !== false) return null;
  const created = new Date(createdAtIso);
  if (Number.isNaN(created.getTime())) return null;
  const ageDays = Math.floor((now.getTime() - created.getTime()) / 86_400_000);
  if (ageDays >= 14 && !shown.has('day14')) return 'day14';
  if (ageDays >= 3 && !shown.has('day3')) return 'day3';
  return null;
}
