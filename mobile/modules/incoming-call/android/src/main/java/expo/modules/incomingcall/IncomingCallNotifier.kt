package expo.modules.incomingcall

import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.Person

/**
 * The ringing-call notification, built natively.
 *
 * A call that arrives while the app is closed cannot wait for JavaScript: the
 * runtime takes seconds to start, and by then the caller may have hung up. So
 * the push service builds this directly. It does three things a normal
 * notification does not: it rings like a phone (its own channel, repeating
 * until answered or timed out), it takes over the lock screen (full-screen
 * intent), and it offers Answer and Decline on the notification itself.
 */
object IncomingCallNotifier {
  const val CHANNEL_ID = "yo.call.incoming"

  /** Matches `RING_TIMEOUT_MS` in the app: a call nobody answered by then is over. */
  const val RING_MS = 45_000L

  const val EXTRA_CHAT_ID = "chat_id"
  const val EXTRA_CALLER_NAME = "caller_name"
  const val EXTRA_MODE = "mode"

  /** Sent when a ring is cancelled, so the lock-screen activity can close. */
  const val ACTION_DISMISS = "app.zwosocial.call.DISMISS"

  private const val TAG = "yo.call"
  private const val META_ICON = "expo.modules.notifications.default_notification_icon"

  /** One notification per conversation: a retry replaces the one showing. */
  fun notificationId(chatId: String): Int = ("call:$chatId").hashCode() and 0x7fffffff

  /**
   * Handles a `call.incoming` push. Returns true when it was dealt with here
   * and must not reach the Expo service.
   */
  fun handle(context: Context, data: Map<String, String>): Boolean {
    val chatId = data[EXTRA_CHAT_ID]
    if (chatId.isNullOrBlank()) return false
    // The app on screen rings by itself, through the websocket. A second ring
    // from here would be the same call twice.
    if (appInForeground(context)) return true
    show(context, chatId, data[EXTRA_CALLER_NAME].orEmpty(), data[EXTRA_MODE] ?: "voice")
    return true
  }

  fun show(context: Context, chatId: String, callerName: String, mode: String) {
    ensureChannel(context)
    val nm = context.getSystemService(NotificationManager::class.java) ?: return
    val id = notificationId(chatId)
    val video = mode == "video"
    val name = callerName.ifBlank { context.getString(R.string.unknown_caller) }
    val text = context.getString(if (video) R.string.incoming_video else R.string.incoming_voice)

    val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    val answer = PendingIntent.getActivity(context, id, answerIntent(context, chatId, mode), flags)
    val decline = PendingIntent.getService(
      context,
      id + 1,
      Intent(context, DeclineCallService::class.java).putExtra(EXTRA_CHAT_ID, chatId),
      flags,
    )
    val screen = PendingIntent.getActivity(
      context,
      id + 2,
      Intent(context, IncomingCallActivity::class.java)
        .putExtra(EXTRA_CHAT_ID, chatId)
        .putExtra(EXTRA_CALLER_NAME, name)
        .putExtra(EXTRA_MODE, mode)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
      flags,
    )

    val person = Person.Builder().setName(name).setImportant(true).build()
    val ringtone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(smallIcon(context))
      .setContentTitle(name)
      .setContentText(text)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setWhen(System.currentTimeMillis())
      .setContentIntent(answer)
      .setFullScreenIntent(screen, true)
      .setTimeoutAfter(RING_MS)
      .setSound(ringtone, AudioManager.STREAM_RING)
      .setVibrate(VIBRATION)
      .setStyle(NotificationCompat.CallStyle.forIncomingCall(person, decline, answer))

    val notification = builder.build()
    // Repeat the sound until the call is answered, declined or times out.
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    nm.notify(TAG, id, notification)
  }

  /** Stops the ring and closes the lock-screen activity, if either is up. */
  fun cancel(context: Context, chatId: String) {
    val nm = context.getSystemService(NotificationManager::class.java)
    nm?.cancel(TAG, notificationId(chatId))
    context.sendBroadcast(
      Intent(ACTION_DISMISS).setPackage(context.packageName).putExtra(EXTRA_CHAT_ID, chatId),
    )
  }

  fun answerIntent(context: Context, chatId: String, mode: String): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse("zwosocial://call/$chatId?mode=$mode&incoming=1"))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)

  fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java) ?: return
    if (nm.getNotificationChannel(CHANNEL_ID) != null) return
    val attrs = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val channel = NotificationChannel(
      CHANNEL_ID,
      context.getString(R.string.incoming_call_channel),
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = context.getString(R.string.incoming_call_channel_description)
      setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), attrs)
      enableVibration(true)
      vibrationPattern = VIBRATION
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    nm.createNotificationChannel(channel)
  }

  private val VIBRATION = longArrayOf(0, 800, 600, 800, 600)

  private fun appInForeground(context: Context): Boolean {
    val am = context.getSystemService(ActivityManager::class.java) ?: return false
    val processes = am.runningAppProcesses ?: return false
    return processes.any {
      it.processName == context.packageName &&
        it.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
    }
  }

  /** The icon expo-notifications was configured with, else a stock phone glyph. */
  private fun smallIcon(context: Context): Int {
    try {
      val info = context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
      val icon = info.metaData?.getInt(META_ICON, 0) ?: 0
      if (icon != 0) return icon
    } catch (_: Exception) {
      // fall through to the stock icon
    }
    return android.R.drawable.sym_call_incoming
  }
}
