// The half of storage-lease reasoning that never speaks to a network: when a lease runs out, when
// to start warning, and how much more time can still be bought. Numbers in, numbers out.
//
// Why it is not in `chain.ts` any more. The command-line tool has to answer the same questions,
//    and that file also imports the wallet client, which a command-line package cannot follow. So
//    the tool had a SECOND IMPLEMENTATION of this arithmetic, and the only thing a machine compared
//    between them was four threshold numbers. Comparing values does not stop two programs
//    computing different answers from them — and the answer here is printed on a screen where
//    somebody decides whether to spend money. This file is now copied byte for byte into that
//    package, so both programs run the same functions.
//
// Do not add an import here. The moment this file imports anything the copy cannot resolve, the
//    copy breaks and the tool goes back to writing its own. Everything that talks to the chain
//    belongs in `chain.ts`, which re-exports these names so callers need not know the split exists.
//
// And it is English, unlike most notes in this tree: these exact bytes are published in a
//    separate public repository, whose checks refuse Korean and refuse pointers into documents
//    nobody outside can read.
//
// PURE: not even a clock — `nowMs` is always passed in. That is what lets a plain test drive the
// branches a real network only reaches while it is changing epochs.

/** One blob's lease, as the chain currently has it. */
export interface BlobLease {
  /** Sui object id of the blob. */
  objectId: string;
  /** Unencoded size in bytes (Blob.size) — what the storage price is computed from. */
  size: number;
  /** The epoch the lease runs out at (Blob.storage.end_epoch). THE authoritative expiry. */
  endEpoch: number;
}

/** Where the network is now, how far ahead anyone may buy, and how long an epoch lasts. */
export interface EpochWindow {
  /** The epoch the network is in. */
  current: number;
  /**
   * How many epochs ahead of `current` a lease may reach — the protocol's
   * `storage_accounting::max_epochs_ahead`, read as the future-accounting ring length (that is
   * exactly what the Move function returns). Measured 53 on testnet, 2026-07-27.
   */
  maxAhead: number;
  /** One epoch's length in milliseconds (testnet 1 day · mainnet 14 days — read, not assumed). */
  durationMs: number;
  /**
   * When the current epoch began, in ms. Null while the network is mid-epoch-change, in which case
   * no date is shown at all — a wrong date on a screen about deletion is worse than no date.
   */
  startedMs: number | null;
}

/**
 * The wall-clock moment an epoch is reached, from the network's own epoch clock. Null when there
 * is no anchor to measure from.
 *
 * An ESTIMATE, and labelled as one wherever it is shown: epoch changes can run late, and the
 * measured history proves it (epoch 471 began 9 days later than `first_epoch_start` plus 470 × the
 * epoch length would put it). Never present this as the exact deletion time.
 */
export function epochDate(window: LeaseClock, epoch: number): Date | null {
  // `== null` catches undefined as well as null. `LeaseClock.startedMs` is optional, so a
  //    `=== null` test lets undefined through and the arithmetic produces an Invalid Date.
  if (window.startedMs == null || !Number.isFinite(window.durationMs)) return null;
  return new Date(window.startedMs + (epoch - window.current) * window.durationMs);
}

/**
 * The one piece of arithmetic every expiry surface stands on: how long until `epoch` arrives,
 * in ms from `nowMs`, as a RANGE.
 *
 * `epochDate` refuses to answer without an exact anchor (`startedMs`), and the network lives in
 * that state most of the time — so the extend sheet said "cannot be determined" over a file whose
 * end epoch and epoch length were both known. Not knowing exactly is not the same as knowing
 * nothing, and drawing one as the other loses a real answer. What IS known pins the moment to one
 * epoch's width: we are somewhere
 * inside epoch `current` and cannot tell how far in, so `epoch` arrives between (epoch−current−1)
 * and (epoch−current) epoch-lengths from now.
 *
 * `max` — (epoch−current) whole epochs — IS THE DEFECT. It is the OPTIMISTIC edge:
 * it silently assumes the current epoch has not started yet. On mainnet, where an epoch is
 * fourteen days, a file was told it had 28 days left when the chain said 23 (measured 2026-08-02,
 * 2026-08-02). Anything shown to a person about deletion takes `min` — it can only warn early,
 * never late — and the words beside it then say "or more" / "as early as", because a floor is not
 * a measurement.
 *
 * With an exact anchor both ends collapse onto one moment (`exact: true`). Null only when the
 * epoch length itself is missing — a window `readEpochWindow` never produces.
 */
