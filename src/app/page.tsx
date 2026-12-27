// Home — preparation dashboard (live numbers from real attempts only).
// UI/UX5 v2 "The Arch": greeting + one-line state, arch gauge + next
// action, today strip, subject mastery, revision forecast, week path,
// explore list rows. Presentation only — every number below is derived
// read-only from data this page already loaded (attempts, FSRS state,
// plan state); no logic/storage changes.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  FileText,
  GraduationCap,
  Layers,
  PenLine,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import {
  CORRECTIONS,
  CORRECTIONS_VERSION,
  FLASHCARDS,
  NOTE_SUBJECTS,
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
  convertFlashStateToFsrs,
  countDueFlashcards,
  countFlashcardBuckets,
  forecastDue,
  liveSessions,
  loadAttempts,
  loadFlashState,
  localDayKey,
  safeRead,
  safeWrite,
  type Attempt,
  type DueForecastDay,
  type QuizSession,
  type Stats,
} from "@/lib/tracking";
import { countPlanDone, loadMigratedPlanState, planTaskId, resolvePlanTaskText } from "@/lib/plan";
import { buildReviseQueue } from "@/lib/practice-advance";
import { greetingKeyForHour, pickNextAction } from "@/lib/next-action";
import { useLang } from "@/lib/i18n";
import TutorHealth from "@/components/TutorHealth";
import { TrackConfidenceBadge } from "@/components/StatusBadges";
import { FadeIn } from "@/components/motion";
import {
  ArchGauge,
  ArchMark,
  Eyebrow,
  ForecastColumns,
  ListRow,
  MasteryBar,
  PathNodes,
  StreakChain,
  type PathNode,
  type StreakDay,
} from "@/components/Arch";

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

