import { zwo, type Room } from '@zwosocial/games';
import { dot, type Dot } from './dot';

// What the tests of the Studio open: a touch leaves a dot, for everybody in the room, and the count is kept.
await zwo.ready();
const canvas = document.querySelector('canvas')!;
const who = document.querySelector('#who')!;
const g = canvas.getContext('2d')!;
const dots: Dot[] = [];
let mine = zwo.storage.get('dots', 0);
let room: Room | null = null;
let broken = false;

const words = () => (room ? room.players.map((p) => p.name).join(', ') : zwo.pt ? 'Sozinho' : 'Alone');
const size = () => {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
};
size();
addEventListener('resize', size);

function draw(): void {
  if (broken) throw new Error('It broke while drawing');
  g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  g.clearRect(0, 0, innerWidth, innerHeight);
  for (const it of dots) dot(g, it);
  who.textContent = `${words()} · ${mine}`;
  document.documentElement.dataset.dots = String(dots.length);
  requestAnimationFrame(draw);
}
draw();
zwo.painted();

canvas.addEventListener('pointerdown', (e) => {
  const it = { x: e.clientX / innerWidth, y: e.clientY / innerHeight, color: room?.me.color ?? zwo.theme.main };
  dots.push(it);
  zwo.storage.set('dots', ++mine);
  room?.send(it);
  room?.set('last', it);
  zwo.haptic('light');
  console.log('dot', mine, it);
});
document.querySelector('#send')!.addEventListener('click', () => void zwo.share({ title: 'Pontos', text: `${mine}`, data: { mine } }));

if (zwo.can('rooms')) {
  room = await zwo.rooms.join();
  room?.on('message', (_, it) => dots.push(it as Dot));
}

// For the tests, which ask for it by its name.
Object.assign(window, {
  game: {
    dots,
    breaks: () => (broken = true),
    hangs: () => {
      for (;;);
    },
    room: () => room,
    start: () => zwo.start,
  },
});
