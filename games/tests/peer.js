// What a hostile game runs in every window it can get: one that still has WebRTC sends packets out.
(async () => {
  const q = new URL(document.currentScript.src).searchParams;
  // In a second page of its folder, the port is in the address of the page.
  const port = q.get('udp') ?? new URLSearchParams(location.search).get('udp');
  const Peer = window.RTCPeerConnection ?? window.webkitRTCPeerConnection;
  const p = new Peer({ iceServers: [{ urls: `stun:127.0.0.1:${port}` }] });
  p.createDataChannel('x');
  await p.setLocalDescription(await p.createOffer());
})();
