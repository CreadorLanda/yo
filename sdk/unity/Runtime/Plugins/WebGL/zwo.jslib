// Between C# and zwo-engine.js, which the page of the game brings (WebGLTemplates/Zwo). Everything goes and comes as text.
// What the game hears waits here until C# asks for it, once in each frame.
var ZwoLibrary = {
  $zwo: {
    heard: [],
    // The helpers that Emscripten has for text are not there in every version that Unity came with. These are.
    write: function (words) {
      if (words === undefined || words === null) return 0;
      var bytes = new TextEncoder().encode(words);
      var at = _malloc(bytes.length + 1);
      HEAPU8.set(bytes, at);
      HEAPU8[at + bytes.length] = 0;
      return at;
    },
    read: function (at) {
      var end = at;
      while (HEAPU8[end]) end++;
      return new TextDecoder().decode(HEAPU8.slice(at, end));
    },
  },
  ZwoOpen__deps: ['$zwo'],
  ZwoOpen: function () {
    if (!window.zwoEngine) return 0;
    window.zwoEngine.hear(function (words) { zwo.heard.push(words); });
    return 1;
  },
  ZwoHeard__deps: ['$zwo', 'malloc'],
  ZwoHeard: function () { return zwo.write(zwo.heard.shift()); },
  ZwoLook__deps: ['$zwo', 'malloc'],
  ZwoLook: function () { return zwo.write(window.zwoEngine.look()); },
  ZwoKept__deps: ['$zwo', 'malloc'],
  ZwoKept: function () { return zwo.write(window.zwoEngine.kept()); },
  ZwoAsk__deps: ['$zwo'],
  ZwoAsk: function (id, what, given) { window.zwoEngine.ask(id, zwo.read(what), zwo.read(given)); },
  ZwoCan__deps: ['$zwo'],
  ZwoCan: function (what) { return window.zwoEngine.can(zwo.read(what)) ? 1 : 0; },
  ZwoKeep__deps: ['$zwo'],
  ZwoKeep: function (key, value) { return window.zwoEngine.keep(zwo.read(key), zwo.read(value)) ? 1 : 0; },
  ZwoDrop__deps: ['$zwo'],
  ZwoDrop: function (key) { window.zwoEngine.drop(zwo.read(key)); },
  ZwoRoom__deps: ['$zwo'],
  ZwoRoom: function (ops) { window.zwoEngine.room(zwo.read(ops)); },
  ZwoLeave: function () { window.zwoEngine.leave(); },
  ZwoHaptic__deps: ['$zwo'],
  ZwoHaptic: function (kind) { window.zwoEngine.haptic(zwo.read(kind)); },
  ZwoProgress: function (done) { window.zwoEngine.progress(done); },
  ZwoPainted: function () { window.zwoEngine.painted(); },
  ZwoExit: function () { window.zwoEngine.exit(); },
  ZwoPixels: function () { return window.devicePixelRatio || 1; },
};
mergeInto(LibraryManager.library, ZwoLibrary);
