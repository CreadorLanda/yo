import type { Lang } from '../src/types.ts';

/** What stopped something, in plain words, and what to do instead. */
export type Told = { text: string; todo?: string };

const hostIn = (what: string | undefined): string => {
  try {
    return what ? new URL(what).host || what : '';
  } catch {
    return what ?? '';
  }
};

type Teller = (what: string) => { pt: Told; en: Told };

/** By the rule of the page that stopped it (server/internal/modules/webgames/closed). */
const RULES: Record<string, Teller> = {
  'connect-src': (what) => ({
    pt: { text: `O jogo quis falar com ${what}, e a página de um jogo não tem rede.`, todo: `Se precisas mesmo, junta "network" às permissões e "${what}" a network, no manifesto. Quem joga fica a saber.` },
    en: { text: `The game wanted to talk to ${what}, and the page of a game has no network.`, todo: `If you really need it, add "network" to the permissions and "${what}" to network, in the manifest. Whoever plays is told.` },
  }),
  'script-src': (what) =>
    what === 'eval'
      ? {
          pt: { text: 'O jogo quis correr um texto como se fosse código (eval).', todo: 'Um jogo só corre o que vem no pacote. Escreve esse código num ficheiro.' },
          en: { text: 'The game wanted to run a text as if it were code (eval).', todo: 'A game only runs what is in its package. Write that code in a file.' },
        }
      : what === 'inline'
        ? {
            pt: { text: 'Há código escrito dentro da página, e só corre o que está em ficheiros.', todo: 'Passa-o para um ficheiro .js do pacote e chama-o com <script src>.' },
            en: { text: 'There is code written inside the page, and only what is in files runs.', todo: 'Move it to a .js file of the package and call it with <script src>.' },
          }
        : {
            pt: { text: `O jogo quis ir buscar um programa a ${what}.`, todo: 'Um jogo só corre o que vem no pacote: guarda esse ficheiro no projeto e chama-o de lá.' },
            en: { text: `The game wanted to fetch a program from ${what}.`, todo: 'A game only runs what is in its package: keep that file in the project and call it from there.' },
          },
  'frame-src': () => ({
    pt: { text: 'O jogo quis abrir outra página dentro da sua.', todo: 'Não pode. O que lá ias mostrar tem de ser desenhado pelo jogo.' },
    en: { text: 'The game wanted to open another page inside its own.', todo: 'It cannot. What you wanted to show there has to be drawn by the game.' },
  }),
  missing: (what) => ({
    pt: { text: `O ficheiro ${what} não está no pacote.`, todo: 'Vê o nome, também as maiúsculas: no servidor "Nave.png" e "nave.png" são dois ficheiros.' },
    en: { text: `The file ${what} is not in the package.`, todo: 'Look at its name, capitals too: on the server "Ship.png" and "ship.png" are two files.' },
  }),
  box: (what) => ({
    pt: { text: `"${what}" não coube: um jogo guarda até 64 KB e 64 coisas.`, todo: 'Guarda menos, ou apaga o que já não serve com zwo.storage.remove().' },
    en: { text: `"${what}" did not fit: a game keeps up to 64 KB and 64 things.`, todo: 'Keep less, or take out what is no longer of use with zwo.storage.remove().' },
  }),
  shouts: () => ({
    pt: { text: 'O jogo fala depressa demais, e a app deixou de ouvir parte do que diz.', todo: 'Cabem 120 mensagens de uma vez e 40 por segundo. Junta várias numa só. As das salas contam à parte.' },
    en: { text: 'The game talks too fast, and the app stopped hearing part of what it says.', todo: 'There is room for 120 messages at once and 40 a second. Put several in one. Those of rooms are counted apart.' },
  }),
};
for (const [rule, like] of Object.entries({ 'script-src-elem': 'script-src', 'script-src-attr': 'script-src', 'default-src': 'connect-src', 'child-src': 'frame-src' })) RULES[rule] = RULES[like];
for (const [rule, pt, en] of [
  ['img-src', 'uma imagem', 'a picture'],
  ['media-src', 'um som', 'a sound'],
  ['font-src', 'uma letra', 'a typeface'],
  ['style-src', 'estilos', 'styles'],
  ['style-src-elem', 'estilos', 'styles'],
  ['worker-src', 'um worker', 'a worker'],
])
  RULES[rule] = (what) => ({
    pt: { text: `O jogo quis ir buscar ${pt} a ${what}.`, todo: 'Só chega ao que vem no pacote: guarda esse ficheiro no projeto.' },
    en: { text: `The game wanted to fetch ${en} from ${what}.`, todo: 'It only reaches what is in its package: keep that file in the project.' },
  });

/** Errors that a browser words in its own way, and that here have one cause. */
const ERRORS: readonly [RegExp, { pt: Told; en: Told }][] = [
  [
    /(localStorage|sessionStorage|indexedDB|cookie|caches|CacheStorage|IDBFactory).*(sandboxed|denied|insecure|not allowed)|(sandboxed|denied|insecure).*(localStorage|sessionStorage|indexedDB|cookie)/i,
    {
      pt: { text: 'A página de um jogo não tem onde guardar: nem localStorage, nem IndexedDB, nem cookies.', todo: 'Guarda com zwo.storage.set() e lê com zwo.storage.get(). Assim também passa para outro telemóvel.' },
      en: { text: 'The page of a game has nowhere to keep things: no localStorage, no IndexedDB, no cookies.', todo: 'Keep them with zwo.storage.set() and read them with zwo.storage.get(). That way they also reach another phone.' },
    },
  ],
  [
    /A game cannot do this in Zwo/,
    {
      pt: { text: 'Há coisas que uma página de um jogo não pode fazer, como document.write ou setHTMLUnsafe.', todo: 'Cria os elementos com document.createElement, ou muda innerHTML.' },
      en: { text: 'There are things that the page of a game cannot do, such as document.write or setHTMLUnsafe.', todo: 'Make the elements with document.createElement, or change innerHTML.' },
    },
  ],
  [
    /(RTCPeerConnection|RTCDataChannel|WebTransport) is not/,
    {
      pt: { text: 'Um jogo não fala diretamente com outros telemóveis.', todo: 'Joga-se com outras pessoas com zwo.rooms.join(): a app leva e traz as jogadas.' },
      en: { text: 'A game does not talk to other phones directly.', todo: 'To play with other people there is zwo.rooms.join(): the app carries the moves.' },
    },
  ],
  [
    /(unsafe-eval|code generation from strings)/i,
    {
      pt: { text: 'O jogo quis correr um texto como se fosse código (eval).', todo: 'Um jogo só corre o que vem no pacote. Escreve esse código num ficheiro.' },
      en: { text: 'The game wanted to run a text as if it were code (eval).', todo: 'A game only runs what is in its package. Write that code in a file.' },
    },
  ],
];

export function explain({ about, what, text }: { about?: string; what?: string; text: string }, lang: Lang): Told | null {
  const rule = about && RULES[about];
  if (rule) return rule(about === 'missing' || about === 'box' ? (what?.split('/').pop() ?? text) : hostIn(what) || text)[lang];
  return ERRORS.find(([is]) => is.test(text))?.[1][lang] ?? null;
}
