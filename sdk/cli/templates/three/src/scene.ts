import './old-phones';
import { zwo } from '@zwosocial/games';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { half, middle, type River, type Thing } from './river';

const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** A piece of something, in one colour. Pieces are put together so that each thing is drawn in one go. */
function piece(shape: THREE.BufferGeometry, colour: string, x = 0, y = 0, z = 0) {
  const it = shape.toNonIndexed().translate(x, y, z);
  it.deleteAttribute('uv');
  const { r, g, b } = new THREE.Color(colour);
  const { count } = it.getAttribute('position');
  it.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return it;
}
const whole = (...pieces: THREE.BufferGeometry[]) => new THREE.Mesh(mergeGeometries(pieces), material);
/** The same luck for the same number, so that a tree is where it was when it comes back. */
const luck = (n: number) => Math.abs(Math.sin(n * 91.7) * 43758.5) % 1;
/** How high the land is, so far `out` from the water. */
function height(out: number, down: number, side: number) {
  if (out < 0) return -1.4;
  const roll = Math.sin(down / 17 + side * 2) * 0.5 + Math.sin(down / 7.3 + side) * 0.3;
  return 0.18 + Math.min(1.1, out * 0.32) + Math.max(0, out - 5) * (0.13 + 0.09 * roll);
}
/** A canoe is a box with its ends drawn in and up. */
function hull() {
  const it = new THREE.BoxGeometry(0.92, 0.42, 4.6, 2, 1, 12);
  const at = it.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const end = Math.abs(at.getZ(i)) / 2.3;
    at.setX(i, at.getX(i) * (1 - end ** 2.6 * 0.94) * (at.getY(i) < 0 ? 0.62 : 1));
    at.setY(i, at.getY(i) + end ** 3 * 0.5);
  }
  return it;
}

