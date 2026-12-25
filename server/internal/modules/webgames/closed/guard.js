// Runs before the first line of a game. WebRTC sends packets that no rule of a
// page stops, so its names are taken away for good. The browser's own boxes and
// windows go too: inside the app they would look like the app speaking.
(() => {
  const shut = (name, value) => {
    try {
      Object.defineProperty(window, name, { value, writable: false, configurable: false });
    } catch {}
  };
  for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'RTCSessionDescription', 'RTCIceCandidate', 'WebTransport']) shut(name);
  shut('alert', () => {});
  shut('confirm', () => false);
  shut('prompt', () => null);
  shut('print', () => {});
  shut('open', () => null);
})();
