// Sharing one file with one other account: what gets sealed, in what order, and why that order.
//
// Nothing here trusts the server with a key. A share hands a recipient the file's own key,
//    wrapped so that only they can open it. The server stores an opaque envelope and three sealed
//    fields; it can open none of them, and it cannot tell whether a share it stored is one that
//    was actually made.
//
// The order is load-bearing. The name and the digest are sealed FIRST, and the exact bytes that
//    result are hashed into the key that wraps the file key. So a name sealed afterwards, or one
//    byte different from what is actually sent, produces an envelope the recipient cannot open.
//    That is what stops a server rewriting the name a file arrived under: it would have to produce
//    a wrapping key it does not have.
//
// Opening it is the authentication. There is no separate signature to check. The sender's own
//    secret is inside the key agreement, so an envelope that opens at all could only have been
//    made by the account it names. The claimed sender is therefore printed only AFTER the open
//    succeeds — before that it is a claim, and printing a claim as a fact is how somebody trusts
//    a file that was not sent by who it says.
import { fromBase64Url, toBase64Url } from "./bytes.js";
import { AAD, DERIVED } from "./crypto.js";
import { NmtsError } from "./errors.js";
import { decodeSharedFileInfo, encodeSharedFileInfo, } from "./shared/lib/share/shared-file-info.js";
const encoder = new TextEncoder();
/** Exact sizes the server checks. Named here so a wrong one is caught before a round trip. */
const ENVELOPE_LEN = 1801;
const DIGEST_ENVELOPE_LEN = 104;
const IDENTITY_LEN = 38781;
const SEED_LEN = 32;
/** Derive everything sharing needs from an NMTS key. */
export function shareKeysOf(crypt, code) {
    const derived = crypt.kdf_derive(crypt.account_code_parse(code));
    try {
        return shareKeysFromDerived(crypt, derived);
    }
    finally {
        derived.fill(0);
    }
}
/** Code 0's keys out of one run of the key's derivation. The caller wipes `derived`. */
export function shareKeysFromDerived(crypt, derived) {
    const root = derived.slice(DERIVED.shareIdRoot[0], DERIVED.shareIdRoot[1]);
    try {
        return shareKeysFromRoot(crypt, root, 0);
    }
    finally {
        root.fill(0);
    }
}
/** Code `index`'s keys from an already-sliced `shareIdRoot`. The caller wipes the root, and the keys. */
export function shareKeysFromRoot(crypt, root, index) {
    const seeds = crypt.share_id_seeds(root, index);
    try {
        const identity = crypt.share_public_key_at(seeds, index);
        if (identity.length !== IDENTITY_LEN) {
            throw new NmtsError(`Public code #${index}'s identity came out ${identity.length} bytes.`, {
                nextStep: "Nothing was sent. The crypto engine and this tool disagree about the format.",
            });
        }
        const address = crypt.share_address_at(seeds.subarray(2 * SEED_LEN), index);
        return { index, seeds, address, identity, display: crypt.share_address_display(address), wipe: () => seeds.fill(0) };
    }
    catch (error) {
        seeds.fill(0);
        throw error;
    }
}
/**
 * Seal one file for one recipient.
 *
 * `recipientIdentity` is checked against `recipientAddress` inside the engine before anything is
 * encrypted to it — length, fingerprint, self-signature and key decoding — which is why both are
 * arguments and why there is no form of this that takes the identity alone. A tool that fetched an
 * identity and wrapped to it without naming the address it asked for would hand a readable key to
 * whoever answered.
 */
export function sealShare(crypt, input) {
    if (input.digest.length !== 32) {
        throw new NmtsError("This file has no recorded content hash, so it cannot be shared.", {
            nextStep: "A share carries a hash the recipient checks the bytes against. Without one there is " +
                "nothing to check, and a share that proves nothing is not one this tool will make.",
        });
    }
    // Sealed first, and these exact bytes are what gets sent. See the module note.
    const nameCt = crypt.envelope_seal(input.dek, encoder.encode(AAD.shareName), encoder.encode(input.nameDocument ?? encodeSharedFileInfo({ name: input.name, size: input.size })));
    const digestCt = crypt.envelope_seal(input.dek, encoder.encode(AAD.shareContentHash), input.digest);
    if (digestCt.length !== DIGEST_ENVELOPE_LEN) {
        throw new NmtsError(`A sealed content hash came out ${digestCt.length} bytes.`);
    }
    // The sender's number is inside the envelope: it names which of this key's codes sent it.
    const k = input.keys;
    const envelope = crypt.share_wrap_dek_as(k.seeds, k.index, input.recipientIdentity, input.recipientAddress, input.dek, input.itemId, nameCt, digestCt);
    if (envelope.length !== ENVELOPE_LEN) {
        throw new NmtsError(`A share envelope came out ${envelope.length} bytes.`);
    }
    return {
        dek_share_ct: toBase64Url(envelope),
        name_share_ct: toBase64Url(nameCt),
        content_hash_share_ct: toBase64Url(digestCt),
    };
}
/**
 * `GET /v1/shares/received`, read: each row with its sender's identity filled in from `senders`.
 *
 * The server lists every distinct sender identity once (38,781 bytes each) and a row says which
 *    one by its place in that list; before 2026-12-05 every row carried its own copy. A row whose
 *    place is missing or out of range keeps no identity and later reads as one that will not open.
 */