/** All of the picture, in the colours of now. For another theme another one is made. */
export function makeView() {
  const { main, pop, ground, ink, dark } = zwo.theme;
  const { mix } = zwo;

  /** Everything in the picture is a mix of the colours of the theme, so that it looks at home in any of them. */
  const tones = {
    sky: mix(ground, main, dark ? 0.16 : 0.42),
    far: dark ? mix(mix(ground, main, 0.34), pop, 0.12) : mix(mix(ground, main, 0.12), pop, 0.3),
    sun: dark ? mix(ink, pop, 0.2) : mix(ground, pop, 0.75),
    water: mix(ground, main, dark ? 0.24 : 0.4),
    shine: dark ? mix(ground, main, 0.5) : mix(ground, main, 0.14),
    sand: dark ? mix(mix(ground, main, 0.3), pop, 0.22) : mix(mix(ground, main, 0.22), pop, 0.5),
    grass: dark ? mix(ground, main, 0.36) : mix(ground, main, 0.62),
    hill: dark ? mix(ground, main, 0.22) : mix(ground, main, 0.8),
    leaf: dark ? mix(ground, main, 0.62) : mix(main, ink, 0.34),
    rock: dark ? mix(ground, ink, 0.34) : mix(main, ink, 0.62),
    wood: '#5B3724',
  };
  // The sky is the page itself, behind a canvas that lets it through.
  canvas.style.background = `linear-gradient(${tones.sky}, ${tones.far} 58%)`;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(tones.far, 46, 128);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  scene.add(new THREE.HemisphereLight(0xffffff, tones.hill, dark ? 1.9 : 2.3));
  const light = new THREE.DirectionalLight(tones.sun, 1.6);
  light.position.set(-6, 9, 3);
  scene.add(light);

  const sun = new THREE.Mesh(new THREE.CircleGeometry(15, 48), new THREE.MeshBasicMaterial({ color: tones.sun, fog: false }));
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: tones.water }),
  );
  scene.add(sun, water);

  // ---- the land: one sheet that goes along with the canoe, and is asked again how high it is

  const ACROSS = [-60, -34, -20, -13, -9, -7, -5.8, -5, 5, 5.8, 7, 9, 13, 20, 34, 60];
  const ROWS = 46;
  const ROW = 3.2;
  const sheet = new THREE.PlaneGeometry(1, 1, ACROSS.length - 1, ROWS - 1);
  const [spots, shades] = [sheet.getAttribute('position'), new THREE.Float32BufferAttribute(ACROSS.length * ROWS * 3, 3)];
  sheet.setAttribute('color', shades);
  const land = new THREE.Mesh(sheet, material);
  land.frustumCulled = false;
  scene.add(land);
  const [sand, grass, hill] = [tones.sand, tones.grass, tones.hill].map((c) => new THREE.Color(c));

  function layLand(from: number) {
    for (let row = 0, i = 0; row < ROWS; row++) {
      const down = (Math.floor(from / ROW) + ROWS - row - 4) * ROW;
      for (const at of ACROSS) {
        const side = Math.sign(at);
        const x = middle(down) + at + side * (half(down) - 5.6);
        const out = Math.abs(at) - 5.6;
        const y = height(out, down, side);
        spots.setXYZ(i, x, y, -down);
        const colour = out < 0.9 ? sand : out < 7 ? grass : hill;
        shades.setXYZ(i++, colour.r, colour.g, colour.b);
      }
    }
    spots.needsUpdate = shades.needsUpdate = true;
  }

  // ---- trees, from a few that are used again and again

  const TREES = 34;
  const crown = (w: number, x: number, y: number) =>
    piece(new THREE.IcosahedronGeometry(1, 1).scale(w, w * 0.34, w), tones.leaf, x, y, 0);
  const tree = mergeGeometries([
    piece(new THREE.CylinderGeometry(0.1, 0.2, 2.6, 5).rotateZ(0.12), tones.wood, 0, 1.2, 0),
    crown(1.7, -0.3, 2.6),
    crown(1.1, 0.7, 3.1),
  ]);
  const trees = new THREE.InstancedMesh(tree, material, TREES);
  trees.frustumCulled = false;
  scene.add(trees);
  const spot = new THREE.Object3D();
  function plantTrees(from: number) {
    const first = Math.floor(from / 4) - 2;
    for (let i = first; i < first + TREES; i++) {
      const [side, out] = [luck(i) < 0.5 ? -1 : 1, 2.4 + luck(i + 0.3) ** 2 * 17];
      const down = i * 4 + luck(i + 0.6) * 3;
      spot.position.set(middle(down) + side * (half(down) + out), height(out, down, side) - 0.1, -down);
      spot.rotation.y = luck(i + 0.1) * 6.3;
      spot.scale.setScalar(0.8 + luck(i + 0.9) * 0.9);
      spot.updateMatrix();
      trees.setMatrixAt(((i % TREES) + TREES) % TREES, spot.matrix);
    }
    trees.instanceMatrix.needsUpdate = true;
  }

  // ---- the canoe, and somebody in a straw hat

  const canoe = new THREE.Group();
  const stripe = [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].flatMap((z) =>
    [-1, 1].map((side) =>
      piece(new THREE.OctahedronGeometry(0.075).scale(0.4, 1, 1), pop, side * (0.46 - z * z * 0.035), 0.24, z),
    ),
  );
  canoe.add(whole(piece(hull(), tones.wood, 0, 0.16, 0), ...stripe));
  const paddler = whole(
    piece(new THREE.CylinderGeometry(0.2, 0.27, 0.72, 7), main, 0, 0.62, 0),
    piece(new THREE.IcosahedronGeometry(0.19, 1), '#4A2C20', 0, 1.14, 0),
    piece(new THREE.ConeGeometry(0.42, 0.24, 9), pop, 0, 1.32, 0),
  );
  paddler.position.z = 0.75;
  const paddle = whole(
    piece(new THREE.CylinderGeometry(0.028, 0.028, 1.7, 5), tones.wood, 0, 0, 0),
    piece(new THREE.BoxGeometry(0.2, 0.46, 0.04), pop, 0, -0.95, 0),
  );
  paddler.add(paddle);
  canoe.add(paddler);
  scene.add(canoe);

  // ---- what is on the water: rocks, gates, and rings that open and fade

  const rock = mergeGeometries([
    piece(new THREE.DodecahedronGeometry(1).scale(1, 0.8, 1.15), tones.rock, 0, 0.12, 0),
    piece(new THREE.DodecahedronGeometry(0.55), tones.rock, 0.75, 0, 0.5),
  ]);
  const pole = (x: number) => piece(new THREE.CylinderGeometry(0.07, 0.09, 2.5, 6), tones.wood, x, 0.9, 0);
  const flags = [-1, -0.5, 0, 0.5, 1].map((t) =>
    piece(new THREE.OctahedronGeometry(0.15).scale(1, 1.25, 0.3), pop, t * 1.24, 1.78 + t * t * 0.24, 0),
  );
  const gate = mergeGeometries([
    pole(-1.62),
    pole(1.62),
    piece(new THREE.BoxGeometry(3.2, 0.03, 0.03), pop, 0, 1.94, 0),
    ...flags,
  ]);
  const shown = new Map<Thing, THREE.Mesh>();
  type Ring = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  const ringShape = new THREE.RingGeometry(0.9, 1, 20).rotateX(-Math.PI / 2);
  const rings: Ring[] = Array.from(
    { length: 26 },
    () => new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({ color: tones.shine, transparent: true, opacity: 0 })),
  );
  scene.add(...rings);
  let nextRing = 0;
  let dropped = 0;
  function ripple(x: number, down: number, size = 0.4) {
    const ring = rings[nextRing++ % rings.length];
    ring.position.set(x, 0.03 + (nextRing % 5) * 0.002, -down);
    ring.scale.setScalar(size);
    ring.material.opacity = 0.9;
  }

  /** Short lines of light on the water, which is what shows how fast it goes. */
  const glints = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.055, 1.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: tones.shine }),
    46,
  );
  glints.frustumCulled = false;
  scene.add(glints);
  function layGlints(from: number) {
    const first = Math.floor(from / 1.7) - 3;
    for (let i = first; i < first + 46; i++) {
      const down = i * 1.7;
      spot.position.set(middle(down) + (luck(i + 0.2) - 0.5) * half(down) * 1.8, 0.02, -down);
      spot.rotation.set(0, 0, 0);
      spot.scale.setScalar(0.5 + luck(i + 0.7));
      spot.updateMatrix();
      glints.setMatrixAt(((i % 46) + 46) % 46, spot.matrix);
    }
    glints.instanceMatrix.needsUpdate = true;
  }

  function draw(river: River, time: number, dt: number) {
    const { down, x, heading, things, over } = river;
    layLand(down);
    plantTrees(down);
    layGlints(down);
    for (const thing of things)
      if (!shown.has(thing)) {
        const it = new THREE.Mesh(thing.kind === 'rock' ? rock : gate, material);
        it.position.set(thing.x, 0, -thing.down);
        if (thing.kind === 'rock') it.scale.setScalar(thing.wide);
        it.rotation.y = thing.kind === 'rock' ? thing.x * 5 : 0;
        shown.set(thing, it);
        scene.add(it);
      }
    for (const [thing, it] of shown)
      if (!things.includes(thing)) {
        scene.remove(it);
        shown.delete(thing);
      }

    canoe.position.set(x, Math.sin(time * 2.4) * 0.035, -down);
    canoe.rotation.y = -heading;
    // It leans into the turn, and when it is over it lies on its side.
    canoe.rotation.z += ((over ? 1.9 : heading * 0.35 + Math.sin(time * 1.9) * 0.02) - canoe.rotation.z) * Math.min(1, 5 * dt);
    const stroke = Math.sin(time * 3.4);
    const side = heading > 0.12 ? -1 : heading < -0.12 ? 1 : Math.sign(Math.sin(time * 1.7)) || 1;
    paddle.position.set(side * 0.44, 0.62, -0.2 + stroke * 0.3);
    paddle.rotation.set(stroke * 0.7, 0, side * 0.3);

    if (down - dropped > 1.1) {
      dropped = down;
      ripple(x - Math.sin(heading) * 2, down - 2);
    }
    for (const ring of rings) {
      ring.scale.multiplyScalar(1 + 1.5 * dt);
      ring.material.opacity *= 1 - 1.9 * dt;
    }

    // As far away as they are, they never come any closer.
    water.position.set(x, 0, -down - 90);
    sun.position.set(x + 34, 19, -down - 200);
    const calm = zwo.calm ? 0.35 : 1;
    camera.position.set(x * 0.92 - heading * 1.2 * calm, 4.3, -down + 7.4);
    camera.rotation.set(-0.3, -heading * 0.2 * calm, -heading * 0.07 * calm);
    renderer.render(scene, camera);
  }

  function fit() {
    const wide = innerWidth / innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = wide;
    // A tall phone sees less to the sides, so it sees a bit more of everything.
    camera.fov = wide < 1 ? 66 : 46;
    camera.updateProjectionMatrix();
  }

  fit();
  return {
    draw,
    fit,
    ripple,
    gl: renderer.getContext(),
    dispose: () => scene.traverse((it) => it instanceof THREE.Mesh && it.geometry.dispose()),
  };
}
