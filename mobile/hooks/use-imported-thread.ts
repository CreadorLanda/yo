import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { ChatSearchFilter } from '@/data/chat-search';
import { importedBefore, searchImported, type ImportedRow } from '@/data/db/imports';
import { importsOfChat, loadImports, useImports, useImportsVersion } from '@/data/imports-store';
import type { Message } from '@/data/mock';
import { endNotice, importSearch, loadedSince, toMessage, type Faces } from '@/data/whatsapp/thread';

const PAGE = 60;
const FOUND_AT_MOST = 200;

/** What was read of the imports named in `key`, newest first. */
type Shown = { key: string; rows: ImportedRow[]; done: boolean };
const NOTHING: Shown = { key: '', rows: [], done: true };

/**
 * The imported messages a thread shows now (#771), oldest first.
 *
 * They come in as the person scrolls back, and only as far back as what was
 * sent here is loaded too: a page of the server that is still to come would
 * otherwise land in the middle of what is already on screen.
 */
export function useImportedThread({
  ids,
  since,
  faces,
}: {
  ids: string[];
  /** From when on everything sent here is loaded. */
  since: number;
  faces?: Faces;
}) {
  const { list } = useImports();
  const version = useImportsVersion();
  const key = ids.join();
  const [{ rows, done }, setShown] = useState<Shown>(NOTHING);
  /** What was read last, known at once and not only when it is on screen. */
  const held = useRef<Shown>(NOTHING);
  /** One read at a time: two of them would bring the same page twice. */
  const busy = useRef(false);
  /** The end of the list was reached during a read, and the list does not say so again. */
  const wanted = useRef(false);
  /** A read from the start makes one that began before it worthless. */
  const turn = useRef(0);

  const more = useCallback(async () => {
    if (!key || (held.current.key === key && held.current.done)) return;
    if (busy.current) {
      wanted.current = true;
      return;
    }
    busy.current = true;
    const mine = turn.current;
    const { rows: have } = held.current;
    const last = have[have.length - 1];
    const page = await importedBefore(key.split(','), last ? { at: last.at, importId: last.importId, seq: last.seq } : null, PAGE).catch(
      // No local database: there is nothing of this kind to show.
      () => null,
    );
    if (turn.current !== mine) return;
    busy.current = false;
    if (page) setShown((held.current = { key, rows: [...have, ...page], done: page.length < PAGE }));
    wanted.current = false;
  }, [key]);

  // Another chat, an import that came or went, a photo that arrived: read
  // again as much as was on screen.
  useEffect(() => {
    const mine = ++turn.current;
    const same = held.current.key === key;
    // A page this one interrupts is still to be read.
    wanted.current = same && (wanted.current || busy.current);
    busy.current = !!key;
    if (!key) {
      setShown((held.current = NOTHING));
      return;
    }
    const want = Math.max(PAGE, held.current.rows.length);
    importedBefore(key.split(','), null, want)
      .then((page) => {
        if (turn.current === mine) setShown((held.current = { key, rows: page, done: page.length < want }));
      })
      .catch(() => {})
      .finally(() => {
        if (turn.current !== mine) return;
        busy.current = false;
        if (wanted.current) void more();
      });
  }, [key, version, more]);

  // Enough to reach back as far as the rest of the thread does.
  const reached = rows.length ? rows[rows.length - 1].at : -Infinity;
  useEffect(() => {
    if (!done && rows.length && Number.isFinite(since) && reached > since) void more();
  }, [done, reached, rows.length, since, more]);

  const byId = useMemo(() => new Map(list.map((i) => [i.id, i])), [list]);
  const messages = useMemo<Message[]>(() => {
    const out: Message[] = [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const imp = byId.get(rows[i].importId);
      if (imp && rows[i].at >= since) out.push(toMessage(rows[i], imp, faces));
    }
    if (out.length) out.push(endNotice(out[out.length - 1]));
    return out;
  }, [rows, since, byId, faces]);

  return { messages, more, done };
}

/** The imports shown in a chat, by id. */
export function useImportsOfChat(chatId: string | undefined) {
  const { list } = useImports();
  useEffect(() => {
    void loadImports();
  }, []);
  return useMemo(() => importsOfChat(list, chatId), [list, chatId]);
}

/** What a search finds among them, oldest first. */
export function useImportedSearch(ids: string[], text: string, filter: ChatSearchFilter, active: boolean, faces?: Faces): Message[] {
  const { list } = useImports();
  const [found, setFound] = useState<ImportedRow[]>([]);
  const key = ids.join();
  useEffect(() => {
    const q = active && key ? importSearch(text, filter) : null;
    if (!q) {
      setFound((prev) => (prev.length ? [] : prev));
      return;
    }
    let live = true;
    // A moment after the last letter: each one is a walk through the database.
    const wait = setTimeout(() => {
      searchImported(key.split(','), q, FOUND_AT_MOST)
        .then((r) => live && setFound(r))
        .catch(() => {});
    }, 150);
    return () => {
      live = false;
      clearTimeout(wait);
    };
  }, [key, text, filter, active]);
  return useMemo(() => {
    const byId = new Map(list.map((i) => [i.id, i]));
    return [...found].reverse().flatMap((r) => {
      const imp = byId.get(r.importId);
      return imp ? [toMessage(r, imp, faces)] : [];
    });
  }, [found, list, faces]);
}

export { loadedSince };
