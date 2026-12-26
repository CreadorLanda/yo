// Between C# and zwo-engine.js, which the page of the game brings (WebGLTemplates/Zwo). Everything goes and comes as text.
// What the game hears waits here until C# asks for it, once in each frame.
var ZwoLibrary = {
  $zwo: {
    heard: [],
    text: function (words) {
      if (words === undefined || words === null) return 0;
      var size = lengthBytesUTF8(words) + 1;
      var at = _malloc(size);
      stringToUTF8(words, at, size);
      return at;
    },
  },
  ZwoOpen__deps: ['$zwo'],
  ZwoOpen: function () {
    if (!window.zwoEngine) return 0;
    window.zwoEngine.hear(function (words) { zwo.heard.push(words); });
    return 1;
  },
  ZwoHeard__deps: ['$zwo', 'malloc'],
  ZwoHeard: function () { return zwo.text(zwo.heard.shift()); },
  ZwoLook__deps: ['$zwo', 'malloc'],
  ZwoLook: function () { return zwo.text(window.zwoEngine.look()); },
  ZwoKept__deps: ['$zwo', 'malloc'],
  ZwoKept: function () { return zwo.text(window.zwoEngine.kept()); },
  ZwoAsk: function (id, what, given) { window.zwoEngine.ask(id, UTF8ToString(what), UTF8ToString(given)); },
  ZwoCan: function (what) { return window.zwoEngine.can(UTF8ToString(what)) ? 1 : 0; },
  ZwoKeep: function (key, value) { return window.zwoEngine.keep(UTF8ToString(key), UTF8ToString(value)) ? 1 : 0; },
  ZwoDrop: function (key) { window.zwoEngine.drop(UTF8ToString(key)); },
  ZwoRoom: function (ops) { window.zwoEngine.room(UTF8ToString(ops)); },
  ZwoLeave: function () { window.zwoEngine.leave(); },
  ZwoHaptic: function (kind) { window.zwoEngine.haptic(UTF8ToString(kind)); },
  ZwoProgress: function (done) { window.zwoEngine.progress(done); },
  ZwoPainted: function () { window.zwoEngine.painted(); },
  ZwoExit: function () { window.zwoEngine.exit(); },
  ZwoPixels: function () { return window.devicePixelRatio || 1; },
};
mergeInto(LibraryManager.library, ZwoLibrary);