const EXPLORE_ICONS: Record<string, LucideIcon> = {
  "/practice": PenLine,
  "/mock": FileText,
  "/zamungkor": ScrollText,
  "/flashcards": Layers,
  "/library": BookOpen,
  "/plan": CalendarDays,
  "/analysis": BarChart3,
  "/tutor": GraduationCap,
};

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
  // UI/UX5 — per-day revision forecast (forecast[0] = today: new +
  // already due; [1] = tomorrow; [1..7] = the next 7 calendar days),
  // from the same read-only FSRS conversion as before. Null until
  // mount so the forecast columns show their skeleton, never zeros.
  const [forecast, setForecast] = useState<DueForecastDay[] | null>(null);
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
    // Upcoming revision, real counts only: the same read-only
    // in-memory FSRS conversion the buckets use (never
    // writes/migrates storage), then forecastDue over stored dueAt.
    const flashState = convertFlashStateToFsrs(
      loadFlashState() as unknown as Record<string, unknown>,
      FLASHCARDS,
      now,
    ).state;
    setForecast(forecastDue(FLASHCARDS, flashState, now, 8));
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
  // ONE quiet secondary (UI/UX5 hero): the existing three-action
  // pool (resume-or-practice, cards-or-mock by variant, plan) minus
  // whichever href equals the primary's, first kept — so a live
  // session that is not the primary stays reachable as the secondary.
  const secondaryAction = nextAction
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
      ].find((a) => a.href !== nextAction.href) ?? null
    : null;

  // Dashboard numbers, every one sourced from data already loaded
  // above (no new storage reads/writes): questionsToday = MCQ
  // questions (quiz+mock, the totalQuestions definition; flashcard
  // self-ratings excluded) in attempts whose LOCAL day is today;
  // mocksAttempted = distinct VISIBLE mocks with a stored mock
  // attempt. Overall preparation (arch gauge) = plan tasks + mocks
  // attempted over their real denominators (63 + visible mocks) —
  // the prototype's combined figure, no invented weighting.
  const questionsToday =
    nowTs === null
      ? 0
      : attempts.reduce((sum, a) => {
          if (a.kind === "flash") return sum;
          const d = new Date(a.date);
          return !Number.isNaN(d.getTime()) &&
            localDayKey(d) === localDayKey(new Date(nowTs))
            ? sum + a.total
            : sum;
        }, 0);
  const visibleMockIds = new Set(VISIBLE_MOCKS.map((m) => m.id));
  const mocksAttempted = new Set(
    attempts
      .filter((a) => a.kind === "mock" && a.mockId && visibleMockIds.has(a.mockId))
      .map((a) => a.mockId),
  ).size;
  const overallDone = planDone + mocksAttempted;
  const overallTotal = 63 + VISIBLE_COUNTS.mocks;

  // Streak chain (Mon–Sun of the current local week): a past day is
  // "done" only when a real attempt (any kind, the streak rule)
  // falls on it; today is ringed; later days are upcoming. Derived
  // read-only from the attempt dates already loaded.
  const streakDays: StreakDay[] = (() => {
    if (nowTs === null) return Array<StreakDay>(7).fill("upcoming");
    const studied = new Set(
      attempts
        .map((a) => new Date(a.date))
        .filter((d) => !Number.isNaN(d.getTime()))
        .map((d) => localDayKey(d)),
    );
    const today = new Date(nowTs);
    const todayIdx = (today.getDay() + 6) % 7; // Monday = 0
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - todayIdx);
    return Array.from({ length: 7 }, (_, i): StreakDay => {
      if (i === todayIdx) return "today";
      if (i > todayIdx) return "upcoming";
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return studied.has(localDayKey(d)) ? "done" : "upcoming";
    });
  })();

  // Subject mastery rows: subjects with real per-subject data, most
  // practised first, up to 6 — with the weakest subject always
  // included (it carries the amber bar + Practise action, folding
  // the old weak-areas panel into this one list).
  const masteryRows = (() => {
    if (!stats) return [];
    const rows = Object.entries(stats.perSubject)
      .filter(([, v]) => v.total > 0)
      .map(([subject, v]) => ({ subject, accuracy: v.accuracy, total: v.total }))
      .sort((a, b) => b.total - a.total || a.accuracy - b.accuracy);
    const top = rows.slice(0, 6);
    if (weakest && !top.some((r) => r.subject === weakest.subject)) {
      const weakRow = rows.find((r) => r.subject === weakest.subject);
      if (weakRow) top.splice(top.length - 1, 1, weakRow);
    }
    return top;
  })();

  // Week path: the 7 plan days of the current week of the 21-day
  // plan. Current day = first day whose tasks are not all done
  // (read-only scan of stored plan state); a day is "done" only
  // when every task is checked, the current day is ringed, the
  // rest upcoming. All 21 done → last week, all done.
  const planDayDone = PLAN21.map(([dayLabel, tasks]) =>
    tasks.every((task) => planState[planTaskId(dayLabel, task[0], task[1])]),
  );
  const firstOpenDay = planDayDone.indexOf(false);
  const currentPlanDay = firstOpenDay === -1 ? PLAN21.length : firstOpenDay + 1;
  const weekStart = Math.floor((currentPlanDay - 1) / 7) * 7;
  const weekNodes: PathNode[] = PLAN21.slice(weekStart, weekStart + 7).map((_, i) => {
    const day = weekStart + i + 1;
    const state = planDayDone[day - 1]
      ? "done"
      : day === currentPlanDay && firstOpenDay !== -1
        ? "current"
        : "upcoming";
    return {
      state,
      label:
        state === "current"
          ? `${t("dayWord")} ${day} · ${t("todayWord")}`
          : `${t("dayWord")} ${day}`,
      number: day,
      href: "/plan",
      ariaLabel: `${t("dayWord")} ${day}`,
    };
  });

  // Forecast columns: today + the next 6 days, weekday names from
  // the forecast's own local dates (Latin numerals in every
  // language, matching the app's tabular-number convention).
  const locale = lang === "ur" ? "ur-PK-u-nu-latn" : "en-GB";
  const dateEyebrow =
    nowTs === null
      ? null
      : new Intl.DateTimeFormat(locale, {
          weekday: "long",
          day: "numeric",
          month: "long",
        }).format(new Date(nowTs));
  const forecastDays = (forecast ?? []).slice(0, 7).map((d, i) => {
    const [y, m, dd] = d.date.split("-").map(Number);
    return {
      label:
        i === 0
          ? t("todayWord")
          : new Intl.DateTimeFormat(locale, { weekday: "short" }).format(
              new Date(y, m - 1, dd),
            ),
      value: d.due,
      today: i === 0,
    };
  });
  const dueTomorrowCount = forecast?.[1]?.due ?? 0;
  const dueWeekCount = (forecast ?? []).slice(1).reduce((sum, d) => sum + d.due, 0);

  // Explore rows: 8 destinations, real meta from derived counts /
  // live state (never hardcoded numbers; static meta only where the
  // count itself is the derived value).
  const exploreRows: { href: string; title: string; meta: string }[] = [
    {
      href: "/practice",
      title: t("practice"),
      meta: `${VISIBLE_COUNTS.total.toLocaleString("en-US")} · ${tf("cardSubjectsCount", { n: BANK_KEYS.length })}`,
    },
    {
      href: "/mock",
      title: t("mocks"),
      meta: tf("quickMocksDesc", { mocks: VISIBLE_COUNTS.mocks }),
    },
    {
      href: "/zamungkor",
      title: t("zamungkor"),
      meta: tf("cardZamCurrent", {
        n: VISIBLE_MOCKS.filter((m) => m.variant === "891").length,
      }),
    },
    {
      href: "/flashcards",
      title: t("flashcards"),
      meta: stats
        ? tf("cardFlashReviewed", { n: stats.flashReviewed })
        : t("quickFlashDesc"),
    },
    {
      href: "/library",
      title: t("library"),
      meta: tf("cardLibrarySubjects", {
        subjects: NOTE_SUBJECTS.length,
        notes: VISIBLE_COUNTS.notes,
      }),
    },
    {
      href: "/plan",
      title: t("plan"),
      meta: !stats
        ? t("quickPlanDesc")
        : firstOpenDay === -1
          ? t("planComplete")
          : `${t("dayWord")} ${tf("ofCount", { a: currentPlanDay, b: PLAN21.length })}`,
    },
    { href: "/analysis", title: t("analysis"), meta: t("quickAnalysisDesc") },
    { href: "/tutor", title: t("tutor"), meta: t("quickTutorDesc") },
  ];

  const p = PATTERNS[pattern];
  const sectionHead = "tw:flex tw:items-baseline tw:justify-between tw:gap-4";
  const quietLink =
    "tw:-my-3 tw:inline-flex tw:min-h-11 tw:flex-none tw:items-center tw:px-1 tw:text-[13px] tw:font-semibold tw:text-[var(--teal-strong)] tw:no-underline tw:dark:text-[var(--teal)]";

  return (
    <div>
      {/* 1 · Greeting: eyebrow date, display greeting, one-line state
          (due/new · streak). No explanatory paragraph. Before mount
          the launch question holds the display line (same geometry,
          SSR-stable) and the state line reserves its height. */}
      <FadeIn delay={0}>
        <Eyebrow className="tw:min-h-[14px]">{dateEyebrow ?? " "}</Eyebrow>
        <h1 className="arch-display tw:mt-2">
          {hour !== null ? t(greetingKeyForHour(hour)) : t("homeLaunchQuestion")}
        </h1>
        <p className="arch-body tw:m-0 tw:mt-1.5 tw:min-h-[22px] tw:text-[var(--muted)]">
          {stats ? (
            <>
              <span dir="auto">
                {tf("cardsDueNew", { due: buckets.due, fresh: buckets.fresh })}
              </span>
              {stats.streakDays >= 1 && (
                <>
                  {" · "}
                  <span dir="auto">{tf("homeStreakLine", { n: stats.streakDays })}</span>
                </>
              )}
            </>
          ) : null}
        </p>
      </FadeIn>

      {/* Step 2a — correction notice, versioned acknowledgement. Full
          on first visit (or after a version bump); once acknowledged
          it becomes a quiet note + disclosure. The notice is NEVER
          removed and its wording is verbatim. */}
      {!correctionsAcked ? (
        <div className="arch-note arch-note-warning tw:mt-6">
          <p className="tw:m-0">
            <b>{t("correctionsHeading")}</b>
          </p>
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
          <p className="tw:mb-0">
            <button type="button" className="arch-btn-primary" onClick={acknowledgeCorrections}>
              {t("correctionsAck")}
            </button>
          </p>
        </div>
      ) : (
        <div className="arch-note tw:mt-6">
          <p className="tw:m-0">
            <b>{t("correctionsHeading")}</b>{" "}
            <span dir="ltr">{PATTERN_BANNER}</span>
          </p>
          <details
            className="arch-disclosure tw:mt-2"
            open={correctionsExpanded}
            onToggle={(e) => setCorrectionsExpanded(e.currentTarget.open)}
          >
            <summary>{t("correctionsShowFull")}</summary>
            <ul>
              {CORRECTIONS.map((c) => (
                <li key={c} dir="ltr">
                  {c}
                </li>
              ))}
            </ul>
            <p className="tw:mb-0">
              <button
                type="button"
                className="arch-btn-quiet"
                onClick={() => setCorrectionsExpanded(false)}
              >
                {t("correctionsShowCompact")}
              </button>
            </p>
          </details>
        </div>
      )}

      {/* 2 · Hero: arch gauge (overall preparation) beside the ONE
          next action. Skeletons reserve the geometry before stats
          load, so no zero/flash variant ever shows. */}
      {stats && nextAction ? (
        <div className="tw:mt-6 tw:grid tw:gap-4 tw:md:grid-cols-2 tw:md:gap-5">
          <FadeIn delay={0.04} className="tw:h-full tw:min-w-0">
            <div className="arch-card-static tw:h-full">
              <Eyebrow>{t("overallPreparation")}</Eyebrow>
              <ArchGauge
                className="tw:mt-3"
                value={overallTotal ? overallDone / overallTotal : 0}
                label={t("overallPreparation")}
                caption={tf("ofCount", { a: overallDone, b: overallTotal })}
                lines={[
                  { label: t("plan"), value: `${planDone} / 63` },
                  {
                    label: t("mocks"),
                    value: `${mocksAttempted} / ${VISIBLE_COUNTS.mocks}`,
                  },
                ]}
              />
            </div>
          </FadeIn>
          <FadeIn delay={0.08} className="tw:h-full tw:min-w-0">
            {/* Solid teal in light; surface + teal CTA in dark. */}
            <div className="arch-card-static tw:flex tw:h-full tw:flex-col tw:border-[var(--teal)] tw:bg-[var(--teal)] tw:text-[var(--on-teal)] tw:dark:border-[var(--line)] tw:dark:bg-[var(--card)] tw:dark:text-[var(--ink)]">
              <Eyebrow className="tw:text-[var(--teal-tint2)] tw:dark:text-[var(--muted)]">
                {t("nextAction")}
              </Eyebrow>
              {/* The reason is the card's statement (verbatim from
                  next-action.ts); the CTA below carries the action
                  label, so nothing repeats. */}
              <h2 className="arch-title tw:mt-2.5 tw:text-[23px] tw:leading-[29px]">
                {tf(nextAction.reasonKey, nextAction.reasonParams ?? {})}
                {nextAction.reasonText && (
                  <>
                    {" "}
                    <span dir="auto">{nextAction.reasonText}</span>
                  </>
                )}
              </h2>
              <div className="tw:min-h-[22px] tw:flex-1" />
              <Link
                href={nextAction.href}
                className="arch-btn-primary tw:min-h-[52px] tw:w-full tw:bg-[var(--on-teal)] tw:text-[15px] tw:font-[650] tw:text-[var(--teal-strong)] tw:dark:bg-[var(--teal)] tw:dark:text-[var(--on-teal)]"
              >
                <span dir="auto">
                  {nextAction.title ??
                    tf(nextAction.titleKey ?? "", nextAction.titleParams ?? {})}
                </span>
                <ArrowRight className="shell-flip-rtl tw:size-[18px] tw:flex-none" aria-hidden="true" />
              </Link>
              {secondaryAction && (
                <Link
                  href={secondaryAction.href}
                  className="tw:mt-2 tw:inline-flex tw:min-h-11 tw:items-center tw:self-center tw:px-3.5 tw:text-[13px] tw:font-semibold tw:text-inherit tw:underline tw:underline-offset-[3px] tw:opacity-90"
                >
                  <span dir="auto">{secondaryAction.label}</span>
                </Link>
              )}
            </div>
          </FadeIn>
        </div>
      ) : (
        <div className="tw:mt-6 tw:grid tw:gap-4 tw:md:grid-cols-2 tw:md:gap-5" aria-busy="true">
          <p role="status" className="tw:sr-only">
            {t("statsLoading")}
          </p>
          {[0, 1].map((i) => (
            <div key={i} aria-hidden="true" className="arch-card-static tw:min-h-[320px]">
              <div className="arch-skeleton tw:h-4 tw:w-36 tw:max-w-full" />
              <div className="arch-skeleton tw:mx-auto tw:mt-6 tw:h-44 tw:w-44 tw:max-w-full" />
              <div className="arch-skeleton tw:mt-6 tw:h-4 tw:w-48 tw:max-w-full" />
            </div>
          ))}
        </div>
      )}

      {/* 3 · Today strip: streak chain + today's questions + accuracy,
          quiet stats with hairline dividers, no boxes-in-boxes. */}
      {stats && (
        <FadeIn delay={0.12}>
          <div className="tw:mt-8 tw:grid tw:grid-cols-[1.35fr_1fr_1fr] tw:border-y tw:border-[var(--line)] tw:py-[18px]">
            <div className="tw:min-w-0 tw:pe-3">
              <Eyebrow>{t("streak")}</Eyebrow>
              <StreakChain
                className="tw:mt-1 tw:max-[480px]:[&_.arch-streak-dot]:size-[11px] tw:max-[480px]:[&_.arch-streak-link]:w-[5px]"
                days={streakDays}
                count={stats.streakDays}
                countLabel={t("daysWord")}
                label={`${tf("homeStreakLine", { n: stats.streakDays })} — ${t("streakRule")}`}
              />
            </div>
            <div className="tw:min-w-0 tw:border-s tw:border-[var(--line)] tw:px-3">
              <Eyebrow>{t("chartQuestionsWord")}</Eyebrow>
              <p className="arch-num tw:m-0 tw:mt-1 tw:text-[28px] tw:leading-8 tw:font-[650] tw:tracking-[-0.02em]">
                {questionsToday}
              </p>
              <p className="tw:m-0 tw:mt-0.5 tw:text-xs tw:text-[var(--muted)]">
                {t("todayWord")}
              </p>
            </div>
            <div className="tw:min-w-0 tw:border-s tw:border-[var(--line)] tw:ps-3">
              <Eyebrow>{t("accuracy")}</Eyebrow>
              <p className="arch-num tw:m-0 tw:mt-1 tw:text-[28px] tw:leading-8 tw:font-[650] tw:tracking-[-0.02em]">
                {stats.hasData ? (
                  <>
                    {Math.round(stats.accuracy)}
                    <span className="tw:text-[15px] tw:font-semibold tw:text-[var(--muted)]">%</span>
                  </>
                ) : (
                  "—"
                )}
              </p>
              <p className="tw:m-0 tw:mt-0.5 tw:text-xs tw:text-[var(--muted)]">
                {stats.hasData
                  ? tf("accuracySample", {
                      correct: stats.totalCorrect,
                      total: stats.totalQuestions,
                    })
                  : t("accuracyNoData")}
              </p>
            </div>
          </div>
        </FadeIn>
      )}

      {/* 4 + 5 · Subject mastery (weak areas folded in) and the
          revision forecast. */}
      <div className="tw:mt-9 tw:grid tw:gap-9 tw:lg:grid-cols-[1.18fr_0.82fr] tw:lg:gap-11">
        <FadeIn delay={0.16} className="tw:min-w-0">
          <section aria-label={t("subjectMastery")}>
            <div className={sectionHead}>
              <h2 className="tw:m-0"><span className="arch-eyebrow">{t("subjectMastery")}</span></h2>
              <Link href="/analysis" className={quietLink}>
                {t("fullAnalysis")}
              </Link>
            </div>
            <div className="tw:mt-2">
              {!stats ? (
                <div aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="tw:flex tw:min-h-[52px] tw:items-center tw:gap-3.5 tw:border-b tw:border-[var(--line2)]"
                    >
                      <div className="arch-skeleton tw:h-4 tw:w-24" />
                      <div className="arch-skeleton tw:h-1.5 tw:flex-1" />
                      <div className="arch-skeleton tw:h-4 tw:w-10" />
                    </div>
                  ))}
                </div>
              ) : masteryRows.length === 0 ? (
                <div className="arch-empty">
                  <p className="tw:m-0">{t("noAttempts")}</p>
                  <Link href="/practice" className="arch-btn-quiet tw:mt-4">
                    {t("startHerePractice")}
                  </Link>
                </div>
              ) : (
                masteryRows.map((row) => {
                  const isWeakest = weakest?.subject === row.subject;
                  return (
                    <MasteryBar
                      key={row.subject}
                      className="tw:max-[480px]:gap-2.5 tw:max-[480px]:[&>span:first-child]:w-20"
                      label={row.subject}
                      pct={row.accuracy}
                      weak={isWeakest}
                      action={
                        isWeakest ? (
                          <Link
                            href={drillHref(row.subject)}
                            aria-label={tf("nextActionDrill", { subject: row.subject })}
                            className="arch-chip tw:flex-none tw:border-transparent tw:bg-[var(--amber-tint)] tw:px-2.5 tw:whitespace-nowrap tw:text-[var(--amber-text)]"
                          >
                            {t("practiseWord")}
                          </Link>
                        ) : undefined
                      }
                    />
                  );
                })
              )}
            </div>
          </section>
        </FadeIn>

        <FadeIn delay={0.2} className="tw:min-w-0">
          <section aria-label={t("revisionForecast")}>
            <div className={sectionHead}>
              <h2 className="tw:m-0"><span className="arch-eyebrow">{t("revisionForecast")}</span></h2>
            </div>
            <div className="arch-card-static tw:mt-4 tw:px-5 tw:pt-5 tw:pb-4">
              <ForecastColumns
                days={forecastDays}
                loading={forecast === null}
                label={`${t("chartDueForecast")}: ${forecastDays
                  .map((d) => `${d.label} ${d.value}`)
                  .join(", ")}`}
              />
              {forecast !== null && (
                <p className="arch-small tw:m-0 tw:mt-3.5 tw:border-t tw:border-[var(--line2)] tw:pt-3 tw:text-[var(--muted)]">
                  <span dir="auto">{tf("dueTomorrow", { n: dueTomorrowCount })}</span>
                  {" · "}
                  <span dir="auto">{tf("dueThisWeek", { n: dueWeekCount })}</span>
                  {" · "}
                  <span dir="auto">{tf("navDueBadge", { n: dueCards })}</span>
                </p>
              )}
            </div>
          </section>
        </FadeIn>
      </div>

      {/* 6 · Week path: the current week of the 21-day plan. */}
      <FadeIn delay={0.24}>
        <section aria-label={t("weekPath")} className="tw:mt-9">
          <div className={sectionHead}>
            <h2 className="tw:m-0"><span className="arch-eyebrow">{t("weekPath")}</span></h2>
            <Link href="/plan" className={quietLink}>
              {t("plan")}
            </Link>
          </div>
          {stats ? (
            <div className="arch-card-static tw:mt-4 tw:px-5 tw:pt-6 tw:pb-[18px]">
              <PathNodes nodes={weekNodes} label={t("weekPath")} />
              <p className="arch-small tw:m-0 tw:mt-4 tw:flex tw:flex-wrap tw:justify-between tw:gap-x-3.5 tw:gap-y-1 tw:border-t tw:border-[var(--line2)] tw:pt-3 tw:text-[var(--muted)]">
                <span className="tw:min-w-0">
                  {nextTask ? (
                    <>
                      {t("planNextLabel")} <span dir="auto">{nextTask}</span>
                    </>
                  ) : (
                    t("planComplete")
                  )}
                </span>
                <span dir="auto" className="arch-num">
                  {tf("cardPlanRemaining", { n: 63 - planDone })}
                </span>
              </p>
            </div>
          ) : (
            <div aria-hidden="true" className="arch-card-static tw:mt-4">
              <div className="arch-skeleton tw:h-[104px] tw:w-full" />
            </div>
          )}
        </section>
      </FadeIn>

      {/* 7 · Explore: 8 destinations as clean list rows, real meta. */}
      <FadeIn delay={0.28}>
        <section aria-label={t("explore")} className="tw:mt-9">
          <h2 className="tw:m-0"><span className="arch-eyebrow">{t("explore")}</span></h2>
          <div className="tw:mt-2 tw:grid tw:sm:grid-cols-2 tw:sm:gap-x-11">
            {exploreRows.map((row) => (
              <ListRow
                key={row.href}
                icon={EXPLORE_ICONS[row.href]}
                title={row.title}
                meta={row.meta}
                href={row.href}
              />
            ))}
          </div>
        </section>
      </FadeIn>

      {/* Pattern selector behind a disclosure; functionality and
          wording preserved verbatim inside. */}
      <details className="arch-disclosure tw:mt-9">
        <summary>{t("aboutThisPattern")}</summary>
        <p className="arch-small tw:mt-0 tw:text-[var(--muted)]">
          {t("patternSelectorHeading")}
        </p>
        <select
          aria-label={t("patternHeading")}
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          className="tw:min-h-11"
        >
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
        <p className="tw:text-[var(--muted)]">
          {t("sourceLabel")} <span dir="ltr">{p.source}</span>
        </p>
        <p className="tw:mb-0">
          {/* Semantic confidence badge: the confidence string stays
              verbatim, the tone distinguishes confirmed / mixed /
              unverified. */}
          <TrackConfidenceBadge conf={p.confidence} />
        </p>
      </details>

      {/* AI Tutor honesty wording behind a disclosure; the live
          health line stays visible as a quiet caption. */}
      <details className="arch-disclosure">
        <summary>{t("tutorLiveHeading")}</summary>
        <p className="arch-small tw:m-0 tw:text-[var(--muted)]">{t("tutorLiveBody")}</p>
      </details>
      <div className="arch-small tw:text-[var(--muted)]">
        <TutorHealth variant="summary" />
      </div>

      {/* Quiet counts caption (exact derived numbers) + the
          teaching-only note, once. */}
      <footer className="tw:mt-10 tw:border-t tw:border-[var(--line2)] tw:pt-[18px]">
        <p className="arch-small tw:m-0 tw:flex tw:items-start tw:gap-2.5 tw:text-[var(--muted)]">
          <ArchMark size={17} className="tw:mt-0.5 tw:flex-none tw:text-[var(--muted)]" />
          <span>
            <span dir="ltr">ETEA Prep Library — KP Government Jobs</span>
            <br />
            <span className="arch-num">
              {tf("homeIntro", {
                total: VISIBLE_COUNTS.total.toLocaleString("en-US"),
                notes: VISIBLE_COUNTS.notes,
                cards: VISIBLE_COUNTS.cards,
                tracks: VISIBLE_COUNTS.tracks,
                mocks: VISIBLE_COUNTS.mocks,
              })}
            </span>
          </span>
        </p>
        <p className="arch-small tw:m-0 tw:mt-2 tw:text-[var(--muted)]">
          {t("teachingOnlyNote")}
        </p>
      </footer>
    </div>
  );
}
