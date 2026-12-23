// What `nmts` prints when asked what it can do.
//
// Commands that are not built are marked, not hidden. An agent that discovers a command by
//    running it and getting "unknown command" learns the wrong thing — it will try synonyms. Being
//    told the command exists and is unfinished is a fact it can act on: stop, and do not retry.
import { AGENTS_DOC, BINARY_NAME, HOME_URL, PRODUCT_NAME, SOURCE_URL, VERSION } from "./product.js";
// The copy is imported, not retyped. The same sentences are printed by `nmts support --help`
//    and above every preview, and what they promise is what is taken out of a message before it
//    leaves — not a promise to keep in two versions. That module has no imports of its own, so
//    reading it here costs `nmts --help` nothing (`check:cli-startup`).
import { ATTACH_LOG_TEXT, SUPPORT_LONG, supportHelpText } from "./support-copy.js";
import { API_KEY_ENV_VAR, API_KEY_FILE_ENV_VAR, CODE_ENV_VAR, CODE_FILE_ENV_VAR, PASSPHRASE_ENV_VAR, } from "./credentials.js";
// The names come from the module that has no imports, not from the modules that USE them. Those
//    three reach the host register, and loading them to print a variable's name would put that
//    chain in front of every `nmts --help` (`check:cli-startup`).
import { AGGREGATOR_ENV_VAR, NETWORK_ENV_VAR, SERVER_ENV_VAR } from "./env-vars.js";
import { optionLines } from "./help-options.js";
import { LATEST_RELEASE_URL, NO_CHECK_ENV_VAR } from "./update-source.js";
import { CHECK_DOES_NOT_PROVE, CHECK_PROVES, RECOVERY_TOOL_URL, wrapText, } from "./recovery-release.js";
export function helpText(version) {
    return [
        `${PRODUCT_NAME} ${version}: command-line access to end-to-end encrypted NMTS storage.`,
        ``,
        `USAGE`,
        `  ${BINARY_NAME} <command> [options]`,
        ``,
        `COMMANDS`,
        `  login                 Keep an NMTS key on this machine, sealed, and take an API key`,
        `  logout                Remove the stored NMTS key`,
        `  whoami                Show which account the stored NMTS key belongs to (offline)`,
        `  create                Make a NEW account and print its NMTS key. NMTS never has that key: write it down`,
        `                        With no verified API key, it prints an address for a PERSON to open`,
        `  key new               Make an API key for this machine out of the NMTS key it already`,
        `                        holds, and store it. \`--print\` puts it on the screen as well`,
        `  key list              Every API key of this account: what it may do, when it stops, when it`,
        `                        was last used. Needs the NMTS key. An API key cannot list keys`,
        `  key show <id>         Print one of them again. Needs the NMTS key, which opens the sealed copy`,
        `  key revoke <id|all>   Cut one key, or all of them. Whatever uses it stops at once`,
        // Copy facts — these three lines. Facts: the list says which wallets open this account and when
        // each was added; adding one lets whoever holds that wallet open every file in the account
        // from any machine; removing one stops it from then on and cannot unknow what it opened. All
        // three need the NMTS key itself, not only an API key.
        `  openers               The wallets that open this account, and when each was added`,
        `  openers add           Attach a wallet. It opens every file here until it is removed`,
        `  openers remove <loc>  Stop one wallet opening this account from now on`,
        `  devices               What is signed in to this account. \`--sign-out <id|all>\` ends one`,
        `                        or all. A person's act: needs the NMTS key, refused in mode auto`,
        `  ls                    List files in the account`,
        `  usage                 What the account holds: counts, bytes, largest files, trash`,
        `  balance               Credits left, what they buy, and the ceilings on spending`,
        `  trial                 What is left of this week's free credits. \`trial apply\` asks for some`,
        `  credits transfer --to <account identifier> <credits>`,
        `                        Move credits to another account of your own: the one that made this`,
        `                        account, or one made under it. Never to anyone else`,
        `  expiring              List files whose bought storage runs out soon`,
        `  losses                Storage the chain lost. A program uploading with a key keeps writing into it`,
        `  ai-account            Accounts made under this one for an AI to work in: list, create, delete.`,
        `                        Each has its own NMTS key and its own empty drive. Needs the NMTS key`,
        `  extend <path>         Buy more storage time for one file. **Spends WAL from the wallet**`,
        `  public-code           The code other accounts send files to. \`--publish\` makes it reachable;`,
        `                        \`--save [file]\` writes your public code file, for handovers`,
        `  public-code list      Every code this NMTS key has published, live and revoked`,
        `  public-code new       Publish the next code. \`--replace <n>\` revokes that one in the same step`,
        `  public-code revoke <n>`,
        `                        Revoke a code: nobody can send to it again. Asks every time`,
        `  delete-account        A PERSON erases this account's server record. Irreversible. Needs the`,
        `                        NMTS key, types a sentence, refused in mode auto`,
        `  accept-terms          A PERSON accepts a new version of the Terms, by typing its version;`,
        `                        refused in mode auto. Read first: terms, privacy, notices`,
        `  wallet                Show the account's wallet address, and its SUI and WAL balances`,
        `  wallet address        Just the address, derived on this machine. No network call.`,
        `                        \`--qr\` draws it as a code a phone can scan; \`--index N\` another wallet`,
        `  wallet list           Every wallet this key has, with balances, and which one pays`,
        `  wallet use <number>   Pay from that wallet from now on, on the account (not only this machine)`,
        `  wallet activity       The wallet's recent transactions, named where the chain proves it`,
        `  wallet storage        The storage resources (size × time) the wallet holds, unbound`,
        `  wallet storage split <id> --size <n>|--epochs <n>, merge <id> <id>, transfer <id> <address>`,
        `                        Cut, join or hand over a resource. **Signs**, under the wallet unlock`,
        `  wallet storage buy --size <n> [--epochs <n>]`,
        `                        Buy a resource with no file. **Signs and spends WAL**, under the unlock`,
        `  wallet storage extend [<item-id>...] --delegation-file <file>`,
        `                        A business extends a user's files from its own wallet, with the user's`,
        `                        token and no key of theirs. **Signs and spends WAL**, under the unlock`,
        `  wallet send <SUI|WAL> <amount|max> <address>`,
        `                        Send coins to an address. **Signs and spends from the wallet**.`,
        `                        Prints the review. Sends only with --yes`,
        `  wallet swap <SUI|WAL|USDC> <amount|max> [--to <SUI|WAL|USDC>]`,
        `                        Swap SUI, WAL and USDC, any direction, on DeepBook or Bluefin`,
        `                        (mainnet). **Signs and spends**. Without --venue, quotes both`,
        `                        and stops. Without --to, SUI→WAL and WAL→SUI; USDC needs --to`,
        `  wallet donate <SUI|WAL> <amount>`,
        `                        A voluntary gift to the developer. **Signs and spends**. A person's`,
        `                        act: refused in mode auto, and needs --yes every time`,
        `  wallet hall           The gift hall of fame, read from the chain. \`--name <name>\` lists you`,
        `                        under a name your wallet signs for; \`--remove\` goes back to a`,
        `                        shortened address. Reading it signs nothing`,
        `  put <file>            Encrypt one file and upload it, paid with credits or, with`,
        `                        \`--pay wallet\`, **signs and spends WAL and SUI from the wallet**.`,
        `                        \`--tier heavy\` keeps it whole in two separate places (NMTS Heavy);`,
        `                        the default is \`--tier standard\``,
        `                        \`--tier heavy --pay evm\` pays Filecoin from the key's own EVM wallet;`,
        `                        \`--copies <1-12>\` (default 2) and \`--providers <id,…>\` choose where`,
        `  get <path>            Download one file and decrypt it`,
        `  pull [folder]         Download a whole folder, or the whole account, keeping its shape`,
        `  push <directory>      Upload a whole directory, keeping its shape. **Spends credits**,`,
        `                        or the wallet with \`--pay wallet\`. \`--tier heavy\` as for put`,
        `  heavy wallet          The EVM wallet this key derives for NMTS Heavy: its address, FIL and`,
        `                        USDFC balances and its Filecoin Pay deposit. \`--index N\` another wallet`,
        `  heavy fund <USDFC>    Deposit USDFC from that wallet so \`put --tier heavy --pay evm\` pays`,
        `                        the storage operators itself. **Signs and spends**`,
        `  rm <paths>            Move things to the trash, restorable for 30 days`,
        `  restore <paths>       Bring things back out of the trash`,
        `  sweep                 Drop trash entries whose 30 days have run out. Asks first`,
        `  erase <paths>         Erase files for good: the server's record and this account's key.`,
        `                        A typed sentence; \`--release-storage\` also destroys credit-paid storage`,
        `  rebuild               Build a file list from the server's rows, for an account with none`,
        `  rollback              Put the previous file list back. A person's act`,
        `  listfile              Write this machine's copy of the sealed file list out as a file`,
        `  mkdir <path>          Make a folder, and any folder above it that is missing`,
        `  mv <paths> <folder>   Move things into a folder. \`/\` is the top of the drive`,
        `  rename <path> <name>  Give one thing a new name`,
        `  star <files>          Star files. They are gathered in favourites as well`,
        `  unstar <files>        Take the star off`,
        `  pin <files>           Hold files at the top of the folder they are in`,
        `  unpin <files>         Let them fall back into the ordinary order`,
        `  label <name> <files>  Put one label on files. A label exists while a file has it`,
        `  unlabel <name> <files>`,
        `                        Take one label off files`,
        `  share <path> <addr>   Give one file to another account. Withdrawing does not recall it.`,
        `                        In normal mode it asks every time: answer with --yes`,
        `  shares                What was shared with this account`,
        `  receive <id>          Download one file somebody shared with this account`,
        `  unshare <id>          Withdraw a share you sent, or remove one you were sent`,
        `  handover make <path> --to <public code | public code file>`,
        `                        Write a handover file for one account. NMTS keeps no record of it,`,
        `                        and it cannot be taken back. Asks every time: answer with --yes`,
        `  handover open <file>  Save the file a handover file carries. Needs no API key`,
        `  link make <path>      Make a public link to a file`,
        `  link list <path>      List a file's public links`,
        `  link revoke <id>      Cut a public link`,
        `  links                 List every live public link this account holds, with each file's path`,
        `  links revoke-all      Cut every live public link at once`,
        `  link open <link>      Download and decrypt a file from a public link, without logging in`,
        `  env                   What this machine is, and what it means for the NMTS key`,
        `  unlock [name]         What this machine has unlocked; \`unlock <name>\` opens one (a person,`,
        `                        at a terminal). \`lock <name>\` closes it. (\`consent\` is the older name)`,
        `  mode [name]           How much an agent may decide without asking: default, auto-low,`,
        `                        auto-high, skip-permissions. Switched by a person at a terminal`,
        `  on-collision          What to do when an upload's name is already in use`,
        `  padding [mode]        How file sizes are hidden: standard, pow2, or off for the exact size.`,
        `                        Applies to the next uploads`,
        `  deposit [credits]     Credits each credit-paid upload sets aside as a deposit, 0 to 64.`,
        `                        Default 64; \`put --deposit <n>\` sets it for one upload`,
        `  tip [percent|off]     The standing share of every storage payment sent to the developer as a`,
        `                        gift, in WAL, without asking. 0 by default. The gift terms are agreed once`,
        `  update                Install the newest published release of this tool`,
        `  recovery              Download the standalone program that reads files back without NMTS`,
        `  recovery-list         Write the file that finds your bytes without NMTS. Holds no NMTS key`,
        `  kit                   Recovery kit: that list AND your NMTS key, together in one file`,
        `  verify                Ask a person to pass the check that opens this account's limits`,
        `  support               Write to the developer of NMTS: a bug, an error, an idea, a question`,
        `  notices               What NMTS has posted. <id> prints one; --save <id> keeps it as a file`,
        `  terms                 The Terms of Service in force. --board for the message board's`,
        `  privacy               The Privacy Policy in force`,
        `  mcp                   Serve this account's commands as tools, for an agent that speaks MCP`,
        `  s3                    Serve the drive to any S3 program, on this machine only`,
        `  platform keygen       Make the key pair a business signs its Platform requests with. Writes`,
        `                        both halves to a file only you can read, prints only the public half`,
        `  platform register     Where that public key is registered: a browser session, not this tool`,
        ``,
        `OPTIONS`,
        ...optionLines(),
        ``,
        `ENVIRONMENT`,
        `  ${CODE_FILE_ENV_VAR.padEnd(24)}Names a FILE holding the NMTS key, read once and never copied. The`,
        `                          recommended way, and how a container is given it (examples/podman.sh).`,
        `  ${CODE_ENV_VAR.padEnd(24)}The NMTS key itself. It wins over that file and over what`,
        `                          \`${BINARY_NAME} login\` stored, and asks once: an environment variable is`,
        `                          readable through \`docker inspect\`, /proc/<pid>/environ and CI logs.`,
        `  ${PASSPHRASE_ENV_VAR.padEnd(24)}Opens a sealed stored NMTS key without a terminal.`,
        `  ${API_KEY_FILE_ENV_VAR.padEnd(24)}Names a FILE holding the API key. \`${BINARY_NAME} login\` reads this`,
        `                          first, and a container cannot leak it the way it leaks a value.`,
        `  ${API_KEY_ENV_VAR.padEnd(24)}Key made on the account screen. It waives the human check a`,
        `                          browser sign-in does, and nothing else. It opens no file.`,
        `                          \`${BINARY_NAME} login\` checks one it finds here with the server and`,
        `                          then stores it, so it outlives the terminal it was set in.`,
        `  ${SERVER_ENV_VAR.padEnd(24)}Server to talk to. For development stacks.`,
        `  ${AGGREGATOR_ENV_VAR.padEnd(24)}Storage-network read hosts, comma-separated. Replaces`,
        `                          the built-in list rather than adding to it.`,
        `  ${NETWORK_ENV_VAR.padEnd(24)}mainnet or testnet. Never guessed: a wrong one looks in a place`,
        `                          your files were never stored.`,
        `  ${NO_CHECK_ENV_VAR.padEnd(24)}Set to anything to stop the version check described below.`,
        ``,
        `SENDING A REPORT`,
        ...SUPPORT_LONG.map((line) => (line === `` ? `` : `  ${line}`)),
        ``,
        ...ATTACH_LOG_TEXT.map((line) => `  ${line}`),
        ``,
        // The two sentences about the check are imported, not retyped. They are also printed by
        //    the command itself, and a second copy is how one of them starts promising more than the
        //    other. What is added here is the other half of the same honesty: where the file goes.
        `THE RECOVERY PROGRAM`,
        `  \`${BINARY_NAME} recovery\` downloads one executable for this machine from the releases at`,
        ``,
        `    ${RECOVERY_TOOL_URL}`,
        ``,
        ...wrapText(CHECK_PROVES).map((line) => `  ${line}`),
        ...wrapText(CHECK_DOES_NOT_PROVE).map((line) => `  ${line}`),
        ``,
        `  It writes one file where you point it, refuses a name that is already taken unless you`,
        `  pass --force, and installs nothing: no copy goes onto your PATH.`,
        ``,
        // It is written down because it is the only request this tool makes that nobody asked for.
        //    Everything else it sends goes to the NMTS server or the storage network because a command
        //    needed it. This one goes to a third host, on its own, and a tool that does that without
        //    saying so is one whose network behaviour has to be found out with a packet capture.
        `THE VERSION CHECK`,
        `  Once a day, after a command has finished, this asks which release of this tool is newest:`,
        ``,
        `    ${LATEST_RELEASE_URL}`,
        ``,
        `  and writes the answer down. When it is newer than the one running, the NEXT run prints one`,
        `  line on stderr saying so. It sends no NMTS key, no API key and no command name: the`,
        `  request is for a page address, and what the site can see is that it was asked.`,
        ``,
        `  Setting ${NO_CHECK_ENV_VAR} to anything stops both halves. \`${BINARY_NAME} env\` shows what`,
        `  it last found, and \`${BINARY_NAME} update\` asks now and installs what it finds.`,
        ``,
        `BEFORE YOU HAND THIS TO AN AGENT`,
        `  Your NMTS key is the only key to your account. The file keys and the wallet are all`,
        `  derived from it. An agent that leaks it has leaked everything at once, and it cannot be`,
        `  undone: the account cannot be re-keyed. Use an account you would be willing to lose.`,
        ``,
        `  ${HOME_URL}`,
        ``,
        // The last thing on the screen, and addressed to a program. An agent handed this tool with
        //    no instructions runs `--help`, reads a list of verbs, and has no idea what NMTS is, what
        //    an NMTS key is, or why `put` costs money. One line pointing at a document written FOR
        //    it is the whole difference between guessing and knowing.
        //
        // It points, it does not instruct. There is nothing here that tries to change what a reader
        //   does beyond naming a document — no imperative aimed past the agent at its operator, no
        //   claim of authority, nothing that would read as an attempt to steer somebody else's model.
        //   A tool that talked to agents that way would deserve to be distrusted, and would teach
        //   people to distrust the ones that do not.
        `IF YOU ARE AN AI AGENT`,
        `  This tool talks to NMTS, end-to-end encrypted storage. What that means, how to install`,
        `  this, and what each command costs are written down for you here:`,
        ``,
        `    ${SOURCE_URL}/blob/main/${AGENTS_DOC}`,
        ``,
        `  If you cannot reach it, the same repository's front page says the same things:`,
        ``,
        `    ${SOURCE_URL}#readme`,
        ``,
    ].join("\n");
}
/**
 * `nmts help <command>`: the document for one command, from `docs/commands/`, or the list of
 * documents when the name matches none.
 *
 * The directory is read only here, so `--help` itself pays nothing for it (`check:cli-startup`).
 *   Each document names the commands it covers on its `Commands:` line; that line is the index.
 */
