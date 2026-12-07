// Talking to the NMTS server.
//
// This does not retry the human check. The browser's client answers a CLEARANCE_REQUIRED by
//    fetching a fresh captcha token and trying once more. In Node there is no captcha to fetch, so
//    that path posts an empty token, fails again, and the whole thing surfaces as "the API rejects
//    everything" with no mention of the real cause. Here a clearance refusal is returned as itself,
//    named, with the reason a command-line tool cannot satisfy it.
//
// Every request has a deadline. An agent runs this in a loop with no person watching; a request
//    that hangs forever is worse than one that fails, because nothing ever reports it.
//
// The token is never in a message, a URL or a log. It goes in one header and nowhere else.

import { adviseFor } from "./api-advice.ts";
import { CLIENT_HEADER, clientHeaderValue } from "./client-id.ts";
import { NmtsError } from "./errors.ts";
import { isTransient, keepTrying, type WaitReporter } from "./net-retry.ts";
import { reachFetch } from "./reach.ts";
import { noteRequest } from "./run-log.ts";

/** Default deadline for a request that is not moving file bytes. */
export const DEFAULT_TIMEOUT_MS = 30_000;

export type { ServerRefusal } from "./api-refusal.ts";
import type { ServerRefusal } from "./api-refusal.ts";
import { isRefusal } from "./api-refusal.ts";

/** A refusal the server explained. Carries its code so a caller can branch without string matching. */
export class ServerError extends NmtsError {
  readonly status: number;
  readonly code: string;
  /** Seconds to wait. `Retry-After` is the only place the server sends it — never the body. */
  readonly retryAfter: number | null;
  /**
   * Whatever the refusal carried beside its words — the two credit amounts a doubled release fee
   * is refused with, a limit that was hit, an address to go to.
   *
   * Not validated here. It arrives from the network and every reader checks the one field it
   *   wants before printing it; a narrower type would be a claim rather than a check.
   */
  readonly details: Readonly<Record<string, string | number>>;

  constructor(status: number, refusal: ServerRefusal, nextStep: string | null, retryAfter: number | null = null) {
    super(refusal.message, { exitCode: 1, nextStep });
    this.name = "ServerError";
    this.status = status;
    this.code = refusal.code;
    this.retryAfter = retryAfter;
    this.details = refusal.details ?? {};
  }
}

/**
 * A failure the server did NOT explain: a status with no refusal body behind it.
 *
 * It carries the status so a caller need not match on the message. The routes that serve
 *    documents answer 404 with an empty body for an id nothing has — there is no code to branch
 *    on, and "read the message and look for 404 in it" is how a refusal ends up being decided by
 *    a sentence somebody later rewrote. It extends `NmtsError` and changes nothing about how this
 *    failure is retried, reported or exited: only that a caller can now ask what the status was.
 */
export class HttpError extends NmtsError {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message, { exitCode: 1 });
    this.name = "HttpError";
    this.status = status;
  }
}

/**
 * A body the server sent as text, and the name its `Content-Disposition` gives that text.
 *
 * The name is the server's, not this tool's. A notice kept from a terminal and the same notice
 *    kept from the browser's download button should be the same bytes under the same name, and
 *    the only way to be sure of that is to take the name from the one place both clients read it.
 *    It is still a name that arrived over the network: whatever writes a file with it puts it
 *      through `safe-path.ts` first.
 */
