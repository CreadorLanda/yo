import { expect, test } from 'bun:test';

import { applyReceipt, tickStatus } from '@/data/receipts';

test('numa conversa direta o primeiro recibo decide', () => {
  expect(tickStatus(0, 0, undefined)).toBe('sent');
  expect(tickStatus(1, 0, undefined)).toBe('delivered');
  expect(tickStatus(1, 1, undefined)).toBe('read');
  expect(tickStatus(0, 1, 1)).toBe('read');
});

test('num grupo só fica azul quando todos leram', () => {
  expect(tickStatus(3, 1, 3)).toBe('delivered'); // everyone has it, one has read
  expect(tickStatus(3, 2, 3)).toBe('delivered');
  expect(tickStatus(3, 3, 3)).toBe('read');
  expect(tickStatus(2, 0, 3)).toBe('sent'); // not everyone has it yet
});

test('um recibo de grupo usa as contagens do evento', () => {
  const m = { fromMe: true, status: 'sent' as const };
  expect(applyReceipt(m, { status: 'read', delivered_to: 1, read_by: 1, recipients: 3 }).status).toBe('sent');
  expect(applyReceipt(m, { status: 'delivered', delivered_to: 3, read_by: 1, recipients: 3 }).status).toBe('delivered');
  expect(applyReceipt(m, { status: 'read', delivered_to: 3, read_by: 3, recipients: 3 }).status).toBe('read');
});

test('um evento atrasado não faz recuar o estado', () => {
  const read = { fromMe: true, status: 'read' as const };
  expect(applyReceipt(read, { status: 'delivered', delivered_to: 3, read_by: 1, recipients: 3 }).status).toBe('read');
  expect(applyReceipt(read, { status: 'delivered' }).status).toBe('read');
});

test('numa conversa direta o evento só traz o estado', () => {
  const m = { fromMe: true, status: 'sent' as const };
  expect(applyReceipt(m, { status: 'delivered' }).status).toBe('delivered');
  expect(applyReceipt(m, { status: 'read' }).status).toBe('read');
});

test('recibos de mensagens dos outros não mexem', () => {
  const m = { fromMe: false, status: 'sent' as const };
  expect(applyReceipt(m, { status: 'read' })).toBe(m);
});
