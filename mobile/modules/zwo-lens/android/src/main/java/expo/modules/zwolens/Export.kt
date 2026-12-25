package expo.modules.zwolens

import android.content.Context
import android.graphics.SurfaceTexture
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.opengl.GLES20
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import android.view.Surface
import java.nio.ByteBuffer
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit

/** What is worn, for something that is drawn once and by itself. */
internal class Dress(val program: String, val pictures: Array<String>, val controls: FloatArray, val seed: Float) {
  fun on(lens: String) = Drawer.wear(lens, program, pictures, controls, seed)
}

internal class ExportOf(
  val from: Uri, val to: String, val dress: Dress,
  /** Of the video, and the end is 0 when it is all of it. */
  val startMs: Long, val endMs: Long,
  /** No larger than this on its shorter side, and no faster than this. */
  val short: Int, val frameRate: Int, val bitRate: Int, val sound: Boolean,
)

/** Somebody no longer wants it. */
internal class Stopped : Exception("stopped")

/**
 * A video written again with a filter on every frame, cut and made smaller on the
 * way: once read and once written, never twice, since each time it is written it
 * loses. The sound goes along as it was, unless the file is of a kind that cannot
 * hold it.
 */
internal class Export(private val context: Context, private val of: ExportOf, private val progress: (Float) -> Unit) {
  @Volatile var stopped = false

  fun run(): Written {
    val pictures = MediaExtractor()
    val sounds = MediaExtractor()
    val lens = "export-${System.nanoTime()}"
    val gl = GlThread("zwo-lens-export")
    var writer: VideoWriter? = null
    var decoder: MediaCodec? = null
    try {
      pictures.setDataSource(context, of.from, null)
      val track = trackOf(pictures, "video/") ?: throw IllegalArgumentException("there is no picture in it")
      val format = pictures.getTrackFormat(track)
      pictures.selectTrack(track)
      val about = VideoAbout.of(format)
      val startUs = of.startMs * 1000
      val endUs = if (of.endMs > 0) of.endMs * 1000 else Long.MAX_VALUE
      pictures.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)

      sounds.setDataSource(context, of.from, null)
      val soundTrack = if (of.sound) trackOf(sounds, "audio/") else null

      val w = VideoWriter(of.to, about.seen.within(of.short), of.bitRate, minOf(of.frameRate, maxOf(1, about.frameRate)), 0, soundTrack != null).also { writer = it }

      val sound = soundTrack?.let { SoundCopy(sounds, it, startUs, endUs, w) { stopped } }
      sound?.begin()

      val wholeUs = (if (of.endMs > 0) minOf(endUs, about.durationMs * 1000) else about.durationMs * 1000) - startUs
      val reader = Reader(gl, lens, about, w)
      gl.ask(5000) { reader.open(of.dress) }.let { check(it == true) { "there is no card that can do it" } }
      val d = decoderFor(format, reader.surface!!).also { decoder = it }
      d.start()
      // A decoder that says yes brings a brighter video down to what a screen shows, and leaves nothing for us to do.
      if (Build.VERSION.SDK_INT >= 31 && VideoAbout.number(d.inputFormat, MediaFormat.KEY_COLOR_TRANSFER_REQUEST, 0) == MediaFormat.COLOR_TRANSFER_SDR_VIDEO) reader.light = Light.SCREEN

      val info = MediaCodec.BufferInfo()
      val everyUs = 1_000_000L / of.frameRate
      var nextUs = startUs
      var fed = false
      while (true) {
        if (stopped) throw Stopped()
        if (!fed) {
          val index = d.dequeueInputBuffer(0)
          if (index >= 0) {
            val count = pictures.readSampleData(d.getInputBuffer(index)!!, 0)
            if (count < 0 || pictures.sampleTime > endUs + 200_000) {
              d.queueInputBuffer(index, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              fed = true
            } else {
              d.queueInputBuffer(index, 0, count, pictures.sampleTime, 0)
              pictures.advance()
            }
          }
        }
        val index = d.dequeueOutputBuffer(info, 10_000)
        if (index < 0) continue
        val at = info.presentationTimeUs
        val over = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
        // A phone may film sixty frames a second, and a story shows thirty. A little before its time is still in time.
        val wanted = info.size > 0 && at >= startUs && at < endUs && at >= nextUs - everyUs / 4
        d.releaseOutputBuffer(index, wanted)
        if (wanted) {
          reader.draw(at - startUs)
          nextUs = maxOf(nextUs + everyUs, at + everyUs / 2)
          if (wholeUs > 0) progress(((at - startUs) / wholeUs.toFloat()).coerceIn(0f, 1f))
        }
        if (over || at >= endUs) break
      }
      sound?.end()
      gl.ask(3000) { reader.close() }
      return w.finish().also { writer = null }
    } finally {
      runCatching { decoder?.stop() }
      decoder?.release()
      pictures.release()
      writer?.cancel()
      gl.quit()
      // The copier of the sound may still be reading, until it hears that this stopped.
      stopped = true
      sounds.release()
    }
  }

