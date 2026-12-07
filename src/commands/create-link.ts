// `nmts create` without a key: the code is made here, and a PERSON finishes the account in a
// browser.
//
// Why this path exists. The other one needs an API key whose account had a person pass the
//    human check — which is fine once somebody has an account, and impossible for the first one.
//    So the tool makes the NMTS key on this machine, buys a one-time address with a proof of
//    work, and prints it. A person opens that address, types the code this printed, passes the
//    check, and the account is made at that moment. Nothing here can do it for them, and that is
//    the point rather than a limitation.
//
// The code never goes to the server, not even hashed. What is sent is the account id — a public
//    identifier derived one-way from the code — and nothing else. The pair that proves ownership
//    is derived IN THE BROWSER from what the person types there.
//
// The file is written before the address is asked for, the same rule the key path keeps: a full
//    disk must fail while there is nothing to lose. Unlike that path, a refusal afterwards does
//    NOT remove the file — nothing has been created yet, so the code is not "the key to an account
//    that may exist"; it is simply a code nobody has registered, and running again makes another.
//    Removing it would be deleting a file a person may already have copied somewhere.
//
// Nothing is stored on this machine. `nmts login` is what puts a code here, and it is a separate
//    act on purpose — see the header of `create.ts`.

import { createHash } from "node:crypto";
import { argon2id } from "hash-wasm";

import { request } from "../api.ts";
import { OutOfDate, solve as solveWork, type Hashes } from "../shared/lib/vendor/nmt-pow.ts";
import { NmtsError } from "../errors.ts";
import { isRecord } from "../guards.ts";
import { BINARY_NAME, HOME_URL } from "../product.ts";
import type { WalletOpener } from "../openers.ts";
import { newAccountCode, registrationProofOf } from "../registration.ts";
import { codeFileTarget, jsonNeedsAFile, writeCodeFile } from "./create-code-file.ts";

export interface CreateLinkOptions {
  server: string;
  network: string;
  out?: string | undefined;
  json?: boolean;
  /** Print the address and stop, instead of waiting for somebody to use it. */
  noWait?: boolean | undefined;
  write?: ((line: string) => void) | undefined;
  /**
   * `--wallet`: attach this wallet once a PERSON has finished the account in a browser.
   *
   * There is nothing to attach to before then. The account does not exist while the address is
   *    unused, so this happens at the end of the wait — and a `--no-wait` run, which returns
   *    before a person has been, says so rather than attaching to nothing.
   */
  wallet?: WalletOpener | undefined;
}

/** How often the status of a link is asked about, in milliseconds. */
const POLL_EVERY_MS = 3_000;

/** How long this waits before giving up on a person, in milliseconds. Matches the link's own life. */
const WAIT_FOR_MS = 30 * 60 * 1000;

/** Say "this is working" only if the work actually takes a moment. */
const QUIET_FOR_MS = 1_000;


