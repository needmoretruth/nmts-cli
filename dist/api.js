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
import { adviseFor } from "./api-advice.js";
import { CLIENT_HEADER, clientHeaderValue } from "./client-id.js";
import { NmtsError } from "./errors.js";
import { isTransient, keepTrying } from "./net-retry.js";
import { reachFetch } from "./reach.js";
import { noteRequest } from "./run-log.js";
/** Default deadline for a request that is not moving file bytes. */
export const DEFAULT_TIMEOUT_MS = 30_000;
import { isRefusal } from "./api-refusal.js";
/** A refusal the server explained. Carries its code so a caller can branch without string matching. */
export class ServerError extends NmtsError {
    status;
    code;
    /** Seconds to wait. `Retry-After` is the only place the server sends it — never the body. */
    retryAfter;
    /**
     * Whatever the refusal carried beside its words — the two credit amounts a doubled release fee
     * is refused with, a limit that was hit, an address to go to.
     *
     * Not validated here. It arrives from the network and every reader checks the one field it
     *   wants before printing it; a narrower type would be a claim rather than a check.
     */
    details;
    constructor(status, refusal, nextStep, retryAfter = null) {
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
    status;
    constructor(status, message) {
        super(message, { exitCode: 1 });
        this.name = "HttpError";
        this.status = status;
    }
}
export async function request(base, path, options = {}) {
    if (!path.startsWith("/"))
        throw new NmtsError(`A request path must start with "/": ${path}`);
    // Repeated only where repeating is the same request. A read always is. A write is only when it
    //    carries an idempotency key, because a request that reached the server and died on the way
    //    back looks exactly like one that never arrived -- and guessing wrong there spends money
    //    twice. Everything else fails once and says so, exactly as it did before.
    const safeToRepeat = options.method === undefined ||
        options.method === "GET" ||
        options.idempotencyKey !== undefined;
    if (!safeToRepeat)
        return await once(base, path, options);
    return await keepTrying(() => once(base, path, options), {
        retryable: (error) => isTransient(error, error instanceof ServerError ? error.status : undefined),
        ...(options.onWait === undefined ? {} : { onWait: options.onWait }),
        ...(options.signal === undefined ? {} : { signal: options.signal }),
        ...(options.retryBudgetMs === undefined ? {} : { budgetMs: options.retryBudgetMs }),
    });
}
/** What a stand-in handed out by `bearerSource` starts with. Not a secret, and never sent. */
const SOURCE_MARK = "nmts-bearer-source:";
const sources = new Map();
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
export function bearerSource(source) {
    issued += 1;
    const bearer = `${SOURCE_MARK}${issued}`;
    sources.set(bearer, source);
    return { bearer, release: () => void sources.delete(bearer) };
}
/** The bearer one attempt sends: the text it was given, or what its source answers now. */
async function bearerFor(token) {
    if (token === undefined || !token.startsWith(SOURCE_MARK))
        return token;
    const source = sources.get(token);
    const refuse = (why) => new NmtsError(why, {
        exitCode: 3,
        nextStep: "Nothing was sent. The function passed as `delegation` has to answer the current token.",
    });
    if (source === undefined)
        throw refuse("This client's delegation source was released, so there is no token to send.");
    let answered;
    try {
        answered = await source();
    }
    catch (error) {
        // The source's own words, which are the caller's; never a token, because none was answered.
        throw refuse(`The delegation source failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (typeof answered !== "string" || answered.trim() === "")
        throw refuse("The delegation source answered no token.");
    return answered.trim();
}
/** One attempt. `request` above decides whether there may be another. */
async function once(base, path, options) {
    const { method = "GET", body, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
    // Asked BEFORE the deadline starts, so a source with a round trip of its own does not spend the
    //   request's time.
    const token = await bearerFor(options.token);
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), timeoutMs);
    if (options.signal)
        options.signal.addEventListener("abort", () => controller.abort(), { once: true });
    const headers = {
        // A refusal is JSON whatever was asked for, which is why it is named on every branch.
        accept: options.as === "text"
            ? "text/plain, text/markdown, */*"
            : options.as === "bytes"
                ? "application/octet-stream, application/json"
                : "application/json",
    };
    if (body !== undefined)
        headers["content-type"] = "application/json";
    if (token !== undefined && token.length > 0)
        headers["authorization"] = `Bearer ${token}`;
    if (options.idempotencyKey !== undefined)
        headers["idempotency-key"] = options.idempotencyKey;
    // The header name is the server's, spelled once. It is enforced inside `from_request_parts`,
    //    which sees headers and never a body — which is why the proof is a header and not a field.
    if (options.accountProof !== undefined)
        headers["x-nmts-account-proof"] = options.accountProof;
    // Which program this is, for the public use-by-client counts (`client-id.ts`). Not a credential.
    headers[CLIENT_HEADER] = clientHeaderValue();
    let response;
    try {
        // Built conditionally rather than passing `body: undefined`: with exactOptionalPropertyTypes
        //    the two are different, and a GET carrying an explicit undefined body is not the same
        //    request as a GET with no body at all.
        const init = { method, headers, signal: controller.signal };
        if (body !== undefined)
            init.body = JSON.stringify(body);
        response = await reachFetch(`${base}${path}`, init);
    }
    catch (error) {
        // The cause is named, not swallowed: "fetch failed" alone sends an agent looking at its own
        //    code. A timeout and a refused connection are different problems with different fixes.
        const timedOut = controller.signal.aborted;
        throw new NmtsError(timedOut ? `The server did not answer within ${timeoutMs}ms.` : `Could not reach ${base}.`, {
            exitCode: 1,
            nextStep: timedOut
                ? "The server may be slow or unreachable. Try again."
                : `Check the address and the network. Cause: ${failureCause(error)}`,
        });
    }
    finally {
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
    let parsed = null;
    if (text.length > 0 && !asText) {
        try {
            parsed = JSON.parse(text);
        }
        catch {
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
    if (raw !== null)
        return raw;
    if (asText)
        return { text, filename: filenameFrom(response.headers.get("content-disposition")) };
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
function filenameFrom(header) {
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
export function failureCause(error) {
    const parts = [];
    let at = error;
    for (let depth = 0; depth < 4 && at !== undefined && at !== null; depth++) {
        if (at instanceof Error) {
            const code = Reflect.get(at, "code");
            parts.push(typeof code === "string" && !at.message.includes(code) ? `${at.message} (${code})` : at.message);
            at = at.cause;
        }
        else {
            parts.push(String(at));
            break;
        }
    }
    return parts.join(": ");
}
