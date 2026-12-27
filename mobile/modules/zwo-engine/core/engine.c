/*
 * What runs inside the box: QuickJS, and the few doors between it and the app.
 *
 * This file and QuickJS are compiled to WebAssembly (build.sh). In a browser that
 * runs as it is. On a phone it is turned back into C, where every address is held
 * to the 32 MB of the box. So nothing in here is trusted by what is outside, not
 * even QuickJS: whoever finds a fault in it is still in the box.
 *
 * QuickJS is included and not linked, because one thing is done to it that it has
 * no function for: once the script is in, the compiler is taken away.
 */
#include "quickjs-amalgam.c"

#define DOOR(name) __attribute__((export_name(#name)))
#define APP(name) __attribute__((import_module("app"), import_name(#name)))

/* What the app does for the script. All text is UTF-8 with its length. */
extern void app_say(const char *text, uint32_t length) APP(say);
extern void app_drawn(const uint8_t *bytes, uint32_t length) APP(drawn);
/* In how many milliseconds to be woken. Less than zero: not at all. */
extern void app_later(double ms) APP(later);
extern double app_now(void) APP(now);
extern double app_date(void) APP(date);
extern void app_random(uint8_t *bytes, uint32_t length) APP(random);
extern void app_failed(const char *text, uint32_t length) APP(failed);

static JSRuntime *rt;
static JSContext *ctx;
/* What the runtime handed over: how to be told something, to draw, to wake, and to end a turn. */
static JSValue hear, draw, wake, over;
/* The modules a script may import, by name. */
static JSValue modules;

#define LOST_MOST 8
/* Promises that failed with nobody listening, until the end of the turn. */
static struct { JSValue promise, reason; } lost[LOST_MOST];
static int lost_count;

DOOR(alloc) void *zwo_alloc(uint32_t n) { return malloc(n); }
DOOR(drop) void zwo_drop(void *p) { free(p); }

static void fail_with(JSValue error) {
  size_t length = 0;
  JSValue stack = JS_UNDEFINED;
  const char *what = JS_ToCStringLen(ctx, &length, error), *where = NULL;
  if (JS_IsError(error)) {
    stack = JS_GetPropertyStr(ctx, error, "stack");
    if (JS_IsString(stack)) where = JS_ToCString(ctx, stack);
  }
  DynBuf text;
  js_dbuf_init(ctx, &text);
  dbuf_put(&text, (const uint8_t *)(what ? what : "?"), what ? length : 1);
  if (where && *where) {
    dbuf_putc(&text, '\n');
    dbuf_putstr(&text, where);
  }
  if (!dbuf_error(&text)) app_failed((const char *)text.buf, (uint32_t)text.size);
  else app_failed("out of memory", 13);
  dbuf_free(&text);
  if (what) JS_FreeCString(ctx, what);
  if (where) JS_FreeCString(ctx, where);
  JS_FreeValue(ctx, stack);
  if (JS_HasException(ctx)) JS_FreeValue(ctx, JS_GetException(ctx));
}

static int fail(void) {
  JSValue error = JS_GetException(ctx);
  fail_with(error);
  JS_FreeValue(ctx, error);
  return 1;
}

static void on_rejection(JSContext *c, JSValueConst promise, JSValueConst reason, bool handled, void *_) {
  if (!handled) {
    if (lost_count == LOST_MOST) return;
    lost[lost_count].promise = JS_DupValue(c, promise);
    lost[lost_count++].reason = JS_DupValue(c, reason);
    return;
  }
  for (int i = 0; i < lost_count; i++)
    if (JS_IsStrictEqual(c, lost[i].promise, promise)) {
      JS_FreeValue(c, lost[i].promise);
      JS_FreeValue(c, lost[i].reason);
      lost[i] = lost[--lost_count];
      return;
    }
}

/* What was put off, until there is no more of it. */
static int jobs(void) {
  for (JSContext *who;;) {
    int more = JS_ExecutePendingJob(rt, &who);
    if (more < 0) return fail();
    if (!more) return 0;
  }
}

#define ROUNDS_MOST 100

/* The end of a turn. The runtime sends what it has, which may put something else off, and so on. */
static int finish(void) {
  int bad = jobs();
  for (int round = 0; !bad && round < ROUNDS_MOST && JS_IsFunction(ctx, over); round++) {
    JSValue more = JS_Call(ctx, over, JS_UNDEFINED, 0, NULL);
    if (JS_IsException(more)) bad = fail();
    else {
      int again = JS_ToBool(ctx, more);
      JS_FreeValue(ctx, more);
      bad = jobs();
      if (!again) break;
    }
  }
  while (lost_count) {
    lost_count--;
    fail_with(lost[lost_count].reason);
    JS_FreeValue(ctx, lost[lost_count].promise);
    JS_FreeValue(ctx, lost[lost_count].reason);
  }
  return bad;
}