function epochArrival(
  clock: LeaseClock,
  epoch: number,
  nowMs: number,
): { minMs: number; maxMs: number; exact: boolean } | null {
  if (!Number.isFinite(clock.durationMs) || clock.durationMs <= 0) return null;
  const ahead = epoch - clock.current;
  const started = clock.startedMs;
  if (started != null && Number.isFinite(started)) {
    const at = started + ahead * clock.durationMs - nowMs;
    return { minMs: at, maxMs: at, exact: true };
  }
  return {
    minMs: (ahead - 1) * clock.durationMs,
    maxMs: ahead * clock.durationMs,
    exact: false,
  };
}

/**
 * The window an epoch can arrive in — an answer even when the clock is only APPROXIMATE.
 *
 * The two ends are clamped at "now" only on the approximate branch, where a negative bound is an
 * artefact of not knowing how far into the current epoch we are. An anchored date that lands in the
 * past is a real answer (the lease ended on that day) and is returned as it is.
 */
export function epochDateBounds(
  clock: LeaseClock,
  epoch: number,
  nowMs: number,
): { earliest: Date; latest: Date; exact: boolean } | null {
  const a = epochArrival(clock, epoch, nowMs);
  if (a === null) return null;
  if (a.exact) {
    const at = new Date(nowMs + a.minMs);
    return { earliest: at, latest: at, exact: true };
  }
  return {
    earliest: new Date(nowMs + Math.max(0, a.minMs)),
    latest: new Date(nowMs + Math.max(0, a.maxMs)),
    exact: false,
  };
}

/**
 * Warn from here on. Two stages: a plain note, then a red one.
 *
 * They live here, not in the component that draws the banner (moved 2026-07-30). Two surfaces
 * now read them — the drive-wide banner (`ExpiryNotice`) and every file row's own status
 * (`lib/drive/file-status.ts`). A copy in each is how a banner ends up shouting "extend now" over
 * a list of rows that all say "sealed", with neither file looking wrong on its own.
 * A `.tsx` cannot hold them either: `node --test` reads plain `.ts` and not `.tsx`, so a constant
 * parked in a component is a constant no pure test can check.
 *
 * Both stages are DAYS, held against the earliest moment the term can end (`endsWithin`). They were
 * turned into epochs and compared as epochs until 2026-12-24, and on mainnet, where one epoch is
 * fourteen days, that lost both: every warning was already the urgent one (red, and past any
 * snooze) from the first day it showed, and a person who asked to be told 7 days ahead was told
 * nothing at all until the file was gone.
 *
 * The notice is NOT wider than what a default upload (`DEFAULT_UPLOAD_EPOCHS`, 2 epochs, the
 * owner's 28-day default) is born with on mainnet: a warning that is always on says nothing
 * (2026-12-12). `test/fresh-upload-warning.test.ts` holds the two together.
 */
export const NOTICE_DAYS = 14;
export const URGENT_DAYS = 3;

/**
 * Whether a term can end within `days` days of `nowMs`.
 *
 * Without an anchor the earliest moment is the start of the term's last epoch, so the answer turns
 * true early and never late: on mainnet, up to one epoch before the day the person asked for.
 */
export function endsWithin(epoch: number, clock: LeaseClock, nowMs: number, days: number): boolean {
  const a = epochArrival(clock, epoch, nowMs);
  if (a === null) return false;
  // A floor that lands on the very day is a term whose epoch has not turned yet, so it is still later than that.
  const limit = days * 24 * 60 * 60 * 1000;
  return a.exact ? a.minMs <= limit : a.minMs < limit;
}

/**
 * How many epochs past the current one a list must reach (exclusive) to hold every term that
 * `endsWithin` can say yes to, whatever part of the current epoch has passed. The server only
 * knows epochs; the days are decided here, on what it answers.
 */
