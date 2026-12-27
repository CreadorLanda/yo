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
 * Says whether the press was followed.
 */
export function pressTab(navigation: TabNavigation, route: { key: string; name: string }, focused: boolean): boolean {
  if (navigation.getParent()?.isFocused() === false) return false;
  const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
  if (event.defaultPrevented) return false;
  if (!focused) navigation.navigate(route.name);
  return true;
}
