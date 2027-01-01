import { api } from './client';
import {
  normalizePinStatus,
  normalizeSessions,
  type AccountPinStatus,
  type AccountSession,
} from '@/data/pin-pad-policy';

export type Platform = 'ios' | 'android' | 'web' | 'desktop';

export type Tokens = {
  access_token: string;
  refresh_token: string;
  expires_at: string;
};

/** A badge kind. 'none' and absent mean no badge. */
export type Verification = 'none' | 'verified' | 'brand' | 'institution' | 'official';

export type ApiUser = {
  id: string;
  username: string;
  display_name: string;
  bio?: string;
  avatar_uri?: string;
  username_public: boolean;
  created_at: string;
  /** The name was made by the server, and they still have to choose one. Absent once they did. */
  username_pending?: boolean;
  /** Privacy. Served on /users/me. */
  last_seen_visibility?: 'everyone' | 'contacts' | 'nobody';
  photo_visibility?: 'everyone' | 'contacts' | 'nobody';
  read_receipts?: boolean;
  group_add_policy?: 'everyone' | 'contacts' | 'invite';
  /** Default for "let the people I mention add my story to theirs" (#655). */
  story_mention_reshare?: boolean;
  /** Their character in the 3D games, once they made one. Served on /users/me. */
  look?: string;
  look_turn?: number;
  /** The wider switch — see UserPatch in data/api/users.ts. */
  ghost_mode?: boolean;
  email?: string;
  email_verified?: boolean;
  /** The badge the ZwoSocial team gave the account. */
  verification?: Verification;
  email_verified_at?: string;
  ghost_mode_started_at?: string;
  ghost_mode_expires_at?: string;
  ghost_mode_next_activation_at?: string;
};

export type StartResponse = {
  sent: boolean;
  /** Only set when APP_ENV=dev on the server — short-circuits SMS. */
  dev_code?: string;
};

export type VerifyResponse = {
  /** Absent while `pin_required` is set (server returns no user record). */
  user?: ApiUser;
  /**
   * Absent while `pin_required` is set: the server must not hand out a
   * session until the account PIN has been verified (issue #585 §1).
   * Optional here so the login screen can branch on `pin_required` before
   * touching tokens; the non-PIN path still requires them at runtime.
   */
  tokens?: Tokens;
  /**
   * The account has a PIN. Signing in finishes via POST /auth/pin/verify
   * with `pending_token`; until then there is no session on this device.
   */
  pin_required?: boolean;
  /** Short-lived token that completes sign-in once the PIN checks out. */
  pin_pending_token?: string;
  pin_pending_expires_in_seconds?: number;
  email_verification?: VerificationResponse;
};

/**
 * The result of finishing a PIN-gated sign-in. Same shape as verify, minus
 * the pending fields: a full session exists once this resolves.
 */
export type PinVerifyResponse = {
  user: ApiUser;
  tokens: Tokens;
  email_verification?: VerificationResponse;
};

export const authStart = (phone: string) =>
  api.post<StartResponse>('/api/auth/start', { phone }, { auth: false });

export const authVerify = (input: {
  phone: string;
  code: string;
  device: string;
  /** Stable per-installation id, so the server reuses this device's row. */
  device_key?: string;
  platform: Platform;
  email?: string;
}) => api.post<VerifyResponse>('/api/auth/verify', input, { auth: false });

/**
 * Second step of a PIN-gated sign-in: the SMS code was already accepted, so
 * this exchanges the short-lived pending token plus the account PIN for the
 * real session. Field names are the client's contract with the server —
 * change them here and nowhere else.
 */
export const authPinVerify = (pendingToken: string, pin: string) =>
  api.post<PinVerifyResponse>(
    '/api/auth/pin/verify',
    { pin_pending_token: pendingToken, pin },
    { auth: false },
  );

export type VerificationResponse = { sent: boolean; dev_code?: string };

export const authReauthStart = (phone: string) =>
  api.post<VerificationResponse>('/api/auth/reauth/start', { phone });

export const authEmailRequest = (email: string, reauth_code: string) =>
  api.post<VerificationResponse>('/api/auth/email/request', { email, reauth_code });

export const authEmailVerify = (code: string) =>
  api.post<{ email?: string; email_verified_at?: string }>('/api/auth/email/verify', { code });

