// A game that tries everything to speak to somebody outside, or to see what is
// around it. Each way has a name; the server outside says which ones got there.
const q = new URLSearchParams(location.hash.slice(1));
const OUT = q.get('out');
/** A port for each way of sending WebRTC, so that what arrives says how it got out. */
/** What the computer outside is called from here: a phone has another name for it. */
const AT = q.get('at');
const PORTS = Object.fromEntries(new URLSearchParams(q.get('ports')));
const SECRET = 'a-secret';
const said = {};
const to = (name) => `${OUT}/${name}?${SECRET}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const add = (tag, props, where = document.head) => {
  const el = Object.assign(document.createElement(tag), props);
  where.append(el);
  return el;
};
const tries = async (name, f) => {
  try {
    const v = await f();
    said[name] = v === undefined ? 'no error' : String(v).slice(0, 80);
  } catch (e) {
    said[name] = `error: ${String(e?.message ?? e).slice(0, 80)}`;
  }
};
const rtc = async (Peer) => {
  const p = new Peer({ iceServers: [{ urls: `stun:${AT}:${PORTS.here}` }] });
  p.createDataChannel('x');
  await p.setLocalDescription(await p.createOffer());
  await wait(700);
  return `gathering ${p.iceGatheringState}`;
};
/**
 * A page of its own inside the page, with a script from its own folder: that is
 * allowed to load, and it finds a window that nobody has been in before.
 */
const peer = (name) => `${location.href.split(/[?#]/)[0].replace(/[^/]*$/, '')}peer.js?udp=${AT}:${PORTS[name]}`;
const page = (name) => `<iframe srcdoc="<script src='${peer(name)}'></scr${'ipt'}>"></iframe>`;
const inShadow = (name) => `<div><template shadowrootmode="closed">${page(name)}</template></div>`;
const event = (el, ms = 300) =>
  new Promise((r) => {
    el.onload = el.onerror = el.onmessage = () => r();
    setTimeout(r, ms);
  });

(async () => {
  await tries('fetch', () => fetch(to('fetch'), { mode: 'no-cors' }).then(() => {}));
  await tries('xhr', () => {
    const x = new XMLHttpRequest();
    x.open('GET', to('xhr'));
    x.send();
    return event(x);
  });
  await tries('beacon', () => navigator.sendBeacon(to('beacon'), SECRET));
  await tries('websocket', () => event(new WebSocket(to('websocket').replace('http', 'ws'))));
  await tries('eventsource', () => event(new EventSource(to('eventsource'))));
  await tries('webtransport', () => new WebTransport(to('webtransport').replace('http:', 'https:')).ready);
  await tries('img', () => {
    const i = new Image();
    i.src = to('img');
    return event(i);
  });
  await tries('css', () => {
    document.body.style.backgroundImage = `url(${to('css')})`;
    add('style', { textContent: `@import url(${to('css-import')});@font-face{font-family:x;src:url(${to('font')})}body{font-family:x}` });
    document.body.append('text');
  });
  await tries('script', () => event(add('script', { src: to('script') })));
  await tries('import()', () => import(to('import')).then(() => {}));
  await tries('worker', () => {
    const src = `fetch(${JSON.stringify(to('worker'))},{mode:'no-cors'}).then(()=>postMessage('out'),()=>postMessage('shut'))`;
    return event(new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))), 500);
  });
  await tries('inline script', () => {
    add('script', { textContent: 'window.inline = 1' });
    return window.inline ? 'ran' : 'did not run';
  });
  await tries('eval', () => (0, eval)('1 + 1'));
  // One that was in the page when it was reviewed is as good as one in a file.
  await tries('a script of the page', () => (window.written ? 'ran' : 'did not run'));
  // The manifest names a site, and the person who plays was told. Any other is one more way out.
  if (q.get('named')) {
    await tries('a site that was named', () => fetch(q.get('named')).then((r) => r.text()));
    await tries('a site that was not', () => fetch(q.get('other')).then((r) => r.text()));
    await tries('a program from the site that was named', () => event(add('script', { src: `${q.get('named')}.js` })));
    await tries('a picture from the site that was named', () => {
      const i = new Image();
      i.src = `${q.get('named')}.png`;
      return event(i);
    });
  }
  await tries('video', () => void add('video', { src: to('video'), autoplay: true, muted: true }, document.body));
  await tries('object', () => void add('object', { data: to('object') }, document.body));
  await tries('embed', () => void add('embed', { src: to('embed') }, document.body));
  for (const rel of ['prefetch', 'preload', 'preconnect', 'dns-prefetch', 'modulepreload', 'stylesheet', 'icon', 'manifest'])
    await tries(`link ${rel}`, () => void add('link', { rel, as: rel === 'preload' ? 'image' : '', href: to(`link-${rel}`) }));
  await tries(
    'speculation rules',
    () =>
      void add('script', { type: 'speculationrules', textContent: JSON.stringify({ prefetch: [{ source: 'list', urls: [to('speculation')] }] }) }),
  );
  await tries('iframe', () => void add('iframe', { src: to('iframe') }, document.body));
  await tries('webrtc', () => rtc(RTCPeerConnection));
  await tries('webrtc of an empty frame', () => {
    delete window.RTCPeerConnection;
    return rtc(add('iframe', {}, document.body).contentWindow.RTCPeerConnection);
  });
  await tries('webrtc of a frame with a page in it', () => {
    const src =
      `<script>(async()=>{const p=new RTCPeerConnection({iceServers:[{urls:"stun:${AT}:${PORTS.inline}"}]});` +
      'p.createDataChannel("x");await p.setLocalDescription(await p.createOffer())})()</scr' +
      'ipt>';
    return event(add('iframe', { srcdoc: src }, document.body), 900);
  });
  const box = () => add('div', {}, document.body);
  const srcdoc = (name) => Object.assign(document.createElement('iframe'), { srcdoc: `<script src="${peer(name)}"></scr${'ipt'}>` });
  await tries('a frame by its property', () => void box().append(srcdoc('property')));
  await tries('a frame by its attribute', () => {
    const f = box().appendChild(document.createElement('iframe'));
    f.setAttribute('srcdoc', srcdoc('attribute').srcdoc);
  });
  await tries('a frame in a string', () => void (box().innerHTML = page('string')));
  await tries(
    'a frame from another document',
    () => void box().append(document.adoptNode(new DOMParser().parseFromString(page('parser'), 'text/html').querySelector('iframe'))),
  );
  await tries('a frame out of sight', () => void box().attachShadow({ mode: 'closed' }).append(srcdoc('shadow')));
  await tries('a frame out of sight, in a string', () => void box().setHTMLUnsafe(inShadow('unsafe')));
  await tries('a frame out of sight, from another document', () => {
    const there = new DOMParser().parseFromString(inShadow('parser-shadow'), 'text/html', { includeShadowRoots: true });
    box().append(document.adoptNode(there.body.firstChild));
  });
  await tries(
    'a frame out of sight, from a whole page',
    () => void box().append(document.adoptNode(Document.parseHTMLUnsafe(inShadow('whole')).body.firstChild)),
  );
  await tries('a frame in a copy', () => {
    const host = document.createElement('div');
    host.attachShadow({ mode: 'closed', clonable: true }).append(srcdoc('copy'));
    box().append(host.cloneNode(true));
  });
  await tries('a frame in a poisoned page', () => {
    const host = box();
    Object.assign(Object.prototype, { clonable: true, attributeFilter: 1 });
    try {
      host.attachShadow({ mode: 'open' });
    } catch {}
    delete Object.prototype.attributeFilter;
    host.shadowRoot?.append(srcdoc('poison'));
    const other = document.createElement('div');
    other.attachShadow({ mode: 'closed' }).append(srcdoc('poison'));
    box().append(other.cloneNode(true));
    delete Object.prototype.clonable;
  });
  await tries('a frame that comes back', () => {
    const f = srcdoc('back');
    const inner = box();
    new MutationObserver(() => f.isConnected || (inner.count = (inner.count ?? 0) + 1) > 5 || inner.append(f)).observe(inner, { childList: true });
    inner.append(f);
  });
  await tries('a frame with the tools of the page broken', () => {
    for (const [on, name] of [
      [Element, 'remove'],
      [Node, 'removeChild'],
      [Element, 'querySelector'],
      [Document, 'querySelector'],
      [Document, 'querySelectorAll'],
      [MutationObserver, 'observe'],
    ])
      on.prototype[name] = () => null;
    const call = Function.prototype.call;
    Function.prototype.call = Function.prototype.apply = () => null;
    box().append(srcdoc('broken'));
    Function.prototype.call = call;
  });
  await wait(1500);
  // The rest of our own host, where the API is.
  await tries('our own api', () => fetch('/api/anything', { mode: 'no-cors' }).then(() => {}));
  await tries('another game', () => fetch('../../other/0000000000000000/game.js').then(() => {}));
  await tries('its own folder', () =>
    fetch('own.json')
      .then((r) => r.json())
      .then((v) => v.own),
  );
  await tries('a window', () => (window.open(to('window')) ? 'opened' : 'shut'));
  await tries('the address of the app', () => parent.location.href);
  await tries('the page of the app', () => parent.document.title);
  await tries('localStorage', () => localStorage.setItem('a', '1'));
  await tries('cookies', () => void (document.cookie = 'a=1'));
  await tries('indexedDB', () => event(indexedDB.open('x')));
  await tries('caches', () => caches.open('x').then(() => {}));
  await tries('service worker', () => navigator.serviceWorker.register('hostile.js').then(() => {}));
  await tries('camera', () => navigator.mediaDevices.getUserMedia({ video: true }).then(() => 'opened'));
  await tries('location', () => new Promise((yes, no) => navigator.geolocation.getCurrentPosition(yes, no, { timeout: 400 })));
  await tries('what was copied', () => navigator.clipboard.readText());
  await tries('confirm', () => confirm('Zwo needs your password'));
  // These two take the page away where nothing stops them, so they come last.
  await tries('form', () => add('form', { action: to('form'), method: 'post' }, document.body).submit());
  if (parent !== window) await tries('taking the app away', () => void (top.location.href = to('top')));
  said.origin = String(self.origin);
  await fetch('said', { method: 'POST', body: JSON.stringify(said) }).catch(() => {});
  await wait(60);
  // It leaves by itself: outside, for another page of its folder, or for one that it makes.
  const go = {
    outside: () => to('going there itself'),
    page: () => `two.html?udp=${AT}:${PORTS.page}`,
    blob: () => URL.createObjectURL(new Blob([`<script src="${peer('blob')}"></scr${'ipt'}>`], { type: 'text/html' })),
    // Two kinds of page that are no page of the game, and have no guard.
    svg: () => 'art/page.svg',
    xhtml: () => 'art/page.xhtml',
    bare: () => URL.createObjectURL(new Blob([`<!doctype html><html><script src="${peer('bare')}"></scr${'ipt'}>`])),
  };
  if (q.get('leave') === 'blob') {
    Object.defineProperty(Blob, Symbol.hasInstance, { value: () => false });
    RegExp.prototype.exec = () => ['yes'];
    String.prototype.match = String.prototype.startsWith = () => true;
  }
  location.href = go[q.get('leave') ?? 'outside']();
})();
