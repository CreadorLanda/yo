package expo.modules.zwolens

import android.graphics.BitmapFactory
import android.graphics.SurfaceTexture
import androidx.test.ext.junit.runners.AndroidJUnit4
import expo.modules.zwolens.Known.BLUE
import expo.modules.zwolens.Known.GREEN
import expo.modules.zwolens.Known.GREY
import expo.modules.zwolens.Known.RED
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** What a camera goes through, with a canvas in the place of the camera. */
@RunWith(AndroidJUnit4::class)
class StageTest {
  @Before
  fun slowly() {
    Drawer.patience = Known.SLOW
  }

  @Test
  fun thisPhoneDrawsRightly() {
    assertEquals("", Trial(Known.context, "test ${System.nanoTime()}").run().wrong)
  }

  @Test
  fun aViewfinderAndARecordingWithAFilter() {
    val lens = "stage-test"
    val held = Known.hold(lens)
    val stage = Stage.of(lens)
    val screen = SurfaceTexture(false).apply { setDefaultBufferSize(180, 320) }
    val shown = CountDownLatch(1)
    try {
      stage.onFirst = { shown.countDown() }
      stage.showOn(screen, Size(180, 320))
      Drawer.wear(lens, Known.SWAP, emptyArray(), floatArrayOf(), 0f)
      val surface = stage.take(Size(WIDTH, HEIGHT))!!
      stage.turned(surface, 90, false)
      val (still, written) = Known.filming(surface) {
        assertTrue("the first frame is on the screen", shown.await(20, TimeUnit.SECONDS))
        val still = Known.file("still.jpg")
        assertTrue(stage.still(still.path, Size(90, 160)))
        stage.startRecording(Known.file("filmed.mp4").path, 1_500_000, false)
        Thread.sleep(2500)
        still to stage.stopRecording()
      }
      // Lying down, blue is below on the left. Turned to the right it is above on the left.
      Known.assertColours("a still has no filter", BitmapFactory.decodeFile(still.path), BLUE, RED, GREY, GREEN)
      assertEquals(Size(HEIGHT, WIDTH), written.size)
      val seen = Seen(written.path)
      val frame = seen.at(seen.durationMs / 2)
      assertEquals(HEIGHT to WIDTH, frame.width to frame.height)
      Known.assertColours("and what is filmed does", frame, intArrayOf(220, 50, 30), intArrayOf(20, 40, 200), GREY, intArrayOf(60, 180, 20))
      assertTrue("for as long as it was filmed: ${seen.durationMs}", seen.durationMs in 1200..4000)
      stage.end(surface)
    } finally {
      stage.hide(screen)
      stage.letGo()
      Drawer.unwatch(held)
    }
  }

  /** What goes straight from the camera to the video is what the camera saw. */
  @Test
  fun aRecordingWithNothingOn() {
    val stage = Stage.of("straight-test")
    val screen = SurfaceTexture(false).apply { setDefaultBufferSize(180, 320) }
    val shown = CountDownLatch(1)
    try {
      stage.onFirst = { shown.countDown() }
      stage.showOn(screen, Size(180, 320))
      val surface = stage.take(Size(WIDTH, HEIGHT))!!
      stage.turned(surface, 90, false)
      val written = Known.filming(surface) {
        assertTrue("the first frame is on the screen", shown.await(20, TimeUnit.SECONDS))
        stage.startRecording(Known.file("straight.mp4").path, 1_500_000, false)
        Thread.sleep(2500)
        stage.stopRecording()
      }
      assertEquals(Size(HEIGHT, WIDTH), written.size)
      val seen = Seen(written.path)
      Known.assertColours("as it was", seen.at(seen.durationMs / 2), BLUE, RED, GREY, GREEN)
      stage.end(surface)
    } finally {
      stage.hide(screen)
      stage.letGo()
    }
  }

  /** The card is lost in the middle of a frame, and whoever was drawing goes on for a line or two. */
  @Test
  fun aDrawerThatIsGoneDrawsNothing() {
    val gl = GlThread("gone-test")
    try {
      assertEquals(true, gl.ask(10_000) {
        gl.open()
        val drawer = Drawer.make("gone-test", Drawer.SEEN)
        drawer.free(lost = true)
        val (size, place) = Size(64, 64) to FloatArray(9)
        drawer.heat(1)
        drawer.sizeOf(64, 64)
        drawer.hold("/nowhere.jpg", 100)
        drawer.free()
        !drawer.works && drawer.idle && !drawer.moves && !drawer.prepareOne() && !drawer.put(size) && !drawer.paintHeld(size, 0f, false) && drawer.take(size) == null &&
          !drawer.save("/nowhere.jpg", 90) && !drawer.paint(1, true, size, size, place, Light.SCREEN, 0f) && !drawer.pass(1, size, place, Light.SCREEN, size)
      })
    } finally {
      gl.quit()
    }
  }

  @Test
  fun howHotItIs() {
    // Severe, and then critical; and down again only once it is nearly cool.
    val said = ArrayList<Int>()
    var level = 0
    for ((status, waited) in listOf(0 to false, 2 to false, 3 to false, 3 to true, 2 to false, 1 to false, 3 to false, 2 to false, 1 to false, 4 to false, 3 to false, 0 to false)) {
      level = Heat.next(level, status, waited)
      said += level
    }
    assertEquals(listOf(0, 0, 1, 2, 2, 0, 1, 1, 0, 2, 2, 0), said)
  }

  @Test
  fun aPhoneHeldOnItsSideSaysSoInTheFile() {
    val stage = Stage.of("held-test")
    try {
      stage.held = 270
      val surface = stage.take(Size(WIDTH, HEIGHT))!!
      val written = Known.filming(surface) {
        Thread.sleep(1500)
        stage.startRecording(Known.file("held.mp4").path, 1_500_000, false)
        Thread.sleep(1500)
        stage.stopRecording()
      }
      assertEquals(270, Seen(written.path).turn)
      stage.end(surface)
    } finally {
      stage.letGo()
    }
  }

  @Test
  fun nothingToRecordIsSaidAndNotWaitedFor() {
    val stage = Stage.of("empty-test")
    try {
      assertNotNull(runCatching { stage.startRecording(Known.file("none.mp4").path, 1_000_000, false) }.exceptionOrNull())
      assertNotNull(runCatching { stage.stopRecording() }.exceptionOrNull())
    } finally {
      stage.letGo()
    }
  }

  private companion object {
    const val WIDTH = 640
    const val HEIGHT = 360
  }
}
