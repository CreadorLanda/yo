import AVFoundation
import ExpoModulesCore
import UIKit

/**
 * Shows what a lens draws: what comes from the camera that has it, or a photo or
 * a video that is given here.
 */
final class LensView: ExpoView {
  let onFirstFrame = EventDispatcher()
  let onFailed = EventDispatcher()
  let onTime = EventDispatcher()

  var lens: String?
  var photo: String?
  var video: String?
  var startMs = 0.0
  var endMs = 0.0
  var playing = true
  var muted = false
  var whole = false
  var timed = false

  private let picture = MetalView()
  private var stage: ZwoLensStage?
  private var player: LensPlayer?
  private var shown: [String]?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    addSubview(picture)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    picture.frame = bounds
    let scale = window?.screen.scale ?? UIScreen.main.scale
    let size = CGSize(width: bounds.width * scale, height: bounds.height * scale)
    if picture.metal.drawableSize != size {
      picture.metal.drawableSize = size
      stage?.putAgain()
    }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    player?.play(playing && window != nil)
  }

  /** Once for all the properties that changed together. */
  func changed() {
    guard let lens else { return }
    if stage?.lens != lens {
      leave()
      let stage = ZwoLensStage(forLens: lens)
      stage.whole = whole
      stage.onFirst = { [weak self] in DispatchQueue.main.async { self?.onFirstFrame() } }
      stage.show(on: picture.metal)
      self.stage = stage
    }
    guard let stage else { return }
    if stage.whole != whole {
      stage.whole = whole
      stage.putAgain()
    }
    let now = [photo ?? "", video ?? "", String(startMs), String(endMs)]
    if now != shown {
      shown = now
      player?.end()
      player = nil
      if let photo {
        stage.showPhoto(URL(string: photo)?.path ?? photo) { [weak self] opened in
          if !opened { DispatchQueue.main.async { self?.onFailed(["why": "photo"]) } }
        }
      }
      if let video, let url = URL(string: video) {
        player = LensPlayer(stage: stage, url: url, startMs: startMs, endMs: endMs) { [weak self] why in self?.onFailed(["why": why]) }
      }
    }
    player?.mute(muted)
    player?.told = timed ? tell : nil
    player?.play(playing && window != nil)
  }

  private lazy var tell: (Double, Double, Bool) -> Void = { [weak self] at, end, playing in
    self?.onTime(["at": at, "end": end, "playing": playing])
  }

  private func leave() {
    player?.end()
    player = nil
    shown = nil
    stage?.onFirst = nil
    stage?.hide(picture.metal)
    stage = nil
  }

  deinit {
    player?.end()
    stage?.onFirst = nil
    stage?.hide(picture.metal)
  }
}

private final class MetalView: UIView {
  override class var layerClass: AnyClass { CAMetalLayer.self }
  var metal: CAMetalLayer { layer as! CAMetalLayer }

  override init(frame: CGRect) {
    super.init(frame: frame)
    metal.pixelFormat = .bgra8Unorm
    metal.framebufferOnly = true
    // The colours of a recipe are those of an ordinary screen, and a wider one is told so.
    metal.colorspace = CGColorSpace(name: CGColorSpace.sRGB)
    metal.isOpaque = false
    isUserInteractionEnabled = false
  }

  required init?(coder: NSCoder) { nil }
}

/**
 * A video that goes round and round while somebody chooses what it will look
 * like, or a stretch of it. The system turns it the right way up, and its frames
 * are drawn by a stage. It is used on the main thread.
 */
private final class LensPlayer {
  private let stage: ZwoLensStage
  private let player = AVPlayer()
  private let output = AVPlayerItemVideoOutput(pixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferMetalCompatibilityKey as String: true,
  ])
  private let from: CMTime
  private var link: CADisplayLink?
  private var ending: NSObjectProtocol?
  private var watching: NSKeyValueObservation?
  private var telling: Any?
  /** Where the video is and where it starts over, in milliseconds, and whether it moves: a few times a second, and when it stops or goes on. */
  var told: ((Double, Double, Bool) -> Void)?
  private var playing = false

  init(stage: ZwoLensStage, url: URL, startMs: Double, endMs: Double, failed: @escaping (String) -> Void) {
    self.stage = stage
    from = CMTime(value: Int64(startMs), timescale: 1000)
    player.actionAtItemEnd = .none
    stage.queue.async { stage.again() }
    let asset = AVURLAsset(url: url)
    ZwoLensCompose(asset, 1080) { [weak self] composition, error in
      DispatchQueue.main.async {
        guard let self, self.link == nil else { return }
        guard let composition else { return failed(error?.localizedDescription ?? "video") }
        self.begin(asset, composition, endMs, failed)
      }
    }
  }

  private func begin(_ asset: AVAsset, _ composition: AVVideoComposition, _ endMs: Double, _ failed: @escaping (String) -> Void) {
    let item = AVPlayerItem(asset: asset)
    item.videoComposition = composition
    item.add(output)
    if endMs > 0 { item.forwardPlaybackEndTime = CMTime(value: Int64(endMs), timescale: 1000) }
    ending = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main) { [weak self] _ in self?.back() }
    watching = item.observe(\.status) { item, _ in
      if item.status == .failed { DispatchQueue.main.async { failed(item.error?.localizedDescription ?? "video") } }
    }
    player.replaceCurrentItem(with: item)
    if from != .zero { player.seek(to: from, toleranceBefore: .zero, toleranceAfter: .zero) }
    telling = player.addPeriodicTimeObserver(forInterval: CMTime(value: 1, timescale: 5), queue: .main) { [weak self, weak item] time in
      guard let self, let item, let told = self.told else { return }
      let end = endMs > 0 ? endMs : CMTimeGetSeconds(item.duration) * 1000
      if end.isFinite { told(CMTimeGetSeconds(time) * 1000, end, self.player.rate > 0) }
    }
    let link = CADisplayLink(target: Beat { [weak self] at in self?.look(at) }, selector: #selector(Beat.now))
    link.preferredFramesPerSecond = 30
    link.add(to: .main, forMode: .common)
    self.link = link
    if playing { player.play() }
  }

  private func back() {
    player.seek(to: from, toleranceBefore: .zero, toleranceAfter: .zero)
    if playing { player.play() }
  }

  private func look(_ link: CADisplayLink) {
    let time = output.itemTime(forHostTime: link.targetTimestamp)
    // One frame is seen even when it is not to play.
    guard output.hasNewPixelBuffer(forItemTime: time), let buffer = output.copyPixelBuffer(forItemTime: time, itemTimeForDisplay: nil) else { return }
    let at = CMTimeSubtract(time, from)
    let stage = stage
    stage.queue.async { stage.take(buffer, at: at) }
  }

  func play(_ on: Bool) {
    playing = on
    if on { player.play() } else { player.pause() }
  }

  func mute(_ on: Bool) { player.isMuted = on }

  func end() {
    link?.invalidate()
    // Kept past its player, the system calls it an error.
    if let telling { player.removeTimeObserver(telling) }
    telling = nil
    player.pause()
    player.replaceCurrentItem(with: nil)
    watching?.invalidate()
    if let ending { NotificationCenter.default.removeObserver(ending) }
  }
}

/** A display link holds whoever it calls, so it is given this and not the player. */
private final class Beat: NSObject {
  private let beat: (CADisplayLink) -> Void
  init(_ beat: @escaping (CADisplayLink) -> Void) { self.beat = beat }
  @objc func now(_ link: CADisplayLink) { beat(link) }
}
