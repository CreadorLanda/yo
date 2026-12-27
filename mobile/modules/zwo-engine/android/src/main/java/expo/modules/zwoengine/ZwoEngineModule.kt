package expo.modules.zwoengine

import com.margelo.nitro.zwoengine.ZwoEngineOnLoad
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Only loads the library. What JavaScript talks to is the C++ object in it (cpp/HybridModEngine.hpp). */
class ZwoEngineModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ZwoEngine")

    OnCreate { ZwoEngineOnLoad.initializeNative() }
  }
}
