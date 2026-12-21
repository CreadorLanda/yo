import CryptoKit
import Foundation

/// NaCl `crypto_secretbox_open` (XSalsa20-Poly1305), which is what `tweetnacl`
/// does in the app. Kept line for line with the reference that was checked
/// against tweetnacl output; see the notes in the pull request.
enum Secretbox {
  private static let sigma: [UInt32] = [0x6170_7865, 0x3320_646e, 0x7962_2d32, 0x6b20_6574]

  private static func le32(_ b: [UInt8], _ i: Int) -> UInt32 {
    UInt32(b[i]) | UInt32(b[i + 1]) << 8 | UInt32(b[i + 2]) << 16 | UInt32(b[i + 3]) << 24
  }

  private static func rotl(_ v: UInt32, _ c: UInt32) -> UInt32 { (v << c) | (v >> (32 - c)) }

  private static func rounds(_ x: inout [UInt32]) {
    for _ in 0..<10 {
      x[4] ^= rotl(x[0] &+ x[12], 7); x[8] ^= rotl(x[4] &+ x[0], 9)
      x[12] ^= rotl(x[8] &+ x[4], 13); x[0] ^= rotl(x[12] &+ x[8], 18)
      x[9] ^= rotl(x[5] &+ x[1], 7); x[13] ^= rotl(x[9] &+ x[5], 9)
      x[1] ^= rotl(x[13] &+ x[9], 13); x[5] ^= rotl(x[1] &+ x[13], 18)
      x[14] ^= rotl(x[10] &+ x[6], 7); x[2] ^= rotl(x[14] &+ x[10], 9)
      x[6] ^= rotl(x[2] &+ x[14], 13); x[10] ^= rotl(x[6] &+ x[2], 18)
      x[3] ^= rotl(x[15] &+ x[11], 7); x[7] ^= rotl(x[3] &+ x[15], 9)
      x[11] ^= rotl(x[7] &+ x[3], 13); x[15] ^= rotl(x[11] &+ x[7], 18)
      x[1] ^= rotl(x[0] &+ x[3], 7); x[2] ^= rotl(x[1] &+ x[0], 9)
      x[3] ^= rotl(x[2] &+ x[1], 13); x[0] ^= rotl(x[3] &+ x[2], 18)
      x[6] ^= rotl(x[5] &+ x[4], 7); x[7] ^= rotl(x[6] &+ x[5], 9)
      x[4] ^= rotl(x[7] &+ x[6], 13); x[5] ^= rotl(x[4] &+ x[7], 18)
      x[11] ^= rotl(x[10] &+ x[9], 7); x[8] ^= rotl(x[11] &+ x[10], 9)
      x[9] ^= rotl(x[8] &+ x[11], 13); x[10] ^= rotl(x[9] &+ x[8], 18)
      x[12] ^= rotl(x[15] &+ x[14], 7); x[13] ^= rotl(x[12] &+ x[15], 9)
      x[14] ^= rotl(x[13] &+ x[12], 13); x[15] ^= rotl(x[14] &+ x[13], 18)
    }
  }

  private static func hsalsa20(_ key: [UInt8], _ n16: [UInt8]) -> [UInt8] {
    var x: [UInt32] = [
      sigma[0], le32(key, 0), le32(key, 4), le32(key, 8), le32(key, 12), sigma[1],
      le32(n16, 0), le32(n16, 4), le32(n16, 8), le32(n16, 12), sigma[2],
      le32(key, 16), le32(key, 20), le32(key, 24), le32(key, 28), sigma[3],
    ]
    rounds(&x)
    var out: [UInt8] = []
    for w in [x[0], x[5], x[10], x[15], x[6], x[7], x[8], x[9]] {
      out.append(contentsOf: [UInt8(w & 0xff), UInt8((w >> 8) & 0xff), UInt8((w >> 16) & 0xff), UInt8(w >> 24)])
    }
    return out
  }

