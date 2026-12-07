// The numbered public codes one NMTS key derives (NCF-4 §5.1).
//
// Every number is the same key's. Every code, 0 included, is expanded from the 32-byte
//    `shareIdRoot` slice of the key's derivation. Nothing is stored: the same key gives the same code at
//    the same number on any machine, which is why a revoked code's shares still open here.
//
// A share names no recipient number. The received listing says which code the server filed a share
//    under, and a handover file does not say at all, so `openShareAnyCode` tries the numbers it is
//    given in order. A wrong number fails exactly as any other refusal does, so trying several
//    weakens nothing.
//
// The key's derivation is the slow step — seconds, on purpose — and every number grows from its
//   output. So anything that touches more than one number goes through ONE ring (`shareKeyRing`),
//   which runs it once; `shareKeysAt` runs it for a single number.

import { DERIVED, type CryptoGlue } from "./crypto.ts";
import { NmtsError } from "./errors.ts";
import { shareKeysFromRoot, unwrapWith, type ShareKeys, type ShareSealed } from "./share.ts";

/** The largest number a code may carry — the server keeps it in a signed 32-bit column. */
export const CODE_INDEX_MAX = 2 ** 31 - 2;

/** A code number as a caller wrote it. Refused, never rounded: a neighbouring code is a different one. */
export function requireCodeIndex(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0 || value > CODE_INDEX_MAX) {
    throw new NmtsError(`A public code's number is a whole number from 0 to ${CODE_INDEX_MAX}.`, { exitCode: 2 });
  }
  return value;
}

/** Run `body` with this key's `shareIdRoot`, wiped after. */
function withShareIdRoot<T>(crypt: CryptoGlue, code: string, body: (root: Uint8Array) => T): T {
  const derived = crypt.kdf_derive(crypt.account_code_parse(code));
  const root = derived.slice(DERIVED.shareIdRoot[0], DERIVED.shareIdRoot[1]);
  derived.fill(0);
  try {
    return body(root);
  } finally {
    root.fill(0);
  }
}

/**
 * Everything sharing needs for public code number `index` — the same shape `shareKeysOf` answers
 * for 0. The caller wipes it.
 */
export function shareKeysAt(crypt: CryptoGlue, code: string, index: number): ShareKeys {
  requireCodeIndex(index);
  return withShareIdRoot(crypt, code, (root) => shareKeysFromRoot(crypt, root, index));
}

/** The keys of several codes of one NMTS key. */
export interface ShareKeyRing {
  /** The keys at `index`, made on first use and kept. Not to be wiped by the caller. */
  at(index: number): ShareKeys;
  /** Wipes every key made and the root they grew from. */
  wipe(): void;
}

/**
 * The keys of several codes, from ONE run of the key's derivation, on first use. What stays between
 * uses is the keys made so far and the 32-byte root they grow from — never the rest of the
 * derivation. `wipe()` wipes all of it.
 */
export function shareKeyRing(crypt: CryptoGlue, code: string): ShareKeyRing {
  const held = new Map<number, ShareKeys>();
  let root: Uint8Array | null = null;
  const rootOf = (): Uint8Array => {
    if (root !== null) return root;
    const derived = crypt.kdf_derive(crypt.account_code_parse(code));
    try {
      const made = derived.slice(DERIVED.shareIdRoot[0], DERIVED.shareIdRoot[1]);
      root = made;
      return made;
    } finally {
      derived.fill(0);
    }
  };
  return {
    at(index: number): ShareKeys {
      requireCodeIndex(index);
      const from = rootOf();
      const had = held.get(index);
      if (had !== undefined) return had;
      const made = shareKeysFromRoot(crypt, from, index);
      held.set(index, made);
      return made;
    },
    wipe(): void {
      for (const keys of held.values()) keys.wipe();
      held.clear();
      root?.fill(0);
      root = null;
    },
  };
}

/**
 * Open one envelope with whichever of `indices` it was sealed to, trying them in the order given.
 *
 * One refusal for every failure. Which number was tried and how it failed is not something to
 *    report: a wrong code, a tampered envelope and a sender who is not who it claims all fail the
 *    same way, and saying which would be telling somebody holding the file more than the file says.
 */
export function openShareAnyCode(
  crypt: CryptoGlue,
  code: string,
  indices: readonly number[],
  sealed: ShareSealed,
): { dek: Uint8Array; index: number } {
  const ring = shareKeyRing(crypt, code);
  try {
    return openShareWithRing(crypt, ring, indices, sealed);
  } finally {
    ring.wipe();
  }
}

/** `openShareAnyCode` with a ring the caller holds, and wipes. */
export function openShareWithRing(
  crypt: CryptoGlue,
  ring: ShareKeyRing,
  indices: readonly number[],
  sealed: ShareSealed,
): { dek: Uint8Array; index: number } {
  for (const index of indices) {
    try {
      return { dek: unwrapWith(crypt, ring.at(index), sealed), index };
    } catch {
      // The next number, or the one refusal below.
    }
  }
  throw new NmtsError("It did not open with any of this account's public codes.", {
    exitCode: 1,
    nextStep: "Nothing was opened. The sender can seal it again to a public code this account holds.",
  });
}
