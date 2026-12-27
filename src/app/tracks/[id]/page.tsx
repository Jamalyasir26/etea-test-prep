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
        <h1>{t("trackNotFound")}</h1>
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
      {/* UI/UX4 3.7 — hero-lite header (name + BPS + pattern as the
          subtitle); the full eligibility/pattern card below is
          unchanged, so no information moves or disappears. */}
      <div className="p4-hero" style={{ marginBottom: 12 }}>
        <div className="p4-hero-orb p4-hero-orb-violet" aria-hidden="true" />
        <h1 className="p4-h1" style={{ marginTop: 0 }}>
          <span dir="auto">{tr.name}</span>{" "}
          <span dir="ltr" className="badge teal">
            {tr.bps}
          </span>
        </h1>
        <p dir="auto" style={{ color: "var(--p4-on-gradient-2)", marginBottom: 0 }}>
          {tr.pattern}
        </p>
      </div>
      <div className="card p4-card-static">
        <h2 className="p4-h3">{t("eligibilityHeading")}</h2>
        <p dir="auto">{tr.elig}</p>
        <h2 className="p4-h3">{t("patternHeading")}</h2>
        <p dir="auto">{tr.pattern}</p>
        {tr.id === "zamungkor" && (
          <p>
            <Link href="/zamungkor">{t("zamSectionOpenLink")}</Link>
          </p>
        )}
        <p>
          {/* Step 2a — semantic confidence badge (see tracks list). */}
          <TrackConfidenceBadge conf={tr.conf} />
        </p>
      </div>
      <h2 className="p4-h2">{t("mocksForTrack")}</h2>
      {mocks.length === 0 ? (
        <div className="p4-empty">
          <p>{t("noMockYet")}</p>
        </div>
      ) : (
        mocks.map((m) => {
          // Phase 2 — mock title/note resolve into the chosen
          // language (item-level fallback); track content itself
          // stays English (later phase).
          const view = resolveMockView(m, lang);
          return (
          <div className="card p4-card" key={m.id}>
            <h3>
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
              <span dir="ltr" className="badge teal">
                {tf("questionsShort", { n: m.total })}
              </span>{" "}
              <span dir="ltr" className="badge grey">
                {tf("minsLabel", { mins: m.minutes })}
              </span>
            </h3>
            <p className="muted">
              <span dir="auto">{view.note}</span>
            </p>
            <Link className="btn p4-btn-primary" href={`/mock/${m.id}`}>
              {t("startMock")}
            </Link>
          </div>
          );
        })
      )}
      <p>
        <Link href="/tracks" className="tw:inline-flex tw:min-h-11 tw:items-center">
          {t("allTracksLink")}
        </Link>
      </p>
    </div>
  );
}
