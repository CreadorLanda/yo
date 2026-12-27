package expo.modules.zwolens

import android.graphics.Bitmap
import android.graphics.SurfaceTexture
import android.opengl.EGLSurface
import android.opengl.GLES20
import android.util.Log
import android.view.Surface
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * Where frames come in, are drawn with what a lens wears, and go out: to a view,
 * and to a video while one is being recorded. There is one for each lens, and it
 * lives for as long as somebody holds it.
 *
 * Nothing goes through the processor: a camera or a player writes on a texture,
 * and from there to the screen and to the encoder it is the card's.
 */
internal class Stage private constructor(override val lens: String) : Drawing {
  private val gl = GlThread("zwo-lens")
  private var drawer: Drawer? = null
  private var holders = 0

  /** What comes in: a texture that a camera or a player writes on, as it is turned now. */
  private class Coming(val name: Int, val texture: SurfaceTexture, val surface: Surface, val own: Size, val light: Light) {
    /** How large it is once it stands up, for a player, which only says that. */
    var upright: Size? = null
    var turn = 0
    /** Null: as it comes. */
    var mirrored: Boolean? = null
    var from = 0L
    val waiting = AtomicInteger()
  }

  /** The last one is the one that is seen. The others are still being let go of by a camera that is closing. */
  private val all = ArrayList<Coming>()
  private var coming: Coming? = null
  private val matrix = FloatArray(16)

  private var photo: Size? = null
  private var watching = 0L
  private val asked = AtomicBoolean()

  /** As large as what was painted last is, before it was made to fit. */
  private var seen = NONE

  private class Shown(val on: SurfaceTexture, val surface: EGLSurface, var size: Size)
  private var shown: Shown? = null
  private var first = true
  @Volatile var whole = false
  @Volatile var onFirst: (() -> Unit)? = null

  @Volatile private var film: Film? = null
  /** Nobody holds it any more. */
  @Volatile private var gone = false
  /** How far to the right what is recorded has to be turned to stand up, when the phone is held on its side. */
  @Volatile var held = 0

  init {
    // Nobody waits for it: whoever has a stage already may ask things of it, and they come after.
    gl.run {
      drawer = if (gl.open()) Drawer.make(lens, Drawer.SEEN).takeIf { it.works } else null
      if (drawer == null) Drawer.say(lens, "broken", "there is no card that can do it")
    }
  }

  fun letGo() = synchronized(stages) {
    if (--holders > 0) return
    stages.remove(lens)
    Heat.forget(lens)
    // What was filmed until now is kept: whoever left may not have wanted to.
    gone = true
    film?.end(Film.LEFT)
    gl.run {
      endPhoto()
      coming = null
      all.forEach(::drop)
      all.clear()
      film?.drop()
      hideNow()
      gl.current(null)
      drawer?.free()
      drawer = null
    }
    gl.quit()
  }

  // Coming in

  /** A surface for a camera or a player to write on, until `end`. Null when this phone cannot draw. */
  fun take(size: Size, light: Light = Light.SCREEN): Surface? = gl.ask(PATIENCE_MS, late = ::end) {
    if (drawer == null) return@ask null
    gl.current(null)
    endPhoto()
    val name = GlThread.texture()
    val texture = SurfaceTexture(name).apply { setDefaultBufferSize(size.width, size.height) }
    val c = Coming(name, texture, Surface(texture), size, light)
    texture.setOnFrameAvailableListener({
      c.waiting.incrementAndGet()
      gl.handler.post { come(c) }
    }, gl.handler)
    all.add(c)
    coming = c
    first = true
    c.surface
  }

  /** How what comes in is turned. Called again whenever that changes. */
  fun turned(surface: Surface, turn: Int, mirrored: Boolean?) = of(surface) {
    it.turn = turn
    it.mirrored = mirrored
  }

  fun upright(surface: Surface, size: Size) = of(surface) { it.upright = size }

  /** Whoever wrote on it does not any more. */
  fun end(surface: Surface) = of(surface) {
    if (coming === it) {
      coming = null
      film?.end(Film.LEFT)
    }
    all.remove(it)
    gl.current(null)
    drop(it)
  }

  private fun of(surface: Surface, then: (Coming) -> Unit) = gl.run { all.firstOrNull { it.surface === surface }?.let(then) }

  private fun drop(c: Coming) {
    c.texture.setOnFrameAvailableListener(null)
    c.surface.release()
    c.texture.release()
    GLES20.glDeleteTextures(1, intArrayOf(c.name), 0)
  }

