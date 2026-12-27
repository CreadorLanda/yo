/*
 * What the C made from engine.wasm (core/box.mjs) needs around it, and no more.
 *
 * A box is one piece of memory: a page for its own things, 32 MB that the script
 * may use, and a page that nobody touches.
 *
 *   | instance, 64 KB | the memory of the script, 32 MB | 64 KB |
 *
 * Every address the script makes is cut to the 25 bits of those 32 MB, so whatever it
 * works out, it lands inside. That costs one `and`, asks nothing of the system, and
 * leaves no address outside that could even be written down.
 */
#ifndef ZWO_BOX_WASM_RT_H
#define ZWO_BOX_WASM_RT_H

#include <setjmp.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#ifdef __cplusplus
extern "C" {
#endif

#define BOX_BYTES (32u << 20)
#define BOX_MASK (BOX_BYTES - 1u)
#define BOX_AHEAD 65536u

#define UNLIKELY(x) __builtin_expect(!!(x), 0)
#define LIKELY(x) __builtin_expect(!!(x), 1)
#define wasm_rt_memcpy __builtin_memcpy

#define WASM_RT_THREAD_LOCAL

typedef enum {
  WASM_RT_TRAP_NONE,
  WASM_RT_TRAP_OOB,
  WASM_RT_TRAP_INT_OVERFLOW,
  WASM_RT_TRAP_DIV_BY_ZERO,
  WASM_RT_TRAP_INVALID_CONVERSION,
  WASM_RT_TRAP_UNREACHABLE,
  WASM_RT_TRAP_CALL_INDIRECT,
  WASM_RT_TRAP_NULL_REF,
  WASM_RT_TRAP_EXHAUSTION,
  /* Ours: somebody outside said stop. */
  WASM_RT_TRAP_STOPPED,
} wasm_rt_trap_t;

typedef enum { WASM_RT_I32, WASM_RT_I64, WASM_RT_F32, WASM_RT_F64, WASM_RT_V128, WASM_RT_FUNCREF, WASM_RT_EXTERNREF } wasm_rt_type_t;

typedef void (*wasm_rt_function_ptr_t)(void);
typedef const char *wasm_rt_func_type_t;
typedef struct wasm_rt_tailcallee_t {
  void (*fn)(void **instance, void *stack, struct wasm_rt_tailcallee_t *next);
} wasm_rt_tailcallee_t;
typedef struct {
  wasm_rt_func_type_t func_type;
  wasm_rt_function_ptr_t func;
  wasm_rt_tailcallee_t func_tailcallee;
  void *module_instance;
} wasm_rt_funcref_t;
#define wasm_rt_funcref_null_value ((wasm_rt_funcref_t){NULL, NULL, {NULL}, NULL})
typedef void *wasm_rt_externref_t;
#define wasm_rt_externref_null_value ((wasm_rt_externref_t)NULL)

typedef struct {
  /* How much of the 32 MB is in use so far. */
  uint64_t size;
  uint64_t pages, max_pages;
  /* Looked at in every loop and every call. Another thread sets it. */
  volatile uint32_t stop;
  /* No call goes below this address of the thread's own stack. */
  uintptr_t deepest;
  jmp_buf out;
} wasm_rt_memory_t;

typedef struct {
  wasm_rt_funcref_t *data;
  uint32_t max_size;
  uint32_t size;
} wasm_rt_funcref_table_t;
/* Not used by the engine. What wasm2c writes names it all the same. */
typedef struct {
  wasm_rt_externref_t *data;
  uint32_t max_size;
  uint32_t size;
} wasm_rt_externref_table_t;

__attribute__((noreturn)) void wasm_rt_trap(wasm_rt_trap_t);
static inline bool wasm_rt_is_initialized(void) { return true; }
void wasm_rt_allocate_memory(wasm_rt_memory_t *, uint64_t pages, uint64_t max_pages, bool is64, uint32_t page_size);
uint64_t wasm_rt_grow_memory(wasm_rt_memory_t *, uint64_t pages);
void wasm_rt_free_memory(wasm_rt_memory_t *);
void wasm_rt_allocate_funcref_table(wasm_rt_funcref_table_t *, uint32_t size, uint32_t max_size);
void wasm_rt_free_funcref_table(wasm_rt_funcref_table_t *);

#ifdef __cplusplus
}
#endif
#endif
