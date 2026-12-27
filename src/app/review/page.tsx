// Review dashboard — Stage 1 P0.2 (mock-first verification queue).
// The OWNER is the verifier: religious content (Islamiyat, Tajweed,
// Arabic, Fiqh) is verified here by the owner, never by the AI. Items
// that pass the structural check stay "draft" until the owner verifies
// them on this page. Decisions are stored in localStorage
// (`etea_reviews_next_v1`), included in the v6 backup export, and feed
// Trusted Mode (see src/lib/data.ts — isTrusted with overrides).
// Structural badges come from scripts/structural-check-mocks.mjs
// (src/data/structural-checks.json); re-run that script to refresh them.
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MOCKS,
  VISIBLE_MOCKS,
  ZAM_FIXED,
  displayExplanation,
  effectiveReviewStatus,
  resolveMockView,
  reviewAttribution,
  type Question,
} from "@/lib/data";
import { loadAllQuestions } from "@/lib/banks";
import { formatAppDateTime } from "@/lib/format";
import structural from "@/data/structural-checks.json";
import { lri, useLang } from "@/lib/i18n";
import {
  clearFlags,
  loadFlags,
  loadReviews,
  removeFlag,
  setReview,
  type DurableFlag,
  type ReviewRecord,
  type ReviewStatus,
} from "@/lib/tracking";
import ProvenanceBadge from "@/components/ProvenanceBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArchGauge, Eyebrow } from "@/components/Arch";

type StructuralStatus = "pass" | "needs-review" | "problem";
const STRUCTURAL: Record<string, { status: StructuralStatus; issues: string[] }> =
  (structural as { items: Record<string, { status: StructuralStatus; issues: string[] }> }).items ?? {};

function structuralOf(qid: string): { status: StructuralStatus; issues: string[] } {
  return STRUCTURAL[qid] ?? { status: "pass", issues: [] };
}

// UI/UX2 M05 — the filter list is generated from VISIBLE_MOCKS
// (24 visible mocks) plus the zam1+zam2 combined pool and "all", so
// every reachable mock is filterable instead of only the pre-Phase-3
// set. The seven pre-existing dedicated labels are kept verbatim;
// mocks without one use their resolved (translated) mock title —
// existing data strings, no new i18n keys. mockPool() already handles
// every dynamic mock generically, so no pool logic changes.
const MOCK_FILTER_LABEL_KEY: Record<string, string> = {
  zam1: "mockFilterZam1",
  zam2: "mockFilterZam2",
  zam3: "mockFilterZam3",
  "tt-B": "mockFilterTTB",
  "qari-B": "mockFilterQariB",
  "at-B": "mockFilterATB",
};

function mockPool(mockId: string, questions: Question[], byId: Map<string, Question>): Question[] {
  if (mockId === "all") return questions;
  if (mockId === "zam1+zam2") {
    return [...(ZAM_FIXED.zam1 ?? []), ...(ZAM_FIXED.zam2 ?? [])]
      .map((id) => byId.get(id))
      .filter((q): q is Question => Boolean(q));
  }
  if (ZAM_FIXED[mockId])
    return ZAM_FIXED[mockId].map((id) => byId.get(id)).filter((q): q is Question => Boolean(q));
  const mock = MOCKS.find((m) => m.id === mockId);
  if (!mock?.comp) return questions;
  // Dynamic mock: the pool is every bank item whose subject can appear in it,
  // in comp-key order with each bank in file order (the old per-bank
  // concatenation order), deduplicated by id.
  const keys = Object.keys(mock.comp);
  const bySubject = new Map<string, Question[]>();
  for (const q of questions) {
    const list = bySubject.get(q.subjectKey);
    if (list) list.push(q);
    else bySubject.set(q.subjectKey, [q]);
  }
  const out: Question[] = [];
  for (const k of keys) {
    if (k === "drawing_pe") out.push(...(bySubject.get("drawing") ?? []), ...(bySubject.get("pe") ?? []));
    else out.push(...(bySubject.get(k) ?? []));
  }
  return [...new Map(out.map((q) => [q.id, q])).values()];
}

const STATUS_FILTERS: { value: string; labelKey: string }[] = [
  { value: "all", labelKey: "allStatuses" },
  { value: "draft", labelKey: "statusDraft" },
  { value: "needs-review", labelKey: "statusNeedsReview" },
  { value: "disputed", labelKey: "statusDisputed" },
  { value: "owner-reviewed", labelKey: "statusOwnerReviewed" },
  { value: "approved", labelKey: "statusApproved" },
];

