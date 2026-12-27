// Analysis — LIVE dashboard. Every number is computed from real stored
// attempts. Empty states say "no attempts yet". No sample data anywhere.
//
// Phase 2: MCQ accuracy counts quiz + mock attempts ONLY (first-pass
// scores). Flashcard attempts are self-ratings and are shown separately —
// they are never mixed into MCQ accuracy. Click any attempt to reopen its
// exact per-item table (first/final answer, correctness, mode, key version,
// response time); attempts recorded before item-level tracking show a note
// instead of a table.
"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { FLASHCARDS, TRACKS, subjectKeyForLabel } from "@/lib/data";
import {
  clearAttempts,
  clearQuarantine,
  clearStorageWarnings,
  computeStats,
  dayKey,
  download,
  exportProgress,
  exportQuarantine,
  getStorageWarnings,
  importProgress,
  loadAttempts,
  loadFlashState,
  loadLastExport,
  loadLastImport,
  loadQuarantine,
  localDayKey,
  recordExport,
  recordImport,
  type Attempt,
  type FlashState,
  type QuarantineRecord,
  type Stats,
  type StorageWarning,
} from "@/lib/tracking";
import { computeTopicStats } from "@/lib/practice-advance";
import { lri, useLang } from "@/lib/i18n";
import { formatAppDateTime, formatStoredDate } from "@/lib/format";
import { Counter } from "@/components/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/Toast";
import { Eyebrow, MasteryBar } from "@/components/Arch";

// AnalysisCharts (Recharts) loads via next/dynamic so it
// leaves the /analysis first-load JS; the chunk fetches only when the
// charts render. ssr:false is behaviour-identical here: the page
// renders its loading state until attempts load after mount, so the
// charts never server-rendered. The loading placeholder matches the
// chart card geometry (heading + h-64 plot area) to avoid CLS.
function ChartSkeleton({ titleKey }: { titleKey: string }) {
  const { t } = useLang();
  return (
    <div className="arch-card-static" aria-hidden="true">
      <h3 className="arch-heading tw:mb-3">{t(titleKey)}</h3>
      <Skeleton className="tw:h-64 tw:w-full" />
    </div>
  );
}
const DueForecastChart = dynamic(
  () => import("@/components/AnalysisCharts").then((m) => m.DueForecastChart),
  { ssr: false, loading: () => <ChartSkeleton titleKey="chartDueForecast" /> },
);
const AccuracyTrendChart = dynamic(
  () => import("@/components/AnalysisCharts").then((m) => m.AccuracyTrendChart),
  { ssr: false, loading: () => <ChartSkeleton titleKey="chartAccuracyTrend" /> },
);

/** Inline mastery bar for table cells (UI/UX5 v2 data-viz language):
 *  hairline bar + end-cap dot, teal normally, amber when weak (<70%).
 *  Decorative — the % text beside it carries the same value. */
function MasteryCell({ accuracy }: { accuracy: number }) {
  const pct = Math.min(100, Math.max(0, accuracy));
  return (
    <span className="tw:flex tw:items-center tw:gap-2">
      <span aria-hidden="true" className={`arch-bar tw:w-16 tw:shrink-0${accuracy < 70 ? " arch-bar-weak" : ""}`}>
        <i style={{ "--arch-bar-value": pct / 100 } as CSSProperties} />
      </span>
      <span dir="ltr" className="arch-num">
        {Math.round(accuracy)}%
      </span>
    </span>
  );
}