  private static func salsaBlock(_ key: [UInt8], _ n8: [UInt8], _ counter: UInt64) -> [UInt8] {
    let input: [UInt32] = [
      sigma[0], le32(key, 0), le32(key, 4), le32(key, 8), le32(key, 12), sigma[1],
      le32(n8, 0), le32(n8, 4), UInt32(counter & 0xffff_ffff), UInt32(counter >> 32), sigma[2],
      le32(key, 16), le32(key, 20), le32(key, 24), le32(key, 28), sigma[3],
    ]
    var x = input
    rounds(&x)
    var out: [UInt8] = []
    for i in 0..<16 {
      let w = x[i] &+ input[i]
      out.append(contentsOf: [UInt8(w & 0xff), UInt8((w >> 8) & 0xff), UInt8((w >> 16) & 0xff), UInt8(w >> 24)])
    }
    return out
  }

  private static func xsalsaStream(_ key: [UInt8], _ nonce: [UInt8], _ length: Int) -> [UInt8] {
    let sub = hsalsa20(key, Array(nonce[0..<16]))
    let tail = Array(nonce[16..<24])
    var out: [UInt8] = []
    var counter: UInt64 = 0
    while out.count < length {
      out.append(contentsOf: salsaBlock(sub, tail, counter))
      counter += 1
    }
    return Array(out[0..<length])
  }

  private static func poly1305(_ key: [UInt8], _ msg: [UInt8]) -> [UInt8] {
    let m26: UInt64 = 0x3ff_ffff
    let r0 = UInt64(le32(key, 0)) & 0x3ff_ffff
    let r1 = (UInt64(le32(key, 3)) >> 2) & 0x3ff_ff03
    let r2 = (UInt64(le32(key, 6)) >> 4) & 0x3ff_c0ff
    let r3 = (UInt64(le32(key, 9)) >> 6) & 0x3f0_3fff
    let r4 = (UInt64(le32(key, 12)) >> 8) & 0x00f_ffff
    let s1 = r1 * 5, s2 = r2 * 5, s3 = r3 * 5, s4 = r4 * 5
    var h0: UInt64 = 0, h1: UInt64 = 0, h2: UInt64 = 0, h3: UInt64 = 0, h4: UInt64 = 0
    var pos = 0
    while pos < msg.count {
      var chunk = Array(msg[pos..<min(pos + 16, msg.count)])
      var hibit: UInt64 = 1 << 24
      if chunk.count < 16 {
        chunk.append(1)
        chunk.append(contentsOf: [UInt8](repeating: 0, count: 16 - chunk.count))
        hibit = 0
      }
      h0 += UInt64(le32(chunk, 0)) & m26
      h1 += (UInt64(le32(chunk, 3)) >> 2) & m26
      h2 += (UInt64(le32(chunk, 6)) >> 4) & m26
      h3 += (UInt64(le32(chunk, 9)) >> 6) & m26
      h4 += (UInt64(le32(chunk, 12)) >> 8) | hibit
      var d0 = h0 * r0 + h1 * s4 + h2 * s3 + h3 * s2 + h4 * s1
      var d1 = h0 * r1 + h1 * r0 + h2 * s4 + h3 * s3 + h4 * s2
      var d2 = h0 * r2 + h1 * r1 + h2 * r0 + h3 * s4 + h4 * s3
      var d3 = h0 * r3 + h1 * r2 + h2 * r1 + h3 * r0 + h4 * s4
      var d4 = h0 * r4 + h1 * r3 + h2 * r2 + h3 * r1 + h4 * r0
      var c = d0 >> 26; h0 = d0 & m26
      d1 += c; c = d1 >> 26; h1 = d1 & m26
      d2 += c; c = d2 >> 26; h2 = d2 & m26
      d3 += c; c = d3 >> 26; h3 = d3 & m26
      d4 += c; c = d4 >> 26; h4 = d4 & m26
      h0 += c * 5; c = h0 >> 26; h0 &= m26
      h1 += c
      pos += 16
    }
    var c = h1 >> 26; h1 &= m26
    h2 += c; c = h2 >> 26; h2 &= m26
    h3 += c; c = h3 >> 26; h3 &= m26
    h4 += c; c = h4 >> 26; h4 &= m26
    h0 += c * 5; c = h0 >> 26; h0 &= m26
    h1 += c
    var g0 = h0 + 5; c = g0 >> 26; g0 &= m26
    var g1 = h1 + c; c = g1 >> 26; g1 &= m26
    var g2 = h2 + c; c = g2 >> 26; g2 &= m26
    var g3 = h3 + c; c = g3 >> 26; g3 &= m26
    let g4 = Int64(h4 + c) - Int64(1 << 26)
    if g4 >= 0 {  // h >= p: use h - p
      h0 = g0; h1 = g1; h2 = g2; h3 = g3; h4 = UInt64(g4) & m26
    }
    let f0 = (h0 | (h1 << 26)) & 0xffff_ffff
    let f1 = ((h1 >> 6) | (h2 << 20)) & 0xffff_ffff
    let f2 = ((h2 >> 12) | (h3 << 14)) & 0xffff_ffff
    let f3 = ((h3 >> 18) | (h4 << 8)) & 0xffff_ffff
    var f = f0 + UInt64(le32(key, 16)); let t0 = f & 0xffff_ffff
    f = f1 + UInt64(le32(key, 20)) + (f >> 32); let t1 = f & 0xffff_ffff
    f = f2 + UInt64(le32(key, 24)) + (f >> 32); let t2 = f & 0xffff_ffff
    f = f3 + UInt64(le32(key, 28)) + (f >> 32); let t3 = f & 0xffff_ffff
    var out: [UInt8] = []
    for t in [t0, t1, t2, t3] {
      out.append(contentsOf: [UInt8(t & 0xff), UInt8((t >> 8) & 0xff), UInt8((t >> 16) & 0xff), UInt8((t >> 24) & 0xff)])
    }
    return out
  }

