package expo.modules.callkeepalive

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat

/**
 * Keeps the process alive for the duration of a call.
 *
 * Android does not let an app hold the microphone in the background without
 * one of these, and from API 31 it freezes the process outright. The
 * notification is not a courtesy — it is the price of the exemption, and the
 * system will not grant it without one.
 *
 * Deliberately does nothing else. It does not touch LiveKit, WebRTC or the
 * audio session: those already work while the app is alive, and the only
 * thing that was missing is staying alive. A service that also managed the
 * call would be two sources of truth about whether one is running.
 */
class CallForegroundService : Service() {

  companion object {
    const val ACTION_START = "app.zwosocial.call.START"
    const val ACTION_STOP = "app.zwosocial.call.STOP"
    const val EXTRA_VIDEO = "video"
    const val EXTRA_TITLE = "title"
    const val EXTRA_BODY = "body"

    private const val CHANNEL_ID = "yo.call.ongoing"
    private const val NOTIFICATION_ID = 0x0CA11
  }

  private var processor: PowerManager.WakeLock? = null
  private var wifi: WifiManager.WifiLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }

    val video = intent?.getBooleanExtra(EXTRA_VIDEO, false) ?: false
    val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Ongoing call"
    val body = intent?.getStringExtra(EXTRA_BODY) ?: "Tap to return to the call"

    ensureChannel()
    val notification = buildNotification(title, body)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      // The declared type has to match what the service actually does, and
      // from API 34 it has to be backed by a matching permission. Claiming
      // camera on a voice call would be asking for a permission we have no
      // use for, which is how an app ends up explaining itself in a review.
      var type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
      if (video) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
      startForeground(NOTIFICATION_ID, notification, type)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }

    holdAwake()

    // START_NOT_STICKY: if the system kills us, the call is already over.
    // Restarting the service without a call to keep alive would leave a
    // notification for something that is not happening.
    return START_NOT_STICKY
  }

  /**
   * With the screen off, or another app in front, the processor naps and the Wi-Fi
   * wakes only now and then: sound arrives in bursts. Both stay awake for as long
   * as the call does. A phone that refuses either goes on as before.
   */
  @Suppress("DEPRECATION")
  private fun holdAwake() {
    try {
      if (processor == null) {
        val power = getSystemService(Context.POWER_SERVICE) as PowerManager
        processor = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "zwo:call").apply {
          setReferenceCounted(false)
          // For a call that nobody ever ends.
          acquire(4 * 60 * 60 * 1000L)
        }
      }
      if (wifi == null) {
        val manager = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
        wifi = manager.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "zwo:call").apply {
          setReferenceCounted(false)
          acquire()
        }
      }
    } catch (e: Exception) {
      // Not worth the call.
    }
  }

  override fun onDestroy() {
    processor?.let { if (it.isHeld) it.release() }
    wifi?.let { if (it.isHeld) it.release() }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
    super.onDestroy()
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return

    // LOW, and silent. The call itself is already making noise; a channel
    // that chimes on top of it is the app talking over the person.
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Ongoing calls",
      NotificationManager.IMPORTANCE_LOW,
    ).apply {
      description = "Shown while a call is running so the system keeps it connected."
      setShowBadge(false)
      setSound(null, null)
      enableVibration(false)
    }
    manager.createNotificationChannel(channel)
  }

  private fun buildNotification(title: String, body: String): Notification {
    // Reopen the app rather than a deep link: this module knows nothing about
    // routes, and a wrong one is worse than the screen they were last on.
    val launch = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val pending = launch?.let {
      PendingIntent.getActivity(
        this,
        0,
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle(title)
      .setContentText(body)
      // The app's own icon is not guaranteed to be a valid small icon (it
      // must be a white-on-transparent silhouette), and a bad one shows as a
      // grey square. The platform call symbol always renders.
      .setSmallIcon(android.R.drawable.stat_sys_phone_call)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setOngoing(true)
      .setSilent(true)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .apply { pending?.let { setContentIntent(it) } }
      .build()
  }
}
