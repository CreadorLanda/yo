import type { Lang } from '../src/types.ts';

/**
 * What the Studio has to say of a game in its own words. What the closed page
 * stops is said by the page itself (webgames/closed/probe.js), here and on a
 * phone; this is what only shows from outside.
 */
export type Told = { text: string; todo?: string };
export type About = 'missing' | 'box' | 'shouts';

const TOLD: Record<About, (what: string, near?: string) => Record<Lang, Told>> = {
  missing: (what, near) => ({
    pt: {
      text: `O ficheiro ${what} não está no pacote.`,
      todo: near
        ? `Há "${near}". No servidor as maiúsculas e as pastas contam: "Nave.png" e "nave.png" são dois ficheiros.`
        : 'Vê o nome e a pasta. O que não está no pacote não existe para o jogo.',
    },
    en: {
      text: `The file ${what} is not in the package.`,
      todo: near
        ? `There is "${near}". On the server capitals and folders count: "Ship.png" and "ship.png" are two files.`
        : 'Look at its name and its folder. What is not in the package does not exist for the game.',
    },
  }),
  box: (what) => ({
    pt: {
      text: `"${what}" não coube: um jogo guarda até 64 KB e 64 coisas.`,
      todo: 'Guarda menos, ou tira o que já não serve com zwo.storage.remove().',
    },
    en: {
      text: `"${what}" did not fit: a game keeps up to 64 KB and 64 things.`,
      todo: 'Keep less, or take out what is no longer of use with zwo.storage.remove().',
    },
  }),
  shouts: () => ({
    pt: {
      text: 'O jogo fala depressa demais, e a app deixou de ouvir parte do que diz.',
      todo: 'Cabem 120 mensagens de uma vez e 40 por segundo. Junta várias numa só. As das salas contam à parte.',
    },
    en: {
      text: 'The game talks too fast, and the app stopped hearing part of what it says.',
      todo: 'There is room for 120 messages at once and 40 a second. Put several in one. Those of rooms are counted apart.',
    },
  }),
};

/** Errors that a browser words in its own way, and that here have one cause. */
const ERRORS: readonly [RegExp, Record<Lang, Told>][] = [
  [
    /A game cannot do this in Zwo/,
    {
      pt: {
        text: 'Há coisas que a página de um jogo não pode fazer, como document.write ou setHTMLUnsafe.',
        todo: 'Cria os elementos com document.createElement, ou muda innerHTML.',
      },
      en: {
        text: 'There are things that the page of a game cannot do, such as document.write or setHTMLUnsafe.',
        todo: 'Make the elements with document.createElement, or change innerHTML.',
      },
    },
  ],
  [
    /(RTCPeerConnection|RTCDataChannel|WebTransport) is not/,
    {
      pt: {
        text: 'Um jogo não fala diretamente com outros telemóveis.',
        todo: 'Joga-se com outras pessoas com zwo.rooms.join(): a app leva e traz as jogadas.',
      },
      en: {
        text: 'A game does not talk to other phones directly.',
        todo: 'To play with other people there is zwo.rooms.join(): the app carries the moves.',
      },
    },
  ],
];

export function explain({ about, what, near, text }: { about?: About; what?: string; near?: string; text: string }, lang: Lang): Told | null {
  if (about) return TOLD[about](what ?? '', near)[lang];
  return ERRORS.find(([is]) => is.test(text))?.[1][lang] ?? null;
}
