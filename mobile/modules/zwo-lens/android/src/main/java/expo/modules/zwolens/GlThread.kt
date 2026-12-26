package expo.modules.zwolens

import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLContext
import android.opengl.EGLDisplay
import android.opengl.EGLExt
import android.opengl.EGLSurface
import android.opengl.GLES11Ext
import android.opengl.GLES20
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.Process
import android.util.Log
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

internal const val TAG = "ZwoLens"

/**
 * A thread with a context of OpenGL ES 3 of its own. Whatever draws does it on
 * one of these, so that the screen and JavaScript never wait for the card.
 *
 * `shared`: whose textures it can also see, for the frames of a call.
 */
internal class GlThread(name: String, private val shared: EGLContext = EGL14.EGL_NO_CONTEXT) {
  private val thread = HandlerThread(name, Process.THREAD_PRIORITY_DISPLAY).apply { start() }
  val handler = Handler(thread.looper)
  private var display: EGLDisplay = EGL14.EGL_NO_DISPLAY
  private var config: EGLConfig? = null
  private var context: EGLContext = EGL14.EGL_NO_CONTEXT
  /** Something has to be current for the context to be, also while nothing is shown. */
  private var nowhere: EGLSurface = EGL14.EGL_NO_SURFACE

  /** What is drawn here can go to an encoder. */
  var recordable = false
    private set

  val here: Boolean get() = Looper.myLooper() == thread.looper

  /** Runs there, now if this is there. */
  fun run(work: () -> Unit) {
    if (here) work() else handler.post(work)
  }

  /**
   * Runs there and waits for what it answers. Null when it takes longer than
   * `patience`, in milliseconds, or fails. The work is still done when nobody
   * waits for it any more, and `late` is then given what came of it, to let go of.
   */
  fun <T : Any> ask(patience: Long, late: (T) -> Unit = {}, work: () -> T?): T? {
    if (here) return work()
    val given = CountDownLatch(1)
    val taken = AtomicBoolean()
    var answer: T? = null
    handler.post {
      try {
        answer = work()
      } catch (e: Throwable) {
        // Also what is no exception, as a library that is not there: on this thread it would close the app.
        Log.e(TAG, "asked and failed", e)
      }
      if (taken.compareAndSet(false, true)) given.countDown() else answer?.let(late)
    }
    if (given.await(patience, TimeUnit.MILLISECONDS) || !taken.compareAndSet(false, true)) {
      given.await()
      return answer
    }
    return null
  }

  /** On the thread. False when this phone has no OpenGL ES 3. */
  fun open(): Boolean {
    if (context != EGL14.EGL_NO_CONTEXT) return true
    display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
    val version = IntArray(2)
    if (display == EGL14.EGL_NO_DISPLAY || !EGL14.eglInitialize(display, version, 0, version, 1)) return false
    // One that an encoder can take, or any other: what is only shown does not need it.
    config = choose(true)?.also { recordable = true } ?: choose(false) ?: return false
    context = EGL14.eglCreateContext(display, config, shared, intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 3, EGL14.EGL_NONE), 0)
    if (context == EGL14.EGL_NO_CONTEXT) return false
    nowhere = EGL14.eglCreatePbufferSurface(display, config, intArrayOf(EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE), 0)
    return current(null)
  }

  private fun choose(recordable: Boolean): EGLConfig? {
    val wants = intArrayOf(
      EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8,
      EGL14.EGL_RENDERABLE_TYPE, EGLExt.EGL_OPENGL_ES3_BIT_KHR,
      EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT or EGL14.EGL_PBUFFER_BIT,
      if (recordable) EGL_RECORDABLE_ANDROID else EGL14.EGL_NONE, 1, EGL14.EGL_NONE,
    )
    val found = arrayOfNulls<EGLConfig>(1)
    val count = IntArray(1)
    return if (EGL14.eglChooseConfig(display, wants, 0, found, 0, 1, count, 0) && count[0] > 0) found[0] else null
  }

  /** `on`: a Surface or a SurfaceTexture. Null when it is already gone. */
  fun surfaceOn(on: Any): EGLSurface? = try {
    EGL14.eglCreateWindowSurface(display, config, on, intArrayOf(EGL14.EGL_NONE), 0).takeIf { it != null && it != EGL14.EGL_NO_SURFACE }
  } catch (e: IllegalArgumentException) {
    null
  }

  /** The same, for an encoder. Null when this card draws nothing that one can take. */
  fun surfaceOnEncoder(on: Any): EGLSurface? = if (recordable && !refusesEncoders) surfaceOn(on) else null

  /** Null: nowhere, with the context kept. */
  fun current(surface: EGLSurface?): Boolean {
    val on = surface ?: nowhere
    return EGL14.eglMakeCurrent(display, on, on, context)
  }

  /** False when what it was drawn on, or the card itself, is gone. */
  fun swap(surface: EGLSurface, atNs: Long? = null): Boolean {
    if (atNs != null) EGLExt.eglPresentationTimeANDROID(display, surface, atNs)
    return EGL14.eglSwapBuffers(display, surface)
  }

  /** Drawing on the surface that is current does not wait for a screen to be ready for it. Never for an encoder, which would then lose frames. */
  fun hurry() {
    EGL14.eglSwapInterval(display, 0)
  }

  val isLost: Boolean get() = EGL14.eglGetError() == EGL14.EGL_CONTEXT_LOST

  fun drop(surface: EGLSurface) {
    current(null)
    EGL14.eglDestroySurface(display, surface)
  }

  /** Whatever was on the card has to have been let go of before. */
  fun close() {
    if (display != EGL14.EGL_NO_DISPLAY) {
      EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
      if (nowhere != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(display, nowhere)
      if (context != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(display, context)
      EGL14.eglReleaseThread()
    }
    context = EGL14.EGL_NO_CONTEXT
    nowhere = EGL14.EGL_NO_SURFACE
  }

  fun quit() {
    handler.post { close() }
    thread.quitSafely()
  }

  companion object {
    private const val EGL_RECORDABLE_ANDROID = 0x3142

    /** As a card that has no way to an encoder. Only the tests say so. */
    @Volatile internal var refusesEncoders = false

    /** A texture that a camera or a decoder can write on. */
    fun texture(target: Int = GLES11Ext.GL_TEXTURE_EXTERNAL_OES): Int {
      val name = IntArray(1)
      GLES20.glGenTextures(1, name, 0)
      GLES20.glBindTexture(target, name[0])
      GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
      GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
      GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
      GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
      return name[0]
    }
  }
}
