package expo.modules.qrscanner

import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader

/**
 * Looks for a QR code in each picture that the camera hands over. It takes one at
 * a time, and the ones that come meanwhile are let go of, so a slow phone sees
 * fewer pictures and not older ones.
 */
internal class QrReader(private val found: (String) -> Unit) : ImageAnalysis.Analyzer {
  private val reader = QRCodeReader()
  private val hints = mapOf(DecodeHintType.TRY_HARDER to true, DecodeHintType.CHARACTER_SET to "UTF-8")
  private var light = ByteArray(0)
  private var way = WAYS - 1
  private var small = ByteArray(0)

  override fun analyze(image: ImageProxy) {
    val text = image.use {
      // Only how light each point is matters, and that is a plane of its own.
      val plane = it.planes[0]
      val size = plane.buffer.remaining()
      if (light.size < size) light = ByteArray(size)
      plane.buffer.get(light, 0, size)
      read(light, plane.rowStride, it.width, it.height)
    }
    if (text != null) found(text)
  }

  internal fun read(light: ByteArray, stride: Int, width: Int, height: Int): String? {
    // One picture is looked at one way and the next another. A terminal is often dark, and then its code is
    // light on dark; and a code that fills the picture is only read at half its size.
    way = (way + 1) % WAYS
    val whole = PlanarYUVLuminanceSource(light, stride, height, 0, 0, width, height, false)
    val source = if (way < 2) whole else half(light, stride, width, height)
    val inverted = way % 2 == 1
    return try {
      reader.decode(BinaryBitmap(HybridBinarizer(if (inverted) source.invert() else source)), hints).text?.takeIf { text -> text.isNotEmpty() }
    } catch (_: ReaderException) {
      null
    } catch (_: RuntimeException) {
      // Something that only looks like a code can lead it out of the picture.
      null
    } finally {
      reader.reset()
    }
  }

  /** Half as wide and as tall, each point the middle of four, which also takes the grain of a dim room out. */
  private fun half(light: ByteArray, stride: Int, width: Int, height: Int): PlanarYUVLuminanceSource {
    val w = width / 2
    val h = height / 2
    if (small.size < w * h) small = ByteArray(w * h)
    for (y in 0 until h) {
      val row = y * 2 * stride
      for (x in 0 until w) {
        val at = row + x * 2
        val sum = (light[at].toInt() and 255) + (light[at + 1].toInt() and 255) + (light[at + stride].toInt() and 255) + (light[at + stride + 1].toInt() and 255)
        small[y * w + x] = (sum shr 2).toByte()
      }
    }
    return PlanarYUVLuminanceSource(small, w, h, 0, 0, w, h, false)
  }

  private companion object {
    const val WAYS = 4
  }
}
