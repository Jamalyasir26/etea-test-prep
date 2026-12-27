// Mock Tests — compact grouped list of the visible teaching mocks
// (non-teaching mocks hidden — see the Step 3a visibility list in
// src/lib/data.ts; hidden data stays in content.json).
// UI/UX5 v2: grouped list rows (ZamungKor first, data order), quiet
// attempted/best status from stored attempts, provenance/coverage
// wording verbatim inside a per-row disclosure. The per-run scoring
// choice moved to the mock pre-start screen (/mock/[id]); the choice
// still travels in the ?penalty= URL param there.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { VISIBLE_MOCKS, VISIBLE_TRACKS, PATTERN_BANNER, SUBJECT_LABELS, mockLabels, mockLabelsSync, resolveMockView, type MockLabels } from "@/lib/data";
import { lri, useLang } from "@/lib/i18n";
import { loadAttempts, loadReviews, type Attempt, type ReviewRecord } from "@/lib/tracking";
import { ChevronRight } from "lucide-react";
import { Eyebrow } from "@/components/Arch";
import { DEFAULT_SCORING, localizedScoringLabel, type ScoringConfig } from "@/lib/scoring";
import { StatusBadge } from "@/components/StatusBadges";

export default function MockList() {
  const { lang, t, tf } = useLang();
  // Provisional = today's behaviour: mocks built from the full bank, which
  // is unreviewed AI-generated practice material. Trusted = reviewed items
  // only (never silently filled with unreviewed items).
  const [mode, setMode] = useState<"provisional" | "trusted">("provisional");
  // Stage 1 P0.2 — the owner's local review decisions. Trusted counts are
  // computed against these overrides, so a Verify on /review immediately
  // unlocks the item in Trusted Mode.
  // Stage 1 P2 (B07) — loaded after mount, not in the state initializer:
  // loadReviews() returns {} during SSR but the stored decisions on the
  // client, which mismatched the prerendered trusted counts whenever a
  // local decision existed.
  const [reviews, setReviews] = useState<Record<string, ReviewRecord>>({});
  useEffect(() => {
    setReviews(loadReviews());
  }, []);
  // Quiet attempted/best status per mock, from stored attempts only
  // (after mount — same B07 rule as reviews above).
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  useEffect(() => {
    setAttempts(loadAttempts());
  }, []);
  const overrides: Record<string, string> = {};
  for (const [qid, r] of Object.entries(reviews)) overrides[qid] = r.reviewStatus;
  // Lazy banks: trusted counts need bank contents, so labels load async
  // after mount (same B07 pattern as reviews above); first paint uses
  // the exact sync coverage/availability with trusted: 0. If a chunk
  // fails to load (offline), the sync fallback stays — availability
  // and coverage are exact, and the runner page carries the real
  // failure state where questions are actually needed.
  const [labelsById, setLabelsById] = useState<Record<string, MockLabels>>({});
  useEffect(() => {
    let live = true;
    Promise.all(
      VISIBLE_MOCKS.map(async (m) => [m.id, await mockLabels(m, overrides)] as const),
    ).then(
      (entries) => {
        if (live) setLabelsById(Object.fromEntries(entries));
      },
      () => {
        /* keep the sync fallback */
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviews]);
  function mockScoring(m: (typeof VISIBLE_MOCKS)[number]): ScoringConfig {
    return m.scoring ?? DEFAULT_SCORING;
  }
  function startHref(m: (typeof VISIBLE_MOCKS)[number]): string {
    return `/mock/${m.id}${mode === "trusted" ? "?mode=trusted" : ""}`;
  }
  // Group by track in data order (ZamungKor first); grouping is
  // presentation only — the mock set and order are unchanged.
  const groups: { track: string; mocks: typeof VISIBLE_MOCKS }[] = [];
  for (const m of VISIBLE_MOCKS) {
    const g = groups.find((x) => x.track === m.track);
    if (g) g.mocks.push(m);
    else groups.push({ track: m.track, mocks: [m] });
  }
  const trackName = (trackId: string) =>
    VISIBLE_TRACKS.find((tr) => tr.id === trackId)?.name ?? trackId;
  function attemptStatus(mockId: string): { count: number; bestCorrect: number; bestTotal: number } | null {
    const mine = attempts.filter((a) => a.kind === "mock" && a.mockId === mockId && a.total > 0);
    if (mine.length === 0) return null;
    const best = mine.reduce((b, a) => (a.correct / a.total > b.correct / b.total ? a : b), mine[0]);
    return { count: mine.length, bestCorrect: best.correct, bestTotal: best.total };
  }

  const chipClass = (selected: boolean) =>
    selected ? "arch-chip arch-chip-selected" : "arch-chip";

  return (
    <div className="tw:mx-auto tw:max-w-[760px]">
      <Eyebrow>
        <span dir="ltr" className="arch-num">{VISIBLE_MOCKS.length}</span> · {t("mocks")}
      </Eyebrow>
      <h1 className="arch-display tw:mt-2">{t("mocks")}</h1>
      <div className="arch-note arch-note-warning">
        {/* Factual banner stays English (precision); isolated LTR so its
            punctuation cannot jump in RTL mode. */}
        <b>
          <span dir="ltr">{PATTERN_BANNER}</span>
        </b>
      </div>
      <details className="arch-disclosure">
        <summary>{t("aboutThisPattern")}</summary>
        <div>
          <p className="muted">
            {t("mockIntroA")} <b>{t("mockIntroB")}</b> {t("mockIntroC")} <b>{t("mockIntroD")}</b>
          </p>
          <p className="muted">
            {t("mockProv1")} <b>{t("trustedModeLabel")}</b> {t("mockProv2")}
          </p>
          {/* Step 3a — teaching-only scope, stated plainly. */}
          <p className="muted">{t("teachingOnlyNote")}</p>
        </div>
      </details>
      <div
        className="tw:mt-4 tw:flex tw:flex-wrap tw:gap-2"
        role="group"
        aria-label={t("mockModeGroup")}
      >
        <button
          type="button"
          className={chipClass(mode === "provisional")}
          onClick={() => setMode("provisional")}
          aria-pressed={mode === "provisional"}
        >
          {t("provisionalMode")}
        </button>
        <button
          type="button"
          className={chipClass(mode === "trusted")}
          onClick={() => setMode("trusted")}
          aria-pressed={mode === "trusted"}
        >
          {t("trustedMode")}
        </button>
      </div>
      {groups.map((group) => (
        <section key={group.track} aria-label={trackName(group.track)} className="tw:mt-8">
          <div className="tw:flex tw:items-baseline tw:justify-between tw:gap-3">
            <h2 className="arch-heading">
              <span dir="auto">{trackName(group.track)}</span>
            </h2>
            <span dir="ltr" className="arch-num tw:text-[13px] tw:text-[var(--muted)]">
              {group.mocks.length}
            </span>
          </div>
          <ul className="arch-list tw:mt-1">
            {group.mocks.map((m) => {
              const labels = labelsById[m.id] ?? mockLabelsSync(m);
              const trusted = labels.trusted;
              const trustedDisabled = mode === "trusted" && trusted === 0;
              const view = resolveMockView(m, lang);
              const status = attemptStatus(m.id);
              const composition = m.comp
                ? Object.entries(m.comp)
                    .map(([key, n]) => `${SUBJECT_LABELS[key] ?? key} ${n}`)
                    .join(" · ")
                : "";
              const rowInner = (
                <>
                  <span className="tw:min-w-0 tw:flex-1">
                    <span className="tw:block tw:text-[15px] tw:leading-5 tw:font-semibold">
                      <span dir="auto">{view.title}</span>
                      {view.translated && (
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
                    </span>
                    <span className="arch-num tw:mt-0.5 tw:block tw:text-[13px] tw:leading-[18px] tw:text-[var(--muted)]">
                      <span dir="ltr">{tf("questionsShort", { n: m.total })}</span>
                      {" · "}
                      <span dir="ltr">{tf("minsLabel", { mins: m.minutes })}</span>
                      {" · "}
                      <span dir="ltr">{m.variant}</span>
                      {composition && (
                        <>
                          {" · "}
                          <span dir="ltr">{composition}</span>
                        </>
                      )}
                    </span>
                    {status && (
                      <span className="arch-num tw:mt-0.5 tw:block tw:text-[13px] tw:leading-[18px] tw:text-[var(--muted)]">
                        {t("attempts")}: <span dir="ltr">{status.count}</span>
                        {" · "}
                        {t("bestWord")}:{" "}
                        <span dir="ltr">
                          {status.bestCorrect}/{status.bestTotal}
                        </span>
                      </span>
                    )}
                    {trustedDisabled && (
                      <span className="tw:mt-0.5 tw:block tw:text-[13px] tw:leading-[18px] tw:text-[var(--muted)]">
                        {t("noReviewedYet")}
                      </span>
                    )}
                  </span>
                  {!trustedDisabled && (
                    <ChevronRight
                      aria-hidden="true"
                      className="shell-flip-rtl tw:size-[18px] tw:flex-none tw:text-[var(--muted)]"
                    />
                  )}
                </>
              );
              return (
                <li key={m.id} className="tw:border-b tw:border-[var(--line2)]">
                  {trustedDisabled ? (
                    <div className="arch-row tw:min-h-16 tw:border-b-0 tw:opacity-60" aria-disabled="true">
                      {rowInner}
                    </div>
                  ) : (
                    <Link
                      className="arch-row tw:min-h-16 tw:border-b-0"
                      href={startHref(m)}
                      aria-label={
                        mode === "trusted" && trusted < m.total
                          ? tf("startReviewedPractice", { n: trusted, total: m.total })
                          : mode === "trusted"
                            ? t("startMockTrusted")
                            : t("startMock")
                      }
                    >
                      {rowInner}
                    </Link>
                  )}
                  {/* Coverage/provenance/scoring wording verbatim,
                      quiet behind one disclosure per row. */}
                  <details className="arch-disclosure tw:border-t-0">
                    <summary className="tw:min-h-11 tw:text-[13px] tw:text-[var(--muted)]">
                      {t("aboutThisPattern")}
                    </summary>
                    <div>
                      <p className="tw:mt-0 tw:flex tw:flex-wrap tw:gap-1.5">
                        {labels.coverage === "proxy" ? (
                          <StatusBadge label={t("mockLabelProxy")} detail={t("mockLabelProxyDetail")} tone="proxy" />
                        ) : labels.coverage === "full" ? (
                          <StatusBadge
                            label={t("mockLabelFull")}
                            detail={tf("mockLabelFullDetail", { total: m.total })}
                            tone="reviewed"
                          />
                        ) : (
                          <StatusBadge
                            label={t("mockLabelPartial")}
                            detail={tf("mockLabelPartialDetail", { n: labels.available, total: m.total })}
                            tone="partial"
                          />
                        )}
                        {trusted > 0 && trusted < m.total && (
                          <StatusBadge
                            label={t("mockLabelReviewedSubset")}
                            detail={tf("mockLabelReviewedSubsetDetail", { n: trusted, total: m.total })}
                            tone="partial"
                          />
                        )}
                        {labels.scoringUnknown && (
                          <StatusBadge label={t("mockScoringUnknown")} detail={t("mockScoringUnknownDetail")} tone="unknown" />
                        )}
                      </p>
                      <p className="muted">
                        <span dir="auto">{view.note}</span>
                      </p>
                      <p className="muted arch-num">
                        {trusted > 0 ? (
                          <>
                            {tf("ofCount", { a: lri(String(trusted)), b: lri(String(m.total)) })}{" "}
                            {t("trustedAvailableRest")}
                          </>
                        ) : (
                          t("noReviewedYet")
                        )}
                      </p>
                      <p className="muted arch-num">
                        {t("scoringWord")} {localizedScoringLabel(mockScoring(m), lang)}
                        {m.scoring ? t("mockOwnConfig") : t("noPolicyNote")}
                      </p>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
