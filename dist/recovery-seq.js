// Which recovery list this machine wrote last, so the next one gets a higher number.
//
// Why it is still remembered here. The account's recorded number is said by
//    `GET /v1/account/recovery-network-copy` (spec 2026-09-20 unit B), and `recovery.ts` asks it
//    first. A server older than that door answers 404 or 405, and a record the server refused or
//    never received still has to push the next number past it. So the two are put together: the
//    next list carries the higher of the two, plus one.
//
// What a missing server number costs, said plainly. A list written from a browser moves the
//    server's number without moving this one. Against an older server the next run here then
//    offers a number the server has already passed, the server refuses it — that is what its `seq`
//    guard is for — and the refusal is reported rather than worked around. The attempt is recorded
//    either way, so a second run offers a higher number and the two converge instead of looping.
//
// It goes through the host's state, so the same counter runs in a page. On Node a key without a
//    slash is one file directly under the config directory — the same `recovery-seq-<id>.json`,
//    with the same text, that this module wrote with `node:fs` before (`host-node.ts::placeOf`).
//
// It is not a secret and it is still written 0600. It holds an account id and a counter. The
//    mode matches every other file this tool keeps beside it: one mode is easier to keep right
//    than two.
import { fromUtf8, utf8 } from "./bytes.js";
import { NmtsError } from "./errors.js";
import { isRecord } from "./guards.js";
import { host } from "./host.js";
/**
 * The state key one account's counter lives under.
 *
 * An account ID becomes part of a file name here, so it is CHECKED rather than trusted. Every id
 *    this tool has comes from its own derivation and is base64url, but a value that reaches a path
 *    unchecked is how `..` becomes a write somewhere else, and the check costs one line.
 */
function seqKey(accountId) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(accountId)) {
        throw new NmtsError("That is not an account id this tool derived.", {
            nextStep: "Nothing was written. This is a fault in the tool rather than in the account.",
        });
    }
    return `recovery-seq-${accountId}.json`;
}
/** The highest sequence this machine has offered for an account, or 0 when it has offered none. */
export async function lastOfferedSeq(accountId) {
    const key = seqKey(accountId);
    try {
        const bytes = await host().state.read(key);
        if (bytes === undefined)
            return 0;
        const parsed = JSON.parse(fromUtf8(bytes));
        if (!isRecord(parsed))
            return 0;
        const seq = parsed["seq"];
        // A record that cannot be read counts as none, which is where a first run already stands.
        return typeof seq === "number" && Number.isSafeInteger(seq) && seq > 0 ? seq : 0;
    }
    catch {
        return 0;
    }
}
/**
 * Write down a sequence this machine OFFERED — whether or not the server took it.
 *
 * Offered, not accepted, and that is the point. Recording only the accepted ones would make a
 *    refused number the number the next run offers again, and every run after it: the same
 *    refusal for ever. Recording the attempt is what makes a second run get past it.
 */
export async function rememberOfferedSeq(accountId, seq) {
    if (seq <= (await lastOfferedSeq(accountId)))
        return;
    await host().state.write(seqKey(accountId), utf8(`${JSON.stringify({ seq }, null, 2)}\n`));
}
