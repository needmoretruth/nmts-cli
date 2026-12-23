// Every act this tool performs, and the risk tier it carries — the one table the gate reads.
//
// Why one table (owner, 2026-09-06). Before it, each command decided for itself whether to ask,
//    whether a mode may run it and whether a person had to be present, and no two decided the same
//    way. Now a command names its ACT and the tier does the rest: `gate.ts` refuses, asks or waves
//    through by tier and mode, the same way every time, and the instructions can describe the rule
//    in one table instead of once per command.
//
// An act is finer than a command. `devices` reads; `devices --sign-out` ends a session. The tier
//    belongs to what is DONE, so `actOf` looks at the flags and operands, not only the command word.
//
// Every command the entry point knows has an act, and a test holds the two lists together: a
//    command that reaches `main.ts` without a row here fails the build, because a command with no
//    tier is a command nobody decided about.
//
// The tiers, and what a mode does with each (the full table is AGENTS.md and the spec):
//   none        reads and reversible tidying — runs everywhere.
//   low         reversible, but a change a person should know about — auto runs it, default asks.
//   medium      hard to undo or costs money, within a ceiling — auto is the agent's own call,
//               default asks.
//   high        irreversible, unbounded money, or something reaching a third party — LOCKED until
//               a person unlocks it, and asked about on every run in every mode but skip.
//   ultra-high  permanent destruction — a person at the terminal types a sentence; an auto mode
//               never; skip-permissions with a written --reason.

import type { ParsedArgs } from "./args.ts";
import type { ConsentKey } from "./consent.ts";

export type Tier = "none" | "low" | "medium" | "high" | "ultra-high";

export interface Act {
  tier: Tier;
  /** What the gate asks about, in the second person. Absent for `none`. */
  what?: string;
  /** The unlock this act sits behind. Only high acts have one. */
  lock?: ConsentKey;
  /**
   * The command prints its own review and takes its own yes (`--yes`, a typed sentence, a version
   * string). The gate then decides only whether a yes is NEEDED, and the command asks.
   */
  asksItself?: true;
  /**
   * The unlock is itself the standing consent, so a run under it is not asked again: wallet acts
   * under the `wallet` grant (scope, expiry, ceiling), and the two ways of keeping the code outside
   * the sealed file, where unlocking IS the decision the command carries out.
   */
  standing?: true;
}

