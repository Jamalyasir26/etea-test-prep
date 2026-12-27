// ShellTopbar — Stage 3 foundation. The sticky top bar of the new
// shell: mobile hamburger, mobile brand, offline badge, and the
// account-style menu.
//
// UI/UX3 §C.4/§D.1 — the language <select> + theme toggle are
// replaced by one account menu (CircleUserRound button + hand-rolled
// disclosure panel; no Radix in the project). There is no account in
// this app, so the panel header shows the brand + tagline only — no
// name/email is invented — and the footer states progress is stored
// in this browser only. Language/theme are segmented controls calling
// the existing setLang / setThemePref; the menu stays open on change
// so the user sees the RTL/theme flip. It is a plain disclosure,
// not a menu: segmented buttons are not menuitems, so no menu
// semantics are faked — Tab moves naturally, Escape closes and
// returns focus to the menu button, pointerdown outside closes, and
// the Plan/Analysis links close on click.
//
// UI/UX Program 4 (DESIGN.md §3.1): the bar and the account panel are
// .p4-glass (blur budget: topbar + AskBar pill in steady state), the
// panel gains the .p4-panel entrance + 24px radius, and the segmented
// selected pill becomes the CTA gradient (white text, AA at every
// stop). No bell, no avatar, no invented name/email — unchanged.
"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CircleUserRound,
  Languages,
  Menu,
  Monitor,
  Moon,
  Sun,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useLang, type Lang, type ThemePref } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { usePwa } from "./PwaProvider";

type ShellTopbarProps = {
  onOpenMobile: () => void;
  mobileOpen: boolean;
  toggleRef: RefObject<HTMLButtonElement | null>;
};

// Same literal option labels as the retired language <select>.
const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: "en", label: "English" },
  { value: "roman", label: "Roman Urdu" },
  { value: "ur", label: "اردو" },
];

