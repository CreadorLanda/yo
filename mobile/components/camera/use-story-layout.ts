import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { fromLibrary, type CapturedItem } from '@/data/camera-modes';
import { appAlert } from '@/data/dialog-store';
import { measureMedia, portablePhoto } from '@/data/photo-file';
import {
  fillSpot,
  fitSpot,
  isPlain,
  layoutDurationMs,
  losesTooMuch,
  MAX_LAYOUT_ITEMS,
  MAX_LAYOUT_VIDEOS,
  relayout,
  scatter,
  screenCanvas,
  settleSpot,
  singleLayout,
  type CellCrop,
  type LayoutItem,
  type Size,
  type Spot,
  type StoryLayout,
  withBackdrop,
} from '@/data/story-layout';
import { canRender } from '@/data/story-render';
import type { TrimRange } from '@/data/story-trim';
import { t } from '@/i18n';

/** What the story shows, and the file it came from so a cut can be undone. */
export type StoryItem = LayoutItem & {
  source: CapturedItem;
  /** A tiny still, once it has been looked at. */
  tiny?: string;
  range?: TrimRange;
};

let nextKey = 0;

function storyItem(source: CapturedItem, screen: Size): StoryItem {
  return {
    key: `item-${nextKey++}`,
    uri: source.uri,
    kind: source.kind === 'video' ? 'video' : 'image',
    // Until it has been measured it takes the screen's shape, which is how
    // the viewfinder showed it.
    width: source.width || screen.width,
    height: source.height || screen.height,
    durationMs: source.durationMs,
    source,
  };
}

/**
 * The photos and videos of a story being made, and how they are laid out.
 *
 * `item` is what the camera or the library gave; more can be added from the
 * library. A video that does not simply fill the screen has to be put
 * together by the server, so where the server cannot, videos stay as they
 * always were and only photos can be laid out. `more` came with it from another
 * app and is laid out beside it from the start.
 */
