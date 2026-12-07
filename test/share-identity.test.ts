// The account's sharing identity (NCF-4 §5), derived in this tool and checked against itself.
//
// The offsets are the whole risk, and this file does not hold them. Every share identity grows from the 32-byte
//    `shareIdRoot` slice of one derived buffer. A shifted offset does not throw: it derives a DIFFERENT identity, and
//    shares sent to this account then do not open. The offsets are pinned in `web/test/cli-kdf-offsets.test.ts`,
//    against the browser's table. What this file proves is that the engine's whole sharing surface is reachable from
//    Node, that code 0's address is the one the derivation writes, and that the payload commitment bites.
//
// Each identity build signs with slh-DSA (about a second), so a test builds each identity once.

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { DERIVED, loadCrypto } from "../src/crypto.ts";
import { generateCode } from "./helpers.ts";

const IDENTITY_LEN = 38781;
const ENVELOPE_LEN = 1801;

async function codeKeys(code: string, index = 0) {
  const crypt = await loadCrypto();
  const buffer = crypt.kdf_derive(crypt.account_code_parse(code));
  const root = buffer.slice(DERIVED.shareIdRoot[0], DERIVED.shareIdRoot[1]);
  const seeds = crypt.share_id_seeds(root, index);
  const identity = crypt.share_public_key_at(seeds, index);
  const address = crypt.share_address_at(seeds.subarray(64), index);
  const derivedAddress = buffer.slice(DERIVED.shareAddress[0], DERIVED.shareAddress[1]);
  root.fill(0);
  buffer.fill(0);
  return { crypt, seeds, identity, address, derivedAddress };
}

test("code 0's identity fingerprints to the address the derivation writes, and is the same on every device", async () => {
  const code = await generateCode();
  const a = await codeKeys(code);
  assert.equal(a.identity.length, IDENTITY_LEN, "the published bundle has one fixed length");
  assert.equal(a.identity[0], 0x02, "version 2 is NCF-4");
  assert.deepEqual(Array.from(a.crypt.share_address_of(a.identity)), Array.from(a.address));
  assert.deepEqual(
    Array.from(a.address),
    Array.from(a.derivedAddress),
    "the derive buffer's address region is code 0's NCF-4 address",
  );
  // Deterministic in every byte (NCF-4 §5.2): the server keeps the first bundle it is given, so a second device
  //    must publish the same one.
  const b = await codeKeys(code);
  assert.deepEqual(Array.from(a.identity), Array.from(b.identity));
  a.seeds.fill(0);
  b.seeds.fill(0);
});

test("a share wrapped between two accounts opens, and the three sealed values are bound into it", async () => {
  const alice = await codeKeys(await generateCode());
  const bob = await codeKeys(await generateCode(), 3);
  const { crypt } = alice;
  assert.notDeepEqual(Array.from(alice.address), Array.from(bob.address), "two accounts do not share an identity");
  const dek = crypt.generate_dek();
  const itemId = "01hq2x9s7k4m8n0p2q4r6t8v0w";
  const nameCt = new Uint8Array(73).fill(4);
  const digestCt = new Uint8Array(104).fill(5);
  const envelope = crypt.share_wrap_dek_as(alice.seeds, 0, bob.identity, bob.address, dek, itemId, nameCt, digestCt);
  assert.equal(envelope.length, ENVELOPE_LEN, "the envelope has one fixed length");
  assert.deepEqual(Array.from(crypt.share_claimed_sender(envelope)), Array.from(alice.address));
  const opened = crypt.share_unwrap_dek_as(bob.seeds, 3, alice.identity, envelope, itemId, nameCt, digestCt);
  assert.deepEqual(Array.from(opened), Array.from(dek), "the file key came back");

  const tampered = new Uint8Array(nameCt);
  tampered[0] = 9;
  assert.throws(() => crypt.share_unwrap_dek_as(bob.seeds, 3, alice.identity, envelope, itemId, tampered, digestCt));
  assert.throws(
    () => crypt.share_unwrap_dek_as(bob.seeds, 3, alice.identity, envelope, "01hq2x9s7k4m8n0p2q4r6t8v0x", nameCt, digestCt),
    "a different item id must not open it",
  );
  assert.throws(
    () => crypt.share_unwrap_dek_as(bob.seeds, 0, alice.identity, envelope, itemId, nameCt, digestCt),
    "the wrong code number must not open it",
  );
  assert.throws(
    () => crypt.share_wrap_dek_as(alice.seeds, 0, bob.identity, alice.address, dek, itemId, nameCt, digestCt),
    "a bundle that does not fingerprint to the asked address is refused before anything is encrypted to it",
  );
  dek.fill(0);
  alice.seeds.fill(0);
  bob.seeds.fill(0);
});

test("a typed address round-trips, and a mistyped one is refused here rather than at the server", async () => {
  const crypt = await loadCrypto();
  const buffer = crypt.kdf_derive(crypt.account_code_parse(await generateCode()));
  const address = buffer.slice(DERIVED.shareAddress[0], DERIVED.shareAddress[1]);
  const typed = crypt.share_address_display(address);
  assert.deepEqual(Array.from(crypt.share_address_parse(typed)), Array.from(address));

  // Change one symbol. The check symbol is what makes this fail without a network call.
  const symbols = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const at = typed.search(/[0-9A-Z]/);
  const wrong = symbols[(symbols.indexOf(typed[at] ?? "0") + 1) % symbols.length] ?? "0";
  const mistyped = `${typed.slice(0, at)}${wrong}${typed.slice(at + 1)}`;
  assert.throws(() => crypt.share_address_parse(mistyped));
  buffer.fill(0);
});
