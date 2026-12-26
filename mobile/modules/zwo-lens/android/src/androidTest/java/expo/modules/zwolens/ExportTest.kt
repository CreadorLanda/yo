package expo.modules.zwolens

import android.graphics.Bitmap
import android.graphics.Canvas
import android.media.MediaFormat
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import androidx.test.ext.junit.runners.AndroidJUnit4
import expo.modules.zwolens.Known.BLUE
import expo.modules.zwolens.Known.GREEN
import expo.modules.zwolens.Known.RED
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import kotlin.math.abs

@RunWith(AndroidJUnit4::class)
class ExportTest {
  private fun export(program: String = Known.SWAP, startMs: Long = 0, endMs: Long = 0, short: Int = 720, sound: Boolean = true, from: Uri = Known.video(), progress: Export.(Float) -> Unit = {}): Written {
    lateinit var export: Export
    export = Export(Known.context, ExportOf(from, Known.file("out.mp4").path, Known.dress(program), startMs, endMs, short, 30, 1_500_000, sound)) { export.progress(it) }
    return export.run()
  }

  private fun grey(level: Int) = IntArray(3) { level }
  private fun swapped(c: IntArray) = intArrayOf(c[2], c[1], c[0])

  @Test
  fun aWholeVideo() {
    var last = 0f
    val out = export { last = it }
    val seen = Seen(out.path)
    val before = Seen(Known.file("again.mp4").also { to -> File(Known.video().path!!).copyTo(to) }.path)

    assertEquals(Size(360, 640), out.size)
    val frame = seen.at(700)
    assertEquals("it stands up", 360 to 640, frame.width to frame.height)
    Known.assertColours("the filter is on it", frame, swapped(RED), swapped(GREEN), swapped(BLUE), grey(80))
    Known.assertColours("and at the end too", seen.at(2300), swapped(RED), swapped(GREEN), swapped(BLUE), grey(200))
    assertTrue("as long as it was: ${seen.durationMs}", abs(seen.durationMs - 2500) < 70)
    assertTrue("thirty frames a second, of sixty: ${seen.picture.timesUs.size}", seen.picture.timesUs.size in 72..77)
    assertTrue("evenly", seen.picture.timesUs.sorted().zipWithNext().all { (a, b) -> b - a in 15_000L..52_000L })

    val sound = seen.sound!!
    assertEquals(MediaFormat.MIMETYPE_AUDIO_AAC, sound.format.getString(MediaFormat.KEY_MIME))
    assertEquals(2, sound.format.getInteger(MediaFormat.KEY_CHANNEL_COUNT))
    assertEquals(48_000, sound.format.getInteger(MediaFormat.KEY_SAMPLE_RATE))
    assertArrayEquals("the sound is the same, bit by bit", before.sound!!.first, sound.first)
    assertTrue("and as long: ${sound.timesUs.size}", abs(sound.timesUs.size - before.sound.timesUs.size) <= 2)
    assertFalse(out.silent)
    assertTrue("it said how far it was: $last", last > 0.9f)
  }

  @Test
  fun aStretchOfIt() {
    val seen = Seen(export(startMs = 500, endMs = 2000).path)
    assertTrue("a second and a half: ${seen.durationMs}", abs(seen.durationMs - 1500) < 70)
    Known.assertColours("from where it was asked", seen.at(100), swapped(RED), swapped(GREEN), swapped(BLUE), grey(80))
    Known.assertColours("to where it was asked", seen.at(1400), swapped(RED), swapped(GREEN), swapped(BLUE), grey(160))
    val times = seen.sound!!.timesUs
    assertTrue("the sound begins with it, and ends with it: ${times.first()} ${times.last()}", times.first() < 50_000 && times.last() in 1_400_000L..1_520_000L)
  }

  @Test
  fun smallerAndWithoutSound() {
    val out = export(program = Known.BESIDE, short = 180, sound = false)
    val seen = Seen(out.path)
    val frame = seen.at(300)
    assertEquals(180 to 320, frame.width to frame.height)
    Known.assertColours("half as light", frame, *listOf(RED, GREEN, BLUE, grey(40)).map { c -> IntArray(3) { c[it] / 2 } }.toTypedArray())
    assertNull(seen.sound)
  }

  @Test
  fun withNoFilterItIsOnlyCopied() {
    Known.assertColours("as it was", Seen(export(program = "").path).at(700), RED, GREEN, BLUE, grey(80))
  }

  @Test
  fun itStopsWhenNobodyWantsIt() {
    val out = Known.file("out.mp4")
    val thrown = runCatching { export { if (it > 0.2f) stopped = true } }.exceptionOrNull()
    assertTrue("$thrown", thrown is Stopped)
    assertFalse("nothing is left behind", out.exists())
    // And whatever it had is free for the next one.
    assertNotNull(export(endMs = 400))
  }

  @Test
  fun whatIsNotAVideoIsRefused() {
    val text = Known.file("no.mp4").apply { writeText("this is not a video") }
    assertNotNull(runCatching { export(from = Uri.fromFile(text)) }.exceptionOrNull())
    assertNotNull(runCatching { export(from = Uri.parse("file:///nowhere.mp4")) }.exceptionOrNull())
  }

  @Test
  fun aPhotoThatLiesOnItsSide() {
    val from = Known.file("lying.jpg")
    val picture = Bitmap.createBitmap(640, 400, Bitmap.Config.ARGB_8888).also { Known.corners(Canvas(it), 640, 400) }
    from.outputStream().use { picture.compress(Bitmap.CompressFormat.JPEG, 95, it) }
    ExifInterface(from.path).apply { setAttribute(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_ROTATE_90.toString()) }.saveAttributes()
    val to = Known.file("baked.jpg")
    assertEquals(Size(400, 640), bake(from.path, Known.dress(Known.SWAP), to.path, 92))
    val baked = android.graphics.BitmapFactory.decodeFile(to.path)
    // Turned to the right, what was below on the left is now above on the left.
    Known.assertColours("it stands up, with the filter", baked, swapped(BLUE), swapped(RED), Known.GREY, swapped(GREEN), most = 8)
    assertNull(bake("/nowhere.jpg", Known.dress(Known.SWAP), to.path, 92))
  }

  /** What is sent has the filter that was seen on it, or nothing is sent. */
  @Test
  fun withAFilterThatCannotBeDrawnNothingIsWritten() {
    val without = Dress(Known.SWAP.replace("zwo.lens 1 0 0", "zwo.lens 1 1 0"), arrayOf("/gone.png"), floatArrayOf(), 0f)
    val photo = Known.file("plain.jpg")
    val picture = Bitmap.createBitmap(64, 40, Bitmap.Config.ARGB_8888).also { Known.corners(Canvas(it), 64, 40) }
    photo.outputStream().use { picture.compress(Bitmap.CompressFormat.JPEG, 95, it) }
    val to = Known.file("without.jpg")
    assertNotNull(runCatching { bake(photo.path, without, to.path, 92) }.exceptionOrNull())
    assertFalse(to.exists())
    val film = Known.file("without.mp4")
    assertNotNull(runCatching { Export(Known.context, ExportOf(Known.video(), film.path, without, 0, 400, 720, 30, 1_500_000, false)) {}.run() }.exceptionOrNull())
    assertFalse(film.exists())
  }
}
