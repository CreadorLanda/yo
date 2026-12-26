package expo.modules.zwolens

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.SurfaceTexture
import android.opengl.GLES20
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import android.view.Surface
import java.io.File
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit
import kotlin.math.abs

/** `wrong`: empty when filters are drawn here. `weak`: they are, and with nothing worn the phone is better off without us. */
internal class Found(val wrong: String, val weak: Boolean)

/**
 * Whether this phone draws filters, and draws them rightly. It is found out once
 * for each version of the app, with a small picture that goes the same way as a
 * frame of the camera, to a screen and to a video: some cards say that they can,
 * and then draw nothing, or close the app. That is why it is written down before
 * it is tried.
 */
internal class Trial(private val context: Context, version: String) {
  private val kept = context.getSharedPreferences("zwo-lens", Context.MODE_PRIVATE)
  private val name = "$version ${android.os.Build.FINGERPRINT}"

  /** Not on the main thread. */
  @SuppressLint("ApplySharedPref")
  fun run(): Found {
    begin()
    kept.getString(SAID, null)?.let { return Found(it, kept.getBoolean(WEAK, false)) }
    val tries = kept.getInt(TRIES, 0)
    // Once may have been a coincidence.
    if (tries >= 2) return keep(Found("it closed the app", false))
    kept.edit().putInt(TRIES, tries + 1).commit()
    return keep(draw())
  }

  /** It was found out later, by somebody who filmed. */
  fun cannotFilm() {
    begin()
    keep(Found(CANNOT_FILM, false))
  }

  @SuppressLint("ApplySharedPref")
  private fun begin() {
    if (kept.getString(NAME, null) != name) kept.edit().clear().putString(NAME, name).commit()
  }

  private fun keep(found: Found) = found.also { kept.edit().putString(SAID, it.wrong).putBoolean(WEAK, it.weak).remove(TRIES).apply() }

  private fun draw(): Found {
    val lens = "trial-${System.nanoTime()}"
    val gl = GlThread("zwo-lens-trial")
    val ears = HandlerThread("zwo-lens-ears").apply { start() }
    val size = Size(64, 64)
    try {
      return gl.ask(6000) {
        if (!gl.open()) return@ask no("no OpenGL ES 3")
        val drawer = try {
          Drawer.make(lens, 0f)
        } catch (e: LinkageError) {
          return@ask no(e.message ?: "no library")
        }
        if (!drawer.works) return@ask no("no engine")
        Drawer.wear(lens, PROGRAM, emptyArray(), floatArrayOf(), 0f)
        val name = GlThread.texture()
        val texture = SurfaceTexture(name).apply { setDefaultBufferSize(size.width, size.height) }
        val landed = Semaphore(0)
        texture.setOnFrameAvailableListener({ landed.release() }, Handler(ears.looper))
        val surface = Surface(texture)
        try {
          val canvas = surface.lockCanvas(null)
          corners(canvas, size)
          surface.unlockCanvasAndPost(canvas)
          if (!landed.tryAcquire(2, TimeUnit.SECONDS)) return@ask no("no frame")
          texture.updateTexImage()
          val matrix = FloatArray(16).also(texture::getTransformMatrix)
          drawer.paint(name, true, size, size, Place.of(matrix, 0, null), Light.SCREEN, 0f)
          val points = drawer.take(size) ?: return@ask no("nothing to read")
          if (!isRight(points, size)) return@ask no("the colours are wrong")
          val place = Place.of(matrix, 0, null)
          if (!films(gl) { drawer.pass(name, size, place, Light.SCREEN, it.drawn, turned = it.turned) }) return@ask no(CANNOT_FILM)
          Found("", weak = isSmall() || msFor(gl) { room -> drawer.pass(name, size, place, Light.SCREEN, SCREEN, framebuffer = room) } > LIGHT_MS * Drawer.patience)
        } finally {
          drawer.free()
          surface.release()
          texture.release()
          GLES20.glDeleteTextures(1, intArrayOf(name), 0)
        }
      } ?: no("the card does not answer")
    } finally {
      ears.quitSafely()
      gl.quit()
    }
  }

