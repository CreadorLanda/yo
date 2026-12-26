import type { Both } from './piece.ts';

/**
 * Whether this page may run WebAssembly, which physics is made of. A game is a closed page, and its rules let that run by a word
 * that web views know since 97, and Safari since 16. An older one keeps it shut, and a world would never open.
 */
export function runsPhysics(): boolean {
  try {
    // The smallest one there is: its name and its version.
    new WebAssembly.Module(new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
    return true;
  } catch {
    return false;
  }
}

/** What there is to do about it, on the phone that this is. */
export function updates(agent: string): Both {
  const [pt, en] = /Android/.test(agent)
    ? ['Atualiza o Android System WebView na Play Store e volta a tentar.', 'Update Android System WebView in the Play Store and try again.']
    : /iPhone|iPad|iPod|Mac OS X.*Mobile/.test(agent)
      ? ['Atualiza o iOS nas Definições e volta a tentar.', 'Update iOS in Settings and try again.']
      : ['Atualiza o navegador e volta a tentar.', 'Update your browser and try again.'];
  return { pt: `Este mundo precisa de uma versão mais recente.\n${pt}`, en: `This world needs a newer version.\n${en}` };
}
