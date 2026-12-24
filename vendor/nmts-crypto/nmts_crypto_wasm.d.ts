/* tslint:disable */
/* eslint-disable */

/**
 * Incremental SHA-256 over a file's PLAINTEXT, for the content-hash envelope
 * (`docs/CRYPTO-FORMAT-NCF3.md` §3).
 *
 * WHY STREAMING: the one-shot `sha256` needs the whole file in memory at once. Uploads run
 * to many gigabytes and parts may be encrypted concurrently, so the hash is accumulated by
 * a separate sequential pass that never holds more than one slice. `update()` in order,
 * then `finalize()` exactly once. Call `free()` afterwards to release the wasm-side memory.
 *
 * Not key material: the digest is of plaintext the caller already holds. It is the SEALED
 * form (see `wrap::seal_content_hash`) that ever reaches the server.
 */
export class Sha256Hasher {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The 32-byte digest. Consumes the state — calling twice errors rather than returning
     * the digest of a silently restarted hasher.
     */
    finalize(): Uint8Array;
    /**
     * A fresh hasher with empty state.
     */
    constructor();
    /**
     * Absorb the next plaintext slice, in order. Any slice size.
     */
    update(data: Uint8Array): void;
}

/**
 * Streaming sequential NCF-3 decryptor with full anti-truncation/reorder verification
 * (the download path). Construct with the file DEK and the 72-byte stream header,
 * `push()` ciphertext in arbitrary slice sizes — each call returns decrypted plaintext
 * for any chunks that completed — then call `finish()` after the last byte: it enforces
 * every end-of-stream invariant (all chunks consumed, final chunk flagged, decoded total
 * equals `plaintext_len`, no trailing bytes). Call `free()` afterwards.
 */
export class StreamDecryptor {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Verifies the stream ended cleanly (end-of-stream invariants above). Errors on an
     * incomplete or oversized stream; idempotent after a successful call (mirrors Rust).
     */
    finish(): void;
    /**
     * `dek` must be 32 bytes; `header` the 72-byte NCF-3 stream header (parsed and
     * validated here — bad magic/version/chunk size error immediately).
     */
    constructor(dek: Uint8Array, header: Uint8Array);
    /**
     * Feeds ciphertext in. Returns decrypted plaintext for any chunks that completed
     * (possibly empty). Tampering, reordering, and truncation surface as errors here.
     */
    push(data: Uint8Array): Uint8Array;
}

/**
 * Streaming NCF-3 encryptor (misuse-resistant by construction): the random
 * `nonce_prefix` is generated INSIDE Rust and chunk indexes are managed internally, so a
 * JS-side bug can never cause nonce reuse or out-of-order sealing.
 *
 * Protocol (CRYPTO-FORMAT §3): construct with the file DEK and the total plaintext
 * length, emit `header()` (32 bytes) first, `push()` plaintext in arbitrary slice sizes —
 * each call returns any now-complete sealed NON-final chunks (possibly empty) — then call
 * `finish()` exactly once for the remaining sealed bytes including the final chunk.
 * `header || push outputs || finish output`, concatenated in order, is the complete
 * stream. Call `free()` afterwards to release the wasm-side memory.
 */
