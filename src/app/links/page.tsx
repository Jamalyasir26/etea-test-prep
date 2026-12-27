// Official Links — link out only. No textbook or past-paper PDFs hosted.
// Localization Pass 1 — converted to a client component so the UI
// strings can go through i18n.tsx (first render is English on server
// and client, then the stored language applies after mount — no new
// hydration risk). Link names/notes stay English (content) and are
// bidi-isolated.
"use client";

import { ExternalLink } from "lucide-react";
import { OFFICIAL_LINKS } from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { FadeIn } from "@/components/motion";
import { Eyebrow } from "@/components/Arch";

export default function Links() {
  const { t } = useLang();
  return (
    <div>
      <Eyebrow>{t("brandTagline")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("links")}</h1>
      <p className="muted tw:mt-2">{t("linksIntro")}</p>
      {/* UI/UX5 v2 — one list-row language: the whole row is the
          external link (44px+ target), name + note, external icon.
          Stagger capped at 8. Link names/notes stay English content
          and are bidi-isolated. */}
      <ul className="arch-list tw:mt-2">
        {OFFICIAL_LINKS.map(([name, url, note], i) => (
          <FadeIn key={url} delay={i < 8 ? i * 0.04 : 0}>
            <li>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="arch-row tw:min-h-16"
              >
                <span className="tw:min-w-0 tw:flex-1">
                  <span dir="ltr" className="arch-heading tw:block tw:break-words">{name}</span>
                  <span dir="auto" className="muted tw:mt-0.5 tw:block">{note}</span>
                </span>
                <ExternalLink size={18} aria-hidden="true" className="tw:shrink-0 tw:text-[var(--muted)]" />
              </a>
            </li>
          </FadeIn>
        ))}
      </ul>
    </div>
  );
}
