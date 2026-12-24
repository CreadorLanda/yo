import { AWAY, BALL_RADIUS, BODY_FLOATS, FPS, FRAME_FLOATS, LANE, MAX_AIM_X, PIN_SPOTS } from './physics';
import { cueAt, type Script } from './playback';

/**
 * Where everything is for the lane's shader (`lane-sksl.ts`): the moment of the
 * throw, the camera, and what they come to as uniforms. All of it runs on the
 * UI thread, once a frame.
 */

/** A camera: where it is, how it looks down and to the side, and its focal length in screen heights. */
export interface View {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  focal: number;
}

const RAD = Math.PI / 180;
/** Behind the line, far enough back that the pins are worth looking at. */
const START: View = { x: 0, y: 1.3, z: -2.7, pitch: 10.6 * RAD, yaw: 0, focal: 1.26 };
/** In front of the pins, with the panel's edge just under whoever is playing. */
const PINS: View = { x: 0, y: 0.62, z: 4.3, pitch: 1.5 * RAD, yaw: 0, focal: 1.12 };
/** Low beside them: a throw worth it is seen again from here. */
const REPLAY: View = { x: 0.46, y: 0.24, z: 5.2, pitch: 0.5 * RAD, yaw: -11 * RAD, focal: 0.92 };
/** Wider than this, a screen shows more of the ground beside the lane and not a bigger lane. */
const TALL = 2.36;

const smooth = (v: number) => {
  'worklet';
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
};

/** Where the camera is, 0 behind the line to 1 at the pins. It walks after the ball. */
export function walkAt(ballZ: number, hit: boolean): number {
  'worklet';
  const x = Math.min(1, Math.max(0, ballZ / 7.35));
  return hit ? 1 : 0.4 * smooth(x) + 0.6 * x;
}

/** The camera at that point of its walk. It leans after a ball that is not in the middle. */
export function viewAt(walk: number, ballX: number, shake: number): View {
  'worklet';
  const at = (a: number, b: number) => a + (b - a) * walk;
  return {
    x: Math.max(-MAX_AIM_X, Math.min(MAX_AIM_X, ballX)) * 0.3 * (1 - smooth(walk * 1.6)) + shake * 0.5,
    y: at(START.y, PINS.y) + shake,
    z: at(START.z, PINS.z),
    pitch: at(START.pitch, PINS.pitch),
    yaw: 0,
    focal: at(START.focal, PINS.focal),
  };
}

/** The finger holes face whoever is about to throw. */
const HELD = (() => {
  const [a, b, c, d] = [Math.sin(-0.15), Math.cos(-0.15), Math.sin(0.08), Math.cos(0.08)];
  return [a * d, -a * c, b * c, b * d] as const;
})();

/** One moment of a throw, `f` frames in: every body between the two frames around it, turned the short way. */
export function sampleFrame(frames: ArrayLike<number>, count: number, f: number): number[] {
  'worklet';
  const x = Math.min(count - 1, Math.max(0, f));
  const i = Math.max(0, Math.min(count - 2, Math.floor(x)));
  const t = count > 1 ? x - i : 0;
  const a = i * FRAME_FLOATS;
  const b = count > 1 ? a + FRAME_FLOATS : a;
  const out: number[] = [];
  for (let at = 0; at < FRAME_FLOATS; at += BODY_FLOATS) {
    for (let k = 0; k < 3; k++) out.push(frames[a + at + k] * (1 - t) + frames[b + at + k] * t);
    let dot = 0;
    for (let k = 3; k < 7; k++) dot += frames[a + at + k] * frames[b + at + k];
    const flip = dot < 0 ? -t : t;
    let len = 0;
    for (let k = 3; k < 7; k++) {
      const q = frames[a + at + k] * (1 - t) + frames[b + at + k] * flip;
      out.push(q);
      len += q * q;
    }
    len = Math.sqrt(len) || 1;
    for (let k = 3; k < 7; k++) out[at + k] /= len;
  }
  return out;
}

