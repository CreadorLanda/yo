import { CameraColors } from '@/constants/theme';
import { contrast } from '@/data/color-math';

/**
 * What to write with on a colour someone picked, like the ring of a
 * close-friends list: white where it reads, dark where it does not. Words need
 * 4.5:1; an icon does with 3.
 */
export const inkOn = (color: string, needs = 4.5): string =>
  contrast(CameraColors.onStage, color) >= needs ? CameraColors.onStage : CameraColors.stage;