export function receivedPage(answer) {
    if (typeof answer !== "object" || answer === null)
        throw new NmtsError("The server's answer was not an object.");
    const rows = Reflect.get(answer, "shares");
    if (!Array.isArray(rows))
        throw new NmtsError("The server did not list any shares.");
    const senders = Reflect.get(answer, "senders");
    const identities = Array.isArray(senders) ? senders : [];
    const total = Reflect.get(answer, "total");
    const read = rows.filter(isReceivedRow).map((row) => {
        const at = Reflect.get(row, "sender");
        const identity = typeof at === "number" ? identities[at] : undefined;
        return typeof identity === "string" ? { ...row, sender_public_key: identity } : row;
    });
    return { rows: read, total: typeof total === "number" ? total : rows.length };
}
function isReceivedRow(value) {
    if (typeof value !== "object" || value === null)
        return false;
    for (const name of ["id", "item_id", "dek_share_ct", "name_share_ct", "content_hash_share_ct"]) {
        if (typeof Reflect.get(value, name) !== "string")
            return false;
    }
    return true;
}
/**
 * Which of this account's codes a received row came to. A number the server should never send —
 * negative, fractional, past a code's range — reads as 0, where the open then fails and says so.
 */
export function receivedIndex(row) {
    const n = row.to_index;
    return typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= 2 ** 31 - 2 ? n : 0;
}
/**
 * Open one received share.
 *
 * A row that will not open is still returned. Dropping it would tell the account it was sent
 *    less than it was, and the honest answer to "this one will not open" is to say so on its own
 *    line — not to leave a gap somebody has no way to notice.
 */
export function openReceived(crypt, keys, row) {
    const base = {
        id: row.id,
        itemId: row.item_id,
        createdAt: row.created_at,
        digestCt: row.content_hash_share_ct,
        toIndex: receivedIndex(row),
        senderRevoked: row.sender_code_revoked === true,
    };
    const unopened = (problem) => ({
        ...base,
        name: null,
        size: null,
        sender: null,
        dek: null,
        problem,
    });
    if (row.sender_public_key === undefined || row.sender_public_key === "") {
        // The sender's identity is what the open is checked against. Without it there is nothing to
        // authenticate against, and an unauthenticated open is not one worth doing.
        return unopened("the sender's published identity is not available");
    }
    // Decoded inside the try: a row whose fields are not base64 is a row that will not open, and it
    //   is still listed.
    let envelope = new Uint8Array(0);
    let nameCt = new Uint8Array(0);
    let dek;
    try {
        envelope = fromBase64Url(row.dek_share_ct);
        nameCt = fromBase64Url(row.name_share_ct);
        const digestCt = fromBase64Url(row.content_hash_share_ct);
        const senderPublic = fromBase64Url(row.sender_public_key);
        dek = unwrapWith(crypt, keys, { senderPublic, envelope, itemId: row.item_id, nameCt, digestCt });
    }
    catch {
        return unopened("it did not open with this account's keys");
    }
    // Only now. Before the unwrap succeeded this was a claim printed next to a file name, which is
    //    exactly how somebody comes to trust a file that was not sent by who it says.
    let sender;
    try {
        sender = crypt.share_address_display(crypt.share_claimed_sender(envelope));
    }
    catch {
        dek.fill(0);
        return unopened("the sender it names is not a readable address");
    }
    let info;
    try {
        info = decodeSharedFileInfo(new TextDecoder().decode(crypt.envelope_open(dek, encoder.encode(AAD.shareName), nameCt)));
    }
    catch {
        dek.fill(0);
        return unopened("the file's name did not open");
    }
    return {
        ...base,
        name: info.name,
        size: info.size ?? null,
        sender,
        dek,
        problem: null,
    };
}
/**
 * Open one envelope with one of this account's codes. Throws when it will not open.
 *
 * The recipient's number is part of what opens it, so the keys must be the code it was sent to.
 */
export function unwrapWith(crypt, keys, s) {
    return crypt.share_unwrap_dek_as(keys.seeds, keys.index, s.senderPublic, s.envelope, s.itemId, s.nameCt, s.digestCt);
}
/** The digest a recipient checks the downloaded bytes against. */
export function openSharedDigest(crypt, dek, digestCt) {
    try {
        return crypt.envelope_open(dek, encoder.encode(AAD.shareContentHash), fromBase64Url(digestCt));
    }
    catch {
        return null;
    }
}
/**
 * Turn what a person typed into the 32 bytes behind a public code.
 *
 * A typo fails here, not as a lookup. Sending a mistyped address to the server would ask it a
 *    question about somebody who might exist, and the answer is not ours to collect.
 */
export function addressFromTyped(crypt, typed) {
    try {
        return crypt.share_address_parse(typed.trim());
    }
    catch {
        throw new NmtsError(`"${typed.trim()}" is not a public code.`, {
            exitCode: 2,
            nextStep: "Nothing was sent. An address has a check symbol built in, so this was caught here " +
                "rather than by asking the server about it.",
        });
    }
}
/**
 * Check that an identity the server handed back is the one that was asked for.
 *
 * The engine checks this again inside the wrap, and this exists so the refusal says WHICH thing
 * was wrong rather than failing inside a sealing step.
 */
export function identityMatches(crypt, identity, address) {
    if (identity.length !== IDENTITY_LEN)
        return false;
    try {
        const fingerprint = crypt.share_address_of(identity);
        return fingerprint.length === address.length && fingerprint.every((byte, at) => byte === address[at]);
    }
    catch {
        return false;
    }
}