export interface TextAnswer {
  readonly text: string;
  /** Null when the answer named no file. */
  readonly filename: string | null;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** Session bearer token. Sent in the Authorization header and nowhere else. */
  token?: string | undefined;
  timeoutMs?: number;
  signal?: AbortSignal | undefined;
  /**
   * Told before each wait between attempts, so a terminal can say the tool is waiting.
   *
   * Nothing is retried silently. A person watching and an agent reading the output both need to
   *    know the difference between a tool that is waiting and one that is stuck.
   */
  onWait?: WaitReporter;
  /**
   * How long to keep trying a request that is safe to repeat. Omit for the default.
   *
   * 0 means one attempt. That is what a caller measuring the shape of a single failure wants,
   *    and it is the only way to ask for it — there is no separate "no retry" flag to fall out of
   *    step with this one.
   */
  retryBudgetMs?: number;
  /**
   * Make this request safe to repeat.
   *
   * A narrow Option rather than arbitrary headers. The two calls that need it are the two that
   *    SPEND -- committing a file and reserving storage -- and a general header bag on a client
   *    that carries a bearer token is a way to send that token somewhere it was not meant to go.
   */
  idempotencyKey?: string;
  /**
   * Proof that this run holds the NMTS key, for the three routes that ask for one.
   *
   * A named Option, for the same reason `idempotencyKey` is one. A general header bag on a
   *    client that carries a bearer token is a way to send that token somewhere it was not meant
   *    to go; this is one field, filled by one module, and it reaches exactly one header.
   *
   * Its value is never in a message, a URL or a log. `account-proof.ts` says what it is and
   *    what it can still do if it leaks. The server refuses to log it either — see
   *    `ACCOUNT_PROOF_HEADER` in `api/src/auth/api_key_auth.rs`.
   */
  accountProof?: string;
  /**
   * What the answer is. Absent means JSON, which is what every `/v1` route sends.
   *
   * One Option rather than a second client. The site serves three documents as text — the
   *    notice board's rows, one notice, one legal document — and a separate fetch for them would
   *    be a second place holding the deadline, the retry rule, the run log and the refusal
   *    reading. Two of those going out of step is not hypothetical here: `check:cli-routes` exists
   *    because a command once called an address the server did not have, and it can only see
   *    calls that come through this function.
   *
   * `bytes` is that same Option for the one route that answers opaque bytes — the sealed opener
   *    slot (`GET /v1/opener/{locator}`), which is ciphertext on its way into a crypto boundary.
   *    Read as text it would go through a UTF-8 decoder, which silently replaces whatever is not
   *    valid: the slot would arrive altered and present as "this signature does not open this
   *    slot", which is the one refusal that must mean what it says.
   */
  as?: "text" | "bytes";
}


/**
 * One request to the NMTS server, returning parsed JSON or throwing a named refusal.
 *
 * `path` starts with `/v1/` for the API, or `/api/` for the three documents the site itself
 * serves. It is joined to the base without any normalising, so a caller cannot accidentally send
 * a request to a different host by passing an absolute URL.
 */
export async function request(
  base: string,
  path: string,
  options: RequestOptions & { as: "text" },
): Promise<TextAnswer>;
export async function request(
  base: string,
  path: string,
  options: RequestOptions & { as: "bytes" },
): Promise<Uint8Array>;
export async function request(base: string, path: string, options?: RequestOptions): Promise<unknown>;
export async function request(base: string, path: string, options: RequestOptions = {}): Promise<unknown> {
  if (!path.startsWith("/")) throw new NmtsError(`A request path must start with "/": ${path}`);
  // Repeated only where repeating is the same request. A read always is. A write is only when it
  //    carries an idempotency key, because a request that reached the server and died on the way
  //    back looks exactly like one that never arrived -- and guessing wrong there spends money
  //    twice. Everything else fails once and says so, exactly as it did before.
  const safeToRepeat =
    options.method === undefined ||
    options.method === "GET" ||
    options.idempotencyKey !== undefined;
  if (!safeToRepeat) return await once(base, path, options);
  return await keepTrying(() => once(base, path, options), {
    retryable: (error) => isTransient(error, error instanceof ServerError ? error.status : undefined),
    ...(options.onWait === undefined ? {} : { onWait: options.onWait }),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
    ...(options.retryBudgetMs === undefined ? {} : { budgetMs: options.retryBudgetMs }),
  });
}

/**
 * A bearer that is asked for at the moment of each request instead of being fixed when a client is
 * made: what a delegation token that runs out needs, the way an AWS credential provider is asked.
 * It may answer at once or after its own round trip; this module keeps no copy of what it answers.
 */
