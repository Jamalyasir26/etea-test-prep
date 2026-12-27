// Site footer — client component so the disclaimer paragraphs follow
// the site language (Localization Pass 1). The text is UI chrome
// (translated via i18n.tsx); the footer renders identically on server
// and first client render (English default), then follows the stored
// language after mount — the same pattern as every other client page.
//
// UI/UX Program 4 (DESIGN.md §3.1): gradient hairline + caption type.
// The .container geometry and the three text keys are unchanged; the
// hairline is decorative (aria-hidden) and its gradient direction is
// not semantic, so it does not flip in RTL.
"use client";

import { useLang } from "@/lib/i18n";

export default function Footer() {
  const { t } = useLang();
  return (
    <footer className="container tw:text-sm tw:text-muted-foreground">
      <div
        aria-hidden="true"
        className="tw:mb-4 tw:h-px tw:bg-[linear-gradient(90deg,transparent,var(--p4-violet-600),var(--teal),transparent)]"
      />
      <p>{t("footerP1")}</p>
      <p>{t("footerP2")}</p>
      <p>{t("footerP3")}</p>
    </footer>
  );
}