export class StreamEncryptor {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Total chunk count for this stream: `max(1, ceil(plaintext_len / chunk_size))`.
     */
    chunk_count(): number;
    /**
     * Flushes any buffered chunks plus the final chunk (sealed with `is_final = 0x01`).
     * Errors if fewer than `plaintext_len` bytes were pushed. A second call returns an
     * empty array (idempotent — mirrors the Rust engine's `finish`).
     */
    finish(): Uint8Array;
    /**
     * The 32 plaintext header bytes (magic/version/log2/plaintext_len/nonce_prefix).
     * Emit these first, before any chunk output. On a resume handle these are the SAME
     * bytes passed to `resumeFromHeader`.
     */
    header(): Uint8Array;
    /**
     * `dek` must be 32 bytes; `plaintext_len` a non-negative integer ≤ 2^53. Uses the
     * production constructor only: fresh random nonce prefix, chunk_size_log2 = 22
     * (4 MiB) — callers can never supply nonces or chunk sizes.
     *
     * `part_index` and `part_total` say WHERE this blob sits in the file (NCF-3 §4.1, defect
     * A4). They go into the header and therefore into every chunk's AAD, so a part that is
     * later served in another part's position fails authentication instead of decrypting into
     * the wrong place. A whole file in one blob is part 0 of 1.
     *
     * The pair is validated HERE rather than left to Rust's debug assertion: an impossible
     * placement panics inside the engine, and a panic across the wasm boundary aborts the
     * worker rather than raising something the caller can handle.
     */
    constructor(dek: Uint8Array, plaintext_len: number, part_index: number, part_total: number);
    /**
     * Feeds plaintext in. Returns the sealed bytes (`ciphertext||tag` each) of any chunks
     * that became complete — possibly empty. Errors if more than `plaintext_len` bytes
     * are pushed in total.
     */
    push(data: Uint8Array): Uint8Array;
    /**
     * ☠️ RESUME RE-DERIVATION ONLY. Reconstructs an encryptor from a PERSISTED 72-byte NCF-3
     * header so a cross-reload resume can re-derive a registered part's EXACT ciphertext.
     * Validates the header like the parser (magic/version/chunk_size_log2/plaintext_len) and
     * re-emits those same 32 header bytes; seeds the nonce prefix + chunk sizing from it and
     * starts at chunk index 0.
     *
     * The caller MUST NOT transmit any output unless its Walrus blobId bit-matches the
     * originally registered blobId — reusing `(DEK, nonce_prefix)` for DIFFERENT plaintext is
     * catastrophic. This is NEVER a fresh-upload path (use the constructor, random nonce).
     * See `ResumeEncryptor`'s safety note for the full rationale.
     */
    static resumeFromHeader(dek: Uint8Array, header: Uint8Array): StreamEncryptor;
}

/**
 * The display string for a set of 20 raw account-code bytes.
 */
export function account_code_display(code_bytes: Uint8Array): string;

/**
 * Generates a fresh 160-bit account code and returns its display string
 * (`XXXX-XXXX-…-XXXXC`). The bytes never leave the worker except as this one-time string.
 */
export function account_code_generate(): string;

/**
 * Parses+validates a user-entered account code (any spacing/case) OR its 15-word recovery
 * phrase, returning the 20 raw bytes. Errors if the check symbol or the phrase's
 * checksum fails. A phrase error's message starts with `phrase:` (`phrase:count:12` ·
 * `phrase:word:5` · `phrase:checksum`) so a screen can say which one.
 */
export function account_code_parse(input: string): Uint8Array;

/**
 * The 15-word recovery phrase for 20 raw account-code bytes, in `en` or `ko`.
 */
export function account_code_phrase(code_bytes: Uint8Array, lang: string): string;

/**
 * Unpadded base64url of arbitrary bytes. The textual `accountId` is
 * `b64_encode(account_id_16_bytes)`.
 */
export function b64_encode(data: Uint8Array): string;

/**
 * The ACCOUNT CODE of AI account number `index` (1-based) from the 32-byte `ai_account_root`
 * (NCF-3 §1.5), in the same display form `account_code_generate` returns.
 *
 * It takes the root rather than the parent's code for the same reason `wallet_seed_for` does:
 * the browser derives once at sign-in and keeps only the roots, so by the time somebody asks for
 * an AI account the account code is long gone from memory and re-running Argon2id would mean
 * asking them to type it again.
 *
 * The 20 bytes it returns are an ordinary account code — the child derives its own chain from
 * them, including its own AI-account root, so the tree carries on downward under one rule. The
 * expansion is one-way: a child's code reveals nothing about the parent's.
 *
 * Rejects `index` 0: AI accounts are numbered from 1, so that walking `1..=n` from the top code
 * reaches every code that can exist beneath it.
 */
export function derive_ai_account_code(ai_account_root: Uint8Array, index: number): string;

/**
 * Derives the 32-byte wrapping key for a passphrase-protected "remember this device" record.
 *
 * `salt` is 16 bytes the CALLER generated fresh for that record and stores beside the
 * ciphertext — a human-chosen passphrase must never share a salt with another user's (see
 * `kdf::derive_device_wrap_key`). Errors on a short passphrase or a wrong-length salt rather
 * than deriving something weak.
 *
 * The returned key is ordinary bytes: the browser imports it into WebCrypto to seal the record
 * and drops it. It is NOT an account key and reaches nothing an account key reaches.
 */
