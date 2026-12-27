// Mock runner — /mock/[id]?mode=trusted|provisional
// Trusted mode passes { trustedOnly: true } to buildMockQuestions: only
// owner-reviewed/approved items are used and the shortfall is NEVER filled,
// so a trusted mock may have fewer questions than the mock's total.
// The question seed comes from the live session (if one exists for this
// scope) so a reload resumes the SAME questions; otherwise a fresh seed is
// used and QuizRunner persists it in the session. QuizRunner is keyed by
// scope so switching modes remounts it instead of leaking state.
//
// UI/UX Program 4 note (DESIGN.md §7, generateStaticParams assessed
// and SKIPPED): this route is a client component (useParams /
// useSearchParams for ?mode= + ?penalty=, storage-backed session
// resume), and generateStaticParams may only be exported from a
// Server Component — prerendering would need a new server wrapper
// file plus a client split. Hidden/unknown ids currently render
// the in-page not-found screen (HTTP 200 shell), and that behaviour
// must not change; with dynamicParams left at its default the
// prerender would buy only first-paint HTML for a page whose
// questions, reviews and session all resolve client-side anyway.
// Not worth the restructure risk on an exam surface.
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { buildMockQuestions, isTrusted, resolveMockView, VISIBLE_MOCKS, trustedOnlyCount, type Question } from "@/lib/data";
import { lri, useLang } from "@/lib/i18n";
import { loadReviews, loadSession } from "@/lib/tracking";
import { localizedScoringLabel, resolveScoring } from "@/lib/scoring";
import { Eyebrow } from "@/components/Arch";
import QuizRunner from "@/components/QuizRunner";

