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
  private var inverted = false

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
    val source = PlanarYUVLuminanceSource(light, stride, height, 0, 0, width, height, false)
    // A terminal is often dark, and then its code is light on dark. One picture is looked at one way, and the next the other.
    inverted = !inverted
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
}