  private fun trackOf(file: MediaExtractor, kind: String): Int? = (0 until file.trackCount).firstOrNull { file.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith(kind) == true }

  private fun decoderFor(format: MediaFormat, surface: Surface): MediaCodec {
    val brighter = VideoAbout.of(format).light != Light.SCREEN
    // Asked of those that know how. The others leave the light as it is, and our shader brings it down.
    if (brighter && Build.VERSION.SDK_INT >= 31) format.setInteger(MediaFormat.KEY_COLOR_TRANSFER_REQUEST, MediaFormat.COLOR_TRANSFER_SDR_VIDEO)
    if (Build.VERSION.SDK_INT >= 23) format.setInteger(MediaFormat.KEY_PRIORITY, 1)
    val mime = format.getString(MediaFormat.KEY_MIME)!!
    var why: Exception? = null
    val names = MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos
      .filter { !it.isEncoder && mime in it.supportedTypes && it.getCapabilitiesForType(mime).run { videoCapabilities != null && !isFeatureRequired(MediaCodecInfo.CodecCapabilities.FEATURE_SecurePlayback) } }
      .map { it.name }
    for (name in names) {
      var codec: MediaCodec? = null
      try {
        codec = MediaCodec.createByCodecName(name)
        codec.configure(format, surface, null, 0)
        return codec
      } catch (e: Exception) {
        codec?.release()
        why = e
      }
    }
    throw why ?: IllegalArgumentException("nobody here reads $mime")
  }

  /** Where the frames of the decoder land, and from where they go, one by one, to the encoder. */
  private class Reader(private val gl: GlThread, private val lens: String, private val about: VideoAbout, private val writer: VideoWriter) {
    var surface: Surface? = null
    var light = about.light
    private var name = 0
    private lateinit var texture: SurfaceTexture
    private lateinit var drawer: Drawer
    private lateinit var out: android.opengl.EGLSurface
    private val matrix = FloatArray(16)
    private val landed = Semaphore(0)
    // Whoever draws waits for the frame, so it has to be heard of by another.
    private val ears = HandlerThread("zwo-lens-landed").apply { start() }

    fun open(dress: Dress): Boolean {
      if (!gl.open()) return false
      drawer = Drawer.make(lens, 0f)
      if (!drawer.works) return false
      dress.on(lens)
      name = GlThread.texture()
      texture = SurfaceTexture(name).apply { setDefaultBufferSize(about.raw.width, about.raw.height) }
      texture.setOnFrameAvailableListener({ landed.release() }, Handler(ears.looper))
      surface = Surface(texture)
      out = gl.surfaceOn(writer.surface) ?: return false
      return true
    }

    fun draw(atUs: Long) {
      if (!landed.tryAcquire(5, TimeUnit.SECONDS)) throw IllegalStateException("the decoder does not answer")
      val done = gl.ask(20_000) {
        gl.current(out)
        texture.updateTexImage()
        texture.getTransformMatrix(matrix)
        drawer.paint(name, true, writer.size, about.seen, Place.of(matrix, 0, null), light, atUs / 1e6f)
        drawer.put(writer.drawn, turned = writer.turned)
        gl.swap(out, atUs * 1000)
      }
      check(done == true) { "a frame was not drawn" }
    }

    fun close() {
      drawer.free()
      surface?.release()
      texture.release()
      GLES20.glDeleteTextures(1, intArrayOf(name), 0)
      gl.drop(out)
      ears.quitSafely()
    }
  }
}

/** The sound of a file, taken to another as it is when it can be, and written again as AAC when it cannot. */
private class SoundCopy(private val from: MediaExtractor, private val track: Int, private val startUs: Long, private val endUs: Long, private val into: VideoWriter, private val stopped: () -> Boolean) {
  private val format = from.getTrackFormat(track)
  @Volatile private var rest = false
  private val work = Thread({
    try {
      from.selectTrack(track)
      from.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
      if (format.getString(MediaFormat.KEY_MIME) == MediaFormat.MIMETYPE_AUDIO_AAC) asItIs() else again()
    } catch (e: Exception) {
      Log.e(TAG, "the sound of a video", e)
    } finally {
      into.noSound()
    }
  }, "zwo-lens-sound")

  fun begin() = work.start()

  /** There are no more pictures, and what is left of the sound does not wait for any. */
  fun end() {
    rest = true
    work.join(30_000)
  }

  /** Not far ahead of the pictures, or a phone that plays the file as it arrives would have to jump back and forth in it. */
  private fun write(bytes: ByteBuffer, info: MediaCodec.BufferInfo) {
    while (!rest && !stopped() && info.presentationTimeUs > into.pictureUs + AHEAD_US) Thread.sleep(4)
    into.writeSound(bytes, info)
  }

