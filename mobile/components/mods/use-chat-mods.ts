import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { Flying } from '@/components/mods/effects';
import type { ChatCommand, CommandValues } from '@/data/bot-commands';
import { modCommands, modValues, writtenCommand } from '@/data/mods/commands';
import { composed, composes, heardMessage, leaveHere, modHere, modOffering, runAction, runCommand, setHere, useMods, type Here, type Offering } from '@/data/mods/crew';
import type { ModRef } from '@/data/mods/message';
import { getLocale } from '@/i18n';

const NONE: readonly Offering[] = [];
type Heard = Parameters<typeof heardMessage>[0];

/**
 * The mods in the chat that is open. It tells them where they are, and gives the page
 * what they offer: commands, actions on a message, an effect that is to be drawn.
 * `on` is false where no mod may be: a locked chat, one that is blocked.
 */
export function useChatMods({ on, chat, people, send, insert, shake }: {
  on: boolean;
  chat: Pick<Here, 'id' | 'kind' | 'name' | 'canSend'> | null;
  people: Here['people'];
  send: (text: string, ref: ModRef) => void;
  insert: (words: string) => void;
  shake: () => void;
}) {
  const all = useMods();
  const mods = on ? all : NONE;
  const [effect, setEffect] = useState<{ it: Flying; key: number; by?: string } | null>(null);
  const did = useRef({ send, insert, shake });
  did.current = { send, insert, shake };

  // What is new in it is what the mods are told, and not each time that the page is drawn.
  const said = on && chat ? JSON.stringify({ ...chat, people }) : null;
  const focused = useIsFocused();
  useEffect(() => {
    if (!said) return;
    const now = JSON.parse(said) as Omit<Here, 'send' | 'insert' | 'effect'>;
    // Another chat may be open over this one. Once it closes, they are here again.
    if (!focused && modHere()?.id !== now.id) return;
    setHere({
      ...now,
      send: (text, ref) => did.current.send(text, ref),
      insert: (words) => did.current.insert(words),
      effect(it, id) {
        if (it.name === 'shake') did.current.shake();
        else setEffect((was) => ({ it, key: (was?.key ?? 0) + 1, by: modOffering(id)?.name }));
      },
    });
  }, [said, focused]);
  const id = on ? chat?.id : undefined;
  useEffect(() => {
    if (id) return () => leaveHere(id);
  }, [id]);

  const lang = getLocale() === 'pt' ? 'pt' : 'en';
  const commands = useMemo(() => modCommands(mods, lang), [mods, lang]);
  const actions = useMemo(() => mods.flatMap((o) => o.offers.actions.map((a) => ({ ...a, mod: o.id, by: o.name }))), [mods]);
  const endEffect = useCallback(() => setEffect(null), []);
  return {
    mods,
    commands,
    actions,
    effect,
    endEffect,
    run: (command: ChatCommand, values: CommandValues, words = '') => {
      if (command.mod) void runCommand(command.mod, command.name, words, modValues(command, values, people.map((p) => ({ id: p.id, username: p.username ?? '' }))));
    },
    /** The command of a mod, if that is what was written. */
    written: (text: string, others: readonly ChatCommand[]) => (commands.length ? writtenCommand(text, [...others, ...commands]) : null),
    act: runAction,
    /** What was written, after the mods that may change it. The same words, at once, when there are none. */
    compose: on && composes() ? composed : null,
    heard: (m: Heard) => {
      if (on) heardMessage(m);
    },
  };
}
