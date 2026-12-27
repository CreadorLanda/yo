import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';
import type { NativeSyntheticEvent, StyleProp, ViewStyle } from 'react-native';

/**
 * What the camera at the back sees, and the text of a QR code in it.
 *
 * It is a view of our own because the camera of the app reads no codes on
 * Android, and because the kits that do either phone home or come with a model
 * of several megabytes. iOS reads codes by itself (AVFoundation). On Android the
 * pictures come from CameraX, which is already in the app, and are read by ZXing,
 * on the phone. Nothing is kept, and no picture leaves the view.
 *
 * The permission to use the camera has to be there before it is shown.
 */
export type QrScannerProps = {
  /** The camera is on. Off, the last picture stays. */
  active: boolean;
  torch: boolean;
  /** Many times a second, for as long as the code is in sight. */
  onCode: (e: NativeSyntheticEvent<{ text: string }>) => void;
  /** `none`: there is no camera. `busy`: something else has it, or it did not open. */
  onTrouble: (e: NativeSyntheticEvent<{ why: 'none' | 'busy' }>) => void;
  style?: StyleProp<ViewStyle>;
};

/** Null in a browser, and in a build from before this module: the code is typed there. */
export const QrScanner: ComponentType<QrScannerProps> | null = requireOptionalNativeModule('QrScanner') ? requireNativeView<QrScannerProps>('QrScanner') : null;