  /// Opens `box` (16-byte tag, then ciphertext); nil if it does not verify.
  static func open(_ box: [UInt8], nonce: [UInt8], key: [UInt8]) -> [UInt8]? {
    guard box.count >= 16, nonce.count == 24, key.count == 32 else { return nil }
    let tag = Array(box[0..<16])
    let ct = Array(box[16...])
    let stream = xsalsaStream(key, nonce, 32 + ct.count)
    let expect = poly1305(Array(stream[0..<32]), ct)
    var diff: UInt8 = 0
    for i in 0..<16 { diff |= expect[i] ^ tag[i] }
    guard diff == 0 else { return nil }
    return (0..<ct.count).map { ct[$0] ^ stream[32 + $0] }
  }

  /// The app's per-message key: the first 32 bytes of SHA-512(root + "msg-<n>").
  static func messageKey(root: [UInt8], n: UInt32) -> [UInt8] {
    Array(SHA512.hash(data: root + Array("msg-\(n)".utf8)).prefix(32))
  }

  /// The app's direct-chat key for one sender (#676): the first 32 bytes of
  /// SHA-512(root + "zwo-dm-v2|<sender identity>|<n>").
  static func directMessageKey(root: [UInt8], senderIdentity: String, n: Int) -> [UInt8] {
    Array(SHA512.hash(data: root + Array("zwo-dm-v2|\(senderIdentity)|\(n)".utf8)).prefix(32))
  }

  /// The app's nonce for message `n`: n big endian, "SOCI", zeros.
  static func nonce(n: UInt32) -> [UInt8] {
    var out = [UInt8](repeating: 0, count: 24)
    out[0] = UInt8(n >> 24); out[1] = UInt8((n >> 16) & 0xff); out[2] = UInt8((n >> 8) & 0xff); out[3] = UInt8(n & 0xff)
    out[4] = 0x53; out[5] = 0x4f; out[6] = 0x43; out[7] = 0x49
    return out
  }
}
