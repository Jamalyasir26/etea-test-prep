// Vacancy Tracker — manually curated. No next-ESED date is invented.
// Step 3a — the tracker shows the 4 visible TEACHING vacancy rows (the
// Rescue 1122 row is hidden — see the visibility list in
// src/lib/data.ts; its data stays in content.json). Below the tracker
// sits the Vacancy Coverage Ledger: one card per teaching post with
// the official source, exact weightage/time/marks/language/
// negative-marking policy, real per-subject counts, coverage status,
// missing skills and next action (see src/lib/ledger.ts).
// Localization Pass 1 — converted to a client component so the UI
// strings can go through i18n.tsx (same pattern as the other pages:
// first render is English on server and client, then the stored
// language applies after mount — no new hydration risk).
"use client";

import Link from "next/link";
import { VISIBLE_VACANCIES } from "@/lib/data";
import {
  buildLedger,
  type LedgerCoverage,
  type LedgerRow,
  type LedgerSourceState,
} from "@/lib/ledger";
import { useLang } from "@/lib/i18n";
import { StatusBadge } from "@/components/StatusBadges";
import type { BadgeTone } from "@/lib/data";
import { Eyebrow } from "@/components/Arch";

// Step 3a — coverage badge tones (Step 2a badge system). "Exact" uses
// the teal-tinted reviewed neutral, NEVER the success green: it is
// our assessment that material exists for every blueprint subject,
// not official certification. "Source Confirmed" (official green) is
// reserved for the source badge, and only where a named official
// document confirms the pattern.
const COVERAGE_TONE: Record<LedgerCoverage, BadgeTone> = {
  exact: "reviewed",
  proxy: "proxy",
  partial: "partial",
  unknown: "unknown",
};

function CoverageBadge({ row }: { row: LedgerRow }) {
  const { t } = useLang();
  const labelKey = {
    exact: "ledgerCoverageExact",
    proxy: "ledgerCoverageProxy",
    partial: "ledgerCoveragePartial",
    unknown: "ledgerCoverageUnknown",
  }[row.coverage];
  const detailKey = {
    exact: "ledgerCoverageExactDetail",
    proxy: "ledgerCoverageProxyDetail",
    partial: "ledgerCoveragePartialDetail",
    unknown: "ledgerCoverageUnknownDetail",
  }[row.coverage];
  return <StatusBadge label={t(labelKey)} detail={t(detailKey)} tone={COVERAGE_TONE[row.coverage]} />;
}

function SourceBadge({ state }: { state: LedgerSourceState }) {
  const { t } = useLang();
  if (state === "confirmed") {
    return (
      <StatusBadge
        label={t("ledgerSourceConfirmed")}
        detail={t("ledgerSourceConfirmedDetail")}
        tone="official"
      />
    );
  }
  if (state === "provisional") {
    return (
      <StatusBadge
        label={t("ledgerSourceProvisional")}
        detail={t("ledgerSourceProvisionalDetail")}
        tone="partial"
      />
    );
  }
  return (
    <StatusBadge
      label={t("ledgerSourceUnavailable")}
      detail={t("ledgerSourceUnavailableDetail")}
      tone="unknown"
    />
  );
}

