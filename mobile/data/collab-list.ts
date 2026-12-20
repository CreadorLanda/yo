import type { StoryCollabDTO } from '@/data/api/stories';

/** The requests the list makes, passed in so tests can answer them. */
export interface CollabRequests {
  list: () => Promise<StoryCollabDTO[] | null | undefined>;
  create: (body: { title: string; collaborator_ids: string[] }) => Promise<StoryCollabDTO>;
  addMembers: (id: string, userIds: string[]) => Promise<StoryCollabDTO>;
  accept: (id: string) => Promise<StoryCollabDTO>;
  removeMember: (id: string, userId: string) => Promise<unknown>;
  end: (id: string) => Promise<unknown>;
}

/**
 * The collaborative stories you are in or invited to, without React: the
 * store wires it to the API and to useSyncExternalStore.
 *
 * The list belongs to the account that fetched it. A request still in flight
 * when the account signs out or changes must not write its answer into the
 * next account's list, so every request remembers the session it started in
 * and its answer is dropped when that session has ended.
 */
export function createCollabList(api: CollabRequests, feedChanged: () => void) {
  let collabs: StoryCollabDTO[] = [];
  let loaded = false;
  let session = 0;
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((l) => l());

  /**
   * Run a request for the current session. Resolves to null when the session
   * ended before the answer came: the caller then changes nothing.
   */
  async function forSession<T>(request: () => Promise<T>): Promise<{ value: T } | null> {
    const started = session;
    const value = await request();
    return started === session ? { value } : null;
  }

  const put = (c: StoryCollabDTO) => {
    collabs = [c, ...collabs.filter((x) => x.id !== c.id)];
    emit();
  };

  const replace = (c: StoryCollabDTO) => {
    collabs = collabs.map((x) => (x.id === c.id ? c : x));
    emit();
  };

  return {
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    current: () => collabs,
    loaded: () => loaded,

    async refresh(): Promise<void> {
      const got = await forSession(api.list);
      if (!got) return;
      collabs = got.value ?? [];
      loaded = true;
      emit();
    },

    /** The new collab, or null when the account changed while it was created. */
    async start(title: string, collaboratorIds: string[]): Promise<StoryCollabDTO | null> {
      const got = await forSession(() => api.create({ title: title.trim(), collaborator_ids: collaboratorIds }));
      if (!got) return null;
      put(got.value);
      return got.value;
    },

    async invite(id: string, userIds: string[]): Promise<void> {
      const got = await forSession(() => api.addMembers(id, userIds));
      if (got) replace(got.value);
    },

    /** Say yes to an invite. False when the account changed while it was sent. */
    async accept(id: string): Promise<boolean> {
      const got = await forSession(() => api.accept(id));
      if (!got) return false;
      replace(got.value);
      feedChanged();
      return true;
    },

    /**
     * The owner removing someone drops what they added from the story, so the
     * feed is read again. Leaving, or declining an invite, takes the collab off
     * this list, and what you added stays in the story.
     */
    async remove(id: string, userId: string, leaving: boolean): Promise<void> {
      const got = await forSession(() => api.removeMember(id, userId));
      if (!got) return;
      if (leaving) {
        collabs = collabs.filter((x) => x.id !== id);
      } else {
        collabs = collabs.map((x) =>
          x.id === id ? { ...x, contributors: x.contributors.filter((p) => p.user_id !== userId) } : x,
        );
        feedChanged();
      }
      emit();
    },

    async end(id: string): Promise<void> {
      const got = await forSession(() => api.end(id));
      if (!got) return;
      collabs = collabs.filter((x) => x.id !== id);
      emit();
      feedChanged();
    },

    /**
     * Take off the collabs that have ended. The list is fetched, then only
     * patched, so one that ran out stayed on the page, on the Stories tab and
     * in the invites badge until the next fetch. True when it changed.
     */
    dropExpired(now = Date.now()): boolean {
      const live = collabs.filter((c) => !(Date.parse(c.expires_at) <= now));
      if (live.length === collabs.length) return false;
      collabs = live;
      emit();
      return true;
    },

    /** When the next collab on the list ends, or null if none will. */
    nextExpiry(): number | null {
      let next: number | null = null;
      for (const c of collabs) {
        const at = Date.parse(c.expires_at);
        if (Number.isFinite(at) && (next === null || at < next)) next = at;
      }
      return next;
    },

    /**
     * Drop everything on sign-out or an account switch, and end the session
     * so answers to requests still in flight are thrown away.
     */
    reset(): void {
      session += 1;
      collabs = [];
      loaded = false;
      emit();
    },
  };
}