export async function createThroughLink(options: CreateLinkOptions): Promise<number> {
  const say = options.write ?? ((line: string) => process.stdout.write(`${line}\n`));
  const { server, network } = options;

  // Every refusal that does not need the network happens first.
  const codeFile = codeFileTarget(options.out);
  if (options.json === true && codeFile === null) throw jsonNeedsAFile();

  // The wallet is asked before any of this is set in motion — the same order `create.ts` keeps,
  //    and for the same reason: a wallet that already opens an account cannot be attached to the
  //    one this link would make, and nobody should be sent to a browser to find that out.
  if (options.wallet !== undefined) {
    const { refuseIfWalletIsTaken } = await import("./openers-attach.ts");
    await refuseIfWalletIsTaken(server, options.wallet);
  }

  const code = await newAccountCode();
  const proof = await registrationProofOf(code);
  if (codeFile !== null) writeCodeFile(codeFile, code);

  // The challenge is asked for this account ID, so it comes after the code: the server signs it for
  //   the id, and one piece of work buys an address for that id and nothing else.
  const puzzle = await askForWork(server, proof.accountId);
  const work = await solve(puzzle, say);
  const answer: unknown = await request(server, "/v1/accounts/registration-links", {
    method: "POST",
    body: { account_id: proof.accountId, challenge: puzzle.challenge, answer: work },
  });
  const url = stringField(answer, "url");
  const expiresAt = stringField(answer, "expires_at");
  if (url === null) throw unexpected("an address");
  const linkId = url.slice(url.lastIndexOf("/") + 1);
  const statusUrl = `${server}/v1/accounts/registration-links/${linkId}`;

  if (options.json === true && codeFile !== null) {
    // No `account_code` field, and there never will be — see `create.ts`. And no waiting:
    //    machine-readable output is one object, and the address is worth nothing to the program
    //    reading it until it has handed it to a person. `status_url` is how it finds out what
    //    happened next.
    // `opener_attached` is false and says so rather than being absent. This path does not wait,
    //   so there is no account to attach a wallet to by the time it answers, and a program that
    //   asked for one has to be able to see that it did not happen.
    say(
      JSON.stringify({
        url,
        expires_at: expiresAt,
        code_file: codeFile,
        status_url: statusUrl,
        ...(options.wallet === undefined ? {} : { opener_attached: false }),
      }),
    );
    return 0;
  }

  sayTheAddress(say, url, expiresAt, server, network);
  await sayTheQr(say, url);
  if (options.noWait === true) {
    say(``);
    say(`Not waiting. To find out whether it was used:`);
    say(``);
    say(`  ${statusUrl}`);
    say(``);
    say(`It answers {"status":"pending"}, {"status":"done"} or {"status":"expired"}.`);
    // Copy facts — Fact: a wallet cannot be attached to an account that does not exist yet, so this
    // run did not attach one; `nmts openers add` does it once the account is there.
    if (options.wallet !== undefined) {
      say(``);
      say(`The wallet was NOT attached: there is no account to attach it to until somebody uses that`);
      say(`address. Run \`${BINARY_NAME} openers add --sui-key-file <file>\` once this account is signed in.`);
    }
    sayWhereTheCodeIs(say, codeFile, code);
    return 0;
  }

  say(``);
  say(`Waiting. This stops on its own when the address runs out.`);
  const finished = await waitForAPerson(server, linkId);
  if (!finished) throw nobodyCame(statusUrl);
  say(``);
  say(`Registered. The account exists now.`);
  sayWhereTheCodeIs(say, codeFile, code);
  // After the code is out — `create.ts` says why that order is the whole of it: the account
  //    exists by now, and a failure attaching a wallet must not take the only copy of its NMTS key
  //    down with it.
  if (options.wallet !== undefined) {
    const { attachWalletToNewAccount, sayWalletAttached } = await import("./openers-attach.ts");
    sayWalletAttached(say, await attachWalletToNewAccount({ server, code, wallet: options.wallet }));
  }
  sayWhatIsNext(say);
  return 0;
}

/** The puzzle this server is setting right now: the NMT kit's (`nmt-pow`), k sub-puzzles of `bits` zero bits. */
interface Puzzle {
  challenge: string;
  bits: number;
  k: number;
}

