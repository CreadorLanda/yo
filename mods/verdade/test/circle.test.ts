import { expect, test } from 'bun:test';
import { group, type Phone } from '@zwosocial/mod/testing';

const MAIN = `${import.meta.dir}/../src/main.tsx`;
const open = async (people = ['Yara', 'Kiala', 'Nzinga'], lang: 'pt' | 'en' = 'pt') => {
  const g = await group(MAIN, people, { lang });
  g.phones[0].command('verdade');
  await g.settle();
  return g;
};
/** Everybody sits down, and somebody spins. */
const full = async (people?: string[], lang?: 'pt' | 'en') => {
  const g = await open(people, lang);
  for (const p of g.phones.slice(1)) {
    p.command('verdade');
    await g.settle();
  }
  g.phones[0].page().press(lang === 'en' ? 'Spin' : 'Rodar');
  await g.settle();
  const who = g.phones.find((p) => p.page().has('Verdade') || p.page().has('Truth'))!;
  return { ...g, who, others: g.phones.filter((p) => p !== who) };
};

test('whoever opens it sits down, and the chat is told once', async () => {
  const { phones, settle } = await open();
  const [yara, kiala] = phones;
  expect(yara.sent).toEqual([{ type: 'circle', data: null, text: 'Abri uma roda de Verdade ou Consequência. Anda daí.', from: 'Yara' }]);
  expect(yara.page().text()).toContain('Falta mais uma pessoa');
  expect(() => yara.page().press('Rodar')).toThrow('cannot be pressed');

  const invitation = kiala.message(yara.sent[0]);
  expect(invitation.text()).toContain('À espera de mais gente');
  invitation.press('Entrar');
  await settle();
  expect(invitation.text()).toContain('2 na roda');
  expect(kiala.sent).toEqual([]);
  expect(yara.page().text()).toContain('Kiala');
  yara.command('verdade');
  await settle();
  expect(yara.sent).toHaveLength(1);
});

test('the bottle picks the same one on every phone, and only they choose', async () => {
  const { phones, who, others } = await full();
  expect(who.page().text()).toContain('Calhou-te a ti');
  for (const p of others) {
    expect(p.page().text()).toContain(`Calhou a ${who.name}`);
    expect(p.page().has('Verdade')).toBe(false);
  }
  expect(phones.flatMap((p) => p.logs)).toEqual([]);
});

test('the card is the same for everybody, and doing it is a point', async () => {
  const { phones, settle, who, others } = await full();
  who.page().press('Consequência');
  await settle();
  const card = who.page().text().split('\n').at(-1)!;
  expect(card.length).toBeGreaterThan(10);
  for (const p of others) expect(p.page().text()).toContain(card);
  who.page().press('Já fiz');
  await settle();
  for (const p of others) expect(p.page().text()).toContain(`${who.name} · 1`);
  others[0].page().press('Palmas');
  await settle();
  expect(who.page().has('1')).toBe(true);
  // The next one is somebody else.
  others[0].page().press('Rodar');
  await settle();
  expect(who.page().text()).not.toContain('Calhou-te a ti');
  expect(phones.flatMap((p) => p.logs)).toEqual([]);
});

test('whoever spun may ask something of their own, and nobody else', async () => {
  const people = ['Yara', 'Kiala'];
  // With two it is one or the other, so it is spun until it is not the one who spins.
  for (let i = 0; i < 20; i++) {
    const { phones: [yara, kiala], settle, who } = await full(people);
    if (who === yara) continue;
    kiala.page().press('Verdade');
    await settle();
    expect(kiala.page().has('Trocar por uma minha')).toBe(false);
    yara.page().press('Trocar por uma minha');
    await settle();
    yara.page().write('O que queres perguntar ou pedir', 'Quem comeu o último pastel?');
    yara.page().press('Pôr na mesa');
    await settle();
    expect(kiala.page().text()).toContain('Quem comeu o último pastel?');
    expect(kiala.page().text()).toContain('de Yara');
    expect(yara.did).toContainEqual({ what: 'close' });
    return;
  }
  throw new Error('It always picked whoever spun.');
});

test('when whoever it was up to leaves, the others go on', async () => {
  const { settle, who, others } = await full();
  who.page().press('Sair da roda');
  await settle();
  expect(others[0].page().text()).not.toContain(`${who.name}\n`);
  others[0].page().press('Rodar');
  await settle();
  expect(others.some((p) => p.page().has('Verdade'))).toBe(true);
});

test('the deck speaks the language of each one', async () => {
  const { who, settle } = await full(['Yara', 'Kiala', 'Nzinga'], 'en');
  who.page().press('Truth');
  await settle();
  expect(who.page().text()).toMatch(/\?/);
  expect(who.page().has('Done')).toBe(true);
});
