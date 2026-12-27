// Post Tracks — 12 visible teaching tracks (7 hidden — see the
// Step 3a visibility list in src/lib/data.ts; hidden data stays in
// content.json and can be shown again with a one-line change).
// Localization Pass 1 — converted to a client component so the UI
// strings can go through i18n.tsx (first render is English on server
// and client, then the stored language applies after mount — no new
// hydration risk). Track names/patterns/confidence stay English
// (content — see LOCALIZATION-PLAN.md) and are bidi-isolated.
"use client";

import Link from "next/link";
import { VISIBLE_MOCKS, PATTERN_BANNER, VISIBLE_TRACKS } from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { TrackConfidenceBadge } from "@/components/StatusBadges";
import { FadeIn } from "@/components/motion";

export default function Tracks() {
  const { t, tf } = useLang();
  return (
    <div>
      <h1>{t("tracks")}</h1>
      <div className="alert">
        <b>
          <span dir="ltr">{PATTERN_BANNER}</span>
        </b>
      </div>
      {/* Step 3a — the teaching-only scope is stated plainly, with a
          link to the vacancy coverage ledger on the Vacancies page. */}
      <p className="muted">{t("teachingOnlyNote")}</p>
      <p>
        <Link href="/vacancies#ledger" className="tw:inline-flex tw:min-h-11 tw:items-center">
          {t("tracksLedgerLink")}
        </Link>
      </p>
      {VISIBLE_TRACKS.map((tr, i) => {
        const mocks = VISIBLE_MOCKS.filter((m) => m.track === tr.id);
        return (
          /* UI/UX4 3.7 — track cards lift, stagger capped at 8 (A2);
             BPS badge stays teal, confidence badge untouched. */
          <FadeIn key={tr.id} delay={i < 8 ? i * 0.04 : 0}>
          <div className="card p4-card">
            <h2 className="p4-h2">
              <Link href={`/tracks/${tr.id}`}>
                <span dir="auto">{tr.name}</span>
              </Link>{" "}
              <span dir="ltr" className="badge teal">
                {tr.bps}
              </span>
            </h2>
            <p className="muted">
              <span dir="auto">{tr.pattern}</span>
            </p>
            <p>
              {/* Step 2a — the conf string is shown verbatim, but the
                  tone is semantic: source-confirmed (official) only
                  when a named official source is cited; partial when
                  part is NOT VERIFIED; unknown for JOB-SITE-only.
                  The old green/red merge is gone. */}
              <TrackConfidenceBadge conf={tr.conf} />
              {mocks.length > 0 && (
                <span className="muted p4-num"> · {tf("mocksCount", { n: mocks.length })}</span>
              )}
            </p>
          </div>
          </FadeIn>
        );
      })}
    </div>
  );
}
