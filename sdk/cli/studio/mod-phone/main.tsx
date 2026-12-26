import { useLayoutEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';

import { listen, read, tell } from './phone';
import { Screen } from './screen';
import { Wear } from './shims/theme';

function Phone() {
  const { look } = useSyncExternalStore(listen, read, read);
  const [top, bottom] = look.safe ?? [0, 0];
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--top', `${top}px`);
    style.setProperty('--bottom', `${bottom}px`);
  }, [top, bottom]);
  return (
    <Wear look={look}>
      <Screen key={look.lang} />
    </Wear>
  );
}
createRoot(document.getElementById('phone')!).render(<Phone />);
tell({ say: 'ready' });
