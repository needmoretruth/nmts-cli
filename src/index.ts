// The library surface of this package — what `import "@needmoretruth/nmts-cli"` hands a program.
//
// This is not the command. `main.ts` is what the `nmts` binary runs; nothing here parses
//    arguments, prints, prompts or exits. Everything re-exported below takes its inputs as values
//    and reports through return values and thrown `NmtsError`s, which is what lets another
//    package — the SDK, or somebody's own server — build on it without inheriting a terminal.
//
// Only modules that never touch a terminal are here. `code-access.ts`, `api-key.ts`,
//    `session.ts` and every `commands/*` file can stop to ask a person something, and a library
//    that stops to ask on somebody's server is a library that hangs. A program that wants the
//    NMTS key from the environment reads `credentials.ts` and decides for itself.
//
// This entry point is node's, and it says so by registering the node host on the way in. Every
//    program that imports this package is unchanged by the split: the engine is still found on
//    disk, state is still the same files under the same names, the environment is still read. What
//    is new is that the same modules also run in a page, through `portable.ts` and a host
//    registered there.
//
// The package's `exports` map names this file and a few of the modules below by subpath. A
//   module not named there is reachable through this file only; adding a subpath is a promise
//   that its shape stays put, so it is done on purpose and one at a time.

import { registerNodeHost } from "./host-node.ts";

// Before anything below can be called, and that is why it is a statement rather than something a
//    caller does. A module's imports run before its body, so by the time a program holds anything
//    from this file the host is in place — and no existing caller had to learn that there is one.
registerNodeHost();

// Everything that runs anywhere, with the reasons: `portable.ts`.
export * from "./portable.ts";

// Where a credential can come from on this machine. Reading is here; ASKING is not.
export {
  API_KEY_ENV_VAR,
  API_KEY_FILE_ENV_VAR,
  CODE_ENV_VAR,
  CODE_FILE_ENV_VAR,
  configDir,
  readSecretFile,
  resolveAccountCode,
  resolveApiKey,
} from "./credentials.ts";
export type { CredentialSource, ResolvedCode } from "./credentials.ts";

// This machine as a host: the engine on disk, state in the config directory, the real environment.
export { nodeHost, registerNodeHost, statePath } from "./host-node.ts";
export { engineDir } from "./engine-node.ts";

// Bytes in and out of the places only Node has: a file on a disk, and this process's own stdout.
export { fileSource } from "./upload-file-node.ts";
export { measureLocal } from "./upload-price-node.ts";
export { fileSink } from "./download-sink-node.ts";
