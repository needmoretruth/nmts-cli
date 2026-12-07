// What the NMTS crypto engine must provide, declared once so a missing piece is named at load
// time rather than deep inside a derivation.
//
// Split out of `crypto.ts` rather than rewritten. Every line below was in that file and is
//    unchanged; it moved because that file crossed the length gate, and this is where the seam
//    already was: this half is the ENGINE'S SURFACE — the shape the WebAssembly must have — and
//    what is left there is finding it on disk and loading it. Nothing here reaches the filesystem
//    and nothing here derives anything.
//
// No type assertion, and that is the reason this is a runtime check and not only a type. A
//    dynamically imported module is `unknown`; an `as` would turn a renamed export into
//    "undefined is not a function" halfway through deriving somebody's keys.

/**
 * One part's OPENING session, held open by the engine.
 *
 * `push()` the sealed bytes in any slice sizes, in order; each call returns the plaintext of
 * whatever chunks that completed, which is usually nothing and then one whole chunk. `finish()`
 * after the last byte checks every end-of-stream invariant the format has — that all chunks were
 * consumed, that the final one was flagged final, that the total matches the length in the header,
 * that nothing trails.
 *
 * `finish()` is not optional and is not a formality. Tampering with a chunk is caught by
 *    `push()`, but a stream cut short is only caught here: every chunk that arrived authenticates
 *    perfectly and the file is simply missing its end. A caller that skipped this would accept a
 *    truncated part as a whole one.
 *
 * `free()` is not housekeeping. The engine holds the file key for as long as the session is
 *    open, so every path out — including a failed read — has to reach it.
 */
export interface StreamOpener {
  /** Feed sealed bytes. Returns the plaintext of any chunks that completed, possibly empty. */
  push(data: Uint8Array): Uint8Array;
  /** Check the stream ended as the format requires. Throws when it did not. */
  finish(): void;
  /** Release the engine-side memory, and the key with it. */
  free(): void;
}

/**
 * One part's sealing session, held open by the engine.
 *
 * `header()`, then every `push()` output in order, then `finish()`, concatenated, IS the part's
 * complete NCF-3 stream. Nothing is buffered on this side.
 *
 * `free()` is not housekeeping. The engine holds the file key for as long as the session is
 *    open, so a caller that abandons one leaves key material live in the engine's memory for the
 *    rest of the process. Every path out of a sealing loop — including a failed read — has to
 *    reach it.
 */
export interface StreamSealer {
  /** The stream header. Goes out first, before any chunk. */
  header(): Uint8Array;
  /** Feed plaintext. Returns whatever complete chunks that made, which may be nothing. */
  push(data: Uint8Array): Uint8Array;
  /** The buffered remainder plus the end mark. Refuses if fewer bytes were pushed than declared. */
  finish(): Uint8Array;
  /** Release the engine-side memory, and the key with it. */
  free(): void;
}