/** How far the ball turns while the shutter is open: an axis, as long as the angle. */
export function whirlAt(frames: ArrayLike<number>, count: number, f: number, open: number): number[] {
  'worklet';
  if (count < 2) return [0, 0, 0];
  const from = Math.min(count - 2, Math.max(0, Math.floor(f)));
  const a = from * FRAME_FLOATS + 3;
  const b = a + FRAME_FLOATS;
  const [ax, ay, az, aw] = [frames[a], frames[a + 1], frames[a + 2], frames[a + 3]];
  const [bx, by, bz, bw] = [frames[b], frames[b + 1], frames[b + 2], frames[b + 3]];
  const w = bw * aw + bx * ax + by * ay + bz * az;
  const flip = w < 0 ? -1 : 1;
  const x = (-bw * ax + bx * aw - by * az + bz * ay) * flip;
  const y = (-bw * ay + by * aw - bz * ax + bx * az) * flip;
  const z = (-bw * az + bz * aw - bx * ay + by * ax) * flip;
  const s = Math.sqrt(x * x + y * y + z * z);
  if (s < 1e-6) return [0, 0, 0];
  const g = (2 * Math.atan2(s, w * flip) * open) / s;
  return [x * g, y * g, z * g];
}

export interface Look {
  /** The beads that show where the ball will go, 0 to 1. */
  aim: number;
  /** The light that runs beside the ball, and all of it answering a strike. */
  chase: number;
  glow: number;
  /** Changes the grain of the picture. */
  seed: number;
  whirl: readonly number[];
}

/** Part of a second the shutter is open: what turns the pattern of a rolling ball into streaks. */
const SHUTTER = 1 / 105;

/** One picture: the moment, the camera and the look. */
export interface Shot {
  frame: number[];
  view: View;
  look: Look;
  /** It is the replay: the panel says nothing, the title is over it. */
  again: boolean;
}

/**
 * The lane while somebody aims, `t` seconds after it was their turn: the camera
 * comes back behind the line and the pins are set down.
 */
export function restShot(rest: ArrayLike<number>, x: number, t: number, still: boolean): Shot {
  'worklet';
  const frame = sampleFrame(rest, 1, 0);
  frame[0] = x;
  const lift = still ? 0 : 0.7 * (1 - smooth((t - 0.1) / 0.55));
  for (let k = BODY_FLOATS + 1; k < FRAME_FLOATS; k += BODY_FLOATS) if (frame[k] > AWAY / 2) frame[k] += lift;
  const walk = still ? 0 : 1 - smooth(t / 0.65);
  return { frame, view: viewAt(walk, x, 0), look: { aim: smooth((t - 0.4) * 3), chase: 0, glow: 0, seed: 0, whirl: [0, 0, 0] }, again: false };
}

/**
 * A throw, `t` seconds after letting go. `party` answers it with the light of
 * the rails. `still` is for people who asked for less motion: the camera stays
 * behind the line and nothing shakes, but the ball rolls, since that is the game.
 */
export function throwShot(t: number, frames: ArrayLike<number>, count: number, script: Script, party: boolean, still: boolean): Shot {
  'worklet';
  const cue = cueAt(t, script);
  const again = cue.replay >= 0;
  const f = (again ? cue.replay : cue.sim) * FPS;
  const frame = sampleFrame(frames, count, f);
  const { after } = cue;
  return {
    frame,
    view: still ? viewAt(0, frame[0], 0) : again ? REPLAY : viewAt(walkAt(frame[2], t > script.hit), frame[0], cue.shake),
    look: {
      aim: 0,
      chase: smooth(t * 6) * (1 - smooth((t - script.hit - 0.1) * 2)),
      glow: party && after >= 0 ? Math.max(0, Math.sin(after * 7)) * Math.exp(-after * 1.3) : 0,
      seed: Math.floor(t * 60),
      whirl: whirlAt(frames, count, f, FPS * SHUTTER * cue.rate),
    },
    again,
  };
}

