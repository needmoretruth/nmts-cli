// Every test runs with the Node host in the register — loaded through `--import`, before any test
// file's own imports.
//
// The register is process-wide and so is this. Most test files import one module directly rather
//    than the package's entry point, which is what makes them fast and what means they never go
//    through the line in `index.ts` that puts the host there. Registering it in each of them would
//    be a hundred copies of one fact; `node --test` passes its own `--import` on to the worker it
//    runs each file in, so one line here covers all of them.
//
// It is the real node host, not a fake. What the tests keep is a real config directory under
//   `NMTS_CONFIG_DIR`, exactly as before the host existed, so nothing about what they prove moved.

// The engine it loads remembers each key's derivation for the rest of the process (./engine.ts).

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { registerHost } from "../src/host.ts";
import { nodeHost } from "../src/host-node.ts";
import { rememberDerivations } from "./engine.ts";

// One temporary folder for the run and one in it for each file, gone when the process ends: the tests
//   make theirs with `tmpdir()`, and one that failed or was stopped left them (12-23: 3,000 folders).
const tmp = mkdtempSync(join(tmpdir(), "nmts-cli-"));
process.env.TMPDIR = tmp;
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));

const node = nodeHost();
registerHost({ ...node, engine: { load: async () => rememberDerivations(await node.engine.load()) } });
