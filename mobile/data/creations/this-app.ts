import Constants from 'expo-constants';

/**
 * What this app has for creations to be made with. `modules`: the first number
 * of the version of each module of `@zwosocial/mod` that is in it. A mod made
 * for another one waits for the app to be updated.
 */
export const MOD_MODULES: Readonly<Record<string, number>> = {
  '@zwosocial/mod': 1,
  '@zwosocial/mod/chat': 1,
  '@zwosocial/mod/ui': 1,
  // What a compiler writes in the place of the JSX. Some tools list it with the others.
  '@zwosocial/mod/jsx-runtime': 1,
  '@zwosocial/mod/game': 1,
  '@zwosocial/mod/storage': 1,
  '@zwosocial/mod/net': 1,
  '@zwosocial/mod/device': 1,
};

export const thisApp = () => ({ version: Constants.expoConfig?.version ?? '0.0.0', modules: MOD_MODULES });
