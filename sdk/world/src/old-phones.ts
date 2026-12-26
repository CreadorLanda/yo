// three.js tidies up with these two, and a web view that was never updated since 2020 has neither. Without the tidying it
// works all the same. This has to come before three.js, so it is the first thing that `index.ts` brings.
const all = globalThis as { FinalizationRegistry?: unknown; WeakRef?: unknown };
all.FinalizationRegistry ??= class {
  register() {}
  unregister() {}
};
all.WeakRef ??= class {
  constructor(private readonly it: object) {}
  deref() {
    return this.it;
  }
};
