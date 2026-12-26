import ExpoModulesCore

public class QrScannerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("QrScanner")

    View(QrScannerView.self) {
      Events("onCode", "onTrouble")
      Prop("active") { (view: QrScannerView, on: Bool) in
        view.active = on
      }
      Prop("torch") { (view: QrScannerView, on: Bool) in
        view.torch = on
      }
    }
  }
}
