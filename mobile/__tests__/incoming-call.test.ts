import { beforeEach, expect, test } from 'bun:test';

import {
  dismissIncoming,
  getIncomingCall,
  handleCallEvent,
  onCallDeclined,
  RING_TIMEOUT_MS,
  ringFromPush,
  ringIncoming,
  setInCall,
  subscribeToCallEnded,
} from '../data/incoming-call';

/**
 * The store that decides whether a phone rings.
 *
 * Tested through its own module rather than through a screen: the properties
 * that matter are about time and duplicates, not about pixels.
 */

beforeEach(() => dismissIncoming());

test('ignora eventos que nao sao chamadas', () => {
  expect(handleCallEvent('message.new', { chat_id: 'c1' })).toBe(false);
  expect(handleCallEvent('receipt', {})).toBe(false);
});

test('ignora um evento de chamada sem os dados minimos', () => {
  // Sem chat_id nao ha para onde atender; sem caller_id nao ha quem mostrar.
  expect(handleCallEvent('call.incoming', { chat_id: 'c1' })).toBe(false);
  expect(handleCallEvent('call.incoming', { caller_id: 'u1' })).toBe(false);
  expect(handleCallEvent('call.incoming', null)).toBe(false);
  expect(getIncomingCall()).toBeNull();
});

test('aceita um evento completo', () => {
  expect(
    handleCallEvent('call.incoming', {
      chat_id: 'c1', caller_id: 'u1', caller_name: 'Ana', mode: 'video',
    }),
  ).toBe(true);
  expect(getIncomingCall()).toMatchObject({
    chatId: 'c1', callerId: 'u1', callerName: 'Ana', mode: 'video',
  });
});

test('um segundo toque para a mesma conversa nao substitui o primeiro', () => {
  ringIncoming({ chatId: 'c9', callerId: 'u1', callerName: 'Ana', mode: 'voice' });
  // Quem liga pode repetir, e os dois ouvintes de websocket podem ambos ver
  // o mesmo evento. Substituir reiniciaria o temporizador de toque.
  ringIncoming({ chatId: 'c9', callerId: 'u1', callerName: 'Ana', mode: 'video' });
  expect(getIncomingCall()?.mode).toBe('voice');
});

test('o modo cai para voz quando vem em branco', () => {
  handleCallEvent('call.incoming', { chat_id: 'c2', caller_id: 'u2' });
  expect(getIncomingCall()?.mode).toBe('voice');

  dismissIncoming();
  handleCallEvent('call.incoming', { chat_id: 'c3', caller_id: 'u3', mode: 'lixo' });
  expect(getIncomingCall()?.mode).toBe('voice');
});

/**
 * The ring outlived the call.
 *
 * Nothing ever told the server a call had ended, so nothing ever told the
 * other phone either. It rang for the full 45 seconds after the caller gave
 * up, and answering landed in an empty room.
 */
test('call.ended para o toque da mesma conversa', () => {
  ringIncoming({ chatId: 'chat-1', callerId: 'u1', callerName: 'Alice', mode: 'voice' });
  expect(getIncomingCall()).not.toBeNull();

  expect(handleCallEvent('call.ended', { chat_id: 'chat-1' })).toBe(true);
  expect(getIncomingCall()).toBeNull();
});

test('call.ended de outra conversa nao para este toque', () => {
  ringIncoming({ chatId: 'chat-1', callerId: 'u1', callerName: 'Alice', mode: 'voice' });
  handleCallEvent('call.ended', { chat_id: 'chat-2' });
  expect(getIncomingCall()?.chatId).toBe('chat-1');
});

test('call.ended sem chat_id nao rebenta nem para o toque errado', () => {
  ringIncoming({ chatId: 'chat-1', callerId: 'u1', callerName: 'Alice', mode: 'voice' });
  expect(handleCallEvent('call.ended', null)).toBe(true);
  expect(handleCallEvent('call.ended', {})).toBe(true);
  expect(getIncomingCall()?.chatId).toBe('chat-1');
});

test('call.ended notifica a lista para atualizar resultados e o indicador', () => {
  let ended = 0;
  const unsubscribe = subscribeToCallEnded(() => { ended += 1; });
  try {
    expect(handleCallEvent('call.ended', { chat_id: 'chat-1' })).toBe(true);
    expect(ended).toBe(1);
  } finally {
    unsubscribe();
  }
});

/**
 * One number, one decision. The caller gives up at the same moment the callee
 * stops ringing; two constants could drift apart and leave one side waiting
 * for a call the other had already abandoned.
 */
test('o tempo de toque e exportado para os dois lados usarem o mesmo', () => {
  expect(RING_TIMEOUT_MS).toBe(45_000);
});

// ── the native ring (Android's full-screen call notification) ─────────────────

import { cancelRing, setRingCanceller } from '../data/incoming-call';

test('o fim da chamada silencia o toque nativo da conversa certa', () => {
  const cancelled: string[] = [];
  setRingCanceller((id) => cancelled.push(id));
  try {
    handleCallEvent('call.ended', { chat_id: 'c9' });
    expect(cancelled).toEqual(['c9']);
  } finally {
    setRingCanceller(null);
  }
});

