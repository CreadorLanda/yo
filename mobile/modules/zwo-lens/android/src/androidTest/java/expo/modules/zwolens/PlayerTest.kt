package expo.modules.zwolens

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.util.Collections

/** An effect of the camera is drawn over the video by the app, and goes by what the player says of the time. */
@RunWith(AndroidJUnit4::class)
class PlayerTest {
  private class Told(val at: Int, val end: Int, val playing: Boolean)

  @Before
  fun slowly() {
    Drawer.patience = Known.SLOW
  }

  private fun onMain(what: () -> Unit) = InstrumentationRegistry.getInstrumentation().runOnMainSync(what)

  @Test
  fun aVideoSaysWhereItIs() {
    val stage = Stage.of("player-test")
    val told = Collections.synchronizedList(mutableListOf<Told>())
    val wrong = Collections.synchronizedList(mutableListOf<String>())
    val video = Known.video()
    var player: Player? = null
    try {
      onMain {
        player = Player(Known.context, stage, video, 0, 0, muted = true, playing = true) { wrong += it }
        player!!.tell { at, end, playing -> told += Told(at, end, playing) }
      }
      // It goes round, and what is drawn over it has to start over as well.
      Known.waitFor("it starts over") { synchronized(told) { told.zipWithNext().any { (a, b) -> b.at < a.at } } }
      onMain { player!!.play(false) }
      assertEquals(false, told.last().playing)
      val length = VideoAbout.of(Known.context, video).durationMs
      synchronized(told) {
        assertTrue("it ends where the video does: ${told.map { it.end }.distinct()} of $length", told.filter { it.playing }.all { it.end in length - 150..length + 150 })
      }
      val said = told.size
      Thread.sleep(700)
      assertEquals("nothing is said while it stands still", said, told.size)
      assertEquals(emptyList<String>(), wrong)
    } finally {
      onMain { player?.end() }
      stage.letGo()
    }
  }
}
