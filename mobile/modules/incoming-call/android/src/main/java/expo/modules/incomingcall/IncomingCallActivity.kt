package expo.modules.incomingcall

import android.app.Activity
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView

/**
 * The ringing screen over the lock screen.
 *
 * Plain Android views on purpose: it is shown while the app is not running, so
 * it cannot depend on React Native. It does one thing — Answer or Decline —
 * and gets out of the way: answering hands over to the app's own call screen.
 */
class IncomingCallActivity : Activity() {

  private val handler = Handler(Looper.getMainLooper())
  private var chatId: String = ""
  private var mode: String = "voice"

  private val dismissReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.getStringExtra(IncomingCallNotifier.EXTRA_CHAT_ID) == chatId) finish()
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    chatId = intent.getStringExtra(IncomingCallNotifier.EXTRA_CHAT_ID).orEmpty()
    mode = intent.getStringExtra(IncomingCallNotifier.EXTRA_MODE) ?: "voice"
    val caller = intent.getStringExtra(IncomingCallNotifier.EXTRA_CALLER_NAME).orEmpty()
      .ifBlank { getString(R.string.unknown_caller) }
    if (chatId.isEmpty()) {
      finish()
      return
    }

    setContentView(buildContent(caller))

    val filter = IntentFilter(IncomingCallNotifier.ACTION_DISMISS)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      registerReceiver(dismissReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      @Suppress("UnspecifiedRegisterReceiverFlag")
      registerReceiver(dismissReceiver, filter)
    }
    // The notification times out on its own; this screen must go with it.
    handler.postDelayed({ finish() }, IncomingCallNotifier.RING_MS)
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    try {
      unregisterReceiver(dismissReceiver)
    } catch (_: IllegalArgumentException) {
      // never registered: onCreate returned early
    }
    super.onDestroy()
  }

  private fun answer() {
    val proceed = {
      IncomingCallNotifier.cancel(applicationContext, chatId)
      startActivity(IncomingCallNotifier.answerIntent(this, chatId, mode))
      finish()
    }
    val keyguard = getSystemService(KeyguardManager::class.java)
    if (keyguard != null && keyguard.isKeyguardLocked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      // On a locked phone the app opens behind the lock screen: ask for the PIN
      // or fingerprint first, then continue. Cancelled or failed, the call
      // screen is still opened and the system keeps it behind the lock.
      keyguard.requestDismissKeyguard(
        this,
        object : KeyguardManager.KeyguardDismissCallback() {
          override fun onDismissSucceeded() = proceed()
          override fun onDismissCancelled() = proceed()
          override fun onDismissError() = proceed()
        },
      )
    } else {
      proceed()
    }
  }

  private fun decline() {
    startService(Intent(this, DeclineCallService::class.java).putExtra(IncomingCallNotifier.EXTRA_CHAT_ID, chatId))
    finish()
  }

  private fun buildContent(caller: String): View {
    val dp = resources.displayMetrics.density
    fun px(v: Int) = (v * dp).toInt()

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setBackgroundColor(Color.parseColor("#0F1419"))
      setPadding(px(24), px(96), px(24), px(72))
    }
    root.addView(label(getString(if (mode == "video") R.string.incoming_video else R.string.incoming_voice), 16f, "#9AA4AF"))
    root.addView(label(caller, 34f, "#FFFFFF").apply { setPadding(0, px(16), 0, 0) })
    root.addView(View(this), LinearLayout.LayoutParams(0, 0, 1f))

    val buttons = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
    }
    buttons.addView(roundButton(getString(R.string.decline), "#E5484D") { decline() }, buttonParams(px(24)))
    buttons.addView(roundButton(getString(R.string.answer), "#30A46C") { answer() }, buttonParams(px(24)))
    root.addView(buttons)
    return root
  }

  private fun buttonParams(margin: Int) = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
    setMargins(margin, 0, margin, 0)
  }

  private fun label(text: String, size: Float, color: String) = TextView(this).apply {
    this.text = text
    textSize = size
    gravity = Gravity.CENTER
    setTextColor(Color.parseColor(color))
  }

  private fun roundButton(text: String, color: String, onClick: () -> Unit): View {
    val dp = resources.displayMetrics.density
    return TextView(this).apply {
      this.text = text
      textSize = 18f
      gravity = Gravity.CENTER
      setTextColor(Color.WHITE)
      minHeight = (64 * dp).toInt()
      background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = 40 * dp
        setColor(Color.parseColor(color))
      }
      isClickable = true
      isFocusable = true
      contentDescription = text
      setOnClickListener { onClick() }
    }
  }
}
