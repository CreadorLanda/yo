package expo.modules.zwolens

import com.margelo.nitro.zwolens.ZwoLensOnLoad

/**
 * What draws with the card (cpp/drawer.hpp). It belongs to the thread and to the
 * context that were there when it was made, and everything is asked of it from
 * there. Once it was let go of, as when the card is lost in the middle of a
 * frame, it draws nothing and says so.
 */
internal class Drawer private constructor(private var handle: Long) {
  val works: Boolean get() = handle != 0L

  /** How large to draw something this large: smaller when the card does not keep up. */
  fun sizeOf(width: Int, height: Int): Size = if (works) unpaired(sizeOf(handle, width, height)) else Size(width, height)

  /** `bare`: as if nothing were worn. */
  fun paint(texture: Int, external: Boolean, size: Size, own: Size, place: FloatArray, light: Light, time: Float, bare: Boolean = false): Boolean =
    works && paint(handle, texture, external, size.width, size.height, own.width, own.height, place, light.ordinal, time, bare)

  /** A frame as it came, straight onto the surface that is current, when nothing is worn. `own`: how large it is once it stands up. */
  fun pass(texture: Int, own: Size, place: FloatArray, light: Light, on: Size, framebuffer: Int = 0, whole: Boolean = false, turned: Boolean = false): Boolean =
    works && pass(handle, texture, own.width, own.height, place, light.ordinal, framebuffer, on.width, on.height, whole, turned)

  /** How hot the phone is (`Heat.level`). */
  fun heat(level: Int) {
    if (works) heat(handle, level)
  }

  /** The last picture that was painted, on the surface that is current. */
  fun put(size: Size, whole: Boolean = false, mirrored: Boolean = false, turned: Boolean = false, framebuffer: Int = 0, fromBelow: Boolean = true): Boolean =
    works && put(handle, framebuffer, size.width, size.height, fromBelow, whole, mirrored, turned)

  fun take(size: Size): ByteArray? = if (!works) null else take(handle, size.width, size.height)

  /** Opens a photo, no longer than `most`. Null when it is none. */
  fun hold(path: String, most: Int): Size? = if (!works) null else unpaired(hold(handle, path, most)).takeIf { it.width > 0 }

  fun paintHeld(size: Size, time: Float, bare: Boolean): Boolean = works && paintHeld(handle, size.width, size.height, time, bare)
  fun save(path: String, quality: Int): Boolean = works && save(handle, path, quality)

  /** Nothing is worn, so what comes in may go out as it is. */
  val idle: Boolean get() = !works || idle(handle)
  val moves: Boolean get() = works && moves(handle)
  fun prepareOne(): Boolean = works && prepareOne(handle)

  fun free(lost: Boolean = false) {
    if (handle == 0L) return
    if (lost) lost(handle)
    free(handle)
    handle = 0
  }

  companion object {
    init {
      ZwoLensOnLoad.initializeNative()
    }

    /** How many times slower than a phone this one may be. Only the tests say so: an emulated card would have every filter taken off. */
    @Volatile var patience = 1

    /** `budget`: how many milliseconds of the card a frame may take, or 0 for what nobody waits for. */
    fun make(lens: String, budget: Float) = Drawer(open(lens, budget * patience))

    /** The same as in cpp/drawer.hpp. */
    const val SEEN = 16f
    const val SENT = 12f

    private fun unpaired(v: Long) = Size((v shr 32).toInt(), v.toInt())

    @JvmStatic private external fun open(lens: String, budget: Float): Long
    @JvmStatic private external fun free(handle: Long)
    @JvmStatic private external fun lost(handle: Long)
    @JvmStatic private external fun sizeOf(handle: Long, width: Int, height: Int): Long
    @JvmStatic private external fun paint(handle: Long, texture: Int, external: Boolean, width: Int, height: Int, ownWidth: Int, ownHeight: Int, place: FloatArray, light: Int, time: Float, bare: Boolean): Boolean
    @JvmStatic private external fun pass(handle: Long, texture: Int, ownWidth: Int, ownHeight: Int, place: FloatArray, light: Int, framebuffer: Int, width: Int, height: Int, whole: Boolean, turned: Boolean): Boolean
    @JvmStatic private external fun heat(handle: Long, level: Int)
    @JvmStatic private external fun put(handle: Long, framebuffer: Int, width: Int, height: Int, fromBelow: Boolean, whole: Boolean, mirrored: Boolean, turned: Boolean): Boolean
    @JvmStatic private external fun take(handle: Long, width: Int, height: Int): ByteArray?
    @JvmStatic private external fun hold(handle: Long, path: String, most: Int): Long
    @JvmStatic private external fun paintHeld(handle: Long, width: Int, height: Int, time: Float, bare: Boolean): Boolean
    @JvmStatic private external fun save(handle: Long, path: String, quality: Int): Boolean
    @JvmStatic private external fun idle(handle: Long): Boolean
    @JvmStatic private external fun moves(handle: Long): Boolean
    @JvmStatic private external fun prepareOne(handle: Long): Boolean

    /** Before anybody else draws with the context that is current. What it is for is in cpp/rest-gl.hpp. */
    @JvmStatic external fun rest()

    /** Puts something on a lens that a drawer already has. */
    @JvmStatic external fun wear(lens: String, program: String, pictures: Array<String>, controls: FloatArray, seed: Float)
    @JvmStatic external fun say(lens: String, what: String, why: String)

    /** `then` runs after each change of what a lens wears, on whatever thread changed it. */
    @JvmStatic external fun watch(lens: String, then: Runnable): Long
    @JvmStatic external fun unwatch(watching: Long)
  }
}

internal data class Size(val width: Int, val height: Int) {
  val turned get() = Size(height, width)

  /** Of the shape of another, and large enough to cover this. */
  fun over(other: Size): Size = other.by(maxOf(width / other.width.toFloat(), height / other.height.toFloat()))

  /** No more than this on its shorter side. */
  fun within(short: Int): Size = by(minOf(1f, short / minOf(width, height).toFloat()))

  private fun by(scale: Float) = Size(maxOf(1, Math.round(width * scale)), maxOf(1, Math.round(height * scale)))
}

/** How the light of a frame is written. In the order of cpp/engine.hpp, as the card is told. */
internal enum class Light { SCREEN, HLG, PQ }