export const authEmailRemove = (code: string) =>
  api.del<void>('/api/auth/email', { json: { code } });

export const authPhoneChangeStart = (phone: string, reauth_code: string) =>
  api.post<VerificationResponse>('/api/auth/phone/change/start', { phone, reauth_code });

export const authPhoneChangeConfirm = (code: string) =>
  api.post<{ changed: boolean; sessions_revoked: boolean }>('/api/auth/phone/change/confirm', { code });

export const authRefresh = (refresh_token: string) =>
  api.post<{ tokens: Tokens }>('/api/auth/refresh', { refresh_token }, { auth: false });

/** Server-side revocation of the refresh-token family. Idempotent. */
export const authLogout = (refresh_token: string) =>
  api.post<void>('/api/auth/logout', { refresh_token }, { auth: false });

// ── Account PIN (issue #585 §1) ──────────────────────────────────────────────
//
// Server contract (server/internal/modules/auth):
//   GET  /api/auth/pin/status     → { pin_set, pin_set_at? }
//   POST /api/auth/pin            { pin, reauth_code }        (create; SMS re-auth)
//   POST /api/auth/pin/change     { current_pin, new_pin }
//   POST /api/auth/pin/remove     { current_pin, reauth_code }
//   POST /api/auth/pin/verify     { pin_pending_token, pin } (login step 2)
//   POST /api/auth/recover/request-email { email } → { sent, dev_code? } (uniform)
//   POST /api/auth/recover/reset-pin     { email, code, pin } → { reset: true }
// The PIN itself is never persisted by the client.

export type { AccountPinStatus, AccountSession };

export const authPinStatus = async (): Promise<AccountPinStatus> =>
  normalizePinStatus(await api.get<unknown>('/api/auth/pin/status'));

/** Create the account PIN. Server requires a fresh SMS re-auth code. */
export const authPinSet = (pin: string, reauthCode?: string) =>
  api.post<AccountPinStatus>('/api/auth/pin', {
    pin,
    ...(reauthCode ? { reauth_code: reauthCode } : {}),
  });

export const authPinChange = (currentPin: string, newPin: string) =>
  api.post<AccountPinStatus>('/api/auth/pin/change', { current_pin: currentPin, new_pin: newPin });

export const authPinRemove = (currentPin: string, reauthCode: string) =>
  api.post<AccountPinStatus>('/api/auth/pin/remove', { current_pin: currentPin, reauth_code: reauthCode });

export const authRecoverRequestEmail = (email: string) =>
  api.post<VerificationResponse>('/api/auth/recover/request-email', { email }, { auth: false });

export const authPinReset = (email: string, code: string, pin: string) =>
  api.post<{ reset: boolean }>('/api/auth/recover/reset-pin', { email, code, pin }, { auth: false });

// ── Active sessions (issue #585 §2) ──────────────────────────────────────────
// Server: GET /api/auth/sessions → { sessions: [...] }
// DELETE /api/auth/sessions/:id and DELETE /api/auth/sessions?except=current.
// When an account PIN is set the server requires it in X-Account-Pin.

export const authSessions = async (): Promise<AccountSession[]> =>
  normalizeSessions(await api.get<unknown>('/api/auth/sessions'));

export const authRevokeSession = (id: string, pin?: string) =>
  api.del<void>(`/api/auth/sessions/${encodeURIComponent(id)}`, {
    headers: pin ? { 'X-Account-Pin': pin } : undefined,
  });

/** "That was not me": revoke the named new session (or every other one)
 *  and block fresh logins for 24h server-side (#585 §2). */
export const authReportNotMe = (opts: { sessionId?: string; revokeOthers?: boolean; pin?: string }) =>
  api.post<void>(
    '/api/auth/security/not-me',
    {
      ...(opts.sessionId ? { session_id: opts.sessionId } : {}),
      ...(opts.revokeOthers ? { revoke_others: true } : {}),
    },
    opts.pin ? { headers: { 'X-Account-Pin': opts.pin } } : undefined,
  );

export const authRevokeOtherSessions = (pin?: string) =>
  api.del<void>('/api/auth/sessions?except=current', {
    headers: pin ? { 'X-Account-Pin': pin } : undefined,
  });
