// The wallet an NMTS key derives: its address, and what a chain says it holds.
//
// Nothing here signs or spends, and nothing here hands out a key. The only secret this module
//    touches is the 32-byte wallet seed; it lives for the length of one address computation and is
//    wiped on every path out, failures included. No function returns a seed, a private key or a
//    keypair, so a later caller cannot reach one without deciding to add one.
//
// The derivation is the engine's, not this file's. `wallet_seed_for` is the same WebAssembly
//    function the browser app calls, off the same wallet root, at the same index — so the address
//    printed here is the address the account already has. A second derivation written in
//    TypeScript would be free to drift from the first, and the way that surfaces is somebody
//    funding an address their account cannot spend from.
//
// A balance that could not be read is not zero. On a screen the two look identical; they mean
//    opposite things — "this wallet is empty" and "nobody here knows". Every result below says
//    which of the two it is, and a caller has to open the result to get at a number at all.

import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { assertUsableCode } from "./account.ts";
import { DERIVED, loadCrypto, type CryptoGlue } from "./crypto.ts";
import { NmtsError } from "./errors.ts";
import type { Network } from "./network.ts";

/**
 * The wallet this NMTS key opens by itself, when nobody has said which one.
 *
 * It is wallet 0 because that is the one every account starts with. Every wallet, including this
 *    one, comes out of `wallet_seed_for` — there is no special case for the first — so the index is
 *    the whole of the difference between one wallet of this key and another.
 *
 * It is the offline answer, not the paying one (2026-09-16). `nmts wallet address` asks
 *   nothing of anybody and so cannot know which wallet the account pays from; every command that
 *   SPENDS reads that number out of the sealed file list first (`wallet-pay-index.ts`) and refuses
 *   rather than falling back here — paying from the wrong wallet is not a thing to guess at.
 */
export const BUILT_IN_WALLET_INDEX = 0;

/**
 * How many base units make one coin. SUI counts in MIST and WAL counts in FROST; both are 1e9.
 *
 * The two constants are written as digits and scale rather than as one number so they cannot
 * disagree with each other.
 */
const BASE_UNIT_DIGITS = 9;
const BASE_UNITS_PER_COIN = 10n ** BigInt(BASE_UNIT_DIGITS);

/** The chain's own coin. Its type is fixed by the chain itself and takes no network. */
export const SUI_COIN_TYPE = "0x2::sui::SUI";

/**
 * The storage network's coin, per chain.
 *
 * A wrong value here reads as an empty wallet rather than as a fault. Measured against the
 *    public mainnet node this tool reads from, 2026-08-24: asking for a coin type that does not
 *    exist answers `totalBalance: "0"` — the same answer a real empty balance gives. That
 *    measurement is why `readBalances` never reports a zero WAL balance without first asking the
 *    chain whether it has heard of the type at all; see `ChainReader.knowsCoinType`.
 *
 * This is a second copy. The browser app carries the same two strings for the same reason, and
 *   no machine holds the two level — this package deliberately imports nothing from that tree.
 *   What keeps them honest is the check above: a copy that went stale stops answering zero and
 *   starts saying it could not be read.
 */
export const WAL_COIN_TYPES: Readonly<Record<Network, string>> = {
  testnet: "0x8270feb7375eee355e64fdb69c50abb6b5f9393a722883c1cf45f8e26048810a::wal::WAL",
  mainnet: "0x356a26eb9e012a68958082340d4c4116e7f55615cf27affcff209cf0ae544f59::wal::WAL",
};

/** The WAL coin type for one network. */
export function walCoinType(network: Network): string {
  return WAL_COIN_TYPES[network];
}

