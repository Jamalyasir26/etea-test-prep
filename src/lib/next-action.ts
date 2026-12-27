// UI/UX Program 3 — greeting + ONE primary next action (DESIGN.md §A.1, §E.1).
//
// Pure logic only: no storage, no data import, no clock or randomness.
// Callers (the home page) read stored state themselves, pass plain inputs in,
// and render the returned key-based descriptor via t()/tf(). Time-dependent
// values (local hour, current timestamp) are inputs, never read here, so the
// module is deterministic and importable by plain-node tests via
// type-stripping (no enums, namespaces, parameter properties or aliases).

/** i18n keys for the time-of-day greeting (§A.1). */
export type GreetingKey =
  | "greetMorning"
  | "greetAfternoon"
  | "greetEvening"
  | "greetNight";

/**
 * Greeting key for a device-local hour (0-23, e.g. `new Date().getHours()`).
 * Boundaries (§A.1, inclusive start): 05-11 morning, 12-16 afternoon,
 * 17-20 evening, 21-04 night.
 *
 * Defensive, never throws: fractional hours are floored, out-of-range hours
 * wrap into 0-23, and a non-finite / non-number hour degrades to night
 * (the 21-04 bucket) rather than crashing the home header.
 */
export function greetingKeyForHour(hour: number): GreetingKey {
  if (typeof hour !== "number" || !Number.isFinite(hour)) return "greetNight";
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h <= 11) return "greetMorning";
  if (h >= 12 && h <= 16) return "greetAfternoon";
  if (h >= 17 && h <= 20) return "greetEvening";
  return "greetNight";
}

/** Which §E.1 priority rule produced the recommendation. */
export type NextActionKind =
  | "brand-new"
  | "resume"
  | "due-cards"
  | "revise"
  | "weak-subject"
  | "plan"
  | "fresh-cards"
  | "mock"
  | "practice";

/** Live (unsubmitted, unexpired) session the home page can resume. */
export type NextActionResume = {
  /** Deep link, e.g. "/mock/zam4" or "/practice?subject=maths". */
  href: string;
  /** Verbatim resume/continue label already built by the caller. */
  label: string;
  answered: number;
  total: number;
  /** Absolute deadline (epoch ms) for a timed mock, else null. */
  deadlineTs: number | null;
  /** Session mode if known (e.g. "trusted"); informational only — the
   *  timed reason line is driven by `deadlineTs`, not by mode. */
  mode?: string | null;
};

/** Weakest subject signal (from computeStats().weakest + drillHref). */
export type NextActionWeakest = {
  subject: string;
  /** Accuracy percent 0-100, unrounded; threshold uses the raw value. */
  accuracy: number;
  /** Questions answered in the subject. */
  total: number;
  /** Drill deep link built by the caller (drillHref(subject)). */
  href: string;
};

/**
 * Everything pickNextAction needs, all already derived on the home page.
 * Every field is optional so empty/partial input degrades down the priority
 * list instead of throwing (§E.1 fail-safe); the home page passes them all.
 */
export type NextActionInput = {
  /** False ONLY for a brand-new learner (no attempts, no flash reviews, no
   *  plan progress, no live session). Rule 0 fires only on explicit false,
   *  so a partial input that omits it never masquerades as brand-new. */
  returning?: boolean;
  resume?: NextActionResume | null;
  /** FSRS cards due now (buckets.due). Fresh cards do not count here. */
  due?: number;
  /** Never-reviewed flashcards (buckets.fresh). */
  fresh?: number;
  /** Total flashcard reviews so far (stats.flashReviewed). */
  flashReviewed?: number;
  /** Latest-record-wrong questions waiting (buildReviseQueue().length). */
  reviseCount?: number;
  weakest?: NextActionWeakest | null;
  /** Plan tasks done (x/63); only used to pick the plan title key. */
  planDone?: number;
  /** Next unchecked plan task text (already localised), or null. */
  nextTask?: string | null;
  /** Whole local days since the last mock, or null if none taken. */
  lastMockDaysAgo?: number | null;
  /** Whether the learner has any recorded attempts. */
  hasAttempts?: boolean;
  /** Current time (epoch ms) from the caller, used only to turn a resume
   *  deadline into remaining minutes. Without it the plain (untimed)
   *  resume reason is used — this module never reads the clock itself. */
  nowTs?: number | null;
};

export type NextActionParams = Record<string, string | number>;

/**
 * Recommendation descriptor. The caller renders:
 *   title  = `title` verbatim if present, else tf(titleKey, titleParams)
 *   reason = tf(reasonKey, reasonParams), plus " " + `reasonText` in a
 *            dir="auto" span when present (plan rule only: the reason is
 *            t("planNextLabel") followed by the task text, as today).
 * `titleKey` is null exactly when `title` carries the verbatim label
 * (resume rule, reusing the caller's existing resume/continue label).
 */
export type NextAction = {
  kind: NextActionKind;
  href: string;
  titleKey: string | null;
  title?: string;
  titleParams?: NextActionParams;
  reasonKey: string;
  reasonParams?: NextActionParams;
  reasonText?: string;
};