export type BearerSource = () => string | Promise<string>;

/** What a stand-in handed out by `bearerSource` starts with. Not a secret, and never sent. */
const SOURCE_MARK = "nmts-bearer-source:";
const sources = new Map<string, BearerSource>();
let issued = 0;

/**
 * Stand a source in for a bearer everywhere one is passed as text.
 *
 * A stand-in rather than a second parameter on every function. The credential travels as a
 *    string through every verb of this package — the file list, the upload, the download, the
 *    trash — and each of them hands it to `request` in the end. Resolving the stand-in HERE, per
 *    attempt, is what makes every one of those requests carry a token that is current when it
 *    leaves, including the ones an upload makes after it has already spent.
 *
 * `release` forgets the source; a request that still carries the stand-in afterwards is refused
 *   by name rather than sent without a credential.
 */
export function bearerSource(source: BearerSource): { bearer: string; release(): void } {
  issued += 1;
  const bearer = `${SOURCE_MARK}${issued}`;
  sources.set(bearer, source);
  return { bearer, release: () => void sources.delete(bearer) };
}

/** The bearer one attempt sends: the text it was given, or what its source answers now. */
async function bearerFor(token: string | undefined): Promise<string | undefined> {
  if (token === undefined || !token.startsWith(SOURCE_MARK)) return token;
  const source = sources.get(token);
  const refuse = (why: string): NmtsError =>
    new NmtsError(why, {
      exitCode: 3,
      nextStep: "Nothing was sent. The function passed as `delegation` has to answer the current token.",
    });
  if (source === undefined) throw refuse("This client's delegation source was released, so there is no token to send.");
  let answered: unknown;
  try {
    answered = await source();
  } catch (error) {
    // The source's own words, which are the caller's; never a token, because none was answered.
    throw refuse(`The delegation source failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (typeof answered !== "string" || answered.trim() === "") throw refuse("The delegation source answered no token.");
  return answered.trim();
}

/** One attempt. `request` above decides whether there may be another. */
async function once(base: string, path: string, options: RequestOptions): Promise<unknown> {
  const { method = "GET", body, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  // Asked BEFORE the deadline starts, so a source with a round trip of its own does not spend the
  //   request's time.
  const token = await bearerFor(options.token);

  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), timeoutMs);
  if (options.signal) options.signal.addEventListener("abort", () => controller.abort(), { once: true });

  const headers: Record<string, string> = {
    // A refusal is JSON whatever was asked for, which is why it is named on every branch.
    accept:
      options.as === "text"
        ? "text/plain, text/markdown, */*"
        : options.as === "bytes"
          ? "application/octet-stream, application/json"
          : "application/json",
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token !== undefined && token.length > 0) headers["authorization"] = `Bearer ${token}`;
  if (options.idempotencyKey !== undefined) headers["idempotency-key"] = options.idempotencyKey;
  // The header name is the server's, spelled once. It is enforced inside `from_request_parts`,
  //    which sees headers and never a body — which is why the proof is a header and not a field.
  if (options.accountProof !== undefined) headers["x-nmts-account-proof"] = options.accountProof;
  // Which program this is, for the public use-by-client counts (`client-id.ts`). Not a credential.
  headers[CLIENT_HEADER] = clientHeaderValue();

  let response: Response;
  try {
    // Built conditionally rather than passing `body: undefined`: with exactOptionalPropertyTypes
    //    the two are different, and a GET carrying an explicit undefined body is not the same
    //    request as a GET with no body at all.
    const init: RequestInit = { method, headers, signal: controller.signal };
    if (body !== undefined) init.body = JSON.stringify(body);
    response = await reachFetch(`${base}${path}`, init);
  } catch (error) {
    // The cause is named, not swallowed: "fetch failed" alone sends an agent looking at its own
    //    code. A timeout and a refused connection are different problems with different fixes.
    const timedOut = controller.signal.aborted;
    throw new NmtsError(
      timedOut ? `The server did not answer within ${timeoutMs}ms.` : `Could not reach ${base}.`,
      {
        exitCode: 1,
        nextStep: timedOut
          ? "The server may be slow or unreachable. Try again."
          : `Check the address and the network. Cause: ${failureCause(error)}`,
      },
    );
  } finally {
    clearTimeout(deadline);
  }

  // The answer is taken as bytes only where bytes were asked for, and even there a REFUSAL is
  //    decoded and read as JSON below: the server answers one of those however the request asked.
  const raw = options.as === "bytes" ? new Uint8Array(await response.arrayBuffer()) : null;
  const text = raw === null ? await response.text() : response.ok ? "" : new TextDecoder().decode(raw);
  // A text answer is only text when the server agreed. A refusal is JSON however the request
  //    asked, so a failing document fetch still goes through the reading below and still reaches
  //    the caller as a named refusal rather than as a page of HTML pretending to be a notice.
  const asText = options.as === "text" && response.ok;
  let parsed: unknown = null;
  if (text.length > 0 && !asText) {
    try {
      parsed = JSON.parse(text);
    } catch {
      // A non-JSON body from an NMTS route means something in front of it answered — a proxy, an
      // access page, an error page. Saying "invalid JSON" would point at the wrong thing.
      throw new NmtsError(`${base} answered ${response.status} with something that is not JSON.`, {
        exitCode: 1,
        nextStep: "Something in front of the server answered. Check the address.",
      });
    }
  }

  // The run log's one hook: here, where the outcome is known and nothing has yet been thrown.
  noteRequest(method, path, response.status, isRefusal(parsed) ? parsed.error.message : undefined);
  if (!response.ok) {
    if (isRefusal(parsed)) {
      const wait = response.headers.get("retry-after");
      throw new ServerError(response.status, parsed.error, adviseFor(parsed.error.code), wait !== null && /^\d+$/.test(wait.trim()) ? Number(wait) : null);
    }
    throw new HttpError(response.status, `${base} answered ${response.status}.`);
  }
  if (raw !== null) return raw;
  if (asText) return { text, filename: filenameFrom(response.headers.get("content-disposition")) };
  return parsed;
}

/**
 * The file name a `Content-Disposition` header gives a body, or null when it names none.
 *
 * The last segment and nothing else. This value came over the network and is on its way to a
 *    name on somebody's disk. `safe-path.ts` contains it as well, and this is the first of the
 *    two: a header saying `filename="../../etc/passwd"` must not survive even as far as being
 *    joined to a directory. Anything that reduces to nothing, `.` or `..` is treated as no name
 *    at all, which the caller answers by refusing rather than by inventing one.
 */
function filenameFrom(header: string | null): string | null {
  const quoted = header === null ? null : /filename="([^"]*)"/u.exec(header);
  const name = (quoted?.[1] ?? "").split(/[/\\]/u).at(-1) ?? "";
  return name === "" || name === "." || name === ".." ? null : name;
}

/**
 * What actually stopped a request, read down the error's `cause` chain.
 *
 * `fetch` throws `TypeError: fetch failed` for every network failure and keeps the real one in
 *   `cause` (`ECONNREFUSED`, `ECONNRESET`, `UND_ERR_SOCKET` "other side closed", a DNS miss). The
 *   outer message alone names nothing, which is what sent a flaky test hunt looking in the wrong
 *   place (2026-12-07): a refused connection and a socket closed mid request have different fixes.
 */
export function failureCause(error: unknown): string {
  const parts: string[] = [];
  let at: unknown = error;
  for (let depth = 0; depth < 4 && at !== undefined && at !== null; depth++) {
    if (at instanceof Error) {
      const code = Reflect.get(at, "code");
      parts.push(typeof code === "string" && !at.message.includes(code) ? `${at.message} (${code})` : at.message);
      at = at.cause;
    } else {
      parts.push(String(at));
      break;
    }
  }
  return parts.join(": ");
}

