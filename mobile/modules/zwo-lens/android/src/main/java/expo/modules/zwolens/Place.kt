package expo.modules.zwolens

import kotlin.math.abs

/**
 * Where each point of a frame, as it is seen, is in the texture that has it: the
 * `place` of cpp/engine.hpp, three by three and by rows, from 0 to 1 and from the
 * top left.
 */
internal object Place {
  /**
   * From the matrix of a SurfaceTexture, which begins at the bottom and goes by
   * columns.
   *
   * `turn`: how much what comes in still has to be turned to the right to stand
   * up, in degrees. `mirrored`: null leaves it as it comes.
   */
  fun of(m: FloatArray, turn: Int, mirrored: Boolean?): FloatArray {
    val base = floatArrayOf(m[0], -m[4], m[4] + m[12], m[1], -m[5], m[5] + m[13], 0f, 0f, 1f)
    val turned = times(base, quarter(turn))
    // A camera on the side of the screen already comes as a mirror has it.
    return if (mirrored == null || isMirrored(turned) == mirrored) turned else times(turned, floatArrayOf(-1f, 0f, 1f, 0f, 1f, 0f, 0f, 0f, 1f))
  }

  /** What is seen lies across what the texture has. */
  fun isLying(place: FloatArray): Boolean = abs(place[1]) > abs(place[0])

  /** How far to the right it turns what the texture has: 0, 90, 180 or 270. */
  fun turn(place: FloatArray): Int = when {
    isLying(place) -> if (place[1] > 0) 90 else 270
    else -> if (place[4] > 0) 0 else 180
  }

  fun isMirrored(place: FloatArray): Boolean = place[0] * place[4] - place[1] * place[3] < 0

  private fun quarter(turn: Int): FloatArray = when (((turn % 360) + 360) % 360) {
    90 -> floatArrayOf(0f, 1f, 0f, -1f, 0f, 1f, 0f, 0f, 1f)
    180 -> floatArrayOf(-1f, 0f, 1f, 0f, -1f, 1f, 0f, 0f, 1f)
    270 -> floatArrayOf(0f, -1f, 1f, 1f, 0f, 0f, 0f, 0f, 1f)
    else -> floatArrayOf(1f, 0f, 0f, 0f, 1f, 0f, 0f, 0f, 1f)
  }

  private fun times(a: FloatArray, b: FloatArray) = FloatArray(9) { i ->
    val (r, c) = i / 3 to i % 3
    a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]
  }
}
