import type { CryptoGlue } from "./crypto-surface.ts";
export type { CryptoGlue, StreamOpener, StreamSealer } from "./crypto-surface.ts";
/**
 * The associated-data strings of NCF-3, for the envelopes this tool opens.
 *
 * Frozen (NCF-3 §2.2). They are the separator between one purpose and another: the file list
 *    cannot be opened as a delegation, and neither can be opened as a file. Copied here rather
 *    than imported because this package does not import the browser tree — the conformance
 *    vectors are what arbitrate, and they are in the crypto repository.
 */
export declare const AAD: {
    readonly fileList: "nmts/v3/file-list";
    /** Wraps a file's own key under the account's data key (NCF-3 §3). */
    readonly dekWrap: "nmts/v3/dek-wrap";
    /**
     * Wraps the SHA-256 of a file's whole plaintext (NCF-3 §2.2).
     *
     * Sealed rather than stored bare because a plaintext content hash identifies the FILE: it is
     * matchable against public hash sets, and it is equal across two accounts holding the same file.
     */
    readonly contentHash: "nmts/v3/content-hash";
    /**
     * Seals a shared file's name and size FOR THE RECIPIENT, under the file's own key (NCF-3 §5.4).
     *
     * A different separator from the account's own file list on purpose: the recipient holds the
     *   file key and nothing else, so the name has to travel under that key rather than under an
     *   account data key they do not have.
     */
    readonly shareName: "nmts/v3/share-name";
    /** Seals the shared file's plaintext digest for the recipient, under the same file key. */
    readonly shareContentHash: "nmts/v3/share-content-hash";
    /** Seals a handover file's list of stored pieces under the file's own key (NCF-3 §5.6), so a file
     *  that is intercepted does not even say where the ciphertext is. */
    readonly handoverParts: "nmts/v3/handover-parts";
    /** Seals the RECOVERY LIST — where every file's bytes are (NRM §1). The old spelling of the
     *  artefact's name is frozen INTO the separator: every list ever sealed is bound to these bytes. */
    readonly recoveryMap: "nmts/v3/recovery-map";
};
/**
 * Byte ranges inside `kdf_derive`'s output.
 *
 * These are a CONTRACT WITH A FROZEN FORMAT (NCF-3 §1), not a convenience. They are written
 *    here as ranges rather than magic numbers at call sites so a reader can check them against the
 *    format document in one place — and so a future version bump changes one table.
 */
export declare const DERIVED: {
    readonly accountId: readonly [0, 16];
    readonly authSecret: readonly [16, 48];
    readonly dataKey: readonly [48, 80];
    readonly fileListKey: readonly [80, 112];
    /**
     * The root every one of this account's wallets is derived from.
     *
     * It is an HKDF PRK, not key material to extract again. `wallet_seed_for` expands from it
     *   directly; a re-implementation that ran a second Extract over these bytes would produce
     *   plausible-looking seeds for a different set of addresses.
     */
    readonly walletRoot: readonly [176, 208];
    /**
     * The root every one of this account's AI-account NMTS KEYS is expanded from (NCF-3 §1.5).
     *
     * Appended at the TAIL on 2026-09-06, for the reason every addition is: filing it anywhere
     *   else would have shifted frozen offsets. Like `walletRoot` it is an HKDF PRK, expanded from
     *   directly — and what it expands to is 20 bytes that ARE an NMTS key, not a seed.
     */
    readonly aiAccountRoot: readonly [256, 288];
    /**
     * The parent of every sharing identity, 0 included (NCF-4 §5.1). Appended at the TAIL on 2026-09-23.
     */
    readonly shareIdRoot: readonly [288, 320];
    /**
     * Code 0's address, all 32 bytes (NCF-4 §5.2), public. At the tail since 2026-12-05: it was 16
     * bytes at 208 until the address became the whole hash. 112..176 and 208..256 are zero, the
     * retired NCF-3 share seeds.
     */
    readonly shareAddress: readonly [320, 352];
};
/**
 * The engine, loaded once by whichever host this program registered.
 *
 * Every derivation in the package goes through this one call, so a program that has not registered
 * a host is told so here rather than somewhere deeper, where the message would be about a missing
 * function instead of a missing entry point.
 */
export declare function loadCrypto(): Promise<CryptoGlue>;
/** Run `use` with this account's dataKey, and wipe it however `use` ends. */
export declare function withDataKey<T>(crypt: CryptoGlue, code: string, use: (dataKey: Uint8Array) => Promise<T>): Promise<T>;