function count(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/**
 * Pick the ONE primary next action. Exact §E.1 priority order, first match
 * wins:
 *   0 brand-new (returning === false)            -> Practice
 *   1 live session (resume)                      -> that session
 *   2 FSRS due > 0                               -> Flashcards
 *   3 revise queue >= 5                          -> /practice?mode=revise
 *   4 weak subject (<60% over >=10 questions)    -> subject drill
 *   5 next plan task                             -> Plan
 *   6 fresh cards, never reviewed any            -> Flashcards
 *   7 mock none / stale >= 7 days (has attempts) -> Mocks
 *   8 default                                    -> Practice
 *
 * Never throws: null/undefined/non-object input and malformed fields are
 * sanitised and simply fail their rule, degrading toward rule 8 (or rule 0
 * when returning is explicitly false).
 */
export function pickNextAction(
  input: NextActionInput | null | undefined,
): NextAction {
  const src: NextActionInput =
    input && typeof input === "object" ? input : {};

  // 0. Brand-new learner: try a quiz before cards/plan (§E.1 rule 0).
  if (src.returning === false) {
    return {
      kind: "brand-new",
      href: "/practice",
      titleKey: "startHerePractice",
      reasonKey: "startHereFresh",
    };
  }

  // 1. Live session: absolute deadline + sunk progress beat everything.
  const resume = src.resume;
  if (resume && typeof resume === "object") {
    const href = nonEmptyString(resume.href);
    if (href) {
      const answered = count(resume.answered);
      const total = count(resume.total);
      const label = nonEmptyString(resume.label);
      const deadlineTs =
        typeof resume.deadlineTs === "number" &&
        Number.isFinite(resume.deadlineTs)
          ? resume.deadlineTs
          : null;
      const nowTs =
        typeof src.nowTs === "number" && Number.isFinite(src.nowTs)
          ? src.nowTs
          : null;
      // Timed reason only when remaining time is actually computable and
      // still positive; ceil so "about 1 minute left" never reads as 0.
      const timed = deadlineTs !== null && nowTs !== null && deadlineTs > nowTs;
      const action: NextAction = {
        kind: "resume",
        href,
        titleKey: label ? null : "resumeSession",
        reasonKey: timed ? "nextReasonResumeTimed" : "nextReasonResume",
        reasonParams: timed
          ? {
              answered,
              total,
              mins: Math.ceil((deadlineTs - nowTs) / 60000),
            }
          : { answered, total },
      };
      if (label) {
        action.title = label;
      } else {
        // Degraded malformed input (caller always passes a label): keep a
        // renderable key instead of an empty title.
        action.titleParams = { title: "" };
      }
      return action;
    }
  }

  // 2. FSRS due cards (fresh cards deliberately excluded here).
  const due = count(src.due);
  if (due > 0) {
    return {
      kind: "due-cards",
      href: "/flashcards",
      titleKey: "startHereCards",
      reasonKey: "nextReasonDue",
      reasonParams: { due },
    };
  }

  // 3. Revise queue, only once it is big enough to be a real drill.
  const reviseCount = count(src.reviseCount);
  if (reviseCount >= 5) {
    return {
      kind: "revise",
      href: "/practice?mode=revise",
      titleKey: "reviseDrillLink",
      reasonKey: "nextReasonRevise",
      reasonParams: { n: reviseCount },
    };
  }

  // 4. Weak subject: <60% AND >=10 questions, so small samples cannot
  //    hijack the primary action (weakest itself already requires >=5).
  const weakest = src.weakest;
  if (weakest && typeof weakest === "object") {
    const subject = nonEmptyString(weakest.subject);
    const accuracy =
      typeof weakest.accuracy === "number" &&
      Number.isFinite(weakest.accuracy)
        ? weakest.accuracy
        : null;
    const total = count(weakest.total);
    if (subject && accuracy !== null && accuracy < 60 && total >= 10) {
      return {
        kind: "weak-subject",
        href: nonEmptyString(weakest.href) ?? "/practice",
        titleKey: "nextActionDrill",
        titleParams: { subject },
        reasonKey: "nextReasonWeak",
        reasonParams: {
          subject,
          accuracy: Math.round(accuracy),
          total,
        },
      };
    }
  }

  // 5. Next unchecked plan task.
  const nextTask = nonEmptyString(src.nextTask);
  if (nextTask) {
    return {
      kind: "plan",
      href: "/plan",
      titleKey:
        count(src.planDone) === 0
          ? "startHerePlan"
          : "startHereContinuePlan",
      reasonKey: "planNextLabel",
      reasonText: nextTask,
    };
  }

  // 6. Fresh flashcards, only for a returning learner who has never
  //    reviewed one (after the first review, rule 2 governs).
  const fresh = count(src.fresh);
  if (fresh > 0 && count(src.flashReviewed) === 0) {
    return {
      kind: "fresh-cards",
      href: "/flashcards",
      titleKey: "startHereCards",
      reasonKey: "nextReasonFreshCards",
      reasonParams: { fresh },
    };
  }

  // 7. Mock recency: none taken yet, or last one >= 7 days ago.
  if (src.hasAttempts === true) {
    const days =
      typeof src.lastMockDaysAgo === "number" &&
      Number.isFinite(src.lastMockDaysAgo)
        ? Math.max(0, Math.floor(src.lastMockDaysAgo))
        : null;
    if (days === null) {
      return {
        kind: "mock",
        href: "/mock",
        titleKey: "startHereMock",
        reasonKey: "nextReasonMockNone",
      };
    }
    if (days >= 7) {
      return {
        kind: "mock",
        href: "/mock",
        titleKey: "startHereMock",
        reasonKey: "nextReasonMockStale",
        reasonParams: { days },
      };
    }
  }

  // 8. Default for a returning learner with nothing more urgent.
  return {
    kind: "practice",
    href: "/practice",
    titleKey: "startHerePractice",
    reasonKey: "startHereReturning",
  };
}
