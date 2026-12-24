import AVFoundation
import ExpoModulesCore
import MediaPlayer
import UIKit

/// The songs an iPhone keeps in its own Music app, which the Files picker never shows.
///
/// Only songs whose file is on the phone can be handed over: bought, or synced
/// from a computer. What Apple Music streams is protected, and the picker leaves
/// it out.
public final class MusicLibraryModule: Module {
  private var current: SongPick?

  public func definition() -> ModuleDefinition {
    Name("MusicLibrary")

    // Resolves with nil when the person backs out.
    AsyncFunction("pick") { (promise: Promise) in
      guard self.current == nil else {
        promise.reject("ERR_MUSIC_BUSY", "The music library is already open")
        return
      }
      let pick = SongPick(promise: promise) { [weak self] in self?.current = nil }
      self.current = pick
      MPMediaLibrary.requestAuthorization { [weak self] status in
        DispatchQueue.main.async {
          guard status == .authorized else {
            pick.fail("ERR_MUSIC_DENIED", "No access to the music library")
            return
          }
          guard let screen = self?.appContext?.utilities?.currentViewController() else {
            pick.fail("ERR_MUSIC_FAILED", "There is no screen to show the library on")
            return
          }
          pick.show(on: screen)
        }
      }
    }.runOnQueue(.main)
  }
}

/// One visit to the picker, from opening it to the copy of the song. Main queue only.
private final class SongPick: NSObject, MPMediaPickerControllerDelegate {
  /// Longer than any song, and still under the size a story's music may have.
  private static let longest: TimeInterval = 12 * 60

  private let promise: Promise
  private let onEnd: () -> Void
  private var ended = false

  init(promise: Promise, onEnd: @escaping () -> Void) {
    self.promise = promise
    self.onEnd = onEnd
  }

  func show(on screen: UIViewController) {
    let picker = MPMediaPickerController(mediaTypes: .music)
    picker.delegate = self
    picker.allowsPickingMultipleItems = false
    picker.showsCloudItems = false
    picker.showsItemsWithProtectedAssets = false
    // A sheet can be swiped away without the delegate hearing of it.
    picker.modalPresentationStyle = .fullScreen
    screen.present(picker, animated: true)
  }

  func mediaPicker(_ mediaPicker: MPMediaPickerController, didPickMediaItems collection: MPMediaItemCollection) {
    let item = collection.items.first
    mediaPicker.dismiss(animated: true) {
      if let item = item {
        self.copy(item)
      } else {
        self.finish(nil)
      }
    }
  }

  func mediaPickerDidCancel(_ mediaPicker: MPMediaPickerController) {
    mediaPicker.dismiss(animated: true) { self.finish(nil) }
  }

  /// The library only lends an address that this app can read. The player and
  /// the upload need a file, so the song is written out as one.
  private func copy(_ item: MPMediaItem) {
    guard let source = item.assetURL else {
      fail("ERR_MUSIC_PROTECTED", "This song cannot leave the library")
      return
    }
    let asset = AVURLAsset(url: source)
    guard let session = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetAppleM4A) else {
      fail("ERR_MUSIC_FAILED", "This song cannot be copied")
      return
    }
    let file: URL
    do {
      let folder = try FileManager.default
        .url(for: .cachesDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        .appendingPathComponent("music-library", isDirectory: true)
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      file = folder.appendingPathComponent(UUID().uuidString).appendingPathExtension("m4a")
    } catch {
      fail("ERR_MUSIC_FAILED", error.localizedDescription)
      return
    }
    session.outputURL = file
    session.outputFileType = .m4a
    // A bought song carries the name and the email of who bought it.
    session.metadataItemFilter = .forSharing()
    if item.playbackDuration > SongPick.longest {
      session.timeRange = CMTimeRange(
        start: .zero,
        duration: CMTime(seconds: SongPick.longest, preferredTimescale: 600)
      )
    }
    let title = item.title ?? ""
    let artist = item.artist ?? ""
    session.exportAsynchronously {
      DispatchQueue.main.async {
        guard session.status == .completed else {
          self.fail("ERR_MUSIC_FAILED", session.error?.localizedDescription ?? "The song was not copied")
          return
        }
        self.finish(["uri": file.absoluteString, "title": title, "artist": artist])
      }
    }
  }

  private func finish(_ song: [String: Any]?) {
    guard !ended else { return }
    ended = true
    promise.resolve(song)
    onEnd()
  }

  func fail(_ code: String, _ message: String) {
    guard !ended else { return }
    ended = true
    promise.reject(code, message)
    onEnd()
  }
}
