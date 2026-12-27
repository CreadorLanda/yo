// Fireflies: touch where you want to fly, and be the first at the light. Alone, or with friends in a room.
const canvas = document.querySelector('canvas');
const pen = canvas.getContext('2d');
const say = document.getElementById('say');
const invite = document.getElementById('invite');
const DIAMOND = new Path2D('M0-17 13 0 0 17-13 0z');
const DOT = new Path2D('M-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0z');

async function start() {
  // The app says who is playing, in which colours and in which language. Everything comes after that.
  await zwo.ready();
  say.textContent = zwo.pt ? 'Toca onde queres ir. Chega primeiro à luz.' : 'Touch where you want to go. Be first at the light.';
  invite.textContent = zwo.pt ? 'Convidar alguém' : 'Invite somebody';
  invite.onclick = () => zwo.invite();

  // `null` when there is no room. The game goes on without one.
  const room = await zwo.rooms.join();
  const me = room ? room.me : { color: zwo.theme.main, name: '' };

  // Every light has a number. The room gives the same luck for the same name on every phone, so nobody has to say where it is.
  let number = 0;
  let light = [0.5, 0.3];
  function lit(n) {
    number = n;
    light = ['x', 'y'].map((side) => 0.15 + 0.7 * (room ? room.random(`${side} of ${n}`) : Math.random()));
  }
  lit(room ? room.get('light', 0) : 0);
  if (room) room.on('state', (key, value) => key === 'light' && lit(Number(value) || 0));

  // Places go from 0 to 1, so that they are the same on a small phone and on a large one.
  let at = [Math.random(), Math.random()];
  let to = at;
  let caught = 0;
  const point = (e) => (to = [e.clientX / innerWidth, e.clientY / innerHeight]);
  addEventListener('pointerdown', point);
  addEventListener('pointermove', (e) => e.buttons && point(e));

  function fly() {
    at = at.map((v, i) => v + (to[i] - v) * 0.07);
    // Sixty times a second is fine: only the last place travels, about twenty times a second.
    if (room) room.me.set('at', at);
    if (Math.hypot((at[0] - light[0]) * innerWidth, (at[1] - light[1]) * innerHeight) > 26) return;
    caught++;
    const most = Math.max(caught, zwo.storage.get('most', 0));
    zwo.storage.set('most', most);
    zwo.haptic('firm');
    say.textContent = zwo.pt ? `${caught}. O teu melhor: ${most}` : `${caught}. Your best: ${most}`;
    if (room) {
      room.me.set('caught', caught);
      room.set('light', number + 1);
    } else lit(number + 1);
  }

  function glow([x, y], color, size, shape, words = '') {
    pen.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, x * canvas.width, y * canvas.height);
    const halo = pen.createRadialGradient(0, 0, size * 0.1, 0, 0, size);
    // The colours are written like #FFB90F. Two more digits say how much of them is seen.
    halo.addColorStop(0, `${color}99`);
    halo.addColorStop(1, `${color}00`);
    pen.fillStyle = halo;
    pen.fillRect(-size, -size, size * 2, size * 2);
    pen.fillStyle = color;
    pen.fill(shape);
    pen.fillStyle = zwo.theme.dim;
    pen.font = `600 ${12 * zwo.letters}px system-ui, sans-serif`;
    pen.textAlign = 'center';
    pen.fillText(words, 0, size + 6);
  }

  function frame() {
    requestAnimationFrame(frame);
    // A call rings, or the app is behind another.
    if (zwo.paused) return;
    if (!me.watching) fly();
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    glow(light, zwo.theme.pop, zwo.calm ? 60 : 60 + Math.sin(performance.now() / 250) * 8, DIAMOND);
    // The others say where they are now and then, and `smooth` goes from one place to the next without steps.
    for (const player of room ? room.players : [])
      if (!player.isMe)
        glow(room.smooth(player, 'at', [0.5, 0.5]), player.color, 34, DOT, `${player.name} ${player.get('caught', '')}`);
    if (!me.watching) glow(at, me.color, 34, DOT, me.name);
    invite.hidden = !zwo.can('invite') || (room !== null && room.players.length > 1);
  }
  frame();
}
start();
