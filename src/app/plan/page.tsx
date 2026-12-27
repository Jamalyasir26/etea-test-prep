// Study Plan — 21-day base plan (63 tasks) spread over 3 / 6 / 12 weeks,
// with checkboxes, progress, and an AI-generated plan option.
//
// Step 2b — stable content-addressed task ids (see src/lib/plan.ts) with
// a migration preserving existing completions; a real calendar (actual
// local dates, rest days, catch-up days); 6-week labelled exactly "21
// study units paced over 42 days"; 12-week as two cycles (Cycle 2
// revisits each unit with unseen/mixed practice, sharing one checkbox
// per task); every task deep-links to its Library note, practice drill,
// or mock; per-unit workload shown.
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PLAN21 } from "@/lib/data";
import {
  buildPlanCalendar,
  countPlanDone,
  formatPlanDay,
  formatPlanRange,
  loadMigratedPlanState,
  parseLocalDateKey,
  PLAN_START_KEY,
  planCalendarTotals,
  planTaskId,
  planTaskLink,
  resolvePlanDayLabel,
  resolvePlanTaskText,
  toLocalDateKey,
  type PlanTaskLinkKind,
} from "@/lib/plan";
import { computeStats, loadAttempts, safeRead, safeWrite, savePlanState } from "@/lib/tracking";
import { apiErrorText, lri, useLang } from "@/lib/i18n";
import BoldText from "@/components/BoldText";
import { Counter, Reveal } from "@/components/motion";
import { toast } from "@/components/Toast";
import type { CSSProperties, ReactNode } from "react";

const LINK_KEY: Record<PlanTaskLinkKind, string> = {
  library: "planTaskLinkLibrary",
  practice: "planTaskLinkPractice",
  flashcards: "planTaskLinkFlashcards",
  mock: "planTaskLinkMock",
  analysis: "planTaskLinkAnalysis",
};

const PACING_KEY = { 3: "planPacing3", 6: "planPacing6", 12: "planPacing12" } as const;

