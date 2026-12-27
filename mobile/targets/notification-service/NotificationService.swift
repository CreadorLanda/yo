import Foundation
import Security
import UserNotifications

/// Puts the text of an encrypted message in its notification (#477).
///
/// The server cannot read a message, so the push carries the ciphertext and a
/// generic "New message". This extension runs before the notification is shown,
/// even with the app closed, and swaps in the real text when it can open it
/// with the keys the app copied into the shared keychain group
/// (`data/push-keys.ts`; the names must match `data/push-keys-policy.ts`).
///
/// Anything it cannot do — no key, a locked chat, a muted chat, an attachment
/// it cannot describe — leaves the notification exactly as the server sent it.
final class NotificationService: UNNotificationServiceExtension {
  private var handler: ((UNNotificationContent) -> Void)?
  private var best: UNMutableNotificationContent?

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    handler = contentHandler
    best = request.content.mutableCopy() as? UNMutableNotificationContent
    guard let best else {
      contentHandler(request.content)
      return
    }
    if let text = MessageText.open(request.content.userInfo) {
      best.body = text
    }
    contentHandler(best)
  }

  /// Out of time: deliver what there is rather than nothing.
  override func serviceExtensionTimeWillExpire() {
    if let handler, let best { handler(best) }
  }
}

enum Shared {
  /// expo-secure-store adds the suffix to the service it is given.
  static let service = "yo.push:no-auth"
  static let group = "YVNU4SKRUT.app.yo.messenger.push"

  /// One item of the copy the app keeps; nil when absent or unreadable.
  static func read(_ key: String) -> String? {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: Data(key.utf8),
      kSecAttrAccessGroup as String: group,
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]
    var item: CFTypeRef?
    guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
      let data = item as? Data
    else { return nil }
    return String(data: data, encoding: .utf8)
  }

  static func exists(_ key: String) -> Bool { read(key) != nil }
}

enum MessageText {
  private static let maxLength = 140

  /// The text to show, or nil to leave the notification alone.
  static func open(_ userInfo: [AnyHashable: Any]) -> String? {
    let data = payload(userInfo)
    guard data["type"] as? String == "message.new",
      data["encrypted"] as? String == "1",
      data["muted"] as? String != "1",
      let chatId = data["chat_id"] as? String,
      let content = data["content"] as? String
    else { return nil }

    // A locked chat shows no words, as on Android.
    if Shared.exists("pk.lock.\(chatId)") { return nil }

    guard let plain = decrypt(content, chatId: chatId, senderId: data["sender_id"] as? String)
    else { return nil }
    return describe(plain)
  }

