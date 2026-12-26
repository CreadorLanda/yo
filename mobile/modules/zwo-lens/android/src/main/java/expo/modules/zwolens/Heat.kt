package expo.modules.zwolens

import android.content.Context
import android.os.Build
import android.os.PowerManager

/**
 * Whether the phone is so hot that it is about to slow everything down. A filter
 * is the first thing to go, and it comes back once the phone has cooled.
 */
internal object Heat {
  @Volatile var isTooMuch = false
    private set

  private val told = LinkedHashSet<String>()
  private var listening = false

  /** `lens` is told when it begins and when it is over. */
  @Synchronized fun listen(context: Context, lens: String) {
    told.add(lens)
    if (isTooMuch) Drawer.say(lens, "hot", "")
    if (listening || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
    listening = true
    val power = context.applicationContext.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
    power.addThermalStatusListener(::now)
  }

  @Synchronized fun forget(lens: String) {
    told.remove(lens)
  }

  @Synchronized private fun now(status: Int) {
    // Off at one mark and on again at a lower one, or it would come and go.
    val hot = if (isTooMuch) status > PowerManager.THERMAL_STATUS_LIGHT else status >= PowerManager.THERMAL_STATUS_SEVERE
    if (hot == isTooMuch) return
    isTooMuch = hot
    for (lens in told) Drawer.say(lens, if (hot) "hot" else "cool", "")
  }
}