export function device_wrap_key(passphrase: Uint8Array, salt: Uint8Array): Uint8Array;

/**
 * Decrypts and authenticates an envelope (`nonce||ct||tag`) under `key`, checking `aad`.
 */
export function envelope_open(key: Uint8Array, aad: Uint8Array, envelope: Uint8Array): Uint8Array;

/**
 * Encrypts `plaintext` under `key` with a FRESH random 24-byte nonce (production path).
 */
export function envelope_seal(key: Uint8Array, aad: Uint8Array, plaintext: Uint8Array): Uint8Array;

/**
 * The secp256k1 private key (32 bytes, big-endian) of EVM wallet number `index` from the 32-byte
 * `wallet_root` (NCF-3 §1.9) — the key that pays for NMTS Heavy on Filecoin when a person pays
 * from their own EVM wallet.
 *
 * Like `wallet_seed_for`, this hands back key material. It is called in-process by the crypto
 * worker and by the command-line tool; no page-facing RPC returns it.
 *
 * The ADDRESS is deliberately not exported. Computing it needs the curve's point arithmetic,
 * which added 63 KB to a package every visitor downloads (measured 2026-09-24: 539,169 → 602,131
 * bytes; the key alone is 545,370) for a value no browser screen shows. The command-line tool and
 * the recovery tool compute the address themselves.
 */
export function evm_key_for(wallet_root: Uint8Array, index: number): Uint8Array;

/**
 * A fresh random 32-byte file DEK (WebCrypto-backed).
 */
export function generate_dek(): Uint8Array;

/**
 * Chunk count derived from a validated header: `max(1, ceil(plaintext_len/chunk_size))`.
 * Errors on a malformed header or a count beyond 2^53.
 */
export function header_chunk_count(header: Uint8Array): number;

/**
 * Chunk size in bytes from a validated header (`1 << chunk_size_log2`; 4 MiB in v1).
 * Errors on a malformed header. Always a power of two, hence exact as a JS number.
 */
export function header_chunk_size(header: Uint8Array): number;

/**
 * Where this part sits in its file, and how many parts the file has (NCF-3 §4.1).
 * Exposed so the download path can show and check placement without decrypting anything.
 */
export function header_part_index(header: Uint8Array): number;

export function header_part_total(header: Uint8Array): number;

/**
 * `plaintext_len` from a validated 32-byte header (u64 LE at offset 8). Errors on a
 * malformed header, or on a declared length beyond 2^53 (not a JS-safe integer).
 */
export function header_plaintext_len(header: Uint8Array): number;

/**
 * Derives the account keys from the 20 raw account-code bytes (NCF-3 §1).
 *
 * Returns one concatenated buffer (`KDF_DERIVE_LEN` = 352 bytes) the caller slices:
 * ```text
 *   0.. 16  account_id         public, the server's lookup key
 *  16.. 48  auth_secret        secret, sent to the server over TLS at login
 *  48.. 80  data_key           secret, wraps every file DEK and never leaves the worker
 *  80..112  file_list_key      secret, opens the sealed drive index and nothing else
 * 112..176  zero               held NCF-3's share KEM seed and auth secret until 2026-12-05
 * 176..208  wallet_root        secret, parent of every wallet, including the first
 * 208..256  zero               held NCF-3's 16-byte address and share signing seed until 2026-12-05
 * 256..288  ai_account_root    secret, parent of every AI-account code (§1.5)
 * 288..320  share_id_root      secret, parent of every share identity, 0 included (NCF-4 §5.1)
 * 320..352  share_address      public, code 0's 32-byte address (NCF-4 §5.2), what a user hands out first
 * ```
 * Every secret region above stays inside the crypto worker and never crosses the postMessage
 * boundary.
 *
 * The layout only grows at the tail, and retired regions are zeroed rather than closed up:
 * moving `wallet_root` or `share_id_root` would leave any reader with an older offset table
 * holding the wrong 32 bytes with nothing to tell it so, while a zeroed region read by such a
 * reader yields an address or key that matches nothing and fails loudly.
 *
 * `share_address` is included even though it is not an HKDF output: it is the fingerprint of
 * code 0's identity root (one composite key generation, no signature), and computing it here
 * means the browser never decides for itself which key an address belongs to.
 */
