package expo.modules.incomingcall

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * Declines a call from the notification, with no screen open.
 *
 * The session lives in the app's secure storage, which only JavaScript can
 * read, so the request to the server is made by a headless JS task
 * (`ZwoDeclineCall`, registered in the app's entry file). This service only
 * stops the ring and starts that task.
 */
class DeclineCallService : HeadlessJsTaskService() {

  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val chatId = intent?.getStringExtra(IncomingCallNotifier.EXTRA_CHAT_ID) ?: return null
    IncomingCallNotifier.cancel(applicationContext, chatId)
    val args = Arguments.createMap().apply { putString("chatId", chatId) }
    return HeadlessJsTaskConfig("ZwoDeclineCall", args, TIMEOUT_MS, true)
  }

  private companion object {
    const val TIMEOUT_MS = 15_000L
  }
}
