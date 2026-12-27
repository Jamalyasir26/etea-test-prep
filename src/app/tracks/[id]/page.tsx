// Track detail — /tracks/[id]
// Localization Pass 1 — converted to a client component (useParams
// instead of the async params prop) so the UI strings can go through
// i18n.tsx. Track content stays English (see LOCALIZATION-PLAN.md)
// and is bidi-isolated.
"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { resolveMockView, VISIBLE_MOCKS, VISIBLE_TRACKS } from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { TrackConfidenceBadge } from "@/components/StatusBadges";
import { Eyebrow } from "@/components/Arch";

export default function TrackDetail() {
  const { lang, t, tf } = useLang();
  const params = useParams();
  const id = String(params.id ?? "");
  // Step 3a — hidden tracks resolve to the not-found screen below
  // (same behaviour as an unknown id): they are hidden everywhere
  // users browse, including direct navigation.
  const tr = VISIBLE_TRACKS.find((t) => t.id === id);
  if (!tr) {
    return (
      <div>
        <Eyebrow>{t("tracks")}</Eyebrow>
        <h1 className="arch-display tw:mt-1">{t("trackNotFound")}</h1>
        <p>
          <Link href="/tracks" className="tw:inline-flex tw:min-h-11 tw:items-center">
            {t("backToTracks")}
          </Link>
        </p>
      </div>
    );
  }
  const mocks = VISIBLE_MOCKS.filter((m) => m.track === tr.id);
  return (
    <div>
      {/* UI/UX5 v2 — eyebrow + title head, composition meta rows,
          eligibility, and the pattern wording verbatim behind an
          "About this pattern" disclosure. No information removed:
          the old hero subtitle duplicated the pattern text. */}
      <Eyebrow>{t("tracks")}</Eyebrow>
      <h1 className="arch-display tw:mt-1 tw:flex tw:flex-wrap tw:items-center tw:gap-3">
        <span dir="auto">{tr.name}</span>
        <span dir="ltr" className="arch-chip arch-chip-selected">
          {tr.bps}
        </span>
      </h1>
      <ul className="arch-list tw:mt-3">
        <li className="arch-row tw:flex-wrap">
          {/* Step 2a — semantic confidence badge (see tracks list). */}
          <TrackConfidenceBadge conf={tr.conf} />
          {mocks.length > 0 && (
            <span className="muted arch-num">· {tf("mocksCount", { n: mocks.length })}</span>
          )}
        </li>
      </ul>
      <section className="tw:mt-6">
        <h2 className="arch-heading">{t("eligibilityHeading")}</h2>
        <p dir="auto" className="arch-body tw:mt-2">{tr.elig}</p>
        {tr.id === "zamungkor" && (
          <p>
            <Link href="/zamungkor" className="tw:inline-flex tw:min-h-11 tw:items-center">{t("zamSectionOpenLink")}</Link>
          </p>
        )}
      </section>
      <details className="arch-disclosure tw:mt-4">
        <summary>{t("aboutThisPattern")}</summary>
        <h2 className="arch-heading">{t("patternHeading")}</h2>
        <p dir="auto" className="arch-body tw:mt-2">{tr.pattern}</p>
      </details>
      <h2 className="arch-title tw:mb-2 tw:mt-10">{t("mocksForTrack")}</h2>
      {mocks.length === 0 ? (
        <div className="arch-empty tw:my-3">
          <p>{t("noMockYet")}</p>
        </div>
      ) : (
        <ul className="arch-list">
          {mocks.map((m) => {
            // Phase 2 — mock title/note resolve into the chosen
            // language (item-level fallback); track content itself
            // stays English (later phase).
            const view = resolveMockView(m, lang);
            return (
              <li key={m.id} className="tw:border-b tw:border-[var(--line2)] tw:py-4">
                <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
                  <div className="tw:min-w-[220px] tw:flex-1">
                    <h3 className="arch-heading tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                      <span dir="auto">{view.title}</span>
                      {view.translated && (
                        <span
                          dir="ltr"
                          className="badge grey"
                          title={t("autoTranslatedBadgeAria")}
                          aria-label={t("autoTranslatedBadgeAria")}
                        >
                          [Auto-Translated]
                        </span>
                      )}
                    </h3>
                    {/* Composition meta as quiet tabular text, not
                        badges. */}
                    <p dir="ltr" className="muted arch-num tw:mt-1">
                      {tf("questionsShort", { n: m.total })} · {tf("minsLabel", { mins: m.minutes })}
                    </p>
                    <p className="muted tw:mt-1">
                      <span dir="auto">{view.note}</span>
                    </p>
                  </div>
                  <Link className="arch-btn-primary" href={`/mock/${m.id}`}>
                    {t("startMock")}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p>
        <Link href="/tracks" className="tw:inline-flex tw:min-h-11 tw:items-center">
          {t("allTracksLink")}
        </Link>
      </p>
    </div>
  );
}