/**
 * The Sui address of one 32-byte wallet seed.
 *
 * It is the SDK's computation, not one written here. An address is BLAKE2b-256 over a scheme
 *    byte and the public key; hand-rolling that would put a second answer in the world for a
 *    question that must have exactly one, and the failure would be silent — a well-formed address
 *    nobody can spend from.
 *
 * The keypair holds the secret and cannot be wiped. `@mysten/sui` keeps the key inside its own
 *   object, with no method that clears it; the same is true in the browser's worker. What is
 *   controlled here is lifetime: it is built, asked one question, and dropped, and the caller's
 *   copy of the seed is zeroed. Nothing retains it.
 *
 * Exported because the vectors that hold this to the other implementations of the same derivation
 * are (seed, address) pairs, and a test cannot check them through the account-code entry point.
 */
export function addressFromSeed(seed: Uint8Array): string {
  return Ed25519Keypair.fromSecretKey(seed).toSuiAddress();
}

/**
 * The address of one of the wallets this NMTS key derives. Offline: nothing is asked of anybody.
 *
 * The same address on every network — a wallet is the same wallet on every chain, and which chain
 * it is looked up on is a separate question from what it is called.
 */
export async function walletAddress(code: string, index = BUILT_IN_WALLET_INDEX): Promise<string> {
  // The one refusal text for a malformed code lives in `account.ts`. Checking here means a typo
  //    fails the same way it fails everywhere else in this tool rather than as an engine error.
  await assertUsableCode(code);
  const glue = await loadCrypto();
  let bytes: Uint8Array;
  try {
    bytes = glue.account_code_parse(code);
  } catch {
    // Unreachable in practice — the same parser accepted this input a line ago. It is caught
    //    anyway because the alternative is an engine message going out verbatim, and an engine
    //    message about a code can carry the code (see `errors.ts`).
    throw new NmtsError("The NMTS key could not be read on this machine.", { exitCode: 1 });
  }
  // This Buffer is every key in the account, not just the wallet root: the sign-in secret, the
  //    key that opens the files, the key that opens the file list. It is wiped below along with
  //    everything sliced out of it, on the failing paths as well as the good one.
  const derived = glue.kdf_derive(bytes);
  try {
    return addressFromDerived(glue, derived, index);
  } finally {
    derived.fill(0);
    bytes.fill(0);
  }
}

/**
 * The engine functions this module uses. Narrowed to the one it actually calls.
 *
 * Not a seam for replacing the engine. Every address this tool prints comes from the real
 *    WebAssembly, and a fake derivation would only prove this file agrees with a fake. The narrow
 *    type exists so a test can WRAP the real function and watch what was handed to it — which is
 *    the only way the wiping below can be checked at all, and the wiping is the part that matters.
 */
export type WalletGlue = Pick<CryptoGlue, "wallet_seed_for">;

/**
 * The NMTS key wallet's address, from a buffer the caller already holds.
 *
 * It takes key material and returns a string. `derived` belongs to the caller and is left
 *    alone; the two secrets this function makes — the wallet root it slices out and the seed the
 *    engine expands from it — are wiped before it returns, on the failing path as well as the
 *    good one. Neither one leaves.
 */
export function addressFromDerived(glue: WalletGlue, derived: Uint8Array, index = BUILT_IN_WALLET_INDEX): string {
  const [from, to] = DERIVED.walletRoot;
  const root = derived.slice(from, to);
  let seed: Uint8Array | null = null;
  try {
    seed = glue.wallet_seed_for(root, index);
    return addressFromSeed(seed);
  } finally {
    root.fill(0);
    seed?.fill(0);
  }
}

/**
 * How much of one coin an address holds, exactly as the chain reported it — or why nobody knows.
 *
 * The two cases are different types on purpose. A number with a "did it work" flag beside it is
 *    a number somebody will read without checking the flag. This shape makes the check unavoidable.
 */
export type CoinBalance =
  | { readonly read: true; readonly baseUnits: bigint }
  | { readonly read: false; readonly why: string };

/** Both balances of one wallet, each answering for itself. */
export interface WalletBalances {
  readonly sui: CoinBalance;
  readonly wal: CoinBalance;
}

