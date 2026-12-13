import { expect, test } from 'bun:test';

import type { AnonConversation, AnonParticipant } from '@/data/api/anon';
import {
  conversationTitle,
  liveMessages,
  mergeMessages,
  participantLabel,
  remainingLabel,
  ttlLabel,
} from '@/data/anon-model';

const alias = (n: number, me = false): AnonParticipant => ({
  id: `p${n}`, alias_no: n, anonymous: true, revealed: false, role: 'member', status: 'active', is_me: me,
});
const named: AnonParticipant = {
  id: 'pn', anonymous: false, revealed: true, role: 'member', status: 'active', is_me: false,
  user_id: 'u1', username: 'ana', display_name: 'Ana',
};

test('an alias is shown as Anónimo#N, a known person by name', () => {
  expect(participantLabel(alias(3))).toBe('Anónimo#3');
  expect(participantLabel(named)).toBe('Ana');
  expect(participantLabel({ ...named, display_name: '' })).toBe('@ana');
  expect(participantLabel(undefined)).toBe('Anónimo');
});

test('a DM is titled by the other side, a group by its title', () => {
  const dm = {
    id: 'c', kind: 'dm', ttl_seconds: 86400, e2ee: false, me: alias(1, true),
    participants: [alias(1, true), named], unread: 0, last_message_at: '', created_at: '',
  } as AnonConversation;
  expect(conversationTitle(dm)).toBe('Ana');
  // The recipient's side: the starter is still an alias.
  expect(conversationTitle({ ...dm, participants: [{ ...named, is_me: true }, alias(2)] })).toBe('Anónimo#2');
  expect(conversationTitle({ ...dm, kind: 'group', title: 'Turma' })).toBe('Turma');
});

test('expiry labels and filtering go by the deadline', () => {
  const now = Date.parse('2026-12-11T12:00:00Z');
  expect(ttlLabel(3600)).toBe('1h');
  expect(ttlLabel(86400)).toBe('24h');
  expect(ttlLabel(300)).toBe('5 min');
  expect(remainingLabel('2026-12-11T12:10:00Z', now)).toBe('10 min');
  expect(remainingLabel('2026-12-11T18:30:00Z', now)).toBe('6h');
  expect(remainingLabel('2026-12-11T11:59:00Z', now)).toBeNull();
  const msgs = [{ id: 1, expires_at: '2026-12-11T11:00:00Z' }, { id: 2, expires_at: '2026-12-11T13:00:00Z' }];
  expect(liveMessages(msgs, now).map((m) => m.id)).toEqual([2]);
});

test('merging messages dedupes by id and keeps order', () => {
  const a = [{ id: 1 }, { id: 3 }];
  expect(mergeMessages(a, [{ id: 2 }, { id: 3 }]).map((m) => m.id)).toEqual([1, 2, 3]);
  expect(mergeMessages(a, [])).toBe(a);
});
