import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

import type { FrameProps } from '@/components/web-games/frame-props';
import { getActiveLive } from '@/data/active-live';
import { isInCall } from '@/data/incoming-call';
import { isHere, saidByGame, type ToGame } from '@/data/web-games/bridge';

/** JSON as code: `</script>` and the two line ends that only code minds cannot break out of it. */
const literal = (m: unknown) => JSON.stringify(m).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const UNDER = `try{navigator.audioSession.type='ambient'}catch(e){}true;`;

/**
 * A game in a web view with nothing in it: no storage, no cookies, no files, no
 * place on the map, and no way to another page. What the page itself may do is
 * said by the server with each file (server/internal/modules/webgames/closed).
 */
export function WebGameFrame({ ref, game, hello, onSaid, onGone }: FrameProps) {
  const view = useRef<WebView>(null);
  const met = useRef(false);
  const say = (m: ToGame) => view.current?.injectJavaScript(`window.zwoHear&&window.zwoHear(${literal(m)});true;`);
  useImperativeHandle(ref, () => ({ say }), []);
  // An iPhone also says that the process ended when it is the app that takes the view down.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const gone = (how: 'away' | 'gone') => {
    if (here.current) onGone(how);
  };

  // On an iPhone the sound of a page takes the phone's for itself. In a call it is
  // told to go under it, or the voices would be cut and move from place to place.
  const [under] = useState(() => Platform.OS === 'ios' && (isInCall() || !!getActiveLive()));

  return (
    <WebView
      ref={view}
      injectedJavaScriptBeforeContentLoaded={under ? UNDER : undefined}
      source={{ uri: game.page }}
      style={styles.view}
      containerStyle={styles.view}
      // Every address is asked about, and only the game's own folder goes on.
      // With a shorter list the view would hand the others to the browser of
      // the phone. On Android an answer that comes late is a no as well
      // (patches/react-native-webview): a game could keep the app busy.
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={({ url }) => url.startsWith(game.url)}
      setSupportMultipleWindows={false}
      javaScriptCanOpenWindowsAutomatically={false}
      domStorageEnabled={false}
      thirdPartyCookiesEnabled={false}
      sharedCookiesEnabled={false}
      geolocationEnabled={false}
      allowFileAccess={false}
      allowsLinkPreview={false}
      allowsBackForwardNavigationGestures={false}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback
      textInteractionEnabled={false}
      textZoom={100}
      bounces={false}
      scrollEnabled={false}
      overScrollMode="never"
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      webviewDebuggingEnabled={__DEV__}
      onMessage={({ nativeEvent }) => {
        // Only its own page has a voice here.
        if (!saidByGame(nativeEvent.url, game, Platform.OS === 'android')) return;
        if (!met.current && isHere(nativeEvent.data)) {
          met.current = true;
          say({ zwo: 'hello', hello: hello() });
        } else onSaid(nativeEvent.data);
      }}
      onError={() => gone('away')}
      onHttpError={() => gone('away')}
      onRenderProcessGone={() => gone('gone')}
      onContentProcessDidTerminate={() => gone('gone')}
    />
  );
}

const styles = StyleSheet.create({ view: { flex: 1, backgroundColor: 'transparent' } });
