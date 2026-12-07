// The inbox half of `sharing.ts`: what came in, and taking one of them. Its own file because
// `check:size` measures the sending half; `./share` re-exports both, so a caller sees one entry.
//
// Receiving finds the row in the list, not by id: the list is what carries the sender's published
//    identity, and without it the envelope cannot be authenticated. The length written is the one
//    the sender sealed, never the server's stored size (`commands/receive.ts` says why).
//
// No `node:`, no `Buffer`, no `process.` — `test/portable-closure.test.ts` walks this file.
import { request } from "./api.js";
import { loadCrypto } from "./crypto.js";
import { fetchWithKey } from "./download.js";
import { NmtsError } from "./errors.js";
import { BINARY_NAME } from "./product.js";
import { openReceived, openSharedDigest, receivedIndex, receivedPage } from "./share.js";
import { shareKeyRing } from "./share-codes.js";
/** The rows of `GET /v1/shares/received`, each with its sender's identity. */
async function receivedRows(account) {
    return receivedPage(await request(account.server, "/v1/shares/received", { token: account.bearer }));
}
/**
 * Everything shared with this account, each row opened with the code it came to.
 *
 * A row that will not open is still listed, with its reason and no sender. `total` can be larger
 *    than the list: the server's listing is bounded, and a caller that is not told cannot know.
 */
export async function receivedShares(account) {
    const crypt = await loadCrypto();
    const ring = shareKeyRing(crypt, account.code);
    try {
        const received = await receivedRows(account);
        const shares = received.rows.map((row) => {
            const o = openReceived(crypt, ring.at(receivedIndex(row)), row);
            o.dek?.fill(0);
            return {
                id: o.id,
                itemId: o.itemId,
                name: o.name,
                size: o.size,
                sender: o.sender,
                senderRevoked: o.senderRevoked,
                toIndex: o.toIndex,
                toCode: ring.at(o.toIndex).display,
                createdAt: o.createdAt,
                problem: o.problem,
            };
        });
        return { shares, total: received.total };
    }
    finally {
        ring.wipe();
    }
}
/**
 * Receive one share into a sink: find its row in the list, open it, check what it says, then fetch.
 * `sinkFor` is asked once the name and real length are known — the command picks a path from the
 * sender's name there, and a program its own destination.
 */
export async function receiveShare(account, id, sinkFor, read) {
    const crypt = await loadCrypto();
    const ring = shareKeyRing(crypt, account.code);
    try {
        const row = (await receivedRows(account)).rows.find((candidate) => candidate.id === id);
        if (row === undefined) {
            throw new NmtsError(`Nothing shared with this account has the id "${id}".`, {
                exitCode: 4,
                nextStep: `Nothing was written. \`${BINARY_NAME} shares\` lists what is there.`,
            });
        }
        const opened = openReceived(crypt, ring.at(receivedIndex(row)), row);
        if (opened.dek === null || opened.name === null) {
            throw new NmtsError(`That share ${opened.problem ?? "did not open"}.`, {
                exitCode: 1,
                nextStep: "Nothing was written. The sender can withdraw it and share the file again.",
            });
        }
        if (opened.size === null) {
            opened.dek.fill(0);
            throw new NmtsError("The sender did not record this file's real length.", {
                exitCode: 1,
                nextStep: "Nothing was written. It was shared by an older client. Ask them to share it again from " +
                    "a current one, which seals the length beside the name.",
            });
        }
        const expected = openSharedDigest(crypt, opened.dek, opened.digestCt);
        if (expected === null) {
            opened.dek.fill(0);
            throw new NmtsError("This share's content hash did not open with the file's own key.", {
                exitCode: 1,
                nextStep: "Nothing was written. There would be nothing to check the bytes against.",
            });
        }
        let sink;
        try {
            sink = sinkFor({ name: opened.name, size: opened.size });
        }
        catch (error) {
            opened.dek.fill(0);
            throw error;
        }
        const fetched = await fetchWithKey({
            base: account.server,
            apiKey: account.bearer,
            descriptorPath: `/v1/shares/${encodeURIComponent(id)}/parts?for=download`,
            size: opened.size,
            dek: opened.dek,
            expected,
            chain: account.network,
            ...(read === undefined ? {} : { read }),
            sink,
        });
        return {
            id,
            name: opened.name,
            bytes: fetched.byteCount,
            parts: fetched.partCount,
            sender: opened.sender,
            senderRevoked: opened.senderRevoked,
            toIndex: opened.toIndex,
            toCode: ring.at(opened.toIndex).display,
            delivered: fetched.delivered,
        };
    }
    finally {
        ring.wipe();
    }
}
