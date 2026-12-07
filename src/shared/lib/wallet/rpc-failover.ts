// Moving on to the next chain service when one does not answer: all of it is in this file.
//   The browser (`sui-clients.ts`, `api/coin-icon`) and the command-line tool (`cli/src/sui-rpc.ts`,
//   copied by `deploy/gen-cli-shared.mjs`) share it. The chain service's counterpart is
//   `chain/src/rpc-urls.ts` with `endpoint-health.ts`.
//
// WHY (2026-09-01). Each network had ONE place to read the chain from, and
//    when it died, reading balances and transaction states stopped altogether (testnet, 2026-08-21,
//    eleven days).
//
// 2026-12-04: what moves on was widened, so that one failing company never stops a flow.
//    ✅ MOVES ON = a network error (refused, DNS), no reply from one host within 20 s, ANY status that is
//      not 2xx (a gRPC-web node answers even its refusals with HTTP 200 and a `grpc-status`, so a 403,
//      404, 410, 429, 5xx or Cloudflare 525 is a proxy or a closed door in front of it; measured
//      2026-12-03), a body that is not gRPC (a login wall or a CDN's HTML page served with 200, which the
//      transport would read as "invalid compression flag 60"), and a trailers-only reply whose
//      `grpc-status` says the HOST failed (UNKNOWN, DEADLINE_EXCEEDED, RESOURCE_EXHAUSTED, UNIMPLEMENTED,
//      INTERNAL, UNAVAILABLE).
//    Does not move on = a node's answer (any other `grpc-status`, a missing object included) and a
//      cancellation by the caller.
//    A signed transaction (`ExecuteTransaction`) is sent to ONE host, with no deadline from here: over
//      `fetch` "never connected" and "sent, reply lost" look the same (as in the chain service).
//      That host is the first in the order below, so it is never one the reads just saw fail.
//
// The order is the written order with the hosts that failed lately moved to the back. A failure pauses
//    a host for a minute, doubling with each failure in a row up to ten; a paused host is asked only when
//    every other one fails, and returns to its place when the pause ends. A dead host is skipped and a
//    recovered one is used again without anyone editing a list (the old "whoever answered stays first"
//    never noticed a recovered first host).
//
// Not a retrier. One request never asks the same host twice. When every host fails, the last failure
//   is thrown with its reason: swallowing it would make "no answer" look like "an empty answer".

/** How long one host may take to begin its reply (signed transactions excepted). Same as the chain service's `INDEX_ATTEMPT_MS`. */
export const RPC_ATTEMPT_MS = 20_000;
/** How long one failure pauses a host, and the longest pause. */
export const RPC_BASE_DOWN_MS = 60_000;
export const RPC_MAX_DOWN_MS = 10 * 60_000;

/** The one method sent to a single host: the one that submits a signed transaction. */
const SEND_ONCE = /\/sui\.rpc\.v2\.TransactionExecutionService\/ExecuteTransaction$/;

/** `grpc-status` codes that mean the host failed (they come in the headers of a trailers-only reply). */
const ENDPOINT_GRPC_STATUS: ReadonlySet<string> = new Set(["2", "4", "8", "12", "13", "14"]);

/** Is this reply the host's failure rather than a node's answer? The reason if so, else `null`. */
export function endpointFailure(res: Pick<Response, "status" | "headers">): string | null {
  if (res.status < 200 || res.status >= 300) return `HTTP ${res.status}`;
  const type = res.headers.get("content-type") ?? "";
  if (!type.startsWith("application/grpc")) return `HTTP ${res.status}, ${type === "" ? "no content type" : type}, not gRPC`;
  const grpc = res.headers.get("grpc-status") ?? "";
  return ENDPOINT_GRPC_STATUS.has(grpc) ? `grpc-status ${grpc}` : null;
}

/** Which host is paused until when. Each `rpcFetch` keeps one for its own list. */
function createPauses(now: () => number) {
  const marks = new Map<string, { until: number; failures: number }>();
  const until = (host: string): number => marks.get(host)?.until ?? 0;
  return {
    order(hosts: readonly string[]): string[] {
      const t = now();
      return [
        ...hosts.filter((h) => until(h) <= t),
        ...hosts.filter((h) => until(h) > t).sort((a, b) => until(a) - until(b)),
      ];
    },
    ok(host: string): void {
      marks.delete(host);
    },
    fail(host: string): void {
      const failures = (marks.get(host)?.failures ?? 0) + 1;
      const pause = Math.min(RPC_MAX_DOWN_MS, RPC_BASE_DOWN_MS * 2 ** Math.min(failures - 1, 16));
      marks.set(host, { until: now() + pause, failures });
    },
  };
}

/** The caller's signal and this attempt's deadline as one. Browsers without `AbortSignal.any` keep the caller's only. */
function attemptSignal(caller: AbortSignal | undefined, ms: number | null): AbortSignal | undefined {
  if (ms === null) return caller;
  const deadline = AbortSignal.timeout(ms);
  if (caller === undefined) return deadline;
  return typeof AbortSignal.any === "function" ? AbortSignal.any([caller, deadline]) : caller;
}

export interface RpcFetchOptions {
  /** What actually sends the request. The command-line tool passes its proxy-aware one; empty = `globalThis.fetch` at call time. */
  fetchImpl?: typeof fetch;
  attemptMs?: number;
  now?: () => number;
}

/**
 * One `fetch` over an ordered list of hosts.
 *
 * @param hosts in order of preference. Empty is the caller's mistake and is refused at once.
 */
export function rpcFetch(
  hosts: readonly string[],
  { fetchImpl, attemptMs = RPC_ATTEMPT_MS, now = Date.now }: RpcFetchOptions = {},
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  if (hosts.length === 0) throw new Error("rpcFetch: no host given");
  const pauses = createPauses(now);

  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const asked = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const once = SEND_ONCE.test(asked.pathname);
    const order = pauses.order(hosts);
    const tried = once ? order.slice(0, 1) : order;
    const caller = init?.signal ?? undefined;
    let lastError: Error | null = null;

    for (const [at, host] of tried.entries()) {
      const last = at === tried.length - 1;
      // The path and query stay; only the host changes.
      const target = new URL(asked.pathname + asked.search, host);
      const signal = attemptSignal(caller, once ? null : attemptMs);
      let res: Response;
      try {
        res = await (fetchImpl ?? globalThis.fetch)(target, { ...init, ...(signal === undefined ? {} : { signal }) });
      } catch (err) {
        if (caller?.aborted === true) throw err;
        pauses.fail(host);
        lastError = err instanceof Error ? err : new Error(String(err));
        continue;
      }
      const failure = endpointFailure(res);
      if (failure === null) {
        pauses.ok(host);
        return res;
      }
      pauses.fail(host);
      // The last host's trailers-only failure is returned as it is: the transport reads its grpc-status.
      //    A status number or a non-gRPC body is thrown in a sentence instead: the transport would turn a 500
      //    into a bare `UNKNOWN` and HTML into "invalid compression flag", and "the server failed" (worth
      //    waiting on) would look like "the node said no" (not).
      if (last && failure.startsWith("grpc-status")) return res;
      // Only frees the failed answer's body; if cancelling fails there is nothing left to do with it, and the next host is tried either way.
      await res.body?.cancel().catch(() => undefined);
      lastError = new Error(`${host} → ${failure}`);
    }
    throw lastError ?? new Error(`none of the ${hosts.length} chain hosts answered`);
  };
}
