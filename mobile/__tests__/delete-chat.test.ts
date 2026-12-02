import { expect, test } from 'bun:test';
import type { DialogButton } from '../data/dialog-store';
import { confirmChatDelete } from '../data/delete-chat';

const t = (k: string) => k;

test('confirm before delete: dialog shown, nothing deleted until destructive press', async () => {
  let deleted = 0;
  const calls: Array<{ title: string; message?: string; buttons: DialogButton[] }> = [];
  const appAlert = (title: string, message?: string, buttons?: DialogButton[]) => {
    calls.push({ title, message, buttons: buttons ?? [] });
  };
  const removeChat = async () => { deleted++; };

  confirmChatDelete('chat-1', t, appAlert, removeChat, () => {});

  // dialog asked, nothing deleted yet
  expect(calls.length).toBe(1);
  expect(calls[0].title).toBe('chats.delete_confirm_title');
  expect(calls[0].message).toBe('chats.delete_confirm_body');
  expect(deleted).toBe(0);

  const [cancel, confirm] = calls[0].buttons;
  expect(cancel.style).toBe('cancel');
  expect(confirm.style).toBe('destructive');

  // cancelling never deletes
  cancel.onPress?.();
  expect(deleted).toBe(0);

  // only the destructive press deletes
  confirm.onPress?.();
  await Promise.resolve();
  expect(deleted).toBe(1);
});

test('delete failure calls onError', async () => {
  let errored = 0;
  const appAlert = () => {};
  const removeChat = async () => { throw new Error('nope'); };
  let confirmBtn: DialogButton | undefined;
  const capture = (_t: string, _m?: string, buttons?: DialogButton[]) => { confirmBtn = buttons?.[1]; };

  confirmChatDelete('chat-1', t, capture, removeChat, () => { errored++; });
  confirmBtn!.onPress?.();
  await new Promise((r) => setTimeout(r, 0));
  expect(errored).toBe(1);
});
