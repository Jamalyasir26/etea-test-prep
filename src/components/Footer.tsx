// Site footer — UI/UX5 v2: one quiet line (arch mark + wordmark)
// plus a disclosure holding the three honesty paragraphs
// (footerP1/P2/P3) verbatim. The wording is never shortened or
// deleted; it moves behind the disclosure only.
"use client";

import { useLang } from "@/lib/i18n";
import { ArchMark } from "./Arch";

export default function Footer() {
  const { t } = useLang();
  return (
    <footer className="tw:mx-auto tw:w-full tw:max-w-[1080px] tw:px-5 tw:pb-6 tw:md:px-10">
      <div className="tw:flex tw:min-h-11 tw:items-center tw:gap-2 tw:border-t tw:border-[var(--line2)] tw:pt-4">
        <ArchMark size={17} className="tw:flex-none tw:text-[var(--muted)]" />
        <span dir="ltr" className="tw:text-[13px] tw:font-semibold tw:text-[var(--muted)]">
          ETEA Prep
        </span>
      </div>
      <details className="arch-disclosure">
        <summary>{t("footerAbout")}</summary>
        <div className="tw:text-[13px] tw:leading-[18px] tw:text-[var(--muted)]">
          <p>{t("footerP1")}</p>
          <p>{t("footerP2")}</p>
          <p>{t("footerP3")}</p>
        </div>
      </details>
    </footer>
  );
}