export const ACTS = {
  // ── none: reads and reversible tidying ──
  login: { tier: "none" },
  logout: { tier: "none" },
  whoami: { tier: "none" },
  ls: { tier: "none" },
  usage: { tier: "none" },
  balance: { tier: "none" },
  // The bare word does nothing but name its one verb; the verb itself is `credits.transfer` below.
  credits: { tier: "none" },
  trial: { tier: "none" },
  expiring: { tier: "none" },
  losses: { tier: "none" },
  // Reading which accounts this one has made for an AI. The two acts that change something are
  // below, under the tiers they belong to.
  "ai-account": { tier: "none" },
  "public-code": { tier: "none" },
  "public-code.list": { tier: "none" },
  // Opening a handover file someone passed on: it reads the file, fetches from Walrus and writes
  // one file here. `handover.make`, which gives a file away, is under `high` beside `share`.
  handover: { tier: "none" },
  // Listing this file's public links, and opening somebody's link (no account). `link.make` is under
  // `high` beside `share`; `link.revoke` is under `low` beside `unshare`.
  link: { tier: "none" },
  // Listing every live link the account holds. Its two cuts are under `low` beside `link.revoke`.
  links: { tier: "none" },
  wallet: { tier: "none" },
  get: { tier: "none" },
  pull: { tier: "none" },
  receive: { tier: "none" },
  shares: { tier: "none" },
  listfile: { tier: "none" },
  "recovery-list": { tier: "none" },
  recovery: { tier: "none" },
  mkdir: { tier: "none" },
  mv: { tier: "none" },
  rename: { tier: "none" },
  star: { tier: "none" },
  unstar: { tier: "none" },
  pin: { tier: "none" },
  unpin: { tier: "none" },
  label: { tier: "none" },
  unlabel: { tier: "none" },
  devices: { tier: "none" },
  key: { tier: "none" },
  // Reading the inventory of roads into the account. It presents the NMTS key's own proof, like
  // the two acts below, and changes nothing.
  openers: { tier: "none" },
  env: { tier: "none" },
  mode: { tier: "none" },
  unlock: { tier: "none" },
  lock: { tier: "none" },
  consent: { tier: "none" },
  "on-collision": { tier: "none" },
  padding: { tier: "none" },
  deposit: { tier: "none" },
  notices: { tier: "none" },
  terms: { tier: "none" },
  privacy: { tier: "none" },
  verify: { tier: "none" },
  support: { tier: "none" },
  mcp: { tier: "none" },
  // The bare word and `platform register` only say where a business registers; what MAKES
  // something is `platform.keygen` below.
  platform: { tier: "none" },
  "accept-terms": { tier: "none" },
  // ── low ──
  rm: { tier: "low", what: "Move these to the trash, restorable for 30 days." },
  restore: { tier: "low", what: "Bring these back out of the trash." },
  unshare: { tier: "low", what: "Withdraw this share. Whoever had it cannot download it again." },
  "link.revoke": { tier: "low", what: "Cut a public link." },
  "links.revoke": { tier: "low", what: "Cut a public link." },
  "links.revoke-all": { tier: "low", what: "Cut every public link this account holds." },
  tip: { tier: "none" },
  "tip.set": { tier: "none" },
  "on-collision.set": { tier: "low", what: "Change what an upload does when its name is already taken." },
  "padding.set": { tier: "low", what: "Change how file sizes are hidden for the next uploads." },
  "deposit.set": { tier: "low", what: "Change how many credits the next uploads set aside as a deposit." },
  update: { tier: "low", what: "Replace this program with the newest published release." },
  "trial.apply": { tier: "low", what: "Ask for this week's free credits." },
  "support.send": { tier: "low", what: "Send this message to the developer of NMTS.", asksItself: true },
  s3: { tier: "medium", what: "Serve the drive to S3 programs on this machine. Uploads through it spend credits." },
  // ── medium ──
  put: { tier: "medium", what: "Upload this file and spend credits on its storage. Credits are not refundable." },
  push: { tier: "medium", what: "Upload this directory and spend credits on its storage. Credits are not refundable." },
  sweep: { tier: "medium", what: "Drop trash entries whose 30 days have run out.", asksItself: true },
  "key.list": { tier: "none" },
  "key.new": { tier: "medium", what: "Make a new API key for this machine." },
  "key.show": { tier: "medium", what: "Print one of this account's API keys on this screen." },
  "key.revoke": { tier: "medium", what: "Revoke an API key. Whatever used it stops working." },
  // Medium, beside `key.new`, and not `high`. It writes a long-lived secret to this disk, which
  //    is more than a read; but the pair opens nothing until a person registers the public half in
  //    a browser, nothing is spent, and the file is never replaced — so it is not the tier that
  //    waits for an unlock.
  "platform.keygen": { tier: "medium", what: "Make a business key pair and write its private half to a file on this disk." },
  // Medium, beside `key.new` and `key.revoke`, and for the same reasons. Adding an opener makes
  //    a standing way into the account that outlives the run — wider than a key, because what it
  //    opens is the files; removing one stops something that may be in use. Neither spends, and
  //    neither reaches a third party, which is where `high` begins.
  // Copy facts — both `what` sentences — the gate asks them in the second person. Facts for the
  // first: this wallet will open every file in the account from any machine until it is removed.
  // For the second: that wallet stops opening the account from now on, and a wallet that opened it
  // once has held the NMTS key — removal cannot unknow that.
  "openers.add": { tier: "medium", what: "Let this wallet open this account and every file in it." },
  "openers.remove": { tier: "medium", what: "Stop this wallet opening this account from now on." },
  "public-code.publish": { tier: "medium", what: "Publish this account's public code so other accounts can send files to it." },
  "public-code.new": { tier: "medium", what: "Make a new public code for this account." },
  "losses.dismiss": { tier: "medium", what: "Put this loss notice down. It will not be shown again." },
  // Medium and not high. It moves value, so it is not `low`; but it moves it INSIDE one person's
  //    own family of accounts — nothing reaches a third party, nothing is spent, and the same
  //    command in the other direction puts it back. `high` is where a stranger or the chain is.
  "credits.transfer": { tier: "medium", what: "Move credits to another account of your own." },
  rebuild: { tier: "medium", what: "Build a file list from the server's rows and write it as this account's list." },
  // ── high: locked until a person unlocks, asked on every run ──
  share: { tier: "high", lock: "share", what: "Give another account this file.", asksItself: true },
  // The same act as `share`, behind the same unlock — it gives another account this file — and it
  //    cannot be taken back at all, because no row exists to delete.
  "handover.make": {
    tier: "high",
    lock: "share",
    what: "Give another account this file in a handover file. It cannot be taken back.",
    asksItself: true,
  },
  // The same unlock as `share`: it gives the file to whoever holds the link, account or not.
  "link.make": {
    tier: "high",
    lock: "share",
    what: "Anyone with the link can open this file. Cutting the link stops new downloads, but copies already downloaded stay with whoever has them.",
  },
  "login.plain": { tier: "high", lock: "unsafe-code-storage", what: "Store the NMTS key in the clear.", standing: true },
  "login.env": { tier: "high", lock: "plain-env", what: "Print the NMTS key for an environment variable.", standing: true },
  extend: { tier: "high", lock: "wallet", what: "Sign a transaction that spends WAL from the wallet.", standing: true },
  "put.wallet": { tier: "high", lock: "wallet", what: "Sign a transaction that spends WAL and SUI from the wallet.", standing: true },
  "push.wallet": { tier: "high", lock: "wallet", what: "Sign transactions that spend WAL and SUI from the wallet.", standing: true },
  // NMTS heavy's self-paid road (developer mode) SITS BESIDE THE WALLET ROADS: it signs Filecoin
  //    transactions from this key's EVM wallet and spends that wallet's deposit, under the same lock.
  "put.evm": { tier: "high", lock: "wallet", what: "Sign Filecoin storage payments in USDFC from the EVM wallet this key derives.", standing: true },
  "push.evm": { tier: "high", lock: "wallet", what: "Sign Filecoin storage payments in USDFC from the EVM wallet this key derives.", standing: true },
  heavy: { tier: "none" },
  "heavy.fund": { tier: "high", lock: "wallet", what: "Deposit USDFC from the EVM wallet this key derives into Filecoin Pay.", asksItself: true },
  "wallet.send": { tier: "high", lock: "wallet", what: "Send coins out of the wallet.", asksItself: true },
  "wallet.swap": { tier: "high", lock: "wallet", what: "Swap one coin for the other on a public venue.", asksItself: true },
  "devices.sign-out": { tier: "high", lock: "sign-out", what: "Sign a device out of this account.", asksItself: true },
  rollback: { tier: "high", lock: "rollback", what: "Put the previous file list back in place of the current one.", asksItself: true },
  "whoami.reveal": { tier: "high", lock: "reveal", what: "Print the NMTS key on this screen." },
  kit: { tier: "high", lock: "kit", what: "Write the NMTS key into a recovery kit file on this disk." },
  create: { tier: "high", what: "Create a new account under the Terms in force.", asksItself: true },
  // Beside `create`, because it is the same act aimed at a new account: it makes an account under
  //    the Terms in force, and the acceptance recorded for it is this caller's own. It does not ask
  //    itself — there is no version for anybody to type, so the gate takes the yes.
  "ai-account.create": { tier: "high", what: "Make a new account for an AI to work in, under the Terms in force." },
  "accept-terms.accept": { tier: "high", what: "Accept a new version of the Terms for this account.", asksItself: true },
  // High, and every road to it is this act — `public-code new --replace` too. Nothing brings a
  //    revoked code back, and whoever holds it can no longer send to this account through it. It
  //    asks itself because the question names the code — and never without a yes.
  "public-code.revoke": {
    tier: "high",
    what: "Revoke a public code of this account. Nobody can send to it again, and nobody can bring it back.",
    asksItself: true,
  },
  // ── ultra-high: permanent destruction ──
  "delete-account": { tier: "ultra-high", what: "Erase this account's server record, permanently.", asksItself: true },
  // The same erasure, aimed at an account this one made — the row, the files, the keys and the
  //    shares in both directions. It types the same sentence `delete-account` does.
  "ai-account.delete": {
    tier: "ultra-high",
    what: "Erase an AI account this one made, and everything in it, permanently.",
    asksItself: true,
  },
  erase: { tier: "ultra-high", what: "Erase files for good: the server's record and this account's key to them.", asksItself: true },
  "erase.release": {
    tier: "ultra-high",
    lock: "release-storage",
    what: "Erase files for good AND destroy the storage bought with credits under them.",
    asksItself: true,
  },
  "wallet.donate": { tier: "high", lock: "donate", what: "Send a gift to the developer from the wallet.", asksItself: true },
  // Reading the hall is `none` and listing a name is `medium`. The read signs nothing and asks
  //    nobody's wallet a question; setting a name PUBLISHES a name beside an address on a public
  //    page, which is undone by one more run of the same command but cannot be unseen.
  // `list` reads; `use` writes — it changes which address every later payment leaves from, on
  //    every device. Low rather than high because it signs nothing and moves nothing, and running
  //    it again puts the old number back.
  "wallet.use": { tier: "low", what: "Change which of this key's wallets pays for storage." },
  "wallet.hall": { tier: "none" },
  "wallet.hall.set": { tier: "medium", what: "Publish this name beside your wallet's address in the gift hall of fame." },
  "wallet.storage.reshape": { tier: "high", lock: "wallet", what: "Cut or join a storage resource the wallet holds. A signed transaction.", asksItself: true },
  "wallet.storage.give": { tier: "high", lock: "wallet", what: "Hand a storage resource to another address. Signed, and not undoable.", asksItself: true },
  // Both spend WAL. Until 2026-11-11 `buy` fell through to the bare `wallet` read, tier none, so
  //    an auto mode ran a WAL purchase without the gate knowing a payment was coming.
  "wallet.storage.buy": { tier: "high", lock: "wallet", what: "Buy a storage resource with WAL from the wallet. Signed, and not undoable.", asksItself: true },
  "wallet.storage.extend": { tier: "high", lock: "wallet", what: "Extend a user's files with WAL from the wallet. Signed, and not undoable.", asksItself: true },
} as const satisfies Record<string, Act>;