export function kdf_derive(code_bytes: Uint8Array): Uint8Array;

/**
 * A fresh 32-byte link secret `S`, drawn inside Rust from WebCrypto. One per link.
 */
export function link_generate_secret(): Uint8Array;

/**
 * Opens a link secret sealed by `link_seal_secret`, returning the 32-byte `S`.
 */
export function link_open_secret(data_key: Uint8Array, sealed: Uint8Array): Uint8Array;

/**
 * Seals a link secret under the uploader's dataKey: `E(dataKey, "nmts/v3/link-secret", S)`,
 * 104 bytes. Stored beside the link so the uploader can copy the same link again later.
 */
export function link_seal_secret(data_key: Uint8Array, link_secret: Uint8Array): Uint8Array;

/**
 * Opens a link's wrapped DEK with the secret from the fragment, returning the 32-byte DEK.
 */
export function link_unwrap_dek(link_secret: Uint8Array, wrapped: Uint8Array): Uint8Array;

/**
 * Wraps a file DEK under a link secret: `E(S, "nmts/v3/link-wrap", DEK)`, 104 bytes. The server
 * stores the result beside the link's token.
 */
export function link_wrap_dek(link_secret: Uint8Array, dek: Uint8Array): Uint8Array;

/**
 * The 16-byte LOCATOR an NMT Account's 32-byte key for NMTS yields (NCF-3 §1.7). Throws for any other length.
 */
export function nmt_account_locator(secret: Uint8Array): Uint8Array;

/**
 * The 20 NMTS-key bytes inside an NMT Account's slot. One refusal for another account's key or altered bytes.
 */
export function nmt_account_open(secret: Uint8Array, slot: Uint8Array): Uint8Array;

/**
 * The 62-byte SLOT holding `nmts_key` under an NMT Account's key: kind `0x03`, a fresh nonce from WebCrypto.
 */
export function nmt_account_seal(secret: Uint8Array, nmts_key: Uint8Array): Uint8Array;

/**
 * The 16-byte LOCATOR a wallet signature yields — the name the server files this opener's slot
 * under, and the name a sign-in asks for it back by (NCF-3 §1.7).
 *
 * Accepts flag `0x00` Ed25519 (97 bytes), `0x01` secp256k1 and `0x02` secp256r1 (98). Refuses
 * `0x03` multisig, `0x05` zkLogin, `0x06` passkey, any other flag, and an accepted flag at the
 * wrong length — each with its own message, because the caller has to tell a person which one it
 * was and what to do instead.
 *
 * It does NOT verify the signature. Checking it against the address in the message is the
 * caller's step, with the Sui library.
 */
export function opener_locator(serialized_signature: Uint8Array): Uint8Array;

/**
 * The EXACT bytes a Sui wallet is asked to sign to open an NMTS account (NCF-3 §1.7). LF endings,
 * no trailing newline, ASCII.
 *
 * Built HERE rather than in JavaScript, and that is why this export exists at all: the browser,
 * the command line and the recovery tool must ask for the same bytes, and one character of drift
 * between them is a slot that no longer opens. One implementation, one message.
 *
 * Throws when `address` is not `0x` + 64 LOWERCASE hex, when `account` is 0, or when `app` is not
 * 1–64 characters of `a-z0-9.-` starting and ending alphanumeric — and never repairs any of them,
 * because all three are inside the bytes a person reads in the wallet popup.
 */
export function opener_message(address: string, account: number, app?: string | null): Uint8Array;

/**
 * The 20 NMTS-KEY bytes inside `slot`, opened with this wallet's signature (NCF-3 §1.7).
 *
 * Throws with a named reason for a slot of the wrong length or an unknown version, and with one
 * indistinguishable "this signature does not open this slot" for a different wallet, a different
 * message or altered bytes — telling those three apart would tell somebody holding a fetched slot
 * whether their guess was getting warmer.
 *
 * What comes back IS the account. The caller hands it straight to the sign-in path and drops
 * it; it is never sent anywhere and never logged.
 */