  private fun no(why: String) = Found(why, false)

  /** Whether what is drawn gets to an encoder. One that somebody else has now says nothing of the phone. */
  private fun films(gl: GlThread, draw: (VideoWriter) -> Boolean): Boolean {
    val writer = try {
      VideoWriter(File(context.cacheDir, "lens-trial.mp4").path, SCREEN.within(Stage.SENT_SHORT), 1_000_000, Stage.FRAMES, 0, false)
    } catch (e: Exception) {
      Log.w(TAG, "no encoder for the trial", e)
      return true
    }
    try {
      val surface = gl.surfaceOnEncoder(writer.surface) ?: return false
      return (gl.current(surface) && draw(writer) && gl.swap(surface, 0)).also { gl.drop(surface) }
    } finally {
      writer.cancel()
    }
  }

  private fun isSmall() = (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).isLowRamDevice

  /** How long the card takes with a frame that goes straight to a screen, which is all that is asked of it while nothing is worn. */
  private fun msFor(gl: GlThread, draw: (Int) -> Boolean): Float {
    gl.current(null)
    Drawer.rest()
    val (texture, room) = GlThread.texture(GLES20.GL_TEXTURE_2D) to IntArray(1)
    GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, SCREEN.width, SCREEN.height, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null)
    GLES20.glGenFramebuffers(1, room, 0)
    GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, room[0])
    GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, texture, 0)
    // The first ones also make it ready.
    repeat(3) { draw(room[0]) }
    GLES20.glFinish()
    val from = System.nanoTime()
    repeat(LOOKS) {
      draw(room[0])
      GLES20.glFinish()
    }
    val ms = (System.nanoTime() - from) / 1e6f / LOOKS
    GLES20.glDeleteFramebuffers(1, room, 0)
    GLES20.glDeleteTextures(1, intArrayOf(texture), 0)
    return ms
  }

  private fun corners(canvas: Canvas, size: Size) {
    val (w, h) = size.width / 2f to size.height / 2f
    val paint = Paint()
    CORNERS.forEachIndexed { i, colour ->
      paint.color = colour
      canvas.drawRect(i % 2 * w, i / 2 * h, i % 2 * w + w, i / 2 * h + h, paint)
    }
  }

  /** The program turns red into blue and blue into red, so nothing that merely passes by is taken for right. */
  private fun isRight(points: ByteArray, size: Size): Boolean = CORNERS.withIndex().all { (i, colour) ->
    val x = size.width / 4 + i % 2 * size.width / 2
    val y = size.height / 4 + i / 2 * size.height / 2
    val at = (y * size.width + x) * 4
    val near = { k: Int, wanted: Int -> abs((points[at + k].toInt() and 255) - wanted) <= 6 }
    near(0, Color.blue(colour)) && near(1, Color.green(colour)) && near(2, Color.red(colour))
  }

  private companion object {
    const val NAME = "name"
    const val SAID = "said"
    const val TRIES = "tries"
    const val WEAK = "weak"
    const val CANNOT_FILM = "it cannot film"
    val SCREEN = Size(1080, 1920)
    const val LOOKS = 8
    /** Of the 33 that a frame has, with a screen, a video and the rest of the app to draw as well. */
    const val LIGHT_MS = 6f
    val CORNERS = intArrayOf(Color.rgb(230, 40, 20), Color.rgb(30, 200, 60), Color.rgb(20, 50, 220), Color.rgb(240, 180, 90))
    private const val TURNED = "uniform shader image;\nhalf4 main(float2 p) { return image.eval(p).bgra; }"
    val PROGRAM = "zwo.lens 1 0 0\nstage through\nlook image image\nsksl ${TURNED.length}\n$TURNED\nend\n"
  }
}
