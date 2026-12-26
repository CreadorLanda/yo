package expo.modules.zwolens

import java.util.UUID

/**
 * A photo written again with a filter on it, all of it and the way up it is seen.
 * It has a thread and a context of its own, so that whatever is on the screen
 * goes on moving. Null when the photo does not open.
 */
internal fun bake(from: String, dress: Dress, to: String, quality: Int): Size? {
  val lens = "bake-${UUID.randomUUID()}"
  val gl = GlThread("zwo-lens-bake")
  try {
    return gl.ask(60_000) {
      check(gl.open()) { "there is no card that can do it" }
      val drawer = Drawer.make(lens, 0f)
      try {
        check(drawer.works) { "there is no card that can do it" }
        dress.on(lens)
        drawer.hold(from, 0)?.takeIf { drawer.save(to, quality) }
      } finally {
        drawer.free()
      }
    }
  } finally {
    gl.quit()
  }
}
