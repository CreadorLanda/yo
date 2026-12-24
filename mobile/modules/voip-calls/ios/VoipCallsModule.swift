import ExpoModulesCore
import UIKit

/// Lets the app delegate create the call center when the process starts, so a
/// VoIP push that wakes a killed app has somewhere to go.
public class VoipCallsAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    VoipCallCenter.shared.start()
    return true
  }
}

public final class VoipCallsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VoipCalls")

    Events("onVoipEvent")

    OnCreate {
      VoipCallCenter.shared.start()
    }

    // Events are sent only while JavaScript listens: an event sent before that
    // is lost, so it waits in the call center and is handed over here.
    OnStartObserving {
      VoipCallCenter.shared.sink = { [weak self] event in
        self?.sendEvent("onVoipEvent", event.dictionary)
      }
    }

    OnStopObserving {
      VoipCallCenter.shared.sink = nil
    }

    Function("getVoipToken") { () -> String? in VoipCallCenter.shared.token }

    // Events that happened before JavaScript was listening: a call answered
    // from the lock screen of a phone whose app was not running.
    Function("takePendingEvents") { () -> [[String: Any]] in VoipCallCenter.shared.takePending() }

    // The call center lives on the main queue: CallKit and PushKit call it there.
    Function("dismissRinging") { (chatId: String) in
      DispatchQueue.main.async { VoipCallCenter.shared.dismissRinging(chatId: chatId) }
    }

    Function("endCall") { (chatId: String) in
      DispatchQueue.main.async { VoipCallCenter.shared.end(chatId: chatId) }
    }
  }
}
