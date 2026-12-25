import { useEffect, useState } from 'react';

import { findGifs, type GifHit } from '@/data/gif/klipy';
import { gifKey } from '@/data/gif/provider';
import { getLocale } from '@/i18n';

/** The fingers have stopped by then: each search counts against how many the provider allows. */
const STILL_MS = 350;

/** The provider's key, once `wanted`: undefined until it is known, null when there is no search. */
export function useGifKey(wanted: boolean): { key: string | null | undefined; failed: boolean; retry: () => void } {
  const [key, setKey] = useState<string | null>();
  const [failed, setFailed] = useState(false);
  const waiting = wanted && key === undefined && !failed;
  useEffect(() => {
    if (!waiting) return;
    let here = true;
    gifKey().then((k) => here && setKey(k), () => here && setFailed(true));
    return () => {
      here = false;
    };
  }, [waiting]);
  return { key, failed, retry: () => setFailed(false) };
}

export type GifSearch = {
  gifs: GifHit[];
  state: 'loading' | 'ready' | 'failed';
  more: () => void;
  retry: () => void;
};

/**
 * What the provider has for `q`, page after page; what is popular when it says
 * nothing. Without a key it waits. The last results stay until there are others.
 */
export function useGifSearch(key: string | null | undefined, q: string): GifSearch {
  const what = q.trim();
  const [ask, setAsk] = useState({ what, page: 1, turn: 0 });
  const [found, setFound] = useState<{ gifs: GifHit[]; more: boolean }>({ gifs: [], more: false });
  const [state, setState] = useState<GifSearch['state']>('loading');
  if (ask.what !== what) {
    setAsk({ what, page: 1, turn: 0 });
    setState('loading');
  }
  useEffect(() => {
    if (!key) return;
    const stop = new AbortController();
    const wait = setTimeout(() => {
      findGifs(key, { q: ask.what, page: ask.page, lang: getLocale().slice(0, 2) }, stop.signal).then(
        (it) => {
          if (stop.signal.aborted) return;
          setFound((was) => {
            if (ask.page === 1) return it;
            // Their list moves while it is read, and one can come twice.
            const had = new Set(was.gifs.map((g) => g.id));
            return { gifs: [...was.gifs, ...it.gifs.filter((g) => !had.has(g.id))], more: it.more };
          });
          setState('ready');
        },
        () => {
          if (!stop.signal.aborted) setState('failed');
        },
      );
    }, ask.what && ask.page === 1 && !ask.turn ? STILL_MS : 0);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [key, ask]);
  return {
    gifs: found.gifs,
    state,
    more: () => {
      if (state !== 'ready' || !found.more) return;
      setState('loading');
      setAsk((a) => ({ ...a, page: a.page + 1 }));
    },
    retry: () => {
      setState('loading');
      setAsk((a) => ({ ...a, turn: a.turn + 1 }));
    },
  };
}
