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
import { Eyebrow } from "@/components/Arch";
import { ChevronRight } from "lucide-react";

export default function Tracks() {
  const { t, tf } = useLang();
  return (
    <div>
      <Eyebrow>{t("brandTagline")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("tracks")}</h1>
      {/* Pattern banner: quiet note, wording verbatim. */}
      <div className="arch-note arch-note-warning">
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
      {/* UI/UX5 v2 — track list rows (hairlines, no boxed cards):
          name + BPS chip, pattern as quiet meta, confidence badge +
          mock count. At most two quiet badges per row. Stagger
          capped at 8. */}
      <ul className="arch-list">
        {VISIBLE_TRACKS.map((tr, i) => {
          const mocks = VISIBLE_MOCKS.filter((m) => m.track === tr.id);
          return (
            <FadeIn key={tr.id} delay={i < 8 ? i * 0.04 : 0}>
              <li className="tw:border-b tw:border-[var(--line2)] tw:py-4">
                <div className="tw:flex tw:items-start tw:justify-between tw:gap-3">
                  <div className="tw:min-w-0 tw:flex-1">
                    <h2 className="arch-heading tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                      <Link href={`/tracks/${tr.id}`} className="tw:inline-flex tw:min-h-11 tw:items-center">
                        <span dir="auto">{tr.name}</span>
                      </Link>
                      <span dir="ltr" className="arch-chip arch-chip-selected">
                        {tr.bps}
                      </span>
                    </h2>
                    <p className="muted tw:mt-1">
                      <span dir="auto">{tr.pattern}</span>
                    </p>
                    <p className="tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1">
                      {/* Step 2a — the conf string is shown verbatim,
                          but the tone is semantic: source-confirmed
                          (official) only when a named official source
                          is cited; partial when part is NOT VERIFIED;
                          unknown for JOB-SITE-only. */}
                      <TrackConfidenceBadge conf={tr.conf} />
                      {mocks.length > 0 && (
                        <span className="muted arch-num">· {tf("mocksCount", { n: mocks.length })}</span>
                      )}
                    </p>
                  </div>
                  <ChevronRight aria-hidden="true" className="shell-flip-rtl tw:mt-3 tw:size-[18px] tw:shrink-0 tw:text-[var(--muted)]" />
                </div>
              </li>
            </FadeIn>
          );
        })}
      </ul>
    </div>
  );
}