/**
 * The chain, as this tool needs it: two questions, no writing.
 *
 * A seam, not an Option. There is no flag that reaches it and no way to supply one from a
 *    command line. It exists so the arithmetic and every failure branch below can be driven by
 *    `node --test` — a test that needed a live chain could not run offline, would answer
 *    differently every day, and could not produce a refusal on demand at all.
 */
export interface ChainReader {
  /** Total held of one coin type, in base units. Throws, with the reason, when it cannot be read. */
  totalOf(coinType: string): Promise<bigint>;
  /**
   * Has this chain heard of the coin type at all?
   *
   * The only question that tells an empty wallet from a coin type this build has wrong. Both
   *    answer "0" to the balance question — see the note on `WAL_COIN_TYPES`.
   */
  knowsCoinType(coinType: string): Promise<boolean>;
}

/** Why a coin came back unread, from whatever was thrown. */
function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Read both balances, keeping "could not be read" apart from "empty" in every branch.
 *
 * The reason a read failed is safe to print, and that is worth saying because in this tool it
 *   usually is not (`errors.ts`). Nothing secret is in one of these requests: what goes out is a
 *   public address and a coin type, so what comes back cannot quote a secret.
 *
 * One coin's failure does not take the other down. They are separate requests about separate
 *   coins, and an answer for one of them is worth more than a matching pair of silences.
 */
export async function readBalances(reader: ChainReader, walType: string): Promise<WalletBalances> {
  const [sui, wal] = await Promise.all([readSui(reader), readWal(reader, walType)]);
  return { sui, wal };
}

async function readSui(reader: ChainReader): Promise<CoinBalance> {
  // No coin-type check for this one, and the asymmetry is deliberate: `0x2::sui::SUI` is the
  //    chain's own coin, named by the chain rather than by this build, so a zero here is a zero.
  try {
    return { read: true, baseUnits: await reader.totalOf(SUI_COIN_TYPE) };
  } catch (error) {
    return { read: false, why: reasonOf(error) };
  }
}

async function readWal(reader: ChainReader, walType: string): Promise<CoinBalance> {
  return readCoinOfType(reader, walType, "WAL");
}

/**
 * One coin's balance, counted by its EXACT type — a coin with the same symbol and another package is
 * not in the sum. The zero case is confirmed as for WAL: a chain that does not know the type answers
 * 0 too, and that zero would mean nothing.
 */
export async function readCoinOfType(reader: ChainReader, coinType: string, name: string): Promise<CoinBalance> {
  let total: bigint;
  try {
    total = await reader.totalOf(coinType);
  } catch (error) {
    return { read: false, why: reasonOf(error) };
  }
  // A positive balance is its own proof that the coin type is real; only zero is ambiguous.
  if (total > 0n) return { read: true, baseUnits: total };
  try {
    if (await reader.knowsCoinType(coinType)) return { read: true, baseUnits: total };
    return {
      read: false,
      why: `this chain does not know the ${name} coin type this version of the tool was built with, so a zero balance here would mean nothing`,
    };
  } catch (error) {
    // A failed check is not a confirmed zero. Reporting the zero anyway would be reporting a
    //    number whose one supporting question went unanswered.
    return { read: false, why: `the balance came back as zero and could not be confirmed: ${reasonOf(error)}` };
  }
}

/**
 * Base units as a person reads them — the exact value, never rounded.
 *
 * Not `toFixed`, not a shortened form. A wallet holding 0.000000004 SUI is not holding "0.00",
 *    and money that reads as zero when it is not is the one rounding error nobody forgives. The
 *    fractional part is trimmed of trailing zeros only, which removes nothing that was there.
 *
 * Callers hand it a total the chain reported; a negative one is refused where it is read, so this
 * never sees one.
 */
export function coinAmount(baseUnits: bigint): string {
  const whole = baseUnits / BASE_UNITS_PER_COIN;
  const fraction = baseUnits % BASE_UNITS_PER_COIN;
  if (fraction === 0n) return whole.toString();
  const digits = fraction.toString().padStart(BASE_UNIT_DIGITS, "0").replace(/0+$/, "");
  return `${whole}.${digits}`;
}
