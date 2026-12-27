package expo.modules.zwolens

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTimestamp
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaRecorder
import android.os.Process
import android.os.SystemClock
import android.util.Log
import kotlin.concurrent.thread

/**
 * The sound of a recording, from the microphone to AAC. `sinceBoot`: whether the
 * camera counts its time from when the phone was turned on, or only while it is
 * awake. The sound has to count the same way, or it slides away from the lips.
 */
internal class Microphone(private val record: AudioRecord, private val sinceBoot: Boolean, private val into: VideoWriter) {
  @Volatile private var on = true
  private val work = thread(name = "zwo-lens-sound") {
    Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO)
    try {
      run()
    } catch (e: Exception) {
      Log.e(TAG, "recording the sound", e)
      into.noSound()
    } finally {
      runCatching { record.stop() }
      record.release()
    }
  }

  private fun run() {
    val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
    try {
      codec.configure(
        MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, RATE, 1).apply {
          setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
          setInteger(MediaFormat.KEY_BIT_RATE, BITS)
        },
        null, null, MediaCodec.CONFIGURE_FLAG_ENCODE,
      )
      codec.start()
      val info = MediaCodec.BufferInfo()
      val stamp = AudioTimestamp()
      var frames = 0L
      var ending = false
      while (true) {
        val index = if (ending) -1 else codec.dequeueInputBuffer(WAIT_US)
        if (index >= 0) {
          val buffer = codec.getInputBuffer(index)!!
          val count = record.read(buffer, minOf(buffer.capacity(), CHUNK))
          val at = timeOf(frames, stamp)
          ending = !on || count < 0
          frames += maxOf(0, count) / 2
          codec.queueInputBuffer(index, 0, maxOf(0, count), at, if (ending) MediaCodec.BUFFER_FLAG_END_OF_STREAM else 0)
        }
        if (drain(codec, info, ending)) break
      }
    } finally {
      runCatching { codec.stop() }
      codec.release()
    }
  }

  /** When the frame with this number was heard, in microseconds. */
  private fun timeOf(frame: Long, stamp: AudioTimestamp): Long {
    val base = if (sinceBoot) AudioTimestamp.TIMEBASE_BOOTTIME else AudioTimestamp.TIMEBASE_MONOTONIC
    if (record.getTimestamp(stamp, base) == AudioRecord.SUCCESS) return stamp.nanoTime / 1000 + (frame - stamp.framePosition) * 1_000_000 / RATE
    // Some phones do not say. What was just read ends now.
    return (if (sinceBoot) SystemClock.elapsedRealtimeNanos() else System.nanoTime()) / 1000 - CHUNK / 2 * 1_000_000L / RATE
  }

  private fun drain(codec: MediaCodec, info: MediaCodec.BufferInfo, ending: Boolean): Boolean {
    while (true) {
      val index = codec.dequeueOutputBuffer(info, if (ending) WAIT_US else 0)
      when {
        index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> into.soundIs(codec.outputFormat)
        index < 0 -> return false
        else -> {
          val bytes = codec.getOutputBuffer(index)
          if (bytes != null && info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
            bytes.position(info.offset).limit(info.offset + info.size)
            into.writeSound(bytes, info)
          }
          codec.releaseOutputBuffer(index, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return true
        }
      }
    }
  }

  fun stop() {
    on = false
    work.join(3000)
  }

  companion object {
    /** As the recorder of the camera has them. */
    private const val RATE = 44_100
    private const val BITS = 128_000
    private const val CHUNK = 2048
    private const val WAIT_US = 10_000L

    /**
     * Already listening, since a microphone takes a while to begin and the first
     * word would be lost. Null when somebody else has it, or nobody let us have
     * it: a video without sound is better than none.
     */
    @SuppressLint("MissingPermission")
    fun open(): AudioRecord? = try {
      val least = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
      val record = AudioRecord(MediaRecorder.AudioSource.CAMCORDER, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(least, RATE * 2))
      if (record.state == AudioRecord.STATE_INITIALIZED) record.startRecording()
      if (record.recordingState == AudioRecord.RECORDSTATE_RECORDING) record else null.also { record.release() }
    } catch (e: Exception) {
      Log.w(TAG, "no microphone", e)
      null
    }
  }
}
