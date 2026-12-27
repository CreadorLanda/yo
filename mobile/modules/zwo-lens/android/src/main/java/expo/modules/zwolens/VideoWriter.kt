package expo.modules.zwolens

import android.media.MediaCodec
import android.media.MediaCodecInfo.CodecCapabilities
import android.media.MediaCodecInfo.CodecProfileLevel
import android.media.MediaCodecList
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.util.Log
import android.view.Surface
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** What came out of a recording or of an export. `silent`: there was a sound, and it could not be taken. */
internal class Written(val path: String, val durationMs: Long, val size: Size, val silent: Boolean)

/**
 * Writes an MP4: H.264 from whatever is drawn on `surface`, and sound that comes
 * already encoded, from the microphone or from the file it is a copy of.
 *
 * `asked`: as it will be seen. An encoder that cannot stand it up is given it
 * lying down (`turned`), and the file says how to turn it back. `hint`: how far to
 * the right a player still has to turn it.
 */
internal class VideoWriter(private val path: String, asked: Size, bitRate: Int, frameRate: Int, private val hint: Int, private var hasSound: Boolean) {
  private val thread = HandlerThread("zwo-lens-writer").apply { start() }
  private val codec: MediaCodec
  private val muxer: MediaMuxer
  val surface: Surface
  /** What it is, which may be a few points off what was asked, as not every encoder takes any size. */
  val size: Size
  val turned: Boolean
  private val silent = !hasSound

  /** All of this is behind `muxer`: pictures and sound come from two threads. */
  private var picture = -1
  private var sound = -1
  private var started = false
  private var failed: Exception? = null
  private var firstUs = -1L
  private var lastUs = 0L
  private var lastSoundUs = -1L

  /** What came before both were known. */
  private class Waiting(val isSound: Boolean, val bytes: ByteBuffer, val info: MediaCodec.BufferInfo)
  private val waiting = ArrayList<Waiting>()
  private val ended = CountDownLatch(1)
  /** When the encoder last gave something. */
  @Volatile private var heard = 0L

  // Before what hands it over: until its own line is reached, it is nothing.
  private val coming = object : MediaCodec.Callback() {
    override fun onInputBufferAvailable(codec: MediaCodec, index: Int) = Unit

    override fun onOutputFormatChanged(codec: MediaCodec, format: MediaFormat) = safely {
      if (picture < 0) picture = muxer.addTrack(format)
      begin()
    }

    override fun onOutputBufferAvailable(codec: MediaCodec, index: Int, info: MediaCodec.BufferInfo) {
      heard = SystemClock.elapsedRealtime()
      safely {
        val bytes = codec.getOutputBuffer(index)
        if (bytes != null && info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
          bytes.position(info.offset).limit(info.offset + info.size)
          write(false, bytes, info)
        }
      }
      runCatching { codec.releaseOutputBuffer(index, false) }
      if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) ended.countDown()
    }

