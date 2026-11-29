/** What a server hands out: the challenge text, zero bits per sub-puzzle, sub-puzzles. */
export interface Work {
    readonly challenge: string;
    readonly bits: number;
    readonly k: number;
}
export type Sha256 = (data: Uint8Array) => Uint8Array;
export declare function leadingZeroBits(digest: Uint8Array): number;
/** Solve without stopping. For programs where blocking is fine (a command-line tool). */
export declare function solveSync(work: Work, sha256: Sha256): string;
export interface SolveOptions {
    /** Unix milliseconds after which the challenge no longer checks; the solver gives up then. */
    readonly deadline?: number;
    readonly now?: () => number;
    /** Attempts between yields to the event loop, so a page keeps painting. */
    readonly yieldEvery?: number;
    /** Called after each solved sub-puzzle with how many are done, for a progress display. */
    readonly progress?: (done: number, of: number) => void;
}
/** Solve, yielding now and then. `null` when the deadline passed first: ask for a new challenge. */
export declare function solve(work: Work, sha256: Sha256, options?: SolveOptions): Promise<string | null>;
