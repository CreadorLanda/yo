package expo.modules.qrscanner

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.util.Size
import android.view.ViewGroup.LayoutParams
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.core.UseCase
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.Executors

class QrScannerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  // The picture is a view of Android's inside this one, which React Native does not lay out.
  override val shouldUseAndroidLayout = true

  private val onCode by EventDispatcher()
  private val onTrouble by EventDispatcher()

  private val picture = PreviewView(context).apply {
    // Drawn as any other view, so that what lies over it can be seen through and moved.
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
    scaleType = PreviewView.ScaleType.FILL_CENTER
  }
  private val worker = Executors.newSingleThreadExecutor()
  private val reader = QrReader { text -> post { if (running) onCode(mapOf("text" to text)) } }

  private var provider: ProcessCameraProvider? = null
  private var camera: Camera? = null
  private var uses: Array<UseCase> = emptyArray()
  private var attached = false
  private var running = false

  var active = false
    set(on) {
      field = on
      settle()
    }

  var torch = false
    set(on) {
      field = on
      light()
    }

  init {
    addView(picture, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    attached = true
    settle()
  }

  override fun onDetachedFromWindow() {
    attached = false
    settle()
    super.onDetachedFromWindow()
  }

  fun release() {
    active = false
    worker.shutdown()
  }

  /** On when it is asked for and on the screen, and off at any other time. */
  private fun settle() {
    val wanted = active && attached
    if (wanted == running) return
    running = wanted
    if (wanted) start() else stop()
  }

  private fun start() {
    val owner = appContext.currentActivity as? LifecycleOwner
    if (owner == null || ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
      running = false
      onTrouble(mapOf("why" to "busy"))
      return
    }
    val coming = ProcessCameraProvider.getInstance(context)
    coming.addListener({
      // It may have left the screen while the camera was being found.
      if (running && uses.isEmpty()) {
        try {
          open(coming.get(), owner)
        } catch (_: Exception) {
          stop()
          onTrouble(mapOf("why" to "busy"))
        }
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun open(from: ProcessCameraProvider, owner: LifecycleOwner) {
    val side = listOf(CameraSelector.DEFAULT_BACK_CAMERA, CameraSelector.DEFAULT_FRONT_CAMERA).firstOrNull { from.hasCamera(it) }
    if (side == null) {
      onTrouble(mapOf("why" to "none"))
      return
    }
    val seen = Preview.Builder().build().also { it.surfaceProvider = picture.surfaceProvider }
    val looked = ImageAnalysis.Builder()
      .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
      // Enough for a code across a desk. More only makes each look slower.
      .setResolutionSelector(
        ResolutionSelector.Builder()
          .setResolutionStrategy(ResolutionStrategy(Size(1280, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
          .build(),
      )
      .build()
      .also { it.setAnalyzer(worker, reader) }
    provider = from
    uses = arrayOf(seen, looked)
    camera = from.bindToLifecycle(owner, side, seen, looked)
    light()
  }

  /** Only what is its own: the camera of the app may be open under it. */
  private fun stop() {
    if (uses.isNotEmpty()) provider?.unbind(*uses)
    uses = emptyArray()
    camera = null
  }

  private fun light() {
    camera?.takeIf { it.cameraInfo.hasFlashUnit() }?.cameraControl?.enableTorch(torch)
  }
}
