/** The chat that a mod works in: its messages, commands, buttons, and what everybody in it shares. */
import type { Icon } from './ui';
import { ask, log, safely, say, tell } from './runtime/app';
import { here, listen, useHere, words, type ChatNow, type Person, type Words } from './runtime/here';
import { shared } from './runtime/shared';
import { onMessage, screens, sheets } from './runtime/views';
import { jsx, type Node } from './runtime/tree';

export type { By, Shared } from './runtime/shared';
export type { Person, Words } from './runtime/here';
export { ZwoError } from './runtime/app';

export type Data = null | boolean | number | string | readonly Data[] | { readonly [key: string]: Data | undefined };

/** A chat, as a command or a button gets it. */
export type Chat = {
  readonly id: string;
  readonly kind: 'direct' | 'group';
  /** Known with the permission `chat.context`. */
  readonly name: string | null;
  /** Everybody in it, whoever uses this phone too. Without the permission `chat.context`, only them. */
  readonly members: readonly Person[];
  /** Whoever uses this phone. Their name is known with the permission `profile.basic`. */
  readonly me: Person | null;
  /** This person may write here. */
  readonly canSend: boolean;
  /**
   * Sends words, or a message of a type of yours (`messages.defineType`). It goes with
   * "via" and the name of the mod. `text` is what those who do not have the mod read.
   * It fails with a `ZwoError` when the person says no.
   */
  send(message: string | { type: string; data?: Data; text?: string }): Promise<void>;
  openScreen(render: () => Node, options?: { title?: string }): void;
  openSheet(render: () => Node, options?: { title?: string }): void;
};

const make = (read: () => ChatNow | null): Chat => ({
  get id() { return read()?.id ?? ''; },
  get kind() { return read()?.kind ?? 'direct'; },
  get name() { return read()?.name ?? null; },
  get members() { return read()?.members ?? []; },
  get me() { return here.me; },
  get canSend() { return read()?.canSend ?? false; },
  async send(message) {
    const id = read()?.id;
    if (typeof message === 'string') return ask('chat.send', id, { text: message });
    const type = types.get(message.type);
    if (!type) throw new Error(`There is no message type "${message.type}". Define it with messages.defineType first.`);
    const text = message.text ?? (type.words ? type.words(message.data as never) : undefined);
    return ask('chat.send', id, { type: message.type, data: message.data ?? null, text: text === undefined ? undefined : typeof text === 'string' ? text : text[here.look.lang] });
  },
  openScreen: (render, options = {}) => screens.open(render, options),
  openSheet: (render, options = {}) => sheets.open(render, options),
});

/** The one of an event: it stays this one, whatever opens later. */
const of = (chat: ChatNow): Chat => make(() => (here.chat?.id === chat.id ? here.chat : chat));

export type CommandOption = {
  name: string;
  about?: Words;
  type?: 'text' | 'number' | 'person' | 'choice';
  required?: boolean;
  /** For `choice`. */
  options?: readonly { value: string; label: Words }[];
};
type CommandEvent = { chat: Chat; /** What was written after the name. */ text: string; options: Record<string, string | number | Person | undefined> };
type Command = { about?: Words; options?: readonly CommandOption[]; run: (e: CommandEvent) => unknown };
const commands = new Map<string, Command>();

const buttons = new Map<string, (e: { chat: Chat }) => unknown>();
const actions = new Map<string, (e: { chat: Chat; message: Message }) => unknown>();
let transform: ((text: string, chat: Chat) => string | null | undefined | Promise<string | null | undefined>) | null = null;

/** A message, as the person who touched it gives it. */
export type Message = { id: string; text: string; from: Person; at: number; mine: boolean };

type When = 'open' | 'close';
const ears: Record<When, ((chat: Chat) => unknown)[]> = { open: [], close: [] };