  private fun come(c: Coming) {
    // Whatever is behind goes by without being drawn: what is on the screen is always the last one.
    val behind = c.waiting.getAndSet(0)
    if (behind == 0 || c !in all) return
    try {
      gl.current(null)
      repeat(behind) { c.texture.updateTexImage() }
    } catch (e: RuntimeException) {
      Log.w(TAG, "a frame was lost", e)
      return
    }
    val drawer = drawer ?: return
    if (c !== coming) return
    present(drawer, c)
  }

  /**
   * With nothing worn a frame goes straight to where it is wanted, and the card
   * does no more than a camera without filters asks of it. With something, it is
   * drawn once and put in each place.
   */
  private fun present(drawer: Drawer, c: Coming, again: Boolean = false) {
    val (place, size) = lies(c)
    drawer.heat(Heat.level)
    val straight = drawer.idle
    if (!straight) paint(drawer, c, bare = false)
    seen = size
    out(drawer) { to -> if (straight) drawer.pass(c.name, size, place, c.light, to.size, whole = whole) else drawer.put(to.size, whole = whole) }
    if (again) return
    film?.takeIf { !it.isOver }?.take(c.texture.timestamp) { w ->
      if (straight) drawer.pass(c.name, size, place, c.light, w.drawn, turned = w.turned) else drawer.put(w.drawn, turned = w.turned)
    }
    drawer.prepareOne()
  }

  /** How what comes in lies now, and how large it is once it stands up. */
  private fun lies(c: Coming): Pair<FloatArray, Size> {
    c.texture.getTransformMatrix(matrix)
    val place = Place.of(matrix, c.turn, c.mirrored)
    return place to (c.upright ?: if (Place.isLying(place)) c.own.turned else c.own)
  }

  private fun paint(drawer: Drawer, c: Coming, bare: Boolean) {
    val (place, size) = lies(c)
    val at = c.texture.timestamp
    if (c.from == 0L) c.from = at
    val fits = size.within(SEEN_SHORT)
    Watch.over(this) { drawer.paint(c.name, true, drawer.sizeOf(fits.width, fits.height), size, place, c.light, maxOf(0f, (at - c.from) / 1e9f), bare) }
  }

  // A photo, drawn again only when something changes

  fun show(path: String, then: (Size?) -> Unit) = gl.run {
    val drawer = drawer ?: return@run then(null)
    gl.current(null)
    endPhoto()
    coming = null
    photo = drawer.hold(path, PHOTO_LONG)
    seen = photo ?: NONE
    first = true
    if (photo != null) watching = Drawer.watch(lens, ::askPhoto)
    then(photo)
    photograph()
  }

  /** However many things change at once, it is drawn once. */
  private fun askPhoto() {
    if (asked.compareAndSet(false, true)) gl.handler.post(::photograph)
  }

  private fun photograph() {
    asked.set(false)
    val size = photo ?: return
    val drawer = drawer ?: return
    // As sharp as the screen it is on, and no sharper.
    val fits = shown?.size?.over(size)?.takeIf { it.width < size.width } ?: size
    gl.current(null)
    drawer.heat(Heat.level)
    Watch.over(this) { drawer.paintHeld(drawer.sizeOf(fits.width, fits.height), 0f, bare = false) }
    out(drawer) { drawer.put(it.size, whole = whole) }
    if (drawer.prepareOne()) askPhoto()
  }

  private fun endPhoto() {
    if (watching != 0L) Drawer.unwatch(watching)
    watching = 0
    photo = null
  }

  // Going out: to a view

  fun showOn(texture: SurfaceTexture, size: Size) = gl.run {
    hideNow()
    val surface = gl.surfaceOn(texture) ?: return@run
    gl.current(surface)
    gl.hurry()
    shown = Shown(texture, surface, size)
    first = true
    again()
  }

  fun resized(texture: SurfaceTexture, size: Size) = gl.run {
    shown?.takeIf { it.on === texture }?.size = size
    again()
  }

  /** The texture is let go of here, once nothing is drawn on it any more. */
  fun hide(texture: SurfaceTexture) = gl.run {
    if (shown?.on === texture) hideNow()
    texture.release()
  }

  private fun hideNow() {
    shown?.let { gl.drop(it.surface) }
    shown = null
  }

