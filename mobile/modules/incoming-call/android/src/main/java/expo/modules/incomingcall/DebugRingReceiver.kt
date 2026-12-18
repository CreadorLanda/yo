package expo.modules.incomingcall

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo

/**
 * Rings a debug build from `adb`, so the notification can be checked without a
 * push: `adb shell am broadcast -n
 * app.yo.messenger/expo.modules.incomingcall.DebugRingReceiver --es chat_id c1
 * --es caller_name Ana --es mode voice`.
 *
 * Exported only to holders of the DUMP permission (declared in the manifest),
 * and a no-op unless the app is debuggable.
 */
class DebugRingReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val debuggable = (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
    if (!debuggable) return
    val chatId = intent.getStringExtra(IncomingCallNotifier.EXTRA_CHAT_ID) ?: return
    IncomingCallNotifier.show(
      context,
      chatId,
      intent.getStringExtra(IncomingCallNotifier.EXTRA_CALLER_NAME).orEmpty(),
      intent.getStringExtra(IncomingCallNotifier.EXTRA_MODE) ?: "voice",
    )
  }
}