export type ActId = keyof typeof ACTS;

export const ACT_IDS = Object.keys(ACTS) as ActId[];

/**
 * Which act this command line performs. `null` only for a command the entry point does not know,
 * which it refuses on its own.
 */
export function actOf(args: ParsedArgs): ActId | null {
  const c = args.command;
  const sub = args.operands[0] ?? "";
  switch (c) {
    case null:
      return null;
    case "login":
      return args.plain ? "login.plain" : args.env ? "login.env" : "login";
    case "whoami":
      return args.reveal ? "whoami.reveal" : "whoami";
    case "devices":
      return args.signOut !== undefined ? "devices.sign-out" : "devices";
    case "wallet":
      if (sub === "storage") {
        const what = args.operands[1] ?? "";
        if (what === "buy") return "wallet.storage.buy";
        if (what === "extend") return "wallet.storage.extend";
        return what === "transfer" ? "wallet.storage.give" : what === "split" || what === "merge" ? "wallet.storage.reshape" : "wallet";
      }
      // `hall` reads until a name is named. `--name` and `--remove` both write the listing, so
      //    both land on the act that publishes; the bare command is a read like `wallet` itself.
      if (sub === "hall") return args.name !== undefined || args.remove ? "wallet.hall.set" : "wallet.hall";
      if (sub === "use") return "wallet.use";
      return sub === "send" ? "wallet.send" : sub === "swap" ? "wallet.swap" : sub === "donate" ? "wallet.donate" : "wallet";
    case "put":
      return args.pay === "wallet" ? "put.wallet" : args.pay === "evm" ? "put.evm" : "put";
    case "push":
      return args.pay === "wallet" ? "push.wallet" : args.pay === "evm" ? "push.evm" : "push";
    case "heavy":
      return sub === "fund" ? "heavy.fund" : "heavy";
    case "key":
      return sub === "new" ? "key.new" : sub === "show" ? "key.show" : sub === "revoke" ? "key.revoke" : "key";
    case "ai-account":
      return sub === "create" ? "ai-account.create" : sub === "delete" ? "ai-account.delete" : "ai-account";
    case "openers":
      return sub === "add" ? "openers.add" : sub === "remove" ? "openers.remove" : "openers";
    case "trial":
      return sub === "apply" ? "trial.apply" : "trial";
    case "credits":
      return sub === "transfer" ? "credits.transfer" : "credits";
    case "losses":
      return args.dismiss !== undefined ? "losses.dismiss" : "losses";
    case "public-code":
      // `--save [file]` first: its operand is a file name, not one of the verbs below.
      if (args.save) return "public-code";
      if (sub === "list") return "public-code.list";
      if (sub === "revoke" || (sub === "new" && args.replace !== undefined)) return "public-code.revoke";
      if (sub === "new") return "public-code.new";
      return args.publish ? "public-code.publish" : "public-code";
    case "handover":
      return sub === "make" ? "handover.make" : "handover";
    case "link":
      return sub === "make" ? "link.make" : sub === "revoke" ? "link.revoke" : "link";
    case "links":
      return sub === "revoke" ? "links.revoke" : sub === "revoke-all" ? "links.revoke-all" : "links";
    case "support":
      return sub === "send" || sub === "reply" ? "support.send" : "support";
    case "platform":
      return sub === "keygen" ? "platform.keygen" : "platform";
    case "on-collision":
      return sub === "" ? "on-collision" : "on-collision.set";
    case "padding":
      return sub === "" ? "padding" : "padding.set";
    case "deposit":
      return sub === "" ? "deposit" : "deposit.set";
    case "erase":
      return args.releaseStorage ? "erase.release" : "erase";
    case "tip":
      return sub === "" ? "tip" : "tip.set";
    case "accept-terms":
      return args.status ? "accept-terms" : "accept-terms.accept";
    default:
      return (ACT_IDS as readonly string[]).includes(c) ? (c as ActId) : null;
  }
}

/**
 * The hook `main.ts` calls once per run: find the act, pass it through the gate, and when the
 * gate itself has taken the yes, hand the command a `--yes` so it does not ask twice.
 * The gate is loaded only when there is an act: this file is on every run's path
 *    (`check:cli-startup`), and the gate reaches the consent and prompt modules.
 */
export async function gateArgs(args: ParsedArgs): Promise<void> {
  const act = actOf(args);
  if (act === null || args.dryRun) return;
  const { gate } = await import("./gate.ts");
  const passage = await gate(act, args);
  if (!passage.ask) args.yes = true;
}
