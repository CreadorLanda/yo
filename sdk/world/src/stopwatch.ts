/** Seconds since it was made, without those while it was stopped. `now`: milliseconds, and never backwards. */
export function stopwatch(now: () => number) {
  const from = now();
  let away = 0;
  let since: number | null = null;
  return {
    now: () => ((since ?? now()) - from - away) / 1000,
    stop() {
      since ??= now();
    },
    go() {
      if (since !== null) away += now() - since;
      since = null;
    },
  };
}
