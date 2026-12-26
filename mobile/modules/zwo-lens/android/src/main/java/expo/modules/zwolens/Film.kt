package expo.modules.zwolens

import android.media.AudioRecord
import android.opengl.EGLSurface
import android.os.SystemClock
import android.util.Log
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.CountDownLatch
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread
import kotlin.math.abs

/** Whoever films here has to do it without us. `ever`: this phone has no way from its card to an encoder, and not only now. */
internal class CannotFilm(why: String, val ever: Boolean) : Exception(why)

/** There is no room left for a video. */
internal class NoRoom : Exception("there is no room left")

/**
 * A video while it is being filmed. It ends once, whoever asks and however many
 * do, on a thread of its own: the card may be stuck and the camera gone, and
 * still the microphone is let go of and what was filmed is a file.
 *
 * It also ends by itself, before anything is lost: when the phone is nearly full,
 * when the pictures stop coming, and when the file cannot be written. `ended` is
 * told then, with one of the words below and with the file, if there is one.
 */
internal class Film(private val gl: GlThread, private val surface: EGLSurface, private val writer: VideoWriter, private val path: String, private val microphone: AudioRecord?, private val ended: (String, Written?) -> Unit) {
  private val asked = CountDownLatch(1)
  private val result = CompletableFuture<Written>()
  /** All of this is behind `this`: the card draws on one thread, and the end comes from any. */
  private var why: String? = null
  private var closed = false
  private var sound: Microphone? = null
  private var lastNs = -1L
  private var dropped = false
  @Volatile private var seenAt = SystemClock.elapsedRealtime()

  init {
    thread(name = "zwo-lens-film") { run() }
  }

  val isOver: Boolean get() = asked.count == 0L

  /** On the thread that draws. Draws a frame on it, by `draw`, unless it is over or that one was there already. */
  fun take(atNs: Long, draw: (VideoWriter) -> Boolean) {
    synchronized(this) {
      if (closed || dropped || atNs <= lastNs) return
      // With the first picture, since nothing that is heard before it is kept.
      if (lastNs < 0 && microphone != null) {
        // Cameras count from when the phone was turned on, or only while it was awake. Whichever is nearer to now is theirs.
        val sinceBoot = abs(SystemClock.elapsedRealtimeNanos() - atNs) < abs(System.nanoTime() - atNs)
        sound = Microphone(microphone, sinceBoot, writer)
      }
      lastNs = atNs
    }
    seenAt = SystemClock.elapsedRealtime()
    if (gl.current(surface) && draw(writer)) gl.swap(surface, atNs)
  }

  /** `by`: why it ends by itself. Null when somebody asked for it. */
  fun end(by: String? = null) {
    synchronized(this) {
      if (isOver) return
      why = by
      asked.countDown()
    }
  }

  /** The file, once it is whole. Not on the thread that draws. */
  fun written(): Written = try {
    result.get()
  } catch (e: ExecutionException) {
    throw e.cause ?: e
  }

  /** On the thread that draws, which is about to go away. */
  fun drop() {
    synchronized(this) {
      if (dropped) return
      dropped = true
    }
    gl.drop(surface)
  }

  private fun run() {
    while (!asked.await(LOOK_MS, TimeUnit.MILLISECONDS)) trouble()?.let(::end)
    synchronized(this) { closed = true }
    gl.run(::drop)
    // One that never saw a picture never began its sound either.
    synchronized(this) { sound }?.stop() ?: microphone?.release()
    val written = try {
      writer.finish().also(result::complete)
    } catch (e: Exception) {
      Log.e(TAG, "a video was not written", e)
      result.completeExceptionally(e)
      null
    }
    why?.let { ended(it, written) }
  }

  private fun trouble(): String? = when {
    writer.hasFailed -> FAILED
    roomIn(path) < leastRoom -> FULL
    SystemClock.elapsedRealtime() - seenAt > GAP_MS * Drawer.patience -> LEFT
    else -> null
  }

  companion object {
    /** The camera or the app went away. */
    const val LEFT = "left"
    const val FULL = "full"
    const val FAILED = "failed"

    private const val LOOK_MS = 250L
    /** A camera that gives nothing for this long is with somebody else. */
    private const val GAP_MS = 4000L
    /** An MP4 is only one once its last part is written, so there has to be room for that, and for whatever else the phone writes. */
    const val LEAST_ROOM = 24L * 1024 * 1024
    /** Only the tests change it. */
    @Volatile internal var leastRoom = LEAST_ROOM

    fun roomIn(path: String): Long = File(path).parentFile?.usableSpace ?: Long.MAX_VALUE
    fun hasRoom(path: String): Boolean = roomIn(path) > 2 * leastRoom
  }
}
