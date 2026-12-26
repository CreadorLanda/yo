import AVFoundation
import ExpoModulesCore

/// What the camera at the back sees, and the text of a QR code in it. The system reads the code.
final class QrScannerView: ExpoView, AVCaptureMetadataOutputObjectsDelegate {
  let onCode = EventDispatcher()
  let onTrouble = EventDispatcher()

  private let session = AVCaptureSession()
  /// Opening a camera takes a while, and the page must not wait for it.
  private let work = DispatchQueue(label: "app.zwosocial.qr-scanner")
  private var device: AVCaptureDevice?
  private var ready = false
  private lazy var picture: AVCaptureVideoPreviewLayer = {
    let layer = AVCaptureVideoPreviewLayer(session: session)
    layer.videoGravity = .resizeAspectFill
    return layer
  }()

  var active = false {
    didSet { settle() }
  }

  var torch = false {
    didSet { light() }
  }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    layer.addSublayer(picture)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    // It takes its new size at once, and not in a movement of its own.
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    picture.frame = bounds
    CATransaction.commit()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    settle()
  }

  /// On when it is asked for and on the screen, and off at any other time.
  private func settle() {
    let on = active && window != nil
    work.async { [weak self] in
      guard let self else { return }
      if on {
        guard self.ready || self.open() else { return }
        if !self.session.isRunning { self.session.startRunning() }
        DispatchQueue.main.async { self.light() }
      } else if self.session.isRunning {
        self.session.stopRunning()
      }
    }
  }

  private func open() -> Bool {
    let found = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) ?? AVCaptureDevice.default(for: .video)
    guard let found else {
      trouble("none")
      return false
    }
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized,
      let input = try? AVCaptureDeviceInput(device: found), session.canAddInput(input) else {
      trouble("busy")
      return false
    }
    let output = AVCaptureMetadataOutput()
    session.beginConfiguration()
    session.sessionPreset = session.canSetSessionPreset(.hd1280x720) ? .hd1280x720 : .high
    session.addInput(input)
    guard session.canAddOutput(output) else {
      session.removeInput(input)
      session.commitConfiguration()
      trouble("busy")
      return false
    }
    session.addOutput(output)
    output.setMetadataObjectsDelegate(self, queue: .main)
    // Asked for once it is in the session: before that it can read nothing.
    output.metadataObjectTypes = output.availableMetadataObjectTypes.contains(.qr) ? [.qr] : []
    session.commitConfiguration()
    device = found
    ready = true
    return true
  }

  private func trouble(_ why: String) {
    DispatchQueue.main.async { [weak self] in self?.onTrouble(["why": why]) }
  }

  private func light() {
    let on = torch && active
    work.async { [weak self] in
      guard let device = self?.device, device.hasTorch, device.isTorchModeSupported(on ? .on : .off), (try? device.lockForConfiguration()) != nil else { return }
      device.torchMode = on ? .on : .off
      device.unlockForConfiguration()
    }
  }

  func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput objects: [AVMetadataObject], from connection: AVCaptureConnection) {
    guard active, let text = objects.lazy.compactMap({ ($0 as? AVMetadataMachineReadableCodeObject)?.stringValue }).first, !text.isEmpty else { return }
    onCode(["text": text])
  }
}