export function epochsToAsk(days: number, durationMs: number): number {
  return Math.ceil((days * 24 * 60 * 60 * 1000) / durationMs) + 1;
}

/** The part of the epoch clock that turns an end epoch into a number of days. */
export interface LeaseClock {
  /** The epoch the network is in. */
  current: number;
  /** One epoch's length in ms — 1 day on testnet, 14 on mainnet. Read, never assumed. */
  durationMs: number;
  /**
   * When the current epoch began, when the network said so (`EpochChangeDone`). Absent or null ⇒
   * there is no anchor, and every figure derived from this clock is a FLOOR rather than a
   * measurement. Optional so a caller with only the two numbers above still type-checks; the real
   * clock (`EpochWindow`) always carries it.
   */
  startedMs?: number | null;
}

/** Whole days until a lease ends, and whether that number is a measurement or a floor. */
export interface DaysLeft {
  /** Rounded DOWN. Negative is a real answer — the epoch is already behind us. */
  days: number;
  /** False ⇒ `days` is a LOWER BOUND and the words beside it must say "or more". */
  exact: boolean;
}

/**
 * Whole days from now until `epoch` is reached, by the network's own epoch clock.
 *
 * The safe edge, not the optimistic one (fixed 2026-08-16). This used to be
 * `(epoch − current) × epochLength`, which ignores the time already spent inside the current epoch
 * — on mainnet that overstates the runway by up to fourteen days, and it did: 28 shown where the
 * chain said 23. Without an anchor the answer is now the floor of `epochArrival`'s `minMs`, and
 * `exact: false` tells the surface to say "N days or more" instead of making a flat claim.
 *
 * Never substitute `NETWORK.epochDays` for the clock here. That constant is the MAINNET basis
 * (14); using it on testnet, where an epoch is one day, would report 196 days over a file with
 * fourteen days to live.
 *
 * Null when the clock carries no usable epoch length — the caller says the period is unread rather
 * than counting days from a constant.
 */
export function daysLeftUntilEpoch(epoch: number, clock: LeaseClock, nowMs: number): DaysLeft | null {
  const a = epochArrival(clock, epoch, nowMs);
  if (a === null) return null;
  const dayMs = 24 * 60 * 60 * 1000;
  return { days: Math.floor(a.minMs / dayMs), exact: a.exact };
}

/** How much time is left, broken into the units a person reads off a clock. */
export interface TimeLeft {
  /** Whole days. */
  days: number;
  /** 0–23. */
  hours: number;
  /** 0–59. */
  minutes: number;
  /** 0–59. */
  seconds: number;
  /** Total milliseconds, floored at zero. */
  totalMs: number;
  /** False ⇒ this is a LOWER BOUND — the real moment is later, by up to one epoch. */
  exact: boolean;
}

/**
 * The same answer `daysLeftUntilEpoch` gives, down to the second.
 *
 * Why this exists: a day count is the right thing to glance at and the wrong thing to plan by
 * on the last day. "1 day left" covers everything from twenty-four hours to one minute, and by
 * then the only question left is whether there is time to deal with it tonight.
 *
 * It is the same edge as the day count, on purpose. Both take `epochArrival`'s `minMs`, so the
 *    two can never disagree: a countdown reading three hours under a label reading "2 days left"
 *    would be two numbers about one fact, and a person believes the reassuring one.
 *
 * Even exact is an estimate, and the direction is known: an epoch change can run LATE, never
 *   early, so this can only be early. Measured on mainnet 2026-08-25 — 36 epochs after the first,
 *   the accumulated drift was nine minutes.
 *
 * Null on the same input as `daysLeftUntilEpoch`: no usable epoch length.
 */