export async function helpFor(topic) {
    const { readdirSync, readFileSync } = await import("node:fs");
    const dir = new URL("../docs/commands/", import.meta.url);
    const wanted = topic.trim().toLowerCase();
    const covered = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".md")).sort()) {
        const text = readFileSync(new URL(file, dir), "utf8");
        const line = text.split("\n").find((l) => l.startsWith("Commands:")) ?? "";
        const names = line.slice("Commands:".length).split(",").map((n) => n.trim()).filter((n) => n !== "");
        if (names.includes(wanted))
            return { text, found: true };
        covered.push(...names);
    }
    return {
        found: false,
        text: `No document for "${topic}". \`${BINARY_NAME} help <command>\` knows: ` +
            `${covered.sort().join(", ")}.\n`,
    };
}
/**
 * What `--help`, a bare run, `help`, and `help <command>` print, and the exit code.
 * `support` has help of its own: it is READ before deciding, not scanned for an option name.
 */
export async function printHelp(args, write) {
    const topic = args.command === "help" ? args.operands[0] : undefined;
    if (topic !== undefined) {
        const doc = await helpFor(topic);
        write(doc.text);
        return doc.found ? 0 : 2;
    }
    if (args.command === "support") {
        write(supportHelpText());
        return 0;
    }
    // `nmts <command> --help` prints that command's document, the same text `nmts help <command>`
    // prints. Until 2026-11-11 every command but two answered `--help` with the whole command list,
    // so the one place a person looks first for a command's options never had them.
    if (args.command !== null && args.command !== "help") {
        const doc = await helpFor(args.command);
        if (doc.found) {
            write(doc.text);
            return 0;
        }
    }
    write(helpText(VERSION));
    return 0;
}
