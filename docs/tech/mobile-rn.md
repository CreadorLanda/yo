# 📱 React Native Mobile

## Stack
- Expo SDK 52
- TypeScript
- React Navigation 6
- Zustand/Jotai: State
- Tamagui: UI
- Reanimated 3: Animations

---

## Calls

A call outlives its screen. `data/active-call.ts` is the call, `components/call/call-runner.tsx` runs it from the root layout (room, audio session, keep-alive, and the rules for no answer and everyone leaving), and the call screen and the green bar are two views of it. The screen reaches the room through `RoomContext.Provider`.

- Back or home leaves the call running. The bar returns to it and can end it.
- Android keeps it alive with the foreground service in `modules/call-keepalive`, which needs the microphone permission first, so it is requested before the call starts.
- The camera turns off when the person leaves the call screen or the app, and comes back when they return. A camera they turned off stays off.
- WebRTC is only loaded once there is a call. Web keeps its own call screen.
- A call with three or more people, and any group call, uses `components/call/group-stage.tsx`: one tile each, a ring on whoever is speaking, and tap to focus. How tiles share the stage is in `data/call-grid.ts`. One-to-one calls keep their own layout.

### Reloading the dev client with LiveKit

`@livekit/react-native` keeps its native audio state in a singleton that `LiveKitReactNative.setup(this)` creates, and its docs ask for that call in `Application.onCreate`. `plugins/with-livekit-setup.js` adds it when `android/` is generated, so it is part of every prebuild.

Without it a call still ran, but the first Fast Refresh or Reload in the dev client tore the React context down, the module's `invalidate` rebuilt the audio device module, and the app died with `IllegalStateException: audioRecordSamplesDispatcher is not initialized` (#299). It was not only a dev nuisance: any teardown of the React context hit it.

The fix is in the native code, so it needs a new build: `bunx expo prebuild --clean` and a fresh dev client (or `eas build`). An old dev client keeps crashing on reload until it is rebuilt; tapping Reload recovers it.

Heads up: `setup` moves call audio onto LiveKit's audio device module, which affects every call. Verify on a real call (both directions, speaker and earpiece, background) on a dev build before shipping.

What `setup` also does, to check on a dev build before release: it swaps the video encoder/decoder factories (simulcast), turns on `enableMediaProjectionService`, and creates the audio device module on every process start, including FCM wakes with no call.
