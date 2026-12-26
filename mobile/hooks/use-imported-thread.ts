import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { ChatSearchFilter } from '@/data/chat-search';
import { importedBefore, searchImported, type ImportedRow } from '@/data/db/imports';
import { importsOfChat, loadImports, useImports, useImportsVersion } from '@/data/imports-store';
import type { Message } from '@/data/mock';
import { endNotice, importSearch, loadedSince, toMessage, type Faces } from '@/data/whatsapp/thread';

const PAGE = 60;
const FOUND_AT_MOST = 200;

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
  const [rows, setRows] = useState<ImportedRow[]>([]);
  const [done, setDone] = useState(false);
  const busy = useRef(false);
  const key = ids.join();
  const latest = useRef({ rows, done, key });
  useLayoutEffect(() => {
    latest.current = { rows, done, key };
  });

  const more = useCallback(async () => {
    if (busy.current || latest.current.done || !key) return;
    busy.current = true;
    const asked = key;
    try {
      const last = latest.current.rows[latest.current.rows.length - 1];
      const page = await importedBefore(asked.split(','), last ? { at: last.at, importId: last.importId, seq: last.seq } : null, PAGE);
      if (latest.current.key !== asked) return;
      if (page.length < PAGE) setDone(true);
      if (page.length) setRows((prev) => [...prev, ...page]);
    } catch {
      // No local database: there is nothing of this kind to show.
    } finally {
      busy.current = false;
    }
  }, [key]);

  // Another chat, an import that came or went, a photo that arrived: read
  // again as much as was on screen.
  useEffect(() => {
    let live = true;
    const want = Math.max(PAGE, latest.current.rows.length);
    if (!key) {
      setRows([]);
      setDone(true);
      return;
    }
    importedBefore(key.split(','), null, want)
      .then((page) => {
        if (!live) return;
        setRows(page);
        setDone(page.length < want);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key, version]);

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
