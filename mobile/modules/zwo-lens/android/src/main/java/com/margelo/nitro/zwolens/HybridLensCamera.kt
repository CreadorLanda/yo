package com.margelo.nitro.zwolens

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.camera.HybridCameraOutputSpec
import expo.modules.zwolens.LensOutput

@Keep
@DoNotStrip
class HybridLensCamera : HybridLensCameraSpec() {
  override fun output(key: String): HybridCameraOutputSpec = LensOutput(key)
}
