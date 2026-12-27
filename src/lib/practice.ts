// Practice state — the current subject/round/seed is persisted so a
// reload resumes the SAME question set (and QuizRunner resumes its
// saved session for that scope) instead of silently shuffling a new
// set. "New set" bumps the round and stores a fresh seed. Moved out of
// src/app/practice/page.tsx (Step 2 fixes) so the initial-state
// decision is a pure, unit-tested function.
//
// UI/UX3 §E.4 (Phase 3 §3) — per-subject resume. The SAME key now
// holds a v2 map, {version: 2, lastSubject, entries: {[subjectKey]:
// {round, seed}}}, so switching subjects no longer loses the previous
// subject's round/seed pointer (QuizRunner sessions were already
// per-scope). The old single-object shape {subjectKey, round, seed}
// is read forever: loadPracticeState migrates it to v2 and writes the
// v2 shape back immediately after a successful parse (the key is
// never deleted). A stored version > 2 is a future build's data:
// load returns a fresh in-memory map and the page's write effect must
// not overwrite it (hasUnknownPracticeVersion). This key stays out of
// the backup, as before.
export const PRACTICE_STATE_KEY = "etea_practice_state_next";

/** One subject's resume pointer (also resolvePracticeInitial's
 *  return shape, with the subject named). */
export type PracticeEntry = { round: number; seed: number };

export type PracticeState = { subjectKey: string; round: number; seed: number };

export type PracticeStateMap = {
  version: 2;
  lastSubject: string;
  entries: Record<string, PracticeEntry>;
};

function freshMap(fallbackSubject: string): PracticeStateMap {
  return { version: 2, lastSubject: fallbackSubject, entries: {} };
}

function isRecord(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === "object" && raw !== null && !Array.isArray(raw);
}

function isValidEntry(raw: unknown): raw is PracticeEntry {
  return (
    isRecord(raw) &&
    typeof raw.round === "number" &&
    Number.isFinite(raw.round) &&
    typeof raw.seed === "number" &&
    Number.isFinite(raw.seed)
  );
}

function isUsableSubjectKey(raw: unknown): raw is string {
  // "__proto__" & friends are never subject keys; skipping them also
  // keeps the sanitised entries object free of prototype tricks.
  return (
    typeof raw === "string" &&
    raw !== "" &&
    raw !== "__proto__" &&
    raw !== "constructor" &&
    raw !== "prototype"
  );
}

/** True when the stored value carries a numeric version newer than
 *  this build understands. Such a value must never be overwritten:
 *  load returns a fresh in-memory map and writes are skipped while
 *  it is present. Pure — safe on any parsed value. */
export function isUnknownPracticeVersion(raw: unknown): boolean {
  return isRecord(raw) && typeof raw.version === "number" && raw.version > 2;
}

function isOldShape(raw: unknown): raw is PracticeState {
  return (
    isRecord(raw) &&
    !isUnknownPracticeVersion(raw) &&
    isUsableSubjectKey(raw.subjectKey) &&
    typeof raw.round === "number" &&
    Number.isFinite(raw.round) &&
    typeof raw.seed === "number" &&
    Number.isFinite(raw.seed)
  );
}

function isV2Shape(raw: unknown): raw is { version: 2; lastSubject?: unknown; entries: Record<string, unknown> } {
  return isRecord(raw) && raw.version === 2 && isRecord(raw.entries);
}

/** UI/UX3 §E.4 — pure migration/sanitisation of a parsed stored
 *  value into the v2 map:
 *  - old single-object shape -> v2 with that subject's entry
 *    verbatim and lastSubject set to it (existing session preserved);
 *  - valid v2 -> sanitised copy: per-entry validation, a corrupt
 *    entry is dropped and other subjects survive; a corrupt
 *    lastSubject falls back, entries still survive;
 *  - anything else (garbage, wrong types, unknown version > 2) ->
 *    a fresh map for the fallback subject. Never throws. */