export function useStoryLayout(item: CapturedItem | null, screen: Size, more: readonly CapturedItem[] = []) {
  const [items, setItems] = useState<StoryItem[]>(() =>
    item && item.kind !== 'audio' ? [storyItem(item, screen)] : [],
  );
  const { width: sw, height: sh } = screen;
  const canvas = useMemo(() => screenCanvas({ width: sw, height: sh }), [sw, sh]);
  const [layout, setLayout] = useState<StoryLayout>(() =>
    items[0]
      ? singleLayout(items[0], canvas, false)
      : { template: 'free', backdrop: 'blur', spots: {}, crops: {}, order: [] },
  );
  const [server, setServer] = useState(false);
  const [adding, setAdding] = useState(false);
  /** The person has placed something themselves: nothing moves on its own any more. */
  const touched = useRef(false);
  /** They made it smaller, and a crop of the photo does not undo that. */
  const keepWhole = useRef(false);

  const hasVideo = items.some((it) => it.kind === 'video');
  const visual = items.length > 0;
  const plain = isPlain(layout, items, canvas);
  useEffect(() => {
    if (!visual) return;
    let alive = true;
    void canRender().then((yes) => alive && setServer(yes));
    return () => {
      alive = false;
    };
  }, [visual]);

  // The real size and a tiny still, for each one not looked at yet.
  const waiting = items.find((it) => !it.tiny);
  const waitingUri = waiting?.uri;
  const waitingKey = waiting?.key;
  const waitingKind = waiting?.kind;
  useEffect(() => {
    if (!waitingUri || !waitingKind) return;
    let alive = true;
    measureMedia(waitingUri, waitingKind)
      .catch(() => null)
      .then((found) => {
        if (!alive) return;
        setItems((cur) =>
          cur.map((it) => (it.key === waitingKey ? { ...it, ...(found ?? {}), tiny: found?.tiny ?? it.uri } : it)),
        );
      });
    return () => {
      alive = false;
    };
  }, [waitingKey, waitingUri, waitingKind]);

  // One item on its own: whole over its blur when filling the screen would
  // cut too much of it, which is what made videos look blown up.
  const only = items.length === 1 ? items[0] : null;
  const measured = !!only?.tiny;
  const canShrink = !hasVideo || server;
  useEffect(() => {
    if (!only || !measured || touched.current) return;
    const fit = canShrink && (keepWhole.current || (!!only.source.fromLibrary && losesTooMuch(only, canvas)));
    setLayout((cur) => ({ ...singleLayout(only, canvas, fit), backdrop: cur.backdrop }));
    // The item's size and file are what matter, not each new object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured, only?.width, only?.height, canShrink, canvas]);

  const change = useCallback((next: (cur: StoryLayout) => StoryLayout) => {
    touched.current = true;
    setLayout(next);
  }, []);

  const setSpot = useCallback(
    (key: string, spot: Spot) => {
      const it = items.find((x) => x.key === key);
      if (!it) return;
      change((cur) => ({ ...cur, spots: { ...cur.spots, [key]: settleSpot(spot, it, canvas, items.length) } }));
    },
    [items, canvas, change],
  );
  const setCrop = useCallback(
    (key: string, crop: CellCrop) => change((cur) => ({ ...cur, crops: { ...cur.crops, [key]: crop } })),
    [change],
  );
  const toFront = useCallback(
    (key: string) =>
      setLayout((cur) =>
        cur.order[cur.order.length - 1] === key ? cur : { ...cur, order: [...cur.order.filter((k) => k !== key), key] },
      ),
    [],
  );
  const setTemplate = (template: string) =>
    change((cur) => ({
      ...cur,
      template,
      // Tapped again, the scattered ones go back to where they started.
      spots: template === 'free' ? scatter(items) : cur.spots,
    }));
  const setBackdrop = (backdrop: string) => change((cur) => withBackdrop(cur, items, canvas, backdrop));
  const showWhole = (whole: boolean) => {
    if (only) setSpot(only.key, whole ? fitSpot(only, canvas) : fillSpot(only, canvas));
  };

  const put = (next: StoryItem[]) => {
    touched.current = true;
    setLayout((cur) => relayout(cur, items.length, next, canvas));
    setItems(next);
  };

  const add = async (): Promise<'added' | 'none'> => {
    const room = MAX_LAYOUT_ITEMS - items.length;
    if (room <= 0) {
      appAlert(t('stories.layout'), t('stories.layout_max', { max: MAX_LAYOUT_ITEMS }));
      return 'none';
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: server ? ['images', 'videos'] : ['images'],
      quality: 0.9,
      videoMaxDuration: 60,
      allowsMultipleSelection: true,
      selectionLimit: room,
      orderedSelection: true,
    });
    if (picked.canceled || picked.assets.length === 0) return 'none';
    return place(picked.assets.slice(0, room).map(fromLibrary), server);
  };

  const place = async (chosen: CapturedItem[], server: boolean): Promise<'added' | 'none'> => {
    setAdding(true);
    try {
      let videos = items.filter((it) => it.kind === 'video').length;
      const kept = chosen.filter((it) => it.kind !== 'video' || (server && ++videos <= MAX_LAYOUT_VIDEOS));
      if (kept.length < chosen.length) {
        appAlert(t('stories.layout'), t('stories.layout_max_videos', { max: MAX_LAYOUT_VIDEOS }));
      }
      if (kept.length === 0) return 'none';
      const ready = await Promise.all(kept.map(portablePhoto));
      put([...items, ...ready.map((it) => storyItem(it, screen))]);
      return 'added';
    } finally {
      setAdding(false);
    }
  };
  // Once, and after asking what the server can do when there is a video.
  const waitingMore = useRef(more);
  useEffect(() => {
    const chosen = waitingMore.current.slice(0, MAX_LAYOUT_ITEMS - 1);
    waitingMore.current = [];
    if (chosen.length === 0) return;
    const withVideo = item?.kind === 'video' || chosen.some((it) => it.kind === 'video');
    void (withVideo ? canRender() : Promise.resolve(false)).then((yes) => place(chosen, yes));
    // What it opens with, and nothing that changes later.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const remove = (key: string) => {
    if (items.length > 1) put(items.filter((it) => it.key !== key));
  };

  /** The only item's file, replaced by a cropped or cut one, or by the original. */
  const replaceOnly = (file: { uri: string; durationMs?: number; range?: TrimRange }) => {
    if (!only) return;
    // A cut of the same video has the same shape; a cropped photo has not.
    const same = only.kind === 'video';
    setItems([{ ...only, ...file, range: file.range, tiny: same ? only.tiny : undefined }]);
    if (!same) {
      keepWhole.current = (touched.current || keepWhole.current) && !plain;
      touched.current = false;
    }
  };

  return {
    items,
    layout,
    canvas,
    only,
    hasVideo,
    hasPhoto: items.some((it) => it.kind === 'image'),
    /** Whether anything but filling the screen can be made of these. */
    canShrink,
    /** Fills the screen on its own: published as the file it is. */
    plain,
    durationMs: only ? only.durationMs : layoutDurationMs(items),
    tiny: items[0]?.tiny ?? null,
    adding,
    setSpot,
    setCrop,
    toFront,
    setTemplate,
    setBackdrop,
    showWhole,
    add,
    remove,
    replaceOnly,
  };
}