test('cancelRing nao faz nada sem toque nativo registado (iOS, testes)', () => {
  setRingCanceller(null);
  expect(() => cancelRing('c1')).not.toThrow();
});

test('um toque que nao se consegue cancelar nao rebenta o ecra', () => {
  setRingCanceller(() => {
    throw new Error('native module missing');
  });
  try {
    expect(() => cancelRing('c1')).not.toThrow();
    expect(() => handleCallEvent('call.ended', { chat_id: 'c1' })).not.toThrow();
  } finally {
    setRingCanceller(null);
  }
});

test('a refused call reaches whoever is calling in that chat', () => {
  const heard: string[] = [];
  const stop = onCallDeclined((chatId) => heard.push(chatId));
  expect(handleCallEvent('call.declined', { chat_id: 'c1' })).toBe(true);
  stop();
  handleCallEvent('call.declined', { chat_id: 'c2' });
  expect(heard).toEqual(['c1']);
});

test('two people calling each other at once: the phone already in that call does not ring', () => {
  const ring = (chat_id: string) =>
    handleCallEvent('call.incoming', { chat_id, caller_id: 'u1', caller_name: 'Ana', mode: 'voice' });
  ring('c1');
  setInCall('c1');
  expect(getIncomingCall()).toBeNull();
  expect(ring('c1')).toBe(true);
  expect(getIncomingCall()).toBeNull();
  // Someone else calling is another matter.
  ring('c2');
  expect(getIncomingCall()?.chatId).toBe('c2');
  dismissIncoming();
  setInCall(null);
  ring('c1');
  expect(getIncomingCall()?.chatId).toBe('c1');
});

// ── the push of a call, with the app open (#810) ─────────────────────────────

const push = { type: 'call.incoming', chat_id: 'p1', caller_id: 'u1', caller_name: 'Ana', mode: 'video', voip: '1' };

test('o push toca na app quando o CallKit nao tocou, mesmo que o servidor contasse com ele', () => {
  expect(ringFromPush(push)).toBe(true);
  expect(getIncomingCall()).toMatchObject({ chatId: 'p1', callerName: 'Ana', mode: 'video' });
  handleCallEvent('call.ended', { chat_id: 'p1' });
});

test('uma chamada que ja tocou, e foi recusada, nao volta a tocar com o push dela', () => {
  handleCallEvent('call.incoming', { chat_id: 'p2', caller_id: 'u1', caller_name: 'Ana' });
  dismissIncoming();
  expect(ringFromPush({ ...push, chat_id: 'p2' })).toBe(false);
  expect(getIncomingCall()).toBeNull();
  // Acabou: a proxima da mesma pessoa e outra chamada.
  handleCallEvent('call.ended', { chat_id: 'p2' });
  // O push dela pode vir ja depois do fim, e nao ha chamada para atender.
  expect(ringFromPush({ ...push, chat_id: 'p2' })).toBe(false);
  // Ligar outra vez logo a seguir toca, tambem quando o servidor conta com o CallKit.
  handleCallEvent('call.incoming', { chat_id: 'p2', caller_id: 'u1', voip: '1' });
  dismissIncoming();
  handleCallEvent('call.ended', { chat_id: 'p2' });
  expect(ringFromPush({ ...push, chat_id: 'p2' }, Date.now() + 11_000)).toBe(true);
  handleCallEvent('call.ended', { chat_id: 'p2' });
});

test('sem o fim da chamada, so conta como a mesma enquanto ela podia estar a tocar', () => {
  handleCallEvent('call.incoming', { chat_id: 'p3', caller_id: 'u1' });
  dismissIncoming();
  expect(ringFromPush({ ...push, chat_id: 'p3' }, Date.now() + RING_TIMEOUT_MS + 1)).toBe(true);
  handleCallEvent('call.ended', { chat_id: 'p3' });
});

test('o push da chamada em que ja se esta nao toca por cima dela', () => {
  setInCall('p4');
  try {
    expect(ringFromPush({ ...push, chat_id: 'p4' })).toBe(false);
    expect(ringFromPush({})).toBe(false);
    expect(getIncomingCall()).toBeNull();
  } finally {
    setInCall(null);
  }
});

// ── who hangs up, and a call that is over (#812) ─────────────────────────────

test('who hung up is told to whoever is in that call', async () => {
  const { onCallLeft, onCallOver } = await import('../data/incoming-call');
  const heard: string[] = [];
  const off = [onCallLeft((chat, who) => heard.push(`left ${chat} ${who}`)), onCallOver((chat) => heard.push(`over ${chat}`))];
  expect(handleCallEvent('call.left', { chat_id: 'c1', user_id: 'bia' })).toBe(true);
  expect(handleCallEvent('call.left', { chat_id: 'c1' })).toBe(true);
  expect(handleCallEvent('call.ended', { chat_id: 'c1' })).toBe(true);
  expect(heard).toEqual(['left c1 bia', 'over c1']);
  off.forEach((f) => f());
  handleCallEvent('call.left', { chat_id: 'c1', user_id: 'bia' });
  expect(heard).toHaveLength(2);
});
