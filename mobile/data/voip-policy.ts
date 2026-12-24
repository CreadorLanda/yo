/**
 * What the app does with what the iPhone's call center tells it (#402).
 *
 * Pure: the module is native, the decisions are here and run under the test
 * runner.
 */
export type VoipEventLike = { name: string; chat_id?: string; mode?: string; token?: string };

export type VoipAction =
  /** Join the call as an answered incoming call, and show its screen. */
  | { do: 'open'; path: string; chatId: string; mode: 'voice' | 'video' }
  /** Hung up on the system's call screen: leave the call. */
  | { do: 'hangup'; chatId: string }
  /** The system turned the call's audio on or off. */
  | { do: 'audio'; on: boolean }
  /** Say no to the server, so the caller sees it was refused. */
  | { do: 'decline'; chatId: string }
  /** Tell the server this device's PushKit token. */
  | { do: 'register'; token: string };

const CHAT_ID = /^[0-9a-f-]{36}$/i;
const TOKEN = /^[0-9a-f]{32,200}$/i;

export function planVoipEvent(e: VoipEventLike): VoipAction | null {
  if (e.name === 'token') return e.token && TOKEN.test(e.token) ? { do: 'register', token: e.token } : null;
  if (e.name === 'audio_on' || e.name === 'audio_off') return { do: 'audio', on: e.name === 'audio_on' };
  // The id goes into a route and a request: only an id is accepted.
  if (!e.chat_id || !CHAT_ID.test(e.chat_id)) return null;
  if (e.name === 'answer') {
    const mode = e.mode === 'video' ? 'video' : 'voice';
    return { do: 'open', path: `/call/${e.chat_id}?mode=${mode}&incoming=1`, chatId: e.chat_id, mode };
  }
  if (e.name === 'decline') return { do: 'decline', chatId: e.chat_id };
  if (e.name === 'hangup') return { do: 'hangup', chatId: e.chat_id };
  return null;
}

/**
 * Whether the app rings itself for a call that arrived over the websocket.
 * Not on an iPhone the server has rung through CallKit: two rings for one call.
 */
export function ringsInApp(payload: { voip?: string } | null | undefined, os: string): boolean {
  return !(os === 'ios' && payload?.voip === '1');
}
