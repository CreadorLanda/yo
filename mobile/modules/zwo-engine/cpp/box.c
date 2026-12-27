#include "box.h"

#include <math.h>
#include <pthread.h>
#include <sys/mman.h>
#include <time.h>
#if defined(__APPLE__)
#include <Security/SecRandom.h>
#else
#include <fcntl.h>
#include <unistd.h>
#endif

#include "box/box.h"

#define PAGE 65536u
#define WHOLE (BOX_AHEAD + BOX_BYTES + BOX_AHEAD)
/* Below this QuickJS says "out of memory" to the script, which can go on. Past it there is no more to give. */
#define MEMORY_MOST (28u << 20)
/* QuickJS counts its own stack, which is in the box and has 1 MB. */
#define CALLS_MOST (384u << 10)

/* The instance has to be the first thing in the first page: the memory is found from it. */
struct w2c_app {
  box_app app;
  void *with;
  box *of;
};
struct box {
  w2c_zwo in;
  struct w2c_app out;
  size_t stack;
  bool over;
};
_Static_assert(sizeof(struct box) <= BOX_AHEAD, "the instance does not fit in its page");

static uint8_t *memory_of(box *b) { return (uint8_t *)b + BOX_AHEAD; }

/* The box that this thread is in. There is one at a time: the app is never called back into. */
static _Thread_local box *inside;

void wasm_rt_trap(wasm_rt_trap_t why) { longjmp(inside->in.w2c_memory.out, (int)why); }

void wasm_rt_allocate_memory(wasm_rt_memory_t *m, uint64_t pages, uint64_t max_pages, bool is64, uint32_t page_size) {
  m->pages = pages;
  m->max_pages = max_pages;
  m->size = pages * PAGE;
}
uint64_t wasm_rt_grow_memory(wasm_rt_memory_t *m, uint64_t more) {
  uint64_t was = m->pages;
  if (more > m->max_pages - was) return (uint32_t)-1;
  m->pages = was + more;
  m->size = m->pages * PAGE;
  return was;
}
void wasm_rt_free_memory(wasm_rt_memory_t *m) {}
void wasm_rt_allocate_funcref_table(wasm_rt_funcref_table_t *t, uint32_t size, uint32_t max_size) {
  t->data = calloc(size, sizeof(wasm_rt_funcref_t));
  t->size = t->data ? size : 0;
  t->max_size = max_size;
}
void wasm_rt_free_funcref_table(wasm_rt_funcref_table_t *t) { free(t->data); }

/* What comes out of the box is an address and a length that a script may have made up. */
static const uint8_t *from(struct w2c_app *a, u32 at, u32 *length) {
  if (at >= BOX_BYTES) *length = 0;
  else if (*length > BOX_BYTES - at) *length = BOX_BYTES - at;
  return memory_of(a->of) + (at & BOX_MASK);
}

void w2c_app_say(struct w2c_app *a, u32 at, u32 length) {
  const uint8_t *text = from(a, at, &length);
  a->app.say(a->with, (const char *)text, length);
}
void w2c_app_failed(struct w2c_app *a, u32 at, u32 length) {
  const uint8_t *text = from(a, at, &length);
  a->app.failed(a->with, (const char *)text, length);
}
void w2c_app_drawn(struct w2c_app *a, u32 at, u32 length) {
  const uint8_t *bytes = from(a, at, &length);
  a->app.drawn(a->with, bytes, length);
}
void w2c_app_later(struct w2c_app *a, f64 ms) { a->app.later(a->with, ms); }

static double clock_ms(clockid_t which) {
  struct timespec t;
  clock_gettime(which, &t);
  return (double)t.tv_sec * 1e3 + (double)t.tv_nsec / 1e6;
}
f64 w2c_app_now(struct w2c_app *a) { return clock_ms(CLOCK_MONOTONIC); }
f64 w2c_app_date(struct w2c_app *a) { return clock_ms(CLOCK_REALTIME); }
void w2c_app_random(struct w2c_app *a, u32 at, u32 length) {
  uint8_t *bytes = (uint8_t *)from(a, at, &length);
#if defined(__APPLE__)
  (void)SecRandomCopyBytes(kSecRandomDefault, length, bytes);
#else
  int f = open("/dev/urandom", O_RDONLY | O_CLOEXEC);
  if (f < 0) return;
  while (length) {
    ssize_t n = read(f, bytes, length);
    if (n <= 0) break;
    bytes += n;
    length -= (u32)n;
  }
  close(f);
#endif
}