  private fun asItIs() {
    into.soundIs(format)
    val bytes = ByteBuffer.allocateDirect(maxOf(64 * 1024, VideoAbout.number(format, MediaFormat.KEY_MAX_INPUT_SIZE, 0)))
    val info = MediaCodec.BufferInfo()
    while (!stopped()) {
      val count = from.readSampleData(bytes, 0)
      if (count < 0 || from.sampleTime >= endUs) break
      if (from.sampleTime >= startUs) {
        info.set(0, count, from.sampleTime - startUs, MediaCodec.BUFFER_FLAG_KEY_FRAME)
        bytes.position(0).limit(count)
        write(bytes, info)
        bytes.clear()
      }
      from.advance()
    }
  }

  private fun again() {
    val reader = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
    var writer: MediaCodec? = null
    try {
      reader.configure(format, null, null, 0)
      reader.start()
      val info = MediaCodec.BufferInfo()
      val out = MediaCodec.BufferInfo()
      var fed = false
      var read = false
      while (!stopped()) {
        if (!fed) {
          val i = reader.dequeueInputBuffer(5000)
          if (i >= 0) {
            val count = from.readSampleData(reader.getInputBuffer(i)!!, 0)
            fed = count < 0 || from.sampleTime >= endUs
            reader.queueInputBuffer(i, 0, if (fed) 0 else count, if (fed) 0 else from.sampleTime, if (fed) MediaCodec.BUFFER_FLAG_END_OF_STREAM else 0)
            if (!fed) from.advance()
          }
        }
        if (!read) {
          val i = reader.dequeueOutputBuffer(info, 5000)
          if (i >= 0) {
            val w = writer ?: aac(reader.outputFormat).also { writer = it }
            read = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
            val points = reader.getOutputBuffer(i)!!.apply { position(info.offset).limit(info.offset + info.size) }
            if (info.presentationTimeUs >= startUs || read) feed(w, points, info.presentationTimeUs - startUs, read, reader.outputFormat)
            reader.releaseOutputBuffer(i, false)
          }
        }
        val w = writer ?: continue
        while (true) {
          val i = w.dequeueOutputBuffer(out, if (read) 5000 else 0)
          if (i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) into.soundIs(w.outputFormat)
          else if (i < 0) break
          else {
            val bytes = w.getOutputBuffer(i)!!
            if (out.size > 0 && out.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) write(bytes.apply { position(out.offset).limit(out.offset + out.size) }, out)
            w.releaseOutputBuffer(i, false)
            if (out.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
          }
        }
      }
    } finally {
      runCatching { reader.stop() }
      reader.release()
      runCatching { writer?.stop() }
      writer?.release()
    }
  }

  private fun aac(of: MediaFormat): MediaCodec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC).apply {
    val channels = minOf(2, of.getInteger(MediaFormat.KEY_CHANNEL_COUNT))
    configure(
      MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, of.getInteger(MediaFormat.KEY_SAMPLE_RATE), channels).apply {
        setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
        setInteger(MediaFormat.KEY_BIT_RATE, 64_000 * channels)
      },
      null, null, MediaCodec.CONFIGURE_FLAG_ENCODE,
    )
    start()
  }

  /** Whole, however small the bites of the encoder are. Of more than two channels, the first two. */
  private fun feed(w: MediaCodec, points: ByteBuffer, fromUs: Long, last: Boolean, format: MediaFormat) {
    val all = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
    val kept = minOf(2, all)
    val rate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
    val frames = points.order(java.nio.ByteOrder.nativeOrder()).asShortBuffer()
    var given = 0L
    do {
      val i = w.dequeueInputBuffer(10_000)
      if (i < 0) {
        if (stopped()) return
        // It takes no more until somebody takes what it made, and that is whoever called this.
        val out = MediaCodec.BufferInfo()
        val o = w.dequeueOutputBuffer(out, 5000)
        if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) into.soundIs(w.outputFormat)
        else if (o >= 0) {
          val bytes = w.getOutputBuffer(o)!!
          if (out.size > 0 && out.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) write(bytes.apply { position(out.offset).limit(out.offset + out.size) }, out)
          w.releaseOutputBuffer(o, false)
        }
        continue
      }
      val bite = w.getInputBuffer(i)!!.order(java.nio.ByteOrder.nativeOrder())
      val room = bite.asShortBuffer()
      var count = 0
      while (frames.remaining() >= all && room.remaining() >= kept) {
        for (k in 0 until all) frames.get().let { if (k < kept) room.put(it) }
        count++
      }
      val over = last && frames.remaining() < all
      w.queueInputBuffer(i, 0, count * kept * 2, maxOf(0, fromUs) + given * 1_000_000 / rate, if (over) MediaCodec.BUFFER_FLAG_END_OF_STREAM else 0)
      given += count
    } while (frames.remaining() >= all)
  }

  private companion object {
    const val AHEAD_US = 500_000L
  }
}
