// The chain client: which Sui node a command talks to, over what, and what happens when it does not
// answer.
//
// Why this is its own file and not part of walrus.ts. `walrus.ts` holds the host tables, and it
//    is loaded by EVERY invocation including `nmts --help`. Importing the Sui SDK there pulled 150
//    modules into a command that prints text and exits — `deploy/check-cli-startup.mjs` measured it
//    and failed the build, which is exactly what that gate is for. The SDK is imported here, and
//    only the commands that actually reach the chain import this.
//
// gRPC-WEB, SINCE 2026-10-21. Sui removed JSON-RPC from its node software in October 2026, and every
//    host this tool used to ask answered only JSON-RPC. The SDK's `SuiGrpcClient` speaks gRPC-web over
//    `fetch`, so the failover below wraps the same `fetch` it always did — the path
//    (`/sui.rpc.v2.<Service>/<Method>`) is kept and only the host changes.
//
// Which failures move on is the browser's rule, copied here (`shared/lib/wallet/rpc-failover.ts`):
//    no connection, no reply in 20 s, any non-2xx, a body that is not gRPC, an endpoint
//    grpc-status. A signed transaction goes to one host only. Not a retrier: each host once.
import { SuiGrpcClient } from "@mysten/sui/grpc";

import { reachFetch } from "./reach.ts";
import { rpcFetch } from "./shared/lib/wallet/rpc-failover.ts";
import { graphqlHistory, SUI_GRAPHQL_URLS, type DeeperHistory } from "./shared/lib/wallet/address-history.ts";
import { SUI_RPC_HOSTS, suiRpcHosts } from "./walrus.ts";

/**
 * A Sui client for `network` that asks the network's hosts in order.
 *
 * One failover per client on purpose: a host that failed is paused for this client only, so one
 *   command's bad luck does not redirect every other; a paused host comes back when its pause ends.
 *
 * `format: "binary"` — protobuf bytes as they are; every host in the tables answers binary
 * (measured 2026-10-21), and the default text form base64s every message.
 */
export function suiClient(network: "testnet" | "mainnet"): SuiGrpcClient {
  const hosts = suiRpcHosts(network);
  return new SuiGrpcClient({
    network,
    baseUrl: hosts[0] ?? "",
    format: "binary",
    fetch: rpcFetch(hosts, { fetchImpl: reachFetch }),
  });
}

/**
 * Where a wallet's history OLDER than a gRPC node's few-week window is read — Sui's GraphQL service
 * (`shared/lib/wallet/address-history.ts` holds why and the measurements) — or `null` when this run
 * named its own Sui node: somebody who names a node is saying *that one*, and quietly asking a public
 * service as well would send their addresses somewhere they did not choose. The history answer then
 * says it is partial instead.
 */
export function deeperHistory(network: "testnet" | "mainnet"): DeeperHistory | null {
  const named = suiRpcHosts(network).join(" ") !== (SUI_RPC_HOSTS[network] ?? []).join(" ");
  return named ? null : graphqlHistory(SUI_GRAPHQL_URLS[network], (input, init) => reachFetch(input, init));
}
