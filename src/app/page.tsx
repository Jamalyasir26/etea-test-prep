// Home — preparation dashboard (live numbers from real attempts only).
"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  FileText,
  Flame,
  GraduationCap,
  Layers,
  PenLine,
  ScrollText,
  Target,
  type LucideIcon,
} from "lucide-react";
import {
  CORRECTIONS,
  CORRECTIONS_VERSION,
  COUNTS,
  FLASHCARDS,
  NOTES,
  PATTERN_BANNER,
  PATTERNS,
  PLAN21,
  SUBJECT_LABELS,
  VISIBLE_COUNTS,
  VISIBLE_MOCKS,
  BANK_KEYS,
  subjectKeyForLabel,
} from "@/lib/data";
import {
  computeStats,
  countDueFlashcards,
  countFlashcardBuckets,
  liveSessions,
  loadAttempts,
  localDayKey,
  safeRead,
  safeWrite,
  type Attempt,
  type QuizSession,
  type Stats,
} from "@/lib/tracking";
import { countPlanDone, loadMigratedPlanState, planTaskId, resolvePlanTaskText } from "@/lib/plan";
import { buildReviseQueue } from "@/lib/practice-advance";
import { greetingKeyForHour, pickNextAction } from "@/lib/next-action";
import { useLang } from "@/lib/i18n";
import TutorHealth from "@/components/TutorHealth";
import { TrackConfidenceBadge } from "@/components/StatusBadges";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FadeIn } from "@/components/motion";

// Step 2a — the acknowledged correction-notice version. The stored
// value is compared against CORRECTIONS_VERSION; a version bump
// re-shows the full notice.
const CORRECTIONS_ACK_KEY = "etea_corrections_ack_v1";

// UI/UX3 (§E.1) — whole LOCAL days between an attempt timestamp and
// the mount instant: both ends are reduced to localDayKey() first
// (the user's local calendar days, never a UTC slice), then the
// YYYY-MM-DD keys are differenced as plain calendar dates. Null for
// an unparseable date or before mount, so mock recency simply falls
// through the priority list instead of guessing.
function localDaysAgo(dateIso: string, nowTs: number | null): number | null {
  if (nowTs === null) return null;
  const then = new Date(dateIso);
  if (Number.isNaN(then.getTime())) return null;
  const dayNumber = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
  };
  return Math.max(
    0,
    dayNumber(localDayKey(new Date(nowTs))) - dayNumber(localDayKey(then)),
  );
}

const QUICK: {
  href: string;
  key: string;
  descKey: string;
  Icon: LucideIcon;
  /** Step 3b-audit — dashboard subtitles derived from the visible
   *  teaching-only counts, never hardcoded numbers. */
  descParams?: Record<string, string | number>;
}[] = [
  // UI/UX3 (§A.3) — study flow first, ZamungKor prominent as the
  // current preparation. The Tracks card leaves the home grid (it
  // stays in the sidebar, the counts line, and /tracks).
  { href: "/practice", key: "practice", descKey: "quickPracticeDesc", Icon: PenLine },
  {
    href: "/mock",
    key: "mocks",
    descKey: "quickMocksDesc",
    Icon: FileText,
    descParams: { mocks: VISIBLE_COUNTS.mocks },
  },
  { href: "/zamungkor", key: "zamungkor", descKey: "quickZamungkorDesc", Icon: ScrollText },
  { href: "/flashcards", key: "flashcards", descKey: "quickFlashDesc", Icon: Layers },
  { href: "/library", key: "library", descKey: "quickLibraryDesc", Icon: BookOpen },
  { href: "/plan", key: "plan", descKey: "quickPlanDesc", Icon: CalendarDays },
  { href: "/analysis", key: "analysis", descKey: "quickAnalysisDesc", Icon: BarChart3 },
  { href: "/tutor", key: "tutor", descKey: "quickTutorDesc", Icon: GraduationCap },
];

