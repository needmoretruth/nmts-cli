// Turning argv into a command and its options.
//
// No secret is ever an Option. There is no --code and no --api-key: on Linux any process can read
//    another's command line, and the shell records it. A test asserts no option name looks like one.
//
// An unknown Option is an error, not a shrug: `--serverr` must not silently talk to the live server.
//
// The options are a table, not a ladder of `if`s: the tables below are the only place an option
//    is spelled, so it cannot exist as `--x value` and not as `--x=value`.

import { NmtsError } from "./errors.ts";
import type { ParsedArgs } from "./arg-options.ts";

// Re-exported: every file of this tool takes the option type from `args.ts`, one path.
export type { ParsedArgs } from "./arg-options.ts";

/** Which field a value-taking option fills. */
const VALUE_OPTIONS = {
  "--server": "server",
  "--network": "network",
  "--out": "out",
  "--name": "name",
  "--to": "to",
  "--part-size": "partSize",
  "--on-collision": "onCollision",
  "--deposit": "deposit",
  "--find": "find",
  "--thumbnail-file": "thumbnailFile",
  "--media": "media",
  "--sort": "sort",
  "--epochs": "epochs",
  "--pay": "pay",
  "--storage": "storage",
  "--days": "days",
  "--until": "until",
  "--scope": "scope",
  "--scopes": "scopes",
  "--cap-wal": "capWal",
  "--cap-sui": "capSui",
  "--fee-cap": "feeCap",
  "--venue": "venue",
  "--slippage-bps": "slippageBps",
  "--index": "index",
  "--port": "port",
  "--accept-terms": "acceptTerms",
  "--accept-privacy": "acceptPrivacy",
  "--recheck": "recheck",
  "--dismiss": "dismiss",
  "--sent": "sent",
  "--expires": "expires",
  "--replace": "replace",
  "--as": "as",
  "--reason": "reason",
  "--size": "size",
  "--sign-out": "signOut",
  "--rename": "rename",
  "--category": "category",
  "--sub": "sub",
  "--message": "message",
  "--message-file": "messageFile",
  "--lang": "lang",
  // A path, never the key itself. `cli/test/args.test.ts` refuses option names that look like a
  //    credential and lists this one as the exception it is: what it names is a FILE, the shape
  //    this tool already recommends for every other secret (`NMTS_ACCOUNT_CODE_FILE`).
  "--sui-key-file": "suiKeyFile",
  // A PATH, like the one above: a business's server names the file holding a user's delegation token.
  "--delegation-file": "delegationFile",
  "--from": "from",
  // NMTS Heavy: which tier, and the self-paid path's knobs (developer mode).
  "--tier": "tier",
  "--copies": "copies",
  "--providers": "providers",
  "--evm-wallet": "evmWallet",
  "--account": "account",
  "--app": "app",
} as const satisfies Record<string, keyof ParsedArgs>;

/**
 * Which field an option that may be given more than once appends to.
 *
 * Its own table, so that "repeatable" is a property of the option rather than of the code that
 *    happens to read it. An option in the value table that a caller repeats today keeps only the
 *    last one, silently, which is the wrong answer for a list of values to remove.
 */
const LIST_OPTIONS = {
  "--omit": "omit",
} as const satisfies Record<string, keyof ParsedArgs>;

/**
 * Which field an option that MAY carry a value fills, with "" for a bare one.
 *
 * The value is taken only when it is a number. `--attach-log send` must not read `send` as a
 *    count and leave the command line without its action; every value this shape of option takes
 *    is a count, so "is it digits" is the whole question.
 */
const OPTIONAL_VALUE_OPTIONS = {
  "--attach-log": "attachLog",
  // It moved here on 2026-09-20, and the rule above is why it could. Every value `--wallet` has
  //    ever taken is a wallet NUMBER, so "is it digits" answers the whole question — and
  //    `nmts login --wallet --sui-key-file …` needs the bare form, which a value option refuses as
  //    a missing value. The two readers of the field already treat `""` as "not given"
  //    (`wallet-pay-index.ts`, `commands/extend.ts`), which is what the bare form means to them.
  "--wallet": "wallet",
} as const satisfies Record<string, keyof ParsedArgs>;

/** Which field a flag sets to true. */
const FLAG_OPTIONS = {
  "--help": "help",
  "-h": "help",
  "--version": "version",
  "-V": "version",
  "--json": "json",
  "--all": "all",
  "--force": "force",
  "--dry-run": "dryRun",
  "--thumbnail": "thumbnail",
  "--yes": "yes",
  "-y": "yes",
  "--publish": "publish",
  "--activity": "activity",
  "--plain": "plain",
  "--env": "env",
  "--status": "status",
  "--no-wait": "noWait",
  "--desc": "desc",
  "--hidden": "hidden",
  "--reveal": "reveal",
  "--phrase": "phrase",
  "--release-storage": "releaseStorage",
  "--print": "print",
  "--qr": "qr",
  "--board": "board",
  "--save": "save",
  "--remove": "remove",
  "--accept-extremes": "acceptExtremes",
  "--trust-server-tip-address": "trustServerTipAddress",
  "--long": "long",
  "--hide-name": "hideName",
} as const satisfies Record<string, keyof ParsedArgs>;

// Derived from the tables, not written again. A hand-kept list is how an option ends up tested
//    for one property and accepted with another. Every option that carries a value is in here,
//    whichever table it lives in — the test that refuses a secret-looking option name reads this.
export const OPTIONS_TAKING_A_VALUE = [
  ...Object.keys(VALUE_OPTIONS),
  ...Object.keys(LIST_OPTIONS),
  ...Object.keys(OPTIONAL_VALUE_OPTIONS),
];
export const FLAGS = Object.keys(FLAG_OPTIONS);

