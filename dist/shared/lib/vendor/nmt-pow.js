// The NMT proof of work for TypeScript clients: the same puzzle as the `nmt-pow` crate (`~/nmt/kit`).
//
// Products carry a byte-identical copy written by `node ~/nmt/kit/bin/kit.mjs sync`; edit it in ~/nmt/kit only.
//
// The rule: for each index i in 0..k, find the smallest nonce n such that SHA-256 of the UTF-8 bytes of
// `${challenge}:${i}:${n}` (n in decimal) starts with `bits` zero bits. The answer is the k nonces joined by spaces.
// Searching from 0 upward makes every solver give the same answer (the kit's vectors.json pins it).
//
// The digest is passed in, so a browser can use a synchronous library digest (WebCrypto's async digest costs about
// ten times more per attempt) and Node can use node:crypto.
const encoder = new TextEncoder();
export function leadingZeroBits(digest) {
    let seen = 0;
    for (const byte of digest) {
        seen += Math.clz32(byte) - 24;
        if (byte !== 0)
            break;
    }
    return seen;
}
function found(sha256, work, index, nonce) {
    return leadingZeroBits(sha256(encoder.encode(`${work.challenge}:${index}:${nonce}`))) >= work.bits;
}
/** Solve without stopping. For programs where blocking is fine (a command-line tool). */
export function solveSync(work, sha256) {
    const nonces = [];
    for (let i = 0; i < work.k; i += 1) {
        let n = 0;
        while (!found(sha256, work, i, n))
            n += 1;
        nonces.push(n);
    }
    return nonces.join(" ");
}
/** Solve, yielding now and then. `null` when the deadline passed first: ask for a new challenge. */
export async function solve(work, sha256, options = {}) {
    const now = options.now ?? Date.now;
    const every = options.yieldEvery ?? 20_000;
    const deadline = options.deadline ?? Number.POSITIVE_INFINITY;
    const nonces = [];
    for (let i = 0; i < work.k; i += 1) {
        for (let n = 0;; n += 1) {
            if (found(sha256, work, i, n)) {
                nonces.push(n);
                break;
            }
            if (n % every === every - 1) {
                if (now() >= deadline)
                    return null;
                await new Promise((resolve) => setTimeout(resolve, 0));
            }
        }
        options.progress?.(i + 1, work.k);
    }
    return nonces.join(" ");
}