export function opener_open(serialized_signature: Uint8Array, slot: Uint8Array): Uint8Array;

/**
 * The 62-byte SLOT holding `nmts_key` (the account's 20 key bytes) under this wallet's signature
 * (NCF-3 §1.7): `version(1) || kind(1) || nonce(24) || XChaCha20-Poly1305(20 + 16)`.
 *
 * The nonce is drawn here from the browser's WebCrypto; there is no caller-nonce path in this
 * build. The result is what goes to the server, and the server can do nothing with it.
 */
export function opener_seal(serialized_signature: Uint8Array, nmts_key: Uint8Array): Uint8Array;

/**
 * The 16-byte LOCATOR a passkey's 32-byte PRF result yields — what a passkey sign-in asks the
 * server for (NCF-3 §1.7). Throws for a result of any other length.
 */
export function passkey_locator(prf: Uint8Array): Uint8Array;

/**
 * The 20 NMTS-key bytes inside a passkey's slot. One indistinguishable refusal for a different
 * passkey or altered bytes, for the reason `opener_open` gives.
 */
export function passkey_open(prf: Uint8Array, slot: Uint8Array): Uint8Array;

/**
 * The PRF salt every NMTS passkey is asked about (NCF-3 §1.7): SHA-256 of
 * `nmts/v3/passkey-prf/1`. The page passes these 32 bytes as WebAuthn `prf.eval.first`.
 */
export function passkey_prf_salt(): Uint8Array;

/**
 * The 62-byte SLOT holding `nmts_key` under a passkey's PRF result — kind `0x02`, a fresh nonce
 * from WebCrypto, the same layout as a wallet's slot.
 */
export function passkey_seal(prf: Uint8Array, nmts_key: Uint8Array): Uint8Array;

/**
 * The name this account's recovery manifest is stored under inside a quilt (NCF-3 §2.5).
 *
 * Public, and deliberately not secret-looking: it is a v4-shaped UUID exactly like the random
 * per-item identifiers beside it in the same quilt. What it buys is that a recovery holding only
 * an account code can compute the one name to ask a public aggregator for — no NMTS server, no
 * saved file, no prior knowledge of the account's data.
 *
 * Takes `dataKey` rather than the account code because that key already lives in the worker; the
 * code does not, and moving it here to hash it would put it somewhere it has no reason to be.
 */
export function recovery_patch_name(data_key: Uint8Array): string;

/**
 * SHA-256 using the same `sha2` implementation as the Rust engine.
 */
export function sha256(data: Uint8Array): Uint8Array;

/**
 * The 32-byte address of identity `index` from its 32-byte signing seed (two key generations, no signature).
 */
export function share_address_at(share_sig_seed: Uint8Array, index: number): Uint8Array;

/**
 * The display form of a 32-byte share address (`kdf_derive` bytes 320..352): nine groups,
 * `XXXXXX-XXXXXX-…-XXXXC`, Crockford Base32 with a trailing check symbol.
 */
export function share_address_display(share_address: Uint8Array): string;

/**
 * The 32-byte address a published identity fingerprints to, after parsing the whole bundle: an identity whose
 * self-signature fails, whose version is unknown or whose keys are malformed has no address and throws.
 */
export function share_address_of(recipient_public: Uint8Array): Uint8Array;

/**
 * Parses a user-entered share address (any spacing or case) back to its 32 bytes, verifying the
 * check symbol. A typo fails here, in the browser, before any lookup reaches the server.
 */
export function share_address_parse(input: string): Uint8Array;

/**
 * The sender address an envelope claims, so the caller knows whose identity to fetch. A claim until the unwrap
 * succeeds: the address is bound into the wrapping key.
 */
export function share_claimed_sender(envelope: Uint8Array): Uint8Array;

/**
 * The 96 secret bytes of share identity `index` (any number, 0 included) from the 32-byte `share_id_root`.
 */
export function share_id_seeds(share_id_root: Uint8Array, index: number): Uint8Array;

/**
 * The 38,781-byte public share identity `index`. Makes the two-family signature (a third of a second natively, more
 * in a browser), so callers build it once per number and keep it. Deterministic in every byte: a second device
 * builds the same bundle, which lets the server hold one per code first-writer-wins.
 */
