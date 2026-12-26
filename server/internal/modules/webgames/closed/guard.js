// Runs before the first line of a game, in every page of it. WebRTC sends packets
// that no rule of a page stops, so its names are taken away for good. The browser's
// own boxes and windows go too: inside the app they would look like the app speaking.
//
// A frame is a new window, with all of it back, and the rules let one hold a page
// written in its place (`srcdoc`). So no frame stays. What is put in the page is
// looked at when the script that put it there ends, and a frame only loads after
// that. What a script cannot see is not let in: shadow trees are looked at from
// their birth, and the ways to make one out of a string are shut.
(() => {
  const own = Function.prototype.call.bind(Function.prototype.bind, Function.prototype.call);
  const { defineProperty, getOwnPropertyNames } = Object;
  const fix = (on, name, value) => {
    try {
      defineProperty(on, name, { value, writable: false, configurable: false });
    } catch {}
  };
  const shut = (name, value) => fix(window, name, value);
  for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'RTCSessionDescription', 'RTCIceCandidate', 'WebTransport'])
    shut(name);
  shut('alert', () => {});
  shut('confirm', () => false);
  shut('prompt', () => null);
  shut('print', () => {});
  shut('open', () => null);

  // The game may change any tool of the page later, and what every object begins with. These are kept as they
  // are now, and what is handed to them says all of it.
  const all = { __proto__: null, childList: true, subtree: true };
  const Watch = MutationObserver;
  const watch = own(Watch.prototype.observe);
  const first = { doc: own(Document.prototype.querySelector), part: own(DocumentFragment.prototype.querySelector) };
  const parent = own(Object.getOwnPropertyDescriptor(Node.prototype, 'parentNode').get);
  const take = own(Node.prototype.removeChild);
  const keep = (root, find) => {
    const sweep = () => {
      for (let it; (it = find(root, 'iframe,frame,frameset,object,embed,fencedframe,portal'));) take(parent(it), it);
    };
    watch(new Watch(sweep), root, all);
  };
  keep(document, first.doc);
  const attach = own(Element.prototype.attachShadow);
  fix(Element.prototype, 'attachShadow', function (how) {
    // A copy of a shadow tree would come to the page without being looked at.
    const root = attach(this, {
      __proto__: null,
      mode: how.mode,
      delegatesFocus: !!how.delegatesFocus,
      slotAssignment: how.slotAssignment ?? 'named',
      clonable: false,
      serializable: false,
    });
    keep(root, first.part);
    return root;
  });
  const parse = own(DOMParser.prototype.parseFromString);
  fix(DOMParser.prototype, 'parseFromString', function (text, type) {
    return parse(this, text, type);
  });
  const no = () => {
    throw new TypeError('A game cannot do this in Zwo');
  };
  for (const on of [Element.prototype, ShadowRoot.prototype, DocumentFragment.prototype, Document.prototype, Document])
    for (const name of getOwnPropertyNames(on)) if (/HTMLUnsafe$/.test(name)) fix(on, name, no);
  for (const name of ['write', 'writeln', 'open']) {
    fix(Document.prototype, name, no);
    fix(HTMLDocument.prototype, name, no);
  }

  // A page that the game makes and goes to by itself would have no guard.
  const url = own(URL.createObjectURL);
  const type = own(Object.getOwnPropertyDescriptor(Blob.prototype, 'type').get);
  const slice = own(Blob.prototype.slice);
  const size = own(Object.getOwnPropertyDescriptor(Blob.prototype, 'size').get);
  const PLAIN = /^(image\/(?!svg)|audio\/|video\/|font\/|text\/(javascript|css|plain)|application\/(javascript|json|wasm|octet-stream))/;
  const exec = own(RegExp.prototype.exec);
  const Page = URL;
  fix(URL, 'createObjectURL', (it) => {
    let kind;
    try {
      kind = type(it);
    } catch {
      return url(Page, it);
    }
    return url(Page, exec(PLAIN, kind) ? it : slice(it, 0, size(it), 'application/octet-stream'));
  });
  // A small window over the others, where a browser has it, is a new window too.
  shut('documentPictureInPicture');
})();
