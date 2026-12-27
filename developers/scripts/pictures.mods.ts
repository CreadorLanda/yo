import type { Lang } from './blocks';
import type { Phone } from './pictures';

/** A picture of a mod that a page wrote: who is there, and what is done before it is taken. */
export type Shot = {
  name: string;
  page: string;
  project: string;
  people?: readonly string[];
  /** Whose phone it is. The first of the people, if not said. */
  me?: string;
  chat?: string;
  messages?: Record<Lang, readonly (readonly [from: string, text: string])[]>;
  /** What the chat did together before. */
  shared?: readonly { n: string; a: string; x?: unknown[]; by: string }[];
  size?: [number, number];
  clip?: { x: number; y: number; width: number; height: number };
  does: (phone: Phone) => Promise<void>;
};

/** What each language calls the same thing. */
const said = (phone: Phone, words: Record<Lang, string>): string => words[phone.lang];

export const MODS: readonly Shot[] = [
  {
    name: 'invite',
    page: 'creations/mods/message',
    project: 'invite',
    me: 'Kiala',
    size: [360, 400],
    messages: { en: [['Kiala', 'What are we doing at the weekend?']], pt: [['Kiala', 'O que é que fazemos no fim de semana?']] },
    does: (p) => p.message('Yara', { text: '', type: 'invite', data: { what: said(p, { en: 'Funge on Saturday', pt: 'Funge no sábado' }) } }),
  },
  {
    name: 'draw',
    page: 'creations/mods/command',
    project: 'draw',
    size: [360, 400],
    messages: { en: [['Nzinga', 'So who does the dishes?'], ['Kiala', 'Not me again']], pt: [['Nzinga', 'Então quem lava a louça?'], ['Kiala', 'Eu outra vez não']] },
    async does(p) {
      await p.write(said(p, { en: 'Message', pt: 'Mensagem' }), said(p, { en: '/dr', pt: '/so' }));
      await p.wait(200);
    },
  },
  {
    name: 'split',
    page: 'creations/mods/page',
    project: 'split',
    size: [360, 640],
    messages: { en: [['Ndalu', 'That was good'], ['Yara', 'I paid. I will send you what each one owes']], pt: [['Ndalu', 'Estava muito bom'], ['Yara', 'Paguei eu. Já vos digo quanto é cada um']] },
    async does(p) {
      await p.button();
      await p.wait(400);
      await p.write(said(p, { en: 'How much it was', pt: 'Quanto foi' }), '24000');
      await p.tap('10%');
    },
  },
  {
    name: 'coming',
    page: 'creations/mods/shared',
    project: 'coming',
    size: [360, 420],
    messages: { en: [['Kiala', 'What are we doing at the weekend?']], pt: [['Kiala', 'O que é que fazemos no fim de semana?']] },
    async does(p) {
      const what = said(p, { en: 'Funge on Saturday', pt: 'Funge no sábado' });
      await p.message('Kiala', { id: 'invite', text: what, type: 'invite', data: { what } });
      const answer = said(p, { en: 'answer', pt: 'responde' });
      await p.shared(['Kiala', 'Nzinga', 'Yara'].map((by) => ({ n: said(p, { en: 'coming', pt: 'vem' }), a: answer, x: ['invite', true], by })));
    },
  },
  {
    name: 'mangoes',
    page: 'creations/mods/canvas',
    project: 'mangoes',
    size: [360, 560],
    async does(p) {
      await p.button();
      await p.wait(1900);
    },
  },
];