// Localization Pass 1 — stored status values are stable English keys;
// only their DISPLAY labels are translated. effectiveReviewStatus
// returns string, so the map is keyed by string.
const STATUS_DISPLAY_KEY: Record<string, string> = {
  draft: "statusDraft",
  "needs-review": "statusNeedsReview",
  disputed: "statusDisputed",
  "owner-reviewed": "statusOwnerReviewed",
  approved: "statusApproved",
};
const STRUCTURAL_DISPLAY_KEY: Record<StructuralStatus, string> = {
  pass: "structuralPass",
  "needs-review": "structuralNeedsReview",
  problem: "structuralProblem",
};

export default function ReviewDashboard() {
  const { t, tf, lang } = useLang();
  // Stage 1 P2 (B07) — hydration safety. This page is prerendered, so
  // the first client render must match the server HTML exactly. Two
  // things broke that: (1) loadReviews() returns {} on the server but
  // the stored decisions on the client, so any stored decision changed
  // the counts/statuses between server and client render; (2) the
  // attribution timestamp used toLocaleString(), which renders in the
  // server's timezone (UTC) but the browser's timezone locally. Both
  // are now mount-gated: the first render uses the bank data only, and
  // local decisions + the local-time timestamp appear after mount.
  const [reviews, setReviews] = useState<Record<string, ReviewRecord>>({});
  const [mounted, setMounted] = useState(false);
  // Step 3b-audit2 (F12) — durable flags, loaded after mount (B07:
  // storage reads in initializers would mismatch the server HTML).
  const [flags, setFlags] = useState<DurableFlag[]>([]);
  // Lazy banks: /review genuinely needs every bank (pools + counts), so
  // all chunks load once here. Content renders only after load (the
  // first render matches the server HTML: loading state on both).
  const [allQuestions, setAllQuestions] = useState<Question[] | null>(null);
  const [bankError, setBankError] = useState<"offline" | "error" | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  useEffect(() => {
    let live = true;
    setAllQuestions(null);
    setBankError(null);
    loadAllQuestions().then(
      (qs) => {
        if (live) setAllQuestions(qs);
      },
      () => {
        if (live)
          setBankError(
            typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error",
          );
      },
    );
    return () => {
      live = false;
    };
  }, [retryNonce]);
  const byId = useMemo(() => new Map((allQuestions ?? []).map((q) => [q.id, q])), [allQuestions]);
  useEffect(() => {
    setReviews(loadReviews());
    setFlags(loadFlags());
    setMounted(true);
  }, []);
  const [mockFilter, setMockFilter] = useState("zam1+zam2");
  // UI/UX2 M05 — filters generated from VISIBLE_MOCKS (see the
  // MOCK_FILTER_LABEL_KEY note above): combined pool first, then one
  // entry per visible mock, then "all".
  const mockFilters = useMemo(
    () => [
      { value: "zam1+zam2", label: t("mockFilterZam12") },
      ...VISIBLE_MOCKS.map((m) => ({
        value: m.id,
        label: MOCK_FILTER_LABEL_KEY[m.id]
          ? t(MOCK_FILTER_LABEL_KEY[m.id])
          : resolveMockView(m, lang).title,
      })),
      { value: "all", label: t("mockFilterAll") },
    ],
    [t, lang],
  );
  const [postFilter, setPostFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [structuralFilter, setStructuralFilter] = useState("all");
  const [visible, setVisible] = useState(25);

  const overrides: Record<string, string> = useMemo(() => {
    const o: Record<string, string> = {};
    for (const [qid, r] of Object.entries(reviews)) o[qid] = r.reviewStatus;
    return o;
  }, [reviews]);

  const pool = useMemo(
    () => mockPool(mockFilter, allQuestions ?? [], byId),
    [mockFilter, allQuestions, byId],
  );
  const filtered = useMemo(() => {
    return pool.filter((q) => {
      if (postFilter !== "all" && !q.post.includes(postFilter)) return false;
      if (statusFilter !== "all" && effectiveReviewStatus(q, overrides) !== statusFilter) return false;
      if (structuralFilter !== "all" && structuralOf(q.id).status !== structuralFilter) return false;
      return true;
    });
  }, [pool, postFilter, statusFilter, structuralFilter, overrides]);

  const counts = useMemo(() => {
    const c = { total: pool.length, draft: 0, needsReview: 0, disputed: 0, verified: 0, structuralPass: 0, structuralNeeds: 0, structuralProblem: 0 };
    for (const q of pool) {
      const s = effectiveReviewStatus(q, overrides);
      if (s === "draft") c.draft++;
      else if (s === "needs-review") c.needsReview++;
      else if (s === "disputed") c.disputed++;
      else c.verified++; // owner-reviewed + approved
      const st = structuralOf(q.id).status;
      if (st === "pass") c.structuralPass++;
      else if (st === "needs-review") c.structuralNeeds++;
      else c.structuralProblem++;
    }
    return c;
  }, [pool, overrides]);

  const zamProgress = useMemo(() => {
    const ids = [...(ZAM_FIXED.zam1 ?? []), ...(ZAM_FIXED.zam2 ?? [])];
    const verified = ids.filter((id) => {
      const q = byId.get(id);
      return q && (effectiveReviewStatus(q, overrides) === "owner-reviewed" || effectiveReviewStatus(q, overrides) === "approved");
    }).length;
    return { verified, total: ids.length };
  }, [overrides, byId]);

  function act(qid: string, status: ReviewStatus) {
    setReviews(setReview(qid, status));
  }

  // Step 3b-audit2 (F12) — flag removal refreshes from storage so the
  // list always shows what is actually stored.
  function unflag(qid: string) {
    removeFlag(qid);
    setFlags(loadFlags());
  }
  function unflagAll() {
    clearFlags();
    setFlags([]);
  }

  const shown = filtered.slice(0, visible);

  if (bankError !== null) {
    return (
      <div>
        <Eyebrow>{t("review")}</Eyebrow>
        <h1 className="arch-display tw:mt-1">{t("reviewTitle")}</h1>
        <div className="arch-note arch-note-error" role="alert">
          <p>{t(bankError === "offline" ? "bankLoadFailedOffline" : "bankLoadFailed")}</p>
          <button className="arch-btn-quiet" onClick={() => setRetryNonce((n) => n + 1)}>
            {t("retryButton")}
          </button>
        </div>
      </div>
    );
  }
  if (allQuestions === null) {
    return (
      <div>
        <Eyebrow>{t("review")}</Eyebrow>
        <h1 className="arch-display tw:mt-1">{t("reviewTitle")}</h1>
        {/* Skeleton loading, status text retained. */}
        <div role="status">
          <p className="muted">{t("loading")}</p>
          {[0, 1, 2].map((i) => (
            <div className="arch-card-static tw:my-3" key={i} aria-hidden="true">
              <Skeleton className="tw:h-6 tw:w-2/3" />
              <Skeleton className="tw:mt-3 tw:h-4 tw:w-full" />
              <Skeleton className="tw:mt-2 tw:h-4 tw:w-1/2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <Eyebrow>{t("review")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("reviewTitle")}</h1>
      {/* Owner-verification instruction: quiet note, wording verbatim.
          Nothing here marks anything verified — only the owner's own
          actions below do. */}
      <div className="arch-note">
        <b>{t("reviewAlertTitle")}</b> {t("reviewAlertBody1")} <b>{t("draftWord")}</b>{" "}
        {t("reviewAlertBody2")}
      </div>
      {/* Calm work-queue progress: arch-mini gauge + the exact
          "verified / total" caption and counts line, verbatim. */}
      <div className="arch-card-static tw:my-3 tw:flex tw:flex-wrap tw:items-center tw:gap-6">
        <ArchGauge
          size={132}
          value={zamProgress.total > 0 ? zamProgress.verified / zamProgress.total : 0}
          label={t("zamProgressLabel")}
          caption={t("verifiedWord")}
        />
        <div className="tw:min-w-[220px] tw:flex-1">
          <p className="arch-heading">
            {t("zamProgressLabel")}{" "}
            {/* Progress fraction isolated LTR. */}
            <span dir="ltr" className="arch-num">
              {zamProgress.verified} / {zamProgress.total}
            </span>{" "}
            {t("verifiedWord")}
            {zamProgress.verified === 0 ? ` — ${t("zamProgressNone")}` : ` — ${t("zamProgressSome")}`}
          </p>
          <p className="muted arch-num tw:mt-2">
            {/* LIVE DEFECT (b) ROOT CAUSE (fixed earlier): the template
                uses {sneeds} (lowercase); replaceVars() is
                case-sensitive, so the call must match exactly. */}
            {tf("countsLine", {
              total: counts.total,
              draft: counts.draft,
              needs: counts.needsReview,
              disputed: counts.disputed,
              verified: counts.verified,
              pass: counts.structuralPass,
              sneeds: counts.structuralNeeds,
              prob: counts.structuralProblem,
            })}
          </p>
        </div>
      </div>
      {/* Step 3b-audit2 (F12) — durable flags. Mount-gated: the list
          comes from localStorage, so it renders only after mount to
          keep the first render identical to the server HTML. */}
      {mounted && (
        <div className="arch-card-static tw:my-3">
          <h2 className="arch-heading">{t("flagsHeading")}</h2>
          <p className="muted">{t("flagsIntro")}</p>
          {flags.length === 0 ? (
            <div className="arch-empty tw:my-3">
              <p>{t("flagsEmpty")}</p>
            </div>
          ) : (
            <>
              <ul className="arch-list">
                {flags.map((f) => {
                  const q = byId.get(f.qid);
                  return (
                    <li key={f.qid} className="tw:border-b tw:border-[var(--line2)] tw:py-3">
                      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
                        <div className="tw:min-w-[220px] tw:flex-1">
                          <p>
                            <b>
                              <span dir="ltr">{f.qid}</span>
                            </b>{" "}
                            {q && <span dir="auto">{q.question}</span>}
                          </p>
                          {/* Subject/topic as quiet meta text, not badges. */}
                          <p className="muted tw:mt-1">
                            {q && (
                              <>
                                <span dir="ltr">{q.subject}</span> · <span dir="ltr">{q.topic}</span> ·{" "}
                              </>
                            )}
                            {f.source === "mock" ? t("flagsFromMock") : t("flagsFromPractice")} ·{" "}
                            <span dir="auto">{f.title}</span> ·{" "}
                            {tf("flagsFlaggedOn", { date: formatAppDateTime(new Date(f.flaggedAt), lang) })}
                          </p>
                        </div>
                        <button className="arch-btn-quiet" onClick={() => unflag(f.qid)}>
                          {t("flagsRemove")}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <button className="arch-btn-quiet tw:mt-3" onClick={unflagAll}>
                {t("flagsClearAll")}
              </button>
            </>
          )}
        </div>
      )}
      {/* Filter bar: quiet arch card. */}
      <div className="arch-card-static tw:my-3 tw:flex tw:flex-wrap tw:gap-3">
        <label>
          {t("mockFilterLabel")}{" "}
          <select className="tw:min-h-11 tw:rounded-xl" aria-label={t("mockFilterLabel")} value={mockFilter} onChange={(e) => { setMockFilter(e.target.value); setVisible(25); }}>
            {mockFilters.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
        </label>
        <label>
          {t("postFilterLabel")}{" "}
          <select className="tw:min-h-11 tw:rounded-xl" aria-label={t("postFilterLabel")} value={postFilter} onChange={(e) => { setPostFilter(e.target.value); setVisible(25); }}>
            <option value="all">{t("allPosts")}</option>
            <option value="tt">{t("postTTFirst")}</option>
            <option value="qari">{t("postQariFirst")}</option>
          </select>
        </label>
        <label>
          {t("statusFilterLabel")}{" "}
          <select className="tw:min-h-11 tw:rounded-xl" aria-label={t("statusFilterLabel")} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setVisible(25); }}>
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>{t(f.labelKey)}</option>
            ))}
          </select>
        </label>
        <label>
          {t("structuralFilterLabel")}{" "}
          <select className="tw:min-h-11 tw:rounded-xl" aria-label={t("structuralFilterLabel")} value={structuralFilter} onChange={(e) => { setStructuralFilter(e.target.value); setVisible(25); }}>
            <option value="all">{t("allWord")}</option>
            <option value="pass">{t("passWord")}</option>
            <option value="needs-review">{t("statusNeedsReview")}</option>
            <option value="problem">{t("problemWord")}</option>
          </select>
        </label>
      </div>
      <p className="muted arch-num tw:mt-4">
        {t("showingWord")}{" "}
        {tf("ofCount", { a: lri(String(shown.length)), b: lri(String(filtered.length)) })}{" "}
        {t("showingRest")}
      </p>
      {shown.length === 0 && (
        <div className="arch-empty tw:my-3">
          <p>{t("noItemsMatch")}</p>
        </div>
      )}
      {shown.map((q) => {
        const status = effectiveReviewStatus(q, overrides);
        const st = structuralOf(q.id);
        // Step 3b-audit2 (F02) — English mode shows the faithful
        // English explanation; untranslated Roman Urdu text carries
        // the honest pending label.
        const expl = displayExplanation(q, lang);
        // Stage 1 P1 Tier 1 — attribution falls back to the bank JSON's
        // reviewedBy/reviewedAt when no local decision exists (the 15
        // owner-verified items live in the bank since the P1T0 deploy;
        // reading only the localStorage map rendered them "unreviewed").
        const { by, at } = reviewAttribution(q, reviews[q.id]);
        return (
          <div className="arch-card-static tw:my-3" key={q.id}>
            <p className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-2">
              <span dir="ltr" className="arch-chip">
                {q.id}
              </span>
              <span dir="auto" className="arch-heading tw:min-w-[200px] tw:flex-1">{q.question}</span>
            </p>
            {/* Subject/topic as quiet meta; provenance is the one
                badge on the card. */}
            <p className="muted tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1">
              <span dir="ltr">{q.subject}</span> · <span dir="ltr">{q.topic}</span>
              {/* Provenance badge (renders only when the item carries
                  a sourceKind). */}
              <ProvenanceBadge source={q.source} sourceKind={q.sourceKind} syllabusClause={q.syllabusClause} />
            </p>
            <ul className="arch-list tw:mt-2">
              {q.options.map((o, i) => (
                <li key={i} className="arch-row">
                  <span aria-hidden="true">{i === q.correctIndex ? "✅" : "·"}</span>
                  <span dir="auto" className="tw:min-w-0">{o}</span>
                </li>
              ))}
            </ul>
            <p className="muted tw:mt-3">
              <span dir="auto">{expl.text}</span>
              {expl.pendingEnglish && (
                <>
                  {" "}
                  <span className="badge grey">{t("explanationPendingLabel")}</span>
                </>
              )}
            </p>
            <p className="muted">
              {t("statusWord")}: <b>{t(STATUS_DISPLAY_KEY[status])}</b>
              {/* The timestamp renders only after mount:
                  toLocaleString() is timezone-dependent, so rendering
                  it during SSR/hydration mismatched. Before mount,
                  only the reviewer name shows (identical on server
                  and client). */}
              {by && at ? (
                mounted ? (
                  <>
                    {" · "}
                    {t("byWord")} <span dir="ltr">{by}</span> ·{" "}
                    <span dir="auto">{formatAppDateTime(new Date(at), lang)}</span>
                  </>
                ) : (
                  <>
                    {" · "}
                    {t("byWord")} <span dir="ltr">{by}</span>
                  </>
                )
              ) : (
                <> · {t("unreviewedWord")}</>
              )}
              {" · "}
              {t("structuralWord")}: <b>{t(STRUCTURAL_DISPLAY_KEY[st.status])}</b>
              {st.issues.length > 0 ? (
                <>
                  {" — "}
                  <span dir="auto">{st.issues.join("; ")}</span>
                </>
              ) : (
                ""
              )}
            </p>
            {/* Review actions preserved exactly: verify / approve
                (only when owner-reviewed) / needs-review / disputed /
                reset to draft. */}
            <div className="tw:flex tw:flex-wrap tw:gap-2">
              <button className="arch-btn-primary" onClick={() => act(q.id, "owner-reviewed")}>
                {t("verifyAction")}
              </button>
              {status === "owner-reviewed" && (
                <button className="arch-btn-primary" onClick={() => act(q.id, "approved")}>
                  {t("approveAction")}
                </button>
              )}
              <button className="arch-btn-quiet" onClick={() => act(q.id, "needs-review")}>
                {t("needsReviewAction")}
              </button>
              <button className="arch-btn-quiet" onClick={() => act(q.id, "disputed")}>
                {t("disputedAction")}
              </button>
              <button className="arch-btn-quiet" onClick={() => act(q.id, "draft")}>
                {t("resetDraftAction")}
              </button>
            </div>
          </div>
        );
      })}
      {visible < filtered.length && (
        <button className="arch-btn-quiet" onClick={() => setVisible((v) => v + 25)}>
          {t("showMore")}{" "}
          <span dir="ltr">{tf("leftCount", { left: filtered.length - visible })}</span>
        </button>
      )}
    </div>
  );
}
