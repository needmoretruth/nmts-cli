// The engine as the tests use it: loaded once per test process, and its key derivation remembered.
//
// `kdf_derive` is Argon2id at the production cost (NCF-3), and it is deterministic: one NMTS key
//    always derives the same bytes. A test file asks for the same key's derivation again and again
//    (every wallet address, every seal, every identity), and the suite spent most of its CPU there:
//    1,395 CPU seconds for one `npm test` on 2026-12-12, one file alone 39 s, nearly all inside the
//    engine (NMT nmt/web A51: the same work with far less CPU). Each distinct key is still derived
//    by the real engine once per process; a repeat gets a copy of those bytes. A copy, because every
//    caller wipes what it was given, and the next caller must not get zeros.
// What is remembered is never a refusal: an input the engine rejects is asked again every time.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { engineDir } from "../src/engine-node.ts";

// One memory for the process: the host hands out the engine on every call, and every load of it is the same engine.
const known = new Map<string, Uint8Array>();

/** The same engine, with `kdf_derive` answered from memory for a key it has already derived. */
export function rememberDerivations<T extends object>(glue: T): T {
  const derive: unknown = Reflect.get(glue, "kdf_derive");
  if (typeof derive !== "function") return glue;
  const remembered = (codeBytes: Uint8Array): Uint8Array => {
    const key = Buffer.from(codeBytes).toString("hex");
    let derived = known.get(key);
    if (derived === undefined) {
      const out: unknown = Reflect.apply(derive, glue, [codeBytes]);
      if (!(out instanceof Uint8Array)) throw new Error("kdf_derive gave no bytes");
      derived = out.slice();
      known.set(key, derived);
      return out;
    }
    return derived.slice();
  };
  return new Proxy(glue, {
    get: (target, name) => (name === "kdf_derive" ? remembered : Reflect.get(target, name)),
  });
}

let engine: Record<string, unknown> | null = null;

/** The engine with the functions the tool itself never calls too (sealing, the recovery's shapes). */
export async function loadTestEngine(): Promise<Record<string, unknown>> {
  if (engine !== null) return engine;
  const dir = engineDir();
  const glue: unknown = await import(pathToFileURL(join(dir, "nmts_crypto_wasm.js")).href);
  if (typeof glue !== "object" || glue === null) throw new Error("engine did not load");
  const init: unknown = Reflect.get(glue, "default");
  if (typeof init !== "function") throw new Error("engine has no initialiser");
  await init({ module_or_path: await readFile(join(dir, "nmts_crypto_wasm_bg.wasm")) });
  engine = rememberDerivations(glue as Record<string, unknown>);
  return engine;
}
