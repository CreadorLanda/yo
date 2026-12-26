import NitroModules
import VisionCamera

final class HybridLensCamera: HybridLensCameraSpec {
  func output(key: String) throws -> any HybridCameraOutputSpec {
    return LensOutput(lens: key)
  }
}
