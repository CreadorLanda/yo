import type { Both } from './piece.ts';

/** What the pieces of the kit give, by the name that it has in a world, and what people read: of one of them, and of more. */
const KIT: Record<string, { one: Both; many: Both }> = {
  moedas: { one: { pt: 'moeda', en: 'coin' }, many: { pt: 'moedas', en: 'coins' } },
  joias: { one: { pt: 'joia', en: 'gem' }, many: { pt: 'joias', en: 'gems' } },
  estrelas: { one: { pt: 'estrela', en: 'star' }, many: { pt: 'estrelas', en: 'stars' } },
  chaves: { one: { pt: 'chave', en: 'key' }, many: { pt: 'chaves', en: 'keys' } },
  vidas: { one: { pt: 'vida', en: 'life' }, many: { pt: 'vidas', en: 'lives' } },
};
/** What something that is counted is called, when nobody said it: known for what the kit gives. */
export const countWords = (name: string): Both | undefined => (Object.prototype.hasOwnProperty.call(KIT, name) ? KIT[name].many : undefined);
/** So many of it. What has only one word, for many of them, is said with the number after it when there is one. */
export function countOfWords(n: number, name: string, given: Both | undefined, pt: boolean): string {
  const lang = pt ? 'pt' : 'en';
  const own = given ?? countWords(name) ?? { pt: name, en: name };
  if (n !== 1) return `${n} ${own[lang]}`;
  return !given && countWords(name) ? `1 ${KIT[name].one[lang]}` : `${own[lang]}: 1`;
}
