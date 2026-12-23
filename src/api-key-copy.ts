// An API key made on this machine, and the sealed copy that lets it be shown again (`nmts key new`,
// `nmts create --pass`, `nmts key show`).
//
// The server is sent the key's public id, the digest it judges the key by and a copy sealed under
//    the account's data key. It is not sent the key, and it cannot open the copy: the data key comes
//    from the NMTS key, which stays here.
//
// A server from before the copy existed ignores `made`, makes the key itself and answers with the
//    string. `issuedKey` takes that answer as it is: the key works, and there is no copy to show later.

import { createHash, randomBytes } from "node:crypto";

import { fromBase64Url, fromUtf8, toBase64Url, utf8 } from "./bytes.ts";
import { loadCrypto, withDataKey } from "./crypto.ts";
import { NmtsError } from "./errors.ts";
import { isRecord } from "./guards.ts";
import {
  AAD_API_KEY,
  API_KEY_ID_BYTES,
  API_KEY_SECRET_BYTES,
  apiKeyText,
  isApiKeyOf,
  type MadeApiKeyWire,
} from "./shared/lib/account/api-key-copy.ts";

export interface MadeApiKey {
  key: string;
  /** What goes in the request as `made`. */
  made: MadeApiKeyWire;
}

/** Draw a key and seal its copy under this account's data key. */
export async function makeApiKey(code: string): Promise<MadeApiKey> {
  const crypt = await loadCrypto();
  const id = toBase64Url(randomBytes(API_KEY_ID_BYTES));
  const secret = toBase64Url(randomBytes(API_KEY_SECRET_BYTES));
  const key = apiKeyText(id, secret);
  const sealed = await withDataKey(crypt, code, async (dataKey) =>
    toBase64Url(crypt.envelope_seal(dataKey, utf8(AAD_API_KEY), utf8(key))),
  );
  return {
    key,
    made: { key_id: id, secret_hash: toBase64Url(createHash("sha256").update(secret, "ascii").digest()), sealed },
  };
}

/** The key the server's answer is about, and whether it can be shown again. */
export function issuedKey(answer: unknown, mine: MadeApiKey): { key: string; keptCopy: boolean } | null {
  if (!isRecord(answer)) return null;
  if (answer["key_id"] === mine.made.key_id) return { key: mine.key, keptCopy: true };
  const theirs = answer["key"];
  return typeof theirs === "string" && theirs !== "" ? { key: theirs, keptCopy: false } : null;
}

/** Open the copy the server handed back for `keyId`. */
export async function openApiKeyCopy(code: string, keyId: string, sealed: string): Promise<string> {
  const crypt = await loadCrypto();
  const key = await withDataKey(crypt, code, async (dataKey) => {
    try {
      return fromUtf8(crypt.envelope_open(dataKey, utf8(AAD_API_KEY), fromBase64Url(sealed)));
    } catch {
      return "";
    }
  });
  if (!isApiKeyOf(key, keyId)) {
    throw new NmtsError(`What the server kept for key ${keyId} is not that key.`, {
      exitCode: 1,
      nextStep: "Do not use anything it sent. Revoke this key and make another.",
    });
  }
  return key;
}