  /** What is there is put on the screen again, as after a change of its size. */
  fun again() = gl.run {
    val (d, c) = drawer to coming
    if (photo != null) photograph() else if (d != null && c != null && seen != NONE) present(d, c, again = true)
  }

  /** What is drawn may be the last thing that the card did: after this, `drawer` may be nothing. */
  private fun out(drawer: Drawer, draw: (Shown) -> Boolean) {
    val to = shown ?: return
    if (!drawer.works) return
    if (!gl.current(to.surface) || !draw(to) || !gl.swap(to.surface)) return fell()
    if (!first) return
    first = false
    onFirst?.invoke()
  }

  /** The surface went away, and will come back by itself, or the card did, and whoever has the lens has to begin again. */
  private fun fell() {
    if (!gl.isLost) return hideNow()
    drawer?.free(lost = true)
    drawer = null
    Drawer.say(lens, "broken", "the card was lost")
  }

  // Going out: to a video

  /** Not on the thread that draws. `ended` is told only of a video that ends by itself (Film.kt). */
  fun startRecording(path: String, bitRate: Int, sound: Boolean, ended: (String, Written?) -> Unit = { _, _ -> }) {
    val now = gl.ask(PATIENCE_MS) { if (film?.isOver != false && coming != null) seen else NONE }
    check(now != null && now != NONE) { "there is nothing to record" }
    if (!Film.hasRoom(path)) throw NoRoom()
    val microphone = if (sound) Microphone.open() else null
    var writer: VideoWriter? = null
    try {
      val made = try {
        VideoWriter(path, now.within(SENT_SHORT), bitRate, FRAMES, held, microphone != null).also { writer = it }
      } catch (e: Exception) {
        Log.e(TAG, "no encoder", e)
        throw CannotFilm("no encoder", ever = false)
      }
      val on = gl.ask<Array<EGLSurface?>>(PATIENCE_MS, late = { it[0]?.let(gl::drop) }) { arrayOf(gl.surfaceOnEncoder(made.surface)) }
      checkNotNull(on) { "the card does not answer" }
      val surface = on[0] ?: throw CannotFilm("the encoder has no surface", ever = true)
      val begun = Film(gl, surface, made, path, microphone, ended)
      film = begun
      // The camera may have closed while all of this was made.
      if (gone) begun.end(Film.LEFT)
    } catch (e: Exception) {
      microphone?.release()
      writer?.cancel()
      throw e
    }
  }

  /** Not on the thread that draws: it waits for the file to be whole. One that ended by itself a moment ago is given all the same. */
  fun stopRecording(): Written {
    val it = film ?: throw IllegalStateException("nothing is being recorded")
    it.end()
    return it.written()
  }

  /** A small still of what is seen, as it is without a filter: what the pictures of the strip are made of. */
  fun still(path: String, size: Size): Boolean {
    val points = gl.ask(PATIENCE_MS) {
      val drawer = drawer
      val c = coming
      val held = photo
      if (drawer == null || seen == NONE) return@ask null
      gl.current(null)
      if (held != null) drawer.paintHeld(size.over(held), 0f, bare = true) else if (c != null) paint(drawer, c, bare = true)
      drawer.take(size).also { if (held != null) askPhoto() }
    } ?: return false
    val bitmap = Bitmap.createBitmap(size.width, size.height, Bitmap.Config.ARGB_8888)
    bitmap.copyPixelsFromBuffer(ByteBuffer.wrap(points))
    val done = File(path).outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it) }
    bitmap.recycle()
    return done
  }

  companion object {
    /** Of the shorter side: what a screen shows, and what a story and a live are sent at. */
    private const val SEEN_SHORT = 1080
    const val SENT_SHORT = 720
    const val FRAMES = 30
    /** Of a photo on the screen. Its file is written from the whole of it. */
    private const val PHOTO_LONG = 2560
    private const val PATIENCE_MS = 3000L
    private val NONE = Size(0, 0)

    private val stages = HashMap<String, Stage>()

    /** The one of this lens, held. */
    fun of(lens: String): Stage = synchronized(stages) { stages.getOrPut(lens) { Stage(lens) }.also { it.holders++ } }

    /** The app is not on the screen any more, where no camera goes on. */
    fun leave() = synchronized(stages) { stages.values.forEach { it.film?.end(Film.LEFT) } }

    /** Without holding it. */
    fun known(lens: String): Stage? = synchronized(stages) { stages[lens] }
  }
}
