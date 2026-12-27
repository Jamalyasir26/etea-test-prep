// Mock Tests — list of the 24 visible teaching mocks / practice tests
// (4 non-teaching mocks hidden — see the Step 3a visibility list in
// src/lib/data.ts; hidden data stays in content.json).
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { VISIBLE_MOCKS, PATTERN_BANNER, mockLabels, mockLabelsSync, resolveMockView, type MockLabels } from "@/lib/data";
import { lri, useLang } from "@/lib/i18n";
import { loadReviews, type ReviewRecord } from "@/lib/tracking";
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
  // Stage 1 P0.1 — per-mock scoring override for this run only. "default"
  // = the mock's own config (or the zero-penalty default, policy unknown).
  // "zero" / "0.25" override it for this run; the choice is carried in the
  // Start link's ?penalty= query param and actually changes the score.
  const [penaltyOverride, setPenaltyOverride] = useState<Record<string, string>>({});

  function mockScoring(m: (typeof VISIBLE_MOCKS)[number]): ScoringConfig {
    return m.scoring ?? DEFAULT_SCORING;
  }
  function startHref(m: (typeof VISIBLE_MOCKS)[number]): string {
    const base = `/mock/${m.id}${mode === "trusted" ? "?mode=trusted" : ""}`;
    const ov = penaltyOverride[m.id];
    if (!ov || ov === "default") return base;
    return `${base}${mode === "trusted" ? "&" : "?"}penalty=${ov}`;
  }

  // UI/UX Program 4 (DESIGN.md §3.5): segmented mode chips with the
  // TEAL selected state (never violet); unselected chips override the
  // hero-glass chip colours for AA on the page wash.
  const chipClass = (selected: boolean) =>
    selected
      ? "p4-chip p4-chip-selected tw:max-w-full"
      : "p4-chip tw:max-w-full tw:bg-[var(--card)] tw:text-[var(--ink)] tw:border-[var(--border)] tw:hover:bg-[var(--selected-bg)]";

  return (
    <div>
      <h1 className="p4-h1">{t("mocks")}</h1>
      <div className="alert tw:rounded-[20px] tw:shadow-[var(--p4-shadow-card)]">
        {/* Factual banner stays English (precision); isolated LTR so its
            punctuation cannot jump in RTL mode. */}
        <b>
          <span dir="ltr">{PATTERN_BANNER}</span>
        </b>
      </div>
      <p className="muted">
        {t("mockIntroA")} <b>{t("mockIntroB")}</b> {t("mockIntroC")} <b>{t("mockIntroD")}</b>
      </p>
      <p className="muted">
        {t("mockProv1")} <b>{t("trustedModeLabel")}</b> {t("mockProv2")}
      </p>
      {/* Step 3a — teaching-only scope, stated plainly. */}
      <p className="muted">{t("teachingOnlyNote")}</p>
      {/* Stage 1 P1 Tier 4 (B01) — the two long mode buttons overflowed at
          360px without wrapping; they now stack instead of running off-screen. */}
      <div
        className="tw:mb-4 tw:flex tw:flex-wrap tw:gap-1 tw:rounded-[20px] tw:bg-[var(--muted-surface)] tw:p-1"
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
      {VISIBLE_MOCKS.map((m) => {
        const labels = labelsById[m.id] ?? mockLabelsSync(m);
        const trusted = labels.trusted;
        const trustedDisabled = mode === "trusted" && trusted === 0;
        // Phase 2 — title/note resolve into the chosen language
        // (item-level fallback); variant/comp/seeds are untouched.
        const view = resolveMockView(m, lang);
        return (
          <div className="card p4-card" key={m.id}>
            <h3 className="p4-h3">
              <span dir="auto">{view.title}</span>{" "}
              {view.translated && (
                <span
                  dir="ltr"
                  className="badge grey"
                  title={t("autoTranslatedBadgeAria")}
                  aria-label={t("autoTranslatedBadgeAria")}
                >
                  [Auto-Translated]
                </span>
              )}{" "}
              <span dir="ltr" className="badge teal p4-num">
                {tf("questionsShort", { n: m.total })}
              </span>{" "}
              <span dir="ltr" className="badge grey p4-num">
                {tf("minsLabel", { mins: m.minutes })}
              </span>
            </h3>
            {/* Step 2b — labels from REAL counts (mockLabels in data.ts;
                supersedes the Step 2a trusted-coverage badges, which
                showed the same numbers in a different framing):
                Full / Partial / Proxy for availability, Reviewed
                subset when trusted mode is a true subset (full review
                is stated by the trusted-count line below), and
                Scoring policy unknown when the mock has no own scoring
                config. ETEA and KPPSC patterns are never merged: the
                variant is the mock's own stored string, shown by the
                pre-start disclosure verbatim. */}
            <p>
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
            <p className="muted p4-num">
              {trusted > 0 ? (
                <>
                  {/* Phase 2 — count renders through the ofCount key;
                      numbers stay bidi-isolated via lri(). */}
                  {tf("ofCount", { a: lri(String(trusted)), b: lri(String(m.total)) })}{" "}
                  {t("trustedAvailableRest")}
                </>
              ) : (
                t("noReviewedYet")
              )}
            </p>
            <p className="muted p4-num">
              {t("scoringWord")} {localizedScoringLabel(mockScoring(m), lang)}
              {m.scoring ? t("mockOwnConfig") : t("noPolicyNote")}
            </p>
            <label className="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              <span className="muted">{t("scoringForRun")}</span>
              <select
                className="tw:min-h-11 tw:min-w-0 tw:max-w-full tw:rounded-[14px]"
                aria-label={tf("scoringForAria", { title: lri(view.title) })}
                value={penaltyOverride[m.id] ?? "default"}
                onChange={(e) =>
                  setPenaltyOverride((prev) => ({ ...prev, [m.id]: e.target.value }))
                }
              >
                <option value="default">
                  {tf("scoringDefaultOption", { label: localizedScoringLabel(mockScoring(m), lang) })}
                </option>
                <option value="zero">{t("scoringZeroOption")}</option>
                <option value="0.25">{t("scoringPenaltyOption")}</option>
              </select>
            </label>
            {trustedDisabled ? (
              <button
                className="p4-btn-primary tw:[background:var(--disabled-bg)] tw:text-[var(--disabled-text)] tw:shadow-none"
                disabled
              >
                {t("startMockTrusted")}
              </button>
            ) : (
              <Link className="p4-btn-primary tw:active:scale-[.99]" href={startHref(m)}>
                {/* Step 2b — reviewed subsets get the explicit CTA with
                    the real X/Y; full trusted sets and provisional mode
                    keep the existing labels. */}
                {mode === "trusted" && trusted < m.total
                  ? tf("startReviewedPractice", { n: trusted, total: m.total })
                  : mode === "trusted"
                    ? t("startMockTrusted")
                    : t("startMock")}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
