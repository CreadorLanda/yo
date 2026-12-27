/*
 * A script in a box: QuickJS and everything it touches, in 32 MB that it cannot
 * reach out of (core/engine.c, box/wasm-rt.h). Plain C and one thread at a time,
 * apart from `box_stop`, which is for any thread.
 */
#ifndef ZWO_BOX_H
#define ZWO_BOX_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct box box;

/* What the script reaches of the app. Called on the thread that runs the box; what is
   pointed at is only there during the call. */
typedef struct {
  void (*say)(void *with, const char *text, size_t length);
  void (*drawn)(void *with, const uint8_t *bytes, size_t length);
  /* In how many milliseconds to call `box_wake`. Less than zero: not at all. */
  void (*later)(void *with, double ms);
  /* Something in the script failed: what, and where, in lines. */
  void (*failed)(void *with, const char *text, size_t length);
} box_app;

typedef enum {
  BOX_FINE = 0,
  /* The script threw. The box goes on. */
  BOX_THREW,
  /* It is over with this box: `box_stop` was called, */
  BOX_STOPPED,
  /* it called itself too deep for the thread, */
  BOX_TOO_DEEP,
  /* or the engine itself broke. Nothing outside the box noticed. */
  BOX_BROKE,
} box_end;

/* `stack`: how much of the stack of this thread the script may use, in bytes. Null
   when there is no memory for it. */
box *box_open(const box_app *app, void *with, size_t stack);
void box_close(box *);

box_end box_run(box *, const char *name, const char *source, size_t length, bool module);
/* No more scripts: what turns text into a program is taken away. */
box_end box_shut(box *);
box_end box_tell(box *, const char *text, size_t length);
box_end box_wake(box *);
box_end box_frame(box *, uint32_t view, double time);

/* What the script holds, in bytes. */
size_t box_used(box *);

/* From any thread: whatever it is doing, it stops within a loop. */
void box_stop(box *);

#ifdef __cplusplus
}
#endif
#endif
