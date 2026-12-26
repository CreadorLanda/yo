/** Node has it, and its types do not say so. The pages of the Studio have those of the browser. */
declare namespace WebAssembly {
  class Memory {
    readonly buffer: ArrayBuffer;
  }
  interface Instance {
    readonly exports: Record<string, unknown>;
  }
  function compile(bytes: BufferSource): Promise<Module>;
  function instantiate(module: Module, imports?: object): Promise<Instance>;
}
type BufferSource = ArrayBufferView | ArrayBuffer;
