// The NMT proof of work for TypeScript clients: the same puzzle as the `nmt-pow` crate (`~/nmt/kit`).
//
// Products carry a byte-identical copy written by `node ~/nmt/kit/bin/kit.mjs sync`; edit it in ~/nmt/kit only.
//
// The rule: for each index i in 0..k, find the smallest nonce n such that the hash of the UTF-8 bytes of
// `${challenge}:${i}:${n}` (n in decimal) starts with `bits` zero bits. The answer is the k nonces joined by spaces.
// Searching from 0 upward makes every solver give the same answer (the kit's vectors.json pins it).
//
// Which hash is named by the challenge's first field: `v2` is Argon2id (RFC 9106, one pass, one lane, the KiB named
// by the sixth field, salt "nmt-pow-v2", 32 bytes out), `v1` is SHA-256. Any other version is a newer server than
// this copy knows: the solver throws `OutOfDate` instead of searching for an answer the server would refuse.
//
// The hashes are passed in, so each program uses the implementation it already trusts and runs fast: a browser a
// WebAssembly Argon2id (hash-wasm's is the reference C code) and a synchronous SHA-256 library (WebCrypto's async
// digest costs about ten times more per attempt), Node `node:crypto` and the same Argon2id.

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

export type Puzzle = { readonly kind: "sha256" } | { readonly kind: "argon2id"; readonly mKib: number };

/** The challenge names a puzzle this copy does not know: the client is older than the server. */
export class OutOfDate extends Error {
  constructor(challenge: string) {
    super(`unknown puzzle ${challenge.split(".")[0] ?? ""}: this client is older than the server`);
    this.name = "OutOfDate";
  }
}

export const ARGON2_SALT = new TextEncoder().encode("nmt-pow-v2");
const M_KIB_FEWEST = 8;
const M_KIB_MOST = 64 * 1024;

export function puzzleOf(challenge: string): Puzzle | null {
  const fields = challenge.split(".");
  if (fields[0] === "v1") return { kind: "sha256" };
  if (fields[0] === "v2" && fields.length > 5 && /^\d+$/.test(fields[5] ?? "")) {
    const mKib = Number(fields[5]);
    if (mKib >= M_KIB_FEWEST && mKib <= M_KIB_MOST) return { kind: "argon2id", mKib };
  }
  return null;
}

const encoder = new TextEncoder();

export function leadingZeroBits(digest: Uint8Array): number {
  let seen = 0;
  for (const byte of digest) {
    seen += Math.clz32(byte) - 24;
    if (byte !== 0) break;
  }
  return seen;
}

function tryOf(work: Work, hashes: Hashes): (index: number, nonce: number) => boolean | Promise<boolean> {
  const puzzle = puzzleOf(work.challenge);
  if (puzzle === null) throw new OutOfDate(work.challenge);
  const input = (index: number, nonce: number): Uint8Array => encoder.encode(`${work.challenge}:${index}:${nonce}`);
  if (puzzle.kind === "sha256") return (i, n) => leadingZeroBits(hashes.sha256(input(i, n))) >= work.bits;
  return (i, n) => {
    const out = hashes.argon2id(input(i, n), ARGON2_SALT, puzzle.mKib);
    return out instanceof Uint8Array
      ? leadingZeroBits(out) >= work.bits
      : out.then((h) => leadingZeroBits(h) >= work.bits);
  };
}

/** Solve without stopping, for programs where blocking is fine. Needs a synchronous Argon2id for `v2`. */
export function solveSync(work: Work, hashes: Hashes): string {
  const found = tryOf(work, hashes);
  const nonces: number[] = [];
  for (let i = 0; i < work.k; i += 1) {
    let n = 0;
    for (;;) {
      const hit = found(i, n);
      if (typeof hit !== "boolean") throw new TypeError("solveSync needs a synchronous Argon2id");
      if (hit) break;
      n += 1;
    }
    nonces.push(n);
  }
  return nonces.join(" ");
}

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
export async function solve(work: Work, hashes: Hashes, options: SolveOptions = {}): Promise<string | null> {
  const found = tryOf(work, hashes);
  const now = options.now ?? Date.now;
  const every = options.yieldAfterMs ?? 30;
  const deadline = options.deadline ?? Number.POSITIVE_INFINITY;
  const nonces: number[] = [];
  let since = now();
  for (let i = 0; i < work.k; i += 1) {
    for (let n = 0; ; n += 1) {
      const hit = found(i, n);
      if (typeof hit === "boolean" ? hit : await hit) {
        nonces.push(n);
        break;
      }
      if (now() - since >= every) {
        if (now() >= deadline) return null;
        await new Promise((resolve) => setTimeout(resolve, 0));
        since = now();
      }
    }
    options.progress?.(i + 1, work.k);
  }
  return nonces.join(" ");
}
