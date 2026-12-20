package expo.modules.incomingcall

import android.app.NotificationManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * What JavaScript needs from the native ringing: stop it, make sure its channel
 * exists, and know whether the phone lets it take over the lock screen.
 */
class IncomingCallModule : Module() {

  override fun definition() = ModuleDefinition {
    Name("IncomingCall")

    // The call was answered, declined or ended somewhere else: stop ringing.
    Function("cancel") { chatId: String ->
      appContext.reactContext?.let { IncomingCallNotifier.cancel(it, chatId) }
    }

    // Created at startup, not on the first call: a channel that does not exist
    // yet when the push arrives rings with the system default, not as a call.
    Function("ensureChannel") {
      appContext.reactContext?.let { IncomingCallNotifier.ensureChannel(it) }
    }

    // From Android 14 the user can switch this off in system settings; without
    // it the call is a heads-up notification instead of a full-screen screen.
    Function("canUseFullScreenIntent") {
      val context = appContext.reactContext ?: return@Function true
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return@Function true
      context.getSystemService(NotificationManager::class.java)?.canUseFullScreenIntent() ?: true
    }

    Function("openFullScreenIntentSettings") {
      val context = appContext.reactContext ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return@Function false
      try {
        context.startActivity(
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
        true
      } catch (e: Exception) {
        false
      }
    }
  }
}
