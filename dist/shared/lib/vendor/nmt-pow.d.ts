/** What a server hands out: the challenge text, zero bits per sub-puzzle, sub-puzzles. */
export interface Work {
    readonly challenge: string;
    readonly bits: number;
    readonly k: number;
}
export type Sha256 = (data: Uint8Array) => Uint8Array;
/** Argon2id, one pass, one lane, `mKib` KiB, 32 bytes out. */
export type Argon2id = (password: Uint8Array, salt: Uint8Array, mKib: number) => Uint8Array | Promise<Uint8Array>;
export interface Hashes {
    readonly sha256: Sha256;
    readonly argon2id: Argon2id;
}
export type Puzzle = {
    readonly kind: "sha256";
} | {
    readonly kind: "argon2id";
    readonly mKib: number;
};
/** The challenge names a puzzle this copy does not know: the client is older than the server. */
export declare class OutOfDate extends Error {
    constructor(challenge: string);
}
export declare const ARGON2_SALT: NodeJS.NonSharedUint8Array;
export declare function puzzleOf(challenge: string): Puzzle | null;
export declare function leadingZeroBits(digest: Uint8Array): number;
/** Solve without stopping, for programs where blocking is fine. Needs a synchronous Argon2id for `v2`. */
export declare function solveSync(work: Work, hashes: Hashes): string;
export interface SolveOptions {
    /** Unix milliseconds after which the challenge no longer checks; the solver gives up then. */
    readonly deadline?: number;
    readonly now?: () => number;
    /** Milliseconds of work between yields to the event loop, so a page keeps painting. */
    readonly yieldAfterMs?: number;
    /** Called after each solved sub-puzzle with how many are done, for a progress display. */
    readonly progress?: (done: number, of: number) => void;
}
/** Solve, yielding now and then. `null` when the deadline passed first: ask for a new challenge. */
export declare function solve(work: Work, hashes: Hashes, options?: SolveOptions): Promise<string | null>;
