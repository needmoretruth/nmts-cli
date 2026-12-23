/** Envelope AAD of the sealed copy (NCF-3 §2.2). Its own separator, so nothing else sealed under the
 *  data key can be handed back in a key's place. */
export declare const AAD_API_KEY = "nmts/v3/api-key";
/** How every agent key starts (`api/src/domain/api_key.rs`); the server refuses one that starts otherwise. */
export declare const API_KEY_PREFIX = "nmts_ak1_";
export declare const API_KEY_ID_BYTES = 9;
export declare const API_KEY_SECRET_BYTES = 32;
/** 9 + 12 + 1 + 43. */
export declare const API_KEY_LEN = 65;
/** What the issuing doors take as `made`. */
export interface MadeApiKeyWire {
    key_id: string;
    /** base64url of SHA-256 over the 43 characters of the secret half. */
    secret_hash: string;
    /** base64url of `E(dataKey, "nmts/v3/api-key", key)`. */
    sealed: string;
}
/** The key's two halves in text, and the whole string. */
export declare function apiKeyText(id: string, secret: string): string;
/** Whether an opened copy is the key that was asked for: the server chooses which bytes to hand back. */
export declare function isApiKeyOf(key: string, keyId: string): boolean;
