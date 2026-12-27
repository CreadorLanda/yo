import AVFoundation
import NitroModules
import UIKit
import VisionCamera
import ZwoLensKit

/**
 * An output of VisionCamera whose frames are drawn with what a lens wears, and
 * shown by a `LensView` of the same key.
 */
final class LensOutput: HybridCameraOutputSpec, NativeCameraOutput {
  let output = AVCaptureVideoDataOutput()
  let requiresAudioInput = false
  let requiresDepthFormat = false
  let mediaType: MediaType = .video
  let streamType: StreamType = .video
  /** What a screen shows, and more than what is sent. */
  var targetResolution: ResolutionRule { .closestTo(Size(width: 1080, height: 1920)) }
  var currentResolution: Size? { output.connection(with: .video)?.inputStreamResolution }

  /** How the phone is held. What is seen stands the way the screen does, but a video says how it was filmed. */
  var outputOrientation: CameraOrientation = .up {
    didSet { DispatchQueue.main.async { [weak self] in self?.stand() } }
  }

  private let stage: ZwoLensStage
  private let frames: Frames
  private var turning: NSObjectProtocol?

  init(lens: String) {
    let stage = ZwoLensStage(forLens: lens)
    self.stage = stage
    frames = Frames(stage: stage)
    super.init()
    // The camera makes these colours as it goes, and one plane is what every step after it wants.
    output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
    // What is on the screen is always the last one.
    output.alwaysDiscardsLateVideoFrames = true
    output.setSampleBufferDelegate(frames, queue: stage.queue)
    turning = NotificationCenter.default.addObserver(forName: UIDevice.orientationDidChangeNotification, object: nil, queue: .main) { [weak self] _ in self?.stand() }
  }

  deinit {
    if let turning { NotificationCenter.default.removeObserver(turning) }
  }

  func configure(config: OutputConfiguration) {
    guard let connection = output.connection(with: .video) else { return }
    // Nobody sees themselves as in a mirror here: not on the screen, and not in what is sent.
    if connection.isVideoMirroringSupported {
      connection.automaticallyAdjustsVideoMirroring = false
      connection.isVideoMirrored = false
    }
    // Another camera, and its first frame is one to wait for.
    let stage = stage
    stage.queue.async { stage.again() }
    DispatchQueue.main.async { [weak self] in self?.stand() }
  }

  /** On the main thread, which is the one that knows how the screen stands. */
  private func stand() {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let screen = (scenes.first { $0.activationState == .foregroundActive } ?? scenes.first)?.interfaceOrientation ?? .portrait
    if let connection = output.connection(with: .video), connection.isVideoOrientationSupported,
      let orientation = AVCaptureVideoOrientation(rawValue: screen.rawValue), connection.videoOrientation != orientation {
      connection.videoOrientation = orientation
    }
    let screenTurned = switch screen {
    case .landscapeLeft: 90
    case .portraitUpsideDown: 180
    case .landscapeRight: 270
    default: 0
    }
    let phoneTurned = switch outputOrientation {
    case .up: 0
    case .right: 90
    case .down: 180
    case .left: 270
    }
    stage.held = (phoneTurned - screenTurned + 360) % 360
  }
}

private final class Frames: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
  private let stage: ZwoLensStage

  init(stage: ZwoLensStage) {
    self.stage = stage
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput sample: CMSampleBuffer, from connection: AVCaptureConnection) {
    guard let buffer = CMSampleBufferGetImageBuffer(sample) else { return }
    var at = CMSampleBufferGetPresentationTimeStamp(sample)
    // By the clock of the phone, which the sound is brought to as well.
    if let clock = connection.inputPorts.first?.clock, clock != CMClockGetHostTimeClock() {
      at = CMSyncConvertTime(at, from: clock, to: CMClockGetHostTimeClock())
    }
    stage.take(buffer, at: at)
  }
}
