/** A browser asks for the code to be typed. */
export const canScan = false;

export const Scanner = (_: { onCode: (text: string) => boolean; onGo: () => void; onType: () => void; onClose: () => void }) => null;
