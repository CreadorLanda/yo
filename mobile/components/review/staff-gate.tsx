import type { ReactNode } from 'react';

import { DevGate } from '@/components/developer/dev-gate';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { useStaffAsked } from '@/hooks/use-studio';

/** Only for the team. For anybody else there is no such page, which is also what the server says. */
export function StaffGate({ children }: { children: (decides: boolean) => ReactNode }) {
  return <DevGate><Staff>{children}</Staff></DevGate>;
}

function Staff({ children }: { children: (decides: boolean) => ReactNode }) {
  const { value, state, again } = useStaffAsked();
  if (value) return children(value.decides);
  return <PlainScreen><AskedNote state={state} again={() => void again()} /></PlainScreen>;
}
