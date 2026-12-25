// Three.js tidies up with these two, and a web view that was never updated since 2020 has neither. Without the tidying it
// works all the same. This file has to be the first one that is imported.
globalThis.FinalizationRegistry ??= class {
  register() {}
  unregister() {}
} as never;
globalThis.WeakRef ??= class {
  constructor(private readonly it: object) {}
  deref() {
    return this.it;
  }
} as never;
