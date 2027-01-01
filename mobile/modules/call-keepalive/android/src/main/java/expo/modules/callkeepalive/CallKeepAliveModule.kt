package expo.modules.callkeepalive

import android.app.PictureInPictureParams
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Rational
import androidx.activity.ComponentActivity
import androidx.core.app.PictureInPictureModeChangedInfo
import androidx.core.util.Consumer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Start and stop the call foreground service from JavaScript.
 *
 * The JS side owns when a call begins and ends — it is the only thing that
 * knows — so this is deliberately thin. Its whole job is to make the service
 * reachable, and to be honest about failing.
 */
class CallKeepAliveModule : Module() {

  /** The name under which JavaScript waits for the call to end (index.ts). */
  private val taskName = "ZwoCall"
  private var task: Int? = null
  private val main = Handler(Looper.getMainLooper())

  /**
   * React Native stops every timer once the app is not in front. The library of the
   * calls answers the server by timers, so a minute later the server took the phone
   * for gone and the call broke up. A task that is on keeps them going.
   */
  private fun keepTimers(on: Boolean) = main.post {
    val react = appContext.reactContext as? ReactContext ?: return@post
    val tasks = HeadlessJsTaskContext.getInstance(react)
    try {
      if (on && task == null) {
        task = tasks.startTask(HeadlessJsTaskConfig(taskName, Arguments.createMap(), 0, true))
      } else if (!on) {
        task?.let { if (tasks.isTaskRunning(it)) tasks.finishTask(it) }
        task = null
      }
    } catch (e: Exception) {
      // The call goes on, as before.
    }
  }

  // ---- the window of the call over other apps

  private var windowed = false
  private var shape = Rational(9, 16)
  private var heard: ComponentActivity? = null
  private val changed = Consumer<PictureInPictureModeChangedInfo> {
    sendEvent("onWindow", mapOf("on" to it.isInPictureInPictureMode))
  }

  private fun canWindow(): Boolean =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      appContext.reactContext?.packageManager?.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE) == true

  private fun listen() {
    val activity = appContext.currentActivity as? ComponentActivity ?: return
    if (heard === activity) return
    heard?.removeOnPictureInPictureModeChangedListener(changed)
    activity.addOnPictureInPictureModeChangedListener(changed)
    heard = activity
  }

  private fun setWindow(on: Boolean, width: Int, height: Int) = main.post {
    windowed = on && canWindow()
    if (!canWindow() || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@post
    // The system takes nothing thinner than 1 to 2.39.
    if (width > 0 && height > 0) {
      val ratio = (width.toFloat() / height).coerceIn(0.42f, 2.38f)
      shape = Rational((ratio * 1000).toInt(), 1000)
    }
    listen()
    val params = PictureInPictureParams.Builder().setAspectRatio(shape)
    // From Android 12 on the system opens it by itself, as the finger goes up.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) params.setAutoEnterEnabled(windowed).setSeamlessResizeEnabled(true)
    try {
      appContext.currentActivity?.setPictureInPictureParams(params.build())
    } catch (e: Exception) {
      windowed = false
    }
  }

  override fun definition() = ModuleDefinition {
    Name("CallKeepAlive")

    Function("isSupported") { true }

    Events("onWindow")

    Function("canWindow") { canWindow() }

    /** Whether leaving the app now leaves a small window of the call, and its shape. */
    Function("setWindow") { on: Boolean, width: Int, height: Int ->
      setWindow(on, width, height)
      Unit
    }

    OnUserLeavesActivity {
      if (windowed && Build.VERSION.SDK_INT in Build.VERSION_CODES.O until Build.VERSION_CODES.S) {
        try {
          appContext.currentActivity?.enterPictureInPictureMode(
            PictureInPictureParams.Builder().setAspectRatio(shape).build()
          )
        } catch (e: Exception) {
          // The notification is there all the same.
        }
      }
    }

    /**
     * `title` and `body` come from JS so the notification is in the reader's
     * language. A native module has no access to the app's translations, and
     * an English string on a Portuguese phone is the kind of detail that
     * makes an app feel foreign.
     */
    Function("start") { video: Boolean, title: String?, body: String? ->
      val context = appContext.reactContext ?: return@Function false
      val intent = Intent(context, CallForegroundService::class.java).apply {
        action = CallForegroundService.ACTION_START
        putExtra(CallForegroundService.EXTRA_VIDEO, video)
        title?.let { putExtra(CallForegroundService.EXTRA_TITLE, it) }
        body?.let { putExtra(CallForegroundService.EXTRA_BODY, it) }
      }
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(intent)
        } else {
          context.startService(intent)
        }
        keepTimers(true)
        true
      } catch (e: Exception) {
        // Android 12+ refuses to start a foreground service from the
        // background, and 14+ refuses without the matching permission.
        // Returning false rather than throwing: a call that cannot be kept
        // alive should still connect and work while the app is open, which is
        // exactly what happened before this module existed.
        false
      }
    }

    // `?.let` rather than an early return. Expo infers this lambda's return
    // type as `Any?`, and a bare `return@Function` yields `Unit`, which the
    // elvis cannot reconcile with it — the one line of this module that did
    // not survive first contact with the Kotlin compiler. `OnDestroy` below
    // has always used this shape, and always compiled.
    Function("stop") {
      keepTimers(false)
      appContext.reactContext?.let { context ->
        val intent = Intent(context, CallForegroundService::class.java).apply {
          action = CallForegroundService.ACTION_STOP
        }
        try {
          context.stopService(intent)
        } catch (e: Exception) {
          // Already gone. Stopping a service that is not running is not a
          // problem worth surfacing to a call screen that is tearing down.
        }
      }
    }

    // The service must not outlive the app. Without this, force-quitting
    // during a call leaves a notification for a call nobody is on.
    OnDestroy {
      keepTimers(false)
      heard?.removeOnPictureInPictureModeChangedListener(changed)
      heard = null
      appContext.reactContext?.let {
        it.stopService(Intent(it, CallForegroundService::class.java))
      }
    }
  }
}
