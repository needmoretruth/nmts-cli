// The one way a CLI test starts a server on this machine.
//
// No idle close. Node closes a kept-alive socket after five seconds of silence (`keepAliveTimeout`),
//    while the client's pool keeps the socket to reuse it. Under a loaded run, the gap between two
//    requests in one file passes five seconds, the client sends its next request down the socket the
//    server is closing, and it comes back as `fetch failed`: 「Could not reach http://127.0.0.1:…」.
//    It never happens to a file run alone. Seen in fake-drive.ts in the check chain (2026-09-07, fixed
//    there alone), then again on 2026-12-07 in balance-public-code and public-code-manage, which had
//    their own servers with the default. A test server has no reason to time anything out, so every
//    one is started here, and `local-server.test.ts` refuses a test file that listens any other way.
import type { Server } from "node:http";

/** Listen on a free port of 127.0.0.1 with no idle close; returns the base address. */
export async function listenLocal(server: Server): Promise<string> {
  server.keepAliveTimeout = 0;
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const address = server.address();
  if (address === null || typeof address !== "object") throw new Error("test server did not bind a port");
  return `http://127.0.0.1:${address.port}`;
}