function fmtMs(ms?: number) {
  if (ms === undefined) return "—";
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export default function Analysis() {
  const { lang, t, tf } = useLang();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<Attempt | null>(null);
  const [msg, setMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  // Step 2b — date / subject / track filters. Stats, tables and history
  // below are all computed from the FILTERED attempts; the filter row
  // states how many of the total attempts are shown.
  const [dateFilter, setDateFilter] = useState<"all" | "7" | "30">("all");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [trackFilter, setTrackFilter] = useState("");
  // Stage 1 P1 Tier 2 — storage warnings: quarantined (unreadable) data
  // and failed saves surface HERE, the data-management page, with a
  // download/recovery option. Nothing is ever deleted silently.
  const [warnings, setWarnings] = useState<StorageWarning[]>([]);
  const [quarantine, setQuarantine] = useState<QuarantineRecord[]>([]);
  // Stage 3 part 2 — stored FSRS flash state for the due-forecast
  // chart (read here, never written).
  const [flashState, setFlashState] = useState<FlashState>({});
  // Step 2b — last backup export/import timestamps for the
  // data-management panel.
  const [lastExport, setLastExport] = useState<string | null>(null);
  const [lastImport, setLastImport] = useState<string | null>(null);

  function refresh() {
    setAttempts(loadAttempts());
    setFlashState(loadFlashState());
    setLastExport(loadLastExport());
    setLastImport(loadLastImport());
    // Read warnings AFTER the loads above: a corrupt store is only
    // discovered (and quarantined) when it is read.
    setWarnings(getStorageWarnings());
    setQuarantine(loadQuarantine());
    setLoaded(true);
  }
  useEffect(refresh, []);

  function doExportQuarantine() {
    download(`etea-prep-quarantine-${new Date().toISOString().slice(0, 10)}.json`, exportQuarantine());
    setMsg(t("quarantineDownloadedMsg"));
  }
  function doDismissQuarantine() {
    if (window.confirm(t("quarantineClearConfirm"))) {
      clearQuarantine();
      clearStorageWarnings();
      refresh();
      setMsg(t("quarantineClearedMsg"));
    }
  }

  function doExport() {
    download(`etea-prep-progress-${new Date().toISOString().slice(0, 10)}.json`, exportProgress());
    recordExport();
    setLastExport(loadLastExport());
    setMsg(t("exportMsg"));
    // Backup export/import toast feedback. The inline
    // status below stays: import counts are detail the owner may need
    // after the toast dismisses.
    toast(t("exportMsg"));
  }
  function doImport(file: File) {
    const r = new FileReader();
    r.onload = () => {
      const res = importProgress(String(r.result ?? ""));
      let message = "";
      if (!res.ok) {
        message = res.error ?? t("importFailed");
        setMsg(message);
      } else if (res.counts) {
        recordImport();
        setLastImport(loadLastImport());
        const c = res.counts;
        message =
          tf("importMsg", {
            a: c.attempts,
            i: c.issues,
            s: c.sessions,
            p: c.planKeys,
            f: c.flashcardKeys,
          }) +
            (c.preferencesApplied ? t("importPrefs") : "") +
            (c.attemptsSkipped + c.issuesSkipped + c.sessionsSkipped > 0
              ? tf("importSkipped", { n: c.attemptsSkipped + c.issuesSkipped + c.sessionsSkipped })
              : "") +
            (lang === "ur" ? "۔" : "."); // U1: Urdu terminal punctuation, not a Latin period
        setMsg(message);
      } else {
        message = tf("importSimple", { n: res.imported ?? 0 });
        setMsg(message);
      }
      // Import result toast (inline detail kept, above).
      if (message) toast(message);
      refresh();
    };
    r.readAsText(file);
  }

  // Step 2b — filtered attempts + stats. The date filter compares
  // the attempt's LOCAL day key (dayKey) against a local cutoff day
  // (Step 3b-audit F10: never UTC slices — "last 7 days" means the
  // user's last 7 local days); the subject filter matches the
  // attempt's subject label or any per-subject key; the track filter
  // matches the attempt's track id.
  const filteredAttempts = useMemo(() => {
    const cutoff =
      dateFilter === "all"
        ? null
        : (() => {
            const d = new Date();
            d.setDate(d.getDate() - (dateFilter === "7" ? 7 : 30));
            return localDayKey(d);
          })();
    return attempts.filter((a) => {
      if (cutoff && dayKey(a.date) < cutoff) return false;
      if (subjectFilter) {
        const labels = new Set(Object.keys(a.perSubject ?? {}));
        if (a.subject) labels.add(a.subject);
        if (!labels.has(subjectFilter)) return false;
      }
      if (trackFilter && a.trackId !== trackFilter) return false;
      return true;
    });
  }, [attempts, dateFilter, subjectFilter, trackFilter]);

  const stats: Stats = useMemo(() => computeStats(filteredAttempts), [filteredAttempts]);

  // Phase 3 — topic accuracy, from the SAME filtered attempts as the
  // rest of the page (same date/subject/track filters).
  const topicStats = useMemo(() => computeTopicStats(filteredAttempts), [filteredAttempts]);

  const subjectOptions = useMemo(() => {
    const labels = new Set<string>();
    for (const a of attempts) {
      for (const k of Object.keys(a.perSubject ?? {})) labels.add(k);
      if (a.subject) labels.add(a.subject);
    }
    return [...labels].sort();
  }, [attempts]);

  const trackOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const a of attempts) if (a.trackId) ids.add(a.trackId);
    return [...ids].sort();
  }, [attempts]);

  // Step 2b — drill links use the BANK key, not the display label:
  // per-subject stats are keyed by label ("Islamiyat") but /practice
  // expects a bank key ("islamiyat") — passing the label silently fell
  // back to the stored subject. An unmapped label links to /practice
  // with no subject (honest fallback, never a guessed subject).
  function drillHref(label: string, count?: number): string {
    const key = subjectKeyForLabel(label);
    if (!key) return "/practice";
    return `/practice?subject=${encodeURIComponent(key)}${count ? `&count=${count}` : ""}`;
  }

  // Phase 3 — adaptive drill entry: the weakest subject (weakest is
  // worst-first, so weakest[0]) via the existing bank-key drill link,
  // plus mode=adaptive. No weakest subject → plain adaptive practice.
  // drillHref returns "/practice" (no query) for an unmapped label, so
  // the mode param joins with "?" in that case — "&mode=adaptive" on a
  // bare path would be a broken href.
  const weakestSubject = stats.weakest[0]?.subject;
  const adaptiveBase = weakestSubject ? drillHref(weakestSubject) : null;
  const adaptiveHref =
    adaptiveBase === null
      ? "/practice?mode=adaptive"
      : adaptiveBase.includes("?")
        ? `${adaptiveBase}&mode=adaptive`
        : `${adaptiveBase}?mode=adaptive`;

  if (!loaded)
    return (
      <div>
        <Eyebrow>{t("analysis")}</Eyebrow>
        <h1 className="arch-display tw:mt-1">
          {t("analysis")} {t("liveSuffix")}
        </h1>
        <div role="status">
          <p className="muted">{t("loading")}</p>
          {/* Skeleton matching the quiet stat-row geometry. */}
          <div className="arch-card-static tw:my-3" aria-hidden="true">
            <div className="tw:grid tw:grid-cols-2 tw:gap-x-4 tw:gap-y-6 tw:md:grid-cols-3 tw:xl:grid-cols-6">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i}>
                  <Skeleton className="tw:h-8 tw:w-16" />
                  <Skeleton className="tw:mt-2 tw:h-4 tw:w-24" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  const last14 = stats.daily.slice(-14);
  const maxDay = Math.max(1, ...last14.map((d) => d.total));
  const recent = [...filteredAttempts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);

  return (
    <div>
      <Eyebrow>{t("analysis")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">
        {t("analysis")} {t("liveSuffix")}
      </h1>
      {!stats.hasData && (
        <div className="arch-note arch-note-warning">
          <b>{t("noAttempts")}</b>
        </div>
      )}
      {(warnings.length > 0 || quarantine.length > 0) && (
        <div className="arch-note arch-note-error" role="alert">
          <b>{t("storageWarningTitle")}</b>
          {quarantine.length > 0 && (
            <p>
              {tf("quarantineBody", {
                n: quarantine.length,
                keys: lri([...new Set(quarantine.map((q) => q.key))].join(", ")),
              })}
            </p>
          )}
          {warnings.some((w) => w.type === "write-failed") && (
            <p>
              {t("writeFailedA")} (
              <span dir="ltr">
                {warnings
                  .filter((w) => w.type === "write-failed")
                  .map((w) => `${w.key}: ${w.detail}`)
                  .join("; ")}
              </span>
              ). {t("writeFailedB")}
            </p>
          )}
          {warnings.some((w) => w.type === "read-failed") && (
            <p>
              {t("readFailedA")} (
              <span dir="ltr">
                {warnings
                  .filter((w) => w.type === "read-failed")
                  .map((w) => `${w.key}: ${w.detail}`)
                  .join("; ")}
              </span>
              ). {t("readFailedB")}
            </p>
          )}
          <div className="tw:mt-2 tw:flex tw:flex-wrap tw:gap-2">
            {quarantine.length > 0 && (
              <button className="arch-btn-primary" onClick={doExportQuarantine}>
                {t("downloadQuarantine")}
              </button>
            )}
            <button className="arch-btn-quiet" onClick={doDismissQuarantine}>
              {t("dismissQuarantine")}
            </button>
          </div>
        </div>
      )}
      {/* Step 2b — filters: every number below is computed from the
          filtered attempts, and the note states the denominator. */}
      <div className="arch-card-static tw:my-3">
      <h2 className="arch-heading">{t("filtersHeading")}</h2>
      <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:gap-3">
        <label>
          {t("dateWord")}{" "}
          <select
            className="tw:min-h-11 tw:rounded-xl"
            aria-label={t("dateWord")}
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as "all" | "7" | "30")}
          >
            <option value="all">{t("filterDateAll")}</option>
            <option value="7">{t("filterDate7")}</option>
            <option value="30">{t("filterDate30")}</option>
          </select>
        </label>
        <label>
          {t("subjectWord")}{" "}
          <select
            className="tw:min-h-11 tw:rounded-xl"
            aria-label={t("subjectWord")}
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
          >
            <option value="">{t("filterAllSubjects")}</option>
            {subjectOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("filterTrackLabel")}{" "}
          <select
            className="tw:min-h-11 tw:rounded-xl"
            aria-label={t("filterTrackLabel")}
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value)}
          >
            <option value="">{t("filterAllTracks")}</option>
            {trackOptions.map((id) => (
              <option key={id} value={id}>
                {TRACKS.find((tr) => tr.id === id)?.name ?? id}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted arch-num tw:mb-0 tw:mt-3">
        <span dir="auto">{tf("filteredNote", { n: filteredAttempts.length, total: attempts.length })}</span>
      </p>
      </div>
      {/* UI/UX5 v2 — quiet stat numerals row: one arch card, big
          tabular numerals, muted labels, no boxes-in-boxes. Every
          value/Counter is the same computation as before. */}
      <div className="arch-card-static tw:my-3">
        <div className="tw:grid tw:grid-cols-2 tw:gap-x-4 tw:gap-y-6 tw:md:grid-cols-3 tw:xl:grid-cols-6">
        <div>
          <b className="arch-num tw:block tw:text-[28px] tw:font-[650] tw:leading-8 tw:[overflow-wrap:anywhere]"><Counter value={stats.totalAttempts} /></b>
          <span className="muted">{t("attempts")}</span>
        </div>
        <div>
          <b className="arch-num tw:block tw:text-[28px] tw:font-[650] tw:leading-8 tw:[overflow-wrap:anywhere]">
            {stats.hasData && stats.totalQuestions > 0 ? (
              <Counter value={Math.round(stats.accuracy)} format={(n) => `${Math.round(n)}%`} />
            ) : (
              "—"
            )}
          </b>
          <span className="muted">
            {t("accuracy")} {t("mcqOnly")}
          </span>
        </div>
        <div>
          <b className="arch-num tw:block tw:text-[28px] tw:font-[650] tw:leading-8 tw:[overflow-wrap:anywhere]">
            {/* Stage 1 P1 Tier 4 (B03) — fractions isolated LTR so they
                cannot reverse in RTL (Urdu) mode. */}
            <span dir="ltr" className="arch-num">
              <Counter value={stats.totalCorrect} />/{stats.totalQuestions}
            </span>
          </b>
          <span className="muted">{t("mcqCorrectLabel")}</span>
        </div>
        <div>
          <b className="arch-num tw:block tw:text-[28px] tw:font-[650] tw:leading-8 tw:[overflow-wrap:anywhere]"><Counter value={stats.streakDays} /></b>
          <span className="muted">{t("streak")}</span>
        </div>
        <div>
          {/* Step 2a (RTL) — duration isolated. */}
          <b className="arch-num tw:block tw:text-[28px] tw:font-[650] tw:leading-8 tw:[overflow-wrap:anywhere]">
            <span dir="ltr">
              <Counter
                value={stats.totalMinutes}
                format={(n) => tf("minsLabel", { mins: Math.round(n) })}
              />
            </span>
          </b>
          <span className="muted">{t("timeSpent")}</span>
        </div>
        <div>
          <b className="arch-num tw:block tw:text-[28px] tw:font-[650] tw:leading-8 tw:[overflow-wrap:anywhere]">
            <span dir="ltr" className="arch-num">
              <Counter value={stats.flashRecalled} />/{stats.flashReviewed}
            </span>
          </b>
          <span className="muted">{tf("flashRecalledLabel", { n: stats.flashAttempts })}</span>
        </div>
        </div>
      </div>
      {/* Explanatory text behind a disclosure, verbatim: the
          first-answer rule and the denominator + sample-size caveat
          (accuracy always stated with its question and attempt
          counts; flash self-ratings never mixed in). */}
      <details className="arch-disclosure">
        <summary>{t("aboutTheseNumbers")}</summary>
        <p className="muted">{t("firstAnswerNote")}</p>
        {stats.totalQuestions > 0 && (
          <p className="muted arch-num">
            {tf("analysisDenominators", {
              pct: Math.round(stats.accuracy),
              questions: stats.totalQuestions,
              attempts: stats.mcqAttempts,
            })}
          </p>
        )}
      </details>

      {/* Stage 3 part 2 — Recharts, real local data only. Due forecast
          from the stored FSRS state; accuracy trend from the same
          daily MCQ stats as the tables below. Empty states are
          honest (see AnalysisCharts). */}
      <div className="tw:mt-4 tw:grid tw:gap-4 tw:lg:grid-cols-2">
        <DueForecastChart cards={FLASHCARDS} state={flashState} />
        <AccuracyTrendChart daily={stats.daily} />
      </div>

      <h2 className="arch-title tw:mb-3 tw:mt-10">{t("perSubjectHeading")}</h2>
      {Object.keys(stats.perSubject).length === 0 ? (
        <p className="muted">{t("noSubjectData")}</p>
      ) : (
        <>
          {/* Step 2a (P1.1) — labelled, keyboard-accessible scoped
              horizontal scroll region (same pattern as vacancies). */}
          <p className="muted">{t("tableScrollHint")}</p>
          <div className="arch-card-static tw:my-3 tw:p-3">
          <div className="table-scroll" role="region" aria-label={t("analysisPerSubjectAria")} tabIndex={0}>
          <table>
          <thead>
            <tr>
              <th>{t("subjectWord")}</th>
              <th>{t("accuracy")}</th>
              <th>{t("correctWord")}</th>
              <th>{t("totalWord")}</th>
              <th>{t("attempts")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(stats.perSubject)
              .sort((a, b) => a[1].accuracy - b[1].accuracy)
              .map(([s, v]) => (
                <tr key={s} className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none">
                  <td>
                    <span dir="ltr">{s}</span>
                    {/* Small samples are labelled, never hidden: a
                        subject with under 5 questions gets the
                        provisional label in the table too (quiet text,
                        not a badge). */}
                    {v.total < 5 && (
                      <>
                        {" "}
                        <span className="muted">{t("provisionalSmallSample")}</span>
                      </>
                    )}
                  </td>
                  <td>
                    <MasteryCell accuracy={v.accuracy} />
                  </td>
                  <td>{v.correct}</td>
                  <td>{v.total}</td>
                  <td>{v.attempts}</td>
                  <td>
                    <Link href={drillHref(s)} className="tw:inline-flex tw:min-h-11 tw:items-center">{t("drill")}</Link>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
          </div>
          </div>
        </>
      )}

      <h2 className="arch-title tw:mb-3 tw:mt-10">{t("weakHeatmap")}</h2>
      {stats.weakest.length === 0 ? (
        <p className="muted">{t("weakNeedData")}</p>
      ) : (
        <div>
          {stats.weakest.map((w) => (
            <div key={w.subject} className="tw:border-b tw:border-[var(--line2)] tw:pb-2">
              <MasteryBar label={w.subject} pct={w.accuracy} weak={w.accuracy < 70} className="tw:border-b-0 tw:pb-0" />
              <p className="muted arch-num tw:mb-1 tw:mt-0">
                {tf("weakOver", { total: w.total })}{" "}
                <Link href={drillHref(w.subject)} className="tw:inline-flex tw:min-h-11 tw:items-center">{t("drillArrow")}</Link>
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Step 2b — provisional weak areas: subjects with 1–4 questions
          were previously suppressed entirely (weakest needs ≥5). They
          are now listed, labelled provisional, with a 10-question drill
          action — never silently hidden. */}
      {stats.provisional.length > 0 && (
        <>
          <h2 className="arch-title tw:mb-3 tw:mt-10">{t("provisionalHeading")}</h2>
          <p className="muted">{t("provisionalIntro")}</p>
          <div>
            {stats.provisional.map((p) => (
              <div key={p.subject} className="tw:border-b tw:border-[var(--line2)] tw:pb-2">
                <MasteryBar label={p.subject} pct={p.accuracy} weak={p.accuracy < 70} className="tw:border-b-0 tw:pb-0" />
                <p className="muted arch-num tw:mb-1 tw:mt-0">
                  {tf("weakOver", { total: p.total })} {t("provisionalSmallSample")}{" "}
                  <Link href={drillHref(p.subject, 10)} className="tw:inline-flex tw:min-h-11 tw:items-center">{t("run10Drill")}</Link>
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Phase 3 — topic accuracy: worst-first topic stats from the
          same filtered attempts. NO drill links on topic rows:
          ItemRecord carries no subject key, so a topic cannot be
          mapped to a bank subject for a drill link. The entry links
          above the table lead to adaptive / revise practice instead. */}
      <h2 className="arch-title tw:mb-3 tw:mt-10">{t("topicAccuracyHeading")}</h2>
      <p className="muted">{t("topicAccuracyIntro")}</p>
      {stats.hasData && (
        <p className="tw:flex tw:flex-wrap tw:gap-2">
          <Link href={adaptiveHref} className="arch-btn-primary">{t("adaptiveDrillLink")}</Link>
          <Link href="/practice?mode=revise" className="arch-btn-quiet">{t("reviseDrillLink")}</Link>
        </p>
      )}
      {topicStats.length === 0 ? (
        <p className="muted">{t("topicAccuracyEmpty")}</p>
      ) : (
        <>
          {/* Same scroll-region pattern as the per-subject table. */}
          <p className="muted">{t("tableScrollHint")}</p>
          <div className="arch-card-static tw:my-3 tw:p-3">
          <div className="table-scroll" role="region" aria-label={t("topicAccuracyTableAria")} tabIndex={0}>
          <table>
          <thead>
            <tr>
              <th>{t("topicWord")}</th>
              <th>{t("accuracy")}</th>
              <th>{t("correctWord")}</th>
              <th>{t("totalWord")}</th>
            </tr>
          </thead>
          <tbody>
            {topicStats.map((s) => (
              <tr key={s.topic} className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none">
                <td>
                  <span dir="ltr">{s.topic}</span>
                  {s.total < 5 && (
                    <>
                      {" "}
                      <span className="muted">{t("provisionalSmallSample")}</span>
                    </>
                  )}
                </td>
                {/* Inline mastery bar + isolated LTR percentage. */}
                <td>
                  <MasteryCell accuracy={s.accuracy} />
                </td>
                <td>{s.correct}</td>
                <td>{s.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
          </div>
          </div>
        </>
      )}

      <h2 className="arch-title tw:mb-3 tw:mt-10">{t("last14Heading")}</h2>
      {last14.length === 0 ? (
        <p className="muted">{t("noActivity")}</p>
      ) : (
        <div>
          {last14.map((d) => (
            <div key={d.date} className="tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:border-b tw:border-[var(--line2)]">
              {/* The 5-char "MM-DD" fragment: auto width with a 56px
                  floor leaves the bar more room at 360px. */}
              <span dir="ltr" className="arch-num tw:min-w-14">
                {d.date.slice(5)}
              </span>
              {/* The bar is decorative: the fraction + attempts text
                  beside it is the text alternative carrying the same
                  data, so the bar is hidden from assistive tech. */}
              <span className="arch-progress tw:flex-1" aria-hidden="true">
                <i style={{ "--arch-progress-value": d.total / maxDay } as CSSProperties} />
              </span>
              {/* The fraction stays an isolated LTR span; the attempts
                  count is a translated word, kept outside the span. */}
              <span dir="ltr" className="arch-num">
                {d.correct}/{d.total}
              </span>{" "}
              <span className="muted arch-num">
                ({d.attempts} {t("attempts")})
              </span>
            </div>
          ))}
        </div>
      )}

      <h2 className="arch-title tw:mb-3 tw:mt-10">{t("mockHistoryHeading")}</h2>
      {stats.mockHistory.length === 0 ? (
        <p className="muted">{t("noMocks")}</p>
      ) : (
        <>
          <p className="muted">{t("tableScrollHint")}</p>
          <div className="arch-card-static tw:my-3 tw:p-3">
          <div className="table-scroll" role="region" aria-label={t("mockHistoryTableAria")} tabIndex={0}>
          <table>
          <thead>
            <tr>
              <th>{t("dateWord")}</th>
              <th>{t("mockWord")}</th>
              <th>{t("scoreWord")}</th>
              <th>{t("timeWord")}</th>
            </tr>
          </thead>
          <tbody>
            {stats.mockHistory.slice(0, 20).map((m) => (
              // UI/UX2 M44 — attempt rows are keyboard-accessible
              // (tab stop + button role + Enter/Space opens the
              // detail, as a click does) and 44px tall.
              <tr
                key={m.id}
                onClick={() => setSelected(m)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(m);
                  }
                }}
                tabIndex={0}
                role="button"
                className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none"
                style={{ cursor: "pointer", height: 44 }}
                title={t("clickDetailTitle")}
              >
                <td dir="auto">{formatStoredDate(m.date, lang)}</td>
                <td dir="auto">{m.title}</td>
                <td>
                  <span dir="ltr">
                    {m.correct}/{m.total} ({Math.round((m.correct / m.total) * 100)}%)
                  </span>
                </td>
                {/* Step 2a (RTL) — duration isolated. */}
                <td>
                  <span dir="ltr">{tf("minsLabel", { mins: Math.round(m.seconds / 60) })}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
          </div>
          </div>
        </>
      )}

      <h2 className="arch-title tw:mb-3 tw:mt-10">{t("allAttemptsHeading")}</h2>
      {recent.length === 0 ? (
        <p className="muted">{t("noAttemptsYet")}</p>
      ) : (
        <>
          <p className="muted">{t("tableScrollHint")}</p>
          <div className="arch-card-static tw:my-3 tw:p-3">
          <div className="table-scroll" role="region" aria-label={t("allAttemptsTableAria")} tabIndex={0}>
          <table>
          <thead>
            <tr>
              <th>{t("dateWord")}</th>
              <th>{t("typeWord")}</th>
              <th>{t("titleWord")}</th>
              <th>{t("scoreWord")}</th>
              <th>{t("retriesWord")}</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((a) => (
              // UI/UX2 M44 — see the mock-history rows above.
              <tr
                key={a.id}
                onClick={() => setSelected(a)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(a);
                  }
                }}
                tabIndex={0}
                role="button"
                className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none"
                style={{ cursor: "pointer", height: 44 }}
                title={t("clickDetailTitle")}
              >
                <td dir="auto">{formatStoredDate(a.date, lang)}</td>
                <td dir="ltr">{a.kind}</td>
                <td dir="auto">{a.title}</td>
                <td>
                  <span dir="ltr">
                    {a.correct}/{a.total}
                  </span>
                </td>
                <td>{a.kind === "flash" ? "—" : (a.retryCount ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
          </div>
          </div>
        </>
      )}

      {selected && (
        <div className="arch-card-static tw:my-3">
          <h3 className="arch-heading">
            {tf("attemptDetailHeading", {
              title: lri(selected.title),
              date: lri(formatStoredDate(selected.date, lang)),
            })}
          </h3>
          <p className="muted">
            {selected.kind === "flash" ? (
              t("flashSessionNote")
            ) : (
              <>
                {t("firstPassScore")}{" "}
                {/* Stage 1 P1 Tier 4 (B03) — fraction isolated LTR. */}
                <span dir="ltr">
                  {selected.correct}/{selected.total}
                </span>
                {selected.retryCount
                  ? ` · ${selected.retryCount === 1 ? tf("retriesCountedOne", { n: selected.retryCount }) : tf("retriesCounted", { n: selected.retryCount })}`
                  : ` · ${t("noRetries")}`}{" "}
                {/* Step 2a (RTL) — duration isolated. */}
                · <span dir="ltr">{tf("minsLabel", { mins: Math.round(selected.seconds / 60) })}</span>
              </>
            )}
            {" · "}
            <button className="arch-btn-quiet" onClick={() => setSelected(null)}>
              {t("closeWord")}
            </button>
          </p>
          {selected.kind !== "flash" &&
            (!selected.itemRecords || selected.itemRecords.length === 0 ? (
              <p className="muted">{t("noItemData")}</p>
            ) : (
              <>
                {/* Step 2a (P1.1) — the 10-column item table gets the
                    same scroll region; it is the widest table on the site. */}
                <p className="muted">{t("tableScrollHint")}</p>
                <div className="table-scroll" role="region" aria-label={t("itemRecordsTableAria")} tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t("questionWord")}</th>
                    <th>{t("topicWord")}</th>
                    <th>{t("firstAnswerWord")}</th>
                    <th>{t("finalAnswerWord")}</th>
                    <th>{t("correctWord")}</th>
                    <th>{t("modeWord")}</th>
                    <th>{t("keyWord")}</th>
                    <th>{t("answeredAtWord")}</th>
                    <th>{t("responseTimeWord")}</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.itemRecords.map((r, i) => (
                    <tr key={r.questionId} className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none">
                      <td>{i + 1}</td>
                      {/* UI/UX2 M42 — the unbounded question/answer
                          columns get a 320px max-width + wrapping, so
                          horizontal scrolling distance stays bounded. */}
                      <td dir="auto" style={{ maxWidth: 320, overflowWrap: "break-word" }}>{r.question}</td>
                      <td dir="auto">{r.topic}</td>
                      <td dir="auto" style={{ maxWidth: 320, overflowWrap: "break-word" }}>{r.firstAnswer ?? "—"}</td>
                      <td dir="auto" style={{ maxWidth: 320, overflowWrap: "break-word" }}>{r.finalAnswer ?? "—"}</td>
                      <td>{r.correct ? "✅" : "❌"}</td>
                      <td dir="ltr">{r.mode}</td>
                      <td dir="ltr">{r.keyVersion}</td>
                      <td dir="ltr">{r.answeredAt ? r.answeredAt.slice(11, 19) : "—"}</td>
                      <td dir="ltr">{fmtMs(r.responseMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
                </div>
              </>
            ))}
        </div>
      )}

      <h2 className="arch-title tw:mb-3 tw:mt-10">{t("yourDataHeading")}</h2>
      <p className="muted">{t("yourDataBody")}</p>
      {/* Step 2b — last export/import dates: the panel already had
          export/import/delete; the missing piece was knowing WHEN the
          last backup happened. Stored locally with the backup flow. */}
      <p className="muted">
        {lastExport
          ? tf("lastExportLine", { date: lri(formatAppDateTime(new Date(lastExport), lang)) })
          : t("neverExported")}
        <br />
        {lastImport
          ? tf("lastImportLine", { date: lri(formatAppDateTime(new Date(lastImport), lang)) })
          : t("neverImported")}
      </p>
      <div className="tw:flex tw:flex-wrap tw:gap-2">
        <button className="arch-btn-primary" onClick={doExport}>{t("export")}</button>
        <button className="arch-btn-quiet" onClick={() => fileRef.current?.click()}>
          {t("import")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) doImport(f);
            e.target.value = "";
          }}
        />
        <button
          className="arch-btn-quiet"
          onClick={() => {
            if (window.confirm(t("deleteAttemptsConfirm"))) {
              clearAttempts();
              refresh();
              setMsg(t("attemptsDeletedMsg"));
            }
          }}
        >
          {t("deleteAttempts")}
        </button>
      </div>
      {msg && (
        <p dir="auto" className="muted" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