export default function ShellTopbar({ onOpenMobile, mobileOpen, toggleRef }: ShellTopbarProps) {
  const { t, lang, setLang, themePref, setThemePref } = useLang();
  const { mounted, online } = usePwa();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  // Disclosure dismissal: Escape closes + focus returns to the menu
  // button; pointerdown outside the wrapper closes (focus is left
  // where the pointer put it).
  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuBtnRef.current?.focus();
    }
    function onPointerDown(e: PointerEvent) {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  const themeOptions: { value: ThemePref; label: string; Icon: LucideIcon }[] = [
    { value: "light", label: t("light"), Icon: Sun },
    { value: "dark", label: t("dark"), Icon: Moon },
    { value: "system", label: t("themeSystem"), Icon: Monitor },
  ];

  // Segmented pill (UI/UX Program 4): selected = CTA gradient pill
  // (white text 7.10:1 worst stop light / 5.70:1 dark, DESIGN.md
  // §2.3), unselected = transparent + muted text, violet-tint hover.
  const segmentClass = (selected: boolean) =>
    cn(
      "tw:flex tw:min-h-11 tw:min-w-0 tw:flex-1 tw:items-center tw:justify-center tw:gap-1 tw:rounded-full tw:px-2 tw:text-sm tw:font-medium tw:whitespace-nowrap tw:transition-[color,background-color,transform] tw:duration-150 tw:active:scale-[.98] tw:motion-reduce:transition-none",
      selected
        ? "tw:bg-[image:var(--p4-gradient-cta)] tw:text-white tw:shadow-[var(--p4-shadow-card)]"
        : "tw:bg-transparent tw:text-muted-foreground tw:hover:bg-[var(--p4-violet-100)] tw:hover:text-foreground tw:dark:hover:bg-[#2e1065]",
    );

  return (
    <header className="p4-glass tw:sticky tw:top-0 tw:z-20 tw:border-x-0 tw:border-t-0">
      <div className="tw:flex tw:h-14 tw:items-center tw:gap-2 tw:px-3 tw:md:px-4">
        <Button
          ref={toggleRef}
          variant="ghost"
          size="icon"
          // Step 2a — 44px touch target (icon size is 36px).
          className="tw:size-11 tw:md:hidden"
          aria-expanded={mobileOpen}
          aria-controls="app-sidebar"
          aria-label={t("navMenuLabel")}
          onClick={onOpenMobile}
        >
          <Menu aria-hidden="true" />
        </Button>
        <Link
          href="/"
          className="tw:flex tw:min-w-0 tw:min-h-11 tw:items-center tw:gap-2 tw:font-semibold tw:text-foreground tw:no-underline tw:md:hidden"
        >
          <span className="p4-icon-tile tw:size-9" aria-hidden="true">
            <BookOpen className="tw:size-5" aria-hidden="true" />
          </span>
          <span dir="ltr" className="tw:min-w-0 tw:truncate tw:max-[400px]:hidden">ETEA Prep Library</span>
        </Link>
        <div className="tw:ms-auto tw:flex tw:items-center tw:gap-2">
          {/* Stage 4A (PWA) — honest offline badge, mount-gated so the
              server render never claims a state it cannot know. */}
          {mounted && !online && (
            <span
              role="status"
              className="tw:flex tw:items-center tw:gap-1.5 tw:rounded-full tw:border tw:border-border tw:px-2 tw:py-1 tw:text-xs tw:font-medium tw:text-muted-foreground"
            >
              <WifiOff className="tw:size-3.5" aria-hidden="true" />
              {t("pwaOfflineBadge")}
            </span>
          )}
          <div ref={menuWrapRef} className="tw:relative">
            <Button
              ref={menuBtnRef}
              variant="ghost"
              size="icon"
              // Step 2a pattern — 44px touch target (icon size is 36px).
              className="tw:size-11"
              aria-haspopup="true"
              aria-expanded={menuOpen}
              aria-label={t("accountMenuLabel")}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <CircleUserRound aria-hidden="true" />
            </Button>
            {menuOpen && (
              <div className="p4-glass p4-panel tw:absolute tw:end-0 tw:top-full tw:z-50 tw:mt-2 tw:flex tw:w-72 tw:max-w-[calc(100vw-24px)] tw:flex-col tw:gap-4 tw:rounded-3xl tw:p-4 tw:shadow-[var(--p4-shadow-pop)]">
                <div className="tw:flex tw:min-w-0 tw:items-center tw:gap-2">
                  <span className="p4-icon-tile" aria-hidden="true">
                    <BookOpen className="tw:size-5" aria-hidden="true" />
                  </span>
                  <div className="tw:min-w-0">
                    <span dir="ltr" className="tw:block tw:truncate tw:text-sm tw:font-semibold">
                      ETEA Prep Library
                    </span>
                    <p className="tw:m-0 tw:truncate tw:text-xs tw:text-muted-foreground">
                      {t("brandTagline")}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="tw:m-0 tw:mb-2 tw:flex tw:items-center tw:gap-2 tw:text-sm tw:font-medium">
                    <Languages className="tw:size-4 tw:shrink-0 tw:text-brand-teal tw:dark:text-[#7fd4d8]" aria-hidden="true" />
                    {t("languageLabel")}
                  </p>
                  <div className="tw:flex tw:gap-1 tw:rounded-full tw:border tw:border-border tw:p-1">
                    {LANG_OPTIONS.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        aria-pressed={lang === o.value}
                        className={segmentClass(lang === o.value)}
                        onClick={() => setLang(o.value)}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="tw:m-0 tw:mb-2 tw:text-sm tw:font-medium">{t("themeLabel")}</p>
                  <div className="tw:flex tw:gap-1 tw:rounded-full tw:border tw:border-border tw:p-1">
                    {themeOptions.map(({ value, label, Icon }) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={themePref === value}
                        className={segmentClass(themePref === value)}
                        onClick={() => setThemePref(value)}
                      >
                        <Icon className="tw:size-4 tw:shrink-0" aria-hidden="true" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="tw:border-t tw:border-border" aria-hidden="true" />
                <div className="tw:flex tw:flex-col">
                  <Link
                    href="/plan"
                    onClick={() => setMenuOpen(false)}
                    className="tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:rounded-xl tw:px-3 tw:text-sm tw:font-medium tw:text-foreground tw:no-underline tw:transition-colors tw:hover:bg-[var(--p4-violet-100)] tw:hover:text-foreground tw:dark:hover:bg-[#2e1065] tw:motion-reduce:transition-none"
                  >
                    <CalendarDays className="tw:size-5 tw:shrink-0 tw:text-brand-teal tw:dark:text-[#7fd4d8]" aria-hidden="true" />
                    {t("plan")}
                  </Link>
                  <Link
                    href="/analysis"
                    onClick={() => setMenuOpen(false)}
                    className="tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:rounded-xl tw:px-3 tw:text-sm tw:font-medium tw:text-foreground tw:no-underline tw:transition-colors tw:hover:bg-[var(--p4-violet-100)] tw:hover:text-foreground tw:dark:hover:bg-[#2e1065] tw:motion-reduce:transition-none"
                  >
                    <BarChart3 className="tw:size-5 tw:shrink-0 tw:text-brand-teal tw:dark:text-[#7fd4d8]" aria-hidden="true" />
                    {t("analysis")}
                  </Link>
                </div>
                <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">{t("menuLocalNote")}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
