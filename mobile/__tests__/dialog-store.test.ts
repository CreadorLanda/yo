import { afterEach, describe, expect, mock, test } from 'bun:test';

mock.module('@/i18n', () => ({ t: (key: string) => key }));

const { appAlert, appPrompt, dialogParts, dialogShape, dismissDialog, fitsSideBySide, openDialog, resetDialogs, takeRefusal } =
  await import('../data/dialog-store');

const cancel = { text: 'Cancel', style: 'cancel' as const };

afterEach(() => resetDialogs());

describe('what a dialog looks like', () => {
  test('one thing to do is a question, more are choices', () => {
    expect(dialogShape({ buttons: [cancel] })).toBe('question');
    expect(dialogShape({ buttons: [cancel, { text: 'Leave', style: 'destructive' }] })).toBe('question');
    expect(dialogShape({ buttons: [{ text: 'A' }, { text: 'B' }] })).toBe('choices');
    expect(dialogShape({ buttons: [{ text: 'A' }, { text: 'B' }, cancel] })).toBe('choices');
  });

  test('the way out is found wherever the caller put it', () => {
    const parts = dialogParts([{ text: 'A' }, cancel, { text: 'B' }]);
    expect(parts.cancel).toBe(cancel);
    expect(parts.actions.map((b) => b.text)).toEqual(['A', 'B']);
  });

  test('long labels are stacked', () => {
    expect(fitsSideBySide(['Ficar', 'Sair'], 116)).toBe(true);
    expect(fitsSideBySide(['Só a partir de agora', 'Partilhar histórico'], 116)).toBe(false);
  });
});

describe('one at a time', () => {
  test('a second dialog waits for the first', () => {
    appAlert('one');
    appAlert('two');
    expect(openDialog()?.title).toBe('one');
    dismissDialog();
    expect(openDialog()?.title).toBe('two');
  });

  test('a late answer does not close the dialog that came after', () => {
    appAlert('one');
    const first = openDialog()!.id;
    appAlert('two');
    dismissDialog(first);
    dismissDialog(first);
    expect(openDialog()?.title).toBe('two');
  });
});

describe('a prompt that is refused', () => {
  test('takes the reason the caller gave, so it does not wait behind the prompt', () => {
    appPrompt('PIN', { onSubmit: () => false });
    const id = openDialog()!.id;
    appAlert('Wrong PIN', 'Two tries left');
    expect(takeRefusal(id)).toBe('Two tries left');
    dismissDialog(id);
    expect(openDialog()).toBeNull();
  });

  test('leaves alone what needs an answer', () => {
    appPrompt('PIN', { onSubmit: () => false });
    const id = openDialog()!.id;
    appAlert('Leave?', undefined, [cancel, { text: 'Leave' }]);
    expect(takeRefusal(id)).toBeNull();
    dismissDialog(id);
    expect(openDialog()?.title).toBe('Leave?');
  });
});