/** The slice of the engine this tool uses. Every name here is checked at load time. */
export interface CryptoGlue {
  /** A brand-new NMTS key, display form. The only copy there will be — `registration.ts`. */
  account_code_generate(): string;
  /** Text form to the 20 raw bytes. Throws when the check symbol does not match. */
  account_code_parse(input: string): Uint8Array;
  /** The grouped, human-readable spelling of a code. */
  account_code_display(codeBytes: Uint8Array): string;
  /** The same code as its 15-word recovery phrase (BIP-39), `en` or `ko`. */
  account_code_phrase(codeBytes: Uint8Array, lang: string): string;
  /** The full derivation output. Offsets are named in DERIVED below. */
  kdf_derive(codeBytes: Uint8Array): Uint8Array;
  /**
   * The NMTS KEY of this account's AI account number `index` (1-based), from the 32-byte
   * `aiAccountRoot` slice of the derivation (NCF-3 §1.5).
   *
   * It is a key, not a seed, and the same root and index always give the same one back — which
   *    is why a place that was erased can be re-derived rather than lost, and why nothing has to
   *    store what it returns. Wipe the root after calling: it is the parent of every one of them.
   */
  derive_ai_account_code(aiAccountRoot: Uint8Array, index: number): string;
  /** Display form — the grouped PUBLIC CODE a person reads, copies and types. */
  share_address_display(address: Uint8Array): string;
  /**
   * The typed form back to the 16 raw bytes. Throws when the check symbol does not match.
   *
   * A typo fails here, not as a server lookup. Sending a mistyped address to the recipient
   *    lookup would ask the server a question about somebody who may exist, and the answer — or
   *    the refusal — is not ours to collect.
   */
  share_address_parse(input: string): Uint8Array;
  /** The address an identity bundle fingerprints to. Used to check what a server handed back. */
  share_address_of(recipientPublic: Uint8Array): Uint8Array;
  /** Which account an envelope CLAIMS to be from. A claim until the unwrap succeeds. */
  share_claimed_sender(envelope: Uint8Array): Uint8Array;
  /**
   * The three secrets of sharing identity `index` (any number, 0 included), from the 32-byte `shareIdRoot` slice of
   * the derivation (NCF-4 §5.1): `kem(32) || auth(32) || sig(32)`.
   */
  share_id_seeds(shareIdRoot: Uint8Array, index: number): Uint8Array;
  /**
   * Identity `index`'s 38,781-byte published bundle. Deterministic, signatures included, so the same NMTS key
   * produces the same bytes on every machine: the server keeps the first one it is given.
   */
  share_public_key_at(shareIdSeeds: Uint8Array, index: number): Uint8Array;
  /** Identity `index`'s 32-byte public code, from its signing seed alone. */
  share_address_at(shareSigSeed: Uint8Array, index: number): Uint8Array;
  /**
   * Wrap a file's key to one recipient, sending as identity `senderIndex`.
   *
   * The address is an argument because the identity is not trusted: the bundle must fingerprint to the address that
   *    was asked for and verify its own signature before anything is encrypted to it (NCF-4 §5.2).
   * The last three arguments must be the bytes actually sent. They are hashed into the wrapping key.
   */
  share_wrap_dek_as(
    senderSeeds: Uint8Array,
    senderIndex: number,
    recipientPublic: Uint8Array,
    recipientAddress: Uint8Array,
    dek: Uint8Array,
    itemId: string,
    nameShareCt: Uint8Array,
    contentHashShareCt: Uint8Array,
  ): Uint8Array;
  /**
   * Open an envelope as identity `index`. Opening it is the authentication: a bundle that is not the real sender's
   * cannot produce a key that opens it, and the wrong number fails exactly like anybody else's envelope.
   */
  share_unwrap_dek_as(
    ownSeeds: Uint8Array,
    index: number,
    senderPublic: Uint8Array,
    envelope: Uint8Array,
    itemId: string,
    nameShareCt: Uint8Array,
    contentHashShareCt: Uint8Array,
  ): Uint8Array;
  /**
   * Open one NCF-3 envelope: key, the associated data it was sealed with, the envelope bytes.
   *
   * The associated data is not decoration. An envelope sealed for one purpose cannot be opened
   *    as another, so passing the wrong string here does not silently produce wrong plaintext —
   *    it throws. That is why the strings live in one table (`AAD`) rather than at call sites.
   */
  envelope_open(key: Uint8Array, aad: Uint8Array, envelope: Uint8Array): Uint8Array;
  /**
   * Decrypt one whole NCF-3 stream — header, every chunk, and the end-of-stream check.
   *
   * It holds the whole part open in memory as well as sealed, which is why the download path
   *   stopped using it: a file is delivered as it is decrypted now, through `StreamDecryptor`
   *   below. This stays because the conformance tests seal a part and open it again in one line,
   *   and reading that test is how a person checks the streaming path against the simple one.
   */
  stream_decrypt_all(dek: Uint8Array, stream: Uint8Array): Uint8Array;
  /**
   * A fresh random 32-byte file key.
   *
   * The randomness is the engine's, not this file's. Node has its own generator, and reaching
   *    for it here would put a second source of file keys in the world -- one this package's
   *    conformance vectors say nothing about. One generator, inside the engine, for both the
   *    browser and this tool.
   */
  generate_dek(): Uint8Array;
  /**
   * Seal one NCF-3 envelope: key, the associated data to bind it to, the plaintext.
   *
   * The inverse of `envelope_open`, and the same warning applies to the associated data -- an
   * envelope sealed under the wrong string is not openable as the thing it was meant to be.
   */
  envelope_seal(key: Uint8Array, aad: Uint8Array, plaintext: Uint8Array): Uint8Array;
  /**
   * Encrypt one whole part into a complete NCF-3 stream -- header, chunks and the end mark.
   *
   * It holds the whole part in memory, open and sealed, exactly as `stream_decrypt_all` does.
   *   That is what bounds the size this tool will upload in one piece; `put` refuses a larger file
   *   rather than discovering the limit as an out-of-memory crash halfway through.
   *
   * A fresh call per part. The nonce prefix is allocated inside, and the format requires it to
   *   differ per stream. Re-sealing different bytes under a header that was already used is the
   *   one catastrophic mistake available here, so there is no entry point that accepts a header.
   */
  stream_encrypt_all(dek: Uint8Array, plaintext: Uint8Array): Uint8Array;
  /**
   * Seal ONE part of a file, feeding the plaintext in as it is read.
   *
   * This is what lets a file be larger than memory. `stream_encrypt_all` above needs the whole
   *    part open and sealed at once; this holds one chunk at a time, so the caller can read a
   *    file in slices and never have more than a chunk of it live.
   *
   * A fresh session per part, always. The nonce prefix is allocated inside the engine and the
   *    format requires it to differ per stream. There is deliberately no entry point here that
   *    accepts a header: re-sealing DIFFERENT bytes under a header that was already used repeats
   *    a (key, nonce) pair, which is the one mistake in this format that loses the file's secrecy
   *    outright rather than making it unreadable.
   *
   * `partIndex` and `partTotal` say where this stream sits in the file. They go into the header
   * and therefore into every chunk's associated data, so a part later served in another part's
   * position fails authentication instead of decrypting into the wrong place. A whole file in one
   * stream is part 0 of 1.
   */
  StreamEncryptor: new (
    dek: Uint8Array,
    plaintextLen: number,
    partIndex: number,
    partTotal: number,
  ) => StreamSealer;
  /**
   * OPEN one part of a file, handing back its plaintext as the bytes arrive.
   *
   * This is what lets a file come back on a machine smaller than the file. The mirror of
   *    `StreamEncryptor`, and the download path's only decryptor: `stream_decrypt_all` needs the
   *    whole part open at once, so the size a file could be uploaded at and the size it could be
   *    read back at had drifted apart.
   *
   * `header` is the first 72 bytes of the stored stream and is parsed and checked here — a wrong
   * magic, an unknown version or an impossible chunk size fails at construction, before any
   * ciphertext is fed in.
   */
  StreamDecryptor: new (dek: Uint8Array, header: Uint8Array) => StreamOpener;
  /**
   * The EXACT bytes a Sui wallet signs to open an account (NCF-3 §1.7).
   *
   * Built in the engine, never in TypeScript. The browser, this tool and the recovery tool must
   *    ask one wallet for one message: a character of drift between them is a different wrapping
   *    key, a different locator, and a slot that no longer opens. It throws for an address that is
   *    not `0x` and 64 LOWERCASE hex, for an account number below 1, and for an app label outside
   *    `a-z0-9.-` — and repairs none of them, because all three are inside what a person signs.
   */
  opener_message(address: string, account: number, app?: string): Uint8Array;
  /**
   * A serialized wallet signature to the 16-byte LOCATOR the server files that opener's slot under.
   *
   * These three take the signature and none of them returns it, or the wrapping key it expands
   *    to. Whoever holds either holds the account, so the boundary is shaped so that they cannot
   *    come back across it — a locator, a sealed slot and an opened NMTS key are what may travel.
   */
  opener_locator(serializedSignature: Uint8Array): Uint8Array;
  /** A signature and the account's 20 key bytes to the 62-byte slot the server stores. Fresh nonce. */
  opener_seal(serializedSignature: Uint8Array, nmtsKey: Uint8Array): Uint8Array;
  /**
   * A signature and a 62-byte slot to the 20 NMTS-key bytes inside it.
   *
   * It throws by name for a wrong length or an unknown version, and with ONE indistinguishable
   *   message for a different wallet, a different message or altered bytes — telling those three
   *   apart would tell somebody holding a fetched slot whether their guess was getting warmer.
   */
  opener_open(serializedSignature: Uint8Array, slot: Uint8Array): Uint8Array;
  /**
   * The Ed25519 seed of wallet `index`, from the 32-byte wallet root (NCF-3 §1).
   *
   * Every wallet comes from here, including wallet 0. There is no separate rule for the first
   *    one and no index this refuses. A tool that derived wallet 0 some other way would produce a
   *    different address from the browser and the recovery tool for the same NMTS key — which
   *    would look like the account's money had vanished.
   */
  wallet_seed_for(walletRoot: Uint8Array, index: number): Uint8Array;
  /**
   * The secp256k1 private key (32 bytes) of EVM wallet `index`, from the same wallet root
   * (NCF-3 §1.9) — the key that pays Filecoin itself for NMTS Heavy on the self-paid path.
   *
   * Key material, like `wallet_seed_for`. The address is computed from it on this side
   *    (`heavy-evm.ts`); the key is wiped by whoever asked for it.
   */
  evm_key_for(walletRoot: Uint8Array, index: number): Uint8Array;
  /** A fresh 32-byte public-link secret `S` (NCF-3 §5.8), drawn inside the engine. */
  link_generate_secret(): Uint8Array;
  /** `E(S, "nmts/v3/link-wrap", DEK)`, 104 bytes. */
  link_wrap_dek(linkSecret: Uint8Array, dek: Uint8Array): Uint8Array;
  /** The file key back from a link's wrapped key; throws when `S` or the envelope was changed. */
  link_unwrap_dek(linkSecret: Uint8Array, wrapped: Uint8Array): Uint8Array;
  /** `E(dataKey, "nmts/v3/link-secret", S)` — the owner's copy, so the link can be printed again. */
  link_seal_secret(dataKey: Uint8Array, linkSecret: Uint8Array): Uint8Array;
  /** `S` back from the owner's copy. */
  link_open_secret(dataKey: Uint8Array, sealed: Uint8Array): Uint8Array;
  /** The name the recovery list's patch takes inside a quilt (NCF-3 §2.5), from the data key. */
  recovery_patch_name(dataKey: Uint8Array): string;
}

