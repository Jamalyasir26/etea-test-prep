// Shared quiz / mock runner.
// Practice mode: instant feedback after each answer.
// Mock mode: no feedback until submit; timed, auto-submits at 0.
// Timed practice (Phase 3): a practice run with minutes > 0 reuses the
// same absolute-deadline machinery as mocks — deadlineTs survives
// reload, and expiry auto-submits via the same idempotent finish().
// Records every attempt (localStorage) for the live Analysis dashboard.
//
// Step 2b behaviour:
// - PRE-START DISCLOSURE: the quiz never starts automatically. A
//   disclosure screen shows subject, pattern, item count, content
//   status, scoring policy and duration first; the user clicks Start,
//   Resume, or Start fresh.
// - SESSION COMPATIBILITY: a stored session is resumed only when its
//   fingerprint (scope + subject/mock + seed + question ids + content
//   revision) matches the current run exactly (see
//   checkSessionCompatibility in tracking.ts). On mismatch the old
//   session is never applied — Start fresh begins with the current
//   questions.
// - QUESTION MAP + FLAG-FOR-REVIEW: a jump-to grid and per-question
//   flags, persisted in the version 3 session.
// - RETRIEVAL-FIRST REVEAL (practice): the user's own answer/blank
//   first, then the correct answer, the reason, the source + Library
//   note link, then Report issue.
//
// Phase 2 behaviour:
// - FIRST-PASS SCORING: the first response per question is recorded
//   immutably (firstPass, set on first choose() only, never overwritten).
//   Changing an answer afterwards (Back + re-pick in practice, re-pick in
//   mock) is a corrected retry: recorded in `retries`, never overwriting
//   firstPass. The final score and per-subject table are first-pass only;
//   retries are shown separately and do not change the score.
// - SESSION PERSISTENCE: live state is saved per answer to the versioned
//   key `etea_session_next_v2` (one JSON object keyed by scope). Reload
//   resumes the same seeded question/option order. Timed runs (mock +
//   timed practice) use an ABSOLUTE deadline (deadlineTs, ms epoch); the
//   countdown derives from deadlineTs - Date.now(), so reload/background/
//   sleep cannot reset it.
// - IDEMPOTENT SUBMIT: a persisted `submitted` flag; finish() is a no-op
//   once submitted, so timeout and manual submit record exactly one attempt.
// - ITEM-LEVEL RECORDS: every attempt stores per-item first/final answers,
//   correctness, mode, topic, source, key version and response time.
// - Mock mode: the picked option gets a neutral "picked" style (teal
//   outline). Green is only for actually-correct options after reveal in
//   practice mode — never for a mere pick in mock mode.
// UI/UX Program 5 v2 "The Arch" (presentation only): reserved exam
// chrome (exit/title/timer pill, answered-progress with keystone dot,
// reserved bottom bar), .arch-option rows with letter chips, question
// map sheet (mobile) / rail (desktop), submit confirmation dialog,
// restart in the overflow menu (inline confirm kept), results score
// once + subject mastery bars. No logic/scoring/timing/resume change;
// verdict colours keep byte-identical semantics (green correct /
// red wrong / teal picked — wrong is never green). Owner-approved
// display change: NO live mid-test score in a timed mock (the old
// live first-pass line is gone from the running screen; scoring
// itself is untouched and the score shows once at results).
// - "Report an issue" saves privately on this device only (Issues inbox);
//   the copy never implies anything was sent anywhere.
"use client";

import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  displayExplanation,
  effectiveReviewStatus,
  hashSeed,
  isTrusted,
  libraryScopeForSubjectLabel,
  mulberry32,
  resolveQuestionView,
  shuffleOptions,
  type Question,
  type ReviewOverrides,
} from "@/lib/data";
import { Check, ChevronLeft, ChevronRight, Clock, Flag, LayoutGrid, MoreVertical, X } from "lucide-react";
import { ArchMark, Eyebrow, MasteryBar } from "@/components/Arch";
import ProvenanceBadge from "@/components/ProvenanceBadge";
import { ReviewStatusBadge, StatusBadge, TopicBadge } from "@/components/StatusBadges";
import {
  computeExamScore,
  DEFAULT_SCORING,
  localizedScoringLabel,
  type ScoringConfig,
} from "@/lib/scoring";
import {
  checkSessionCompatibility,
  clearSession,
  download,
  KEY_VERSION,
  loadReviews,
  loadSession,
  loadSessionRaw,
  recordAttempt,
  removeFlag,
  reportIssueDetailed,
  saveFlag,
  saveSession,
  type Attempt,
  type IncompatibilityReason,
  type ItemRecord,
  type IssueReason,
  type QuizSession,
} from "@/lib/tracking";
import { ISSUE_REASONS } from "@/lib/tracking";
import { lri, useLang } from "@/lib/i18n";

// Localization Pass 1 — stored issue-reason values are stable English
// keys; only their DISPLAY labels are translated (via i18n.tsx).
const REASON_KEY: Record<IssueReason, string> = {
  "wrong-answer": "issueReasonWrongAnswer",
  "wrong-explanation": "issueReasonWrongExplanation",
  typo: "issueReasonTypo",
  outdated: "issueReasonOutdated",
  other: "issueReasonOther",
};

type Props = {
  title: string;
  questions: Question[];
  minutes?: number; // 0 = no timer; > 0 = timed run (mock or timed practice): same absolute-deadline machinery — deadlineTs survives reload, expiry auto-submits via the same idempotent finish()
  mode: "practice" | "mock";
  subject?: string;
  mockId?: string;
  trackId?: string;
  /** Stage 1 P1 Tier 4 (B03) — a ReactNode (not a plain string) so the
   *  caller can isolate counts with dir="ltr" spans; rendered verbatim
   *  in the alert box below the title. */
  note?: ReactNode;
  /** Trusted-only run: only owner-reviewed/approved questions were passed in. Default false (provisional). */
  trustedOnly?: boolean;
  /** Stage 1 P0.1 — scoring config for this run (default: zero penalty, policy unknown). */
  scoring?: ScoringConfig;
  /** Stage 1 P0.2 — true when every question in this run is owner-reviewed/approved.
   *  Drives the "Provisional — not verified" badge on the results screen. */
  allItemsVerified?: boolean;
  /** Scope id for the persisted session, e.g. "mock:zam1:trusted". Defaults to `quiz:<title>`. */
  sessionScope?: string;
  /** Seed the parent used to pick/order the questions; stored in the session so a reload reuses it. */
  questionSeed?: string;
  /** Step 2b — extra disclosure lines for the pre-start screen
   *  (e.g. the mock page's subject allocation). Rendered verbatim
   *  inside the disclosure card, after the standard lines. */
  disclosureExtra?: ReactNode;
  /** Step 2b — the pattern identity for the pre-start disclosure
   *  (e.g. a mock's stored variant string, shown verbatim). Absent
   *  for subject drills, which claim no exam pattern. */
  patternLabel?: string;
};

