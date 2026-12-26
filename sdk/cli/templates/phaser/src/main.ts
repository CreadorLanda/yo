import { zwo } from '@zwosocial/games';
import Phaser from 'phaser';
import { Beads } from './beads';
import { hush, wake } from './sound';

// The app says who is playing, in which colours and in which language. Everything comes after that.
await zwo.ready();

const say = zwo.pt
  ? {
      hint: 'Corta os fios bem em cima.',
      best: 'O teu melhor até hoje',
      was: (n: string) => `O teu melhor: ${n}`,
      theirs: (who: string, n: string) => `${who} fez ${n}`,
      over: (who: string, n: string) => `Passaste ${who}, que fez ${n}`,
      points: (n: string) => `${n} pontos`,
      again: 'Outra vez',
      send: 'Enviar',
      sent: 'Enviado',
    }
  : {
      hint: 'Cut the strings high up.',
      best: 'Your best so far',
      was: (n: string) => `Your best: ${n}`,
      theirs: (who: string, n: string) => `${who} got ${n}`,
      over: (who: string, n: string) => `You beat ${who}, who got ${n}`,
      points: (n: string) => `${n} points`,
      again: 'Again',
      send: 'Send',
      sent: 'Sent',
    };
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const [points, hint, total, how] = ['points', 'hint', 'total', 'how'].map((id) => byId(id));
const [again, send] = [byId<HTMLButtonElement>('again'), byId<HTMLButtonElement>('send')];
const number = (n: number) => n.toLocaleString(zwo.pt ? 'pt-PT' : 'en-GB');

// Somebody may have opened the game from a friend's card. What it says was written on another phone: look before using it.
const theirs = Number((zwo.start?.data as { points?: number } | undefined)?.points) || 0;
const friend = zwo.start?.from ?? (zwo.pt ? 'Alguém' : 'Somebody');
let best = zwo.storage.get('best', 0);
let mine = 0;

// The canvas has a point for each one of the screen, and Phaser is told to draw everything that much bigger.
const sharp = Math.min(devicePixelRatio, 2);
const game = new Phaser.Game({
  type: Phaser.WEBGL,
  canvas: document.querySelector('canvas')!,
  banner: false,
  audio: { noAudio: true },
  transparent: true,
  scale: { mode: Phaser.Scale.NONE, width: innerWidth * sharp, height: innerHeight * sharp, zoom: 1 / sharp },
  physics: { default: 'arcade' },
});
addEventListener('resize', () => game.scale.resize(innerWidth * sharp, innerHeight * sharp));

// What happens in the scene comes out of it as events, and the words are the page's.
game.events.on('begin', () => {
  document.body.className = 'wait';
  points.textContent = '0';
  hint.textContent = theirs ? `${say.theirs(friend, number(theirs))}. ${say.hint}` : say.hint;
});
game.events.on('serve', () => (document.body.className = 'play'));
game.events.on('points', (now: number) => (points.textContent = number((mine = now))));
game.events.on('end', async () => {
  const record = mine > best;
  zwo.haptic(record ? 'win' : 'firm');
  total.textContent = number(mine);
  how.textContent = theirs
    ? (mine > theirs ? say.over : say.theirs)(friend, number(theirs))
    : record
      ? say.best
      : best
        ? say.was(number(best))
        : say.hint;
  send.textContent = say.send;
  send.disabled = false;
  document.body.className = 'end';
  if (record) zwo.storage.set('best', (best = mine));
  await zwo.leaderboard.submit({ score: mine });
});
game.scene.add('beads', Beads, true);

again.textContent = say.again;
again.onclick = () => {
  mine = 0;
  game.scene.start('beads');
};
send.hidden = !zwo.can('share');
send.onclick = async () => {
  send.disabled = true;
  // The app shows the card first, and the person decides whether it goes.
  const sent = await zwo.share({ title: document.title, text: say.points(number(mine)), data: { points: mine } });
  if (sent) send.textContent = say.sent;
  else send.disabled = false;
};

addEventListener('pointerdown', wake);
addEventListener('pointerup', wake);
// Nobody is looking while a call rings, or while the app is behind another.
zwo.on('pause', () => (game.loop.sleep(), hush()));
zwo.on('resume', () => (game.loop.wake(), wake()));
