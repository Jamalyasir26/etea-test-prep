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

export default function Links() {
  const { t } = useLang();
  return (
    <div>
      <h1>{t("links")}</h1>
      <p className="muted">{t("linksIntro")}</p>
      {OFFICIAL_LINKS.map(([name, url, note], i) => (
        /* UI/UX4 3.7 — cards lift; stagger capped at 8 (A2). The
           external-link icon is decorative (aria-hidden) and replaces
           the old ↗ text glyph, so the accessible name is the link
           name itself, unchanged in meaning. h3->h2 (8). */
        <FadeIn key={url} delay={i < 8 ? i * 0.04 : 0}>
          <div className="card p4-card">
            <h2 className="p4-h3">
              <a dir="ltr" href={url} target="_blank" rel="noreferrer" className="tw:inline-flex tw:min-h-11 tw:min-w-0 tw:items-center tw:gap-2">
                <span className="tw:min-w-0 tw:break-words">{name}</span>
                <ExternalLink size={16} aria-hidden="true" className="tw:shrink-0" />
              </a>
            </h2>
            <p className="muted">
              <span dir="auto">{note}</span>
            </p>
          </div>
        </FadeIn>
      ))}
    </div>
  );
}
