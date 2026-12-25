type TabNavigation = {
  emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };
  navigate: (name: string) => void;
  getParent: () => { isFocused: () => boolean } | undefined;
};

/**
 * A press on a tab, whichever way the bar is drawn.
 *
 * The bar can still be touched under a page that is coming in over it. Going to
 * a tab from there would take that page away half way in, without asking it.
 */
export function pressTab(navigation: TabNavigation, route: { key: string; name: string }, focused: boolean) {
  if (navigation.getParent()?.isFocused() === false) return;
  const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
  if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
}
