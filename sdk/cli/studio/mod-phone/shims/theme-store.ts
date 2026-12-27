import type { FontFamilyId } from '@/data/theme-fonts';
import { useTheme } from './theme';

export const useThemeFontFamily = (): FontFamilyId => {
  const { layout } = useTheme();
  // The letters that come with the app are not on this computer.
  return layout.fontFamily === 'system' ? layout.fontFamily : 'system';
};
