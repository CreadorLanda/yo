/** The dark a picture is shown on, in either theme. */
const DARK = '#050609';

/**
 * How the system brings in a page that opens in place (see zoom-door): it does
 * not, wherever the page can move by itself over what is behind it.
 *
 * On an iPhone it stays a page of the stack. Presented over the one behind it
 * would show it for free, but the app's dialogs, banners and calls come up from
 * the root, and an iPhone gives the root nothing to come up on while something
 * is presented.
 */
export function storyRoute(os: string, zoom: string | undefined) {
  const base = { headerShown: false, gestureEnabled: false } as const;
  if (os === 'android' || (os === 'web' && zoom)) {
    return {
      ...base,
      presentation: 'transparentModal' as const,
      animation: 'none' as const,
      contentStyle: { backgroundColor: 'transparent' },
    };
  }
  return {
    ...base,
    animation: zoom && os === 'ios' ? ('none' as const) : ('slide_from_bottom' as const),
    contentStyle: { backgroundColor: DARK },
  };
}

/**
 * A page that comes up over another. An iPhone could present it, and must not, for the reason above: nothing that the root
 * asks would be seen over it, and since dialogs come one at a time, one that nobody sees holds back all of the others.
 * `whole`: it has its own way out, and no finger from the edge takes it away.
 */
export function overRoute(os: string, whole = false) {
  if (os === 'ios') return { headerShown: false, animation: 'slide_from_bottom', gestureEnabled: !whole } as const;
  return { headerShown: false, presentation: whole ? 'fullScreenModal' : 'modal' } as const;
}
