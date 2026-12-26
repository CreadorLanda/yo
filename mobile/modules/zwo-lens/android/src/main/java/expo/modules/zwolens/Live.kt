package expo.modules.zwolens

import android.graphics.Matrix
import android.opengl.GLES20
import android.opengl.GLES30
import android.util.Log
import com.oney.WebRTCModule.EglUtils
import com.oney.WebRTCModule.videoEffects.ProcessorProvider
import com.oney.WebRTCModule.videoEffects.VideoFrameProcessor
import org.webrtc.EglBase14
import org.webrtc.RendererCommon
import org.webrtc.SurfaceTextureHelper
import org.webrtc.TextureBufferImpl
import org.webrtc.VideoFrame
import org.webrtc.YuvConverter
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * The frames of a call or of a live, between the camera and whoever sends them.
 *
 * WebRTC waits here for each one, on the only thread its camera has. So what
 * goes wrong, or takes too long, lets the frame go on as it came: a call without
 * a filter is still a call. Null says that, and it is the only safe way to say
 * it: the same frame given back would be released once too often.
 *
 * It outlives a camera that is turned off and on again, which makes a new track
 * and asks for a processor again by the same name, and is given this one.
 */
internal class Live private constructor(override val lens: String) : VideoFrameProcessor, Drawing {
  private val gl = GlThread("zwo-lens-live", (EglUtils.getRootEglBaseContext() as? EglBase14.Context)?.rawContext ?: android.opengl.EGL14.EGL_NO_CONTEXT)
  private var drawer: Drawer? = null
  private var converter: YuvConverter? = null
  private var broken = false
  private var from = 0L
  private val busy = AtomicBoolean()

  /** A texture that a frame goes out on, taken again once nobody is looking at it any more. */
  private class Room(val size: Size) {
    val texture = GlThread.texture(GLES20.GL_TEXTURE_2D)
    val framebuffer: Int

