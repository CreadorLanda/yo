import AVFoundation
import CallKit
import Foundation
import PushKit

/// What the app is told about a call: JavaScript decides what to do with it.
struct VoipEvent {
  let name: String  // answer | decline | hangup | audio_on | audio_off | token
  let chatId: String
  let mode: String
  let token: String

  var dictionary: [String: Any] {
    ["name": name, "chat_id": chatId, "mode": mode, "token": token]
  }
}

/**
 * Rings an incoming call through PushKit and CallKit (#402).
 *
 * It is created when the process starts (see `VoipCallsAppDelegate`), not when
 * JavaScript loads: a VoIP push that wakes a killed app is delivered to the
 * registry before any JavaScript exists, and iOS (13 and later) expects the
 * call to be reported to CallKit *inside* that delivery. A push that does not
 * report a call gets the app killed, and enough of them stop VoIP pushes
 * altogether. So every push reports a call: one that is only an "it ended"
 * notice reports one and ends it at once, when no ringing call is left to end.
 */
final class VoipCallCenter: NSObject, PKPushRegistryDelegate, CXProviderDelegate {
  static let shared = VoipCallCenter()

  /// How long a call rings if nobody says it is over. The caller gives up after
  /// 45 seconds and the server then sends a push that ends the ring. This is
  /// longer on purpose: were the ring already gone when that push arrives, iOS
  /// would still demand a call for it, and the phone would flash a second one.
  private let ringSeconds: TimeInterval = 60
  private let tokenKey = "yo.voip.token"

  private struct Ringing {
    let chatId: String
    let mode: String
    var answered: Bool
    var timeout: DispatchWorkItem?
  }

  private var provider: CXProvider!
  private var registry: PKPushRegistry?
  private var calls: [UUID: Ringing] = [:]
  private var pending: [VoipEvent] = []
  /// Set by the module once JavaScript is listening; until then events wait.
  var sink: ((VoipEvent) -> Void)? {
    didSet {
      guard let sink = sink else { return }
      let waiting = pending
      pending = []
      waiting.forEach(sink)
    }
  }

  var token: String? { UserDefaults.standard.string(forKey: tokenKey) }

  private override init() {
    super.init()
    let config = CXProviderConfiguration()
    config.supportsVideo = true
    config.maximumCallGroups = 1
    config.maximumCallsPerCallGroup = 1
    config.supportedHandleTypes = [.generic]
    // The handle is a chat id, which means nothing to the Recents list.
    config.includesCallsInRecents = false
    provider = CXProvider(configuration: config)
    provider.setDelegate(self, queue: .main)
  }

  func start() {
    guard registry == nil else { return }
    let r = PKPushRegistry(queue: .main)
    r.delegate = self
    r.desiredPushTypes = [.voIP]
    registry = r
  }

  /// Hand an event to JavaScript, or keep it until JavaScript is there.
  private func emit(_ event: VoipEvent) {
    if let sink = sink { sink(event) } else { pending.append(event) }
  }

  func takePending() -> [[String: Any]] {
    let waiting = pending
    pending = []
    return waiting.map { $0.dictionary }
  }

  // MARK: PKPushRegistryDelegate

  func pushRegistry(_ registry: PKPushRegistry, didUpdate pushCredentials: PKPushCredentials, for type: PKPushType) {
    guard type == .voIP else { return }
    let hex = pushCredentials.token.map { String(format: "%02x", $0) }.joined()
    UserDefaults.standard.set(hex, forKey: tokenKey)
    emit(VoipEvent(name: "token", chatId: "", mode: "", token: hex))
  }

