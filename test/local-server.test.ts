// Every CLI test server starts through `listenLocal` (local-server.ts), which turns off the idle
//    close that made requests fail under a loaded run. A new test file that listens by hand would
//    bring the flake back, and only on a busy machine, so this reads the sources and refuses it.
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("no CLI test listens on a port except through listenLocal", () => {
  const dir = new URL("./", import.meta.url);
  const offenders = readdirSync(dir)
    .filter((name) => name.endsWith(".ts") && name !== "local-server.ts" && name !== "local-server.test.ts")
    .filter((name) => /\.listen\(\s*0\s*,/.test(readFileSync(new URL(name, dir), "utf8")));
  assert.deepEqual(offenders, [], "start the server with listenLocal(server) from ./local-server.ts");
});
