// Analysis charts — Stage 3 part 2 (recharts 3.10.1).
// Two charts from REAL local data only — never invented:
//  - DueForecastChart: forecastDue() buckets of the stored FSRS flash
//    state (new + already-due cards count toward today).
//  - AccuracyTrendChart: computeStats().daily (MCQ attempts only,
//    first-pass scores — the same source as the tables below it).
// Empty states say so honestly (chartNoData). Colours read on BOTH
// themes (light paper / dark ink): mid-tone series colours, neutral
// grid/ticks; the tooltip uses the theme variables via inline style
// (var() works in inline styles, unlike SVG presentation attributes).
// The chart wrapper is dir="ltr": Recharts lays out left-to-right
// and must not mirror in Urdu (RTL) mode.
//
// UI/UX5 v2 — chart cards are .arch-card-static; entrance animation is
// 600ms and respects prefers-reduced-motion (A17). Series colours are
// the v2 tokens only (teal / amber / neutral): Recharts fills are SVG
// presentation attributes, where var() does not resolve, so the fills
// below are the exact v2 hexes switched by the existing theme value
// (dark-aware). The tooltip is an HTML inline style, so it keeps var().
"use client";

import { useEffect, useState } from "react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FlashState } from "@/lib/tracking";
import { forecastDue } from "@/lib/tracking";
import { useLang } from "@/lib/i18n";

const TOOLTIP_STYLE = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--line)",
  borderRadius: 12,
  color: "var(--ink)",
} as const;
// v2 neutral grid: --ink3 #8a919b (light) / --muted #9ba39c (dark),
// hairline-faint in both themes.
function gridFor(theme: string) {
  return { stroke: theme === "dark" ? "#9ba39c" : "#8a919b", strokeOpacity: 0.22, vertical: false } as const;
}
// v2 tick text: --muted #565e68 on white / #9ba39c on the dark card —
// AA in both themes.
function tickFor(theme: string) {
  return { fill: theme === "dark" ? "#9ba39c" : "#565e68", fontSize: 12 } as const;
}

type FlashCardLite = { front: string; back: string; category: string };

/** Reduced-motion for Recharts' isAnimationActive. Read via matchMedia
 *  (not motion/react: that import is allow-listed to motion.tsx +
 *  flashcards, DESIGN.md 9). Starts false to match SSR/first render,
 *  then follows the media query, including live changes. */
function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduce(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduce;
}

export function DueForecastChart({ cards, state }: { cards: FlashCardLite[]; state: FlashState }) {
  const { t, theme } = useLang();
  const reduce = usePrefersReducedMotion();
  const tick = tickFor(theme);
  // Due = amber (time/due only). Light uses the text-safe amber
  // #9a6206 (the #e8a33d fill is ~2.1:1 on white, under the 3:1
  // non-text bar); dark uses the dark amber #f0b24a.
  const barFill = theme === "dark" ? "#f0b24a" : "#9a6206";
  const data = forecastDue(cards, state, new Date(), 7);
  // UI/UX2 M39 — mirror the accuracy chart's empty state: when every
  // bucket is 0 (all cards graded, none due within 7 days), say so
  // honestly instead of rendering empty axes plus a table of zeros.
  // (A fresh user is unaffected — new cards count toward today.)
  if (data.every((d) => d.due === 0)) {
    return (
      <div className="arch-card-static">
        <h3 className="arch-heading tw:mb-3">{t("chartDueForecast")}</h3>
        <p className="muted">{t("chartNoData")}</p>
      </div>
    );
  }
  return (
    <div className="arch-card-static">
      <h3 className="arch-heading tw:mb-3">{t("chartDueForecast")}</h3>
      {/* Step 2a — the chart is an image with a text alternative: the
          same data in a table below it, inside a disclosure. */}
      <div dir="ltr" className="tw:h-64 tw:w-full" role="img" aria-label={t("chartDueAria")}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid {...gridFor(theme)} />
            <XAxis dataKey="label" tick={tick} />
            <YAxis tick={tick} allowDecimals={false} />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(label) => `${label}`} />
            <Bar dataKey="due" name={t("chartDueWord")} fill={barFill} radius={[4, 4, 0, 0]} isAnimationActive={!reduce} animationDuration={600} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* Data table in a disclosure: 44px summary (.arch-disclosure)
          + the same labelled, keyboard-accessible .table-scroll
          region as the other tables on the site. */}
      <details className="arch-disclosure tw:mt-3">
        <summary>{t("chartViewData")}</summary>
        <p className="muted">{t("tableScrollHint")}</p>
        <div className="table-scroll" role="region" aria-label={t("chartDueForecast")} tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>{t("dateWord")}</th>
              <th>{t("chartDueWord")}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.date} className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none">
                <td dir="ltr">{d.date.slice(5)}</td>
                <td>{d.due}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </details>
    </div>
  );
}

