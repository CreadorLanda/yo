package expo.modules.zwolens

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.view.Surface
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertTrue
import java.io.File
import java.nio.ByteBuffer
import kotlin.concurrent.thread
import kotlin.math.abs

/**
 * What the tests know beforehand. `known.mp4` was made with ffmpeg and not with
 * our own code: 640 by 360 and turned a quarter to the right to be seen, sixty
 * frames a second for two seconds and a half, with a tone in stereo. As it is
 * seen it is red and green above, and below blue, and a grey that is 40 and gets
 * 40 lighter each half second.
 */
internal object Known {
  val context get() = InstrumentationRegistry.getInstrumentation().targetContext
  private val own get() = InstrumentationRegistry.getInstrumentation().context

  /** Holds what a lens wears, as JavaScript does in the app. Without somebody who does, it is gone before anything draws with it. */
  fun hold(lens: String): Long = Drawer.watch(lens) {}

  /** Of a card that is drawn by a processor, beside one of a phone (`Drawer.patience`). */
  const val SLOW = 100

  val RED = intArrayOf(200, 40, 20)
  val GREEN = intArrayOf(20, 180, 60)
  val BLUE = intArrayOf(30, 50, 220)
  val GREY = intArrayOf(120, 120, 120)

  /** Red becomes blue and blue red. */
  val SWAP = programOf("uniform shader image;\nhalf4 main(float2 at) { return image.eval(at).bgra; }")
  /** Half as light, and it looks at the point on its left, so it needs what came before drawn first. */
  val BESIDE = programOf("uniform shader image;\nhalf4 main(float2 at) { return half4(image.eval(at - float2(1.0, 0.0)).rgb * 0.5, 1.0); }", around = true)

  fun programOf(sksl: String, around: Boolean = false) = "zwo.lens 1 0 0\nstage ${if (around) "around" else "through"}\nlook image image\nsksl ${sksl.toByteArray().size}\n$sksl\nend\n"
  fun dress(program: String) = Dress(program, emptyArray(), floatArrayOf(), 0f)

  fun file(name: String) = File(context.cacheDir, name).apply { delete() }

  fun video(): Uri {
    val to = file("known.mp4")
    own.assets.open("known.mp4").use { from -> to.outputStream().use(from::copyTo) }
    return Uri.fromFile(to)
  }

  /** Four colours, in the order they are read. */
  fun corners(canvas: Canvas, width: Int, height: Int, grey: Int = GREY[0]) {
    val paint = Paint()
    listOf(RED, GREEN, BLUE, intArrayOf(grey, grey, grey)).forEachIndexed { i, (r, g, b) ->
      paint.color = Color.rgb(r, g, b)
      val (x, y) = i % 2 * width / 2f to i / 2 * height / 2f
      canvas.drawRect(x, y, x + width / 2f, y + height / 2f, paint)
    }
  }

  /** Draws the four colours on a surface, over and over, while `work` runs. */
  fun <T> filming(surface: Surface, work: () -> T): T {
    var on = true
    val camera = thread {
      while (on) {
        val canvas = surface.lockCanvas(null)
        corners(canvas, 640, 360)
        surface.unlockCanvasAndPost(canvas)
        Thread.sleep(33)
      }
    }
    try {
      return work()
    } finally {
      on = false
      camera.join()
    }
  }

  fun waitFor(what: String, so: () -> Boolean) {
    val until = System.nanoTime() + 20_000_000_000
    while (!so()) {
      assertTrue("$what: not after 20 s", System.nanoTime() < until)
      Thread.sleep(100)
    }
  }

  /** The middle of each quarter, in the order they are read. */
  fun middles(width: Int, height: Int) = listOf(width / 4 to height / 4, width * 3 / 4 to height / 4, width / 4 to height * 3 / 4, width * 3 / 4 to height * 3 / 4)

  fun assertColours(what: String, picture: Bitmap, vararg wanted: IntArray, most: Int = 14) = middles(picture.width, picture.height).forEachIndexed { i, (x, y) ->
    val c = picture.getPixel(x, y)
    assertNear("$what, quarter $i", intArrayOf(Color.red(c), Color.green(c), Color.blue(c)), wanted[i], most)
  }

  fun assertNear(what: String, seen: IntArray, wanted: IntArray, most: Int) =
    assertTrue("$what: ${seen.joinToString()} and not ${wanted.joinToString()}", seen.zip(wanted).all { (a, b) -> abs(a - b) <= most })
}

/** A video as anybody else would open it. */
internal class Seen(path: String) {
  class Track(val format: MediaFormat, val timesUs: List<Long>, val first: ByteArray)

  val turn: Int
  val durationMs: Long
  val picture: Track
  val sound: Track?
  private val retriever = MediaMetadataRetriever().apply { setDataSource(path) }

  init {
    turn = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toInt() ?: 0
    durationMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)!!.toLong()
    val file = MediaExtractor().apply { setDataSource(path) }
    val tracks = (0 until file.trackCount).map { read(file, it) }
    file.release()
    picture = tracks.first { it.format.getString(MediaFormat.KEY_MIME)!!.startsWith("video/") }
    sound = tracks.firstOrNull { it.format.getString(MediaFormat.KEY_MIME)!!.startsWith("audio/") }
  }

  private fun read(file: MediaExtractor, track: Int): Track {
    file.selectTrack(track)
    file.seekTo(0, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
    val times = ArrayList<Long>()
    val bytes = ByteBuffer.allocate(1 shl 20)
    // The second one: the first of a sound is only silence before it begins.
    var kept = ByteArray(0)
    while (true) {
      val count = file.readSampleData(bytes, 0)
      if (count < 0) break
      if (times.size == 1) kept = bytes.array().copyOf(count)
      times.add(file.sampleTime)
      file.advance()
    }
    file.unselectTrack(track)
    return Track(file.getTrackFormat(track), times, kept)
  }

  /** The way up it is seen. */
  fun at(ms: Long): Bitmap = retriever.getFrameAtTime(ms * 1000, MediaMetadataRetriever.OPTION_CLOSEST)!!
}
