package expo.modules.zwolens

import android.view.Surface
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.oney.WebRTCModule.EglUtils
import com.oney.WebRTCModule.videoEffects.ProcessorProvider
import com.oney.WebRTCModule.videoEffects.VideoEffectProcessor
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.webrtc.PeerConnectionFactory
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoFrame
import org.webrtc.VideoSink
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/** With the classes of WebRTC itself around it, which count who holds a frame and complain when the count is wrong. */
@RunWith(AndroidJUnit4::class)
class LiveTest {
  private val lens = "live-test"
  private lateinit var camera: SurfaceTextureHelper
  private lateinit var surface: Surface
  private val out = LinkedBlockingQueue<VideoFrame>()
  private lateinit var effect: VideoEffectProcessor
  private var held = 0L

  @Before
  fun begin() {
    Drawer.patience = Known.SLOW
    PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(Known.context).createInitializationOptions())
    camera = SurfaceTextureHelper.create("camera", EglUtils.getRootEglBaseContext())
    // A camera that lies on its side, as they do.
    camera.setTextureSize(WIDTH, HEIGHT)
    camera.setFrameRotation(90)
    surface = Surface(camera.surfaceTexture)
    held = Known.hold(lens)
    Live.begin(lens)
    // As a track asks for it, by its name.
    effect = VideoEffectProcessor(listOf(ProcessorProvider.getProcessor(lens)), camera)
    effect.setSink(VideoSink { frame -> frame.retain(); out.add(frame) })
    camera.startListening { frame -> effect.onFrameCaptured(frame) }
  }

  @After
  fun end() {
    camera.stopListening()
    Live.end(lens)
    surface.release()
    camera.dispose()
    Drawer.unwatch(held)
  }

  private fun next(): VideoFrame {
    val canvas = surface.lockCanvas(null)
    Known.corners(canvas, WIDTH, HEIGHT)
    surface.unlockCanvasAndPost(canvas)
    return out.poll(10, TimeUnit.SECONDS) ?: throw AssertionError("no frame came out")
  }

  private fun wear(program: String) = Drawer.wear(lens, program, emptyArray(), floatArrayOf(), 0f)

  /**
   * A call does not wait for the card: while a filter is made ready, which here
   * takes seconds, frames go by as they came. From this on it is on them.
   */
  private fun wearUntilSeen(program: String) {
    wear(program)
    repeat(200) {
      val frame = next()
      val on = frame.rotation == 0
      frame.release()
      if (on) return
    }
    throw AssertionError("the filter never came on")
  }

  /** As an encoder that works with the processor sees it. */
  private fun colourOf(frame: VideoFrame, x: Int, y: Int): IntArray {
    val i420 = frame.buffer.toI420()!!
    val luma = i420.dataY.get(y * i420.strideY + x).toInt() and 255
    val u = (i420.dataU.get(y / 2 * i420.strideU + x / 2).toInt() and 255) - 128
    val v = (i420.dataV.get(y / 2 * i420.strideV + x / 2).toInt() and 255) - 128
    i420.release()
    val l = 1.164 * (luma - 16)
    return intArrayOf((l + 1.596 * v).toInt(), (l - 0.392 * u - 0.813 * v).toInt(), (l + 2.017 * u).toInt()).map { it.coerceIn(0, 255) }.toIntArray()
  }

  /** It is read as an encoder does that works with the processor: WebRTC draws it once more, in our own context. What we left bound there took the whole emulator down. */
  @Test
  fun aFrameGoesOutWithTheFilterAndStandingUp() {
    wearUntilSeen(Known.SWAP)
    val frame = next()
    assertEquals("standing up", 0, frame.rotation)
    assertEquals(HEIGHT to WIDTH, frame.buffer.width to frame.buffer.height)
    // The camera had blue below on the left. A quarter to the right, it is above on the left, and red with the filter.
    val (a, b, c, d) = Known.middles(HEIGHT, WIDTH).map { (x, y) -> colourOf(frame, x, y) }
    Known.assertNear("above, left", a, intArrayOf(220, 50, 30), 16)
    Known.assertNear("above, right", b, intArrayOf(20, 40, 200), 16)
    Known.assertNear("below, left", c, Known.GREY, 16)
    Known.assertNear("below, right", d, intArrayOf(60, 180, 20), 16)
    frame.release()
  }

  @Test
  fun withNothingOnItGoesByUntouched() {
    val frame = next()
    assertEquals("the very frame of the camera", 90, frame.rotation)
    assertEquals(WIDTH to HEIGHT, frame.buffer.width to frame.buffer.height)
    frame.release()
  }

  /** What taking it off does in a call: the track is told that there are no effects. The camera would find its frame let go of too often, and throw. */
  @Test
  fun withNoEffectsTheFramesOfTheCameraGoOn() {
    wearUntilSeen(Known.SWAP)
    effect = VideoEffectProcessor(emptyList(), camera)
    effect.setSink(VideoSink { frame -> frame.retain(); out.add(frame) })
    repeat(10) {
      next().let { frame ->
        assertEquals(90, frame.rotation)
        frame.release()
      }
    }
  }

  @Test
  fun aHundredFramesLeaveNothingBehind() {
    wear(Known.BESIDE)
    repeat(100) {
      // The filter comes off and on, as a finger does it.
      if (it % 20 == 10) wear("") else if (it % 20 == 0) wear(if (it % 40 == 0) Known.SWAP else Known.BESIDE)
      next().release()
    }
    assertEquals(0, Live.owed(lens))
  }

  @Test
  fun anEncoderThatIsBehindDoesNotFillTheCard() {
    wearUntilSeen(Known.SWAP)
    val held = List(4) { next() }
    assertTrue(held.all { it.rotation == 0 })
    val fifth = next()
    assertEquals("the fifth goes by without the filter", 90, fifth.rotation)
    fifth.release()
    held.forEach(VideoFrame::release)
    next().let { assertEquals("and then it is on again", 0, it.rotation); it.release() }
    assertEquals(0, Live.owed(lens))
  }

  @Test
  fun aFrameThatIsStillOutOutlivesTheLive() {
    wearUntilSeen(Known.SWAP)
    val frame = next()
    Live.end(lens)
    assertNull("nobody has it any more", ProcessorProvider.getProcessor(lens))
    Known.assertNear("it can still be looked at", colourOf(frame, HEIGHT / 4, WIDTH / 4), intArrayOf(220, 50, 30), 16)
    frame.release()
    // A track that still had it gets its frames as they come.
    next().let { assertEquals(90, it.rotation); it.release() }
    Live.begin(lens)
    assertNotNull(ProcessorProvider.getProcessor(lens))
  }

  /** What the blue corner of the camera is in this frame, whichever way it came: as the camera has it, or standing up. */
  private fun blueOf(frame: VideoFrame): IntArray = if (frame.rotation == 0) colourOf(frame, HEIGHT / 4, WIDTH / 4) else colourOf(frame, WIDTH / 4, HEIGHT * 3 / 4)

  /** The camera itself, once what is drawn on it is there: the first frames of an emulator may have nothing in them. */
  private fun untilTheCameraSees() {
    repeat(50) {
      val frame = next()
      val seen = blueOf(frame)
      frame.release()
      if (seen.zip(Known.BLUE.toTypedArray()).all { (a, b) -> kotlin.math.abs(a - b) <= 16 }) return
      android.util.Log.i(TAG, "the camera by itself gave ${seen.joinToString()} in frame $it")
    }
    throw AssertionError("the camera never saw anything")
  }

  @Test
  fun aFilterThatDoesNotCompileIsAsNone() {
    untilTheCameraSees()
    wear(Known.programOf("half4 main(float2 at) { return nothing; }"))
    repeat(8) {
      val frame = next()
      Known.assertNear("the picture as it is, frame $it, turned ${frame.rotation}", blueOf(frame), Known.BLUE, 16)
      frame.release()
    }
  }

  /** From the first one on: whoever is on the other side would see each that is black. */
  @Test
  fun noFrameIsBlackWhenAFilterComesOnOrOff() {
    untilTheCameraSees()
    val red = intArrayOf(220, 50, 30)
    for (round in 0 until 3) {
      val on = round != 1
      wear(if (on) Known.SWAP else "")
      // Ours are held together, so that each is on a texture of its own. One that goes by untouched is on the only
      // texture that the camera has, and it gives no other until that one is let go of.
      val held = ArrayList<VideoFrame>()
      var seen = 0
      while (if (on) held.size < 4 else seen < 8) {
        val frame = next()
        val ours = frame.rotation == 0
        Known.assertNear("round $round, frame $seen, turned ${frame.rotation}", blueOf(frame), if (ours) red else Known.BLUE, 16)
        if (ours) held += frame else frame.release()
        assertTrue("the filter comes on", ++seen < 200)
      }
      held.forEach(VideoFrame::release)
    }
    assertEquals(0, Live.owed(lens))
  }

  private companion object {
    const val WIDTH = 640
    const val HEIGHT = 360
  }
}
