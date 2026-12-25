import { parseInvocation, type ChatCommand, type CommandValues } from '@/data/bot-commands';
import type { Offering } from '@/data/mods/crew';

/**
 * The commands of the mods, as the ones of the bots are written, so that both are in
 * the same list. Picking one of a mod runs it on this phone: the chat is not told. Pure.
 */
const TYPES = { text: 'string', number: 'number', person: 'user', choice: 'choice' } as const;

export const modCommands = (mods: readonly Offering[], lang: 'pt' | 'en'): ChatCommand[] =>
  mods.flatMap(({ id, name, icon, offers }) =>
    offers.commands.map(
      (c): ChatCommand => ({
        name: c.id,
        description: c.about?.en ?? name,
        description_pt: c.about?.pt ?? name,
        options: c.options.map((o) => ({
          name: o.name,
          description: o.about?.en ?? '',
          description_pt: o.about?.pt ?? '',
          type: TYPES[o.type],
          required: o.required,
          ...(o.type === 'choice' ? { choices: o.options.map((v) => ({ name: v.label[lang], value: v.value })) } : {}),
        })),
        bot: { id: `mod:${id}`, username: name, display_name: name, ...(icon ? { avatar_url: icon } : {}) },
        mod: id,
      }),
    ),
  );

/** What the person filled in, as the mod is given it: whoever was picked as `{ userId }`. */
export function modValues(command: ChatCommand, values: CommandValues, members: readonly { id: string; username: string }[]): Record<string, unknown> {
  return Object.fromEntries(
    command.options.flatMap((o): [string, unknown][] => {
      const v = values[o.name];
      if (v === undefined || v === '') return [];
      if (o.type === 'number') return Number.isFinite(Number(v)) ? [[o.name, Number(v)]] : [];
      if (o.type !== 'user') return [[o.name, String(v)]];
      const username = String(v).replace(/^@/, '').toLowerCase();
      const member = members.find((m) => m.username.toLowerCase() === username);
      return member ? [[o.name, { userId: member.id }]] : [];
    }),
  );
}

/** `/dice 20`, written whole. A bot with the same command comes first: that is a message, and everybody may expect it. */
export function writtenCommand(text: string, commands: readonly ChatCommand[]): { command: ChatCommand; words: string; values: CommandValues } | null {
  const said = parseInvocation(text);
  if (!said || said.bot) return null;
  const all = commands.filter((c) => c.name === said.name);
  const command = all.length && all.every((c) => c.mod) ? all[0] : undefined;
  return command ? { command, words: text.trim().replace(/^\/\S+\s*/, ''), values: said.options } : null;
}
