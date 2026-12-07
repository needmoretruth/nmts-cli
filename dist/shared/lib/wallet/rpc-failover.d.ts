/** How long one host may take to begin its reply (signed transactions excepted). Same as the chain service's `INDEX_ATTEMPT_MS`. */
export declare const RPC_ATTEMPT_MS = 20000;
/** How long one failure pauses a host, and the longest pause. */
export declare const RPC_BASE_DOWN_MS = 60000;
export declare const RPC_MAX_DOWN_MS: number;
/** Is this reply the host's failure rather than a node's answer? The reason if so, else `null`. */
export declare function endpointFailure(res: Pick<Response, "status" | "headers">): string | null;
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
export declare function rpcFetch(hosts: readonly string[], { fetchImpl, attemptMs, now }?: RpcFetchOptions): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
