// Flashcards — FSRS-7 adaptive spaced repetition (Again/Hard/Good/Easy).
// Scheduling is ts-fsrs 6.0.0 (see src/lib/fsrs.ts): each card carries
// stability/difficulty, due is a datetime, and learning steps are 1m/10m
// (same-day reviews). The session queue is built ONCE at session start
// (buildReviewQueue: due cards earliest-first, then new cards in bank
// order) and is never re-sorted by grading: advanceReviewQueue only
// appends a Learning/Relearning card to the end of the session
// (same-session relearning). Future-due cards are not in the live queue
// unless the user explicitly picks cram mode. Card ids are stable hashes
// of front+back (never array indices), so stored scheduling state
// survives content edits. On first load after Stage 2, the old
// fixed-ladder state is migrated (due dates preserved, intervals
// restarted) with the original state saved verbatim as a backup — see
// runFlashMigration in src/lib/tracking.ts. Every grade is stored
// locally and feeds the Analysis page (flashcard attempts are
// self-ratings and are NOT mixed into MCQ accuracy).
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Check, Layers } from "lucide-react";
import { ArchGauge, ArchMark, Eyebrow, ListRow, StreakChain, type StreakDay } from "@/components/Arch";
import {
  FLASHCARDS,
  flashcardCategoryLabel,
  resolveFlashcardView,
  type Flashcard,
} from "@/lib/data";
import { lri, useLang } from "@/lib/i18n";
import { Reveal } from "@/components/motion";
import {
  advanceReviewQueue,
  buildReviewQueue,
  computeStats,
  dayKey,
  loadAttempts,
  download,
  exportProgress,
  flashcardId,
  gradeButtonLabel,
  recordAttempt,
  runFlashMigration,
  saveFlashState,
  type FlashGrade,
  type FlashMigrationInfo,
  type FlashState,
} from "@/lib/tracking";
import {
  formatFsrsInterval,
  formatLocalDueDate,
  initFsrsScheduler,
  previewFsrsGrades,
  reviewFsrsCard,
  type FsrsPreview,
  type FsrsScheduler,
} from "@/lib/fsrs";

type CardWithId = Flashcard & { id: string };

const STATE_KEY = ["stateNew", "stateLearning", "stateReview", "stateRelearning"] as const;

export default function FlashcardsPage() {
  return (
    <Suspense>
      <FlashcardsInner />
    </Suspense>
  );
}