export type DailyPoint = { date: string; correct: number; total: number; attempts: number };

export function AccuracyTrendChart({ daily }: { daily: DailyPoint[] }) {
  const { t, theme } = useLang();
  const reduce = usePrefersReducedMotion();
  const tick = tickFor(theme);
  // Accuracy line = v2 teal: #0b5f56 light (7.5:1 on white),
  // #4fb3a9 dark. Questions bars = v2 neutral #8a919b / #9ba39c solid
  // 0.8 opacity so they stay a background to the line (which renders
  // after the bars, so it stays on top); the data table below is the
  // text alternative carrying the same values.
  const lineStroke = theme === "dark" ? "#4fb3a9" : "#0b5f56";
  const barFill = theme === "dark" ? "#9ba39c" : "#8a919b";
  const points = daily
    .slice(-14)
    .filter((d) => d.total > 0)
    .map((d) => ({
      date: d.date.slice(5),
      accuracy: Math.round((d.correct / d.total) * 100),
      questions: d.total,
    }));
  if (points.length === 0) {
    return (
      <div className="arch-card-static">
        <h3 className="arch-heading tw:mb-3">{t("chartAccuracyTrend")}</h3>
        <p className="muted">{t("chartNoData")}</p>
      </div>
    );
  }
  return (
    <div className="arch-card-static">
      <h3 className="arch-heading tw:mb-3">{t("chartAccuracyTrend")}</h3>
      {/* Step 2a — same text-alternative pattern as the forecast chart. */}
      <div dir="ltr" className="tw:h-64 tw:w-full" role="img" aria-label={t("chartAccuracyAria")}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid {...gridFor(theme)} />
            <XAxis dataKey="date" tick={tick} />
            <YAxis yAxisId="left" tick={tick} allowDecimals={false} />
            <YAxis yAxisId="right" orientation="right" tick={tick} domain={[0, 100]} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Bar yAxisId="left" dataKey="questions" name={t("chartQuestionsWord")} fill={barFill} radius={[4, 4, 0, 0]} isAnimationActive={!reduce} animationDuration={600} />
            <Line yAxisId="right" type="monotone" dataKey="accuracy" name={t("chartAccuracyWord")} stroke={lineStroke} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={!reduce} animationDuration={600} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {/* See DueForecastChart above: disclosure + labelled
          .table-scroll region for the data table. */}
      <details className="arch-disclosure tw:mt-3">
        <summary>{t("chartViewData")}</summary>
        <p className="muted">{t("tableScrollHint")}</p>
        <div className="table-scroll" role="region" aria-label={t("chartAccuracyTrend")} tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>{t("dateWord")}</th>
              <th>{t("chartAccuracyWord")}</th>
              <th>{t("chartQuestionsWord")}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.date} className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none">
                <td dir="ltr">{p.date}</td>
                <td>
                  <span dir="ltr">{p.accuracy}%</span>
                </td>
                <td>{p.questions}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </details>
    </div>
  );
}
