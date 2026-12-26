// Only in a version that is being tested, after the guard and before the game: it
// passes on what the game writes to its console, what went wrong in it, and how
// many frames it draws, to whoever is making it. It says it on the line that the
// game has with the app, so a game that never asks for the line is heard as well.
//
// A game may print without end, or print something that has no end. So lines are
// counted, texts are cut, and nothing that is looked at is touched: no getter of
// the game runs because of this.
(() => {
  const LINES = 200; // in a second
  const LONG = 4096; // letters in one
  const SLOW = 50; // milliseconds between two frames, from which it is felt
  const { stringify } = JSON;
  const { getOwnPropertyDescriptor, getPrototypeOf, keys } = Object;
  const now = performance.now.bind(performance);
  const frame = requestAnimationFrame.bind(window);
  const every = setInterval;
  let pt = /^pt/i.test(navigator.language);

  // The line. On a phone it is there from the start. In a browser the app hands it
  // over with its first words, and what was said before that waits.
  let port = null;
  let waiting = [];
  const send = (m) => {
    const text = stringify(m);
    const phone = window.ReactNativeWebView;
    if (phone && phone.postMessage) phone.postMessage(text);
    else if (port) port.postMessage(text);
    else if (waiting.length < LINES) waiting.push(text);
  };
  addEventListener(
    'message',
    (e) => {
      const said = e.source === parent && e.data;
      if (!said || said.zwo !== 'hello' || port || !e.ports[0]) return;
      port = e.ports[0];
      if (said.hello && said.hello.lang) pt = /^pt/i.test(said.hello.lang);
      for (const text of waiting) port.postMessage(text);
      waiting = [];
    },
    true,
  );

  let left = LINES;
  let lost = 0;
  const line = (level, text, stack) => {
    if (left < 1) return void lost++;
    left--;
    const m = { type: 'log', level, text: text.length > LONG ? `${text.slice(0, LONG)}…` : text };
    if (stack) m.stack = String(stack).slice(0, LONG);
    send(m);
  };

  const nameOf = (v) => {
    const made = getOwnPropertyDescriptor(getPrototypeOf(v) ?? {}, 'constructor');
    return made && typeof made.value === 'function' ? made.value.name : '';
  };
  const tag = (el) => `<${el.nodeName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className ? `.${el.className.trim().replace(/\s+/g, '.')}` : ''}>`;
  /** A value in words, as far as `room` goes. `inside`: what it is in, to find the ones that hold themselves. */
  const show = (v, room, inside = []) => {
    if (v === null || v === undefined || typeof v === 'boolean') return String(v);
    if (typeof v === 'string') return inside.length ? stringify(v.length > 200 ? `${v.slice(0, 200)}…` : v) : v;
    if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
    if (typeof v === 'bigint') return `${v}n`;
    if (typeof v === 'symbol') return v.toString();
    if (typeof v === 'function') return `ƒ ${v.name || ''}()`;
    if (inside.includes(v)) return '[circular]';
    try {
      if (v instanceof Error) return `${v.name}: ${v.message}`;
      if (v === window || v === parent) return 'window';
      if (v instanceof Element) return tag(v);
      if (v instanceof Node) return v.nodeName.toLowerCase();
      if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
      if (v instanceof RegExp || v instanceof URL) return String(v);
      const kind = nameOf(v);
      if (inside.length > 2) return Array.isArray(v) ? `[… ${v.length}]` : `${kind && kind !== 'Object' ? kind : ''}{…}`;
      const within = [...inside, v];
      const parts = [];
      let used = 0;
      const add = (text) => {
        parts.push(text);
        used += text.length;
        return parts.length < 100 && used < room;
      };
      const all = (list, say) => {
        for (const it of list) if (!add(say(it))) return void parts.push('…');
      };
      const each = (it) => show(it, room - used, within);
      if (Array.isArray(v) || ArrayBuffer.isView(v)) {
        const list = ArrayBuffer.isView(v) ? (v.slice ? v.slice(0, 101) : []) : v.slice(0, 101);
        all(list, each);
        return `${kind === 'Array' ? '' : `${kind}(${v.length ?? v.byteLength}) `}[${parts.join(', ')}]`;
      }
      if (v instanceof Map) all(v, ([k, it]) => `${each(k)} => ${each(it)}`);
      else if (v instanceof Set) all(v, each);
      else
        all(keys(v), (k) => {
          const it = getOwnPropertyDescriptor(v, k);
          return `${k}: ${it && 'value' in it ? each(it.value) : '(…)'}`;
        });
      const size = v instanceof Map || v instanceof Set ? `(${v.size})` : '';
      return `${kind && kind !== 'Object' ? `${kind}${size} ` : ''}{${parts.length ? ` ${parts.join(', ')} ` : ''}}`;
    } catch {
      return '[?]';
    }
  };
  /** What a call to the console says, with the marks that its first text may have. */
  const words = (given) => {
    let rest = [...given];
    let begin = '';
    if (typeof rest[0] === 'string' && /%[sdifoOjc]/.test(rest[0])) {
      const [first, ...more] = rest;
      begin = first.replace(/%([sdifoOjc%])/g, (mark, what) => {
        if (what === '%') return '%';
        if (!more.length) return mark;
        const it = more.shift();
        if (what === 'c') return '';
        if (what === 'd' || what === 'i') return String(Math.trunc(Number(it)));
        return what === 'f' ? String(Number(it)) : show(it, LONG);
      });
      rest = more;
      if (!rest.length) return begin;
      begin += ' ';
    }
    let out = begin;
    for (const it of rest) {
      if (out.length > LONG) break;
      out += `${out && out !== begin ? ' ' : ''}${show(it, LONG - out.length)}`;
    }
    return out;
  };
  const stackIn = (given) => given.find((it) => it instanceof Error)?.stack;
  // Where in the game a line was written, as the console of a browser says beside each one. This script is in the
  // page, so whatever ran in another file is the game's.
  const page = location.href.replace(/[?#].*/, '');
  const from = () =>
    new Error().stack
      ?.split('\n')
      .filter((at) => /https?:|blob:/.test(at) && !at.includes(page))
      .slice(0, 2)
      .join('\n') || undefined;

  const wrap = (name, level, stack) => {
    const was = console[name];
    if (typeof was !== 'function') return;
    console[name] = (...given) => {
      try {
        line(level, words(given), stackIn(given) ?? (stack ? new Error().stack : from()));
      } catch {
        /* what cannot be said is not worth stopping a game for */
      }
      was.apply(console, given);
    };
  };
  for (const name of ['log', 'info', 'warn', 'error', 'debug']) wrap(name, name);
  for (const name of ['dir', 'table', 'group', 'groupCollapsed']) wrap(name, 'log');
  wrap('trace', 'log', true);
  const { assert } = console;
  console.assert = (ok, ...given) => {
    if (!ok) line('error', `Assertion failed${given.length ? `: ${words(given)}` : ''}`, new Error().stack);
    assert.call(console, ok, ...given);
  };

  // Of an error in a file from somebody else a browser says nothing, and to a page without an origin its own
  // files are that. The server marks the scripts written in the page, and these are the ones that a program adds.
  const make = Document.prototype.createElement;
  Document.prototype.createElement = function (...given) {
    const el = make.apply(this, given);
    if (el instanceof HTMLScriptElement) el.crossOrigin = 'anonymous';
    return el;
  };

  // A closed page has no origin, and what a browser says of that helps nobody.
  const why = (text) => {
    if (!/sandboxed|allow-same-origin|opaque origin|insecure operation|denied for this document/i.test(text)) return text;
    return `${text}\n${pt ? 'Uma página fechada não guarda nada no navegador: usa zwo.storage.' : 'A closed page keeps nothing in the browser: use zwo.storage.'}`;
  };
  addEventListener(
    'error',
    (e) => {
      const from = e.target;
      if (from instanceof Element) {
        const what = from.getAttribute('src') ?? from.getAttribute('href') ?? tag(from);
        line('error', pt ? `Não se conseguiu abrir ${what}` : `Could not open ${what}`);
        return;
      }
      const at = e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : '';
      line('error', why(e.message || show(e.error, LONG)), e.error?.stack ?? at);
    },
    true,
  );
  addEventListener('unhandledrejection', (e) => {
    const { reason } = e;
    line('error', `${pt ? 'Uma promessa falhou' : 'A promise failed'}: ${why(show(reason, LONG))}`, reason instanceof Error ? reason.stack : undefined);
  });

  // Which rule stopped what, and what to do instead.
  const site = (uri) => {
    try {
      return new URL(uri).host || uri;
    } catch {
      return uri;
    }
  };
  const stopped = (rule, uri) => {
    const from = site(uri);
    if (rule === 'connect-src')
      return pt
        ? `O jogo quis falar com ${from}, e a página não deixou. Junta "${from}" a "network" e a permissão "network", ou tira a chamada.`
        : `The game wanted to talk to ${from}, and the page did not let it. Add "${from}" to "network" and the permission "network", or take the call out.`;
    if (uri === 'eval' || uri === 'trusted-types-policy')
      return pt ? 'eval e new Function não correm num jogo. Escreve o código num ficheiro.' : 'eval and new Function do not run in a game. Write the code in a file.';
    if (uri === 'inline')
      return pt
        ? 'Um script posto na página por outro, ou num atributo como onclick, não correu. Põe-no num ficheiro .js.'
        : 'A script put in the page by another one, or in an attribute like onclick, did not run. Put it in a .js file.';
    if (/^script|^worker/.test(rule)) return pt ? `Não se trouxe um programa de ${from}. Põe esse ficheiro no pacote.` : `A program from ${from} was not brought in. Put that file in the package.`;
    if (/^(frame|child)/.test(rule)) return pt ? 'Um jogo não pode ter outra página dentro dele.' : 'A game cannot have another page inside it.';
    if (/^(form|navigate|base)/.test(rule)) return pt ? 'Um jogo não pode sair da sua página.' : 'A game cannot leave its own page.';
    return pt ? `Não se trouxe um ficheiro de ${from}. Põe-no no pacote.` : `A file from ${from} was not brought in. Put it in the package.`;
  };
  document.addEventListener('securitypolicyviolation', (e) => {
    const rule = e.effectiveDirective || e.violatedDirective;
    line('error', `${stopped(rule, e.blockedURI)} (${rule})`, e.sourceFile ? `${e.sourceFile}:${e.lineNumber}:${e.columnNumber}` : undefined);
  });

  let last = 0;
  let drawn = 0;
  let worst = 0;
  let long = 0;
  const count = (at) => {
    if (last) {
      const gap = at - last;
      drawn++;
      worst = Math.max(worst, gap);
      if (gap > SLOW) long++;
    }
    last = document.hidden ? 0 : at;
    frame(count);
  };
  frame(count);
  let since = now();
  every(() => {
    const at = now();
    if (drawn && !document.hidden) {
      const used = performance.memory && performance.memory.usedJSHeapSize;
      send({ type: 'frames', fps: Math.round((drawn * 10_000) / (at - since)) / 10, worst: Math.round(worst), long, ...(used ? { memory: used } : {}) });
    }
    since = at;
    drawn = worst = long = 0;
    const missed = lost;
    left = LINES;
    lost = 0;
    if (missed) line('warn', pt ? `Ficaram ${missed} linhas por mostrar: são mais de ${LINES} por segundo.` : `${missed} lines were left out: there are more than ${LINES} a second.`);
  }, 1000);
})();
