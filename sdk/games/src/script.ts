// For a page without a bundler: `<script src="zwo.js"></script>`, and then `zwo` is there for every script after it.
import type { StandIn } from './line';
import { roomOf } from './room';
import { createZwo } from './zwo';

type Page = Window & { zwo?: ReturnType<typeof createZwo>; zwoAlone?: { standIn: StandIn } };
const page = window as Page;
const here = (document.currentScript as HTMLScriptElement | null)?.src ?? '';

page.zwo = createZwo(
  () =>
    new Promise((done, no) => {
      const script = document.createElement('script');
      script.src = here.replace(/[^/]*$/, 'zwo-alone.js');
      script.onload = () => done(page.zwoAlone!);
      script.onerror = no;
      document.head.append(script);
    }),
  roomOf,
);
