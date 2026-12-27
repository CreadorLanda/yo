import { useSyncExternalStore } from 'react';

import { t } from '@/i18n';

/**
 * App dialogs, callable from anywhere.
 *
 * Deliberately imperative and Alert-shaped. The alternative — a piece of
 * state and a mounted component in every screen that needs to ask something
 * — meant sixty call sites would each grow their own plumbing, and the
 * screens that already had it did it four different ways.
 *
 * The signature matches Alert.alert on purpose, so replacing one with the
 * other is a rename rather than a rewrite, and nobody has to remember two
 * shapes.
 */

export type DialogButton = {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
  /** The option in force now, in a list of options: it gets the check mark. */
  selected?: boolean;
};

export type DialogRequest = {
  id: number;
  title: string;
  message?: string;
  buttons: DialogButton[];
  /** Present when the dialog asks for text rather than only a choice. */
  input?: {
    placeholder?: string;
    initialValue?: string;
    secure?: boolean;
    multiline?: boolean;
    keyboard?: 'default' | 'number-pad';
    /** Called with the typed value; return false to keep the dialog open. */
    onSubmit: (value: string) => boolean | Promise<boolean>;
    submitLabel?: string;
  };
};

let current: DialogRequest | null = null;
let queue: DialogRequest[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function push(req: Omit<DialogRequest, 'id'>) {
  const withId = { ...req, id: nextId++ };
  // One at a time. Two dialogs stacked on top of each other is how people
  // dismiss the second without ever reading the first.
  if (current) queue.push(withId);
  else current = withId;
  emit();
}

/**
 * Close the open dialog and show whatever was waiting behind it. With an id,
 * only if it is that one still: an answer that took a while must not close
 * the dialog that came after.
 */
export function dismissDialog(id?: number): void {
  if (id != null && current?.id !== id) return;
  current = queue.shift() ?? null;
  emit();
}

/** The way out, and the things that can be done. */
export function dialogParts(buttons: DialogButton[]): { actions: DialogButton[]; cancel?: DialogButton } {
  const cancel = buttons.find((b) => b.style === 'cancel');
  return { actions: buttons.filter((b) => b !== cancel), cancel };
}

/** Two or more things to do are a list of choices; one is a question. */
export function dialogShape(d: Pick<DialogRequest, 'buttons' | 'input'>): 'prompt' | 'choices' | 'question' {
  if (d.input) return 'prompt';
  return dialogParts(d.buttons).actions.length > 1 ? 'choices' : 'question';
}

/** Whether both labels fit on one line in `room` pixels each (16 semibold). */
export function fitsSideBySide(labels: string[], room: number): boolean {
  return labels.every((l) => l.length * 8.6 <= room);
}

/**
 * Why a prompt refused what was typed. Callers say it with `appAlert` before
 * returning false, and that notice would wait behind the open prompt, unseen
 * until the person gave up on it. Taken from the queue, to be shown under the
 * field.
 */
export function takeRefusal(promptId: number): string | null {
  const i = queue.findIndex((d) => d.id > promptId && !d.input && d.buttons.length === 1 && !d.buttons[0].onPress);
  if (i < 0) return null;
  const [notice] = queue.splice(i, 1);
  return notice.message || notice.title;
}

/**
 * Alert-compatible. `appAlert(title)`, `appAlert(title, message)`, or with
 * buttons exactly as Alert.alert takes them.
 */
export function appAlert(title: string, message?: string, buttons?: DialogButton[]): void {
  push({
    title,
    message,
    buttons: buttons?.length ? buttons : [{ text: t('common.ok'), style: 'cancel' }],
  });
}

/**
 * Ask for a line of text.
 *
 * Replaces Alert.prompt, which only ever worked on iOS — every Android user
 * hit a dialog that could not take the input it was asking for.
 */
export function appPrompt(
  title: string,
  opts: {
    message?: string;
    placeholder?: string;
    initialValue?: string;
    secure?: boolean;
    multiline?: boolean;
    keyboard?: 'default' | 'number-pad';
    submitLabel?: string;
    cancelLabel?: string;
    /** Closed without an answer: the way out, the back button, a tap outside. */
    onCancel?: () => void;
    extraButton?: DialogButton;
    onSubmit: (value: string) => boolean | Promise<boolean>;
  },
): void {
  const buttons: DialogButton[] = [{ text: opts.cancelLabel ?? t('common.cancel'), style: 'cancel', onPress: opts.onCancel }];
  if (opts.extraButton) buttons.push(opts.extraButton);
  push({
    title,
    message: opts.message,
    buttons,
    input: {
      placeholder: opts.placeholder,
      initialValue: opts.initialValue,
      secure: opts.secure,
      multiline: opts.multiline,
      keyboard: opts.keyboard,
      onSubmit: opts.onSubmit,
      submitLabel: opts.submitLabel,
    },
  });
}

/** The dialog on screen now. */
export const openDialog = (): DialogRequest | null => current;

export function useDialog(): DialogRequest | null {
  return useSyncExternalStore(subscribe, openDialog, openDialog);
}

/** Drop everything pending — used on sign-out so nothing survives the account. */
export function resetDialogs(): void {
  current = null;
  queue = [];
  emit();
}
