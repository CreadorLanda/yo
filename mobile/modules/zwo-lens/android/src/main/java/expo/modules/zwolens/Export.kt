package expo.modules.zwolens

import android.content.Context
import android.graphics.SurfaceTexture
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaCodecInfo.CodecCapabilities
import android.media.MediaCodecList
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.opengl.EGLSurface
import android.opengl.GLES20
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.util.Log
import android.view.Surface
import java.nio.ByteBuffer
import java.nio.ByteOrder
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
    val gl = GlThread("zwo-lens-export")
    var writer: VideoWriter? = null
    var reader: Reader? = null
    var decoder: MediaCodec? = null
    var sound: SoundCopy? = null
    try {
      pictures.setDataSource(context, of.from, null)
      val track = trackOf(pictures, "video/") ?: throw IllegalArgumentException("there is no picture in it")
      val format = pictures.getTrackFormat(track)
      pictures.selectTrack(track)
      val about = VideoAbout.of(format)
      val startUs = of.startMs * 1000
      // Far enough to be never, and near enough to be added to.
      val endUs = if (of.endMs > 0) of.endMs * 1000 else Long.MAX_VALUE / 2
      pictures.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)

      sounds.setDataSource(context, of.from, null)
      val soundTrack = if (of.sound) trackOf(sounds, "audio/") else null

      val rate = minOf(of.frameRate, maxOf(1, about.frameRate))
      val w = VideoWriter(of.to, about.seen.within(of.short), of.bitRate, rate, 0, soundTrack != null).also { writer = it }
      sound = soundTrack?.let { SoundCopy(sounds, it, startUs, endUs, w) { stopped } }
      sound?.begin()

      val r = Reader(gl, "export-${System.nanoTime()}", about, w).also { reader = it }
      check(gl.ask(PATIENCE_MS) { r.open(of.dress) } == true) { "there is no card that can do it" }
      val d = decoderFor(format, r.surface!!).also { decoder = it }
      d.start()
      // A decoder that says yes brings a brighter video down to what a screen shows, and leaves nothing for us to do.
      if (Build.VERSION.SDK_INT >= 31 && VideoAbout.number(d.inputFormat, MediaFormat.KEY_COLOR_TRANSFER_REQUEST, 0) == MediaFormat.COLOR_TRANSFER_SDR_VIDEO) r.light = Light.SCREEN

      val wholeUs = minOf(endUs, about.durationMs * 1000) - startUs
      copy(pictures, d, r, startUs, endUs) { if (wholeUs > 0) progress((it / wholeUs.toFloat()).coerceIn(0f, 1f)) }
      sound?.end()
      val written = w.finish()
      writer = null
      return written
    } finally {
      // Whoever writes stops before what it writes on goes away.
      stopped = true
      sound?.end()
      runCatching { decoder?.stop() }
      decoder?.release()
      reader?.let { gl.ask(PATIENCE_MS) { it.close() } }
      writer?.cancel()
      gl.quit()
      pictures.release()
      sounds.release()
    }
  }

  /** From the file to the encoder, frame by frame. `drawn` gets how far it is, in microseconds. */
  private fun copy(from: MediaExtractor, d: MediaCodec, reader: Reader, startUs: Long, endUs: Long, drawn: (Long) -> Unit) {
    val info = MediaCodec.BufferInfo()
    val everyUs = 1_000_000L / of.frameRate
    var nextUs = startUs
    var fed = false
    var last = SystemClock.elapsedRealtime()
    while (true) {
      if (stopped) throw Stopped()
      if (!fed) {
        val index = d.dequeueInputBuffer(0)
        if (index >= 0) {
          val count = from.readSampleData(d.getInputBuffer(index)!!, 0)
          // Frames are not always in the order they are seen, so a few more than are wanted are read.
          fed = count < 0 || from.sampleTime > endUs + AFTER_US
          d.queueInputBuffer(index, 0, if (fed) 0 else count, if (fed) 0 else from.sampleTime, if (fed) MediaCodec.BUFFER_FLAG_END_OF_STREAM else 0)
          if (!fed) from.advance()
        }
      }
      val index = d.dequeueOutputBuffer(info, 10_000)
      if (index < 0) {
        check(SystemClock.elapsedRealtime() - last < PATIENCE_MS) { "the decoder does not answer" }
        continue
      }
      last = SystemClock.elapsedRealtime()
      val at = info.presentationTimeUs
      val over = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
      // A phone may film sixty frames a second, and a story shows thirty. A little before its time is still in time.
      val wanted = info.size > 0 && at in startUs until endUs && at >= nextUs - everyUs / 4
      d.releaseOutputBuffer(index, wanted)
      if (wanted) {
        reader.draw(at - startUs)
        nextUs = maxOf(nextUs + everyUs, at + everyUs / 2)
        drawn(at - startUs)
      }
      if (over || at >= endUs) return
    }
  }

  private fun trackOf(file: MediaExtractor, kind: String): Int? = (0 until file.trackCount).firstOrNull { file.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith(kind) == true }

  private fun decoderFor(format: MediaFormat, surface: Surface): MediaCodec {
    val brighter = VideoAbout.of(format).light != Light.SCREEN
    // Asked of those that know how. The others leave the light as it is, and our shader brings it down.
    if (brighter && Build.VERSION.SDK_INT >= 31) format.setInteger(MediaFormat.KEY_COLOR_TRANSFER_REQUEST, MediaFormat.COLOR_TRANSFER_SDR_VIDEO)
    // Not in real time: whatever is on the screen may go first.
    format.setInteger(MediaFormat.KEY_PRIORITY, 1)
    var why: Exception? = null
    val all = MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos.filter { !it.isEncoder }
    val those = { mime: String ->
      all.filter { mime in it.supportedTypes && !it.getCapabilitiesForType(mime).isFeatureRequired(CodecCapabilities.FEATURE_SecurePlayback) }.map { it.name }
    }
    var names = those(format.getString(MediaFormat.KEY_MIME)!!)
    if (names.isEmpty() && format.getString(MediaFormat.KEY_MIME) == DOLBY && VideoAbout.number(format, MediaFormat.KEY_PROFILE, 0) == MediaCodecInfo.CodecProfileLevel.DolbyVisionProfileDvheSt) {
      // What an iPhone films is a plain brighter video with something more, which may be left out.
      format.setString(MediaFormat.KEY_MIME, MediaFormat.MIMETYPE_VIDEO_HEVC)
      listOf(MediaFormat.KEY_PROFILE, MediaFormat.KEY_LEVEL).forEach { if (Build.VERSION.SDK_INT >= 29) format.removeKey(it) }
      names = those(MediaFormat.MIMETYPE_VIDEO_HEVC)
    }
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
    throw why ?: IllegalArgumentException("nobody here reads ${format.getString(MediaFormat.KEY_MIME)}")
  }

  private companion object {
    const val PATIENCE_MS = 10_000L
    const val AFTER_US = 200_000L
    const val DOLBY = "video/dolby-vision"
  }

  /** Where the frames of the decoder land, and from where they go, one by one, to the encoder. */
  private class Reader(private val gl: GlThread, private val lens: String, private val about: VideoAbout, private val writer: VideoWriter) {
    var surface: Surface? = null
      private set
    var light = about.light
    private var name = 0
    private var texture: SurfaceTexture? = null
    private var drawer: Drawer? = null
    private var out: EGLSurface? = null
    private val matrix = FloatArray(16)
    private val landed = Semaphore(0)
    // Whoever draws waits for the frame, so it has to be heard of by another.
    private val ears = HandlerThread("zwo-lens-landed").apply { start() }

    fun open(dress: Dress): Boolean {
      if (!gl.open()) return false
      drawer = Drawer.make(lens, 0f).takeIf { it.works } ?: return false
      dress.on(lens)
      name = GlThread.texture()
      val t = SurfaceTexture(name).also { texture = it }
      t.setDefaultBufferSize(about.raw.width, about.raw.height)
      t.setOnFrameAvailableListener({ landed.release() }, Handler(ears.looper))
      surface = Surface(t)
      out = gl.surfaceOnEncoder(writer.surface)
      return out != null
    }

    fun draw(atUs: Long) {
      check(landed.tryAcquire(PATIENCE_MS, TimeUnit.MILLISECONDS)) { "the decoder does not answer" }
      val done = gl.ask(2 * PATIENCE_MS) {
        val (t, d, o) = Triple(texture!!, drawer!!, out!!)
        gl.current(o)
        t.updateTexImage()
        t.getTransformMatrix(matrix)
        // Most decoders turn what they give the way the file says. One that does not is seen by its matrix.
        val place = Place.of(matrix, 0, null).let { if (about.turn != 0 && Place.turn(it) == 0) Place.of(matrix, about.turn, null) else it }
        d.paint(name, true, writer.size, about.seen, place, light, atUs / 1e6f) && d.put(writer.drawn, turned = writer.turned) && gl.swap(o, atUs * 1000)
      }
      check(done == true) { "a frame was not drawn" }
    }

    fun close() {
      drawer?.free()
      surface?.release()
      texture?.release()
      if (name != 0) GLES20.glDeleteTextures(1, intArrayOf(name), 0)
      out?.let(gl::drop)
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
    work.join(JOIN_MS)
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
    val frames = points.order(ByteOrder.nativeOrder()).asShortBuffer()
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
      val bite = w.getInputBuffer(i)!!.order(ByteOrder.nativeOrder())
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
    const val JOIN_MS = 30_000L
  }
}
