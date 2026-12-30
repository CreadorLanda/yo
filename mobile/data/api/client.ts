import * as SecureStore from 'expo-secure-store';

import { isNetworkError, reportAnswer, reportNoAnswer } from '@/data/connection';
import { phoneIsLocked } from '@/data/phone-lock';
import { reportSessionEnded } from '@/data/session-ended';
import { tokenExpired } from '@/data/token-expiry';

/**
 * Tiny typed HTTP wrapper around the Socialize API.
 *
 * What it does:
 *   - Reads the base URL from EXPO_PUBLIC_API_URL with a sensible localhost
 *     fallback. Set the env var in app.config.* (or via Expo) to point at
 *     your dev machine's LAN IP when running on a device.
 *   - Injects `Authorization: Bearer <access>` from secure storage when the
 *     call needs auth (the default).
 *   - On a 401, attempts a single refresh in flight and replays the call.
 *     Concurrent 401s share one refresh promise — no thundering herd.
 *   - Throws a typed ApiError so screens can map status / code to UX.
 */

const DEFAULT_BASE_URL = 'http://localhost:8080';

/** Resolve the URL at request time so tests and runtime configuration cannot
 * be made stale by an earlier module import. */
export function getBaseUrl(): string {
  return process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_BASE_URL;
}

/** Our server's address in the installed builds, and the name it goes by. */
const NAMED: Record<string, string> = { 'https://77-216-195-14.sslip.io': 'https://api.zwosocial.com' };

/**
 * The server's address for people to read or paste elsewhere. The builds call
 * it by its number: `eas.json` cannot change without a new store build (#705).
 */
export function getShownBaseUrl(): string {
  const base = getBaseUrl().replace(/\/+$/, '');
  return NAMED[base] ?? base;
}

export const ACCESS_KEY = 'auth.access';

/** The current access token, for a player or image loader that makes its own requests. */
export function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_KEY);
}
export const REFRESH_KEY = 'auth.refresh';

/**
 * How the session is stored on an iPhone: readable after the first unlock, not
 * only while unlocked. A call is answered from the lock screen, and joining it
 * needs the token (#402). Ignored on Android.
 */
export const SESSION_STORAGE: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    /** The rest of the error body, for errors that carry more than a code. */
    public data?: Record<string, unknown>,
  ) {
    super(message ?? code);
  }
}

