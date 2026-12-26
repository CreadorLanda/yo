package expo.modules.zwolens

import android.annotation.SuppressLint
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
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit
import kotlin.math.abs

/**
 * Whether this phone draws filters, and draws them rightly. It is found out once
 * for each version of the app, with a small picture that goes the same way as a
 * frame of the camera: some cards say that they can, and then draw nothing, or
 * close the app. That is why it is written down before it is tried.
 */
internal class Trial(context: Context, version: String) {
  private val kept = context.getSharedPreferences("zwo-lens", Context.MODE_PRIVATE)
  private val name = "$version ${android.os.Build.FINGERPRINT}"

  /** Empty when it does, and otherwise why not. Not on the main thread. */
  @SuppressLint("ApplySharedPref")
  fun run(): String {
    if (kept.getString(NAME, null) != name) kept.edit().clear().putString(NAME, name).commit()
    kept.getString(SAID, null)?.let { return it }
    val tries = kept.getInt(TRIES, 0)
    // Once may have been a coincidence.
    if (tries >= 2) return "it closed the app".also(::keep)
    kept.edit().putInt(TRIES, tries + 1).commit()
    val said = try {
      draw()
    } catch (e: Exception) {
      Log.w(TAG, "the trial", e)
      e.message ?: "it failed"
    } catch (e: UnsatisfiedLinkError) {
      e.message ?: "no library"
    }
    keep(said)
    return said
  }

  private fun keep(said: String) = kept.edit().putString(SAID, said).remove(TRIES).apply()

  private fun draw(): String {
    val lens = "trial-${System.nanoTime()}"
    val gl = GlThread("zwo-lens-trial")
    val ears = HandlerThread("zwo-lens-ears").apply { start() }
    val size = Size(64, 64)
    try {
      return gl.ask(6000) {
        if (!gl.open()) return@ask "no OpenGL ES 3"
        val drawer = Drawer.make(lens, 0f)
        if (!drawer.works) return@ask "no engine"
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
          if (!landed.tryAcquire(2, TimeUnit.SECONDS)) return@ask "no frame"
          texture.updateTexImage()
          val matrix = FloatArray(16).also(texture::getTransformMatrix)
          drawer.paint(name, true, size, size, Place.of(matrix, 0, null), Light.SCREEN, 0f)
          val points = drawer.take(size) ?: return@ask "nothing to read"
          if (isRight(points, size)) "" else "the colours are wrong"
        } finally {
          drawer.free()
          surface.release()
          texture.release()
          GLES20.glDeleteTextures(1, intArrayOf(name), 0)
        }
      } ?: "the card does not answer"
    } finally {
      ears.quitSafely()
      gl.quit()
    }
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
    val CORNERS = intArrayOf(Color.rgb(230, 40, 20), Color.rgb(30, 200, 60), Color.rgb(20, 50, 220), Color.rgb(240, 180, 90))
    private const val TURNED = "uniform shader image;\nhalf4 main(float2 p) { return image.eval(p).bgra; }"
    val PROGRAM = "zwo.lens 1 0 0\nstage through\nlook image image\nsksl ${TURNED.length}\n$TURNED\nend\n"
  }
}