static JSValue js_say(JSContext *c, JSValueConst this, int argc, JSValueConst *argv) {
  size_t length;
  const char *text = JS_ToCStringLen(c, &length, argv[0]);
  if (!text) return JS_EXCEPTION;
  app_say(text, (uint32_t)length);
  JS_FreeCString(c, text);
  return JS_UNDEFINED;
}

static JSValue js_later(JSContext *c, JSValueConst this, int argc, JSValueConst *argv) {
  double ms;
  if (JS_ToFloat64(c, &ms, argv[0])) return JS_EXCEPTION;
  app_later(ms);
  return JS_UNDEFINED;
}

static JSValue js_now(JSContext *c, JSValueConst this, int argc, JSValueConst *argv) { return JS_NewFloat64(c, app_now()); }

static JSValue js_module(JSContext *c, JSValueConst this, int argc, JSValueConst *argv) {
  const char *name = JS_ToCString(c, argv[0]);
  if (!name) return JS_EXCEPTION;
  int bad = JS_SetPropertyStr(c, modules, name, JS_DupValue(c, argv[1]));
  JS_FreeCString(c, name);
  return bad < 0 ? JS_EXCEPTION : JS_UNDEFINED;
}

static JSValue js_ends(JSContext *c, JSValueConst this, int argc, JSValueConst *argv) {
  JSValue *ends[] = {&hear, &draw, &wake, &over};
  for (int i = 0; i < 4; i++) {
    JS_FreeValue(c, *ends[i]);
    *ends[i] = JS_DupValue(c, argv[i]);
  }
  return JS_UNDEFINED;
}

static int fill_module(JSContext *c, JSModuleDef *m) {
  JSAtom name = JS_GetModuleName(c, m);
  JSValue all = JS_GetProperty(c, modules, name);
  JS_FreeAtom(c, name);
  JSPropertyEnum *keys;
  uint32_t count;
  if (JS_GetOwnPropertyNames(c, &keys, &count, all, JS_GPN_STRING_MASK | JS_GPN_ENUM_ONLY)) return -1;
  int bad = 0;
  for (uint32_t i = 0; i < count && !bad; i++) {
    const char *key = JS_AtomToCString(c, keys[i].atom);
    bad = !key || JS_SetModuleExport(c, m, key, JS_GetProperty(c, all, keys[i].atom));
    if (key) JS_FreeCString(c, key);
  }
  JS_FreePropertyEnum(c, keys, count);
  JS_FreeValue(c, all);
  return bad ? -1 : 0;
}

/* A script imports what the runtime brought, and nothing else: there is nowhere to fetch from. */
static JSModuleDef *load_module(JSContext *c, const char *name, void *_) {
  JSValue all = JS_GetPropertyStr(c, modules, name);
  if (!JS_IsObject(all)) {
    JS_FreeValue(c, all);
    JS_ThrowReferenceError(c, "there is no module \"%s\" in Zwo", name);
    return NULL;
  }
  JSModuleDef *m = JS_NewCModule(c, name, fill_module);
  JSPropertyEnum *keys;
  uint32_t count;
  if (m && !JS_GetOwnPropertyNames(c, &keys, &count, all, JS_GPN_STRING_MASK | JS_GPN_ENUM_ONLY)) {
    for (uint32_t i = 0; i < count; i++) {
      const char *key = JS_AtomToCString(c, keys[i].atom);
      if (key) JS_AddModuleExport(c, m, key);
      if (key) JS_FreeCString(c, key);
    }
    JS_FreePropertyEnum(c, keys, count);
  }
  JS_FreeValue(c, all);
  return m;
}

/* The name as it is written: there are no folders in here. */
static char *same_name(JSContext *c, const char *_, const char *name, void *__) { return js_strdup(c, name); }

DOOR(start) int zwo_start(uint32_t memory_most, uint32_t stack_most) {
  rt = JS_NewRuntime();
  if (!rt) return 1;
  JS_SetMemoryLimit(rt, memory_most);
  JS_SetMaxStackSize(rt, stack_most);
  JS_SetGCThreshold(rt, 1 << 20);
  JS_SetModuleLoaderFunc(rt, same_name, load_module, NULL);
  JS_SetHostPromiseRejectionTracker(rt, on_rejection, NULL);
  ctx = JS_NewContext(rt);
  if (!ctx) return 1;
  modules = JS_NewObjectProto(ctx, JS_NULL);
  hear = draw = wake = over = JS_UNDEFINED;
  JSValue app = JS_NewObject(ctx), all = JS_GetGlobalObject(ctx);
  JS_SetPropertyStr(ctx, app, "say", JS_NewCFunction(ctx, js_say, "say", 1));
  JS_SetPropertyStr(ctx, app, "later", JS_NewCFunction(ctx, js_later, "later", 1));
  JS_SetPropertyStr(ctx, app, "now", JS_NewCFunction(ctx, js_now, "now", 0));
  JS_SetPropertyStr(ctx, app, "module", JS_NewCFunction(ctx, js_module, "module", 2));
  JS_SetPropertyStr(ctx, app, "ends", JS_NewCFunction(ctx, js_ends, "ends", 4));
  JS_SetPropertyStr(ctx, all, "__app", app);
  JS_FreeValue(ctx, all);
  return 0;
}

