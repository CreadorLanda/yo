import ExpoModulesCore

struct DressOf: Record {
  @Field var program = ""
  @Field var pictures: [String] = []
  @Field var controls: [Double] = []
  @Field var seed = 0.0

  var dress: ZwoLensDress {
    ZwoLensDress(program: program, pictures: pictures.map { URL(string: $0)?.path ?? $0 }, controls: controls.map { NSNumber(value: $0) }, seed: seed)
  }
}

struct ExportAsked: Record {
  @Field var uri = ""
  @Field var dress = DressOf()
  @Field var startMs = 0.0
  @Field var endMs = 0.0
  @Field var short = 720
  @Field var bitRate = 2_500_000
  @Field var muted = false
}

private final class LensException: GenericException<String> {
  override var reason: String { param }
}

/** What JavaScript asks of the filters, other than what is worn (specs/Lens.nitro.ts). `index.ts` says what each one is for. */
public final class ZwoLensModule: Module {
  private let work = DispatchQueue(label: "app.zwosocial.lens.work", qos: .userInitiated, attributes: .concurrent)
  private var exports: [String: ZwoLensExport] = [:]
  private let lock = NSLock()

  public func definition() -> ModuleDefinition {
    Name("ZwoLens")
    Events("progress", "ended")

    AsyncFunction("tryOut") { (promise: Promise) in
      // Every phone that this app is for has a card that draws a frame well under a millisecond.
      self.work.async { promise.resolve(["wrong": ZwoLensTry(), "weak": false]) }
    }

    AsyncFunction("startRecording") { (lens: String, bitRate: Int, sound: Bool, promise: Promise) in
      guard let stage = ZwoLensStage.known(forLens: lens) else { return self.nobody(promise) }
      stage.record(to: self.newFile("mp4"), bitRate: bitRate, sound: sound) { [weak self] why, written in
        self?.sendEvent("ended", ["lens": lens, "why": why, "film": written.map(Self.told)])
      } then: { error in
        guard let error = error as NSError? else { return promise.resolve(nil) }
        let code = [2: "ERR_LENS_ROOM", 3: "ERR_LENS_FILM"][error.code] ?? "ERR_LENS"
        promise.reject(code, error.localizedDescription)
      }
    }

    AsyncFunction("stopRecording") { (lens: String, promise: Promise) in
      guard let stage = ZwoLensStage.known(forLens: lens) else { return self.nobody(promise) }
      stage.stopRecording { written, error in self.settle(promise, written, error) }
    }

    AsyncFunction("still") { (lens: String, width: Int, height: Int, promise: Promise) in
      guard let stage = ZwoLensStage.known(forLens: lens) else { return self.nobody(promise) }
      let url = self.newFile("jpg")
      stage.still(to: url, width: min(1024, max(16, width)), height: min(1024, max(16, height))) { promise.resolve($0 ? url.absoluteString : nil) }
    }

    AsyncFunction("exportVideo") { (id: String, asked: ExportAsked, promise: Promise) in
      guard let source = URL(string: asked.uri) else { return promise.reject(LensException("not an address")) }
      let export = ZwoLensExport(source: source, to: self.newFile("mp4"), dress: asked.dress.dress)
      export.startMs = asked.startMs
      export.endMs = asked.endMs
      export.most = asked.short
      export.bitRate = asked.bitRate
      export.muted = asked.muted
      var last = 0.0
      export.progress = { [weak self] at in
        guard at - last >= 0.01 else { return }
        last = at
        self?.sendEvent("progress", ["id": id, "at": at])
      }
      self.lock.withLock { self.exports[id] = export }
      export.run { written, error in
        self.lock.withLock { self.exports[id] = nil }
        self.settle(promise, written, error)
      }
    }

    Function("stopExport") { (id: String) -> Void in
      let export = self.lock.withLock { self.exports[id] }
      export?.stop()
    }

    AsyncFunction("bakePhoto") { (uri: String, dress: DressOf, quality: Int, promise: Promise) in
      self.work.async {
        let to = self.newFile("jpg")
        var said: NSString?
        let size = ZwoLensBake(URL(string: uri)?.path ?? uri, dress.dress, to.path, quality, &said)
        if size.width > 0 {
          promise.resolve(["uri": to.absoluteString, "width": size.width, "height": size.height])
        } else {
          promise.reject(LensException(said as String? ?? "the photo does not open"))
        }
      }
    }

    Function("beginLive") { (lens: String) -> Void in ZwoLensLive.begin(lens) }
    Function("endLive") { (lens: String) -> Void in ZwoLensLive.end(lens) }

    OnDestroy {
      self.lock.withLock { self.exports.values.forEach { $0.stop() } }
    }

    View(LensView.self) {
      ViewName("LensView")
      Events("onFirstFrame", "onFailed", "onTime")
      Prop("lens") { (view: LensView, v: String) in view.lens = v }
      Prop("photo") { (view: LensView, v: String?) in view.photo = v }
      Prop("video") { (view: LensView, v: String?) in view.video = v }
      Prop("startMs") { (view: LensView, v: Double?) in view.startMs = v ?? 0 }
      Prop("endMs") { (view: LensView, v: Double?) in view.endMs = v ?? 0 }
      Prop("playing") { (view: LensView, v: Bool?) in view.playing = v ?? true }
      Prop("muted") { (view: LensView, v: Bool?) in view.muted = v ?? false }
      Prop("whole") { (view: LensView, v: Bool?) in view.whole = v ?? false }
      Prop("timed") { (view: LensView, v: Bool?) in view.timed = v ?? false }
      OnViewDidUpdateProps { (view: LensView) in view.changed() }
    }
  }

  private func nobody(_ promise: Promise) { promise.reject(LensException("nothing is seen through this lens")) }

  private func settle(_ promise: Promise, _ written: ZwoLensWritten?, _ error: Error?) {
    guard let written else { return promise.reject(LensException(error?.localizedDescription ?? "it failed")) }
    promise.resolve(Self.told(written))
  }

  private static func told(_ written: ZwoLensWritten) -> [String: Any] {
    ["uri": written.url.absoluteString, "durationMs": written.durationMs, "width": written.width, "height": written.height, "silent": written.silent]
  }

  private func newFile(_ kind: String) -> URL {
    let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("lens", isDirectory: true)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return folder.appendingPathComponent(UUID().uuidString).appendingPathExtension(kind)
  }
}