function FlashcardsInner() {
  const { lang, t, tf } = useLang();
  const search = useSearchParams();
  // Step 2b — reduced-motion users get the plain instant-swap
  // card (no 3D rotation); everyone else gets the motion flip below.
  const reduceMotion = useReducedMotion();
  const [scheduler, setScheduler] = useState<FsrsScheduler | null>(null);
  const [state, setState] = useState<FlashState>({});
  const [loaded, setLoaded] = useState(false);
  const [migration, setMigration] = useState<FlashMigrationInfo | null>(null);
  const [migrationDismissed, setMigrationDismissed] = useState(false);
  // Step 2b — ?category= deep link (Library "related flashcards"
  // links point here). Validated against the real categories; an
  // unknown value falls back to "All", never a guessed category.
  const [category, setCategory] = useState(() => {
    const c = search.get("category");
    return c && FLASHCARDS.some((f) => f.category === c) ? c : "All";
  });
  const [cram, setCram] = useState(false);
  // Session queue: set ONLY at session start and by advanceReviewQueue's
  // append. It is never recomputed from `state` during the session.
  const [queue, setQueue] = useState<string[]>([]);
  const [pos, setPos] = useState(0);
  // Step 2b — session composition, snapshotted at session start: new
  // cards vs due reviews in THIS session's queue. Separate numbers,
  // never conflated into one single total.
  const [composition, setComposition] = useState({ fresh: 0, due: 0 });
  const [flipped, setFlipped] = useState(false);
  const [session, setSession] = useState({ correct: 0, total: 0 });
  const [sessionStart, setSessionStart] = useState(() => Date.now());
  const [done, setDone] = useState(false);
  // Step 2b — failed-save warning: set when a grade's save fails, with
  // retry + export actions. Cleared by the next successful save.
  const [saveFailed, setSaveFailed] = useState(false);
  const [saveRecovered, setSaveRecovered] = useState(false);
  // Step 2 fixes — the most recently graded card's next review: the
  // stored due datetime + the interval grading scheduled, captured at
  // grade time (the interval must not shrink as the clock moves).
  // Rendered as a local calendar date + the relative interval, and
  // cleared by startSession so it never describes a previous session.
  const [lastGraded, setLastGraded] = useState<{ dueAt: string; intervalMs: number } | null>(null);
  // UI/UX5 presentation only: per-card Urdu override (front_ur/back_ur),
  // grade colour-wash, and a streak snapshot for the session chrome.
  // None of these read or write scheduling state.
  const [showUrdu, setShowUrdu] = useState(false);
  const [wash, setWash] = useState<{ grade: FlashGrade; n: number } | null>(null);
  const [streak, setStreak] = useState<{ days: StreakDay[]; count: number } | null>(null);

  const cards: CardWithId[] = useMemo(
    () => FLASHCARDS.map((c) => ({ ...c, id: flashcardId(c.front, c.back) })),
    [],
  );
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(FLASHCARDS.map((c) => c.category))).sort()],
    [],
  );

  function startSession(cat: string, cramMode: boolean, flash: FlashState) {
    const q = buildReviewQueue(cards, flash, new Date(), { category: cat, cram: cramMode });
    setQueue(q);
    // Step 2b — snapshot the session composition from the built queue:
    // unique cards with no stored state are New; the rest are due
    // reviews. Computed from the same queue + state the session uses.
    const unique = [...new Set(q)];
    const fresh = unique.filter((id) => !flash[id]).length;
    setComposition({ fresh, due: unique.length - fresh });
    setPos(0);
    setFlipped(false);
    setSession({ correct: 0, total: 0 });
    setSessionStart(Date.now());
    setDone(false);
    setSaveFailed(false);
    setSaveRecovered(false);
    setLastGraded(null);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Scheduler creation is async (cached); the session starts only
      // once it is ready, so grade previews are always available.
      const s = await initFsrsScheduler();
      if (cancelled) return;
      setScheduler(s);
      const { state: migrated, info } = runFlashMigration(FLASHCARDS);
      if (cancelled) return;
      setMigration(info);
      // UI/UX5: streak chain from real attempt days (Mon-Sun of this
      // week, local days via dayKey) + the existing streak count.
      const attempts = loadAttempts();
      const studied = new Set(attempts.map((a) => dayKey(a.date)));
      const monday = new Date();
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      const todayKey = dayKey(new Date().toISOString());
      setStreak({
        count: computeStats(attempts).streakDays,
        days: Array.from({ length: 7 }, (_, i) => {
          const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
          const k = dayKey(d.toISOString());
          return k === todayKey ? "today" : studied.has(k) ? "done" : "upcoming";
        }) as StreakDay[],
      });
      setState(migrated);
      setLoaded(true);
      startSession(category, false, migrated);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const card = queue[pos] !== undefined ? byId.get(queue[pos]) : undefined;
  const cardState = card ? state[card.id] : undefined;
  // Phase 2 — resolved card text in the chosen language (item-level
  // fallback: whole English card when any translated field is
  // missing). The stored card object — and its id — never change.
  const cardView = card ? resolveFlashcardView(card, lang) : null;

  // FSRS-computed intervals for the current card, one per grade. Pure
  // and fast (preview never mutates the card); recomputed on every
  // render so the labels always match the current card + state. Fuzz is
  // off, so these are exactly the intervals grading will apply.
  const previews: FsrsPreview[] | null =
    scheduler && card ? previewFsrsGrades(scheduler, cardState ?? null, new Date()) : null;
  const previewNow = Date.now();
  function intervalLabel(g: FlashGrade): string {
    const p = previews?.find((x) => x.grade === g);
    if (!p) return "";
    return formatFsrsInterval(p.dueAt.getTime() - previewNow, lang);
  }

  function grade(g: FlashGrade) {
    if (!card || !scheduler) return;
    const now = new Date();
    const updated = reviewFsrsCard(scheduler, cardState ?? null, g, now);
    // Step 2 fixes — remember this grade's scheduled next review so the
    // page shows the graded card's next-due calendar date (local
    // timezone) + the relative interval, instead of only the interval
    // that was on the grade button.
    setLastGraded({ dueAt: updated.dueAt, intervalMs: new Date(updated.dueAt).getTime() - now.getTime() });
    const next = { ...state, [card.id]: updated };
    setState(next);
    // Step 2b — the save result is no longer ignored: a failed save
    // shows the warning banner (retry/export) instead of silently
    // losing the grade. The in-memory state still advances, so grading
    // is never blocked; retry saves the latest state.
    const saved = saveFlashState(next);
    setSaveFailed(!saved);
    if (saved) setSaveRecovered(false);
    const good = g === "good" || g === "easy";
    const newSession = { correct: session.correct + (good ? 1 : 0), total: session.total + 1 };
    setSession(newSession);
    const res = advanceReviewQueue(queue, pos, updated.state);
    if (res.nextIndex >= res.queue.length) {
      setQueue(res.queue);
      setPos(res.nextIndex);
      setDone(true);
      recordAttempt({
        kind: "flash",
        // Phase 2 — stored attempt titles keep the ENGLISH category:
        // attempts are history records, and the category key must
        // stay stable across language switches.
        subject: category === "All" ? undefined : category,
        title: `Flashcards — ${category}${cram ? " (cram)" : ""}`,
        total: newSession.total,
        correct: newSession.correct,
        seconds: Math.round((Date.now() - sessionStart) / 1000),
      });
    } else {
      setQueue(res.queue);
      setPos(res.nextIndex);
      setFlipped(false);
    }
  }

  useEffect(() => {
    setShowUrdu(false);
  }, [card?.id]);

  // UI/UX5: grading colour wash, then the untouched grade() below.
  function gradeWithWash(g: FlashGrade) {
    setWash((w) => ({ grade: g, n: (w?.n ?? 0) + 1 }));
    grade(g);
  }

  // UI/UX Program 4 (DESIGN.md §3.6/§6.2): keys 1-4 grade the
  // flipped card (Again/Hard/Good/Easy, same order as the buttons).
  // Ignored while typing in any input/textarea/select or editable
  // element, with modifier keys, on key repeat, and whenever the
  // grade buttons are not on screen (not flipped, no card, session
  // done, previews not ready). No deps array: the listener is
  // re-registered each render so it always closes over fresh state.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!flipped || !card || done || !previews) return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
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
      const grades: FlashGrade[] = ["again", "hard", "good", "easy"];
      const g = grades[Number(e.key) - 1];
      if (g) gradeWithWash(g);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // UI/UX5: flipped state cue is a teal border (no gradient). The
  // legacy .flashcard + shared grid cell keep height stable across
  // the flip — no layout shift.
  const cardStyle = {
    textAlign: "start" as const,
    minHeight: 300,
    padding: "28px 24px",
    ...(flipped ? { borderColor: "var(--teal)" } : {}),
  };
  const hasUrdu = Boolean(card?.front_ur?.trim() && card?.back_ur?.trim());
  const frontText = showUrdu && card?.front_ur ? card.front_ur : (cardView?.front ?? card?.front ?? "");
  const backText = showUrdu && card?.back_ur ? card.back_ur : (cardView?.back ?? card?.back ?? "");
  const sessionProgress = done ? 1 : queue.length ? pos / queue.length : 0;
  // Deck rows: due-now count per category, derived read-only from the
  // loaded FSRS state (new cards count as waiting, like the queue).
  const dueByCategory = (cat: string) =>
    cards.filter(
      (c) =>
        (cat === "All" || c.category === cat) &&
        (!state[c.id] || new Date(state[c.id].dueAt).getTime() <= Date.now()),
    ).length;

  return (
    <div className="tw:mx-auto tw:max-w-[760px]">
      {/* UI/UX5 session chrome: bottom nav is hidden on this route, so
          the page carries its own back affordance + header. */}
      <div className="tw:flex tw:items-center tw:justify-between tw:gap-3">
        <Link href="/" className="arch-btn-quiet tw:min-h-11 tw:px-3">
          <ArrowLeft aria-hidden="true" className="shell-flip-rtl tw:size-5" strokeWidth={1.8} />
          {t("back")}
        </Link>
        {streak && (
          <StreakChain
            days={streak.days}
            count={streak.count}
            countLabel={t("streak")}
            label={tf("homeStreakLine", { n: streak.count })}
            className="tw:text-end"
          />
        )}
      </div>
      <Eyebrow className="tw:mt-4">{t("sessionLabel")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("flashTitle")}</h1>
      <p className="arch-small tw:mt-2 tw:max-w-[62ch] tw:text-[var(--muted)]">{t("flashIntro")}</p>
      {migration && !migrationDismissed && (
        <div className="arch-note arch-note-warning">
          <p className="arch-body tw:m-0">
            {tf("flashMigratedNotice", {
              migrated: migration.migrated,
              reset: migration.reset,
            })}
          </p>
          {migration.backupFailed && <p className="arch-body">{t("flashMigrationBackupFailed")}</p>}
          <button type="button" className="arch-btn-quiet tw:mt-2" onClick={() => setMigrationDismissed(true)}>
            {t("closeWord")}
          </button>
        </div>
      )}

      {/* Deck/category selection: clean list rows with due counts.
          Same startSession handler the old <select> used. */}
      <details className="arch-disclosure tw:mt-2">
        <summary>
          <Layers aria-hidden="true" className="tw:size-5 tw:text-[var(--teal-strong)]" strokeWidth={1.8} />
          {t("categoryLabel")}:{" "}
          <span dir="auto">{category === "All" ? t("allWord") : flashcardCategoryLabel(category, lang)}</span>
        </summary>
        <div>
          {categories.map((c) => (
            <ListRow
              key={c}
              title={c === "All" ? t("allWord") : flashcardCategoryLabel(c, lang)}
              meta={`${t("flashDueReviewsLabel")}: ${loaded ? dueByCategory(c) : "…"}`}
              className={category === c ? "tw:bg-[var(--teal-tint)]" : undefined}
              trailing={
                category === c ? (
                  <Check aria-hidden="true" className="tw:size-5 tw:flex-none tw:text-[var(--teal-strong)]" strokeWidth={2.2} />
                ) : undefined
              }
              onClick={() => {
                setCategory(c);
                startSession(c, cram, state);
              }}
            />
          ))}
          <label className="tw:flex tw:min-h-11 tw:cursor-pointer tw:items-center tw:gap-2.5 tw:px-1.5 tw:py-2">
            <input
              type="checkbox"
              className="tw:size-5 tw:shrink-0"
              checked={cram}
              onChange={(e) => {
                setCram(e.target.checked);
                startSession(category, e.target.checked, state);
              }}
            />
            <span className="arch-body">{t("cramLabel")}</span>
          </label>
        </div>
      </details>

      {/* Session chrome: arch gauge progress + composition meta. */}
      <section aria-label={t("sessionLabel")} className="arch-card-static tw:mt-4 tw:flex tw:flex-wrap tw:items-center tw:gap-5">
        <ArchGauge
          value={sessionProgress}
          label={t("sessionLabel")}
          caption={
            card
              ? `${t("cardLabel")} ${tf("ofCount", { a: String(pos + 1), b: String(queue.length) })}`
              : undefined
          }
          size={132}
          className="tw:flex-none"
        />
        <div className="tw:min-w-[200px] tw:flex-1">
          <p className="arch-num arch-small tw:m-0 tw:text-[var(--muted)]">
            {/* Step 2b — New / Due reviews / Session total as SEPARATE
                numbers: the composition snapshot (this session's queue)
                plus the session's own reviewed/recalled counts. */}
            {t("flashNewLabel")}: <span dir="ltr"><b>{composition.fresh}</b></span> · {t("flashDueReviewsLabel")}:{" "}
            <span dir="ltr"><b>{composition.due}</b></span> · {t("sessionLabel")}{" "}
            <span dir="ltr">
              {session.total}
            </span>{" "}
            {t("flashSessionReviewed")} ·{" "}
            <span dir="ltr">
              {session.correct}
            </span>{" "}
            {t("recalledLabel")}
          </p>
          {lastGraded && (
            <p className="arch-num arch-small tw:mb-0 tw:mt-2 tw:text-[var(--muted)]">
              {tf("flashGradedNextReview", {
                date: lri(formatLocalDueDate(lastGraded.dueAt, lang)),
                interval: lri(formatFsrsInterval(lastGraded.intervalMs, lang)),
              })}
            </p>
          )}
        </div>
      </section>
      {saveFailed && (
        <div className="arch-note arch-note-error" role="alert">
          <p className="arch-body tw:m-0">{t("flashSaveFailed")}</p>
          <div className="tw:mt-2 tw:flex tw:flex-wrap tw:gap-2">
            <button
              type="button"
              className="arch-btn-primary"
              onClick={() => {
                const ok = saveFlashState(state);
                setSaveFailed(!ok);
                if (ok) setSaveRecovered(true);
              }}
            >
              {t("flashRetrySave")}
            </button>
            <button
              type="button"
              className="arch-btn-quiet"
              onClick={() =>
                download(`etea-prep-progress-${new Date().toISOString().slice(0, 10)}.json`, exportProgress())
              }
            >
              {t("export")}
            </button>
          </div>
        </div>
      )}
      {saveRecovered && !saveFailed && <p className="arch-small tw:text-[var(--muted)]">{t("flashSaveRecovered")}</p>}

      {!loaded ? (
        <div className="arch-card-static tw:mt-4">
          <p className="arch-small tw:text-[var(--muted)]" role="status">{t("loading")}</p>
          <div aria-hidden="true" className="arch-skeleton tw:h-[220px]" />
        </div>
      ) : done ? (
        <Reveal>
          <div className="arch-card-static tw:mt-4 tw:py-10 tw:text-center">
            <ArchGauge value={1} label={t("sessionComplete")} size={168} className="tw:mx-auto tw:w-fit" />
            <h2 className="arch-display tw:mt-4">{t("sessionFinished")}</h2>
            <p className="arch-num arch-body tw:mx-auto tw:mt-2 tw:max-w-[52ch] tw:text-[var(--muted)]">
              {tf("sessionFinishedBody", {
                fraction: tf("ofCount", { a: String(session.correct), b: String(session.total) }),
              })}
            </p>
            <div className="tw:mt-6 tw:flex tw:flex-wrap tw:justify-center tw:gap-2">
              <button
                type="button"
                className="arch-btn-primary"
                onClick={() => {
                  startSession(category, cram, state);
                }}
              >
                {t("reviewAgain")}
              </button>
              <Link href="/" className="arch-btn-quiet">
                {t("home")}
              </Link>
            </div>
          </div>
        </Reveal>
      ) : card ? (
        <div className="tw:relative tw:mt-4">
          {/* Grading colour wash (presentation only; reduced-motion: none). */}
          {wash && !reduceMotion && (
            <motion.div
              key={wash.n}
              aria-hidden="true"
              className="tw:pointer-events-none tw:absolute tw:inset-0 tw:z-10 tw:rounded-[18px]"
              style={{
                background:
                  wash.grade === "again"
                    ? "var(--status-error-bg)"
                    : wash.grade === "hard"
                      ? "var(--amber-tint)"
                      : wash.grade === "easy"
                        ? "var(--status-success-bg)"
                        : "var(--teal-tint)",
              }}
              initial={{ opacity: 0.85 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            />
          )}
          <motion.div
            key={`${pos}-${card.id}`}
            initial={reduceMotion ? false : { opacity: 0, x: lang === "ur" ? -24 : 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="tw:relative">
              {/* Urdu toggle chip: sibling of the card button (never
                  nested), only when front_ur/back_ur exist and the UI
                  language is not already Urdu. RTL inside the card. */}
              {hasUrdu && lang !== "ur" && (
                <button
                  type="button"
                  aria-pressed={showUrdu}
                  onClick={() => setShowUrdu(!showUrdu)}
                  className={`arch-chip tw:absolute tw:end-3 tw:top-3 tw:z-10 ${showUrdu ? "arch-chip-selected" : ""}`}
                >
                  <span lang="ur" dir="rtl">اردو</span>
                </button>
              )}
              {reduceMotion ? (
                <button type="button" className="card flashcard arch-card-static tw:m-0" style={cardStyle} onClick={() => setFlipped(!flipped)} aria-pressed={flipped}>
                  <span className="tw:block tw:w-full">
                    <span className="arch-eyebrow tw:block tw:pe-14">
                      <span dir="auto">{cardView?.category ?? card.category}</span>
                    </span>
                    <span dir={showUrdu ? "rtl" : "auto"} lang={showUrdu ? "ur" : undefined} className="tw:mt-3 tw:block tw:text-[20px] tw:leading-[30px]">
                      {flipped ? backText : frontText}
                    </span>
                  </span>
                </button>
              ) : (
                <div className="flip-scene">
                  <motion.button
                    type="button"
                    className="card flashcard flip-inner arch-card-static tw:m-0"
                    style={cardStyle}
                    onClick={() => setFlipped(!flipped)}
                    aria-pressed={flipped}
                    animate={{ rotateY: flipped ? (lang === "ur" ? -180 : 180) : 0 }}
                    transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className="flip-face flip-front tw:block tw:w-full" style={{ textAlign: "start" }} aria-hidden={flipped}>
                      <span className="arch-eyebrow tw:block tw:pe-14">
                        <span dir="auto">{cardView?.category ?? card.category}</span>
                      </span>
                      <span dir={showUrdu ? "rtl" : "auto"} lang={showUrdu ? "ur" : undefined} className="tw:mt-3 tw:block tw:text-[20px] tw:leading-[30px]">
                        {frontText}
                      </span>
                    </span>
                    <span className="flip-face flip-back tw:block tw:w-full" style={{ textAlign: "start" }} aria-hidden={!flipped}>
                      <span className="arch-eyebrow tw:block tw:pe-14">
                        <span dir="auto">{cardView?.category ?? card.category}</span>
                      </span>
                      <span dir={showUrdu ? "rtl" : "auto"} lang={showUrdu ? "ur" : undefined} className="tw:mt-3 tw:block tw:text-[20px] tw:leading-[30px]">
                        {backText}
                      </span>
                    </span>
                  </motion.button>
                </div>
              )}
            </div>
          </motion.div>

          <p className="arch-num arch-small tw:mb-0 tw:mt-3 tw:text-center tw:text-[var(--muted)]">
            {t("cardLabel")}{" "}
            {tf("ofCount", { a: lri(String(pos + 1)), b: lri(String(queue.length)) })}{" "}
            · <span dir="auto">{cardView?.category ?? card.category}</span>
            {cardView?.translated && (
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
            {cardState
              ? ` · ${tf("fsrsStateLine", {
                  state: t(STATE_KEY[cardState.state] ?? "stateNew"),
                  due: lri(
                    cardState.state === 1 || cardState.state === 3
                      ? `${formatFsrsInterval(new Date(cardState.dueAt).getTime() - Date.now(), lang)} · ${formatLocalDueDate(cardState.dueAt, lang)}`
                      : formatLocalDueDate(cardState.dueAt, lang),
                  ),
                })}`
              : ` · ${t("newCard")}`}
          </p>

          {/* Reserved grade bar: always present, disabled until the
              answer is revealed. Flip stays an explicit action too. */}
          <div
            className="tw:sticky tw:bottom-0 tw:z-20 tw:mt-4 tw:border-t tw:border-[var(--line)] tw:bg-[var(--paper)] tw:pt-3"
            style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}
          >
            {!flipped && (
              <button type="button" className="arch-btn-primary tw:mb-2 tw:w-full" onClick={() => setFlipped(true)}>
                {t("flipCard")}
              </button>
            )}
            <div className="tw:grid tw:grid-cols-4 tw:gap-2" role="group" aria-label={t("flashcardKeysHint")}>
              {(["again", "hard", "good", "easy"] as FlashGrade[]).map((g) => {
                const label = gradeButtonLabel(g, intervalLabel(g), lang);
                const name = label.split(" — ")[0];
                return (
                  <button
                    key={g}
                    type="button"
                    disabled={!flipped || !previews}
                    aria-label={label}
                    onClick={() => gradeWithWash(g)}
                    className={`tw:flex tw:min-h-[56px] tw:min-w-0 tw:flex-col tw:items-center tw:justify-center tw:gap-0.5 tw:rounded-[12px] tw:px-1 tw:py-2 ${
                      g === "good"
                        ? "tw:border tw:border-[var(--teal)] tw:bg-[var(--teal-tint)] tw:text-[var(--teal-strong)]"
                        : "tw:border tw:border-[var(--border)] tw:bg-[var(--card)] tw:text-[var(--ink)]"
                    }`}
                  >
                    <span
                      className="tw:text-[15px] tw:font-[650] tw:leading-5"
                      style={{
                        color:
                          g === "again"
                            ? "var(--red)"
                            : g === "hard"
                              ? "var(--amber-text)"
                              : g === "easy"
                                ? "var(--green)"
                                : undefined,
                      }}
                    >
                      {name}
                    </span>
                    <span className="arch-num tw:text-xs tw:font-medium tw:text-[var(--muted)]">
                      {intervalLabel(g)}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="arch-small tw:mb-0 tw:mt-2 tw:text-center tw:text-[var(--muted)]">{t("flashcardKeysHint")}</p>
          </div>
        </div>
      ) : (
        <div className="arch-empty tw:mt-4">
          <ArchMark size={40} className="tw:text-[var(--teal-strong)]" />
          <p className="arch-body tw:m-0">
            {t("noCardsDue")}
            {cram ? "" : ` ${t("noCardsDueHint")}`}
          </p>
          {!cram && (
            <button
              type="button"
              className="arch-btn-primary tw:mt-4"
              onClick={() => {
                setCram(true);
                startSession(category, true, state);
              }}
            >
              {t("cramLabel")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