  func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
    UserDefaults.standard.removeObject(forKey: tokenKey)
  }

  func pushRegistry(
    _ registry: PKPushRegistry,
    didReceiveIncomingPushWith payload: PKPushPayload,
    for type: PKPushType,
    completion: @escaping () -> Void
  ) {
    guard type == .voIP else { completion(); return }
    let data = payload.dictionaryPayload
    let kind = data["type"] as? String ?? ""
    let chatId = data["chat_id"] as? String ?? ""
    let name = data["caller_name"] as? String ?? ""
    let mode = (data["mode"] as? String) == "video" ? "video" : "voice"

    if kind == "call.ended" {
      if let id = ringingId(for: chatId) {
        endRinging(id, reason: .remoteEnded)
        completion()
      } else {
        // Nothing is ringing, but the system wants a call for this push.
        reportThenEnd(name: name, chatId: chatId, mode: mode, completion: completion)
      }
      return
    }

    // The same call announced twice: keep the first, satisfy the system with a
    // call that ends at once.
    if ringingId(for: chatId) != nil || chatId.isEmpty {
      reportThenEnd(name: name, chatId: chatId, mode: mode, completion: completion)
      return
    }
    report(name: name, chatId: chatId, mode: mode, completion: completion)
  }

  // MARK: Reporting

  private func update(name: String, chatId: String, mode: String) -> CXCallUpdate {
    let update = CXCallUpdate()
    update.remoteHandle = CXHandle(type: .generic, value: chatId)
    update.localizedCallerName = name.isEmpty ? nil : name
    update.hasVideo = mode == "video"
    update.supportsHolding = false
    update.supportsGrouping = false
    update.supportsUngrouping = false
    update.supportsDTMF = false
    return update
  }

  private func report(name: String, chatId: String, mode: String, completion: @escaping () -> Void) {
    let id = UUID()
    provider.reportNewIncomingCall(with: id, update: update(name: name, chatId: chatId, mode: mode)) { [weak self] error in
      DispatchQueue.main.async {
        if error == nil {
          self?.calls[id] = Ringing(chatId: chatId, mode: mode, answered: false, timeout: nil)
          self?.armTimeout(id)
        }
        completion()
      }
    }
  }

  private func reportThenEnd(name: String, chatId: String, mode: String, completion: @escaping () -> Void) {
    let id = UUID()
    provider.reportNewIncomingCall(with: id, update: update(name: name, chatId: chatId, mode: mode)) { [weak self] _ in
      DispatchQueue.main.async {
        self?.provider.reportCall(with: id, endedAt: Date(), reason: .remoteEnded)
        completion()
      }
    }
  }

  private func armTimeout(_ id: UUID) {
    let work = DispatchWorkItem { [weak self] in
      guard let self = self, let call = self.calls[id], !call.answered else { return }
      self.endRinging(id, reason: .unanswered)
    }
    calls[id]?.timeout = work
    DispatchQueue.main.asyncAfter(deadline: .now() + ringSeconds, execute: work)
  }

  private func ringingId(for chatId: String) -> UUID? {
    calls.first(where: { $0.value.chatId == chatId && !$0.value.answered })?.key
  }

  private func endRinging(_ id: UUID, reason: CXCallEndedReason) {
    calls[id]?.timeout?.cancel()
    calls[id] = nil
    provider.reportCall(with: id, endedAt: Date(), reason: reason)
  }

  // MARK: Called from JavaScript

  /// Silence a call that is still ringing here: answered or ended elsewhere.
  func dismissRinging(chatId: String) {
    if let id = ringingId(for: chatId) { endRinging(id, reason: .answeredElsewhere) }
  }

  /// The call is over, whether or not it was answered here.
  func end(chatId: String) {
    for (id, call) in calls where call.chatId == chatId {
      endRinging(id, reason: .remoteEnded)
    }
  }

  // MARK: CXProviderDelegate

  func providerDidReset(_ provider: CXProvider) {
    let dropped = calls.values
    calls = [:]
    for call in dropped {
      call.timeout?.cancel()
      if call.answered { emit(VoipEvent(name: "hangup", chatId: call.chatId, mode: call.mode, token: "")) }
    }
  }

  func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
    guard var call = calls[action.callUUID] else { action.fail(); return }
    call.answered = true
    call.timeout?.cancel()
    calls[action.callUUID] = call
    // CallKit turns the audio on with the category in place when the answer is
    // fulfilled, so it is set before that.
    try? AVAudioSession.sharedInstance().setCategory(
      .playAndRecord,
      mode: call.mode == "video" ? .videoChat : .voiceChat,
      options: [.allowBluetooth, .allowBluetoothA2DP]
    )
    emit(VoipEvent(name: "answer", chatId: call.chatId, mode: call.mode, token: ""))
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
    if let call = calls[action.callUUID] {
      call.timeout?.cancel()
      calls[action.callUUID] = nil
      // Only the person gets here: a call the app ends is reported as ended,
      // not asked for. Refusing a ring is said to the server; hanging up an
      // answered call leaves it, or the microphone would stay on in a call the
      // system shows as over.
      let name = call.answered ? "hangup" : "decline"
      emit(VoipEvent(name: name, chatId: call.chatId, mode: call.mode, token: ""))
    }
    action.fulfill()
  }

  // The system owns the audio of a CallKit call and says when it is on. WebRTC
  // has to be told, which JavaScript does.
  func provider(_ provider: CXProvider, didActivate audioSession: AVAudioSession) {
    emit(VoipEvent(name: "audio_on", chatId: "", mode: "", token: ""))
  }

  func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) {
    emit(VoipEvent(name: "audio_off", chatId: "", mode: "", token: ""))
  }
}
