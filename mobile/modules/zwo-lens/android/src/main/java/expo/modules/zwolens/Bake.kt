package expo.modules.zwolens

import java.util.UUID

/** Of its longer side. A photo of a hundred million points would not fit in the memory of the phones that take them. */
private const val BAKED_LONG = 4096

/**
 * A photo written again with a filter on it, all of it and the way up it is seen.
 * It has a thread and a context of its own, so that whatever is on the screen
 * goes on moving. Null when the photo does not open. It throws when the filter
 * cannot be on it: a photo without the one that was seen on it is not that photo.
 */
internal fun bake(from: String, dress: Dress, to: String, quality: Int): Size? {
  val lens = "bake-${UUID.randomUUID()}"
  val gl = GlThread("zwo-lens-bake")
  try {
    var opens = true
    var done: Size? = null
    val drawn = gl.ask(60_000) {
      check(gl.open()) { "there is no card that can do it" }
      val drawer = Drawer.make(lens, 0f)
      try {
        check(drawer.works) { "there is no card that can do it" }
        dress.on(lens)
        val size = drawer.hold(from, BAKED_LONG)
        if (size == null) opens = false else if (drawer.save(to, quality)) done = size
      } finally {
        drawer.free()
      }
      true
    }
    if (!opens) return null
    return checkNotNull(done.takeIf { drawn == true }) { "the photo was not written with its filter" }
  } finally {
    gl.quit()
  }
}