export default function Home() {
  const { t, tf, lang } = useLang();
  const [stats, setStats] = useState<Stats | null>(null);
  // UI/UX3 (§E.1) — the attempts array from the single loadAttempts
  // call below is retained (no extra storage read) so the revise
  // queue can be derived from it. `hour`/`nowTs` are mount-gated
  // device-local clock reads for the greeting and the next-action
  // deadline math; null before mount keeps SSR/first render stable.
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [hour, setHour] = useState<number | null>(null);
  const [nowTs, setNowTs] = useState<number | null>(null);
  const [planDone, setPlanDone] = useState(0);
  const [planState, setPlanState] = useState<Record<string, boolean>>({});
  const [dueCards, setDueCards] = useState(0);
  const [buckets, setBuckets] = useState({ fresh: 0, due: 0 });
  const [resumeSession, setResumeSession] = useState<QuizSession | null>(null);
  const [pattern, setPattern] = useState("B");
  // Step 2a — correction notice: full on first render (matches the
  // server HTML), compact after mount when this version was already
  // acknowledged. `expanded` is the reopen control's local state; it
  // never clears the acknowledgement.
  const [correctionsAcked, setCorrectionsAcked] = useState(false);
  const [correctionsExpanded, setCorrectionsExpanded] = useState(false);

  useEffect(() => {
    const loadedAttempts = loadAttempts();
    setAttempts(loadedAttempts);
    setStats(computeStats(loadedAttempts));
    setHour(new Date().getHours());
    setNowTs(Date.now());
    const ps = loadMigratedPlanState().state;
    setPlanState(ps);
    setPlanDone(countPlanDone(ps));
    // Stage 2 — FSRS due count (due-now + new cards, 0 when none due).
    // Pure in-memory read: it never writes or migrates stored state.
    const now = new Date();
    setDueCards(countDueFlashcards(FLASHCARDS, now));
    setBuckets(countFlashcardBuckets(FLASHCARDS, now));
    // Step 2a — the most recently started live session, if any, for
    // the genuine Resume action (never a fabricated one).
    setResumeSession(liveSessions()[0] ?? null);
    setCorrectionsAcked(safeRead(CORRECTIONS_ACK_KEY) === String(CORRECTIONS_VERSION));
  }, []);

  function acknowledgeCorrections() {
    safeWrite(CORRECTIONS_ACK_KEY, String(CORRECTIONS_VERSION));
    setCorrectionsAcked(true);
    setCorrectionsExpanded(false);
  }

  // Step 2b — the next unchecked task in PLAN21 order (read-only scan
  // of the stored plan state; task ids are the plan page's STABLE
  // content-addressed ids — read here, never changed). Null when all 63
  // tasks are done.
  let nextTask: string | null = null;
  outer: for (let di = 0; di < PLAN21.length; di++) {
    const tasks = PLAN21[di][1];
    for (let ti = 0; ti < tasks.length; ti++) {
      if (!planState[planTaskId(PLAN21[di][0], tasks[ti][0], tasks[ti][1])]) {
        // U1 (F1.6) — display text resolves via the plan resolver, like
        // the plan page; the id above still hashes the English fields.
        nextTask = resolvePlanTaskText(tasks[ti], lang).text;
        break outer;
      }
    }
  }

  // Step 2a — returning learner = any real stored activity: attempts,
  // flashcard reviews, plan progress, or a live session. A fresh
  // learner sees the three starting actions instead.
  const returning =
    stats !== null &&
    (stats.hasData || stats.flashReviewed > 0 || planDone > 0 || resumeSession !== null);

  // Step 2a — the Resume/Continue action, derived from the live
  // session's scope. Mock scopes resume deterministically (the mock
  // detail page reads the live session for that exact scope). Practice
  // scopes link to the subject's practice page, which resumes when its
  // stored subject/round still matches and otherwise starts a fresh
  // set — so the label says "Continue", never "Resume". Any other
  // scope falls back to starting topic practice (no guessing).
  let resumeAction: { href: string; label: string } | null = null;
  if (resumeSession) {
    const parts = resumeSession.scope.split(":");
    // Step 3a — a stored session for a HIDDEN mock must not offer a
    // Resume link into the not-found screen: only visible mocks resume
    // from here. Practice scopes are subject-based and unaffected.
    if (parts[0] === "mock" && parts[1] && VISIBLE_MOCKS.some((m) => m.id === parts[1])) {
      resumeAction = {
        href: `/mock/${parts[1]}${parts[2] === "trusted" ? "?mode=trusted" : ""}`,
        label: tf("resumeSession", { title: resumeSession.title }),
      };
    } else if (parts[0] === "practice" && parts[1]) {
      resumeAction = {
        href: `/practice?subject=${encodeURIComponent(parts[1])}`,
        label: tf("continuePractice", { subject: SUBJECT_LABELS[parts[1]] ?? parts[1] }),
      };
    }
  }

  // Drill links use the BANK key, not the display label (same fix as
  // /analysis): per-subject stats are keyed by label ("Islamiyat") but
  // /practice expects a bank key ("islamiyat") — passing the label
  // silently fell back to the stored subject and drilled the WRONG
  // subject. An unmapped label links to /practice with no subject
  // (honest fallback, never a guessed subject).
  function drillHref(label: string): string {
    const key = subjectKeyForLabel(label);
    // The legacy "Drawing/PE" label maps to drawing_pe, which is not
    // a practicable bank — and no question carries that label today.
    // Guard anyway: an unmapped or non-bank key links to /practice
    // with no subject, never a param the practice page would reject
    // (and silently drill the stored subject instead).
    if (!key || !(BANK_KEYS as readonly string[]).includes(key)) return "/practice";
    return `/practice?subject=${encodeURIComponent(key)}`;
  }

  // UI/UX3 (§E.1) — ONE primary next action, picked by the pure
  // priority list in next-action.ts from signals already on this
  // page. Resume is offered only when resumeAction survived the
  // hidden-mock guard above; weakest drills via drillHref (bank
  // key); lastMockDaysAgo is a local-day difference. Everything is
  // derived read-only — no new storage, no writes.
  const weakest = stats?.weakest[0] ?? null;
  const lastMock = stats?.mockHistory[0] ?? null;
  const nextAction = stats
    ? pickNextAction({
        returning,
        resume:
          resumeAction && resumeSession
            ? {
                href: resumeAction.href,
                label: resumeAction.label,
                answered: Object.keys(resumeSession.answers).length,
                total: resumeSession.questionIds.length,
                deadlineTs: resumeSession.deadlineTs,
                mode: resumeSession.mode,
              }
            : null,
        due: buckets.due,
        fresh: buckets.fresh,
        flashReviewed: stats.flashReviewed,
        reviseCount: buildReviseQueue(attempts).length,
        weakest: weakest
          ? {
              subject: weakest.subject,
              accuracy: weakest.accuracy,
              total: weakest.total,
              href: drillHref(weakest.subject),
            }
          : null,
        planDone,
        nextTask,
        lastMockDaysAgo: lastMock ? localDaysAgo(lastMock.date, nowTs) : null,
        hasAttempts: stats.hasData,
        nowTs,
      })
    : null;
  // Secondary actions: the existing three-action pool (resume-or-
  // practice, cards-or-mock by variant, plan) minus whichever href
  // equals the primary's, first two kept.
  const secondaryActions = nextAction
    ? [
        resumeAction
          ? { href: resumeAction.href, label: resumeAction.label }
          : { href: "/practice", label: t("startHerePractice") },
        returning
          ? { href: "/flashcards", label: t("startHereCards") }
          : { href: "/mock", label: t("startHereMock") },
        {
          href: "/plan",
          label: returning ? t("startHereContinuePlan") : t("startHerePlan"),
        },
      ]
        .filter((a) => a.href !== nextAction.href)
        .slice(0, 2)
    : [];

  // UI/UX3 (§A.3) — check lines per dashboard card: the check means
  // "included/available", never "answer correct", and the text
  // carries the meaning without the icon. Values derive at render
  // from data already on the page; before stats load only the
  // static lines show (no fake numbers), live lines appear with
  // stats. cardFlashDue (not a third cardsDueNew) and
  // cardPlanRemaining (not a third nextTask site) keep the
  // UI/UX2 M01/SW13 two-site pins honest.
  function checkLinesFor(href: string): ReactNode[] {
    switch (href) {
      case "/practice":
        return stats
          ? [
              tf("cardSubjectsCount", { n: BANK_KEYS.length }),
              weakest
                ? tf("cardPracticeWeak", {
                    subject: weakest.subject,
                    accuracy: Math.round(weakest.accuracy),
                  })
                : t("cardPracticeFresh"),
            ]
          : [tf("cardSubjectsCount", { n: BANK_KEYS.length })];
      case "/mock":
        return stats
          ? [
              lastMock
                ? tf("cardLastMock", {
                    correct: lastMock.correct,
                    total: lastMock.total,
                  })
                : t("cardNoMockYet"),
              t("cardMocksTrusted"),
            ]
          : [t("cardMocksTrusted")];
      case "/zamungkor":
        return [
          tf("cardZamCurrent", {
            n: VISIBLE_MOCKS.filter((m) => m.variant === "891").length,
          }),
          t("cardZamPrevious"),
        ];
      case "/flashcards":
        return stats
          ? [
              tf("cardFlashDue", { due: buckets.due, fresh: buckets.fresh }),
              tf("cardFlashReviewed", { n: stats.flashReviewed }),
            ]
          : [];
      case "/library":
        return [
          tf("cardLibrarySubjects", {
            subjects: Object.keys(NOTES).length,
            notes: COUNTS.notes,
          }),
          t("cardLibraryRecall"),
        ];
      case "/plan":
        return stats
          ? [
              <Fragment key="plan-done">
                <span dir="ltr">{planDone} / 63</span> {t("planTasksDone")}
              </Fragment>,
              planDone === 63
                ? t("planComplete")
                : tf("cardPlanRemaining", { n: 63 - planDone }),
            ]
          : [];
      case "/analysis":
        return stats
          ? [
              stats.hasData
                ? tf("cardAccuracy", { accuracy: Math.round(stats.accuracy) })
                : t("accuracyNoData"),
              tf("homeStreakLine", { n: stats.streakDays }),
            ]
          : [];
      case "/tutor":
        return [t("cardTutorLibrary"), t("cardTutorAskBar")];
      default:
        return [];
    }
  }

  const p = PATTERNS[pattern];
  return (
    <div>
      {/* Localization Pass 1 (RTL) — the site name is a proper name kept
          in English; isolated LTR so it cannot reorder in RTL mode.
          UI/UX3 (§A.1) — demoted to an eyebrow line (span byte-identical,
          only the wrapper tag changed) above the greeting + question. */}
      <p className="muted">
        <span dir="ltr">ETEA Prep Library — KP Government Jobs</span>
      </p>
      {/* UI/UX3 (§A.1) — mount-gated greeting (device-local hour, no
          name: there is no account/profile name to show) with reserved
          height so the line appearing causes no shift. The streak chip
          sits beside it once stats load, only at streakDays >= 1 —
          never a fake "0-day streak" boast. */}
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <p className="tw:m-0 tw:min-h-6 tw:text-base tw:font-medium tw:text-muted-foreground">
          {hour !== null ? t(greetingKeyForHour(hour)) : null}
        </p>
        {stats && stats.streakDays >= 1 && (
          <span className="tw:inline-flex tw:min-h-6 tw:items-center tw:gap-1 tw:rounded-full tw:bg-[#d9f0ef] tw:px-2.5 tw:py-0.5 tw:text-sm tw:font-medium tw:dark:bg-[#12383d]">
            <Flame className="tw:size-4 tw:shrink-0" aria-hidden="true" />
            {tf("homeStreakLine", { n: stats.streakDays })}
          </span>
        )}
      </div>
      <h1 className="tw:text-3xl tw:font-bold">{t("homeLaunchQuestion")}</h1>
      <p className="muted">
        {tf("homeIntro", {
          total: COUNTS.total,
          notes: COUNTS.notes,
          cards: COUNTS.cards,
          tracks: VISIBLE_COUNTS.tracks,
          mocks: VISIBLE_COUNTS.mocks,
        })}
      </p>
      {/* Step 3a — the counts above are the VISIBLE teaching scope;
          the note states it plainly. */}
      <p className="muted">{t("teachingOnlyNote")}</p>

      {/* Step 2a — "Start here": the dominant first card. UI/UX3
          (§A.2/§E.1) — transformed into the next-step card: ONE
          primary recommendation (dark pill CTA) with its reason line,
          plus two secondaries from the existing three-action pool.
          Rendered only once stats load, so the card never flashes the
          wrong variant. */}
      {stats && nextAction && (
        <div className="card">
          <h2>{t("startHereHeading")}</h2>
          <p className="muted">{returning ? t("startHereReturning") : t("startHereFresh")}</p>
          {/* UI/UX3 (§E.1) — why this action, under the sub-line. The
              resume title is the existing label verbatim; other titles
              and the reason render via t/tf keys from next-action.ts. */}
          <p className="tw:flex tw:items-start tw:gap-2">
            <Target className="tw:mt-0.5 tw:size-5 tw:shrink-0" aria-hidden="true" />
            <span className="tw:min-w-0">
              {tf(nextAction.reasonKey, nextAction.reasonParams ?? {})}
              {nextAction.reasonText && (
                <>
                  {" "}
                  <span dir="auto">{nextAction.reasonText}</span>
                </>
              )}
            </span>
          </p>
          {/* UI/UX2 M15 — the actions share one flex row (gap + wrap)
              instead of one paragraph, so no action strands alone on
              a line at 360px. Primary first as the dark pill
              (--ink bg / --paper text, inverts via tokens in dark). */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link
              className="tw:inline-flex tw:min-h-11 tw:items-center tw:justify-center tw:rounded-full tw:bg-[var(--ink)] tw:px-5 tw:font-medium tw:text-[var(--paper)] tw:no-underline"
              href={nextAction.href}
            >
              <span dir="auto">
                {nextAction.title ??
                  tf(nextAction.titleKey ?? "", nextAction.titleParams ?? {})}
              </span>
            </Link>
            {secondaryActions.map((a) => (
              <Link key={a.href} className="btn secondary" href={a.href}>
                <span dir="auto">{a.label}</span>
              </Link>
            ))}
          </div>
          <p className="muted">
            <span dir="auto">
              {tf("cardsDueNew", { due: buckets.due, fresh: buckets.fresh })}
            </span>
            {nextTask ? (
              <>
                {" · "}
                {t("planNextLabel")}{" "}
                <span dir="auto">{nextTask}</span>
              </>
            ) : (
              <>
                {" · "}
                {t("planComplete")}
              </>
            )}
          </p>
        </div>
      )}

      {/* Step 2a — correction notice, versioned acknowledgement. Full
          on first visit (or after a version bump); compact + reopen
          control once acknowledged. The notice is NEVER removed: the
          compact form keeps the heading, the pattern banner, and a
          control that reopens the full text. */}
      {!correctionsAcked || correctionsExpanded ? (
        <div className="alert red">
          <b>{t("correctionsHeading")}</b>
          <ul>
            {CORRECTIONS.map((c) => (
              // Factual correction statements stay English (precision) and
              // are isolated LTR so their punctuation cannot jump in RTL.
              <li key={c} dir="ltr">
                {c}
              </li>
            ))}
          </ul>
          <p>
            <b>
              <span dir="ltr">{PATTERN_BANNER}</span>
            </b>
          </p>
          {correctionsAcked ? (
            <p>
              <button className="secondary" onClick={() => setCorrectionsExpanded(false)}>
                {t("correctionsShowCompact")}
              </button>
            </p>
          ) : (
            <p>
              <button onClick={acknowledgeCorrections}>{t("correctionsAck")}</button>
            </p>
          )}
        </div>
      ) : (
        <div className="alert red">
          {/* UI/UX2 M14 — compact form: the button sits in its own
              paragraph (as the full form does), so it never wraps
              mid-paragraph flush against the banner text at 360px. */}
          <b>{t("correctionsHeading")}</b>{" "}
          <span dir="ltr">{PATTERN_BANNER}</span>
          <p>
            <button className="secondary" onClick={() => setCorrectionsExpanded(true)}>
              {t("correctionsShowFull")}
            </button>
          </p>
        </div>
      )}

      {/* UI/UX3 (§A.3) — dashboard card grid: 8 large rounded cards
          (icon square, title, desc, check list, dark pill CTA pinned
          to the card bottom). The whole card is not a link — text
          stays selectable and the CTA is the one clear 44px target,
          uniquely labelled per card. 1 column at 360/390/430px. */}
      <h2>{t("dashboard")}</h2>
      <div className="tw:grid tw:grid-cols-1 tw:gap-4 tw:sm:grid-cols-2 tw:xl:grid-cols-3">
        {QUICK.map((q, i) => {
          const lines = checkLinesFor(q.href);
          return (
            <FadeIn key={q.href} delay={i * 0.04} className="tw:h-full tw:min-w-0">
              <Card className="tw:h-full tw:min-w-0 tw:gap-3 tw:rounded-2xl tw:border-border tw:p-5 tw:shadow-sm tw:break-words">
                <div className="tw:flex tw:size-11 tw:items-center tw:justify-center tw:rounded-xl tw:bg-[#d9f0ef] tw:dark:bg-[#12383d]">
                  <q.Icon className="tw:size-6 tw:text-brand-teal tw:dark:text-[#7fd4d8]" aria-hidden="true" />
                </div>
                <p className="tw:m-0 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                  <span dir="auto" className="tw:min-w-0 tw:text-lg tw:font-semibold">
                    {t(q.key)}
                  </span>
                  {q.href === "/zamungkor" && (
                    <span className="sbadge sbadge-info">
                      <span dir="ltr">891</span>
                    </span>
                  )}
                </p>
                <p className="tw:m-0 tw:min-w-0 tw:text-sm tw:text-muted-foreground">
                  {q.descParams ? tf(q.descKey, q.descParams) : t(q.descKey)}
                </p>
                {lines.length > 0 && (
                  <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1.5 tw:p-0">
                    {lines.map((line, li) => (
                      <li key={li} className="tw:flex tw:items-start tw:gap-2 tw:text-sm">
                        <Check
                          className="tw:mt-0.5 tw:size-4 tw:shrink-0 tw:text-[#1e7d46] tw:dark:text-[#4cc38a]"
                          aria-hidden="true"
                        />
                        <span className="tw:min-w-0 tw:break-words">{line}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link
                  href={q.href}
                  className="tw:mt-auto tw:inline-flex tw:min-h-11 tw:w-full tw:items-center tw:justify-center tw:rounded-full tw:bg-[var(--ink)] tw:px-4 tw:font-medium tw:text-[var(--paper)] tw:no-underline"
                >
                  {tf("homeCardOpen", { title: t(q.key) })}
                </Link>
              </Card>
            </FadeIn>
          );
        })}
      </div>

      {/* Stage 3 part 2 — Command Center: the same 6 live stats as
          before (same data, same values), now shadcn Cards with a
          staggered entrance. The plan card adds a progress bar
          (planDone / 63). The due-today card links to /flashcards.
          Step 2a — every metric now shows its denominator/scope
          (sample size, streak rule, time scope, New/Due split), so no
          number stands alone without its meaning. */}
      {stats ? (
        <div className="grid">
          <FadeIn delay={0}>
            <Card className="tw:h-full tw:gap-1 tw:p-4">
              <p className="tw:m-0 tw:text-3xl tw:font-bold">{stats.totalAttempts}</p>
              <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">{t("attempts")}</p>
              <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">
                <span dir="ltr">
                  {tf("attemptsScope", { mcq: stats.totalQuestions, flash: stats.flashAttempts })}
                </span>
              </p>
            </Card>
          </FadeIn>
          <FadeIn delay={0.05}>
            <Card className="tw:h-full tw:gap-1 tw:p-4">
              <p className="tw:m-0 tw:text-3xl tw:font-bold">{stats.hasData ? `${Math.round(stats.accuracy)}%` : "—"}</p>
              <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">{t("accuracy")}</p>
              <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">
                {stats.hasData ? (
                  <span dir="ltr">
                    {tf("accuracySample", { correct: stats.totalCorrect, total: stats.totalQuestions })}
                  </span>
                ) : (
                  t("accuracyNoData")
                )}
              </p>
            </Card>
          </FadeIn>
          <FadeIn delay={0.1}>
            <Card className="tw:h-full tw:gap-1 tw:p-4">
              <p className="tw:m-0 tw:text-3xl tw:font-bold">{stats.streakDays}</p>
              <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">{t("streak")}</p>
              <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">{t("streakRule")}</p>
            </Card>
          </FadeIn>
          <FadeIn delay={0.15}>
            <Card className="tw:h-full tw:gap-1 tw:p-4">
              <p className="tw:m-0 tw:text-3xl tw:font-bold">
                {/* Stage 3 part 2 — LIVE DEFECT (a): this fraction was NOT
                    isolated, so in Urdu (RTL) mode the bidi algorithm
                    displayed "63 / 0" instead of "0 / 63". Same B03
                    pattern as the other fractions on this page. */}
                <span dir="ltr">
                  {planDone} / 63
                </span>
              </p>
              <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">{t("planTasksDone")}</p>
              <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">
                {nextTask ? (
                  <>
                    {t("planNextLabel")} <span dir="auto">{nextTask}</span>
                  </>
                ) : (
                  t("planComplete")
                )}
              </p>
              {/* Step 2a — numeric progressbar semantics (was role="img"). */}
              <div
                className="tw:mt-2 tw:h-2 tw:w-full tw:overflow-hidden tw:rounded-full tw:bg-muted"
                role="progressbar"
                aria-valuenow={planDone}
                aria-valuemin={0}
                aria-valuemax={63}
                aria-label={`${t("planProgressLabel")}: ${planDone} / 63`}
              >
                <div className="tw:h-full tw:rounded-full tw:bg-primary tw:dark:bg-[#7fd4d8]" style={{ width: `${(planDone / 63) * 100}%` }} />
              </div>
            </Card>
          </FadeIn>
          <FadeIn delay={0.2}>
            <Card className="tw:h-full tw:gap-1 tw:p-4">
              <p className="tw:m-0 tw:text-3xl tw:font-bold">
                {/* Step 2a (RTL) — duration isolated, like every other
                    number-bearing label on this page. */}
                <span dir="ltr">{tf("minsLabel", { mins: stats.totalMinutes })}</span>
              </p>
              <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">{t("timeSpent")}</p>
              <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">{t("timeScope")}</p>
            </Card>
          </FadeIn>
          <FadeIn delay={0.25}>
            <Link href="/flashcards" className="tw:block tw:h-full" style={{ textDecoration: "none", color: "inherit" }}>
              <Card className="tw:h-full tw:gap-1 tw:p-4">
                <p className="tw:m-0 tw:text-3xl tw:font-bold">
                  {/* Stage 2 (B03 pattern) — the count is isolated LTR. */}
                  <span dir="ltr">{dueCards}</span>
                </p>
                <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">{t("cardsDueLabel")}</p>
                <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">
                  <span dir="auto">
                    {tf("cardsDueNew", { due: buckets.due, fresh: buckets.fresh })}
                  </span>
                </p>
              </Card>
            </Link>
          </FadeIn>
        </div>
      ) : (
        /* Phase 4A — loading skeleton: shown only while stats/plan/due
           data is still loading (pre-mount null state), so no
           transient or zero values flash before the real computed
           values arrive. Same 6-card grid shape, so the swap causes
           no layout shift beyond the values themselves. */
        <div aria-busy="true">
          <p role="status" className="muted">{t("statsLoading")}</p>
          <div className="grid" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Card key={i} className="tw:h-full tw:gap-1 tw:p-4">
                <Skeleton className="tw:h-9 tw:w-24" />
                <Skeleton className="tw:h-4 tw:w-32" />
                <Skeleton className="tw:h-3 tw:w-40" />
              </Card>
            ))}
          </div>
        </div>
      )}
      {/* Step 2a — the empty state gets an immediate action, not just zeros. */}
      {stats && !stats.hasData && (
        <p className="muted">
          {t("noAttempts")}{" "}
          <Link className="btn" href="/practice">
            {t("startHerePractice")}
          </Link>
        </p>
      )}
      {stats && stats.weakest.length > 0 && (
        <div className="card">
          <h3>{t("weakAreas")}</h3>
          {stats.weakest.map((w) => (
            <p key={w.subject}>
              <span className={`heat ${w.accuracy < 50 ? "red" : w.accuracy < 70 ? "yellow" : "green"}`} />
              <span dir="ltr">{w.subject}</span> —{" "}
              <span dir="ltr">
                {Math.round(w.accuracy)}% ({tf("questionsShort", { n: w.total })})
              </span>{" "}
              <Link href={drillHref(w.subject)}>{t("drillArrow")}</Link>
            </p>
          ))}
          <p>
            <Link href="/analysis">{t("fullAnalysis")}</Link>
          </p>
        </div>
      )}

      <h2>{t("patternSelectorHeading")}</h2>
      <div className="card">
        <select aria-label={t("patternHeading")} value={pattern} onChange={(e) => setPattern(e.target.value)}>
          {Object.entries(PATTERNS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.name}
            </option>
          ))}
        </select>
        <p>
          <b>
            <span dir="auto">{p.name}</span>
          </b>
        </p>
        <p className="muted">
          {t("sourceLabel")} <span dir="ltr">{p.source}</span>
        </p>
        <p>
          {/* Step 2a — semantic confidence badge (same function as the
              track badges): the confidence string stays verbatim, the
              tone distinguishes confirmed / mixed / unverified. The
              old green/red merge is gone. */}
          <TrackConfidenceBadge conf={p.confidence} />
        </p>
      </div>

      {/* Stage 1 P2 (B06) — the stale Stage 0 wording ("answered via
          fallback … key status is unverified") is replaced by accurate
          wording plus the LIVE health status below. No historical claims. */}
      <div className="alert">
        <b>{t("tutorLiveHeading")}</b> {t("tutorLiveBody")}
        <TutorHealth variant="summary" />
      </div>
    </div>
  );
}
