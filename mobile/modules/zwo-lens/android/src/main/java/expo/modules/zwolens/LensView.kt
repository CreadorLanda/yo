package expo.modules.zwolens

import android.content.Context
import android.graphics.SurfaceTexture
import android.net.Uri
import android.view.TextureView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/**
 * Shows what a lens draws: what comes from the camera that has it, or a photo or
 * a video that is given here. A texture and not a surface of its own, so that it
 * can be moved, rounded and faded like any other view.
 */
internal class LensView(context: Context, appContext: AppContext) : ExpoView(context, appContext), TextureView.SurfaceTextureListener {
  private val onFirstFrame by EventDispatcher<Unit>()
  private val onFailed by EventDispatcher<Map<String, String>>()
  private val onTime by EventDispatcher<Map<String, Any>>()

  private val picture = TextureView(context).also {
    it.isOpaque = false
    it.surfaceTextureListener = this
    addView(it)
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) = picture.layout(0, 0, r - l, b - t)

  var lens: String? = null
  var photo: String? = null
  var video: String? = null
  var start = 0
  var end = 0
  var playing = true
  var muted = false
  var whole = false
  var timed = false

  private var stage: Stage? = null
  private var player: Player? = null
  private var on: Pair<SurfaceTexture, Size>? = null
  private var shown: Triple<String?, String?, Pair<Int, Int>>? = null

  /** Once for all the properties that changed together. */
  fun changed() {
    val lens = lens ?: return
    if (stage?.lens != lens) {
      leave()
      stage = Stage.of(lens).also { s ->
        Heat.listen(context, lens)
        s.onFirst = { post { onFirstFrame(Unit) } }
        s.whole = whole
        on?.let { s.showOn(it.first, it.second) }
      }
    }
    val stage = stage!!
    if (stage.whole != whole) {
      stage.whole = whole
      stage.again()
    }
    val now = Triple(photo, video, start to end)
    if (now != shown) {
      shown = now
      player?.end()
      player = null
      photo?.let { uri -> stage.show(pathOf(uri)) { if (it == null) post { onFailed(mapOf("why" to "photo")) } } }
      video?.let { player = Player(context, stage, Uri.parse(it), start, end, muted, playing) { why -> post { onFailed(mapOf("why" to why)) } } }
    }
    player?.play(playing && isAttachedToWindow)
    player?.mute(muted)
    player?.tell(if (timed) ::tell else null)
  }

  private fun tell(at: Int, end: Int, playing: Boolean) = onTime(mapOf("at" to at, "end" to end, "playing" to playing))

  private fun leave() {
    player?.end()
    player = null
    shown = null
    stage?.onFirst = null
    stage?.letGo()
    stage = null
  }

  /** The view is not coming back. */
  fun gone() = leave()

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    player?.play(playing)
  }

  override fun onDetachedFromWindow() {
    player?.play(false)
    super.onDetachedFromWindow()
  }

  override fun onSurfaceTextureAvailable(texture: SurfaceTexture, width: Int, height: Int) {
    on = texture to Size(width, height)
    stage?.showOn(texture, Size(width, height))
  }

  override fun onSurfaceTextureSizeChanged(texture: SurfaceTexture, width: Int, height: Int) {
    on = texture to Size(width, height)
    stage?.resized(texture, Size(width, height))
  }

  override fun onSurfaceTextureDestroyed(texture: SurfaceTexture): Boolean {
    on = null
    // Whoever draws on it lets go of it, once it has stopped.
    val stage = stage ?: return true
    stage.hide(texture)
    return false
  }

  override fun onSurfaceTextureUpdated(texture: SurfaceTexture) = Unit

  companion object {
    fun pathOf(uri: String): String = if (uri.startsWith("file:")) Uri.parse(uri).path ?: uri else uri
  }
}
