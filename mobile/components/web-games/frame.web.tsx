import { createElement, useEffect, useImperativeHandle, useRef } from 'react';

import type { FrameProps } from '@/components/web-games/frame-props';
import { readHeard } from '@/data/web-games/bridge';

const ruled = new Set<string>();
/**
 * From here on, frames of this page only ever go to where our games are. A
 * closed frame can do nothing to the page around it, but it can still go
 * somewhere else by itself, with whatever it knows in the address.
 * games/tests/closed.mjs holds a game that tries to this rule.
 */
function onlyFramesOf(origin: string) {
  if (ruled.has(origin)) return;
  ruled.add(origin);
  const rule = document.createElement('meta');
  rule.httpEquiv = 'Content-Security-Policy';
  rule.content = `frame-src ${origin}`;
  document.head.appendChild(rule);
}

/** A game in a frame with no origin: it has a line to this page, and nothing else. */
export function WebGameFrame({ ref, game, hello, onSaid }: FrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const line = useRef<MessagePort | null>(null);
  const now = useRef({ hello, onSaid });
  useEffect(() => {
    now.current = { hello, onSaid };
  });
  useImperativeHandle(ref, () => ({ say: (m) => line.current?.postMessage(m) }), []);

  useEffect(() => {
    onlyFramesOf(new URL(game.page).origin);
    const met = (e: MessageEvent) => {
      const there = frame.current?.contentWindow;
      if (!there || e.source !== there || line.current || readHeard(e.data)?.type !== 'here') return;
      const { port1, port2 } = new MessageChannel();
      line.current = port1;
      port1.onmessage = (m) => now.current.onSaid(m.data);
      there.postMessage({ zwo: 'hello', hello: now.current.hello() }, '*', [port2]);
    };
    window.addEventListener('message', met);
    return () => {
      window.removeEventListener('message', met);
      line.current?.close();
      line.current = null;
    };
  }, [game.page]);

  return createElement('iframe', {
    ref: frame,
    src: game.page,
    title: game.name,
    sandbox: 'allow-scripts',
    allow: '',
    referrerPolicy: 'no-referrer',
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 },
  });
}
