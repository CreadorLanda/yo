package expo.modules.zwolens

import android.os.SystemClock
import java.util.concurrent.ConcurrentHashMap
import kotlin.concurrent.thread

/** Somebody who draws what a lens wears. */
internal interface Drawing {
  val lens: String
}

/**
 * Looks at whoever is drawing. A shader that never ends cannot be stopped, but
 * the camera must not go with it: whoever takes too long is told on, and the
 * camera goes on without filters.
 */
internal object Watch {
  private const val PATIENCE_MS = 2500L
  private const val LOOK_MS = 500L
  private const val QUIET = 20

  private val drawing = ConcurrentHashMap<Drawing, Long>()
  private var on = false

  fun over(who: Drawing, work: () -> Boolean): Boolean {
    drawing[who] = SystemClock.elapsedRealtime()
    begin()
    try {
      return work()
    } finally {
      drawing.remove(who)
    }
  }

  @Synchronized private fun begin() {
    if (on) return
    on = true
    thread(name = "zwo-lens-watch", isDaemon = true) {
      var quiet = 0
      while (!ends(quiet)) {
        Thread.sleep(LOOK_MS)
        quiet = if (drawing.isEmpty()) quiet + 1 else 0
        for ((who, since) in drawing) {
          if (SystemClock.elapsedRealtime() - since < PATIENCE_MS * Drawer.patience) continue
          drawing.remove(who)
          Drawer.say(who.lens, "stuck", "")
        }
      }
    }
  }

  /** Decided and said at once, or one that begins to draw just then would have nobody looking. */
  @Synchronized private fun ends(quiet: Int): Boolean {
    if (quiet < QUIET || drawing.isNotEmpty()) return false
    on = false
    return true
  }
}