type RequestOpts = Omit<RequestInit, 'body'> & {
  /** JSON body. Pass anything serializable; the client adds the header for you. */
  json?: unknown;
  /** Multipart body. Fetch supplies the boundary; callers must not set it. */
  form?: FormData;
  /** Raw bytes, for a block of a resumable upload. */
  body?: BodyInit;
  /** Defaults to true; set false for /auth/* endpoints. */
  auth?: boolean;
  /**
   * May go out while the iPhone is locked. Only for what a call needs: the rest
   * of the app has its storage closed then, and an answer it cannot decrypt or
   * save is worse than none.
   */
  whileLocked?: boolean;
};
let inFlightRefresh: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  const refresh = await SecureStore.getItemAsync(REFRESH_KEY);
  if (!refresh) return false;
  try {
    const res = await fetch(`${getBaseUrl()}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (res.status === 401) {
      // Another part of the app may have renewed it while this one asked: what
      // was refused is then an old token, and the session is fine.
      const stored = await SecureStore.getItemAsync(REFRESH_KEY);
      if (stored && stored !== refresh) return true;
      if (stored) reportSessionEnded();
      return false;
    }
    if (!res.ok) return false;
    const body = (await res.json()) as { tokens?: { access_token: string; refresh_token: string } };
    if (!body.tokens) return false;
    // This one first. The phone may close the app between the two, and does while a heavy game is open. With the new access and
    // the old refresh token the session goes on, and the next renewal looks to the server like a stolen copy: it ended the session.
    // The other way round the next request is refused once, and renewed.
    await SecureStore.setItemAsync(REFRESH_KEY, body.tokens.refresh_token, SESSION_STORAGE);
    await SecureStore.setItemAsync(ACCESS_KEY, body.tokens.access_token, SESSION_STORAGE);
    return true;
  } catch {
    return false;
  }
}

/**
 * A 401 about what was typed, not about the session: a wrong account PIN or
 * code. Renewing the session and sending it again would spend a second
 * attempt on one mistake.
 */
const TYPED_WRONG = new Set(['invalid_pin', 'invalid_code', 'code_expired']);

async function typedWrong(res: Response): Promise<boolean> {
  try {
    return TYPED_WRONG.has(((await res.clone().json()) as { error?: string }).error ?? '');
  } catch {
    return false;
  }
}

/** One refresh at a time, shared by everyone who finds the token expired. */
function refreshShared(): Promise<boolean> {
  inFlightRefresh ??= tryRefresh().finally(() => {
    // clear AFTER the promise resolves so other callers awaiting share it
    setTimeout(() => {
      inFlightRefresh = null;
    }, 0);
  });
  return inFlightRefresh;
}

/**
 * The access token, renewed first if it has expired. For the realtime socket:
 * a refused handshake says nothing about why, so it kept trying with the
 * expired token until some request happened to renew it.
 */
export async function getFreshAccessToken(): Promise<string | null> {
  const token = await SecureStore.getItemAsync(ACCESS_KEY);
  if (!token || !tokenExpired(token)) return token;
  await refreshShared();
  return SecureStore.getItemAsync(ACCESS_KEY);
}

async function requestResponse(path: string, opts: RequestOpts = {}): Promise<Response> {
	const { json, form, auth = true, whileLocked = false, headers, method = 'GET', ...rest } = opts;
  const h: Record<string, string> = { ...(headers as Record<string, string> | undefined) };
	if (json !== undefined) h['content-type'] = 'application/json';
  if (auth) {
    if (!whileLocked && (await phoneIsLocked())) throw new Error('phone_locked');
    const access = await SecureStore.getItemAsync(ACCESS_KEY);
    if (access) h.Authorization = `Bearer ${access}`;
  }

  // Whether anything answered feeds the "no internet" strip (data/connection).
  const send = async () => {
    try {
      const res = await fetch(`${getBaseUrl()}${path}`, {
        ...rest,
        method,
        headers: h,
        body: json !== undefined ? JSON.stringify(json) : form ?? (rest as RequestInit).body,
      });
      reportAnswer();
      return res;
    } catch (e) {
      if (isNetworkError(e)) reportNoAnswer();
      throw e;
    }
  };

  let res = await send();
  if (res.status === 401 && auth && !(await typedWrong(res))) {
    const refreshed = await refreshShared();
    if (refreshed) {
      const access = await SecureStore.getItemAsync(ACCESS_KEY);
      if (access) h.Authorization = `Bearer ${access}`;
      res = await send();
    }
  }

	return res;
}

async function request<T>(path: string, opts: RequestOpts = {}): Promise<T> {
	const res = await requestResponse(path, opts);
	if (!res.ok) {
    let body: { error?: string; detail?: string } & Record<string, unknown> = {};
    try {
      body = (await res.json()) as typeof body;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, body.error ?? `http_${res.status}`, body.detail ?? body.error, body);
  }

  // Empty body (204, or a 202 "accepted") → cast as unknown. Only 204 was
  // handled, so an empty 202 threw on parsing after the server had done it.
  if (res.status === 204) return undefined as unknown as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, opts?: RequestOpts) => request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, json?: unknown, opts?: RequestOpts) =>
    request<T>(path, { ...opts, method: 'POST', json }),
  patch: <T>(path: string, json?: unknown, opts?: RequestOpts) =>
    request<T>(path, { ...opts, method: 'PATCH', json }),
  put: <T>(path: string, json?: unknown, opts?: RequestOpts) =>
    request<T>(path, { ...opts, method: 'PUT', json }),
  del: <T>(path: string, opts?: RequestOpts) => request<T>(path, { ...opts, method: 'DELETE' }),
  upload: <T>(path: string, form: FormData, opts?: Omit<RequestOpts, 'form' | 'json'>) =>
    request<T>(path, { ...opts, method: 'POST', form }),
  raw: (path: string, opts?: Omit<RequestOpts, 'json' | 'form'>) => requestResponse(path, opts),
};
