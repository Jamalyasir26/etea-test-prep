import type { Metadata, Viewport } from "next";
import { Noto_Sans_Arabic } from "next/font/google";
import { LangProvider } from "@/lib/i18n";
import AppShell from "@/components/AppShell";
import TelemetryListener from "@/components/TelemetryListener";
import "./globals.css";

// Localization Pass 1 — fonts (owner's UPDATED decision, 2026-11-12:
// the earlier two-font decision is CANCELLED). The site uses ONLY Noto
// Sans Arabic — headings, body text and UI, in all languages. next/font/google
// downloads the files at BUILD time and serves them from this site's
// own origin (/_next/static), so no runtime request to Google Fonts ever
// happens — required, because the CSP allows font-src 'self' data:
// only. display: swap keeps text readable with system fallbacks while
// a font loads. If the build environment cannot reach Google Fonts,
// `next build` fails here with a clear fetch error (the Vercel build
// has network access); never fall back to external <link> font tags.
// NOTE: the P2 deploy (Nov 2026) shipped the cancelled heading font
// — this correction removes it in the next deploy.
const sansArabic = Noto_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-sans-arabic",
});

export const metadata: Metadata = {
  title: "ETEA Prep Library — KP Government Jobs",
  description:
    "Personal preparation library for KP government job tests (ETEA / KPPSC): 8212 MCQs, notes, flashcards, mocks, live AI tutor and preparation tracking.",
  // Stage 4A (PWA) — the manifest + iOS home-screen metadata. The
  // manifest and icons live in public/ and are served same-origin.
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "ETEA Prep",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  // UI/UX Program 4 — OpenGraph for link previews (title/description
  // already existed; OG was the only missing piece). No url/image is
  // declared: this is a personal, noindex site.
  openGraph: {
    title: "ETEA Prep Library — KP Government Jobs",
    description:
      "Personal preparation library for KP government job tests (ETEA / KPPSC): 8212 MCQs, notes, flashcards, mocks, live AI tutor and preparation tracking.",
    type: "website",
    siteName: "ETEA Prep Library",
  },
  // Supplemental only: ask search engines not to index. This is NOT access
  // control — anyone with the link can still open the site.
  robots: { index: false },
};

// UI/UX5 v2 — browser chrome colour follows the paper/charcoal
// surfaces (light #FAFAF8, dark #0D100E).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAFAF8" },
    { media: "(prefers-color-scheme: dark)", color: "#0D100E" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sansArabic.variable}>
      <body>
        {/* Stage 1 P2 (B07) — records client/hydration errors with their
            route, on-device only, viewable on /issues. Renders nothing. */}
        <TelemetryListener />
        <LangProvider>
          {/* Stage 3 foundation — AppShell renders the new sidebar shell
              on the home page and the legacy Nav + .container chrome on
              every other page (see src/components/AppShell.tsx). */}
          <AppShell>{children}</AppShell>
        </LangProvider>
      </body>
    </html>
  );
}
