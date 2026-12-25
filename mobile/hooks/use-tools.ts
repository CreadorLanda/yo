import { useEffect, useMemo, useRef, useState } from 'react';

import { countOf, withLine, withTurn, type Line } from '@/data/creations/console';
import { runsHow, withSecond, type Health, type Second } from '@/data/creations/frames';
import { tellComputer, type ToComputer } from '@/data/creations/tell-computer';
import { thisPhone } from '@/data/this-phone';
import type { Probe } from '@/data/web-games/probe';
import { useStableCallback } from '@/hooks/use-stable-callback';

/** How often what was heard is put on the glass: a console that is drawn at each line is slower than what it is about. */
const DRAWN_MS = 120;

export type Tools = {
  lines: readonly Line[];
  clear: () => void;
  errors: number;
  seconds: readonly Second[];
  /** How long its first picture took, in ms. */
  opened: number | null;
  health: Health;
  hear: (m: Probe) => void;
  painted: (ms: number) => void;
};

/** What something under test says and how it runs, kept for the pill and its sheet, and sent to the computer it is made on. */
export function useTools(session: string | null, turn: number): Tools {
  const [lines, setLines] = useState<readonly Line[]>([]);
  const [seconds, setSeconds] = useState<readonly Second[]>([]);
  const [opened, setOpened] = useState<number | null>(null);
  const heard = useRef<readonly Line[]>([]);
  const drawing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const computer = useRef<ToComputer | null>(null);

  useEffect(() => {
    if (!session) return;
    const to = tellComputer(session, thisPhone());
    computer.current = to;
    return () => {
      computer.current = null;
      to.stop();
    };
  }, [session]);
  useEffect(() => () => clearTimeout(drawing.current), []);

  const draw = useStableCallback(() => {
    drawing.current ??= setTimeout(() => {
      drawing.current = undefined;
      setLines(heard.current);
    }, DRAWN_MS);
  });
  const last = useRef(turn);
  useEffect(() => {
    if (last.current === turn) return;
    // The first one has nothing before it to be told from.
    if (last.current) {
      heard.current = withTurn(heard.current, turn, Date.now());
      draw();
    }
    last.current = turn;
    setSeconds([]);
    setOpened(null);
  }, [turn, draw]);

  const hear = useStableCallback((m: Probe) => {
    if (m.type === 'frames') {
      setSeconds((was) => withSecond(was, m, Date.now()));
      computer.current?.frames(m);
      return;
    }
    heard.current = withLine(heard.current, m, Date.now());
    computer.current?.line(m);
    draw();
  });
  const painted = useStableCallback((ms: number) => setOpened(ms));
  const clear = useStableCallback(() => {
    heard.current = [];
    setLines([]);
  });
  const errors = useMemo(() => countOf(lines, 'error'), [lines]);
  const health = useMemo(() => runsHow(seconds, opened), [seconds, opened]);
  return { lines, clear, errors, seconds, opened, health, hear, painted };
}
