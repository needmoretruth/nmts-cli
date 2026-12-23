// The API key's own shape, for the two programs that make one: the browser and `nmts` (copied there by
// `deploy/gen-cli-shared.mjs`).
//
// A key is made on the device that asks for it. The server is sent its public id, the digest it will
//    judge the key by, and a copy of the whole string sealed under the account's data key, so the
//    person can see the key again later. It is not sent the key.
//
// No crypto here: each program brings its own random bytes, SHA-256 and envelope.

/** Envelope AAD of the sealed copy (NCF-3 §2.2). Its own separator, so nothing else sealed under the
 *  data key can be handed back in a key's place. */
export const AAD_API_KEY = "nmts/v3/api-key";
/** How every agent key starts (`api/src/domain/api_key.rs`); the server refuses one that starts otherwise. */
export const API_KEY_PREFIX = "nmts_ak1_";
export const API_KEY_ID_BYTES = 9;
export const API_KEY_SECRET_BYTES = 32;
/** 9 + 12 + 1 + 43. */
export const API_KEY_LEN = 65;

/** What the issuing doors take as `made`. */
export interface MadeApiKeyWire {
  key_id: string;
  /** base64url of SHA-256 over the 43 characters of the secret half. */
  secret_hash: string;
  /** base64url of `E(dataKey, "nmts/v3/api-key", key)`. */
  sealed: string;
}

/** The key's two halves in text, and the whole string. */
export function apiKeyText(id: string, secret: string): string {
  return `${API_KEY_PREFIX}${id}_${secret}`;
}

/** Whether an opened copy is the key that was asked for: the server chooses which bytes to hand back. */
export function isApiKeyOf(key: string, keyId: string): boolean {
  return key.length === API_KEY_LEN && key.startsWith(`${API_KEY_PREFIX}${keyId}_`);
}
