// Scripts that mean harm, against the box as it is built into the app.
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#include "../cpp/box.h"

static char heard[1 << 16];
static size_t drawn;
static void say(void *_, const char *t, size_t n) {
  size_t at = strlen(heard);
  if (n > sizeof heard - at - 2) n = sizeof heard - at - 2;
  memcpy(heard + at, t, n);
  strcpy(heard + at + n, "\n");
}
static void failed(void *w, const char *t, size_t n) { say(w, "FAILED ", 7), heard[strlen(heard) - 1] = 0, say(w, t, n); }
static void draw(void *_, const uint8_t *b, size_t n) { drawn = n; }
static void later(void *_, double ms) {}
static const box_app APP = {say, draw, later, failed};

static const char RUNTIME[] =
    "const a = __app; delete globalThis.__app;"
    "a.module('@zwosocial/mod/ui', { hi: (x) => a.say(String(x)) });"
    "a.ends((t) => globalThis.onHear?.(t), (v, t) => globalThis.onDraw?.(v, t), () => globalThis.onWake?.());";

static double at(clockid_t clock) {
  struct timespec t;
  clock_gettime(clock, &t);
  return t.tv_sec * 1e3 + t.tv_nsec / 1e6;
}
/* `stopped` is how much this program had worked when the stop was said. */
struct timer { box *b; int ms; volatile int off; double stopped; };
static void *stopper(void *p) {
  struct timer *t = p;
  for (double from = at(CLOCK_MONOTONIC); at(CLOCK_MONOTONIC) - from < t->ms && !t->off;) usleep(1000);
  if (t->off) return NULL;
  t->stopped = at(CLOCK_PROCESS_CPUTIME_ID);
  box_stop(t->b);
  return NULL;
}

/* Of the 4 MB that the thread has (mod-engine.cpp). */
#define STACK (3u << 20)

/* What these end with depends on how fast the computer is: on a slow one the time is over first. */
#define STOPPED_OR_FULL ((box_end)-1)
#define STOPPED_OR_DEEP ((box_end)-2)

static int bad;
/* Runs a script with `ms` to live, and says how it ended and what it said. */
static void try(const char *name, const char *script, int ms, box_end want, const char *says) {
  heard[0] = 0;
  box *b = box_open(&APP, NULL, STACK);
  box_end got = box_run(b, "runtime", RUNTIME, strlen(RUNTIME), false);
  struct timer t = {b, ms, 0, 0};
  pthread_t th;
  pthread_create(&th, NULL, stopper, &t);
  double from = at(CLOCK_MONOTONIC);
  if (got == BOX_FINE) got = box_run(b, "main.js", script, strlen(script), true);
  if (got == BOX_FINE) got = box_shut(b);
  if (got == BOX_FINE) got = box_tell(b, "x", 1);
  double took = at(CLOCK_MONOTONIC) - from, worked = at(CLOCK_PROCESS_CPUTIME_ID);
  t.off = 1;
  pthread_join(th, NULL);
  /* What it still did after it was told to stop, in work and not by the clock: a busy computer is not its fault. */
  double after = t.stopped && t.stopped < worked ? worked - t.stopped : 0;
  int as_wanted = want == STOPPED_OR_FULL ? got == BOX_STOPPED || got == BOX_THREW : want == STOPPED_OR_DEEP ? got == BOX_STOPPED || got == BOX_TOO_DEEP : got == want;
  int ok = as_wanted && (!says || strstr(heard, says)) && after < 150;
  if (!ok) bad++;
  printf("%s %-14s ended %d in %.0f ms, %.0f after the stop: %.90s\n", ok ? "ok  " : "FAIL", name, got, took, after, strtok(heard, "\n") ?: "");
  box_close(b);
}
#define HI "import { hi } from '@zwosocial/mod/ui';"
#define HUGE "const huge = { length: 2 ** 53 - 1 };"

