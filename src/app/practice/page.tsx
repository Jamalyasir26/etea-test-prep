// Practice — topic quizzes, 20 per attempt by default (?count= sets
// the drill size, 5–20), shuffled, instant feedback.
//
// Phase 3 modes (?mode=): standard (default — today's behaviour plus
// an optional timer), revise (previously-wrong questions, across
// subjects, no subject selector), adaptive (weak-topic-weighted set
// for one subject, with a transparency line). Standard mode restores
// each subject's stored round/seed (UI/UX3 §E.4 per-subject map);
// revise/adaptive run on in-memory round/seed and never touch the
// stored standard state.
"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { findQuestionsByIds, hashSeed, isTrusted, mulberry32, shuffled, SUBJECT_LABELS, type Question } from "@/lib/data";
import { BANK_COUNTS, BANK_KEYS, loadBank } from "@/lib/banks";
import { lri, useLang } from "@/lib/i18n";
import {
  hasUnknownPracticeVersion,
  loadPracticeState,
  PRACTICE_STATE_KEY,
  resolvePracticeInitial,
  type PracticeStateMap,
} from "@/lib/practice";
import { buildAdaptiveSet, buildReviseQueue, computeTopicStats, type TopicStat } from "@/lib/practice-advance";
import { loadAttempts, loadReviews, safeWrite } from "@/lib/tracking";
import QuizRunner from "@/components/QuizRunner";
import { Suspense } from "react";

type PracticeMode = "standard" | "revise" | "adaptive";