export function timeLeftUntilEpoch(
  epoch: number,
  clock: LeaseClock,
  nowMs: number,
): TimeLeft | null {
  const a = epochArrival(clock, epoch, nowMs);
  if (a === null) return null;
  const totalMs = Math.max(0, a.minMs);
  const seconds = Math.floor(totalMs / 1000);
  return {
    days: Math.floor(seconds / 86_400),
    hours: Math.floor(seconds / 3_600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
    totalMs,
    exact: a.exact,
  };
}

/**
 * The largest number of epochs these leases can ALL be extended by.
 *
 * The ceiling is per-blob: a lease may not end more than `maxAhead` epochs past the current one,
 * so the blob that already reaches furthest into the future is the binding one. Returns 0 when
 * nothing more can be bought yet — which is a real answer ("already paid as far ahead as the
 * network allows"), not an error.
 */
export function headroom(leases: readonly BlobLease[], window: EpochWindow): number {
  if (leases.length === 0) return 0;
  const furthest = Math.max(...leases.map((l) => l.endEpoch));
  return Math.max(0, window.current + window.maxAhead - furthest);
}

/**
 * The enum cases of the network's `epoch_state` that carry WHEN THE CURRENT EPOCH BEGAN.
 *
 * There are two of them, and reading only the first cost US a fortnight of precision. The Move
 *    enum has three cases: `EpochChangeSync` (a node count — a small integer, NOT a moment),
 *    `EpochChangeDone` (the moment this epoch's change happened), and `NextParamsSelected` (the
 *    same moment, kept after the next epoch's parameters are chosen). A network settles into the
 *    LAST of those and stays there, so an implementation that accepted `EpochChangeDone` alone
 *    threw the anchor away nearly always. Measured on mainnet 2026-08-25: epoch 37 reported
 *    `NextParamsSelected` holding 2026-08-11T15:08:58Z — exactly one epoch before its end. Without
 *    it `epochArrival` falls back to a range ONE WHOLE EPOCH wide (fourteen days on mainnet), and
 *    every surface that counts down to a deletion then says "as early as N days" — honest, and
 *    useless to somebody deciding whether to pay for more time.
 *
 * This is an allow-list, not a deny-list. `EpochChangeSync` carries a `u16`, which is finite and
 *    would happily become a date in 1970; and a case this code has not been taught must report NO
 *    anchor rather than guess. Losing precision costs a warning that comes early. Guessing costs a
 *    deleted file.
 */
export const EPOCH_START_VARIANTS: readonly string[] = ["EpochChangeDone", "NextParamsSelected"];

/**
 * When the current epoch began, in ms — or null when this reading cannot say.
 *
 * One of it, on purpose. Both the browser and the command-line tool read the same enum for the
 * same reason, and a second narrowing elsewhere would be a second answer to "has this epoch
 * settled" — the two would drift the day the protocol renames a case, and drift here is a wrong
 * deletion date on a screen where somebody spends money.
 *
 * Read by name rather than cast: a shape change in the protocol has to surface as "no anchor",
 * which costs precision, instead of as a NaN that becomes a date.
 */
export function epochStartedMs(epochState: unknown): number | null {
  if (typeof epochState !== "object" || epochState === null) return null;
  const kind: unknown = Reflect.get(epochState, "$kind");
  if (typeof kind !== "string" || !EPOCH_START_VARIANTS.includes(kind)) return null;
  const at = Number(Reflect.get(epochState, kind));
  // 0 is not a moment any epoch began at, and a negative one is a corrupted reading.
  return Number.isFinite(at) && at > 0 ? at : null;
}

/**
 * When a file actually runs out: the SOONEST end epoch across the blobs it rides on. Null when
 * there is no lease to read.
 *
 * Null is not a zero and not "now" (2026-07-28). The sheet that shows this used to
 * substitute the CURRENT epoch when the list was empty, and so printed today's date under "expires
 * on" above the sentence "after this date the file is deleted and cannot be recovered" —
 * telling someone their file dies today. The empty case is reached by real files: every part on
 * treasury-paid storage, or parts old enough to carry no on-chain object id, produce no targets
 * and therefore no leases. There is no epoch to report for those, so this reports none and the
 * caller shows nothing rather than a number it invented.
 *
 * SOONEST, not furthest: one expired blob is enough to make the file unreadable.
 */
export function soonestEnd(leases: readonly BlobLease[]): number | null {
  if (leases.length === 0) return null;
  return Math.min(...leases.map((l) => l.endEpoch));
}