  /// Expo puts the data object under `body`, as an object or as JSON text.
  private static func payload(_ userInfo: [AnyHashable: Any]) -> [String: Any] {
    if let dict = userInfo["body"] as? [String: Any] { return dict }
    if let text = userInfo["body"] as? String,
      let obj = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any]
    {
      return obj
    }
    var flat: [String: Any] = [:]
    for (k, v) in userInfo { if let key = k as? String { flat[key] = v } }
    return flat
  }

  private static func decrypt(_ content: String, chatId: String, senderId: String?) -> String? {
    if content.hasPrefix("soc1g.") {
      let parts = content.dropFirst("soc1g.".count).split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false)
      guard parts.count == 2, let header = json(parts[0]),
        let sender = header["s"] as? String, let epoch = header["e"] as? Int, let n = header["n"] as? Int,
        let item = Shared.read("pk.g.\(chatId).\(sender).\(epoch)"),
        let key = field(item, "k"), let root = base64url(Substring(key)), let body = base64url(parts[1])
      else { return nil }
      return open(body, root: root, n: UInt32(n))
    }
    if content.hasPrefix("soc1.") {
      let parts = content.dropFirst("soc1.".count).split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false)
      guard parts.count == 2, let header = json(parts[0]), let n = header["n"] as? Int,
        let sender = senderId, let item = Shared.read("pk.dm.\(sender)"),
        let roots = rootList(item), let body = base64url(parts[1])
      else { return nil }
      let version = header["v"] as? Int ?? 1
      let ik = header["ik"] as? String
      // The current root first, then those it replaced, as the app does.
      for root in roots {
        if let text = openDirect(body, root: root, n: n, version: version, senderIdentity: ik) { return text }
      }
    }
    return nil
  }

  /// A direct body by its envelope version, as `openDirect` in the app's
  /// primitives does. v2 (#676): a 24-byte nonce, then the box, under a key
  /// bound to the sender's identity. v1: the old shared key and counter nonce.
  private static func openDirect(
    _ body: [UInt8], root: [UInt8], n: Int, version: Int, senderIdentity: String?
  ) -> String? {
    guard n >= 0, n <= Int(UInt32.max) else { return nil }
    switch version {
    case 2:
      guard let ik = senderIdentity, !ik.isEmpty, body.count >= 24 + 16 else { return nil }
      let nonce = Array(body[0..<24])
      let box = Array(body[24...])
      guard let bytes = Secretbox.open(box, nonce: nonce, key: Secretbox.directMessageKey(root: root, senderIdentity: ik, n: n))
      else { return nil }
      return String(bytes: bytes, encoding: .utf8)
    case 1:
      return open(body, root: root, n: UInt32(n))
    default:
      return nil
    }
  }

  private static func open(_ body: [UInt8], root: [UInt8], n: UInt32) -> String? {
    guard let bytes = Secretbox.open(body, nonce: Secretbox.nonce(n: n), key: Secretbox.messageKey(root: root, n: n))
    else { return nil }
    return String(bytes: bytes, encoding: .utf8)
  }

  /// What the notification says for decrypted text: the words, or a line for
  /// anything that is not words, never raw JSON.
  private static func describe(_ text: String) -> String? {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty { return nil }
    // Somebody asks whether a conversation they imported is ours too (#771).
    if trimmed.hasPrefix("{\"kind\":\"import_request\"") {
      return importRequestLine(group: trimmed.contains("\"group\":true"))
    }
    if trimmed.hasPrefix("{") { return attachmentLine() }
    if trimmed.count > maxLength { return String(trimmed.prefix(maxLength - 1)) + "…" }
    return trimmed
  }

  private static func attachmentLine() -> String {
    let lang = Locale.preferredLanguages.first ?? "en"
    return lang.hasPrefix("pt") ? "Enviou um anexo" : "Sent an attachment"
  }

  private static func importRequestLine(group: Bool) -> String {
    let lang = Locale.preferredLanguages.first ?? "en"
    if group {
      return lang.hasPrefix("pt")
        ? "Pede a um admin autorização para importar uma conversa" : "Asks an admin to authorise importing a conversation"
    }
    return lang.hasPrefix("pt") ? "Pede a confirmação de uma conversa importada" : "Asks to confirm an imported conversation"
  }

  // MARK: parsing

  private static func json(_ part: Substring) -> [String: Any]? {
    guard let bytes = base64url(part) else { return nil }
    return try? JSONSerialization.jsonObject(with: Data(bytes)) as? [String: Any]
  }

  private static func field(_ item: String, _ name: String) -> String? {
    (try? JSONSerialization.jsonObject(with: Data(item.utf8)) as? [String: Any])?[name] as? String
  }

  private static func rootList(_ item: String) -> [[UInt8]]? {
    guard let obj = try? JSONSerialization.jsonObject(with: Data(item.utf8)) as? [String: Any],
      let list = obj["r"] as? [String]
    else { return nil }
    let roots = list.compactMap { base64url(Substring($0)) }
    return roots.isEmpty ? nil : roots
  }

  private static func base64url(_ s: Substring) -> [UInt8]? {
    var b64 = s.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while b64.count % 4 != 0 { b64.append("=") }
    guard let data = Data(base64Encoded: b64) else { return nil }
    return [UInt8](data)
  }
}