async function askForWork(server: string, accountId: string): Promise<Puzzle> {
  const answer: unknown = await request(
    server,
    `/v1/accounts/registration-challenge?account_id=${encodeURIComponent(accountId)}`,
  );
  const challenge = stringField(answer, "challenge");
  const bits = isRecord(answer) ? answer["difficulty_bits"] : null;
  const k = isRecord(answer) ? answer["k"] : null;
  if (challenge === null || !isCount(bits) || !isCount(k) || k < 1) {
    throw unexpected("a challenge");
  }
  return { challenge, bits, k };
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

// Argon2id (the server's v2 puzzle since 2026-12-05) is hash-wasm's, the reference C code in WebAssembly: Node ships
// scrypt but no Argon2id. SHA-256 (v1) is Node's own.
const hashes: Hashes = {
  sha256: (data) => createHash("sha256").update(data).digest(),
  argon2id: (password, salt, mKib) =>
    argon2id({ password, salt, parallelism: 1, iterations: 1, memorySize: mKib, hashLength: 32, outputType: "binary" }),
};

/**
 * The k numbers that do this challenge's work, space-separated.
 *
 * The rule is the NMT kit's (`../shared/lib/vendor/nmt-pow.ts`, a byte-identical copy of `~/nmt/kit/ts/nmt-pow.ts`),
 *    the same one the server checks with the kit's crate and the NMT Account asks at sign-up. It is not written out
 *    here again: a second copy of a rule is how two programs stop agreeing.
 *
 * At the difficulty this service sets it is 64 Argon2id tries of 5 MiB, well under a second on a computer; there
 *   is nothing else for this command to be doing meanwhile, and a progress bar over a number nobody can act on is
 *   noise. One line, and only if it is slow.
 */
async function solve(puzzle: Puzzle, say: (line: string) => void): Promise<string> {
  const started = Date.now();
  let said = false;
  const answer = await solveWork(puzzle, hashes, {
    progress: () => {
      if (!said && Date.now() - started > QUIET_FOR_MS) {
        say(`Preparing…`);
        said = true;
      }
    },
  }).catch((e: unknown) => {
    if (e instanceof OutOfDate) {
      throw new NmtsError(`The server asks for work this tool does not know.`, {
        exitCode: 1,
        nextStep: `Nothing was created. Update this tool (\`npm install -g ${BINARY_NAME}\`) and try again.`,
      });
    }
    throw e;
  });
  // Without a deadline the kit's solver always finishes; null would mean it was given one.
  if (answer === null) throw unexpected("a challenge that can be answered");
  return answer;
}

/**
 * Ask the server, every few seconds, whether somebody has used the address.
 *
 * `expired` ends the wait. The link's life and this deadline are the same thirty minutes, so a
 *   server that says "expired" is telling us the person did not come — waiting past that would be
 *   waiting for something that can no longer happen.
 */
async function waitForAPerson(server: string, linkId: string): Promise<boolean> {
  const deadline = Date.now() + WAIT_FOR_MS;
  for (;;) {
    const answer: unknown = await request(
      server,
      `/v1/accounts/registration-links/${linkId}`,
    );
    const status = stringField(answer, "status");
    if (status === "done") return true;
    if (status === "expired") return false;
    if (Date.now() >= deadline) return false;
    await new Promise((done) => setTimeout(done, POLL_EVERY_MS));
  }
}

function sayTheAddress(
  say: (line: string) => void,
  url: string,
  expiresAt: string | null,
  server: string,
  network: string,
): void {
  say(`A person has to finish this in a browser. Nothing on this machine can.`);
  say(``);
  say(`  ${url}`);
  say(``);
  say(
    expiresAt === null
      ? `Opening it asks for the NMTS key below, and for the check that says a person is here.`
      : `It works until ${expiresAt}. Opening it asks for the NMTS key below, and for the ` +
        `check that says a person is here.`,
  );
  say(`The account will exist on ${server} (${network}) the moment they finish.`);
}

/**
 * The address again, as something a phone can read.
 *
 * The same settings the browser's own codes use (`wallet address --qr`): medium error correction
 *   and a two-module quiet zone, without which many scanners see nothing at all.
 */
async function sayTheQr(say: (line: string) => void, url: string): Promise<void> {
  const { renderUnicodeCompact } = await import("uqr");
  say(``);
  for (const row of renderUnicodeCompact(url, { ecc: "M", border: 2 }).split("\n")) say(`  ${row}`);
}

/**
 * The code, last, with the one thing that has to be understood before it.
 *
 * Nothing follows it but what to do with it. A screen of next steps under an NMTS key is how
 *    a person scrolls past the only copy of it.
 */
function sayWhereTheCodeIs(
  say: (line: string) => void,
  codeFile: string | null,
  code: string,
): void {
  say(``);
  say(`⛔ THIS IS THE ONLY COPY OF THE NMTS KEY THAT WILL EVER EXIST.`);
  say(`   NMTS keeps a verifier and never the NMTS key. It cannot be reset, resent or replaced.`);
  say(`   Lose it and the account and every file in it are gone, for you and for NMTS.`);
  say(``);
  say(`   ${codeFile ?? code}`);
  say(``);
  say(
    codeFile === null
      ? `It is what the browser asks for, and what \`${BINARY_NAME} login\` stores on a machine.`
      : `That file holds it, readable by you alone. It is what the browser asks for.`,
  );
}

/**
 * The key is what makes the server answer this tool, and since 2026-09-05 the NMTS key this
 * machine already holds is enough to make one — no browser, no person at the account screen.
 */
function sayWhatIsNext(say: (line: string) => void): void {
  say(``);
  say(`Next: \`${BINARY_NAME} key new\` makes this machine's API key out of that NMTS key and stores it.`);
  say(`Nothing else is needed before the first \`${BINARY_NAME} put\`.`);
}

function nobodyCame(statusUrl: string): NmtsError {
  return new NmtsError(`The address ran out before anybody used it.`, {
    // 5 — "waiting on the person". Nothing went wrong and nothing is malformed; what is missing
    //    is an act only a person can perform.
    exitCode: 5,
    nextStep: [
      `No account was created, and the NMTS key that was made for it is now good for nothing.`,
      `Running \`${BINARY_NAME} create\` again makes a NEW NMTS key and a NEW address. It does not`,
      `resume this one.`,
      ``,
      `If somebody is finishing it right now, this says so: ${statusUrl}`,
    ].join("\n"),
  });
}

function unexpected(what: string): NmtsError {
  return new NmtsError(`The server did not answer with ${what}.`, {
    exitCode: 1,
    nextStep: `Nothing was created. This tool may be older than the server it is talking to.`,
  });
}

function stringField(answer: unknown, field: string): string | null {
  const value: unknown = isRecord(answer) ? answer[field] : null;
  return typeof value === "string" && value.length > 0 ? value : null;
}
