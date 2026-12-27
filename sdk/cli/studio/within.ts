import { luckFrom } from './luck.ts';
import { skewOf } from './phones/clocks.ts';

/**
 * The Studio's own words inside the closed page, after the guard and before the
 * game. Four things a phone has and a page on a computer does not:
 *
 *   - fingers. A mouse gives other events, and hovers. Here it is caught, and
 *     what the game feels is a touch. In a window that the command line opened the
 *     Studio gives it back as a real one; elsewhere it is made here;
 *   - a clock of its own. Those of real people do not agree, and a game that
 *     compares them works on one computer and nowhere else;
 *   - silence. Eight phones on a table do not all play at once;
 *   - a way back to the keys of the Studio, which would stop at the edge of the page.
 *
 * The game cannot tell that this is here, unless it looks for it.
 */
(() => {
  const app = window.parent;

  const id = Number(/^p(\d)/.exec(location.hostname)?.[1] ?? 1);
  // Set in front of this file for a test. Each phone has its own luck, as people do.
  if ('zwoTests' in window) Math.random = luckFrom(id);

  const off = skewOf(id);
  if (off) {
    const { now } = Date;
    const late = () => now.call(Date) + off;
    window.Date = new Proxy(Date, {
      construct: (real, given: [], as) => Reflect.construct(real, given.length ? given : [late()], as) as object,
      apply: () => new window.Date().toString(),
      get: (real, name) => (name === 'now' ? late : (Reflect.get(real, name) as unknown)),
    });
  }

  const { capture, once } = { capture: { capture: true, passive: false } as const, once: { capture: true } as const };
  const tell = (m: object) => app.postMessage(m, '*');

  /** `give`: the Studio makes the touches. `make`: they are made here, for a browser with no hands. */
  let hands: 'give' | 'make' = 'make';
  let loud = true;
  addEventListener(
    'message',
    (e) => {
      const m = e.data as { studio?: string; hands?: 'give' | 'make'; loud?: boolean; type: Finger; x: number; y: number; file?: string; text?: string } | null;
      if (e.source !== app || !m?.studio) return;
      e.stopImmediatePropagation();
      if (m.studio === 'world') return worldIs(m.file ?? '', m.text ?? '');
      if (m.studio === 'touch')
        return makeTouch(m.type, { clientX: m.x, clientY: m.y, target: document.elementFromPoint(m.x, m.y), pointerId: OTHER });
      if (m.hands) hands = m.hands;
      if (m.loud !== undefined) {
        loud = m.loud;
        quieten();
      }
    },
    once,
  );

  /**
   * A world that is being made while it is played (sdk/world/src/index.ts): the game that opened it hears each change of its
   * file. What was said before it listened is said to it then.
   */
  const worlds = new Map<string, { text?: string; ear?: (next: unknown) => void }>();
  const worldIs = (file: string, text: string) => {
    const it = { ...worlds.get(file), text };
    worlds.set(file, it);
    it.ear?.(text);
  };
  Object.defineProperty(window, 'zwoWorld', {
    value: (file: string, ear?: (next: unknown) => void) => {
      const { text } = worlds.get(file) ?? {};
      // Asked with no ear, it only says how the file is now.
      if (!ear) return text;
      tell({ studio: 'follows', file });
      worlds.set(file, { text, ear });
      if (text !== undefined) ear(text);
    },
  });

  // The mouse. What a touch makes afterwards also comes as `mousedown` and `click`, and that is left alone.
  const isMouse = (e: MouseEvent) =>
    e.isTrusted &&
    ('pointerType' in e && e.pointerType
      ? e.pointerType === 'mouse'
      : !(e as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }).sourceCapabilities?.firesTouchEvents);
  type Finger = 'start' | 'move' | 'end';
  type At = { clientX: number; clientY: number; target: EventTarget | null; pointerId: number };
  let held: { on: EventTarget; x: number; y: number; moved: boolean; kept: boolean } | null = null;
  /** A second person who plays on another phone at the same moment. A browser follows only one real finger at a time. */
  const OTHER = 77;
  let holds: Element | null = null;
  const { setPointerCapture, releasePointerCapture, hasPointerCapture } = Element.prototype;
  Object.assign(Element.prototype, {
    // Only for a finger that the browser knows nothing of, which it would refuse.
    setPointerCapture(this: Element, id: number) {
      if (id === OTHER) holds = this;
      else setPointerCapture.call(this, id);
    },
    releasePointerCapture(this: Element, id: number) {
      if (id === OTHER) holds = null;
      else releasePointerCapture.call(this, id);
    },
    hasPointerCapture(this: Element, id: number) {
      return id === OTHER ? holds === this : hasPointerCapture.call(this, id);
    },
  });
  const finger = (type: Finger, e: PointerEvent) => {
    if (hands === 'give') tell({ studio: 'finger', type, x: e.clientX, y: e.clientY, two: e.altKey });
    else makeTouch(type, e);
  };
  const makeTouch = (type: Finger, { clientX, clientY, target, pointerId }: At) => {
    if (type === 'start') held = { on: target ?? document, x: clientX, y: clientY, moved: false, kept: false };
    if (!held) return;
    held.moved ||= Math.hypot(clientX - held.x, clientY - held.y) > 12;
    const place = { clientX, clientY, screenX: clientX, screenY: clientY, bubbles: true, cancelable: true, composed: true, view: window };
    // The number of the mouse is kept, so that a game can hold on to it with setPointerCapture.
    const pointer = {
      ...place,
      pointerId,
      pointerType: 'touch',
      isPrimary: true,
      width: 23,
      height: 23,
      pressure: type === 'end' ? 0 : 0.5,
      buttons: type === 'end' ? 0 : 1,
      button: type === 'move' ? -1 : 0,
    };
    (holds ?? target ?? held.on).dispatchEvent(new PointerEvent(`pointer${{ start: 'down', move: 'move', end: 'up' }[type]}`, pointer));
    if (typeof Touch === 'function') {
      const touch = new Touch({
        identifier: 0,
        target: held.on,
        clientX,
        clientY,
        screenX: clientX,
        screenY: clientY,
        pageX: clientX + scrollX,
        pageY: clientY + scrollY,
        radiusX: 11,
        radiusY: 11,
        force: 0.5,
      });
      const on = type === 'end' ? [] : [touch];
      const free = held.on.dispatchEvent(new TouchEvent(`touch${type}`, { ...place, touches: on, targetTouches: on, changedTouches: [touch] }));
      held.kept ||= !free;
    }
    if (type !== 'end') return;
    const { on, moved, kept } = held;
    held = holds = null;
    if (moved || kept) return;
    for (const name of ['mousemove', 'mousedown', 'mouseup'])
      on.dispatchEvent(new MouseEvent(name, { ...place, button: 0, buttons: name === 'mousedown' ? 1 : 0 }));
    if (on instanceof HTMLElement && on.closest('input,textarea,select,[contenteditable]')) on.focus();
    // A mouse is followed by a click of the browser's own.
    if (pointerId === OTHER) on.dispatchEvent(new MouseEvent('click', { ...place, detail: 1 }));
  };
  let down = false;
  const caught = (e: MouseEvent) => {
    // The other button still opens the menu that inspects the page.
    if (!isMouse(e) || e.button === 2 || e.buttons === 2) return;
    const click = e.type === 'click';
    if (click && hands === 'make') return;
    e.stopImmediatePropagation();
    if (!click || hands === 'give') e.preventDefault();
    if (!(e instanceof PointerEvent)) return;
    if (e.type === 'pointerdown') {
      down = true;
      // The press is kept from the page, and with it what would have given the page the keyboard.
      window.focus();
      finger('start', e);
    } else if (!down) return;
    else if (e.type === 'pointermove') finger('move', e);
    else if (e.type === 'pointerup' || e.type === 'pointercancel') {
      down = false;
      finger('end', e);
    }
  };
  for (const kind of ['pointer', 'mouse'])
    for (const what of ['down', 'move', 'up', 'over', 'out', 'enter', 'leave']) addEventListener(`${kind}${what}` as 'pointerdown', caught, capture);
  addEventListener('pointercancel', caught, capture);
  addEventListener('click', caught, capture);

  // Everything that would reach the speakers goes through one tap for each context.
  type Wire = (this: AudioNode, ...all: unknown[]) => unknown;
  const { connect, disconnect } = AudioNode.prototype as unknown as { connect: Wire; disconnect: Wire };
  const taps = new Map<BaseAudioContext, GainNode>();
  const tapOf = (to: AudioContext): GainNode => {
    let tap = taps.get(to);
    if (!tap) {
      tap = to.createGain();
      tap.gain.value = loud ? 1 : 0;
      taps.set(to, tap);
      connect.call(tap, to.destination);
    }
    return tap;
  };
  const speaks = (to: unknown): to is AudioDestinationNode => to instanceof AudioDestinationNode && to.context instanceof AudioContext;
  Object.assign(AudioNode.prototype, {
    connect(this: AudioNode, ...all: unknown[]) {
      const [to, ...rest] = all;
      if (!speaks(to)) return connect.apply(this, all);
      connect.call(this, tapOf(to.context as AudioContext), ...rest);
      return to;
    },
    disconnect(this: AudioNode, ...all: unknown[]) {
      const [to, ...rest] = all;
      return speaks(to) ? disconnect.call(this, tapOf(to.context as AudioContext), ...rest) : disconnect.apply(this, all);
    },
  });
  const playing = new Map<HTMLMediaElement, boolean>();
  const { play } = HTMLMediaElement.prototype;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    if (!loud && !playing.has(this)) {
      playing.set(this, this.muted);
      this.muted = true;
    }
    return play.call(this);
  };
  const quieten = () => {
    for (const tap of taps.values()) tap.gain.value = loud ? 1 : 0;
    if (!loud) return;
    for (const [it, was] of playing) it.muted = was;
    playing.clear();
  };

  addEventListener(
    'keydown',
    (e) => {
      const ours = (e.code === 'KeyK' && (e.ctrlKey || e.metaKey)) || (e.altKey && !e.ctrlKey && !e.metaKey) || e.code === 'Escape';
      if (!ours) return;
      if (e.code !== 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      tell({ studio: 'key', code: e.code, key: e.key, alt: e.altKey, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey });
    },
    once,
  );
  tell({ studio: 'here', density: devicePixelRatio, width: innerWidth });
})();
