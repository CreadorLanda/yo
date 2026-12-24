import { useTable } from '@/components/play/table-theme';
import { SheetGlass } from '@/components/ui/sheet-glass';

/**
 * What a story, a post or a live is chosen on: who sees it, for how long, who
 * has seen it. None of it has a picture under it, so it is a screen of the app
 * like any other: the theme's ground, glass and text, light or dark. The colours
 * are the ones worked out for the games, which read at 4.5:1 in every theme.
 *
 * What is written over a picture or the camera keeps `CameraColors`.
 */
export { PlaceGround as PanelGround, useTable as usePanel, useTableStyles as usePanelStyles } from '@/components/play/table-theme';
export type { TableColors as PanelColors } from '@/data/play-theme';

/** The ground of a sheet that opens over a story. The sheet itself clips and has no colour. */
export function PanelGlass() {
  return <SheetGlass color={useTable().sheet} />;
}
