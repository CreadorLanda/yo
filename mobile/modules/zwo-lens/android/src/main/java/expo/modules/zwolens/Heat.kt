package expo.modules.zwolens

import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager

/**
 * How hot the phone is, before it slows everything down by itself: 0; 1 when a
 * filter is drawn on a smaller picture; and 2 when that was not enough, or there
 * is no time for it, and there is none. What is done of it is in cpp/drawer.cpp.
 */
internal object Heat {
  @Volatile var level = 0
    private set
  /** Still as hot after this long on a smaller picture. */
  private const val ENOUGH_MS = 60_000L
  private val later = Handler(Looper.getMainLooper())
  private var status = 0

  private val told = LinkedHashSet<String>()
  private var listening = false

  /** `lens` is told when it begins and when it is over. */
  @Synchronized fun listen(context: Context, lens: String) {
    told.add(lens)
    if (level > 0) Drawer.say(lens, "hot", "")
    if (listening || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
    listening = true
    val power = context.applicationContext.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
    power.addThermalStatusListener(::now)
  }

  @Synchronized fun forget(lens: String) {
    told.remove(lens)
  }

  @Synchronized internal fun now(status: Int) {
    this.status = status
    go(next(level, status, waited = false))
  }

  @Synchronized private fun go(to: Int) {
    val was = level
    if (to == was) return
    level = to
    later.removeCallbacksAndMessages(null)
    if (to == 1) later.postDelayed({ synchronized(this) { go(next(level, status, waited = true)) } }, ENOUGH_MS)
    // At 2, whoever draws says so, and only of a filter that is on.
    if (to == 0 || was == 0) for (lens in told) Drawer.say(lens, if (to > 0) "hot" else "cool", "")
  }

  /** Up at one mark and down again at a lower one, or it would come and go. */
  internal fun next(level: Int, status: Int, waited: Boolean): Int = when {
    status >= PowerManager.THERMAL_STATUS_CRITICAL -> 2
    status >= PowerManager.THERMAL_STATUS_SEVERE -> if (level == 2 || (level == 1 && waited)) 2 else 1
    status > PowerManager.THERMAL_STATUS_LIGHT -> level
    else -> 0
  }
}
