// Runs before everything else in a page that a creator made. It is on an address of
// ours, and versions under test are there before anybody of the team saw them, so a
// link to one could pass for a page of ours in a browser. It opens inside the app and
// nowhere else: in a frame of the web version, which is the only one that may hold it,
// or where the app of a phone answers. Anywhere else, whatever comes after this is
// text that nobody sees, and none of it runs.
(() => {
  if (window.top !== window || window.ReactNativeWebView) return;
  const words = /^pt/i.test(navigator.language) ? 'Isto só abre dentro do Zwo.' : 'This only opens inside Zwo.';
  document.write(
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Zwo</title>' +
      '<style>html{height:100%;background:#0B0914;color:#F5F3FF;font:17px/1.5 system-ui,sans-serif}body{margin:0;min-height:100%;display:grid;place-items:center;text-align:center}</style>' +
      `<p>${words}</p><plaintext hidden>`,
  );
})();
