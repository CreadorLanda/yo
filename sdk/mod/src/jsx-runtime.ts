import { Fragment, jsx, type Component, type Element, type Key } from './runtime/tree';

export { Fragment, jsx };
export const jsxs = jsx;
export const jsxDEV = jsx;

export declare namespace JSX {
  type ElementType = string | Component<never>;
  interface ElementChildrenAttribute { children: unknown }
  interface IntrinsicAttributes { key?: Key }
  // There is no HTML here: what can be written in small letters is nothing.
  interface IntrinsicElements { [name: string]: never }
}
export type { Element };
