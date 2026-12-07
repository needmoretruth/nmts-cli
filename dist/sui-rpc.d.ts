import { SuiGrpcClient } from "@mysten/sui/grpc";
import { type DeeperHistory } from "./shared/lib/wallet/address-history.ts";
/**
 * A Sui client for `network` that asks the network's hosts in order.
 *
 * One failover per client on purpose: a host that failed is paused for this client only, so one
 *   command's bad luck does not redirect every other; a paused host comes back when its pause ends.
 *
 * `format: "binary"` — protobuf bytes as they are; every host in the tables answers binary
 * (measured 2026-10-21), and the default text form base64s every message.
 */
export declare function suiClient(network: "testnet" | "mainnet"): SuiGrpcClient;
/**
 * Where a wallet's history OLDER than a gRPC node's few-week window is read — Sui's GraphQL service
 * (`shared/lib/wallet/address-history.ts` holds why and the measurements) — or `null` when this run
 * named its own Sui node: somebody who names a node is saying *that one*, and quietly asking a public
 * service as well would send their addresses somewhere they did not choose. The history answer then
 * says it is partial instead.
 */
export declare function deeperHistory(network: "testnet" | "mainnet"): DeeperHistory | null;