static box_end ended(box *b, int trap) {
  b->over = true;
  inside = NULL;
  if (trap == WASM_RT_TRAP_STOPPED) return BOX_STOPPED;
  return trap == WASM_RT_TRAP_EXHAUSTION ? BOX_TOO_DEEP : BOX_BROKE;
}

/* The rest runs in the box. Out of it comes how it went. */
#define IN_BOX(b, ...)                                                            \
  if ((b)->over) return BOX_STOPPED;                                              \
  inside = (b);                                                                   \
  (b)->in.w2c_memory.deepest = (uintptr_t)__builtin_frame_address(0) - (b)->stack; \
  int trap = setjmp((b)->in.w2c_memory.out);                                      \
  if (trap) return ended((b), trap);                                              \
  __VA_ARGS__;                                                                    \
  inside = NULL

/* A text in the box, with the zero that QuickJS wants after a script. 0 when there is no room. */
static u32 put(box *b, const char *text, size_t length) {
  if (length >= BOX_BYTES / 2) return 0;
  u32 at = w2c_zwo_alloc(&b->in, (u32)length + 1);
  if (!at || at >= BOX_BYTES - (u32)length - 1) return 0;
  memcpy(memory_of(b) + at, text, length);
  memory_of(b)[at + length] = 0;
  return at;
}

static box_end begin(box *b) {
  u32 bad = 1;
  IN_BOX(b, {
    w2c_zwo_0x5Finitialize(&b->in);
    bad = w2c_zwo_start(&b->in, MEMORY_MOST, CALLS_MOST);
  });
  return bad ? BOX_BROKE : BOX_FINE;
}

box *box_open(const box_app *app, void *with, size_t stack) {
  void *all = mmap(NULL, WHOLE, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
  if (all == MAP_FAILED) return NULL;
  box *b = all;
  b->out = (struct w2c_app){*app, with, b};
  b->stack = stack;
  mprotect((uint8_t *)all + BOX_AHEAD + BOX_BYTES + PAGE / 2, PAGE / 2, PROT_NONE);
  wasm2c_zwo_instantiate(&b->in, &b->out);
  if (!b->in.w2c_T0.data || begin(b) != BOX_FINE) {
    box_close(b);
    return NULL;
  }
  return b;
}

void box_close(box *b) {
  if (!b) return;
  wasm2c_zwo_free(&b->in);
  munmap(b, WHOLE);
}

box_end box_run(box *b, const char *name, const char *source, size_t length, bool module) {
  u32 bad = 0;
  IN_BOX(b, {
    u32 n = put(b, name, strlen(name)), s = put(b, source, length);
    if (!n || !s) wasm_rt_trap(WASM_RT_TRAP_OOB);
    bad = w2c_zwo_run(&b->in, n, s, (u32)length, module);
    w2c_zwo_drop(&b->in, n);
    w2c_zwo_drop(&b->in, s);
  });
  return bad ? BOX_THREW : BOX_FINE;
}

box_end box_shut(box *b) {
  IN_BOX(b, w2c_zwo_shut(&b->in));
  return BOX_FINE;
}

box_end box_tell(box *b, const char *text, size_t length) {
  u32 bad = 0;
  IN_BOX(b, {
    u32 t = put(b, text, length);
    if (!t) wasm_rt_trap(WASM_RT_TRAP_OOB);
    bad = w2c_zwo_tell(&b->in, t, (u32)length);
    w2c_zwo_drop(&b->in, t);
  });
  return bad ? BOX_THREW : BOX_FINE;
}

box_end box_wake(box *b) {
  u32 bad = 0;
  IN_BOX(b, bad = w2c_zwo_wake(&b->in));
  return bad ? BOX_THREW : BOX_FINE;
}

box_end box_frame(box *b, uint32_t view, double time) {
  u32 bad = 0;
  IN_BOX(b, bad = w2c_zwo_frame(&b->in, view, time));
  return bad ? BOX_THREW : BOX_FINE;
}

size_t box_used(box *b) { return b->over ? 0 : w2c_zwo_used(&b->in); }

void box_stop(box *b) { __atomic_store_n(&b->in.w2c_memory.stop, 1, __ATOMIC_RELAXED); }