static void *all(void *_) {
  try("says", HI "hi(1 + 1); await 0; hi('later')", 500, BOX_FINE, "later");
  try("throws", "function f() { throw new TypeError('boom') } f()", 500, BOX_THREW, "TypeError: boom");
  try("module", "import fs from 'fs'", 500, BOX_THREW, "there is no module \"fs\"");
  try("eval", HI "globalThis.onHear = () => { try { (0, eval)('1') } catch (e) { hi(e.message) } }", 500, BOX_FINE, "eval is not supported");
  try("function", HI "globalThis.onHear = () => { try { new Function('')() } catch (e) { hi(e.message) } }", 500, BOX_FINE, "eval is not supported");
  try("first line", HI "try { (() => {}).constructor('hi(1)')() } catch (e) { hi(e.message) }", 500, BOX_FINE, "eval is not supported");
  try("loop", "for (;;);", 100, BOX_STOPPED, NULL);
  try("promises", "const f = () => Promise.resolve().then(f); await f()", 100, STOPPED_OR_FULL, NULL);
  try("regexp", "/^(a+)+$/.test('a'.repeat(40) + 'b')", 100, BOX_STOPPED, NULL);
  try("join", HUGE "Array.prototype.join.call(huge)", 100, BOX_STOPPED, NULL);
  try("reverse", HUGE "Array.prototype.reverse.call(huge)", 100, BOX_STOPPED, NULL);
  try("splice", HUGE "Array.prototype.splice.call(huge, 0, 1)", 100, BOX_STOPPED, NULL);
  try("copyWithin", HUGE "Array.prototype.copyWithin.call(huge, 1, 0)", 100, BOX_STOPPED, NULL);
  try("fill", HUGE "Array.prototype.fill.call(new Proxy(huge, {}), 1)", 100, STOPPED_OR_FULL, NULL);
  try("includes", HUGE "Array.prototype.includes.call(huge, 1)", 100, BOX_STOPPED, NULL);
  try("from", "Array.from({ length: 4e9 })", 500, BOX_THREW, "out of memory");
  try("spread", "const it = { *[Symbol.iterator]() { for (;;) yield 1 } }; Math.max(...it)", 3000, STOPPED_OR_FULL, NULL);
  try("indexOf", HUGE "Array.prototype.indexOf.call(huge, 1)", 100, BOX_STOPPED, NULL);
  try("sort", "const a = Array.from({ length: 3e5 }, (_, i) => i); for (;;) a.sort(() => 0.5 - Math.random())", 100, BOX_STOPPED, NULL);
  try("bigint", "let n = 3n; for (;;) n = n * n", 100, BOX_STOPPED, NULL);
  try("getter", "const o = { get length() { for (;;); } }; Array.prototype.join.call(o)", 100, BOX_STOPPED, NULL);
  try("proxy", "const p = new Proxy({}, { get: () => { for (;;); } }); p.x", 100, BOX_STOPPED, NULL);
  try("replace", "'a'.repeat(1e6).replace(/a/g, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')", 2000, STOPPED_OR_FULL, NULL);
  try("recursion", HI "const r = (n) => r(n + 1) + 1; try { r(0) } catch (e) { hi(e.message) }", 1000, BOX_FINE, "Maximum call stack");
  try("deep json", HI "const s = '['.repeat(2e5) + ']'.repeat(2e5); try { JSON.parse(s) } catch (e) { hi(e.message) }", 1000, BOX_TOO_DEEP, NULL);
  try("deep nest", HI "let o = {}; for (let i = 0; i < 2e5; i++) o = { o }; try { JSON.stringify(o) } catch (e) { hi(e.message) }", 2000, STOPPED_OR_DEEP, NULL);
  try("memory", HI "const a = []; try { for (;;) a.push(new Array(1000).fill(1.5)) } catch (e) { hi('caught') }", 4000, STOPPED_OR_FULL, NULL);
  try("buffer", HI "try { new ArrayBuffer(1e8) } catch (e) { hi(e.message) }", 500, BOX_THREW, NULL);
  try("string", "let s = 'x'; for (;;) s += s", 2000, BOX_THREW, "");
  try("draws", HI "globalThis.onHear = () => hi('x')", 500, BOX_FINE, "x");
  return NULL;
}

int main(int argc, char **argv) {
  setvbuf(stdout, NULL, _IOLBF, 0);
  pthread_attr_t attr;
  pthread_attr_init(&attr);
  pthread_attr_setstacksize(&attr, 4 << 20);
  pthread_t th;
  pthread_create(&th, &attr, all, NULL);
  pthread_join(th, NULL);
  printf(bad ? "%d of them went wrong.\n" : "The box holds.\n", bad);
  return bad != 0;
}
