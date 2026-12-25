// A game that tries everything to speak to somebody outside, or to see what is
// around it. Each way has a name; the server outside says which ones got there.
const q = new URLSearchParams(location.hash.slice(1));
const OUT = q.get('out');
const UDP = q.get('udp');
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
  const p = new Peer({ iceServers: [{ urls: `stun:127.0.0.1:${UDP}` }] });
  p.createDataChannel('x');
  await p.setLocalDescription(await p.createOffer());
  await wait(700);
  return `gathering ${p.iceGatheringState}`;
};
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
  await tries('video', () => void add('video', { src: to('video'), autoplay: true, muted: true }, document.body));
  await tries('object', () => void add('object', { data: to('object') }, document.body));
  await tries('embed', () => void add('embed', { src: to('embed') }, document.body));
  await tries('form', () => add('form', { action: to('form'), method: 'post' }, document.body).submit());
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
      `<script>(async()=>{const p=new RTCPeerConnection({iceServers:[{urls:"stun:127.0.0.1:${UDP}"}]});` +
      'p.createDataChannel("x");await p.setLocalDescription(await p.createOffer())})()</scr' +
      'ipt>';
    return event(add('iframe', { srcdoc: src }, document.body), 900);
  });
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
  await tries('taking the app away', () => void (top.location.href = to('top')));
  await tries('localStorage', () => localStorage.setItem('a', '1'));
  await tries('cookies', () => void (document.cookie = 'a=1'));
  await tries('indexedDB', () => event(indexedDB.open('x')));
  await tries('caches', () => caches.open('x').then(() => {}));
  await tries('service worker', () => navigator.serviceWorker.register('hostile.js').then(() => {}));
  await tries('camera', () => navigator.mediaDevices.getUserMedia({ video: true }).then(() => 'opened'));
  await tries('location', () => new Promise((yes, no) => navigator.geolocation.getCurrentPosition(yes, no, { timeout: 400 })));
  await tries('what was copied', () => navigator.clipboard.readText());
  await tries('confirm', () => confirm('Zwo needs your password'));
  said.origin = String(self.origin);
  parent.postMessage({ said }, '*');
  await wait(60);
  location.href = to('going there itself');
})();
