package expo.modules.zwolens

import android.app.ActivityManager
import android.content.Context
import android.hardware.display.DisplayManager
import android.view.Display
import androidx.camera.core.Preview
import androidx.camera.core.SurfaceRequest
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import com.margelo.nitro.NitroModules
import com.margelo.nitro.camera.CameraOrientation
import com.margelo.nitro.camera.HybridCameraOutputSpec
import com.margelo.nitro.camera.MediaType
import com.margelo.nitro.camera.MirrorMode
import com.margelo.nitro.camera.public.NativeCameraOutput
import java.util.concurrent.Executors

/**
 * An output of VisionCamera whose frames are drawn with what a lens wears. For
 * the camera it is a viewfinder like the one it already has, with the same place
 * among the others, so a phone that could take a photo and a video while it
 * showed one still can.
 */
internal class LensOutput(private val lens: String) : HybridCameraOutputSpec(), NativeCameraOutput {
  private var preview: Preview? = null

  override val mediaType: MediaType = MediaType.VIDEO
  override val mirrorMode: MirrorMode = MirrorMode.OFF
  override val currentResolution: com.margelo.nitro.camera.Size?
    get() = preview?.resolutionInfo?.resolution?.let { com.margelo.nitro.camera.Size(it.width.toDouble(), it.height.toDouble()) }

  /** How the phone is held. What is seen stands the way the screen does, but a video says how it was filmed. */
  override var outputOrientation: CameraOrientation = CameraOrientation.UP
    set(value) {
      field = value
      hold()
    }

  private fun hold() {
    val turned = when (outputOrientation) {
      CameraOrientation.UP -> 0
      CameraOrientation.RIGHT -> 90
      CameraOrientation.DOWN -> 180
      CameraOrientation.LEFT -> 270
    }
    Stage.known(lens)?.held = (360 + screenTurned() - turned) % 360
  }

  override fun createUseCase(mirrorMode: MirrorMode, config: NativeCameraOutput.Config): NativeCameraOutput.PreparedUseCase {
    val context = NitroModules.applicationContext ?: throw IllegalStateException("there is no app")
    // A phone with little memory is one with a slow card too.
    val small = (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).isLowRamDevice
    val size = if (small) android.util.Size(1280, 720) else android.util.Size(1920, 1080)
    val made = Preview.Builder()
      .setResolutionSelector(
        ResolutionSelector.Builder()
          .setAspectRatioStrategy(AspectRatioStrategy.RATIO_16_9_FALLBACK_AUTO_STRATEGY)
          .setResolutionStrategy(ResolutionStrategy(size, ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
          .build(),
      )
      .build()
    return NativeCameraOutput.PreparedUseCase(made) {
      preview = made
      made.setSurfaceProvider(work, ::give)
    }
  }

  private fun give(request: SurfaceRequest) {
    val stage = Stage.of(lens)
    hold()
    val surface = stage.take(Size(request.resolution.width, request.resolution.height))
    if (surface == null) {
      request.willNotProvideSurface()
      stage.letGo()
      return
    }
    request.setTransformationInfoListener(work) { info ->
      // A surface that the camera writes on already knows how the camera lies, and lacks only how the screen does.
      val turn = if (info.hasCameraTransform()) 360 - screenTurned() else info.rotationDegrees
      stage.turned(surface, turn, false)
    }
    request.provideSurface(surface, work) {
      stage.end(surface)
      stage.letGo()
    }
  }

  private fun screenTurned(): Int {
    val screens = NitroModules.applicationContext?.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
    return (screens?.getDisplay(Display.DEFAULT_DISPLAY)?.rotation ?: 0) * 90
  }

  private companion object {
    /** What the camera asks and says is answered off the main thread, since the card may take a moment. */
    val work = Executors.newSingleThreadExecutor()
  }
}