    override fun onError(codec: MediaCodec, e: MediaCodec.CodecException) = fail(e)
  }

  init {
    try {
      val made = encoder(asked, bitRate, frameRate)
      codec = made.codec
      size = made.size
      turned = made.turned
    } catch (e: Exception) {
      thread.quitSafely()
      throw e
    }
    var file: MediaMuxer? = null
    try {
      file = MediaMuxer(path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
      muxer = file
      surface = codec.createInputSurface()
      codec.start()
    } catch (e: Exception) {
      // There are few encoders on a phone, and one that nobody has any more is still taken.
      codec.release()
      runCatching { file?.release() }
      thread.quitSafely()
      File(path).delete()
      throw e
    }
  }

  /** How large the surface is. */
  val drawn: Size get() = if (turned) size.turned else size

  private class Made(val codec: MediaCodec, val size: Size, val turned: Boolean)

  private fun encoder(asked: Size, bitRate: Int, frameRate: Int): Made {
    val all = MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos.filter { it.isEncoder && it.supportedTypes.any { t -> t.equals(MIME, true) } }
    var why: Exception? = null
    // The better profile first, and then whatever the phone has. What is too small for all of them is written larger.
    for (grown in 1..4) for (high in listOf(true, false)) for (info in all) for (turned in listOf(false, true)) {
      val video = info.getCapabilitiesForType(MIME).videoCapabilities ?: continue
      val lies = if (turned) asked.turned else asked
      val fits = Size(aligned(lies.width * grown, video.widthAlignment), aligned(lies.height * grown, video.heightAlignment))
      if (!video.isSizeSupported(fits.width, fits.height)) continue
      val format = MediaFormat.createVideoFormat(MIME, fits.width, fits.height).apply {
        setInteger(MediaFormat.KEY_COLOR_FORMAT, CodecCapabilities.COLOR_FormatSurface)
        setInteger(MediaFormat.KEY_BIT_RATE, video.bitrateRange.clamp(bitRate))
        setInteger(MediaFormat.KEY_FRAME_RATE, frameRate)
        setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
        setInteger(MediaFormat.KEY_COLOR_STANDARD, MediaFormat.COLOR_STANDARD_BT709)
        setInteger(MediaFormat.KEY_COLOR_RANGE, MediaFormat.COLOR_RANGE_LIMITED)
        setInteger(MediaFormat.KEY_COLOR_TRANSFER, MediaFormat.COLOR_TRANSFER_SDR_VIDEO)
        // One that looks ahead would hand pictures over in another order than they are seen.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) setInteger(MediaFormat.KEY_MAX_B_FRAMES, 0)
        if (high) {
          setInteger(MediaFormat.KEY_PROFILE, CodecProfileLevel.AVCProfileHigh)
          setInteger(MediaFormat.KEY_LEVEL, CodecProfileLevel.AVCLevel4)
        }
      }
      var codec: MediaCodec? = null
      try {
        codec = MediaCodec.createByCodecName(info.name)
        codec.setCallback(coming, Handler(thread.looper))
        codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        return Made(codec, if (turned) fits.turned else fits, turned)
      } catch (e: Exception) {
        codec?.release()
        why = e
      }
    }
    throw why ?: IllegalStateException("no encoder for $asked")
  }

  private fun aligned(v: Int, to: Int): Int {
    val step = maxOf(2, to)
    return maxOf(step, Math.round(v / step.toFloat()) * step)
  }

  private fun safely(work: () -> Unit) {
    try {
      synchronized(muxer) { if (failed == null) work() }
    } catch (e: Exception) {
      fail(e)
    }
  }

  private fun fail(e: Exception) {
    Log.e(TAG, "writing a video", e)
    synchronized(muxer) {
      failed = failed ?: e
      ended.countDown()
    }
  }

  /** Nothing more goes into the file. */
  val hasFailed: Boolean get() = synchronized(muxer) { failed != null }

  /** What the sound is, once. Nothing is written before it is known. */
  fun soundIs(format: MediaFormat) = safely {
    if (sound < 0 && hasSound && !started) sound = muxer.addTrack(format)
    begin()
  }

  /** It cannot be taken, and the pictures do not wait for it any more. */
  fun noSound() = safely {
    if (sound < 0) hasSound = false
    begin()
  }

  /** With the first picture in hand, since the sound that waits is counted from it. */
  private fun begin() {
    if (started || picture < 0 || (hasSound && sound < 0)) return
    val first = waiting.firstOrNull { !it.isSound } ?: return
    muxer.setOrientationHint((hint + if (turned) 270 else 0) % 360)
    muxer.start()
    started = true
    // In order, or the first second of the file would have its sound after its pictures.
    waiting.sortBy { it.info.presentationTimeUs }
    firstUs = first.info.presentationTimeUs
    for (w in waiting) put(w.isSound, w.bytes, w.info)
    waiting.clear()
  }

  fun writeSound(bytes: ByteBuffer, info: MediaCodec.BufferInfo) = safely { write(true, bytes, info) }

  private fun write(isSound: Boolean, bytes: ByteBuffer, info: MediaCodec.BufferInfo) {
    if (started) return put(isSound, bytes, info)
    if (isSound && !hasSound) return
    val copy = ByteBuffer.allocateDirect(info.size).put(bytes).also { it.flip() }
    waiting.add(Waiting(isSound, copy, MediaCodec.BufferInfo().apply { set(0, info.size, info.presentationTimeUs, info.flags) }))
    if (!isSound) begin()
  }

  private fun put(isSound: Boolean, bytes: ByteBuffer, info: MediaCodec.BufferInfo) {
    // Everything is counted from the first picture, and what was heard before it is not there.
    var at = info.presentationTimeUs - firstUs
    if (at < 0 || (isSound && sound < 0)) return
    if (isSound) {
      if (at <= lastSoundUs) at = lastSoundUs + 1
      lastSoundUs = at
    } else lastUs = maxOf(lastUs, at)
    muxer.writeSampleData(if (isSound) sound else picture, bytes, MediaCodec.BufferInfo().apply { set(info.offset, info.size, at, info.flags) })
  }

  /** How far the pictures are, for a sound that is copied faster than they are drawn. */
  val pictureUs: Long get() = synchronized(muxer) { if (firstUs < 0) 0 else firstUs + lastUs }

  /** The next picture stands by itself. For the first one after a pause. */
  fun fresh() = codec.setParameters(Bundle().apply { putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0) })

  /** Waits for all that was drawn to be written. Not on the thread that draws. */
  fun finish(): Written {
    try {
      codec.signalEndOfInputStream()
      heard = SystemClock.elapsedRealtime()
      // However long it takes, for as long as it goes on.
      while (!ended.await(1, TimeUnit.SECONDS)) {
        check(SystemClock.elapsedRealtime() - heard < PATIENCE_MS) { "the encoder does not answer after ${pictureUs / 1000} ms of video" }
      }
      synchronized(muxer) {
        failed?.let { throw it }
        check(started) { "nothing was drawn" }
        muxer.stop()
      }
      return Written(path, (lastUs + 1_000_000L / Stage.FRAMES) / 1000, size, !silent && sound < 0)
    } catch (e: Exception) {
      File(path).delete()
      throw e
    } finally {
      release()
    }
  }

  fun cancel() {
    release()
    File(path).delete()
  }

  private fun release() {
    runCatching { codec.stop() }
    codec.release()
    surface.release()
    synchronized(muxer) {
      failed = failed ?: IllegalStateException("over")
      runCatching { muxer.release() }
    }
    thread.quitSafely()
  }

  private companion object {
    const val MIME = MediaFormat.MIMETYPE_VIDEO_AVC
    const val PATIENCE_MS = 20_000L
  }
}
