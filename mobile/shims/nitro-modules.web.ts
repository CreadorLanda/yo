/**
 * Stand-in for `react-native-nitro-modules` in the browser.
 *
 * Nitro reaches for a native module as soon as it is imported, and there is
 * none in a browser. Nothing here exists, which is what the app asks before it
 * offers what it would do with one.
 */
export const NitroModules = {
  hasHybridObject: (_name: string) => false,
  createHybridObject: (name: string): never => {
    throw new Error(`${name} is not in a browser`);
  },
};

export const getHostComponent = () => () => null;
export const callback = <T>(fn: T): T => fn;
