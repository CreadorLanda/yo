// Turns engine.wasm into the C that is built into the app (../cpp/box), with wasm2c of WABT and
// three changes to what it writes:
//
//   - an address is cut to the size of the box instead of being compared with it, and the memory is
//     found from the instance itself (wasm-rt.h): half of what the checks cost goes away;
//   - every loop looks at a flag. Whatever a script gets QuickJS to do, it can be stopped;
//   - every call looks at how much is left of the stack of the thread.
//
//   node box.mjs <wasm2c> <engine.wasm> <folder>
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [wasm2c, wasm, out] = process.argv.slice(2);
for (const name of readdirSync(out)) if (/^box(_\d+|-impl)?\.[ch]$/.test(name)) rmSync(join(out, name));
execFileSync(wasm2c, [wasm, '-o', join(out, 'box.c'), '-n', 'zwo', '--num-outputs', '4']);

/** Exactly one place, or what wasm2c writes has changed and this has to be read again. */
function change(text, from, to, what) {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`${what}: found ${parts.length - 1} times, and not once`);
  return parts.join(to);
}
const between = (text, start, end) => {
  const a = text.indexOf(start);
  const b = text.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`nothing between ${start} and ${end}`);
  return text.slice(a, b + end.length);
};

/** A trick for the processors of servers. It is off here, and its lines are a tenth of the file. */
function withoutSegue(text) {
  let deep = 0;
  return text
    .split('\n')
    .filter((line) => {
      if (deep) deep += /^#if/.test(line) ? 1 : /^#endif/.test(line) ? -1 : 0;
      else if (/^#if WASM_RT_USE_SEGUE_FOR_THIS_MODULE/.test(line)) deep = 1;
      else return true;
      return false;
    })
    .join('\n');
}

const path = (name) => join(out, name);
let impl = readFileSync(path('box-impl.h'), 'utf8');
impl = change(impl, '#define MEM_ADDR(mem, addr, n) &((mem)->data[addr])', '#define MEM_ADDR(mem, addr, n) (BOX_MEMORY(mem) + ((uint32_t)(addr) & BOX_MASK))', 'addresses');
impl = change(
  impl,
  between(impl, '#if WASM_RT_STACK_DEPTH_COUNT', '#define FUNC_EPILOGUE\n#endif\n'),
  `#define FUNC_PROLOGUE                                                                                   \\
  if (UNLIKELY((uintptr_t)__builtin_frame_address(0) < instance->w2c_memory.deepest)) TRAP(EXHAUSTION);
#define FUNC_EPILOGUE
#define BOX_LOOK                                                                                \\
  do {                                                                                          \\
    if (UNLIKELY(__atomic_load_n(&instance->w2c_memory.stop, __ATOMIC_RELAXED))) TRAP(STOPPED); \\
  } while (0)
#define BOX_MEMORY(mem) ((uint8_t *)(mem) + (BOX_AHEAD - offsetof(w2c_zwo, w2c_memory)))
`,
  'the start of a function',
);
const check = between(impl, '#if WASM_RT_MEMCHECK_GUARD_PAGES\n#define MEMCHECK_DEFAULT32', '#endif\n');
impl = change(impl, check, '#define MEMCHECK_DEFAULT32(mem, a, t)\n', 'the check of an address');
impl = change(impl, '#include "box.h"\n', '#include "box.h"\n#define WASM_RT_CHECK_BASE(mem)\n', 'the header');
writeFileSync(path('box-impl.h'), impl);

let loops = 0;
for (const name of readdirSync(out)) {
  if (!/^box_\d+\.c$/.test(name)) continue;
  let text = readFileSync(path(name), 'utf8');
  text = withoutSegue(text);
  text = text.replace(/^(\s*var_L\d+:)\s*;?[ \t]*$/gm, (_, label) => (loops++, `${label} BOX_LOOK;`));
  writeFileSync(path(name), text);
}
if (loops < 1000) throw new Error(`only ${loops} loops were found`);
console.log(`${loops} loops can be stopped.`);