function IssueForm({ qid, subject }: { qid: string; subject?: string }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<IssueReason | "">("");
  const [correction, setCorrection] = useState("");
  const [source, setSource] = useState("");
  // Step 2b — explicit "no suggested correction" choice: a reason is
  // always required, and details are required UNLESS the reporter
  // explicitly ticks this box. Nothing saves until the form validates.
  const [noCorrection, setNoCorrection] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  // Step 3b-audit2 (F07) — the report is only "saved" when storage
  // accepted it; a failed write keeps the form open with a retry
  // message instead of a false confirmation.
  const [saveFailed, setSaveFailed] = useState(false);

  if (saved) {
    return <p className="muted">{t("issueSaved")}</p>;
  }
  if (!open) {
    return (
      <button type="button" className="arch-btn-quiet" onClick={() => setOpen(true)}>
        {t("reportIssue")}
      </button>
    );
  }
  return (
    <div className="arch-card-static tw:mt-3">
      <p className="arch-heading">
        {t("reportIssue")}
      </p>
      <p className="muted">{t("issuePrivateNote")}</p>
      <label>
        {t("reasonWord")}
        <select
          aria-label={t("reasonWord")}
          value={reason}
          onChange={(e) => setReason(e.target.value as IssueReason | "")}
          style={{ display: "block", width: "100%", margin: "4px 0 8px", minHeight: 44, borderRadius: 12 }}
        >
          <option value="">{t("chooseReason")}</option>
          {ISSUE_REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {t(REASON_KEY[r.value])}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("correctionWord")}
        <textarea
          aria-label={t("correctionWord")}
          value={correction}
          onChange={(e) => setCorrection(e.target.value)}
          rows={3}
          disabled={noCorrection}
          style={{ display: "block", width: "100%", margin: "4px 0 8px", borderRadius: 12 }}
          placeholder={t("correctionPlaceholder")}
        />
      </label>
      <label style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 8, minHeight: 44 }}>
        <input
          type="checkbox"
          checked={noCorrection}
          onChange={(e) => setNoCorrection(e.target.checked)}
        />
        {t("noCorrectionChoice")}
      </label>
      <label>
        {t("sourceOptional")}
        <input
          type="text"
          aria-label={t("sourceWord")}
          value={source}
          onChange={(e) => setSource(e.target.value)}
          style={{ display: "block", width: "100%", margin: "4px 0 8px", minHeight: 44, borderRadius: 12 }}
          placeholder={t("sourcePlaceholder")}
        />
      </label>
      {error && (
        <div className="arch-note arch-note-error" role="alert">
          <p>{t("issueValidationError")}</p>
        </div>
      )}
      {saveFailed && (
        <div className="arch-note arch-note-error" role="alert">
          <p>{t("issueSaveFailed")}</p>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          className="arch-btn-primary"
          onClick={() => {
            if (reason === "" || (!noCorrection && correction.trim() === "")) {
              setError(true);
              return;
            }
            const res = reportIssueDetailed({
              qid,
              subject,
              reason,
              proposedCorrection: correction,
              source,
              noSuggestedCorrection: noCorrection,
            });
            if (res.saved) {
              setSaved(true);
            } else {
              // Storage refused the write: keep the form (and the
              // user's text) open so they can retry.
              setSaveFailed(true);
            }
          }}
        >
          {t("savePrivately")}
        </button>
        <button type="button" className="arch-btn-quiet" onClick={() => setOpen(false)}>
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}

export default function QuizRunner({
  title,
  questions,
  minutes = 0,
  mode,
  subject,
  mockId,
  trackId,
  note,
  trustedOnly = false,
  scoring = DEFAULT_SCORING,
  allItemsVerified = false,
  sessionScope,
  questionSeed,
  disclosureExtra,
  patternLabel,
}: Props) {
  const { t, tf, lang } = useLang();
  const scope = sessionScope ?? `quiz:${title}`;
  // Phase 3 — timed runs (mock + timed practice) share one gate: any
  // run with minutes > 0 gets the absolute-deadline machinery. Mocks
  // always pass minutes > 0, so mock behaviour is unchanged.
  const timed = minutes > 0;

  // Step 2b — PRE-START FLOW. Nothing starts automatically: the
  // disclosure screen shows first, and the quiz begins only when the
  // user clicks Start / Resume / Start fresh. The stored-session check
  // runs AFTER mount (B07: storage reads in initializers would make
  // the first render differ from the server HTML), so the first render
  // always shows the plain Start button and the Resume/Start-fresh
  // options appear once the check completes. Quiz state starts FRESH;
  // Resume populates it from the stored session (see beginResume).
  const [started, setStarted] = useState(false);
  const [storedCheck, setStoredCheck] = useState<{
    status: "none" | "compatible" | "incompatible";
    session: QuizSession | null;
    reason?: IncompatibilityReason;
  }>({ status: "none", session: null });
  const [startTs, setStartTs] = useState(() => Date.now());
  const [deadlineTs, setDeadlineTs] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // UI/UX3 §E.3 — restart uses an inline two-step confirm, never a
  // native confirm dialog (a dismissed/suppressed one returned false
  // silently and the click looked dead). First click arms;
  // navigating (goTo/choose) or Cancel disarms, so a stale armed
  // state can never fire later.
  const [restartArmed, setRestartArmed] = useState(false);

  // Step 2b — flag-for-review state (qid -> true), persisted in the
  // version 3 session. Empty until Resume restores it or the user
  // flags a question.
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [mapOpen, setMapOpen] = useState(false);
  // UI/UX5 — submit confirmation dialog + overflow (restart) menu.
  // Presentation state only: confirming calls the same idempotent
  // finish(); the deadline auto-submit path never opens the dialog.
  const [submitOpen, setSubmitOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Keyboard shortcuts (A–D select, F flag, arrows move) dispatch
  // through a ref assigned by the running screen, so the listener is
  // registered once and always sees the current question/handlers.
  const keyboardRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyboardRef.current?.(e);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Step 3b-audit2 (F07) — the submitted attempt is only "saved" when
  // storage accepted it. When the write fails, the results screen
  // shows an error with retry/download instead of acting as if the
  // result were stored; pendingAttempt holds the record for both.
  const [attemptSaveFailed, setAttemptSaveFailed] = useState(false);
  const [attemptSaveRecovered, setAttemptSaveRecovered] = useState(false);
  const [pendingAttempt, setPendingAttempt] = useState<Attempt | null>(null);

  // Step 2a — per-question review-status badges use the EFFECTIVE
  // status (bank status overridden by this device's /review decisions,
  // same source the mock page uses for its trusted counts). Loaded in
  // an effect, not in the initializer: the B07 rule — storage reads in
  // initializers would make the first render differ from the server
  // HTML. Until the effect runs, bank status alone is shown (the 15
  // bank-verified items are correct from the first render).
  const [overrides, setOverrides] = useState<ReviewOverrides>({});
  useEffect(() => {
    // Same conversion as the mock page: ReviewRecord -> status string.
    const o: ReviewOverrides = {};
    for (const [qid, r] of Object.entries(loadReviews())) o[qid] = r.reviewStatus;
    setOverrides(o);
  }, []);

  // Step 2b — stored-session compatibility check, after mount only
  // (same B07 rule as the overrides effect above). A live session for
  // this scope is resumed ONLY when its fingerprint matches the
  // current run exactly; on any mismatch the pre-start screen offers
  // Start fresh and the stale answers are never applied. The component
  // is keyed by scope/round by its parents, so the mount-time
  // questions are the run's questions.
  useEffect(() => {
    const stored = loadSession(scope);
    if (!stored) {
      setStoredCheck({ status: "none", session: null });
      return;
    }
    const check = checkSessionCompatibility(stored, {
      scope,
      subject,
      mockId,
      trackId,
      questionSeed: questionSeed ?? "",
      questionIds: questions.map((q) => q.id),
      contentRevision: KEY_VERSION,
    });
    setStoredCheck(
      check.compatible
        ? { status: "compatible", session: stored }
        : { status: "incompatible", session: stored, reason: check.reason },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stage 5 — resolve translated content BEFORE shuffling, so the
  // shuffled options are the translated ones and correctIndex still
  // tracks the right choice. The shuffle seed depends only on (id +
  // startTs), never on the text, so switching language mid-run keeps
  // every option in the same position (translations preserve option
  // order) and stored index-based answers stay valid. Untranslated
  // items resolve to themselves (full English), unchanged.
  const prepared = useMemo(
    () =>
      questions.map((q) => {
        const rand = mulberry32(hashSeed(q.id + String(startTs)));
        const resolved = resolveQuestionView(q, lang);
        const shuffled = shuffleOptions(resolved.view, rand);
        return { ...shuffled, translated: resolved.translated };
      }),
    [questions, startTs, lang],
  );

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [firstPass, setFirstPass] = useState<Record<string, number>>({});
  const [retries, setRetries] = useState<{ qid: string; answer: number; at: string }[]>([]);
  const [answeredAt, setAnsweredAt] = useState<Record<string, string>>({});
  const [responseMs, setResponseMs] = useState<Record<string, number>>({});
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
  const submittedRef = useRef(false);
  const shownAtRef = useRef<Record<string, number>>({});

  const q = prepared[idx];
  const total = prepared.length;
  // Step 3b-audit2 (F02) — the current question's display explanation
  // (English text when one exists; Roman Urdu text + pending label
  // otherwise, in English mode only).
  const currentExpl = q ? displayExplanation(q.question, lang) : null;

  // Per-item response time: when the current question became current.
  useEffect(() => {
    const id = prepared[idx]?.question.id;
    if (id) shownAtRef.current[id] = Date.now();
  }, [idx, prepared]);

  // Absolute-deadline countdown: tick from the wall clock, not a decrement.
  useEffect(() => {
    if (!timed || done) return;
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, [timed, done]);

  const secondsLeft = deadlineTs === null ? minutes * 60 : Math.max(0, Math.ceil((deadlineTs - now) / 1000));

  // First-pass score (immutable first responses only).
  const firstPassCount = useMemo(() => {
    let c = 0;
    for (const p of prepared) {
      const a = firstPass[p.question.id];
      if (a !== undefined && a === p.correctIndex) c++;
    }
    return c;
  }, [firstPass, prepared]);

  const perSubject = useMemo(() => {
    const m: Record<string, [number, number]> = {};
    for (const p of prepared) {
      const a = firstPass[p.question.id];
      const e = m[p.question.subject] ?? [0, 0];
      e[1] += 1;
      if (a !== undefined && a === p.correctIndex) e[0] += 1;
      m[p.question.subject] = e;
    }
    return m;
  }, [firstPass, prepared]);

  const unansweredCount = useMemo(
    () => prepared.filter((p) => firstPass[p.question.id] === undefined).length,
    [firstPass, prepared],
  );

  // Stage 1 P0.1 — raw accuracy and exam score are two separate numbers,
  // computed from the same first-pass counts under this run's scoring config.
  const wrongCount = useMemo(
    () =>
      prepared.filter((p) => {
        const a = firstPass[p.question.id];
        return a !== undefined && a !== p.correctIndex;
      }).length,
    [firstPass, prepared],
  );
  const examResult = useMemo(
    () =>
      computeExamScore(scoring, {
        correct: firstPassCount,
        wrong: wrongCount,
        unanswered: unansweredCount,
        total,
      }),
    [scoring, firstPassCount, wrongCount, unansweredCount, total],
  );

  function buildSession(submitted: boolean): QuizSession {
    return {
      version: 3,
      id: `${scope}@${startTs}`,
      scope,
      mode,
      title,
      questionIds: prepared.map((p) => p.question.id),
      questionSeed: questionSeed ?? "",
      optionSeed: startTs,
      answers,
      firstPass,
      retries,
      answeredAt,
      responseMs,
      idx,
      startedAt: startTs,
      deadlineTs,
      minutes,
      submitted,
      trustedOnly,
      subject,
      mockId,
      trackId,
      contentRevision: KEY_VERSION,
      flags,
    };
  }

  // Save live state per answer (and on navigation / submit). Gated on
  // `started`: the pre-start screen must never overwrite a stored
  // session the user has not resumed yet.
  useEffect(() => {
    if (!started) return;
    saveSession(buildSession(submittedRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, answers, firstPass, retries, answeredAt, responseMs, idx, done, flags, prepared]);

  // Step 2b — begin handlers (pre-start screen buttons). Fresh starts
  // clear any stored session for this scope first, so a stale session
  // can never leak into the new run. Resume restores the checked
  // session's answers, option order (optionSeed), deadline and flags.
  function beginFresh() {
    setMenuOpen(false);
    setSubmitOpen(false);
    setMapOpen(false);
    clearSession(scope);
    submittedRef.current = false;
    shownAtRef.current = {};
    const fresh = Date.now();
    setStartTs(fresh);
    setNow(fresh);
    setDeadlineTs(timed ? fresh + minutes * 60 * 1000 : null);
    setAnswers({});
    setFirstPass({});
    setRetries([]);
    setAnsweredAt({});
    setResponseMs({});
    setFlags({});
    setIdx(0);
    setPicked(null);
    setRevealed(false);
    setDone(false);
    setStarted(true);
  }

  function beginResume() {
    const s = storedCheck.session;
    if (!s) return;
    setMenuOpen(false);
    setSubmitOpen(false);
    setMapOpen(false);
    submittedRef.current = false;
    shownAtRef.current = {};
    setNow(Date.now());
    setDeadlineTs(s.deadlineTs ?? null);
    setAnswers(s.answers ?? {});
    setFirstPass(s.firstPass ?? {});
    setRetries(s.retries ?? []);
    setAnsweredAt(s.answeredAt ?? {});
    setResponseMs(s.responseMs ?? {});
    setFlags(s.flags ?? {});
    const resumeIdx = Math.min(s.idx ?? 0, Math.max(0, prepared.length - 1));
    setIdx(resumeIdx);
    const resumeId = prepared[resumeIdx]?.question.id;
    setPicked(resumeId !== undefined ? (s.answers?.[resumeId] ?? null) : null);
    setRevealed(false);
    setDone(false);
    setStarted(true);
  }

  function buildItemRecords(): ItemRecord[] {
    return prepared.map((p) => {
      const fp = firstPass[p.question.id];
      const fin = answers[p.question.id];
      return {
        questionId: p.question.id,
        question: p.question.question,
        topic: p.question.topic,
        firstAnswer: fp !== undefined ? p.options[fp] : null,
        finalAnswer: fin !== undefined ? p.options[fin] : null,
        correctAnswer: p.options[p.correctIndex],
        correct: fp !== undefined && fp === p.correctIndex,
        mode,
        source: p.question.source,
        keyVersion: KEY_VERSION,
        answeredAt: answeredAt[p.question.id] ?? null,
        responseMs: responseMs[p.question.id],
      };
    });
  }

  function finish() {
    // Idempotent submit: in-memory flag + persisted submitted flag.
    if (submittedRef.current) {
      setDone(true);
      return;
    }
    if (loadSessionRaw(scope)?.submitted) {
      submittedRef.current = true;
      setDone(true);
      return;
    }
    submittedRef.current = true;
    const res = recordAttempt({
      kind: mode === "mock" ? "mock" : "quiz",
      subject,
      mockId,
      trackId,
      title,
      total,
      correct: firstPassCount,
      seconds: Math.round((Date.now() - startTs) / 1000),
      perSubject,
      // Stage 1 P0.1: the exam score under this run's scoring config,
      // stored alongside the raw first-pass count (never replacing it).
      examScore: examResult.examScore,
      examTotal: examResult.examTotal,
      scoringPolicy: examResult.config.policyStatus,
      itemRecords: buildItemRecords(),
      retryCount: retries.length,
    });
    // Step 3b-audit2 (F07) — never act as if a failed save succeeded:
    // the results screen offers retry + download when saved is false.
    setPendingAttempt(res.attempt);
    setAttemptSaveFailed(!res.saved);
    if (res.saved) setAttemptSaveRecovered(false);
    saveSession(buildSession(true));
    setDone(true);
  }

  // Step 3b-audit2 (F07) — retry storing the submitted attempt after
  // a failed save. The first write never landed (safeWrite is atomic
  // per key), so re-recording cannot duplicate anything.
  function retryAttemptSave() {
    if (!pendingAttempt) return;
    const { id: _id, ...input } = pendingAttempt;
    const res = recordAttempt(input);
    setPendingAttempt(res.attempt);
    setAttemptSaveFailed(!res.saved);
    if (res.saved) setAttemptSaveRecovered(true);
  }

  // Step 3b-audit2 (F12) — toggle the session flag AND mirror it into
  // the durable store, so the flag survives submit + reload and shows
  // on /review. Unflagging removes it from both.
  function toggleFlag(qid: string) {
    const next = !flags[qid];
    setFlags((prev) => ({ ...prev, [qid]: next }));
    if (next) saveFlag(qid, mode, title);
    else removeFlag(qid);
  }
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Auto-submit at the absolute deadline (timeout path uses the same
  // idempotent finish() as the manual Submit button).
  useEffect(() => {
    if (timed && deadlineTs !== null && secondsLeft === 0 && !done) {
      finishRef.current();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, done]);

  // UI/UX3 §E.3 — confirmed restart (second step of the inline
  // confirm; the button row below arms it). Discards the stored
  // session, resets the run state, and returns to the pre-start
  // disclosure screen: a visible, unambiguous change, unlike the old
  // in-place reset at Q1. No deadline is set here — beginFresh sets
  // it when the user actually starts again, so no timer runs during
  // disclosure and auto-submit can never fire there. The save effect
  // stays gated on `started`, so no fresh session is written until
  // then. Recorded attempts are untouched.
  function restart() {
    setRestartArmed(false);
    setMenuOpen(false);
    setSubmitOpen(false);
    setMapOpen(false);
    clearSession(scope);
    submittedRef.current = false;
    shownAtRef.current = {};
    const fresh = Date.now();
    setStartTs(fresh);
    setNow(fresh);
    setAnswers({});
    setFirstPass({});
    setRetries([]);
    setAnsweredAt({});
    setResponseMs({});
    setFlags({});
    setIdx(0);
    setPicked(null);
    setRevealed(false);
    setDone(false);
    setStoredCheck({ status: "none", session: null });
    setDeadlineTs(null);
    setStarted(false);
  }

  if (total === 0) return <p className="arch-empty">{t("noQuestions")}</p>;

  // Step 2b — pre-start disclosure screen. Shown until the user
  // starts: subject, pattern, item count, content status, scoring
  // policy, duration, and (for mocks) the subject allocation from the
  // parent. Resume appears only for a compatible stored session.
  if (!started) {
    const reviewedCount = questions.filter((q) => isTrusted(q, overrides)).length;
    const provisionalCount = total - reviewedCount;
    const reasonKey: Record<IncompatibilityReason, string> = {
      version: "incompatReasonVersion",
      scope: "incompatReasonScope",
      subject: "incompatReasonSubject",
      mock: "incompatReasonMock",
      seed: "incompatReasonSeed",
      questions: "incompatReasonQuestions",
      revision: "incompatReasonRevision",
    };
    keyboardRef.current = null;
    return (
      <div className="tw:mx-auto tw:max-w-[680px]">
        <Eyebrow>{t("prestartHeading")}</Eyebrow>
        <h2 className="arch-title tw:mt-2">
          <span dir="auto">{title}</span>
        </h2>
        {note && <div className="arch-note">{note}</div>}
        <div className="arch-card-static tw:mt-4">
          <dl className="tw:m-0 tw:grid tw:gap-0">
            {subject && (
              <div className="tw:flex tw:min-h-11 tw:items-center tw:justify-between tw:gap-4 tw:border-b tw:border-[var(--line2)] tw:py-2">
                <dt className="arch-small tw:text-[var(--muted)]">{t("prestartSubjectLabel")}</dt>
                <dd className="tw:m-0 tw:text-end tw:font-semibold"><span dir="auto">{subject}</span></dd>
              </div>
            )}
            <div className="tw:flex tw:min-h-11 tw:items-center tw:justify-between tw:gap-4 tw:border-b tw:border-[var(--line2)] tw:py-2">
              <dt className="arch-small tw:text-[var(--muted)]">{t("prestartPatternLabel")}</dt>
              <dd className="tw:m-0 tw:text-end tw:font-semibold">
                {patternLabel ? <span dir="ltr">{patternLabel}</span> : t("prestartNoPattern")}
              </dd>
            </div>
            <div className="tw:flex tw:min-h-11 tw:items-center tw:justify-between tw:gap-4 tw:border-b tw:border-[var(--line2)] tw:py-2">
              <dt className="arch-small tw:text-[var(--muted)]">{t("questionWord")}</dt>
              <dd className="arch-num tw:m-0 tw:text-end tw:font-semibold">
                <span dir="ltr">{tf("prestartQuestions", { n: total })}</span>
              </dd>
            </div>
            <div className="tw:flex tw:min-h-11 tw:items-center tw:justify-between tw:gap-4 tw:border-b tw:border-[var(--line2)] tw:py-2">
              <dt className="arch-small tw:text-[var(--muted)]">{t("prestartDurationLabel")}</dt>
              <dd className="arch-num tw:m-0 tw:text-end tw:font-semibold">
                {minutes > 0 ? (
                  <span dir="ltr">{tf("minsLabel", { mins: minutes })}</span>
                ) : (
                  t("prestartNoTimer")
                )}
              </dd>
            </div>
          </dl>
          <p className="arch-small arch-num tw:text-[var(--muted)]">
            <span dir="auto">{tf("prestartReviewed", { n: reviewedCount, total })}</span>
            {" · "}
            <span dir="auto">{tf("prestartProvisional", { n: provisionalCount })}</span>
          </p>
          {/* Scoring choice (mock) arrives via disclosureExtra from the
              mock page; the label/policy wording below stays verbatim. */}
          {disclosureExtra}
          <p className="tw:mb-1">
            <b>{t("scoringWord")}</b> {localizedScoringLabel(scoring, lang)}
          </p>
          {/* The policy note stays English (factual precision
              statement); isolated LTR so its trailing period cannot
              jump in RTL mode. */}
          <p className="muted tw:mt-0">
            <span dir="ltr">{scoring.policyNote}</span>
          </p>
          <p className="muted">
            {tf("prestartUnanswered", { marks: scoring.unansweredMarks ?? 0 })}
          </p>
          {storedCheck.status === "compatible" && (
            <p>
              <b>{t("prestartResumeNote")}</b>
            </p>
          )}
          {storedCheck.status === "incompatible" && (
            <div className="arch-note arch-note-warning">
              {tf("prestartIncompatible", {
                reason: t(reasonKey[storedCheck.reason ?? "questions"]),
              })}
            </div>
          )}
          <div className="tw:mt-5 tw:flex tw:flex-wrap tw:gap-2">
            {storedCheck.status === "compatible" ? (
              <>
                <button type="button" className="arch-btn-primary tw:min-h-12 tw:flex-1 tw:sm:flex-none tw:sm:px-8" onClick={beginResume}>{t("resumeButton")}</button>
                <button type="button" className="arch-btn-quiet tw:min-h-12" onClick={beginFresh}>
                  {t("startFreshButton")}
                </button>
              </>
            ) : storedCheck.status === "incompatible" ? (
              <button type="button" className="arch-btn-primary tw:min-h-12 tw:flex-1 tw:sm:flex-none tw:sm:px-8" onClick={beginFresh}>{t("startFreshButton")}</button>
            ) : (
              <button type="button" className="arch-btn-primary tw:min-h-12 tw:flex-1 tw:sm:flex-none tw:sm:px-8" onClick={beginFresh}>{t("start")}</button>
            )}
          </div>
          {trustedOnly && <p className="muted">{t("trustedOnlyLine")}</p>}
        </div>
      </div>
    );
  }

  if (done) {
    keyboardRef.current = null;
    const pct = total ? Math.round((firstPassCount / total) * 100) : 0;
    const showProvisionalBadge = !trustedOnly && !allItemsVerified;
    // Step 2b — results breakdown, each figure separate: first-pass
    // accuracy over ANSWERED questions only (unanswered shown
    // separately below), the provisional-content count (never
    // owner-reviewed items in this run), and the flagged questions.
    const answeredCount = total - unansweredCount;
    const answeredPct = answeredCount ? Math.round((firstPassCount / answeredCount) * 100) : 0;
    const provisionalCount = prepared.filter((p) => !isTrusted(p.question, overrides)).length;
    const flaggedList = prepared
      .map((p, i) => (flags[p.question.id] ? i + 1 : null))
      .filter((n): n is number => n !== null);
    return (
      <div className="tw:mx-auto tw:max-w-[680px]">
        <div className="arch-card-static">
          <Eyebrow>{t("score")}</Eyebrow>
          {/* Score ONCE, big and tabular. Stage 1 P1 Tier 4 (B03) —
              score fractions isolated LTR so they cannot reverse in
              RTL (Urdu) mode. Raw accuracy and exam score stay two
              separate numbers in the quiet lines below. */}
          <p className="arch-num tw:m-0 tw:mt-2 tw:text-[44px] tw:leading-[48px] tw:font-[650] tw:tracking-[-0.03em]">
            <span dir="ltr">
              {firstPassCount} / {total}
              <span className="tw:ms-3 tw:text-2xl tw:font-semibold tw:text-[var(--muted)]">{pct}%</span>
            </span>
          </p>
          <div
            className="arch-progress tw:mt-4"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${pct}% ${t("correctCount")}`}
          >
            <i style={{ "--arch-progress-value": pct / 100 } as React.CSSProperties} />
          </div>
          {/* Step 3b-audit2 (F07) — the save failed: say so BEFORE the
              result is lost, with retry + download. The answers above
              stay on screen either way. */}
          {attemptSaveFailed && pendingAttempt && (
            <div className="arch-note arch-note-error" role="alert">
              <p>{t("attemptSaveFailed")}</p>
              <div className="tw:flex tw:flex-wrap tw:gap-2">
                <button type="button" className="arch-btn-primary" onClick={retryAttemptSave}>{t("attemptRetrySave")}</button>
                <button
                  type="button"
                  className="arch-btn-quiet"
                  onClick={() =>
                    download(
                      `etea-prep-result-${new Date().toISOString().slice(0, 10)}.json`,
                      JSON.stringify(
                        {
                          app: "etea-prep-next",
                          kind: "attempt",
                          exportedAt: new Date().toISOString(),
                          attempt: pendingAttempt,
                        },
                        null,
                        2,
                      ),
                    )
                  }
                >
                  {t("attemptDownloadResult")}
                </button>
              </div>
            </div>
          )}
          {attemptSaveRecovered && !attemptSaveFailed && <p className="muted">{t("attemptSaveRecovered")}</p>}
          <p className="muted tw:mt-4">
            <span dir="auto">{title}</span> ·{" "}
            <span dir="ltr" className="arch-num">{tf("minsLabel", { mins: Math.round((Date.now() - startTs) / 60000) })}</span>
            {trustedOnly ? ` · ${t("trustedOnlyNote")}` : ""}
          </p>
          {/* Stage 1 P0.2 — provisional badge while the items in this quiz are not verified.
              Step 2a — semantic badges: the verified badge uses the
              REVIEWED tone, never success green (local owner review is
              not certification); the provisional badge uses the draft
              tone. The showProvisionalBadge logic is unchanged. */}
          {showProvisionalBadge ? (
            <p>
              <StatusBadge label={t("provisionalBadge")} detail={t("provisionalBadgeDetail")} tone="draft" />
            </p>
          ) : (
            <p>
              <StatusBadge label={t("verifiedBadge")} detail={t("verifiedBadgeDetail")} tone="reviewed" />
            </p>
          )}
          {/* Stage 1 P0.1 — raw accuracy (the big score above) and exam
              score are two separate numbers. */}
          <h3 className="arch-heading tw:mt-5">{t("rawVsExam")}</h3>
          <p className="arch-small tw:text-[var(--muted)]">
            {t("rawAccuracyWord")} {t("rawAccuracyNote")}
          </p>
          <p>
            <b>
              {t("examScoreWord")}{" "}
              <span dir="ltr" className="arch-num">
                {examResult.examScore} / {examResult.examTotal}
              </span>{" "}
              {t("marksLabel")}
            </b>{" "}
            — {localizedScoringLabel(examResult.config, lang)}
            {examResult.floored ? t("flooredNote") : ""}
          </p>
          <p className="muted">
            <span dir="ltr">{examResult.config.policyNote}</span>
          </p>
          <p className="muted">{t("qrFirstAnswerNote")}</p>
          {retries.length > 0 && (
            <p className="muted arch-num">{tf("retriesLine", { n: retries.length })}</p>
          )}
          {unansweredCount > 0 && (
            <p className="muted arch-num">
              {t("unansweredWord")}: <b>{unansweredCount}</b>
            </p>
          )}
          {answeredCount > 0 && (
            <p className="muted arch-num">
              <span dir="auto">
                {tf("firstPassAccuracyLine", {
                  correct: firstPassCount,
                  answered: answeredCount,
                  pct: answeredPct,
                })}
              </span>
            </p>
          )}
          <p className="muted arch-num">
            <span dir="auto">
              {tf("provisionalContentLine", { n: provisionalCount, total })}
            </span>
          </p>
          {flaggedList.length > 0 && (
            <p className="muted arch-num">
              {tf("flaggedResultsLine", {
                list: lri(flaggedList.map((n) => `Q${n}`).join(", ")),
              })}
            </p>
          )}
          <h3 className="arch-heading tw:mt-6">{t("perSubjectFirst")}</h3>
          <div>
            {Object.entries(perSubject).map(([s, [c, tt]]) => {
              const subjectPct = tt ? Math.round((c / tt) * 100) : 0;
              return (
                <MasteryBar
                  key={s}
                  label={s}
                  pct={subjectPct}
                  weak={subjectPct < 70}
                  action={
                    <span dir="ltr" className="arch-num tw:flex-none tw:text-[13px] tw:text-[var(--muted)]">
                      {c}/{tt}
                    </span>
                  }
                />
              );
            })}
          </div>
          <div className="tw:mt-6 tw:flex tw:flex-wrap tw:gap-2">
            {mode === "mock" ? (
              <>
                <Link className="arch-btn-primary" href="/mock">{t("backToMocks")}</Link>
                <Link className="arch-btn-quiet" href="/practice">{t("practiseWord")}</Link>
              </>
            ) : (
              <>
                <Link className="arch-btn-primary" href="/practice">{t("practiseWord")}</Link>
                <Link className="arch-btn-quiet" href="/mock">{t("mocksShort")}</Link>
              </>
            )}
          </div>
        </div>
        <h3 className="arch-heading tw:mt-8 tw:mb-3">{t("review")}</h3>
        <div className="tw:grid tw:gap-3">
        {prepared.map((p, i) => {
          const fp = firstPass[p.question.id];
          const fin = answers[p.question.id];
          const ok = fp !== undefined && fp === p.correctIndex;
          const expl = displayExplanation(p.question, lang);
          return (
            <div className="arch-card-static" key={p.question.id}>
              <p className="tw:mt-0">
                <span dir="ltr" className="arch-num">
                  <b>Q{i + 1}.</b>
                </span>{" "}
                <span dir="auto">{p.question.question}</span>{" "}
                <span className={`badge ${fp === undefined ? "grey" : ok ? "green" : "red"}`}>
                  {fp === undefined ? t("badgeUnanswered") : ok ? t("badgeCorrectFirst") : t("badgeWrongFirst")}
                </span>
                {p.translated && (
                  <>
                    {" "}
                    <span
                      dir="ltr"
                      className="badge grey"
                      title={t("autoTranslatedBadgeAria")}
                      aria-label={t("autoTranslatedBadgeAria")}
                    >
                      [Auto-Translated]
                    </span>
                  </>
                )}
              </p>
              {p.options.map((o, oi) => (
                <p key={oi} className="tw:my-1">
                  {oi === p.correctIndex ? "✅ " : fp === oi ? "❌ " : "· "}
                  <span dir="auto">{o}</span>
                  {fp === oi ? t("yourFirstAnswer") : ""}
                  {fin !== undefined && fin !== fp && fin === oi ? t("yourFinalAnswer") : ""}
                </p>
              ))}
              {fin !== undefined && fp !== undefined && fin !== fp && (
                <p className="muted">
                  {t("changedAnswer1")} <span dir="auto">{p.options[fp]}</span> {t("changedAnswerMid")}{" "}
                  <span dir="auto">{p.options[fin]}</span> {t("changedAnswerEnd")}
                </p>
              )}
              <div className="arch-note">
                <span dir="auto">{expl.text}</span>
                {expl.pendingEnglish && (
                  <>
                    {" "}
                    <span className="badge grey">{t("explanationPendingLabel")}</span>
                  </>
                )}
              </div>
              {p.question.pastPaperRef && (
                <p className="muted">
                  <span dir="auto">{p.question.pastPaperRef}</span>
                </p>
              )}
              <p className="muted">
                <span dir="auto">{p.question.source}</span>
                {" — "}
                {p.question.reviewStatus === "owner-reviewed" ||
                p.question.reviewStatus === "approved"
                  ? t("ownerReviewedLabel")
                  : t("notVerifiedLabel")}
              </p>
              <IssueForm qid={p.question.id} subject={p.question.subject} />
            </div>
          );
        })}
        </div>
      </div>
    );
  }
  const mm = Math.floor(secondsLeft / 60);
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const pickedCorrect = picked !== null && picked === q.correctIndex;
  // Answered (not position) drives the progress bar + map summary.
  const answeredCount = total - unansweredCount;
  const flaggedCount = prepared.filter((p) => flags[p.question.id]).length;
  const timerState = !timed ? "normal" : secondsLeft < 60 ? "red" : secondsLeft < 300 ? "amber" : "normal";
  const exitHref = mode === "mock" ? "/mock" : "/practice";

  function choose(i: number) {
    setRestartArmed(false);
    const qid = q.question.id;
    if (mode === "practice" && revealed) return; // go Back first to retry
    const nowMs = Date.now();
    setPicked(i);
    setAnswers((prev) => ({ ...prev, [qid]: i }));
    if (firstPass[qid] === undefined) {
      // First response: immutable from here on.
      setFirstPass((prev) => ({ ...prev, [qid]: i }));
      setAnsweredAt((prev) => ({ ...prev, [qid]: new Date(nowMs).toISOString() }));
      setResponseMs((prev) => {
        if (prev[qid] !== undefined) return prev;
        const shown = shownAtRef.current[qid] ?? nowMs;
        return { ...prev, [qid]: Math.max(0, nowMs - shown) };
      });
    } else if (answers[qid] !== i) {
      // Corrected retry: a separate learning event, never overwrites firstPass.
      setRetries((prev) => [...prev, { qid, answer: i, at: new Date(nowMs).toISOString() }]);
    }
    if (mode === "practice") setRevealed(true);
  }

  function goTo(n: number) {
    setRestartArmed(false);
    setIdx(n);
    setPicked(answers[prepared[n].question.id] ?? null);
    setRevealed(false);
  }

  function next() {
    // Last question: confirmation dialog first (unanswered summary);
    // confirming calls the same idempotent finish() as before.
    if (idx + 1 >= total) setSubmitOpen(true);
    else goTo(idx + 1);
  }

  // In practice mode Next needs a reveal — unless this question already has
  // a first-pass answer (e.g. after resuming), so a resumed run is not
  // forced to re-pick every answered question to move on.
  const canAdvance =
    mode === "mock" || revealed || firstPass[q.question.id] !== undefined;

  // Keyboard: A–D select, F flag, arrows move (mirrored in RTL).
  // Never hijack typing, browser shortcuts, or an open overlay
  // (Escape closes overlays). Existing button focus/Enter/Space
  // behaviour is untouched.
  keyboardRef.current = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (submitOpen) setSubmitOpen(false);
      else if (mapOpen) setMapOpen(false);
      else if (menuOpen) {
        setMenuOpen(false);
        setRestartArmed(false);
      }
      return;
    }
    if (submitOpen || mapOpen || menuOpen) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }
    const key = e.key.toUpperCase();
    const optionIndex = ["A", "B", "C", "D"].indexOf(key);
    if (optionIndex >= 0 && optionIndex < q.options.length) {
      choose(optionIndex);
    } else if (key === "F") {
      toggleFlag(q.question.id);
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const forward = lang === "ur" ? e.key === "ArrowLeft" : e.key === "ArrowRight";
      if (forward) {
        if (canAdvance) next();
      } else if (idx > 0) {
        goTo(idx - 1);
      }
    }
  };

  const mapCells = (cellClass: string) =>
    prepared.map((p, i) => {
      const id = p.question.id;
      const isCurrent = i === idx;
      const isAnswered = answers[id] !== undefined;
      const isFlagged = !!flags[id];
      const stateWords = [
        isCurrent ? t("questionMapCurrent") : "",
        isAnswered ? t("questionMapAnswered") : t("questionMapUnanswered"),
        isFlagged ? t("questionMapFlagged") : "",
      ]
        .filter(Boolean)
        .join(", ");
      return (
        <button
          key={id}
          type="button"
          className={`arch-num tw:relative tw:grid tw:place-items-center tw:rounded-[10px] tw:border-0 tw:font-[inherit] tw:text-[13px] tw:transition-[background-color,color,transform] tw:duration-150 tw:active:scale-95 tw:motion-reduce:transition-none ${cellClass} ${
            isAnswered
              ? "tw:bg-[var(--teal)] tw:font-[650] tw:text-[var(--on-teal)]"
              : "tw:bg-[var(--surface2)] tw:font-medium tw:text-[var(--muted)]"
          }`}
          style={
            isCurrent
              ? {
                  boxShadow: isAnswered
                    ? "0 0 0 2px var(--card), 0 0 0 4px var(--teal)"
                    : "inset 0 0 0 2px var(--teal)",
                  color: isAnswered ? undefined : "var(--ink)",
                  fontWeight: 700,
                }
              : undefined
          }
          aria-label={`${t("questionWord")} ${i + 1}: ${stateWords}`}
          aria-current={isCurrent ? "true" : undefined}
          onClick={() => {
            goTo(i);
            setMapOpen(false);
          }}
        >
          <span dir="ltr">{i + 1}</span>
          {isFlagged && (
            <span
              aria-hidden="true"
              className="tw:absolute tw:end-1 tw:top-1 tw:size-[7px] tw:rounded-full tw:bg-[var(--amber)] tw:shadow-[0_0_0_1.5px_var(--card)]"
            />
          )}
        </button>
      );
    });

  const mapLegend = (
    <div aria-hidden="true" className="tw:mt-4 tw:grid tw:grid-cols-2 tw:gap-x-3.5 tw:gap-y-2">
      <span className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:text-[var(--muted)]">
        <i className="tw:size-4 tw:flex-none tw:rounded-[5px] tw:bg-[var(--teal)]" />
        {t("questionMapAnswered")}
      </span>
      <span className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:text-[var(--muted)]">
        <i className="tw:size-4 tw:flex-none tw:rounded-[5px] tw:bg-[var(--card)] tw:shadow-[inset_0_0_0_2px_var(--teal)]" />
        {t("questionMapCurrent")}
      </span>
      <span className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:text-[var(--muted)]">
        <i className="tw:relative tw:size-4 tw:flex-none tw:rounded-[5px] tw:bg-[var(--surface2)]">
          <i className="tw:absolute tw:end-[2px] tw:top-[2px] tw:size-1.5 tw:rounded-full tw:bg-[var(--amber)]" />
        </i>
        {t("questionMapFlagged")}
      </span>
      <span className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:text-[var(--muted)]">
        <i className="tw:size-4 tw:flex-none tw:rounded-[5px] tw:bg-[var(--surface2)]" />
        {t("questionMapUnanswered")}
      </span>
    </div>
  );

  const mapSummary = (
    <div className="tw:mt-4 tw:flex tw:overflow-hidden tw:rounded-[14px] tw:border tw:border-[var(--line2)]">
      {(
        [
          [answeredCount, t("questionMapAnswered")],
          [flaggedCount, t("questionMapFlagged")],
          [unansweredCount, t("questionMapUnanswered")],
        ] as [number, string][]
      ).map(([value, label], i) => (
        <div
          key={label}
          className={`tw:flex-1 tw:px-1 tw:py-3 tw:text-center ${i > 0 ? "tw:border-s tw:border-[var(--line2)]" : ""}`}
        >
          <div className="arch-num tw:text-xl tw:leading-6 tw:font-[650]">{value}</div>
          <div className="tw:mt-0.5 tw:text-[11px] tw:leading-[14px] tw:text-[var(--muted)]">{label}</div>
        </div>
      ))}
    </div>
  );

  return (
    <div>
      {/* Reserved top chrome: exit, title, timer pill, overflow.
          Sticky under the shell top bar (h-14); in-flow, so content
          never underlaps it. */}
      <div className="tw:sticky tw:top-14 tw:z-20 tw:-mx-5 tw:border-b tw:border-[var(--line)] tw:bg-[var(--card)] tw:px-5 tw:md:-mx-10 tw:md:px-10">
        <div className="tw:mx-auto tw:flex tw:h-[60px] tw:max-w-[1012px] tw:items-center tw:gap-2.5">
          <Link
            href={exitHref}
            aria-label={t("exitLabel")}
            className="tw:grid tw:size-11 tw:flex-none tw:place-items-center tw:rounded-xl tw:text-[var(--muted)] tw:no-underline tw:transition-[background-color,color,transform] tw:duration-150 tw:hover:bg-[var(--surface2)] tw:hover:text-[var(--ink)] tw:active:scale-95 tw:motion-reduce:transition-none"
          >
            <X className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
          </Link>
          <span aria-hidden="true" className="tw:h-7 tw:w-px tw:flex-none tw:bg-[var(--line)]" />
          <ArchMark size={24} className="tw:flex-none tw:text-[var(--teal)]" />
          <div className="tw:min-w-0 tw:flex-1">
            <p className="tw:m-0 tw:truncate tw:text-[15px] tw:leading-5 tw:font-[650] tw:tracking-[-0.01em]">
              <span dir="auto">{title}</span>
            </p>
            <p className="arch-num tw:m-0 tw:truncate tw:text-xs tw:leading-4 tw:text-[var(--muted)]">
              {tf("ofCount", { a: lri(String(answeredCount)), b: lri(String(total)) })}{" "}
              {t("questionMapAnswered")}
            </p>
          </div>
          {timed && (
            <span
              role="timer"
              aria-label={`${mm}:${ss} ${t("timeLeft")}`}
              className="arch-num tw:flex tw:h-[38px] tw:flex-none tw:items-center tw:gap-1.5 tw:rounded-full tw:border tw:px-3.5 tw:text-[15px] tw:font-[650] tw:transition-[background-color,color,border-color] tw:duration-300 tw:motion-reduce:transition-none"
              style={
                timerState === "red"
                  ? {
                      background: "var(--status-error-bg)",
                      borderColor: "var(--red)",
                      color: "var(--status-error-text)",
                    }
                  : timerState === "amber"
                    ? {
                        background: "var(--amber-tint)",
                        borderColor: "var(--amber)",
                        color: "var(--amber-text)",
                      }
                    : {
                        background: "var(--surface2)",
                        borderColor: "var(--line)",
                        color: "var(--ink)",
                      }
              }
            >
              <Clock className="tw:size-[17px]" strokeWidth={1.8} aria-hidden="true" />
              <span dir="ltr">
                {mm}:{ss}
              </span>
            </span>
          )}
          <div className="tw:relative tw:flex-none">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={t("more")}
              onClick={() => setMenuOpen(!menuOpen)}
              className="tw:grid tw:size-11 tw:place-items-center tw:rounded-xl tw:border-0 tw:bg-transparent tw:text-[var(--muted)] tw:transition-[background-color,color,transform] tw:duration-150 tw:hover:bg-[var(--surface2)] tw:hover:text-[var(--ink)] tw:active:scale-95 tw:motion-reduce:transition-none"
            >
              <MoreVertical className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
            </button>
            {menuOpen && (
              <>
                <div
                  aria-hidden="true"
                  className="tw:fixed tw:inset-0 tw:z-30"
                  onClick={() => {
                    setMenuOpen(false);
                    setRestartArmed(false);
                  }}
                />
                <div
                  role="menu"
                  className="tw:absolute tw:end-0 tw:top-full tw:z-40 tw:mt-2 tw:w-[min(320px,calc(100vw-40px))] tw:rounded-[18px] tw:border tw:border-[var(--line)] tw:bg-[var(--card)] tw:p-4 tw:shadow-[var(--shadow-sheet)]"
                >
                  {restartArmed ? (
                    <>
                      <p role="alert" className="arch-small tw:mt-0">
                        {t("restartConfirm")}
                      </p>
                      <div className="tw:flex tw:flex-wrap tw:gap-2">
                        <button type="button" className="arch-btn-quiet" onClick={restart}>
                          {t("restartConfirmAction")}
                        </button>
                        <button
                          type="button"
                          className="arch-btn-quiet"
                          onClick={() => setRestartArmed(false)}
                        >
                          {t("cancel")}
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      className="arch-row tw:min-h-11 tw:border-0 tw:px-2"
                      onClick={() => setRestartArmed(true)}
                    >
                      {t("restartButton")}
                    </button>
                  )}
                  <p className="muted tw:mb-0">
                    {t("scoringWord")} {localizedScoringLabel(scoring, lang)}
                  </p>
                  {timed && <p className="muted tw:mb-0">{t("timerNote")}</p>}
                </div>
              </>
            )}
          </div>
        </div>
        {/* Answered-progress: hairline track, teal fill, amber
            keystone dot at the head. Answered count, not position. */}
        <div
          className="tw:relative tw:h-[3px] tw:bg-[var(--line2)]"
          role="progressbar"
          aria-valuenow={answeredCount}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label={`${tf("ofCount", { a: String(answeredCount), b: String(total) })} ${t("questionMapAnswered")}`}
        >
          <div
            className="tw:relative tw:h-full tw:rounded-e-full tw:bg-[var(--teal)] tw:transition-[width] tw:duration-500 tw:motion-reduce:transition-none"
            style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }}
          >
            <span
              aria-hidden="true"
              className="tw:absolute tw:-end-[3px] tw:top-1/2 tw:size-[7px] tw:-translate-y-1/2 tw:rounded-full tw:bg-[var(--amber)] tw:shadow-[0_0_0_2px_var(--card)]"
            />
          </div>
        </div>
      </div>

      <div className="tw:mx-auto tw:grid tw:max-w-[1012px] tw:gap-8 tw:py-6 tw:lg:grid-cols-[minmax(0,680px)_300px] tw:lg:justify-center tw:lg:py-9">
        <section aria-label={`${t("questionWord")} ${idx + 1}`} className="tw:min-w-0">
          <div className="tw:flex tw:items-center tw:gap-3">
            <div className="tw:min-w-0 tw:flex-1">
              <Eyebrow>
                {t("questionWord")}{" "}
                <span dir="ltr" className="arch-num">
                  {idx + 1}
                </span>{" "}
                · <span dir="ltr">{q.question.subject}</span>
              </Eyebrow>
              <p className="arch-num tw:m-0 tw:mt-1 tw:text-[13px] tw:text-[var(--muted)]">
                {tf("ofCount", { a: lri(String(idx + 1)), b: lri(String(total)) })}
              </p>
            </div>
            <button
              type="button"
              aria-pressed={!!flags[q.question.id]}
              onClick={() => toggleFlag(q.question.id)}
              className="tw:flex tw:h-11 tw:max-w-[58%] tw:flex-none tw:items-center tw:gap-1.5 tw:rounded-full tw:border tw:px-3.5 tw:text-[13px] tw:font-semibold tw:transition-[background-color,color,border-color,transform] tw:duration-150 tw:active:scale-[.97] tw:motion-reduce:transition-none"
              style={
                flags[q.question.id]
                  ? {
                      background: "var(--amber-tint)",
                      borderColor: "var(--amber)",
                      color: "var(--amber-text)",
                    }
                  : {
                      background: "var(--card)",
                      borderColor: "var(--line)",
                      color: "var(--muted)",
                    }
              }
            >
              <Flag
                className="tw:size-4"
                strokeWidth={1.8}
                fill={flags[q.question.id] ? "var(--amber)" : "none"}
                aria-hidden="true"
              />
              <span className="tw:truncate">{flags[q.question.id] ? t("flaggedButton") : t("flagButton")}</span>
            </button>
          </div>

          <h2 className="arch-title tw:mt-6 tw:text-[20px] tw:leading-[30px]">
            <span dir="auto">{q.question.question}</span>
          </h2>

          <div className="tw:mt-6 tw:grid tw:gap-3" role="group" aria-label={t("questionWord")}>
            {q.options.map((o, i) => {
              let cls = "arch-option tw:m-0";
              if (mode === "practice" && revealed) {
                // Verdict colours only after reveal in practice; green
                // only for the actually-correct option. A wrong pick
                // is red, never green. Timed mocks never reveal here.
                if (i === q.correctIndex) cls += " picked-correct";
                else if (i === picked) cls += " picked-wrong";
              } else if (picked === i) {
                cls += " picked";
              }
              const isPicked = picked === i;
              return (
                <button
                  key={i}
                  type="button"
                  className={cls}
                  aria-pressed={isPicked}
                  onClick={() => choose(i)}
                  disabled={mode === "practice" && revealed}
                >
                  <span dir="ltr" className="arch-option-letter" aria-hidden="true">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span dir="auto" className="tw:min-w-0 tw:flex-1">
                    {o}
                  </span>
                  {mode === "practice" && revealed && i === q.correctIndex ? (
                    <Check className="tw:size-[22px] tw:flex-none tw:text-[var(--green)]" strokeWidth={2.2} aria-hidden="true" />
                  ) : mode === "practice" && revealed && isPicked ? (
                    <X className="tw:size-[22px] tw:flex-none tw:text-[var(--red)]" strokeWidth={2.2} aria-hidden="true" />
                  ) : isPicked ? (
                    <Check className="tw:size-[22px] tw:flex-none tw:text-[var(--teal)]" strokeWidth={2.2} aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {mode === "practice" && revealed && (
            <div className={`arch-note ${pickedCorrect ? "arch-note-success" : "arch-note-error"}`}>
              {/* Step 2b — retrieval-first reveal sequence: the user's
                  own answer (or blank) FIRST, then the correct answer,
                  then the short reason, then the source + note link,
                  then Report issue. */}
              <p className="arch-heading tw:mt-0">
                {pickedCorrect ? t("correct") : t("wrong")}
              </p>
              <p>
                {picked !== null ? (
                  <span dir="auto">
                    {tf("yourAnswerLine", { answer: lri(q.options[picked]) })}
                  </span>
                ) : (
                  t("yourBlankLine")
                )}
              </p>
              <p>
                <span dir="auto">
                  {tf("correctAnswerLine", { answer: lri(q.options[q.correctIndex]) })}
                </span>
              </p>
              <p>
                <b>{t("revealReasonLabel")}:</b>{" "}
                <span dir="auto">{currentExpl?.text ?? q.question.explanation}</span>
                {currentExpl?.pendingEnglish && (
                  <>
                    {" "}
                    <span className="badge grey">{t("explanationPendingLabel")}</span>
                  </>
                )}
              </p>
              <p className="muted">
                {t("sourceLabel")} <span dir="auto">{q.question.source}</span>
                {" — "}
                <Link
                  href={`/library?subject=${encodeURIComponent(libraryScopeForSubjectLabel(q.question.subject))}&q=${encodeURIComponent(q.question.topic)}`}
                >
                  {t("sourceNoteLink")}
                </Link>
              </p>
              <IssueForm qid={q.question.id} subject={q.question.subject} />
            </div>
          )}

          {/* Provenance/status, quiet: one disclosure, wording verbatim. */}
          <details className="arch-disclosure tw:mt-6">
            <summary>{t("aboutThisPattern")}</summary>
            <div>
              {note && <div className="arch-note tw:mt-0">{note}</div>}
              {trustedOnly && <p className="muted">{t("trustedOnlyLine")}</p>}
              {mode === "mock" && <p className="muted">{t("practiceMockNote")}</p>}
              <p className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5">
                {q.translated && (
                  <span
                    dir="ltr"
                    className="badge grey"
                    title={t("autoTranslatedBadgeAria")}
                    aria-label={t("autoTranslatedBadgeAria")}
                  >
                    [Auto-Translated]
                  </span>
                )}
                <ReviewStatusBadge status={effectiveReviewStatus(q.question, overrides)} />
                <TopicBadge pastPaperRef={q.question.pastPaperRef} />
                <ProvenanceBadge source={q.question.source} sourceKind={q.question.sourceKind} syllabusClause={q.question.syllabusClause} />
              </p>
            </div>
          </details>
        </section>

        {/* Desktop rail: map + summary + submit (mobile uses the sheet). */}
        <aside
          aria-label={t("questionMapLabel")}
          className="tw:sticky tw:top-[132px] tw:hidden tw:self-start tw:rounded-[18px] tw:border tw:border-[var(--line)] tw:bg-[var(--card)] tw:p-5 tw:shadow-[var(--shadow-card)] tw:lg:block"
        >
          {timed && (
            <div className="tw:flex tw:items-baseline tw:justify-between tw:gap-3">
              <span className="arch-eyebrow">{t("timeLeft")}</span>
              <span
                dir="ltr"
                className="arch-num tw:text-[28px] tw:leading-8 tw:font-[650] tw:tracking-[-0.01em]"
                style={{
                  color:
                    timerState === "red"
                      ? "var(--status-error-text)"
                      : timerState === "amber"
                        ? "var(--amber-text)"
                        : "var(--ink)",
                }}
              >
                {mm}:{ss}
              </span>
            </div>
          )}
          <div className="tw:mt-4 tw:flex tw:items-center tw:gap-2">
            <ArchMark size={18} className="tw:flex-none tw:text-[var(--teal)]" />
            <h3 className="arch-heading tw:flex-1 tw:text-sm">{t("questionMapToggle")}</h3>
            <span dir="ltr" className="arch-num tw:text-[13px] tw:text-[var(--muted)]">
              {answeredCount}/{total}
            </span>
          </div>
          {mapSummary}
          <div
            role="group"
            aria-label={t("questionMapLabel")}
            className="tw:mt-4 tw:grid tw:grid-cols-6 tw:gap-1.5"
          >
            {mapCells("tw:min-h-11")}
          </div>
          {mapLegend}
          <button
            type="button"
            className="arch-btn-primary tw:mt-5 tw:min-h-[50px] tw:w-full"
            onClick={() => setSubmitOpen(true)}
          >
            {t("submit")}
          </button>
          <p className="arch-num tw:mb-0 tw:mt-2.5 tw:text-center tw:text-xs tw:text-[var(--muted)]">
            {t("unansweredWord")}: {unansweredCount}
          </p>
        </aside>
      </div>

      {/* Reserved bottom bar: Previous · Map answered/total · Next.
          Sticky in-flow with safe-area padding; content never underlaps. */}
      <div className="tw:sticky tw:bottom-0 tw:z-20 tw:-mx-5 tw:border-t tw:border-[var(--line)] tw:bg-[var(--card)] tw:px-5 tw:pb-[env(safe-area-inset-bottom)] tw:md:-mx-10 tw:md:px-10">
        <div className="tw:mx-auto tw:flex tw:h-[72px] tw:max-w-[1012px] tw:items-center tw:gap-3">
          <button
            type="button"
            className="arch-btn-quiet tw:min-h-[50px] tw:flex-none tw:px-4"
            disabled={idx === 0}
            onClick={() => goTo(idx - 1)}
          >
            <ChevronLeft className="shell-flip-rtl tw:size-[18px]" strokeWidth={1.8} aria-hidden="true" />
            {t("back")}
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={mapOpen}
            onClick={() => setMapOpen(true)}
            className="arch-num tw:flex tw:h-[50px] tw:min-w-0 tw:flex-1 tw:items-center tw:justify-center tw:gap-2 tw:rounded-xl tw:border-0 tw:bg-[var(--surface2)] tw:px-3 tw:text-sm tw:font-semibold tw:text-[var(--ink)] tw:transition-[background-color,transform] tw:duration-150 tw:active:scale-[.98] tw:motion-reduce:transition-none tw:lg:hidden"
          >
            <LayoutGrid className="tw:size-[18px] tw:flex-none tw:text-[var(--muted)]" strokeWidth={1.8} aria-hidden="true" />
            <span className="tw:truncate">{t("questionMapToggle")}</span>
            <span aria-hidden="true" className="tw:text-[var(--muted)]">·</span>
            <span dir="ltr">
              {answeredCount}/{total}
            </span>
          </button>
          <p className="arch-num tw:m-0 tw:hidden tw:flex-1 tw:text-center tw:text-[13px] tw:text-[var(--muted)] tw:lg:block">
            {tf("ofCount", { a: lri(String(answeredCount)), b: lri(String(total)) })}{" "}
            {t("questionMapAnswered")}
          </p>
          <button
            type="button"
            className="arch-btn-primary tw:min-h-[50px] tw:flex-none tw:px-6"
            disabled={!canAdvance}
            onClick={next}
          >
            {idx + 1 >= total ? t("submit") : t("next")}
            <ChevronRight className="shell-flip-rtl tw:size-[18px]" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile question-map sheet. */}
      {mapOpen && (
        <>
          <div className="arch-scrim" onClick={() => setMapOpen(false)} aria-hidden="true" />
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t("questionMapLabel")}
            className="arch-sheet tw:lg:hidden"
          >
            <div className="arch-sheet-handle" aria-hidden="true" />
            <div className="tw:flex tw:items-center tw:gap-2.5">
              <ArchMark size={22} className="tw:flex-none tw:text-[var(--teal)]" />
              <h3 className="arch-heading tw:flex-1 tw:text-[17px]">{t("questionMapToggle")}</h3>
              <button
                type="button"
                aria-label={t("close")}
                onClick={() => setMapOpen(false)}
                className="tw:grid tw:size-11 tw:flex-none tw:place-items-center tw:rounded-xl tw:border-0 tw:bg-[var(--surface2)] tw:text-[var(--muted)] tw:transition-transform tw:duration-150 tw:active:scale-95 tw:motion-reduce:transition-none"
              >
                <X className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
            {mapSummary}
            <div
              role="group"
              aria-label={t("questionMapLabel")}
              className="tw:mt-4 tw:grid tw:grid-cols-5 tw:gap-2 tw:sm:grid-cols-6"
            >
              {mapCells("tw:min-h-12")}
            </div>
            {mapLegend}
            <button
              type="button"
              className="arch-btn-primary tw:mt-5 tw:min-h-[50px] tw:w-full"
              onClick={() => {
                setMapOpen(false);
                setSubmitOpen(true);
              }}
            >
              {t("submit")}
            </button>
            <p className="arch-num tw:mb-0 tw:mt-2.5 tw:text-center tw:text-xs tw:text-[var(--muted)]">
              {t("unansweredWord")}: {unansweredCount}
            </p>
          </section>
        </>
      )}

      {/* Submit confirmation: unanswered summary, then finish(). */}
      {submitOpen && (
        <>
          <div className="arch-scrim" onClick={() => setSubmitOpen(false)} aria-hidden="true" />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="quiz-submit-title"
            className="tw:fixed tw:start-1/2 tw:top-1/2 tw:z-[51] tw:w-[min(400px,calc(100vw-40px))] tw:-translate-x-1/2 tw:-translate-y-1/2 tw:rounded-[18px] tw:border tw:border-[var(--line)] tw:bg-[var(--card)] tw:p-6 tw:shadow-[var(--shadow-sheet)] tw:rtl:translate-x-1/2"
          >
            <h3 id="quiz-submit-title" className="arch-heading tw:text-lg">
              {t("submitConfirmTitle")}
            </h3>
            {mapSummary}
            {timed && (
              <p className="arch-num tw:mt-4 tw:flex tw:items-center tw:justify-between tw:text-sm tw:text-[var(--muted)]">
                <span>{t("timeLeft")}</span>
                <b dir="ltr" className="tw:text-[var(--ink)]">
                  {mm}:{ss}
                </b>
              </p>
            )}
            <div className="tw:mt-6 tw:flex tw:gap-3">
              <button
                type="button"
                autoFocus
                className="arch-btn-quiet tw:min-h-[50px] tw:flex-1"
                onClick={() => setSubmitOpen(false)}
              >
                {t("keepWorking")}
              </button>
              <button
                type="button"
                className="arch-btn-primary tw:min-h-[50px] tw:flex-1"
                onClick={() => {
                  setSubmitOpen(false);
                  finish();
                }}
              >
                {t("submit")}
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
