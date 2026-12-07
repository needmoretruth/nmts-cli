// Wallet sign-in without a terminal: the message, the signature's judgement, and the four doors an
// opener travels through — decided and handed back rather than printed.
//
// One implementation, four callers, which is the whole reason this entry exists. `nmts login
//    --wallet`, `nmts openers`, the SDK and a page are surfaces over these functions: the prompt,
//    the key file, the button, the exit code belong to them. A second implementation of "which
//    bytes are signed, what is compared, when the key bytes are wiped" would be a second place for
//    rules about the account's root secret to be got right — and the copy nobody re-reads is the
//    one that quietly disagrees.
//
// What a caller imports is this name — `@needmoretruth/nmts-cli/openers` — so the pieces in
//    `openers/` can be split and joined without a single caller changing. Nothing in the folder
//    reaches for `node:`: the SDK's browser entry bundles what this exports, and the one thing
//    that does touch a disk (reading a `suiprivkey1…` file) is the command line's own.
//
// And nothing in the folder keeps a signature. It is lent to one piece of work and dropped;
//    nothing exported from here answers with it, and `cli/test/openers.test.ts` proves that the
//    objects these functions return cannot reach one.

export type { OpenerHints } from "./openers/hints.ts";

export {
  fetchSlot,
  KIND_PASSKEY,
  KIND_WALLET,
  listOpeners,
  putOpener,
  removeOpener,
} from "./openers/doors.ts";
export type { OpenerAccess, OpenerInfo, OpenerListing } from "./openers/doors.ts";

export { openerMessage, withRepeatedSignature, withSignature } from "./openers/sign.ts";
export type { SignedMessage, SignWallet, WalletOpener, WalletSignature } from "./openers/sign.ts";

export {
  addWallet,
  refuseIfWalletOpensAnAccount,
  removeWallet,
  signInWithWallet,
  walletSlot,
} from "./openers/wallet.ts";
export type { AttachedWallet, WalletSignIn } from "./openers/wallet.ts";
