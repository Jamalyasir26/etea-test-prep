// Practice from Past-Paper Topics — original + reworded.
// NO past-paper documents, PDFs or verbatim questions are hosted here.
"use client";

import { useEffect, useState } from "react";
import type { Question } from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { loadBank } from "@/lib/banks";
import QuizRunner from "@/components/QuizRunner";
import { Skeleton } from "@/components/ui/skeleton";
import { Eyebrow } from "@/components/Arch";

export default function Topics() {
  const { t, tf } = useLang();
  // Lazy banks: both past-paper chunks load on demand; the QuizRunners
  // mount only once their banks arrive (an empty question list must
  // never create a session fingerprint for these scopes). A failed
  // load shows a failure state with retry instead of a blank page.
  const [original, setOriginal] = useState<Question[] | null>(null);
  const [reworded, setReworded] = useState<Question[] | null>(null);
  const [bankError, setBankError] = useState<"offline" | "error" | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  useEffect(() => {
    let live = true;
    setOriginal(null);
    setReworded(null);
    setBankError(null);
    const onFail = () => {
      if (live)
        setBankError(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error");
    };
    loadBank("pastpapers").then(
      (b) => {
        if (live) setOriginal(b);
      },
      onFail,
    );
    loadBank("pastpapers_reworded").then(
      (b) => {
        if (live) setReworded(b);
      },
      onFail,
    );
    return () => {
      live = false;
    };
  }, [retryNonce]);
  if (bankError !== null) {
    return (
      <div>
        <Eyebrow>{t("topics")}</Eyebrow>
        <h1 className="arch-display tw:mt-1">{t("topicsTitle")}</h1>
        <div className="arch-note arch-note-error" role="alert">
          <p>{t(bankError === "offline" ? "bankLoadFailedOffline" : "bankLoadFailed")}</p>
          <button className="arch-btn-quiet" onClick={() => setRetryNonce((n) => n + 1)}>
            {t("retryButton")}
          </button>
        </div>
      </div>
    );
  }
  if (original === null || reworded === null) {
    return (
      <div>
        <Eyebrow>{t("topics")}</Eyebrow>
        <h1 className="arch-display tw:mt-1">{t("topicsTitle")}</h1>
        {/* Skeleton loading; the status text still announces
            (skeletons are aria-hidden). */}
        <div role="status">
          <p className="muted">{t("loading")}</p>
          {[0, 1].map((i) => (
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
      <Eyebrow>{t("topics")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("topicsTitle")}</h1>
      {/* Provenance: quiet note + list rows, wording verbatim. */}
      <div className="arch-note arch-note-warning">
        <b>{t("topicsAlertBold")}</b> {t("topicsAlertRest")}
      </div>
      <ul className="arch-list">
        <li dir="auto" className="arch-row">{t("topicsLi1")}</li>
        <li dir="auto" className="arch-row">{t("topicsLi2")}</li>
      </ul>
      <h2 className="arch-title arch-num tw:mb-3 tw:mt-10">{tf("topicsOrigHeading", { n: original.length })}</h2>
      {/* Stable language-independent session scopes: without an
          explicit sessionScope the scope defaults to `quiz:<title>`
          where the title is TRANSLATED, so sessions saved in one
          language were invisible in another. The `subject` labels
          stay as-is — they are hardcoded English, already stable
          across languages, and feed the session fingerprint and
          attempt records. */}
      <QuizRunner
        title={t("topicsOrigTitle")}
        questions={original}
        mode="practice"
        subject="Past-Paper Topics"
        sessionScope="topics:pastpapers"
      />
      <h2 className="arch-title arch-num tw:mb-3 tw:mt-10">{tf("topicsRewordHeading", { n: reworded.length })}</h2>
      <QuizRunner
        title={t("topicsRewordTitle")}
        questions={reworded}
        mode="practice"
        subject="Past-Paper Topics (Reworded)"
        sessionScope="topics:reworded"
      />
    </div>
  );
}