/** The chat that is open now. */
export const chat: Chat & {
  commands: {
    /** `/name` in this chat. Up to 32 letters, digits, `-` and `_`. */
    register(name: string, run: (e: CommandEvent) => unknown): void;
    register(name: string, about: { about?: Words; options?: readonly CommandOption[] }, run: (e: CommandEvent) => unknown): void;
  };
  composer: {
    /** A button in the "+" of the chat. */
    addButton(button: { id?: string; icon?: Icon; label?: Words; onPress: (e: { chat: Chat }) => unknown }): void;
    /**
     * Sees what this person wrote before it is sent, and may give back other words.
     * Needs the permission `message.compose`, which people think twice about.
     */
    transform(change: (text: string, chat: Chat) => string | null | undefined | Promise<string | null | undefined>): void;
    /** Puts words where the person writes. They send them, or not. */
    insert(text: string): void;
  };
  actions: {
    /** Something to do with a message, in the menu that opens on it. */
    add(action: { id?: string; icon?: Icon; label: Words; onPress: (e: { chat: Chat; message: Message }) => unknown }): void;
  };
  words: {
    /**
     * An effect when somebody writes one of these words. The app looks for them and
     * does it: the mod is not told, because it does not read messages.
     */
    on(words: readonly string[], effect: 'confetti' | 'shake' | { rain: string }): void;
  };
  /** Something everybody in the chat has the same of. See `Shared`. */
  shared: typeof shared;
  on(when: When, run: (chat: Chat) => unknown): void;
} = Object.assign(make(() => here.chat), {
  commands: {
    register(name: string, about: { about?: Words; options?: readonly CommandOption[] } | Command['run'], run?: Command['run']) {
      const it = (typeof about === 'function' ? { run: about } : { ...about, run }) as Command;
      if (!/^[a-z0-9_-]{1,32}$/.test(name)) throw new Error(`"/${name}" cannot be a command: use a-z, 0-9, - and _.`);
      if (typeof it.run !== 'function') throw new TypeError(`"/${name}" needs a function to run.`);
      commands.set(name, it);
      say({ t: 'has', what: 'command', id: name, info: { about: words(it.about), options: (it.options ?? []).map((o) => ({ ...o, about: words(o.about), options: o.options?.map((c) => ({ value: c.value, label: words(c.label) })) })) } });
    },
  },
  composer: {
    addButton({ id, icon, label, onPress }: { id?: string; icon?: Icon; label?: Words; onPress: (e: { chat: Chat }) => unknown }) {
      const name = id ?? `button-${buttons.size + 1}`;
      buttons.set(name, onPress);
      say({ t: 'has', what: 'button', id: name, info: { icon, label: words(label) } });
    },
    transform(change: NonNullable<typeof transform>) {
      transform = change;
      say({ t: 'has', what: 'transform', id: 'transform', info: null });
    },
    insert: (text: string) => tell('insert', String(text)),
  },
  actions: {
    add({ id, icon, label, onPress }: { id?: string; icon?: Icon; label: Words; onPress: (e: { chat: Chat; message: Message }) => unknown }) {
      const name = id ?? `action-${actions.size + 1}`;
      actions.set(name, onPress);
      say({ t: 'has', what: 'action', id: name, info: { icon, label: words(label) } });
    },
  },
  words: {
    on: (list: readonly string[], effect: unknown) => say({ t: 'has', what: 'words', id: list.join('|'), info: { words: list.map(String), effect } }),
  },
  shared,
  on: (when: When, run: (chat: Chat) => unknown) => void ears[when].push(run),
}) as never;

// `Object.assign` reads the getters once, and what is open changes.
for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(make(() => here.chat)))) Object.defineProperty(chat, k, d);

/** The same as `chat`, for a component: it is drawn again when somebody comes, goes or changes name. */
export function useChat(): Chat {
  useHere();
  return chat;
}

export type MessageOf<D> = {
  id: string;
  data: D;
  from: Person;
  mine: boolean;
  /** When it was sent, in milliseconds. */
  at: number;
};
type Type = {
  render: (message: MessageOf<never>) => Node;
  words?: (data: never) => Words;
  onReceive?: (message: MessageOf<never>) => unknown;
};
const types = new Map<string, Type>();

export const messages = {
  /** A type of message of your own: how it is drawn in the chat, and what happens when it comes. */
  defineType<D extends Data = Data>(name: string, type: {
    render: (message: MessageOf<D>) => Node;
    /** What those who do not have the mod read, and what the list of chats and the notification say. */
    words?: (data: D) => Words;
    /** Once on each phone, when it arrives and the chat is open. The place for an effect. */
    onReceive?: (message: MessageOf<D>) => unknown;
  }): void {
    if (!/^[a-z0-9_-]{1,32}$/.test(name)) throw new Error(`"${name}" cannot be a type of message: use a-z, 0-9, - and _.`);
    types.set(name, type as unknown as Type);
    say({ t: 'has', what: 'type', id: name, info: null });
  },
};

onMessage((m) => {
  const { type, ...message } = m as { type: string } & MessageOf<never>;
  const it = types.get(type);
  if (it) return jsx((() => it.render(message)) as never, null);
  log('warn', `A message of type "${type}" came, and this version of the mod does not have that type.`);
  return null;
});

/** What the app tells of what happened in the chat. @internal */
export const heard: Record<string, (e: never) => unknown> = {
  command: ({ name, chat: c, text, options }: { name: string; chat: ChatNow; text: string; options: CommandEvent['options'] }) => commands.get(name)?.run({ chat: of(c), text, options }),
  button: ({ id, chat: c }: { id: string; chat: ChatNow }) => buttons.get(id)?.({ chat: of(c) }),
  action: ({ id, chat: c, message }: { id: string; chat: ChatNow; message: Message }) => actions.get(id)?.({ chat: of(c), message }),
  receive: ({ type, message }: { type: string; message: MessageOf<never> }) => types.get(type)?.onReceive?.(message),
  async compose({ id, chat: c, text }: { id: number; chat: ChatNow; text: string }) {
    let got: string | null | undefined;
    try {
      got = await transform?.(text, of(c));
    } catch (e) {
      log('error', e);
    }
    tell('composed', id, typeof got === 'string' ? got : null);
  },
};
/** @internal */
export function moved(was: ChatNow | null, now: ChatNow | null): void {
  if (was && was.id !== now?.id) for (const f of ears.close) safely(() => f(of(was)));
  if (now && was?.id !== now.id) for (const f of ears.open) safely(() => f(of(now)));
}
/** @internal */
export { listen };