function MockRunInner() {
  const { lang, t, tf } = useLang();
  const params = useParams();
  const search = useSearchParams();
  const id = String(params.id ?? "");
  // Step 3a — hidden mocks resolve to the not-found screen below
  // (same behaviour as an unknown id): they are hidden everywhere
  // users browse, including direct navigation.
  const mock = VISIBLE_MOCKS.find((m) => m.id === id);
  const trustedOnly = search.get("mode") === "trusted";
  const scope = `mock:${id}:${trustedOnly ? "trusted" : "provisional"}`;
  // Stage 1 P0.2 — the owner's local review decisions. Trusted Mode fills
  // only from items the owner verified; the same overrides drive the
  // "Provisional — not verified" badge on the results screen.
  const [reviews] = useState(() => loadReviews());
  const overrides: Record<string, string> = {};
  for (const [qid, r] of Object.entries(reviews)) overrides[qid] = r.reviewStatus;
  // Stage 1 P0.1 — per-run scoring override ("zero" / "0.25"),
  // resolved against this mock's own config (or the zero-penalty
  // default). UI/UX5: the choice lives on the pre-start disclosure
  // (moved from the mock list cards); it still travels in the
  // ?penalty= URL param, synced on change so reload/share preserve
  // it. Scoring semantics are unchanged.
  const [penaltyChoice, setPenaltyChoice] = useState<string>(() => {
    const p = search.get("penalty");
    return p === "zero" || p === "0.25" ? p : "default";
  });
  const { config: scoring, source: scoringSource } = resolveScoring(
    mock?.scoring,
    penaltyChoice === "default" ? null : penaltyChoice,
  );
  function choosePenalty(value: string) {
    setPenaltyChoice(value);
    const params = new URLSearchParams(window.location.search);
    if (value === "default") params.delete("penalty");
    else params.set("penalty", value);
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }

  const [questionSeed] = useState(() => {
    const live = loadSession(scope);
    return live?.questionSeed ? live.questionSeed : String(Date.now());
  });
  // Lazy banks: the mock's questions build async (sampling waits for
  // the needed bank chunks); QuizRunner mounts only once they arrive.
  // A failed load shows a failure state with retry instead of a blank
  // page. `overrides` is intentionally excluded from the deps (same as
  // the old useMemo): reviews load once, before first paint here.
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [trustedCount, setTrustedCount] = useState(0);
  const [bankError, setBankError] = useState<"offline" | "error" | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  useEffect(() => {
    let live = true;
    setQuestions(null);
    setBankError(null);
    if (mock) {
      Promise.all([
        buildMockQuestions(mock, questionSeed, { trustedOnly, overrides }),
        trustedOnlyCount(mock, overrides),
      ]).then(
        ([qs, n]) => {
          if (live) {
            setQuestions(qs);
            setTrustedCount(n);
          }
        },
        () => {
          if (live)
            setBankError(
              typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error",
            );
        },
      );
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mock, questionSeed, trustedOnly, retryNonce]);
  const allItemsVerified =
    (questions?.length ?? 0) > 0 && (questions ?? []).every((q) => isTrusted(q, overrides));

  if (!mock) {
    return (
      <div>
        <h1 className="arch-display">{t("mockNotFound")}</h1>
        <p>
          <Link className="arch-btn-quiet" href="/mock">
            {t("backToMocks")}
          </Link>
        </p>
      </div>
    );
  }
  // Phase 2 — title/note resolve into the chosen language
  // (item-level fallback); variant/comp/seeds are untouched.
  const view = resolveMockView(mock, lang);
  // Stage 1 P1 Tier 4 (B03) — the trusted-only counts are isolated LTR
  // so they cannot reverse in RTL (Urdu) mode; the note prop is a
  // ReactNode for exactly this reason (see QuizRunner Props).
  // Phase 2 — the mock note renders in the chosen language, isolated
  // with dir="auto"; the scoring note is JSX so the (English) policy
  // note can be isolated LTR while the label is translated.
  const note = trustedOnly ? (
    <>
      {t("trustedOnlyLabel")}{" "}
      {tf("ofCount", { a: lri(String(questions?.length ?? 0)), b: lri(String(mock.total)) })}{" "}
      {t("trustedNoteRest")} —{" "}
      <span dir="ltr">{trustedCount}</span> {t("reviewedWord")}{" "}
      {t("trustedNoteInMock")}{lang === "ur" ? "۔" : "."} {t("trustedNoteShortfall")} <span dir="auto">{view.note}</span>
    </>
  ) : (
    <span dir="auto">{view.note}</span>
  );
  // Step 2b — pre-start disclosure extras: the ACTUAL subject
  // allocation of the built question set (grouped from the real
  // questions, in bank order), shown on QuizRunner's disclosure
  // screen. The pattern identity is the mock's stored variant string,
  // shown verbatim — ETEA and KPPSC variants are never merged.
  const allocation = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of questions ?? []) m.set(q.subject, (m.get(q.subject) ?? 0) + 1);
    return [...m.entries()];
  }, [questions]);
  if (bankError !== null) {
    return (
      <div>
        <h1 className="arch-display"><span dir="auto">{view.title}</span></h1>
        <div className="arch-note arch-note-error" role="alert">
          <p>{t(bankError === "offline" ? "bankLoadFailedOffline" : "bankLoadFailed")}</p>
          <button type="button" className="arch-btn-quiet" onClick={() => setRetryNonce((n) => n + 1)}>
            {t("retryButton")}
          </button>
        </div>
        <p>
          <Link className="arch-btn-quiet" href="/mock">
            {t("backToMocks")}
          </Link>
        </p>
      </div>
    );
  }
  if (questions === null) {
    return (
      <div>
        <h1 className="arch-display"><span dir="auto">{view.title}</span></h1>
        {/* UI/UX4: skeleton card near disclosure geometry; status
            text is the announcement, blocks are decorative. */}
        <div className="arch-card-static tw:mt-4">
          <p className="muted" role="status">{t("loading")}</p>
          <div aria-hidden="true" className="arch-skeleton tw:mb-3 tw:h-6 tw:w-3/4" />
          <div aria-hidden="true" className="arch-skeleton tw:mb-2 tw:h-11" />
          <div aria-hidden="true" className="arch-skeleton tw:h-11" />
        </div>
      </div>
    );
  }
  // UIUX2 M04 — an empty trusted mock is a dead end without this:
  // the list page disables the trusted CTA, but the direct URL still
  // works, so show the message plus the way back (existing strings).
  if (questions.length === 0) {
    return (
      <div>
        <h1 className="arch-display"><span dir="auto">{view.title}</span></h1>
        <div className="arch-empty tw:mt-4">
          <p>{t("noQuestions")}</p>
          <p>
            <Link className="arch-btn-quiet" href="/mock">
              {t("backToMocks")}
            </Link>
          </p>
        </div>
      </div>
    );
  }
  const disclosureExtra = (
    <>
      <label className="tw:my-3 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <span className="arch-small tw:font-semibold">{t("scoringForRun")}</span>
        <select
          className="tw:min-h-11 tw:min-w-0 tw:max-w-full tw:rounded-xl tw:border tw:border-[var(--border)] tw:bg-[var(--card)] tw:px-3 tw:text-[var(--ink)]"
          aria-label={tf("scoringForAria", { title: lri(view.title) })}
          value={penaltyChoice}
          onChange={(e) => choosePenalty(e.target.value)}
        >
          <option value="default">
            {tf("scoringDefaultOption", { label: localizedScoringLabel(resolveScoring(mock.scoring, null).config, lang) })}
          </option>
          <option value="zero">{t("scoringZeroOption")}</option>
          <option value="0.25">{t("scoringPenaltyOption")}</option>
        </select>
        {(scoringSource === "override-zero" || scoringSource === "override-penalty") && (
          <span className="muted">{t("overrideSuffix")}</span>
        )}
      </label>
      <p className="tw:mb-1">
        <b>{t("prestartAllocation")}:</b>
      </p>
      <ul className="arch-list">
        {allocation.map(([s, n]) => (
          <li
            key={s}
            className="tw:flex tw:min-h-9 tw:items-center tw:justify-between tw:gap-3 tw:border-b tw:border-[var(--line2)] tw:py-1"
          >
            <span dir="ltr">{s}</span>
            <span dir="ltr" className="arch-num tw:font-semibold">{tf("prestartQuestions", { n })}</span>
          </li>
        ))}
      </ul>
    </>
  );
  // UIUX2 M27 — the success path had no in-page way back; render the
  // existing back-to-mocks link above the runner (same link as the
  // not-found / error branches above).
  return (
    <div>
      <p>
        <Link className="arch-btn-quiet" href="/mock">
          {t("backToMocks")}
        </Link>
      </p>
      <QuizRunner
        key={scope}
        title={view.title}
        questions={questions}
        minutes={mock.minutes}
        mode="mock"
        mockId={mock.id}
        trackId={mock.track}
        note={note}
        trustedOnly={trustedOnly}
        scoring={scoring}
        allItemsVerified={allItemsVerified}
        sessionScope={scope}
        questionSeed={questionSeed}
        disclosureExtra={disclosureExtra}
        patternLabel={mock.variant}
      />
    </div>
  );
}

export default function MockRun() {
  return (
    <Suspense>
      <MockRunInner />
    </Suspense>
  );
}