function isValueOption(token: string): token is keyof typeof VALUE_OPTIONS {
  return Object.hasOwn(VALUE_OPTIONS, token);
}

function isListOption(token: string): token is keyof typeof LIST_OPTIONS {
  return Object.hasOwn(LIST_OPTIONS, token);
}

function isOptionalValueOption(token: string): token is keyof typeof OPTIONAL_VALUE_OPTIONS {
  return Object.hasOwn(OPTIONAL_VALUE_OPTIONS, token);
}

function isFlag(token: string): token is keyof typeof FLAG_OPTIONS {
  return Object.hasOwn(FLAG_OPTIONS, token);
}

/** A whole number and nothing else. What an optional value is allowed to be. */
const DIGITS = /^[0-9]+$/u;

/** Add one more value to a repeatable option's field. */
function append(
  parsed: ParsedArgs,
  field: (typeof LIST_OPTIONS)[keyof typeof LIST_OPTIONS],
  value: string,
): void {
  const held = parsed[field];
  parsed[field] = held === undefined ? [value] : [...held, value];
}

/**
 * Every flag starts false. The key type is derived from the table, so a flag added above and
 * forgotten here stops the build — and written out one flag at a time rather than built at run
 * time, because a shape the compiler cannot see would let a new flag arrive as `undefined`.
 */
const FLAG_DEFAULTS: Record<(typeof FLAG_OPTIONS)[keyof typeof FLAG_OPTIONS], boolean> = {
  help: false, version: false, json: false, all: false, force: false, dryRun: false, thumbnail: false, releaseStorage: false,
  yes: false, publish: false, activity: false, plain: false, env: false, status: false,
  desc: false, hidden: false, reveal: false, phrase: false, print: false, qr: false, board: false,
  save: false, acceptExtremes: false, remove: false, noWait: false, trustServerTipAddress: false, long: false,
  hideName: false,
};

/**
 * An agent key's id is 12 characters of base64url, so one in 64 starts with a dash. `nmts key show -3wMMpnI66mZ`, copied
 * from `nmts key list`, was refused as an unknown option (2026-12-24).
 */
function isKeyId(parsed: ParsedArgs, token: string): boolean {
  return parsed.command === "key" && parsed.operands.length === 1
    && (parsed.operands[0] === "show" || parsed.operands[0] === "revoke") && /^[A-Za-z0-9_-]{12}$/.test(token);
}

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const parsed: ParsedArgs = { command: null, operands: [], ...FLAG_DEFAULTS };
  let index = 0;
  // Everything after `--` is a name, not an Option. Files in a drive are named by people and by
  //    other programs, and a name is allowed to start with a dash. Without this, `nmts rm -h`
  //    printed the help text and EXITED 0 — a silent false success on a deletion, for a path
  //    `nmts ls --json` had just handed the caller (2026-08-23).
  let optionsEnded = false;
  while (index < argv.length) {
    const token = argv[index];
    if (token === undefined) break;
    index += 1;

    if (optionsEnded) {
      parsed.operands.push(token);
      continue;
    }
    if (token === "--") {
      optionsEnded = true;
      continue;
    }
    if (isFlag(token)) {
      parsed[FLAG_OPTIONS[token]] = true;
      continue;
    }
    if (isListOption(token)) {
      const value = argv[index];
      if (value === undefined || (value.startsWith("-") && value !== "-")) {
        throw new NmtsError(`${token} needs a value after it.`, { exitCode: 2 });
      }
      index += 1;
      append(parsed, LIST_OPTIONS[token], value);
      continue;
    }
    if (isOptionalValueOption(token)) {
      const value = argv[index];
      if (value !== undefined && DIGITS.test(value)) {
        index += 1;
        parsed[OPTIONAL_VALUE_OPTIONS[token]] = value;
      } else {
        parsed[OPTIONAL_VALUE_OPTIONS[token]] = "";
      }
      continue;
    }
    if (isValueOption(token)) {
      const value = argv[index];
      // A lone `-` is a value, not an Option. It is how every tool spells "the standard
      //    streams", and `--out -` is what sends a fetched file to stdout instead of the disk.
      //    The rest of the test is unchanged and still catches `--out --force`, which is a
      //    missing value; this is the same exception the unknown-option check below already
      //    makes for a bare dash.
      if (value === undefined || (value.startsWith("-") && value !== "-")) {
        throw new NmtsError(`${token} needs a value after it.`, { exitCode: 2 });
      }
      index += 1;
      parsed[VALUE_OPTIONS[token]] = value;
      continue;
    }
    const equals = token.indexOf("=");
    if (equals > 0) {
      const head = token.slice(0, equals);
      if (isValueOption(head)) {
        parsed[VALUE_OPTIONS[head]] = token.slice(equals + 1);
        continue;
      }
      if (isListOption(head)) {
        append(parsed, LIST_OPTIONS[head], token.slice(equals + 1));
        continue;
      }
      if (isOptionalValueOption(head)) {
        parsed[OPTIONAL_VALUE_OPTIONS[head]] = token.slice(equals + 1);
        continue;
      }
    }
    if (token.startsWith("-") && token !== "-" && !isKeyId(parsed, token)) {
      throw new NmtsError(`Unknown option: ${token}`, {
        exitCode: 2,
        nextStep: `Run with --help to see the options this version accepts.`,
      });
    }
    if (parsed.command === null) parsed.command = token;
    else parsed.operands.push(token);
  }
  return parsed;
}
