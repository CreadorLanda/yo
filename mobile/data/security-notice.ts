import { router } from 'expo-router';

import { authReportNotMe } from '@/data/api/auth';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { ApiError } from '@/data/api/client';
import { t } from '@/i18n';

/**
 * "New sign-in — was that you?" notices (#585 §2).
 *
 * The server tells the account's other devices when a new login lands. How
 * it says so is the server's choice, so the parser is deliberately tolerant:
 * several type spellings, and the interesting fields may sit on the payload
 * under a few names. What matters here is only what the person can do with
 * it — dismiss it ("that was me") or kill the new session ("not me").
 *
 * Revoking is best-effort by construction. When the notice names the new
 * session, exactly that session ends. When it does not, the only honest
 * offer is ending every other session except this device, labelled as
 * such — never a silent revoke-all dressed up as precision.
 */

export type SecurityNotice = {
  deviceLabel?: string;
  sessionId?: string;
};

const NEW_LOGIN_TYPES = new Set([
  'security.new_login',
  'new_login',
  'auth.new_login',
  'device.new_login',
  'device.notify',
  'security.notice',
]);

function asRecord(value: unknown): Record<string, unknown> {
  return value != null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function firstString(record: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value) return value;
  }
  return undefined;
}

/**
 * Recognise a new-login notice from a realtime event type/payload or a push
 * data payload. Returns null for anything that is not one — every other
 * handler in the app keeps working exactly as before.
 */
export function parseSecurityNotice(type: unknown, payload: unknown): SecurityNotice | null {
  const record = asRecord(payload);
  const kind = firstString(record, ['kind', 'event', 'action']);
  const isNewLogin =
    (typeof type === 'string' && NEW_LOGIN_TYPES.has(type) && kind !== 'credential_changed') ||
    kind === 'new_login' ||
    kind === 'new-login' ||
    kind === 'new_sign_in';
  if (!isNewLogin) return null;
  // A generic 'device.notify' / 'security.notice' envelope only counts when
  // its payload actually says this is about a sign-in, never on type alone.
  if (
    typeof type === 'string' &&
    (type === 'device.notify' || type === 'security.notice') &&
    kind !== 'new_login' &&
    kind !== 'new-login' &&
    kind !== 'new_sign_in'
  ) {
    return null;
  }
  return {
    deviceLabel: firstString(record, ['device_name', 'device_label', 'device', 'platform']),
    sessionId: firstString(record, ['session_id', 'sessionId', 'new_session_id']),
  };
}

// ── Presentation ─────────────────────────────────────────────────────────────

// The same sign-in can arrive over the socket and as a push. One dialog per
// notice, briefly: a second arrival of the same session inside the window
// is the same event taking another road, not a second intrusion.
const shownAt = new Map<string, number>();
const DEDUPE_WINDOW_MS = 60_000;

function alreadyShown(notice: SecurityNotice, now: number): boolean {
  const key = notice.sessionId ?? notice.deviceLabel ?? 'unknown';
  const last = shownAt.get(key) ?? 0;
  if (now - last < DEDUPE_WINDOW_MS) return true;
  shownAt.set(key, now);
  return false;
}

async function reportNotMe(opts: { sessionId?: string; revokeOthers?: boolean }): Promise<void> {
  try {
    await authReportNotMe(opts);
  } catch (e) {
    // Server requires the account PIN when one is set (#585 review point 1).
    if (e instanceof ApiError && e.code === 'invalid_pin') {
      await new Promise<void>((resolve) => {
        appPrompt(t('account_pin.pin_gate_title'), {
          message: t('account_pin.pin_gate_subtitle'),
          secure: true,
          keyboard: 'number-pad',
          cancelLabel: t('common.cancel'),
          submitLabel: t('common.confirm'),
          onSubmit: async (value) => {
            const pin = value.trim();
            if (!/^\d{6,12}$/.test(pin)) return false;
            try {
              await authReportNotMe({ ...opts, pin });
              resolve();
              return true;
            } catch {
              return false;
            }
          },
        });
      });
      // If the prompt was cancelled the promise never resolves; the dialog
      // store keeps the flow harmless either way (no report sent).
      return;
    }
    throw e;
  }
}

async function revokeNewSession(notice: SecurityNotice): Promise<void> {
  if (notice.sessionId) {
    // Also blocks fresh logins for 24h server-side (#585 review point 5).
    await reportNotMe({ sessionId: notice.sessionId });
    appAlert(t('security_notice.not_me_title'), t('security_notice.not_me_body'), [
      { text: t('common.ok'), style: 'cancel' },
      {
        text: t('security_notice.view_sessions'),
        onPress: () => router.push('/sessions' as never),
      },
    ]);
    return;
  }
  // No session named: offer ending every other session, and say so plainly.
  appAlert(t('security_notice.not_me_fallback_title'), t('security_notice.not_me_fallback_body'), [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('security_notice.not_me_fallback_action'),
      style: 'destructive',
      onPress: () => {
        void reportNotMe({ revokeOthers: true })
          .then(() => {
            appAlert(t('security_notice.not_me_title'), t('security_notice.not_me_done'));
          })
          .catch(() => {
            appAlert(t('security_notice.not_me_failed_title'), t('security_notice.not_me_failed_body'));
          });
      },
    },
  ]);
}

/**
 * Show the notice dialog for a parsed event. Returns true when the event
 * was a new-login notice (already shown, or a duplicate of one just shown),
 * so callers can stop forwarding it down their usual paths.
 */
export function showSecurityNotice(notice: SecurityNotice): boolean {
  if (alreadyShown(notice, Date.now())) return true;
  const deviceSuffix = notice.deviceLabel
    ? t('security_notice.body_device', { device: notice.deviceLabel })
    : '';
  appAlert(t('security_notice.title'), t('security_notice.body', { device: deviceSuffix }), [
    { text: t('security_notice.it_was_me'), style: 'cancel' },
    {
      text: t('security_notice.not_me'),
      style: 'destructive',
      onPress: () => {
        void revokeNewSession(notice).catch(() => {
          appAlert(t('security_notice.not_me_failed_title'), t('security_notice.not_me_failed_body'), [
            {
              text: t('security_notice.view_sessions'),
              onPress: () => router.push('/sessions' as never),
            },
            { text: t('common.ok'), style: 'cancel' },
          ]);
        });
      },
    },
  ]);
  return true;
}

/**
 * Entry point for realtime handlers and push listeners: parse, and show
 * when it is a new-login notice. True means "handled — do not forward".
 */
export function handleSecurityNoticeEvent(type: unknown, payload: unknown): boolean {
  const notice = parseSecurityNotice(type, payload);
  if (!notice) return false;
  return showSecurityNotice(notice);
}