/** The pins that are up, as dots on the panel: where each is, and how bright. */
export function rackDots(standing: readonly boolean[]): number[] {
  return PIN_SPOTS.flatMap(([x, z], i) => [x * 0.58, 0.94 + (z - LANE.head) * 0.55, standing[i] ? 1 : 0.2]);
}

/**
 * What the shader is told for one picture, besides its colours (`paintOf`) and
 * the dots on the panel. `density` is how many real pixels a point of it has.
 */
export function sceneUniforms({ frame, view, look }: Shot, w: number, h: number, density: number, oil: number) {
  'worklet';
  const focal = view.focal * Math.min(h, w * TALL);
  const [cos, sin] = [Math.cos(view.pitch), Math.sin(view.pitch)];
  const [cosY, sinY] = [Math.cos(view.yaw), Math.sin(view.yaw)];

  // The part of the screen that has pins, and what each one is.
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  const pin: number[] = [];
  const rot: number[] = [];
  for (let k = BODY_FLOATS; k < FRAME_FLOATS; k += BODY_FLOATS) {
    pin.push(frame[k], frame[k + 1], frame[k + 2]);
    const [qx, qy, qz, qw] = [frame[k + 3], frame[k + 4], frame[k + 5], frame[k + 6]];
    rot.push(qx, qy, qz, qw);
    if (frame[k + 1] < AWAY / 2) continue;
    const dx = frame[k] + 0.38 * (qx * qy - qw * qz) - view.x;
    const y = frame[k + 1] + 0.19 * (1 - 2 * (qx * qx + qz * qz)) - view.y;
    const dz = frame[k + 2] + 0.38 * (qy * qz + qw * qx) - view.z;
    const x = dx * cosY - dz * sinY;
    const z = dx * sinY + dz * cosY;
    const depth = z * cos - y * sin;
    if (depth < 0.1) {
      x0 = 0;
      y0 = 0;
      x1 = w;
      y1 = h;
      continue;
    }
    const px = w / 2 + (x / depth) * focal;
    const py = h / 2 - ((y * cos + z * sin) / depth) * focal;
    const r = (0.2214 / depth) * focal;
    x0 = Math.min(x0, px - r);
    x1 = Math.max(x1, px + r);
    y0 = Math.min(y0, py - r);
    y1 = Math.max(y1, py + r);
  }

  const [bx, by, bz, bw] = [frame[3], frame[4], frame[5], frame[6]];
  const [hx, hy, hz, hw] = HELD;
  return {
    u_res: [w, h],
    u_cam: [view.x, view.y, view.z],
    u_pitch: [cos, sin],
    u_yaw: [cosY, sinY],
    u_focal: focal,
    u_fine: focal * density,
    u_box: [x0, y0, x1, y1],
    u_ball: [frame[0], frame[1], frame[2]],
    u_spin: [
      bw * hx + bx * hw + by * hz - bz * hy,
      bw * hy - bx * hz + by * hw + bz * hx,
      bw * hz + bx * hy - by * hx + bz * hw,
      bw * hw - bx * hx - by * hy - bz * hz,
    ],
    u_whirl: look.whirl,
    u_pin: pin,
    u_rot: rot,
    u_aim: look.aim,
    u_chase: look.chase,
    u_glow: look.glow,
    u_seed: look.seed,
    u_oil: oil,
  };
}

/** Where the ball that waits is on the screen, for the hand that comes to take it. */
export function ballOnScreen(x: number, w: number, h: number): { x: number; y: number; r: number } {
  const view = viewAt(0, x, 0);
  const focal = view.focal * Math.min(h, w * TALL);
  const [cos, sin] = [Math.cos(view.pitch), Math.sin(view.pitch)];
  const y = BALL_RADIUS - view.y;
  const depth = -view.z * cos - y * sin;
  return { x: w / 2 + ((x - view.x) / depth) * focal, y: h / 2 - ((y * cos - view.z * sin) / depth) * focal, r: (BALL_RADIUS / depth) * focal };
}
