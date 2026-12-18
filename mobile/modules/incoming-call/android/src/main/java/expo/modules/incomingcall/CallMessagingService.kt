package expo.modules.incomingcall

import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService

/**
 * Sits in front of the Expo push service.
 *
 * A call is the one push that cannot wait for JavaScript, so it is turned into
 * a ringing notification here. Every other message — chat messages, activity,
 * stories — goes to the Expo service exactly as before.
 */
class CallMessagingService : ExpoFirebaseMessagingService() {

  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val data = remoteMessage.data
    // Only a data-only message is ours: the server sends a call without a
    // notification block precisely so the system does not draw it first.
    if (data["type"] == "call.incoming" && remoteMessage.notification == null) {
      try {
        if (IncomingCallNotifier.handle(applicationContext, data)) return
      } catch (e: Exception) {
        // A failure to ring must not swallow the push: hand it to Expo, which
        // at least shows a plain notification.
      }
    }
    super.onMessageReceived(remoteMessage)
  }
}