/* From here on nothing can be made out of text: `eval`, `Function` and the like throw. */
DOOR(shut) void zwo_shut(void) { ctx->eval_internal = NULL; }

/*
 * The runtime first, as a plain script, and then what the creator wrote, as a module. `source` ends in a zero.
 * The module is read whole, then the compiler goes, and only then does its first line run.
 */
DOOR(run) int zwo_run(const char *name, const char *source, uint32_t length, uint32_t module) {
  JSValue got = JS_Eval(ctx, source, length, name, (module ? JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY : JS_EVAL_TYPE_GLOBAL) | JS_EVAL_FLAG_STRICT);
  if (module && !JS_IsException(got)) {
    zwo_shut();
    got = JS_EvalFunction(ctx, got);
  }
  if (JS_IsException(got)) return fail();
  int bad = finish();
  /* A module that waits for something goes on later. One that failed says so here. */
  if (!bad && module && JS_PromiseState(ctx, got) == JS_PROMISE_REJECTED) bad = 1;
  JS_FreeValue(ctx, got);
  return bad;
}

static int call(JSValue which, int argc, JSValue *argv) {
  JSValue got = JS_Call(ctx, which, JS_UNDEFINED, argc, (JSValueConst *)argv);
  for (int i = 0; i < argc; i++) JS_FreeValue(ctx, argv[i]);
  if (JS_IsException(got)) return fail();
  JS_FreeValue(ctx, got);
  return finish();
}

DOOR(tell) int zwo_tell(const char *text, uint32_t length) {
  JSValue said = JS_NewStringLen(ctx, text, length);
  if (JS_IsException(said)) return fail();
  return call(hear, 1, &said);
}

DOOR(wake) int zwo_wake(void) { return call(wake, 0, NULL); }

/* One picture of a Canvas. What is drawn comes back through `drawn`, as numbers. */
DOOR(frame) int zwo_frame(uint32_t view, double time) {
  JSValueConst args[] = {JS_NewInt32(ctx, (int32_t)view), JS_NewFloat64(ctx, time)};
  JSValue got = JS_Call(ctx, draw, JS_UNDEFINED, 2, args);
  if (JS_IsException(got)) return fail();
  size_t offset, length, each, size;
  if (JS_IsObject(got)) {
    JSValue buffer = JS_GetTypedArrayBuffer(ctx, got, &offset, &length, &each);
    if (JS_IsException(buffer)) {
      JS_FreeValue(ctx, got);
      return fail();
    }
    uint8_t *bytes = JS_GetArrayBuffer(ctx, &size, buffer);
    if (bytes) app_drawn(bytes + offset, (uint32_t)length);
    JS_FreeValue(ctx, buffer);
  }
  JS_FreeValue(ctx, got);
  return finish();
}

DOOR(used) uint32_t zwo_used(void) { return (uint32_t)rt->malloc_state.malloc_size; }

/*
 * The library of C reaches the system through these. There is no system in here:
 * a clock and chance come from the app, and files do not exist.
 */
#define NO_SUCH_FILE 8
int32_t __imported_wasi_snapshot_preview1_clock_time_get(int32_t id, int64_t _, int32_t out) {
  *(uint64_t *)out = (uint64_t)((id ? app_now() : app_date()) * 1e6);
  return 0;
}
int32_t __imported_wasi_snapshot_preview1_random_get(int32_t out, int32_t length) {
  app_random((uint8_t *)out, (uint32_t)length);
  return 0;
}
int32_t __imported_wasi_snapshot_preview1_fd_close(int32_t a) { return NO_SUCH_FILE; }
int32_t __imported_wasi_snapshot_preview1_fd_fdstat_get(int32_t a, int32_t b) { return NO_SUCH_FILE; }
int32_t __imported_wasi_snapshot_preview1_fd_seek(int32_t a, int64_t b, int32_t c, int32_t d) { return NO_SUCH_FILE; }
int32_t __imported_wasi_snapshot_preview1_fd_write(int32_t a, int32_t b, int32_t c, int32_t d) { return NO_SUCH_FILE; }
_Noreturn void __imported_wasi_snapshot_preview1_proc_exit(int32_t code) { __builtin_trap(); }
