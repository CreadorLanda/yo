package social.zwo.phone;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;

/**
 * The web view that a game runs in, and nothing else of the app: set up as
 * mobile/components/web-games/frame.tsx and react-native-webview do it. Told
 * what to do by games/tests/phone.mjs, it writes what happens in the log.
 */
public class Main extends Activity {
  private static final String TAG = "ZWO";
  private final Handler main = new Handler(Looper.getMainLooper());
  private FrameLayout room;
  private WebView view;
  private String folder = "";
  /** What is open, for when Android makes the screen anew, as it does with a change of its own colours. */
  private static String last;
  private String hello = "{}";

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    room = new FrameLayout(this);
    setContentView(room);
    say("webview", "pid=" + android.os.Process.myPid() + (state == null ? " " : " again ") + WebViewCompat.getCurrentWebViewPackage(this).versionName + " listener=" + WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER));
    if (state == null) onNewIntent(getIntent());
    else if (last != null) open(last);
  }

  private static void say(String what, String more) {
    Log.i(TAG, what + " " + more);
  }

  @Override
  protected void onNewIntent(Intent it) {
    String act = it.getStringExtra("do");
    if (act == null) return;
    say("do", act);
    if (it.hasExtra("hello")) hello = new String(android.util.Base64.decode(it.getStringExtra("hello"), 0));
    switch (act) {
      case "open":
        open(it.getStringExtra("url"));
        break;
      // As the app does it: the page that broke goes first, and the next one comes after a while.
      case "again":
        close();
        String url = it.getStringExtra("url");
        main.postDelayed(() -> open(url), it.getIntExtra("after", 0));
        break;
      case "js":
        view.evaluateJavascript(it.getStringExtra("code"), (v) -> say("js", v));
        break;
      case "crash":
        view.loadUrl("chrome://crash");
        break;
    }
  }

  private void close() {
    if (view == null) return;
    room.removeView(view);
    view.destroy();
    view = null;
  }

  private void open(String url) {
    close();
    last = url;
    folder = url.substring(0, url.lastIndexOf('/', url.indexOf('#') < 0 ? url.length() : url.indexOf('#')) + 1);
    WebView v = new WebView(this);
    view = v;
    WebSettings s = v.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setGeolocationEnabled(false);
    s.setSupportMultipleWindows(false);
    s.setJavaScriptCanOpenWindowsAutomatically(false);
    s.setMediaPlaybackRequiresUserGesture(false);
    WebViewCompat.addWebMessageListener(
        v,
        "ReactNativeWebView",
        Collections.singleton("*"),
        (w, message, origin, top, reply) -> {
          String said = message.getData();
          say("said", "origin=" + origin + " top=" + top + " " + (said.length() > 200 ? said.substring(0, 200) : said));
          if (said.contains("\"here\"")) w.evaluateJavascript("window.zwoHear&&window.zwoHear(" + hello + ");true;", null);
        });
    v.setWebViewClient(
        new WebViewClient() {
          @Override
          public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
            boolean ours = r.getUrl().toString().startsWith(folder);
            say(ours ? "goes" : "refused", "" + r.getUrl());
            return !ours;
          }

          @Override
          public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail d) {
            say("gone", "crash=" + d.didCrash());
            if (w == view) close();
            return true;
          }

          @Override
          public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) {
            say("error", r.isForMainFrame() + " " + e.getDescription() + " " + r.getUrl());
          }

          @Override
          public void onPageFinished(WebView w, String at) {
            say("finished", at);
          }
        });
    v.setWebChromeClient(
        new WebChromeClient() {
          @Override
          public boolean onConsoleMessage(ConsoleMessage m) {
            say(m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? "console" : "log", m.message().replace('\n', ' ') + " @" + m.lineNumber());
            return true;
          }
        });
    room.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    v.loadUrl(url);
  }
}