const REQUIRED: readonly (keyof CryptoGlue)[] = [
  "account_code_generate",
  "account_code_parse",
  "account_code_display",
  "account_code_phrase",
  "kdf_derive",
  "share_address_display",
  "share_address_parse",
  "share_address_of",
  "share_claimed_sender",
  "envelope_open",
  "stream_decrypt_all",
  "generate_dek",
  "envelope_seal",
  "stream_encrypt_all",
  "StreamEncryptor",
  "StreamDecryptor",
  // The opener surface (NCF-3 §1.7). Required rather than optional: a build of the engine without
  // it cannot sign anybody in with a wallet, and "this function is missing" said at load time is a
  // different day's problem from `undefined is not a function` inside somebody's sign-in.
  "opener_message",
  "opener_locator",
  "opener_seal",
  "opener_open",
  "wallet_seed_for",
  // The AI-account derivation (NCF-3 §1.5). Required rather than optional for the reason the
  // opener surface is: a build of the engine without it cannot make an AI account at all, and
  // "this function is missing" said at load time is a different day's problem from
  // `undefined is not a function` in the middle of deriving somebody's second account.
  "derive_ai_account_code",
  // Sharing identities (NCF-4 §5). Required for the same reason: an engine without them cannot make, show or open
  // with any public code.
  "share_id_seeds", "share_public_key_at", "share_address_at", "share_wrap_dek_as", "share_unwrap_dek_as",
  // The EVM wallets (NCF-3 §1.9), required for the same reason: `put --tier heavy --pay evm` and
  // `heavy wallet` cannot run on a build without it.
  "evm_key_for",
  // Public links (NCF-3 §5.8): `link make`, `link list` and `link open` cannot run without them.
  "link_generate_secret", "link_wrap_dek", "link_unwrap_dek", "link_seal_secret", "link_open_secret",
  // The recovery patch's name: a wallet upload cannot carry the recovery list without it.
  "recovery_patch_name",
];

export function isCryptoGlue(value: unknown): value is CryptoGlue {
  return missingExports(value).length === 0;
}

/** Which of the required functions this object does not have. Empty means it is the engine. */
export function missingExports(value: unknown): (keyof CryptoGlue)[] {
  if (typeof value !== "object" || value === null) return [...REQUIRED];
  return REQUIRED.filter((name) => {
    if (!(name in value)) return true;
    const member: unknown = Reflect.get(value, name);
    return typeof member !== "function";
  });
}

/**
 * Where the engine is.
 *
 * Two layouts are real: inside the published package the vendored engine sits beside the code, and
 * inside this repository it lives in web/vendor where the browser build also reads it. Looking in
 * both is what lets the same source run from a checkout and from an install.
 */