    init {
      GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, size.width, size.height, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null)
      val name = IntArray(1)
      GLES20.glGenFramebuffers(1, name, 0)
      framebuffer = name[0]
      GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, framebuffer)
      GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, texture, 0)
      GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0)
    }

    fun free() {
      GLES20.glDeleteFramebuffers(1, intArrayOf(framebuffer), 0)
      GLES20.glDeleteTextures(1, intArrayOf(texture), 0)
    }
  }
  private val free = ArrayList<Room>()
  private var out = 0
  @Volatile private var ended = false

  /** Passed from the thread that draws to the one that waits, or let go of when it no longer waits. */
  private class Answer {
    private val state = AtomicInteger(WAITING)
    private val given = CountDownLatch(1)
    private var frame: VideoFrame? = null

    fun give(frame: VideoFrame?) {
      this.frame = frame
      if (state.compareAndSet(WAITING, GIVEN)) given.countDown() else frame?.release()
    }

    fun take(patience: Long): VideoFrame? {
      if (!given.await(patience, TimeUnit.MILLISECONDS) && state.compareAndSet(WAITING, LEFT)) return null
      given.await()
      return frame
    }

    private companion object {
      const val WAITING = 0
      const val GIVEN = 1
      const val LEFT = 2
    }
  }

  override fun process(frame: VideoFrame, textureHelper: SurfaceTextureHelper): VideoFrame? {
    val buffer = frame.buffer as? VideoFrame.TextureBuffer ?: return null
    if (ended || !busy.compareAndSet(false, true)) return null
    // It is looked at from another thread, for longer than this one waits if it has to.
    frame.retain()
    val answer = Answer()
    val asked = gl.handler.post {
      var done: VideoFrame? = null
      try {
        done = draw(frame, buffer)
      } catch (e: Exception) {
        Log.e(TAG, "a frame of a live", e)
      } finally {
        // An encoder that works with the processor has WebRTC draw here next.
        if (drawer != null) Drawer.rest()
        frame.release()
        busy.set(false)
        answer.give(done)
      }
    }
    if (!asked) {
      frame.release()
      return null
    }
    return answer.take(PATIENCE_MS * Drawer.patience)
  }

  private fun open() {
    if (broken) return
    if (gl.open()) drawer = Drawer.make(lens, Drawer.SENT).takeIf { it.works }
    if (drawer == null) {
      broken = true
      return Drawer.say(lens, "broken", "there is no card that can do it")
    }
    // For an encoder that works with the processor. It asks from its own thread, and is answered on this one.
    converter = YuvConverter()
  }

  private fun draw(frame: VideoFrame, buffer: VideoFrame.TextureBuffer): VideoFrame? {
    // To begin takes longer than a frame, and this one does not wait for it.
    val drawer = drawer ?: return null.also { open() }
    drawer.heat(Heat.level)
    if (drawer.idle) {
      drawer.prepareOne()
      return null
    }
    gl.current(null)
    val own = Size(buffer.width, buffer.height)
    val size = if (frame.rotation % 180 == 0) own else own.turned
    val at = drawer.sizeOf(size.width, size.height)
    val place = Place.of(RendererCommon.convertMatrixFromAndroidGraphicsMatrix(buffer.transformMatrix), frame.rotation, null)
    if (from == 0L) from = frame.timestampNs
    val time = maxOf(0f, (frame.timestampNs - from) / 1e9f)
    // First of all, since it may have to be made, and nothing of what draws is bound yet.
    val room = room(at) ?: return null
    val done = Watch.over(this) { drawer.paint(buffer.textureId, buffer.type == VideoFrame.TextureBuffer.Type.OES, at, size, place, Light.SCREEN, time) }
    if (!done || !drawer.put(at, framebuffer = room.framebuffer, fromBelow = true) || !finished()) {
      free.add(room)
      return null
    }
    drawer.prepareOne()
    out++
    // It goes out standing up, whichever way the camera lies.
    return VideoFrame(TextureBufferImpl(at.width, at.height, VideoFrame.TextureBuffer.Type.RGB, room.texture, Matrix(), gl.handler, converter, { gl.run { back(room) } }), 0, frame.timestampNs)
  }

  /** Null when all of them are still being looked at: an encoder that is that far behind does not need one more. */
  private fun room(size: Size): Room? {
    free.filter { it.size != size }.forEach { it.free(); free.remove(it) }
    return free.removeLastOrNull() ?: if (out < MOST) Room(size) else null
  }

  private fun back(room: Room) {
    out--
    free.add(room)
    if (ended) close()
  }

  /** Whoever takes the frame looks at it with another context, which may only do so once this one is done with it. */
  private fun finished(): Boolean {
    val fence = GLES30.glFenceSync(GLES30.GL_SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (fence == 0L) {
      GLES20.glFinish()
      return true
    }
    val done = GLES30.glClientWaitSync(fence, GLES30.GL_SYNC_FLUSH_COMMANDS_BIT, FENCE_NS)
    GLES30.glDeleteSync(fence)
    return done == GLES30.GL_ALREADY_SIGNALED || done == GLES30.GL_CONDITION_SATISFIED
  }

  private fun close() {
    if (out > 0) return
    free.forEach(Room::free)
    free.clear()
    converter?.release()
    converter = null
    drawer?.free()
    drawer = null
    gl.quit()
  }

  companion object {
    /** More than a frame, since the first one of a filter also compiles it. */
    private const val PATIENCE_MS = 300L
    private const val FENCE_NS = 1_000_000_000L
    private const val MOST = 4

    private val all = HashMap<String, Live>()

    /** From now on, a track that asks for an effect with the name of the lens is given what it wears. */
    @Synchronized fun begin(lens: String) {
      if (all.containsKey(lens)) return
      val live = Live(lens)
      all[lens] = live
      ProcessorProvider.addProcessor(lens) { live }
    }

    /** Once no track has it. A frame that is still out there is waited for. */
    @Synchronized fun end(lens: String) {
      val live = all.remove(lens) ?: return
      ProcessorProvider.removeProcessor(lens)
      live.ended = true
      live.gl.run { live.close() }
    }

    /** How many frames went out and were not let go of. For the tests. */
    @Synchronized fun owed(lens: String): Int = all[lens]?.let { live -> live.gl.ask(1000) { live.out } } ?: 0
  }
}