function LedgerCard({ row }: { row: LedgerRow }) {
  const { t, tf } = useLang();
  return (
    <div className="arch-card-static tw:my-3">
      <h3 className="arch-heading tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <span dir="auto">{row.trackName}</span>
        <span dir="ltr" className="arch-chip arch-chip-selected">
          {row.bps}
        </span>
      </h3>
      {/* At most two quiet badges: coverage + source. */}
      <p className="tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <CoverageBadge row={row} /> <SourceBadge state={row.sourceState} />
      </p>
      {/* The coverage reason is visible text (not tooltip-only): it
          says WHY this row has its status. */}
      <p className="muted tw:mt-2">
        <span dir="auto">{row.coverageReason}</span>
      </p>
      <p>
        <b>{t("ledgerSourceLabel")}:</b>{" "}
        {row.sourceUrl ? (
          <a dir="ltr" href={row.sourceUrl} target="_blank" rel="noreferrer" className="tw:inline-flex tw:min-h-11 tw:items-center">
            {row.sourceLabel}
          </a>
        ) : (
          <span dir="auto">{row.sourceLabel}</span>
        )}{" "}
        · {t("ledgerLastVerified")}: <span dir="ltr" className="arch-num">{row.lastVerified}</span>
      </p>
      {/* Admin fields: composition meta rows. English factual values
          isolated so mixed text cannot reorder in RTL mode. */}
      <ul className="arch-list">
        <li className="arch-row tw:flex-wrap tw:justify-between">
          <span className="muted">{t("ledgerTotalLabel")}</span>
          <b dir="ltr" className="arch-num">{row.totalLabel}</b>
        </li>
        <li className="arch-row tw:flex-wrap tw:justify-between">
          <span className="muted">{t("ledgerTimeLabel")}</span>
          <b dir="auto" className="arch-num">{row.timeLabel}</b>
        </li>
        <li className="arch-row tw:flex-wrap tw:justify-between">
          <span className="muted">{t("ledgerLanguageLabel")}</span>
          <b dir="auto">{row.languageLabel}</b>
        </li>
        <li className="arch-row tw:flex-wrap tw:justify-between">
          <span className="muted">{t("ledgerNegativeLabel")}</span>
          <b dir="auto">{row.negativeMarkingLabel}</b>
        </li>
      </ul>
      {row.patternNote && (
        <p className="muted">
          <span dir="auto">{row.patternNote}</span>
        </p>
      )}
      <p className="tw:mt-4">
        <b>{t("ledgerAvailableLabel")}:</b>
      </p>
      <ul className="arch-list">
        {row.subjects.map((s) => (
          <li key={s.label} className="arch-row tw:flex-wrap tw:justify-between">
            <span>
              <span dir="ltr">{s.label}</span> — <span dir="ltr" className="arch-num">{s.weightLabel}</span>
            </span>
            <span dir="auto" className="muted arch-num">
              {tf("ledgerSubjectCounts", { notes: s.notes, mcqs: s.mcqs, cards: s.cards })}
            </span>
          </li>
        ))}
      </ul>
      <p className="tw:mt-4">
        <b>{t("ledgerMocksLabel")}:</b>{" "}
        {row.mocks.length === 0 ? (
          <span className="muted">{t("ledgerNoMock")}</span>
        ) : (
          row.mocks.map((m, i) => (
            <span key={m.id}>
              {i > 0 && " · "}
              <Link href={`/mock/${m.id}`} className="tw:inline-flex tw:min-h-11 tw:items-center">
                <span dir="auto">{m.title}</span>
              </Link>
              {m.shared && (
                <span className="muted">
                  {" "}
                  ({t("ledgerSharedMock")})
                </span>
              )}
            </span>
          ))
        )}
      </p>
      <p className="muted arch-num">
        <span dir="auto">
          {tf("ledgerBankReview", { n: row.trustedInBank, total: row.totalMcqs })}
        </span>
      </p>
      <p>
        <b>{t("ledgerMissingLabel")}:</b> <span dir="auto">{row.missing}</span>
      </p>
      <p>
        <b>{t("ledgerNextLabel")}:</b> <span dir="auto">{row.nextAction}</span>
      </p>
      <p>
        <Link href={`/tracks/${row.trackId}`} className="tw:inline-flex tw:min-h-11 tw:items-center">
          {t("ledgerViewTrack")}
        </Link>
      </p>
    </div>
  );
}

export default function Vacancies() {
  const { t } = useLang();
  const ledger = buildLedger();
  return (
    <div>
      <Eyebrow>{t("vacancies")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("vacTitle")}</h1>
      <div className="arch-note arch-note-warning">
        <b>
          {t("vacAlertA")}{" "}
          <a dir="ltr" href="https://etea.online/" target="_blank" rel="noreferrer">
            etea.online
          </a>{" "}
          {t("vacAlertB")}
        </b>{" "}
        {t("vacAlertC")}
      </div>
      {/* Step 3a — teaching-only scope, stated plainly. */}
      <p className="muted">{t("teachingOnlyNote")}</p>
      {/* Stage 1 P1 Tier 4 (B01) — the 6-column table overflowed on mobile.
          The scroll region keeps the table layout and scrolls horizontally
          instead; it is keyboard-focusable so keyboard users can scroll it.
          Step 2a — the visible caption says the table scrolls
          horizontally (report P1.1 acceptance: the affordance must be
          visible, not discoverable only by trying). */}
      <p className="muted">{t("tableScrollHint")}</p>
      {/* UI/UX5 v2 — table in an arch card; the .table-scroll region
          and table semantics are unchanged. Sticky header cells carry
          an opaque card background so rows never show through. */}
      <div className="arch-card-static tw:my-3 tw:p-3">
      <div className="table-scroll" role="region" aria-label={t("vacTableAria")} tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th className="tw:sticky tw:top-0 tw:z-10 tw:bg-[var(--card)]">{t("postWord")}</th>
              <th className="tw:sticky tw:top-0 tw:z-10 tw:bg-[var(--card)]">BPS</th>
              <th className="tw:sticky tw:top-0 tw:z-10 tw:bg-[var(--card)]">{t("vacanciesWord")}</th>
              <th className="tw:sticky tw:top-0 tw:z-10 tw:bg-[var(--card)]">{t("lastDateWord")}</th>
              <th className="tw:sticky tw:top-0 tw:z-10 tw:bg-[var(--card)]">{t("eligibilityWord")}</th>
              <th className="tw:sticky tw:top-0 tw:z-10 tw:bg-[var(--card)]">{t("sourceWord")}</th>
            </tr>
          </thead>
          <tbody>
            {VISIBLE_VACANCIES.map((v) => (
              <tr key={v.post} className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none">
                <td dir="auto">{v.post}</td>
                <td dir="ltr">{v.bps}</td>
                <td>{v.vac}</td>
                <td dir="ltr">{v.last}</td>
                <td dir="auto">{v.elig}</td>
                <td dir="auto">{v.src}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>

      {/* Step 3a — Vacancy Coverage Ledger (teaching posts only). The
          id anchors the link from the Tracks page. */}
      <h2 id="ledger" className="arch-title tw:mb-2 tw:mt-10">{t("ledgerHeading")}</h2>
      <p className="muted">{t("ledgerIntro")}</p>
      {ledger.map((row) => (
        <LedgerCard key={row.trackId} row={row} />
      ))}
    </div>
  );
}
