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
import { Counter } from "@/components/motion";
import { ArchGauge, Eyebrow } from "@/components/Arch";
import { Check } from "lucide-react";
import { toast } from "@/components/Toast";
import type { CSSProperties } from "react";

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
    <div className="tw:mx-auto tw:max-w-[820px]">
      <Eyebrow>{t("weekPath")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("studyPlanHeading")}</h1>

      {/* 2-3h/day framing: quiet disclosure, wording verbatim. */}
      <details className="arch-disclosure tw:mt-2">
        <summary>{t("planAlertTitle")}</summary>
        <p className="arch-body tw:m-0 tw:text-[var(--muted)]">
          <span dir="auto">{t("planAlertBody")}</span>
        </p>
      </details>

      {/* Progress: arch-mini gauge + hairline progress + pacing meta. */}
      <section className="arch-card-static tw:mt-4 tw:flex tw:flex-wrap tw:items-center tw:gap-5" aria-label={t("studyPlanHeading")}>
        <ArchGauge
          value={totalTasks ? doneCount / totalTasks : 0}
          label={tf("tasksDoneAria", { done: doneCount, total: totalTasks })}
          caption={t("tasksDone")}
          size={132}
          className="tw:flex-none"
        />
        <div className="tw:min-w-[220px] tw:flex-1">
          <div
            className="tw:inline-flex tw:flex-wrap tw:gap-1 tw:rounded-full tw:border tw:border-[var(--line)] tw:bg-[var(--surface2)] tw:p-1"
            role="group"
            aria-label={t("studyPlanHeading")}
          >
            {[3, 6, 12].map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={weeks === w}
                className={`arch-chip tw:border-transparent ${weeks === w ? "arch-chip-selected" : "tw:bg-transparent tw:text-[var(--ink)]"}`}
                onClick={() => setWeeks(w as 3 | 6 | 12)}
              >
                {tf("weeksLabel", { n: w })}
              </button>
            ))}
          </div>
          <p className="arch-small tw:mb-0 tw:mt-3 tw:text-[var(--muted)]">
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
            <span dir="auto">
              <span dir="ltr" className="arch-num">
                <Counter value={doneCount} />/{totalTasks}
              </span>{" "}
              {t("tasksDone")}
            </span>
          </p>
          <div
            className="arch-progress tw:mt-3"
            role="progressbar"
            aria-valuenow={doneCount}
            aria-valuemin={0}
            aria-valuemax={totalTasks}
            aria-label={tf("tasksDoneAria", { done: doneCount, total: totalTasks })}
          >
            <i style={{ "--arch-progress-value": totalTasks ? doneCount / totalTasks : 0 } as CSSProperties} />
          </div>
          <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
            <button type="button" className="arch-btn-quiet" onClick={generateAiPlan} disabled={busy}>
              {t("generateAiPlan")}
            </button>
          </div>
          <p className="arch-small tw:mb-0 tw:mt-2 tw:text-[var(--muted)]">{t("planPrivacy")}</p>
        </div>
      </section>

      {startDate && (
        <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1">
          <span className="arch-small tw:text-[var(--muted)]">
            {tf("planStartDate", { date: lri(formatPlanDay(startDate, refYear, lang)) })}
          </span>
          <button type="button" className="arch-btn-quiet tw:min-h-11 tw:px-3 tw:text-[13px]" onClick={resetDates}>
            {t("planResetDates")}
          </button>
          <span className="arch-small tw:text-[var(--muted)]">{t("planResetDatesNote")}</span>
        </div>
      )}
      {weeks === 12 && (
        <div className="arch-note">
          <span dir="auto" className="arch-body">{t("planCycle2Banner")}</span>
        </div>
      )}
      {aiPlan && (
        <section className="arch-card-static tw:mt-4" aria-label={tf("aiPlanHeading", { weeks })}>
          <h2 className="arch-title">{tf("aiPlanHeading", { weeks })}</h2>
          <p className="arch-small tw:mt-1 tw:text-[var(--muted)]">{t("aiPlanNote")}</p>
          <p dir="auto" className="arch-body tw:mb-0" style={{ whiteSpace: "pre-wrap" }}>
            <BoldText text={aiPlan} />
          </p>
        </section>
      )}

      {/* Full vertical Path: dotted spine, 21 day-nodes (done = filled
          teal + check, today = ringed/current, upcoming = hollow with
          number), today expanded, other days collapsed with their
          completion count in the summary. Arch.tsx PathNodes cannot
          host expanded task lists, so the same arch-path-node classes
          are composed here with content beside each node. Task ids,
          links and toggle logic are unchanged. */}
      <ol aria-label={t("weekPath")} className="tw:relative tw:m-0 tw:mt-6 tw:list-none tw:p-0">
        <span
          aria-hidden="true"
          className="tw:absolute tw:bottom-4 tw:start-[16px] tw:top-4 tw:border-s-2 tw:border-dotted tw:border-[var(--line)]"
        />
        {calendar.map((entry, entryIndex) => {
          const now = new Date();
          const todayKey = toLocalDateKey(now);
          const isToday =
            startDate !== null &&
            toLocalDateKey(entry.startDate) <= todayKey &&
            todayKey <= toLocalDateKey(entry.endDate);
          if (entry.kind === "rest") {
            return (
              <li key={`rest-${entryIndex}`} className="tw:relative tw:flex tw:gap-4 tw:py-2">
                <span className={`arch-path-node ${isToday ? "current" : ""}`} aria-hidden="true">
                  {isToday ? <span className="tw:size-2.5 tw:rounded-full tw:bg-[var(--teal)]" /> : ""}
                </span>
                <div className="tw:min-w-0 tw:flex-1 tw:pb-2 tw:pt-1">
                  <h2 className="arch-heading">
                    {t("planRestDay")}
                    {isToday && <span className="arch-chip arch-chip-selected tw:ms-2">{t("todayWord")}</span>}
                  </h2>
                  {startDate && (
                    <p className="arch-small tw:mb-0 tw:mt-0.5 tw:text-[var(--muted)]">
                      <span dir="ltr">{formatPlanDay(entry.startDate, refYear, lang)}</span>
                      {" · "}
                      {t("planRestDayNote")}
                    </p>
                  )}
                </div>
              </li>
            );
          }
          const day = entry.dayLabel;
          const dayEntry = PLAN21[entry.unitIndex];
          const dayView = resolvePlanDayLabel(dayEntry, lang);
          const tasks = dayEntry[1];
          const workload = tasks.reduce((s, [mins]) => s + mins, 0);
          const dayDone = tasks.filter((task) => checked[planTaskId(day, task[0], task[1])]).length;
          const allDone = dayDone === tasks.length;
          return (
            <li key={day} className="tw:relative tw:flex tw:gap-4 tw:py-2">
              <span
                className={`arch-path-node ${allDone ? "done" : isToday ? "current" : ""}`}
                aria-hidden="true"
              >
                {allDone ? (
                  <Check className="tw:size-4" strokeWidth={2.4} />
                ) : isToday ? (
                  <span className="tw:size-2.5 tw:rounded-full tw:bg-[var(--teal)]" />
                ) : (
                  entry.unitIndex + 1
                )}
              </span>
              <details
                id={`plan-day-${entry.unitIndex + 1}`}
                open={isToday || undefined}
                className={`tw:min-w-0 tw:flex-1 tw:rounded-[18px] ${
                  isToday
                    ? "arch-card-static tw:border-[var(--teal)]"
                    : "tw:border-b tw:border-[var(--line2)] tw:px-1 tw:pb-2"
                }`}
              >
                <summary className="tw:flex tw:min-h-11 tw:cursor-pointer tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1 tw:py-1">
                  <span className="arch-heading">
                    <span dir="auto">{dayView.label}</span>
                  </span>
                  {dayView.translated && (
                    <span
                      dir="ltr"
                      className="badge grey"
                      title={t("autoTranslatedBadgeAria")}
                      aria-label={t("autoTranslatedBadgeAria")}
                    >
                      [Auto-Translated]
                    </span>
                  )}
                  {entry.catchUp && <span className="arch-chip arch-chip-selected">{t("planCatchUpLabel")}</span>}
                  {isToday && <span className="arch-chip arch-chip-selected">{t("todayWord")}</span>}
                  <span className="arch-num arch-small tw:ms-auto tw:text-[var(--muted)]">
                    <span dir="ltr">
                      {dayDone}/{tasks.length}
                    </span>{" "}
                    {t("tasksDone")}
                  </span>
                </summary>
                <p className="arch-small tw:mb-0 tw:mt-1 tw:text-[var(--muted)]">
                  {startDate && (
                    <>
                      <span dir="ltr">{formatPlanRange(entry.startDate, entry.endDate, refYear, lang)}</span>
                      {" · "}
                    </>
                  )}
                  {t("planWorkloadWord")}:{" "}
                  <span dir="ltr">{tf("minsLabel", { mins: workload })}</span>
                </p>
                {entry.catchUp && <p className="arch-small tw:text-[var(--muted)]">{t("planCatchUpNote")}</p>}
                {startDate && entry.cycle2Start && entry.cycle2End && (
                  <p className="arch-small tw:text-[var(--muted)]">
                    <b>{t("planCycle2Label")}:</b>{" "}
                    <span dir="ltr">{formatPlanRange(entry.cycle2Start, entry.cycle2End, refYear, lang)}</span>
                    {" — "}
                    {t("planCycle2Note")}
                  </p>
                )}
                <div className="tw:mt-1">
                  {tasks.map((task) => {
                    const [mins, text] = task;
                    const id = planTaskId(day, mins, text);
                    const link = planTaskLink(text);
                    const taskView = resolvePlanTaskText(task, lang);
                    return (
                      <label
                        key={id}
                        className="tw:cursor-pointer tw:rounded-[12px] tw:transition-colors tw:hover:bg-[var(--surface2)]"
                        style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 44, padding: "6px 8px" }}
                      >
                        <input
                          type="checkbox"
                          className="tw:size-5 tw:shrink-0"
                          checked={!!checked[id]}
                          onChange={() => toggle(id)}
                        />
                        <span className={`arch-body tw:min-w-0 ${checked[id] ? "tw:text-[var(--muted)] tw:line-through" : ""}`}>
                          <b className="arch-num">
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
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
