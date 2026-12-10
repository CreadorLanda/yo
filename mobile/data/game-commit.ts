import nacl from 'tweetnacl';

/**
 * Commitment for "Verdade ou mentira".
 *
 * The author of a round commits to which statement is the lie before anyone
 * votes: the statements event carries hash(round:lieIndex:nonce), the reveal
 * event carries lieIndex + nonce, and every device recomputes the hash.
 *
 * This keeps the lie out of the other players' UI and out of casual
 * inspection of the (E2EE) event stream. It does NOT stop a modified client
 * from cheating: the author's own device knows the lie, and a patched client
 * could pick a different lie after seeing the votes if it also brute-forces
 * a colliding nonce. Good enough for a party game, not for stakes.
 *
 * Same for `skip`: the engine accepts it from the author at any point of the
 * voting phase (the UI only offers it when the secret was lost), so a modified
 * client could use it to take the round's points from guessers who got it
 * right. Accepted for a party game; the game can always be ended and restarted.
 *
 * The hash is tweetnacl's SHA-512 (truncated to 256 bits), a vetted implementation the app already
 * ships for its encryption. It is synchronous, which the replay needs: it is a
 * pure function of the event list that runs in render and in unit tests, and
 * every device must derive the same state in one pass (expo-crypto's digest is
 * async and would add loading states and ordering races for no gain).
 */

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Hex of the first 256 bits of the SHA-512 of a UTF-8 string. Truncating a
 * SHA-512 keeps its strength at 256 bits and gives the 64 hex characters the
 * event shape (and the server's check) already expect.
 */
export function sha512Hex(input: string): string {
  return toHex(nacl.hash(new TextEncoder().encode(input)).slice(0, 32));
}

/** The commitment the author publishes with the statements. */
export function lieCommitment(round: number, lieIndex: number, nonce: string): string {
  return sha512Hex(`${round}:${lieIndex}:${nonce}`);
}