export default function PlanPage() {
  const { lang, t, tf } = useLang();
  const [weeks, setWeeks] = useState<3 | 6 | 12>(3);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [aiPlan, setAiPlan] = useState("");
  const [busy, setBusy] = useState(false);
  const [weakSubjects, setWeakSubjects] = useState<string[]>([]);
  // Step 2b — plan start date (local yyyy-mm-dd). Loaded after mount
  // (B07: storage reads in initializers would mismatch the server
  // HTML); set to today on first visit. Dates render only once it
  // loads, so the first render matches the server HTML.
  const [startDate, setStartDate] = useState<Date | null>(null);

  useEffect(() => {
    setChecked(loadMigratedPlanState().state);
    setWeakSubjects(computeStats(loadAttempts()).weakest.map((w) => w.subject));
    const stored = safeRead(PLAN_START_KEY);
    const parsed = stored ? parseLocalDateKey(stored) : null;
    if (parsed) {
      setStartDate(parsed);
    } else {
      const today = new Date();
      safeWrite(PLAN_START_KEY, toLocalDateKey(today));
      setStartDate(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
    }
  }, []);

  const spread = weeks === 3 ? 1 : weeks === 6 ? 2 : 4;
  const totalTasks = useMemo(() => PLAN21.reduce((s, [, t]) => s + t.length, 0), []);
  const doneCount = useMemo(() => countPlanDone(checked), [checked]);
  // The calendar STRUCTURE (unit order, rest days) never depends on
  // the start date, so it renders on the first pass with a provisional
  // start; only the date TEXT is mount-gated (startDate !== null), so
  // the server HTML and the first client render always match (B07).
  const calendar = useMemo(
    () => buildPlanCalendar(startDate ?? new Date(), spread as 1 | 2 | 4),
    [startDate, spread],
  );
  const totals = useMemo(() => planCalendarTotals(calendar), [calendar]);

  function toggle(id: string) {
    const next = { ...checked, [id]: !checked[id] };
    setChecked(next);
    savePlanState(next);
  }

  function resetDates() {
    const today = new Date();
    safeWrite(PLAN_START_KEY, toLocalDateKey(today));
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    setStartDate(start);
    // UI/UX4 6.2 — plan-reset feedback toast, worded with the existing
    // start-date line (no new string; the button label is an action,
    // not a confirmation, so it is not toasted verbatim).
    toast(tf("planStartDate", { date: lri(formatPlanDay(start, start.getFullYear(), lang)) }));
  }

  async function generateAiPlan() {
    setBusy(true);
    setAiPlan(t("generatingPlan"));
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weeks, lang, weakSubjects }),
      });
      const j = await res.json();
      setAiPlan(res.ok ? j.plan : apiErrorText(j, t, "planError"));
    } catch {
      setAiPlan(t("reachTutorError"));
    } finally {
      setBusy(false);
    }
  }

  const refYear = startDate?.getFullYear() ?? new Date().getFullYear();

  return (
    <div>
      <h1>{t("studyPlanHeading")}</h1>
      <div className="alert">
        <b>{t("planAlertTitle")}</b> <span dir="auto">{t("planAlertBody")}</span>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {/* UI/UX4 3.8 — segmented week toggle: one pill track, the
            selected segment keeps the teal selection semantics
            (.p4-chip-selected), never violet. */}
        <div
          className="tw:inline-flex tw:flex-wrap tw:gap-1 tw:rounded-full tw:border tw:border-[var(--line)] tw:bg-[var(--card)] tw:p-1"
          role="group"
          aria-label={t("studyPlanHeading")}
        >
          {[3, 6, 12].map((w) => (
            <button
              key={w}
              aria-pressed={weeks === w}
              className={weeks === w ? "p4-chip p4-chip-selected" : "p4-chip"}
              style={
                weeks === w
                  ? undefined
                  : { background: "transparent", color: "var(--ink)", borderColor: "transparent" }
              }
              onClick={() => setWeeks(w as 3 | 6 | 12)}
            >
              {tf("weeksLabel", { n: w })}
            </button>
          ))}
        </div>
        <span className="muted">
          {t(PACING_KEY[weeks])}
          {startDate && (
            <>
              {" · "}
              {tf("planCalendarSpan", {
                study: totals.studyDays,
                rest: totals.restDays,
                total: totals.totalDays,
              })}
            </>
          )}
          {" · "}
          {/* UI/UX2 M45 — fraction + label share one dir="auto" span
              (the LTR fraction stays isolated inside it), so the gap
              between "0/63" and "کام مکمل" cannot collapse or attach
              to the wrong side in RTL. */}
          <span dir="auto">
            <span dir="ltr" className="p4-num">
              <Counter value={doneCount} />/{totalTasks}
            </span>{" "}
            {t("tasksDone")}
          </span>
        </span>
        <button className="secondary" onClick={generateAiPlan} disabled={busy}>
          {t("generateAiPlan")}
        </button>
      </div>
      {/* Stage 1 P2 — API privacy disclosure, shown before the AI plan
          form: the request leaves this device for the AI providers. */}
      <p className="muted">{t("planPrivacy")}</p>
      {startDate && (
        <p className="muted">
          {tf("planStartDate", { date: lri(formatPlanDay(startDate, refYear, lang)) })}{" "}
          <button className="secondary" onClick={resetDates}>
            {t("planResetDates")}
          </button>{" "}
          {t("planResetDatesNote")}
        </p>
      )}
      {weeks === 12 && (
        <div className="alert">
          <span dir="auto">{t("planCycle2Banner")}</span>
        </div>
      )}
      {/* Step 2a — numeric progressbar semantics (was role="img"). */}
      <div
        className="p4-progress"
        role="progressbar"
        aria-valuenow={doneCount}
        aria-valuemin={0}
        aria-valuemax={totalTasks}
        aria-label={tf("tasksDoneAria", { done: doneCount, total: totalTasks })}
      >
        <i style={{ "--p4-progress-value": totalTasks ? doneCount / totalTasks : 0 } as CSSProperties} />
      </div>
      {aiPlan && (
        <div className="card p4-card-static">
          <h2 className="p4-h3">{tf("aiPlanHeading", { weeks })}</h2>
          <p className="muted">{t("aiPlanNote")}</p>
          {/* Localization Pass 1 (RTL) — the AI plan may be English,
              Urdu or Arabic depending on the answer language; dir="auto"
              follows the text's own first strong character. */}
          <p dir="auto" style={{ whiteSpace: "pre-wrap" }}>
            {/* Stage 2 — same bold-only renderer as the tutor chat. */}
            <BoldText text={aiPlan} />
          </p>
        </div>
      )}
      {calendar.map((entry, entryIndex) => {
        // UI/UX4 3.8 — today detection is presentational only: the
        // entry whose date range contains today (mount-gated via
        // startDate, so SSR/first render never claims a "today").
        const now = new Date();
        const todayKey = toLocalDateKey(now);
        const isToday =
          startDate !== null &&
          toLocalDateKey(entry.startDate) <= todayKey &&
          todayKey <= toLocalDateKey(entry.endDate);
        const todayStyle: CSSProperties | undefined = isToday
          ? {
              border: "1px solid transparent",
              background:
                "linear-gradient(var(--card), var(--card)) padding-box, var(--p4-gradient-cta) border-box",
            }
          : undefined;
        // Reveal stagger capped at the first 6 entries (A2/3.8);
        // the rest render instantly (long list).
        const wrap = (node: ReactNode) =>
          entryIndex < 6 ? (
            <Reveal key={entryIndex} delay={entryIndex * 0.04}>
              {node}
            </Reveal>
          ) : (
            node
          );
        if (entry.kind === "rest") {
          return wrap(
            <div className="card p4-card-static" key={`rest-${entryIndex}`} style={todayStyle}>
              <h2 className="p4-h3">{t("planRestDay")}</h2>
              {startDate && (
                <p className="muted">
                  <span dir="ltr">{formatPlanDay(entry.startDate, refYear, lang)}</span>
                </p>
              )}
              <p className="muted">{t("planRestDayNote")}</p>
            </div>,
          );
        }
        const day = entry.dayLabel;
        const dayEntry = PLAN21[entry.unitIndex];
        const dayView = resolvePlanDayLabel(dayEntry, lang);
        const tasks = dayEntry[1];
        const workload = tasks.reduce((s, [mins]) => s + mins, 0);
        return wrap(
          <div className="card p4-card-static" key={day} id={`plan-day-${entry.unitIndex + 1}`} style={todayStyle}>
            <h2 className="p4-h3">
              {/* Phase 2 — day headings render in the chosen language
                  (English source stays the id input); the badge shows
                  only when the translated heading renders. */}
              <span dir="auto">{dayView.label}</span>
              {dayView.translated && (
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
              {entry.catchUp && (
                <>
                  {" "}
                  <span className="badge teal">{t("planCatchUpLabel")}</span>
                </>
              )}
            </h2>
            <p className="muted">
              {startDate && (
                <>
                  <span dir="ltr">{formatPlanRange(entry.startDate, entry.endDate, refYear, lang)}</span>
                  {" · "}
                </>
              )}
              {t("planWorkloadWord")}:{" "}
              {/* Step 2a (RTL) — duration isolated. */}
              <span dir="ltr">{tf("minsLabel", { mins: workload })}</span>
            </p>
            {entry.catchUp && <p className="muted">{t("planCatchUpNote")}</p>}
            {startDate && entry.cycle2Start && entry.cycle2End && (
              <p className="muted">
                <b>{t("planCycle2Label")}:</b>{" "}
                <span dir="ltr">{formatPlanRange(entry.cycle2Start, entry.cycle2End, refYear, lang)}</span>
                {" — "}
                {t("planCycle2Note")}
              </p>
            )}
            {tasks.map((task) => {
              const [mins, text] = task;
              const id = planTaskId(day, mins, text);
              const link = planTaskLink(text);
              // Phase 2 — display text resolves into the chosen
              // language; the id and the link still derive from the
              // ENGLISH text above, never from the translation.
              const taskView = resolvePlanTaskText(task, lang);
              // UI/UX2 M46 — the whole label row is the hit area:
              // min-height 44px with centered alignment, so a
              // one-line task row is a 44px tap target.
              return (
                <label
                  key={id}
                  className="tw:rounded-[14px] tw:px-2 tw:transition-colors tw:hover:bg-[color-mix(in_srgb,var(--p4-violet-600)_8%,var(--card))]"
                  style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 44, padding: "6px 8px" }}
                >
                  <input
                    type="checkbox"
                    className="tw:size-5 tw:shrink-0"
                    checked={!!checked[id]}
                    onChange={() => toggle(id)}
                  />
                  <span>
                    {/* Step 2a (RTL) — duration isolated. */}
                    <b>
                      <span dir="ltr">{tf("minsLabel", { mins })}</span>
                    </b>{" "}
                    — <span dir="auto">{taskView.text}</span>
                    {link && (
                      <>
                        {" — "}
                        <Link href={link.href}>{t(LINK_KEY[link.kind])}</Link>
                      </>
                    )}
                  </span>
                </label>
              );
            })}
          </div>,
        );
      })}
    </div>
  );
}
