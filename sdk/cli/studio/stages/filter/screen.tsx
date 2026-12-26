import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Source, WebLens } from '@/data/lens/run-web';
import { Icon } from '../../icon.tsx';
import { openFile } from '../../panel/console.tsx';
import { host } from '../../host.ts';
import { use } from '../../store.ts';
import { ui } from '../../ui.ts';
import { useWords } from '../../words/index.ts';
import { SAMPLES, type FilterPhone } from './filter-phone.ts';
import { openLens, placesOf, recipe, sliders } from './recipe.ts';
import { lookThrough, webcam } from './webcam.ts';

/** Twice a second is as often as a number can be read. */
const TOLD_MS = 500;

/**
 * The camera of the app with the filter on, as it is on a phone: the same engine,
 * the same time to draw in, and the same words when it is too much. A press on the
 * picture shows it as it was, up to the finger.
 */
export function FilterScreen({ phone }: { phone: FilterPhone }) {
  const w = useWords();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [lens, setLens] = useState<WebLens | null | 'none'>(null);
  const { worn, controls, wrong, state } = use(recipe, (r) => r);
  const { at: places, seed } = use(sliders, (s) => s);
  const shows = use(phone.shows, (s) => s);
  const { heard } = use(phone.card, (c) => c);
  const cam = use(webcam, (c) => c);
  const { screen } = phone;
  const [source, setSource] = useState<Source | null>(null);

  useEffect(() => {
    let on = true;
    let open: WebLens | null = null;
    openLens(canvas.current!).then(
      (it) => {
        if (!on) return it?.drop();
        open = it;
        it?.hear((what) => phone.card.set({ heard: what }));
        setLens(it ?? 'none');
      },
      () => on && setLens('none'),
    );
    return () => {
      on = false;
      open?.drop();
      setLens(null);
    };
  }, [phone]);
  const it = lens === 'none' ? null : lens;

  useEffect(() => {
    if (shows.at === 'camera') return lookThrough();
    if (shows.at === 'own') return setSource(shows.own);
    const picture = Object.assign(new Image(), { src: `/lens/${shows.at}.jpg` });
    let on = true;
    void picture.decode().then(() => on && setSource(picture));
    return () => {
      on = false;
    };
  }, [shows]);
  const from = shows.at === 'camera' ? cam.video : source;

  useEffect(() => {
    // As many points as the phone has, of which the browser shows what fits here.
    const dots = Math.min(2, screen.dots);
    it?.resize({ width: screen.w * dots, height: screen.h * dots });
  }, [it, screen.w, screen.h, screen.dots]);
  useEffect(() => it?.look(from), [it, from]);
  useEffect(() => {
    if (!it || !worn) return;
    phone.card.set({ heard: null });
    it.wear({ ...worn, controls: placesOf(controls, sliders.get().at) });
  }, [it, worn, controls, phone]);
  useEffect(() => {
    it?.turn(placesOf(controls, places));
    it?.seed(seed);
  }, [it, controls, places, seed]);
  useEffect(() => {
    if (!it) return;
    const clock = setInterval(() => phone.card.set({ took: it.took() }), TOLD_MS);
    return () => clearInterval(clock);
  }, [it, phone]);

  const touches = !!worn?.program.touches;
  const point = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)), Math.min(1, Math.max(0, (e.clientY - box.top) / box.height))] as const;
  };
  const [before, setBefore] = useState<number | null>(null);
  const press = (e: PointerEvent<HTMLElement>) => {
    const [x, y] = point(e);
    if (touches) return it?.touch([x, y]);
    it?.split(Math.max(0.001, x));
    setBefore(x);
  };
  const lift = () => {
    it?.touch(null);
    it?.split(0);
    setBefore(null);
  };

  const own = async (file: File | undefined) => {
    if (!file) return;
    const seen = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
    if (seen) phone.shows.set({ at: 'own', own: seen });
  };
  const said = lens === 'none' || state === 'none' ? w.filter.noCard : shows.at === 'camera' && cam.state === 'no' ? w.filter.noCamera : heard === 'slow' ? w.filter.slow : heard === 'smaller' ? w.filter.smaller : null;
  return (
    <div className="f-screen">
      <canvas
        ref={canvas}
        role="img"
        aria-label={w.filter.sees[shows.at]}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          press(e);
        }}
        onPointerMove={(e) => e.buttons && press(e)}
        onPointerUp={lift}
        onPointerCancel={lift}
      />
      {before === null ? null : <i className="f-line" style={{ left: `${before * 100}%` }} data-word={w.filter.before} />}
      {wrong ? <Wrong /> : said ? <p className="f-said">{said}</p> : null}
      <div className="f-row" role="radiogroup" aria-label={w.filter.on} style={{ paddingBottom: Math.max(14, screen.safe[2] + 6) }}>
        {SAMPLES.map((name) => (
          <button key={name} type="button" role="radio" aria-checked={shows.at === name} aria-label={w.filter.sees[name]} data-tip={w.filter.sees[name]} onClick={() => phone.shows.set({ at: name })}>
            <img src={`/lens/${name}.jpg`} alt="" />
          </button>
        ))}
        <button type="button" role="radio" aria-checked={shows.at === 'camera'} aria-label={w.filter.sees.camera} data-tip={w.filter.sees.camera} onClick={() => phone.shows.set({ at: 'camera' })}>
          <Icon name="camera" size={22} />
        </button>
        <label className={shows.at === 'own' ? 'on' : undefined} data-tip={w.filter.sees.own}>
          <Icon name="image" size={22} />
          <input type="file" accept="image/*" aria-label={w.filter.sees.own} onChange={(e) => void own(e.target.files?.[0])} />
        </label>
      </div>
    </div>
  );
}

/** What keeps the last thing that was saved from being seen, and the way to it. */
function Wrong() {
  const { wrong } = use(recipe, (r) => r);
  const lang = use(ui, (u) => u.lang);
  const manifest = use(host, (h) => h.project.manifest);
  if (!wrong) return null;
  const folder = manifest.includes('/') ? manifest.slice(0, manifest.lastIndexOf('/') + 1) : '';
  return (
    <button type="button" className="f-wrong" onClick={() => void openFile(folder + wrong.path, wrong.line || 1)}>
      <strong>{`${wrong.path}${wrong.line ? `:${wrong.line}` : ''}`}</strong>
      <span>{wrong.message[lang]}</span>
      <em>{wrong.fix[lang]}</em>
    </button>
  );
}
