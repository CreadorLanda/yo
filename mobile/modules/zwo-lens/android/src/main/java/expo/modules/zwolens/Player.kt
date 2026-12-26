package expo.modules.zwolens

import android.content.Context
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Surface

/**
 * A video that goes round and round while somebody chooses what it will look
 * like, or a stretch of it. It writes on the texture of a stage, which draws it.
 * Everything here happens on the main thread.
 */
internal class Player(context: Context, private val stage: Stage, uri: Uri, private val startMs: Int, private val endMs: Int, muted: Boolean, private var playing: Boolean, private val failed: (String) -> Unit) {
  private val player = MediaPlayer()
  private val main = Handler(Looper.getMainLooper())
  private var surface: Surface? = null
  private var ready = false

  init {
    try {
      val about = VideoAbout.of(context, uri)
      surface = stage.take(about.raw, about.light)
      player.setSurface(surface)
      player.setDataSource(context, uri)
      player.isLooping = startMs == 0 && endMs == 0
      mute(muted)
      player.setOnVideoSizeChangedListener { _, w, h -> surface?.let { if (w > 0 && h > 0) stage.upright(it, Size(w, h)) } }
      player.setOnErrorListener { _, what, extra -> failed("player $what $extra").let { true } }
      player.setOnPreparedListener {
        ready = true
        if (startMs > 0) seek(startMs)
        // One frame is seen even when it is not to play.
        if (playing) player.start() else seek(startMs)
        if (endMs > 0) main.post(round)
      }
      player.setOnCompletionListener { if (endMs > 0 || startMs > 0) seek(startMs).also { if (playing) player.start() } }
      player.prepareAsync()
    } catch (e: Exception) {
      Log.w(TAG, "a video does not open", e)
      failed(e.message ?: "")
    }
  }

  /** A stretch goes back to where it began. */
  private val round = object : Runnable {
    override fun run() {
      if (!ready) return
      if (player.isPlaying && player.currentPosition >= endMs) seek(startMs)
      main.postDelayed(this, 40)
    }
  }

  private fun seek(ms: Int) = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) player.seekTo(ms.toLong(), MediaPlayer.SEEK_CLOSEST) else player.seekTo(ms)

  fun play(on: Boolean) {
    playing = on
    if (ready) if (on) player.start() else if (player.isPlaying) player.pause()
  }

  fun mute(on: Boolean) = if (on) player.setVolume(0f, 0f) else player.setVolume(1f, 1f)

  fun end() {
    ready = false
    main.removeCallbacks(round)
    player.setOnVideoSizeChangedListener(null)
    player.setSurface(null)
    player.release()
    surface?.let(stage::end)
  }
}

/** What a video says of itself. */
internal class VideoAbout(val raw: Size, val turn: Int, val light: Light, val durationMs: Long, val frameRate: Int, val bitRate: Int) {
  /** As it is seen. */
  val seen: Size get() = if (turn % 180 == 0) raw else raw.turned

  companion object {
    fun of(context: Context, uri: Uri): VideoAbout {
      val file = MediaExtractor()
      try {
        file.setDataSource(context, uri, null)
        val format = (0 until file.trackCount).map(file::getTrackFormat).first { it.getString(MediaFormat.KEY_MIME)!!.startsWith("video/") }
        return of(format)
      } finally {
        file.release()
      }
    }

    fun of(f: MediaFormat) = VideoAbout(
      Size(f.getInteger(MediaFormat.KEY_WIDTH), f.getInteger(MediaFormat.KEY_HEIGHT)),
      number(f, MediaFormat.KEY_ROTATION, 0),
      when (number(f, MediaFormat.KEY_COLOR_TRANSFER, 0)) {
        MediaFormat.COLOR_TRANSFER_HLG -> Light.HLG
        MediaFormat.COLOR_TRANSFER_ST2084 -> Light.PQ
        else -> Light.SCREEN
      },
      if (f.containsKey(MediaFormat.KEY_DURATION)) f.getLong(MediaFormat.KEY_DURATION) / 1000 else 0,
      number(f, MediaFormat.KEY_FRAME_RATE, 30),
      number(f, MediaFormat.KEY_BIT_RATE, 0),
    )

    fun number(f: MediaFormat, key: String, otherwise: Int): Int = try {
      if (f.containsKey(key)) f.getInteger(key) else otherwise
    } catch (e: ClassCastException) {
      f.getFloat(key).toInt()
    }
  }
}
