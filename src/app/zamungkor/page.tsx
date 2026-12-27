// ZamungKor section — current vs previous preparation, kept separate.
// Current half: the official ETEA Project 891 mocks (zam4/zam5).
// Previous half: the untouched proxy mocks (zam1/zam2/zam3).
// Mock cards render from data (VISIBLE_MOCKS, in the fixed id order
// below) — no titles, totals or minutes are hardcoded here.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { VISIBLE_MOCKS, mockLabels, mockLabelsSync, resolveMockView, type MockLabels } from "@/lib/data";
import { lri, useLang } from "@/lib/i18n";
import { loadReviews, type ReviewRecord } from "@/lib/tracking";
import { StatusBadge } from "@/components/StatusBadges";
import { Eyebrow } from "@/components/Arch";

const ZAMUNGKOR_SYLLABUS_URL =
  "https://etea.online/advertisement/course_content/891_7f36d7dbbeb4261f575eea5659ff5f4f.png";

const CURRENT_IDS = ["zam4", "zam5"];
const PREVIOUS_IDS = ["zam1", "zam2", "zam3"];

export default function ZamungkorSection() {
  const { lang, t, tf } = useLang();
  // Trusted counts load async after mount (same B07 pattern as the
  // mock list); first paint uses the exact sync fallback (trusted: 0).
  const [reviews, setReviews] = useState<Record<string, ReviewRecord>>({});
  useEffect(() => {
    setReviews(loadReviews());
  }, []);
  const overrides: Record<string, string> = {};
  for (const [qid, r] of Object.entries(reviews)) overrides[qid] = r.reviewStatus;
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

  // Render from data, in the fixed id order — a missing id (not yet
  // in content.json) simply renders nothing for that half.
  const byId = new Map(VISIBLE_MOCKS.map((m) => [m.id, m]));
  const current = CURRENT_IDS.map((id) => byId.get(id)).filter(
    (m): m is NonNullable<typeof m> => Boolean(m),
  );
  const previous = PREVIOUS_IDS.map((id) => byId.get(id)).filter(
    (m): m is NonNullable<typeof m> => Boolean(m),
  );

  function mockCard(m: (typeof VISIBLE_MOCKS)[number]) {
    const labels = labelsById[m.id] ?? mockLabelsSync(m);
    const trusted = labels.trusted;
    const view = resolveMockView(m, lang);
    return (
      <li key={m.id} className="tw:border-b tw:border-[var(--line2)] tw:py-5">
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
            {/* Composition meta as quiet tabular text, not badges. */}
            <p dir="ltr" className="muted arch-num tw:mt-1">
              {tf("questionsShort", { n: m.total })} · {tf("minsLabel", { mins: m.minutes })}
            </p>
            {/* At most two quiet status badges: coverage + reviewed
                subset. Wording/tones unchanged. */}
            <p className="tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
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
            </p>
            <p className="muted tw:mt-2">
              <span dir="auto">{view.note}</span>
            </p>
            <p className="muted arch-num tw:mt-1">
              {trusted > 0 ? (
                <>
                  {tf("ofCount", { a: lri(String(trusted)), b: lri(String(m.total)) })}{" "}
                  {t("trustedAvailableRest")}
                </>
              ) : (
                t("noReviewedYet")
              )}
            </p>
          </div>
          <Link className="arch-btn-primary" href={`/mock/${m.id}`}>
            {t("startMock")}
          </Link>
        </div>
      </li>
    );
  }

  return (
    <div>
      {/* UI/UX5 v2 — eyebrow + title head (891 chip is the Project
          891 identifier already carried by zamSectionCurrentBadge),
          current section first, mock list rows. */}
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3">
        <Eyebrow>{t("zamungkor")}</Eyebrow>
        <span dir="ltr" className="arch-chip arch-chip-selected arch-num">
          891
        </span>
      </div>
      <h1 className="arch-display tw:mt-1">{t("zamSectionTitle")}</h1>
      <p className="muted tw:mt-2">{t("zamSectionIntro")}</p>

      <section>
        <h2 className="arch-title tw:mt-10 tw:flex tw:flex-wrap tw:items-center tw:gap-3">
          {t("zamSectionCurrentHeading")}
          <span dir="ltr" className="arch-chip arch-chip-selected">
            {t("zamSectionCurrentBadge")}
          </span>
        </h2>
        {/* Official-syllabus wording verbatim in a disclosure that
            starts OPEN: the "duration/format are the owner's
            decision, NOT stated by ETEA" caveat must stay visible,
            never buried behind a tap. The syllabus link lives here
            with the wording it supports. */}
        <details open className="arch-disclosure tw:mt-3">
          <summary>{t("zamSectionSyllabusLink")}</summary>
          <p className="muted">{t("zamSectionCurrentNote")}</p>
          <p>
            <a
              className="tw:inline-flex tw:min-h-11 tw:items-center"
              href={ZAMUNGKOR_SYLLABUS_URL}
              target="_blank"
              rel="noreferrer"
            >
              {t("zamSectionSyllabusLink")}
            </a>
          </p>
        </details>
        <ul className="arch-list">{current.map((m) => mockCard(m))}</ul>
      </section>

      <section>
        <h2 className="arch-title tw:mt-10 tw:flex tw:flex-wrap tw:items-center tw:gap-3">
          {t("zamSectionPreviousHeading")}
          <span dir="ltr" className="arch-chip">
            {t("zamSectionPreviousBadge")}
          </span>
        </h2>
        {/* Superseded-pattern provenance verbatim behind a disclosure
            (the proxy badge above stays visible). */}
        <details className="arch-disclosure tw:mt-3">
          <summary>{t("zamSectionPreviousBadge")}</summary>
          <p className="muted">{t("zamSectionPreviousNote")}</p>
        </details>
        <ul className="arch-list">{previous.map((m) => mockCard(m))}</ul>
      </section>

      <p className="tw:mt-6 tw:flex tw:flex-wrap tw:items-center tw:gap-x-5">
        <Link className="tw:inline-flex tw:min-h-11 tw:items-center" href="/vacancies#ledger">
          {t("zamSectionViewLedger")}
        </Link>
        <Link className="tw:inline-flex tw:min-h-11 tw:items-center" href="/tracks/zamungkor">
          {t("tracks")}
        </Link>
        <Link className="tw:inline-flex tw:min-h-11 tw:items-center" href="/mock">
          {t("mocks")}
        </Link>
      </p>
    </div>
  );
}
