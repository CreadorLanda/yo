package expo.modules.qrscanner

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class QrScannerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("QrScanner")

    View(QrScannerView::class) {
      Events("onCode", "onTrouble")
      Prop("active") { view: QrScannerView, on: Boolean -> view.active = on }
      Prop("torch") { view: QrScannerView, on: Boolean -> view.torch = on }
      OnViewDestroys { view: QrScannerView -> view.release() }
    }
  }
}