export function share_public_key_at(share_id_seeds: Uint8Array, index: number): Uint8Array;

/**
 * Open an envelope as our identity `index`; `sender_public` is the identity the server gave for the envelope's
 * claimed sender. Every failure (someone else's envelope, a wrong number, a forged sender, a rewritten row) is the
 * same refusal. Returns the 32-byte DEK.
 */
export function share_unwrap_dek_as(own_seeds: Uint8Array, index: number, sender_public: Uint8Array, envelope: Uint8Array, item_id: string, name_share_ct: Uint8Array, content_hash_share_ct: Uint8Array): Uint8Array;

/**
 * Wrap a file DEK for one recipient, sending as our identity `sender_index`.
 *
 * `recipient_public` came from the server and `recipient_address` from the person the sender means: the bundle is
 * refused unless its root fingerprints to that address and its self-signature verifies (NCF-4 §5.2). The last three
 * arguments are the row the envelope will be stored in, hashed into the wrapping key (§5.3), so this runs after the
 * name and digest are sealed. Fresh randomness per call. Returns the 1,801-byte envelope.
 */
export function share_wrap_dek_as(sender_seeds: Uint8Array, sender_index: number, recipient_public: Uint8Array, recipient_address: Uint8Array, dek: Uint8Array, item_id: string, name_share_ct: Uint8Array, content_hash_share_ct: Uint8Array): Uint8Array;

/**
 * Decrypts a whole NCF-3 stream under the file DEK, verifying framing/anti-tamper.
 */
export function stream_decrypt_all(dek: Uint8Array, stream: Uint8Array): Uint8Array;

/**
 * Decrypts ONE chunk for random access (ranged reads), independent of any stream state.
 *
 * `header` is the 72-byte stream header; `chunk_index` the zero-based chunk index (non-negative
 * integer); `ciphertext` must be EXACTLY that chunk's bytes — chunk `i` starts at stream
 * offset `72 + i·(chunk_size+16)` and is `chunk_plaintext_len(i) + 16` bytes. `is_final`
 * is derived from the header INSIDE Rust, so callers cannot mis-authenticate finality;
 * a wrongly sized or out-of-range slice is rejected.
 *
 * `expected_part_index` / `expected_part_total` are WHERE THE CALLER BELIEVES IT IS READING
 * (§4.1, defect A4) and are required, not optional. A ranged reader receives the header and the
 * chunk in the SAME response, so the AAD it authenticates against is self-consistent whichever
 * part the server actually served — and every part of a file is sealed under one DEK, so the
 * wrong part opens cleanly with a valid tag. A whole file in one blob is `0, 1`. Take these from
 * the position the byte range was computed FROM; reading them back out of `header` compares a
 * value with itself and restores the hole.
 */
export function stream_decrypt_chunk(dek: Uint8Array, header: Uint8Array, expected_part_index: number, expected_part_total: number, chunk_index: number, ciphertext: Uint8Array): Uint8Array;

/**
 * Encrypts `plaintext` into a whole NCF-3 stream under `dek` (production: random nonce prefix).
 */
export function stream_encrypt_all(dek: Uint8Array, plaintext: Uint8Array): Uint8Array;

/**
 * Checks that a multi-part file's headers are the complete set, in order, of one file
 * (NCF-3 §4.1, defect A4). `headers` is the parts' headers CONCATENATED in the order they
 * will be decrypted — `part_total × 72` bytes.
 *
 * Order is the whole point: the check is "the i-th header says part i", not "every index
 * appears once". Sorting the parts by their own claimed index before calling this would make
 * it pass on any permutation, which is exactly the attack it exists to catch. Pass them in
 * the order the download will actually consume, straight from the server's list.
 */
export function verify_part_set(headers: Uint8Array): void;

/**
 * `SHA-256(normalize(input))` — the voucher redemption hash for arbitrary user input.
 */
export function voucher_hash_from_input(input: string): Uint8Array;

/**
 * Derives the Ed25519 seed for wallet number `index` from the 32-byte `wallet_root`.
 *
 * EVERY wallet comes from here, including wallet 0. NCF-2 gave the first wallet its own
 * derivation off the account PRK because it already existed on chain and could not move; NCF-3
 * deletes that exception, so there is one rule and no index this function refuses.
 */