function PracticeInner() {
  const { t, tf } = useLang();
  const params = useSearchParams();
  const initial = params.get("subject") ?? "";
  // Step 2b — ?count= sets the drill size (the Analysis page's "Run
  // 10-question drill" links here with count=10). Clamped to 5–20: a
  // smaller set is not a drill, and 20 is the standard set size. The
  // count is part of the session scope (only when it differs from the
  // default 20, so existing stored sessions keep working). The clamp
  // applies in all three modes.
  const countParam = Number(params.get("count") ?? "20");
  const count = Number.isFinite(countParam) ? Math.min(20, Math.max(5, Math.floor(countParam))) : 20;
  const subjects = useMemo(() => [...BANK_KEYS].sort(), []);
  // Phase 3 — mode is UI state initialised from ?mode=: revise |
  // adaptive | anything else = standard. Changing mode does NOT write
  // PRACTICE_STATE_KEY (see the gated write effect below).
  const modeParam = params.get("mode");
  const [mode, setMode] = useState<PracticeMode>(
    modeParam === "revise" ? "revise" : modeParam === "adaptive" ? "adaptive" : "standard",
  );
  // Step 2 fixes + UI/UX3 §E.4 — the initial subject/round/seed
  // resolve through one pure function (src/lib/practice.ts) over the
  // per-subject map: the bare URL restores the last subject's round +
  // seed, so a reload resumes the SAME set and the stored session. A
  // ?subject= naming another subject restores THAT subject's stored
  // entry when one exists, else starts fresh for it — either way the
  // other subjects' entries stay stored and resumable.
  const [practiceInit] = useState(() => {
    const stored = loadPracticeState(initial || "islamiyat");
    return resolvePracticeInitial(initial, stored, (k) => (BANK_KEYS as readonly string[]).includes(k), Date.now(), "islamiyat");
  });
  const [subjectKey, setSubjectKey] = useState(practiceInit.subjectKey);
  const [round, setRound] = useState(practiceInit.round);
  const [seed, setSeed] = useState(practiceInit.seed);
  // Phase 3 — revise/adaptive run on IN-MEMORY subject/round/seed
  // (fresh Date.now() seed at mount). They are never written to
  // PRACTICE_STATE_KEY, so switching modes never overwrites the
  // stored standard run's resume position.
  const [altSubjectKey, setAltSubjectKey] = useState(practiceInit.subjectKey);
  const [altRound, setAltRound] = useState(0);
  const [altSeed, setAltSeed] = useState(() => Date.now());

  useEffect(() => {
    // Phase 3 mode rule: ONLY standard mode writes PRACTICE_STATE_KEY.
    // Revise/adaptive use the in-memory round/seed above and must
    // never overwrite the stored standard state, so switching modes
    // never loses the standard run's resume position.
    if (mode !== "standard") return;
    // UI/UX3 §E.4 version guard: a stored version > 2 is a future
    // build's data — skip writes entirely while it is present, so it
    // is never overwritten by this build's v2 map.
    if (hasUnknownPracticeVersion()) return;
    // UI/UX3 §E.4 read-modify-write: re-read the stored map fresh
    // inside the effect and write the WHOLE map back with only this
    // subject's entry + lastSubject changed. Writing a single-entry
    // map from cached state would clobber another subject's entry
    // (e.g. one written by a second tab).
    const stored = loadPracticeState(subjectKey);
    const next: PracticeStateMap = {
      version: 2,
      lastSubject: subjectKey,
      entries: { ...stored.entries, [subjectKey]: { round, seed } },
    };
    // Stage 1 P1 Tier 2: safeWrite never throws on full/blocked storage.
    safeWrite(PRACTICE_STATE_KEY, JSON.stringify(next));
  }, [mode, subjectKey, round, seed]);

  const labelByKey: Record<string, string> = SUBJECT_LABELS;
  // Adaptive runs against its own (in-memory) subject; in standard
  // mode this is exactly today's subjectKey.
  const effSubjectKey = mode === "adaptive" ? altSubjectKey : subjectKey;
  const subjectLabel = labelByKey[effSubjectKey] ?? effSubjectKey;

  // Timed runs (standard + adaptive): OFF by default, 10 minutes when
  // enabled. When ON, the toggle appends :t<minutes> to the session
  // scope and the timed marker to the QuizRunner key so toggling
  // remounts; when OFF, both suffixes are empty, so scope and key are
  // byte-identical to the untimed form.
  const [timedEnabled, setTimedEnabled] = useState(false);
  const [timedMinutes, setTimedMinutes] = useState(10);
  const countScopeSuffix = count === 20 ? "" : `:c${count}`;
  const timedScopeSuffix = timedEnabled ? `:t${timedMinutes}` : "";
  const timedKeySuffix = timedEnabled ? `-t${timedMinutes}` : "";
  const standardScope = `practice:${subjectKey}:${round}${countScopeSuffix}${timedScopeSuffix}`;

  // Lazy bank: the subject's chunk loads on demand; QuizRunner mounts
  // only once it arrives (an empty question list must never create a
  // session fingerprint for this scope). A failed load shows a
  // failure state with retry instead of a blank page: offline, a
  // subject never opened online has no cached chunk yet. Revise mode
  // loads its questions by id (see below) and needs no bank chunk.
  const [bank, setBank] = useState<Question[] | null>(null);
  const [bankError, setBankError] = useState<"offline" | "error" | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  useEffect(() => {
    if (mode === "revise") {
      setBank(null);
      setBankError(null);
      return;
    }
    let live = true;
    setBank(null);
    setBankError(null);
    loadBank(effSubjectKey).then(
      (b) => {
        if (live) setBank(b);
      },
      () => {
        if (live)
          setBankError(
            typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error",
          );
      },
    );
    return () => {
      live = false;
    };
  }, [mode, effSubjectKey, retryNonce]);

  // Standard sampling — unchanged: seeded shuffle of the bank, first
  // `count` questions.
  const questions = useMemo(() => {
    const rand = mulberry32(hashSeed(`${subjectKey}-${round}-${seed}`));
    return shuffled(bank ?? [], rand).slice(0, count);
  }, [bank, subjectKey, round, seed, count]);

  // ---- Adaptive: topic stats from stored attempts, refreshed on
  // every new set (round/seed bump) so a just-finished run counts.
  // The statsHash pins the set to the stats it was built from: the
  // QuizRunner key carries it, so a stats change remounts.
  const [topicStats, setTopicStats] = useState<TopicStat[]>([]);
  const [topicStatsReady, setTopicStatsReady] = useState(false);
  useEffect(() => {
    if (mode !== "adaptive") return;
    setTopicStats(computeTopicStats(loadAttempts()));
    setTopicStatsReady(true);
  }, [mode, altRound, altSeed]);
  const statsHash = useMemo(
    () => hashSeed(topicStats.map((s) => `${s.topic}:${s.correct}/${s.total}`).join("|")),
    [topicStats],
  );
  const adaptiveSeed = `${altSubjectKey}-${altRound}-${altSeed}-${statsHash}`;
  const adaptiveQuestions = useMemo(
    () => buildAdaptiveSet({ bank: bank ?? [], topicStats, count, seed: adaptiveSeed }),
    [bank, topicStats, count, adaptiveSeed],
  );
  const adaptiveScope = `practice:adaptive:${altSubjectKey}:${altRound}${countScopeSuffix}${timedScopeSuffix}`;

  // ---- Revise: derive the queue from stored attempts, take the first
  // `count` ids, load those questions by id. Missing ids are skipped
  // silently by findQuestionsByIds, never a crash; an empty queue (or
  // all ids missing) renders the empty state and never mounts
  // QuizRunner, so no session fingerprint is created for an empty
  // list. The queue spans subjects, so the revise QuizRunner gets no
  // `subject` prop: that keeps its session fingerprint
  // language-stable, while per-question subjects are still recorded
  // via perSubject/itemRecords.
  const [reviseNonce, setReviseNonce] = useState(0);
  const [reviseRetryNonce, setReviseRetryNonce] = useState(0);
  const [reviseQueueIds, setReviseQueueIds] = useState<string[]>([]);
  const [reviseQueueLength, setReviseQueueLength] = useState(0);
  const [reviseQuestions, setReviseQuestions] = useState<Question[] | null>(null);
  const [reviseError, setReviseError] = useState<"offline" | "error" | null>(null);
  useEffect(() => {
    if (mode !== "revise") return;
    let live = true;
    setReviseQuestions(null);
    setReviseError(null);
    const queue = buildReviseQueue(loadAttempts());
    const queueIds = queue.slice(0, count).map((e) => e.questionId);
    setReviseQueueIds(queueIds);
    setReviseQueueLength(queue.length);
    if (queueIds.length === 0) {
      setReviseQuestions([]);
      return;
    }
    findQuestionsByIds(queueIds).then(
      (qs) => {
        if (live) setReviseQuestions(qs);
      },
      () => {
        if (live)
          setReviseError(
            typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error",
          );
      },
    );
    return () => {
      live = false;
    };
  }, [mode, count, reviseNonce, reviseRetryNonce]);
  const queueHash = hashSeed(reviseQueueIds.join(","));

  // Stage 1 P0.2 — the results screen shows "Provisional — not verified"
  // unless every question in this set is owner-reviewed/approved.
  const [reviews] = useState(() => loadReviews());
  const overrides: Record<string, string> = {};
  for (const [qid, r] of Object.entries(reviews)) overrides[qid] = r.reviewStatus;
  const activeQuestions =
    mode === "revise" ? (reviseQuestions ?? []) : mode === "adaptive" ? adaptiveQuestions : questions;
  const allItemsVerified = activeQuestions.length > 0 && activeQuestions.every((q) => isTrusted(q, overrides));

  function newSet() {
    // Revise re-derives the queue from the latest attempts; standard
    // and adaptive bump round + fresh seed (adaptive's are in-memory).
    if (mode === "revise") {
      setReviseNonce((n) => n + 1);
      return;
    }
    if (mode === "adaptive") {
      setAltRound((r) => r + 1);
      setAltSeed(Date.now());
      return;
    }
    setRound((r) => r + 1);
    setSeed(Date.now());
  }

  // Adaptive transparency: weakest-first (computeTopicStats sorts
  // accuracy ascending), top 3 topics with a real sample (total >= 3)
  // below 70% accuracy. The localized line carries {topics}; tf
  // substitutes inline, so the English names are isolated in a
  // dir="ltr" span by splitting the rendered line on the joined
  // names. If a translation ever drops the placeholder, the line
  // renders as-is.
  const weakTopics = topicStats.filter((s) => s.total >= 3 && s.accuracy < 70).slice(0, 3);
  const weakNames = weakTopics.map((s) => s.topic).join(", ");
  const pickedLine = weakTopics.length > 0 ? tf("adaptivePickedLine", { topics: weakNames }) : "";
  const pickedParts = weakTopics.length > 0 ? pickedLine.split(weakNames) : [pickedLine];

  // UI/UX Program 4 (DESIGN.md §3.4): setup controls are segmented
  // chips — 44px targets (button.p4-chip), TEAL selected state via
  // .p4-chip-selected (selection semantics stay teal, never violet).
  // The unselected chip overrides the hero-glass chip colours with
  // card/ink/--border so it stays AA on the page wash. Presentation
  // only: mode/subject/timed state transitions are unchanged.
  const chipClass = (selected: boolean) =>
    selected
      ? "p4-chip p4-chip-selected tw:max-w-full"
      : "p4-chip tw:max-w-full tw:bg-[var(--card)] tw:text-[var(--ink)] tw:border-[var(--border)] tw:hover:bg-[var(--selected-bg)]";
  const segmentClass =
    "tw:flex tw:flex-wrap tw:gap-1 tw:rounded-[20px] tw:bg-[var(--muted-surface)] tw:p-1 tw:min-w-0";

  function chooseSubject(nextKey: string) {
    if (mode === "adaptive") {
      setAltSubjectKey(nextKey);
      setAltRound(0);
      setAltSeed(Date.now());
    } else {
      // UI/UX3 §E.4 — switching subject in standard mode
      // restores that subject's stored round/seed (same
      // rule as the ?subject= param path); a subject with
      // no stored entry starts fresh. Without this the
      // write effect would stamp the old subject's
      // round/seed onto the new subject's entry.
      const resolved = resolvePracticeInitial(
        nextKey,
        loadPracticeState(nextKey),
        (k) => (BANK_KEYS as readonly string[]).includes(k),
        Date.now(),
        "islamiyat",
      );
      setSubjectKey(resolved.subjectKey);
      setRound(resolved.round);
      setSeed(resolved.seed);
    }
  }

  // UI/UX4: loading skeleton card (geometry near the question card,
  // so no layout jump when the bank arrives); the status text stays
  // the accessible announcement, skeleton blocks are decorative.
  const loadingCard = (
    <div className="card p4-card-static">
      <p className="muted" role="status">{t("loading")}</p>
      <div aria-hidden="true" className="p4-skeleton tw:mb-3 tw:h-6 tw:w-3/4" />
      <div aria-hidden="true" className="p4-skeleton tw:mb-2 tw:h-11" />
      <div aria-hidden="true" className="p4-skeleton tw:mb-2 tw:h-11" />
      <div aria-hidden="true" className="p4-skeleton tw:h-11" />
    </div>
  );

  return (
    <div>
      <h1 className="p4-h1">{t("practiceTitle")}</h1>
      <p className="muted">
        {t("practiceIntro1")} {t("notEteaQuestions")}
      </p>
      <div className="card p4-card-static">
        <div className={segmentClass} role="group" aria-label={t("practiceModeLabel")}>
          {(
            [
              ["standard", t("practiceModeStandard")],
              ["revise", t("practiceModeRevise")],
              ["adaptive", t("practiceModeAdaptive")],
            ] as [PracticeMode, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={chipClass(mode === value)}
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {mode !== "revise" && (
          <div
            className={`${segmentClass} tw:mt-3`}
            role="group"
            aria-label={t("subjectWord")}
          >
            {subjects.map((k) => {
              const selected = (mode === "adaptive" ? altSubjectKey : subjectKey) === k;
              return (
                <button
                  key={k}
                  type="button"
                  className={chipClass(selected)}
                  aria-pressed={selected}
                  onClick={() => chooseSubject(k)}
                >
                  <span dir="auto">{labelByKey[k] ?? k}</span>{" "}
                  <span dir="ltr" className="p4-num">
                    ({BANK_COUNTS[k] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div
          style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
          className="tw:mt-3"
        >
          <button type="button" className="secondary tw:transition-transform tw:active:scale-[.99] tw:motion-reduce:transition-none" onClick={newSet}>
            {t("newSet")}
          </button>
          {mode !== "revise" && (
            <>
              <button
                type="button"
                className={chipClass(timedEnabled)}
                aria-pressed={timedEnabled}
                onClick={() => setTimedEnabled(!timedEnabled)}
              >
                {t("timedToggleLabel")}
              </button>
              {timedEnabled && (
                <span className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:min-w-0">
                  <span className="muted">{t("timedMinutesLabel")}</span>
                  <span
                    className={segmentClass}
                    role="group"
                    aria-label={t("timedMinutesAria")}
                  >
                    {[5, 10, 15, 20, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={chipClass(timedMinutes === m)}
                        aria-pressed={timedMinutes === m}
                        onClick={() => setTimedMinutes(m)}
                      >
                        <span dir="ltr" className="p4-num">
                          {m}
                        </span>
                      </button>
                    ))}
                  </span>
                </span>
              )}
            </>
          )}
        </div>
      </div>
      {mode !== "revise" && timedEnabled && <p className="muted">{t("timedExpiryNote")}</p>}
      {mode === "adaptive" &&
        topicStatsReady &&
        (weakTopics.length > 0 ? (
          <p className="muted">
            {pickedParts.length > 1 ? (
              <>
                {pickedParts[0]}
                <span dir="ltr">{weakNames}</span>
                {pickedParts.slice(1).join(weakNames)}
              </>
            ) : (
              pickedLine
            )}
          </p>
        ) : (
          <p className="muted">{t("adaptiveUniformLine")}</p>
        ))}
      {mode === "revise" && reviseError === null && reviseQuestions !== null && (
        <>
          <p className="muted p4-num">{tf("reviseQueueCount", { n: reviseQueueLength })}</p>
          <p className="muted">{t("reviseClearedNote")}</p>
        </>
      )}
      {mode !== "revise" ? (
        bankError !== null ? (
          <div className="alert tw:rounded-[20px] tw:shadow-[var(--p4-shadow-card)]">
            <p>{t(bankError === "offline" ? "bankLoadFailedOffline" : "bankLoadFailed")}</p>
            <button className="secondary tw:transition-transform tw:active:scale-[.99] tw:motion-reduce:transition-none" onClick={() => setRetryNonce((n) => n + 1)}>
              {t("retryButton")}
            </button>
          </div>
        ) : bank === null ? (
          loadingCard
        ) : mode === "adaptive" ? (
          <QuizRunner
            key={`adaptive-${altSubjectKey}-${altRound}-${count}${timedKeySuffix}-${statsHash}`}
            title={tf("quizTitle", { subject: lri(subjectLabel) })}
            questions={adaptiveQuestions}
            mode="practice"
            minutes={timedEnabled ? timedMinutes : 0}
            subject={subjectLabel}
            allItemsVerified={allItemsVerified}
            sessionScope={adaptiveScope}
            questionSeed={adaptiveSeed}
          />
        ) : (
          <QuizRunner
            key={`${subjectKey}-${round}-${count}${timedKeySuffix}`}
            title={tf("quizTitle", { subject: lri(subjectLabel) })}
            questions={questions}
            mode="practice"
            minutes={timedEnabled ? timedMinutes : 0}
            subject={subjectLabel}
            allItemsVerified={allItemsVerified}
            sessionScope={standardScope}
            questionSeed={String(seed)}
          />
        )
      ) : reviseError !== null ? (
        <div className="alert tw:rounded-[20px] tw:shadow-[var(--p4-shadow-card)]">
          <p>{t(reviseError === "offline" ? "bankLoadFailedOffline" : "bankLoadFailed")}</p>
          <button className="secondary tw:transition-transform tw:active:scale-[.99] tw:motion-reduce:transition-none" onClick={() => setReviseRetryNonce((n) => n + 1)}>
            {t("retryButton")}
          </button>
        </div>
      ) : reviseQuestions === null ? (
        loadingCard
      ) : reviseQuestions.length === 0 ? (
        <div className="p4-empty">
          <p>{t("reviseEmpty")}</p>
          <p>
            <button className="secondary tw:transition-transform tw:active:scale-[.99] tw:motion-reduce:transition-none" onClick={() => setMode("standard")}>
              {t("practiceModeStandard")}
            </button>
          </p>
        </div>
      ) : (
        <QuizRunner
          key={`revise-${queueHash}-${count}`}
          title={t("reviseTitle")}
          questions={reviseQuestions}
          mode="practice"
          allItemsVerified={allItemsVerified}
          sessionScope={`practice:revise:${queueHash}`}
          questionSeed={String(queueHash)}
        />
      )}
    </div>
  );
}

export default function Practice() {
  return (
    <Suspense>
      <PracticeInner />
    </Suspense>
  );
}