export function migratePracticeState(raw: unknown, fallbackSubject: string): PracticeStateMap {
  if (isV2Shape(raw)) {
    const entries: Record<string, PracticeEntry> = {};
    for (const [key, entry] of Object.entries(raw.entries)) {
      if (isUsableSubjectKey(key) && isValidEntry(entry)) {
        entries[key] = { round: entry.round, seed: entry.seed };
      }
    }
    return {
      version: 2,
      lastSubject: isUsableSubjectKey(raw.lastSubject) ? raw.lastSubject : fallbackSubject,
      entries,
    };
  }
  if (isOldShape(raw)) {
    return {
      version: 2,
      lastSubject: raw.subjectKey,
      entries: { [raw.subjectKey]: { round: raw.round, seed: raw.seed } },
    };
  }
  return freshMap(fallbackSubject);
}

/** True while storage holds a version > 2 practice value. The
 *  practice page's write effect checks this before every write and
 *  skips the write entirely, so a future build's data survives a
 *  downgrade untouched. Read-only; never throws. */
export function hasUnknownPracticeVersion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(PRACTICE_STATE_KEY);
    if (!raw) return false;
    return isUnknownPracticeVersion(JSON.parse(raw) as unknown);
  } catch {
    return false;
  }
}

/** Load the per-subject practice map. An old-shape stored value is
 *  migrated and the v2 shape written back immediately (only after a
 *  successful parse; the key is never deleted). A valid v2 value
 *  returns a sanitised copy. Garbage, absence, or an unknown
 *  version > 2 returns a fresh in-memory map and writes nothing —
 *  for version > 2 the stored bytes stay exactly as they were. */
export function loadPracticeState(fallbackSubject: string): PracticeStateMap {
  if (typeof window === "undefined") return freshMap(fallbackSubject);
  try {
    const raw = localStorage.getItem(PRACTICE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (isUnknownPracticeVersion(parsed)) return freshMap(fallbackSubject);
      const map = migratePracticeState(parsed, fallbackSubject);
      if (!isV2Shape(parsed) && isOldShape(parsed)) {
        // Migration write-back: preserve the existing session under
        // the v2 shape right away, even if no write effect follows
        // (e.g. the page opened in revise/adaptive mode).
        try {
          localStorage.setItem(PRACTICE_STATE_KEY, JSON.stringify(map));
        } catch {
          // Storage full/blocked: the in-memory map is still correct;
          // the page's write effect retries through safeWrite.
        }
      }
      return map;
    }
  } catch {
    // fall through to a fresh map
  }
  return freshMap(fallbackSubject);
}

/** Resolve the practice run's initial subject/round/seed from the
 *  ?subject= param (or a subject <select> switch — same rule) and
 *  the stored per-subject map (UI/UX3 §E.4):
 *  - a valid param subject restores ITS stored entry when present,
 *    else starts fresh (round 0, fresh seed) for that subject;
 *  - no/invalid param restores the lastSubject entry, else starts
 *    fresh for lastSubject; an invalid lastSubject falls back to
 *    fallbackSubject (restoring its entry when present).
 *  Return shape stays {subjectKey, round, seed} so the page's state
 *  wiring is unchanged. Pure: the caller supplies the fresh seed
 *  (Date.now()) so tests stay deterministic. A non-v2 argument is
 *  run through migratePracticeState first, so an old-shape value
 *  resolves exactly as it did before the map existed. */
export function resolvePracticeInitial(
  param: string,
  map: PracticeStateMap,
  isValidSubject: (key: string) => boolean,
  freshSeed: number,
  fallbackSubject = "islamiyat",
): PracticeState {
  const m = isV2Shape(map) ? map : migratePracticeState(map, fallbackSubject);
  const forSubject = (subjectKey: string): PracticeState => {
    const entry = m.entries[subjectKey];
    return isValidEntry(entry)
      ? { subjectKey, round: entry.round, seed: entry.seed }
      : { subjectKey, round: 0, seed: freshSeed };
  };
  if (param !== "" && isValidSubject(param)) return forSubject(param);
  if (isUsableSubjectKey(m.lastSubject) && isValidSubject(m.lastSubject)) {
    return forSubject(m.lastSubject);
  }
  return forSubject(fallbackSubject);
}