export function wallet_seed_for(wallet_root: Uint8Array, index: number): Uint8Array;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_sha256hasher_free: (a: number, b: number) => void;
    readonly __wbg_streamdecryptor_free: (a: number, b: number) => void;
    readonly __wbg_streamencryptor_free: (a: number, b: number) => void;
    readonly b64_encode: (a: number, b: number) => [number, number];
    readonly derive_ai_account_code: (a: number, b: number, c: number) => [number, number, number, number];
    readonly device_wrap_key: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly envelope_open: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly envelope_seal: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly generate_dek: () => [number, number];
    readonly header_chunk_count: (a: number, b: number) => [number, number, number];
    readonly header_chunk_size: (a: number, b: number) => [number, number, number];
    readonly header_part_index: (a: number, b: number) => [number, number, number];
    readonly header_part_total: (a: number, b: number) => [number, number, number];
    readonly header_plaintext_len: (a: number, b: number) => [number, number, number];
    readonly kdf_derive: (a: number, b: number) => [number, number, number, number];
    readonly recovery_patch_name: (a: number, b: number) => [number, number, number, number];
    readonly sha256: (a: number, b: number) => [number, number];
    readonly sha256hasher_finalize: (a: number) => [number, number, number, number];
    readonly sha256hasher_new: () => number;
    readonly sha256hasher_update: (a: number, b: number, c: number) => [number, number];
    readonly share_address_display: (a: number, b: number) => [number, number, number, number];
    readonly share_address_parse: (a: number, b: number) => [number, number, number, number];
    readonly stream_decrypt_all: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly stream_decrypt_chunk: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => [number, number, number, number];
    readonly stream_encrypt_all: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly streamdecryptor_finish: (a: number) => [number, number];
    readonly streamdecryptor_new: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly streamdecryptor_push: (a: number, b: number, c: number) => [number, number, number, number];
    readonly streamencryptor_chunk_count: (a: number) => number;
    readonly streamencryptor_finish: (a: number) => [number, number, number, number];
    readonly streamencryptor_header: (a: number) => [number, number];
    readonly streamencryptor_new: (a: number, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly streamencryptor_push: (a: number, b: number, c: number) => [number, number, number, number];
    readonly streamencryptor_resumeFromHeader: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly verify_part_set: (a: number, b: number) => [number, number];
    readonly account_code_display: (a: number, b: number) => [number, number, number, number];
    readonly account_code_generate: () => [number, number];
    readonly account_code_parse: (a: number, b: number) => [number, number, number, number];
    readonly account_code_phrase: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly link_generate_secret: () => [number, number];
    readonly link_open_secret: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly link_seal_secret: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly link_unwrap_dek: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly link_wrap_dek: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly share_address_at: (a: number, b: number, c: number) => [number, number, number, number];
    readonly share_address_of: (a: number, b: number) => [number, number, number, number];
    readonly share_claimed_sender: (a: number, b: number) => [number, number, number, number];
    readonly share_id_seeds: (a: number, b: number, c: number) => [number, number, number, number];
    readonly share_public_key_at: (a: number, b: number, c: number) => [number, number, number, number];
    readonly share_unwrap_dek_as: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number) => [number, number, number, number];
    readonly share_wrap_dek_as: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number) => [number, number, number, number];
    readonly voucher_hash_from_input: (a: number, b: number) => [number, number];
    readonly evm_key_for: (a: number, b: number, c: number) => [number, number, number, number];
    readonly wallet_seed_for: (a: number, b: number, c: number) => [number, number, number, number];
    readonly nmt_account_locator: (a: number, b: number) => [number, number, number, number];
    readonly nmt_account_open: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly nmt_account_seal: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly opener_locator: (a: number, b: number) => [number, number, number, number];
    readonly opener_message: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly opener_open: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly opener_seal: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly passkey_locator: (a: number, b: number) => [number, number, number, number];
    readonly passkey_open: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly passkey_prf_salt: () => [number, number];
    readonly passkey_seal: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
