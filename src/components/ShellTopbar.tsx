// ShellTopbar — UI/UX5 v2. Mobile: opaque top bar (arch mark +
// wordmark, search icon opening the Ask sheet, account/settings
// menu). Desktop: slim bar with offline badge + account menu only
// (brand/search/nav live in the sidebar). The account panel is a
// plain disclosure (no menu semantics faked): Escape closes and
// returns focus, pointerdown outside closes, language/theme rows
// are shared with the sidebar/More sheet.
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BarChart3, CalendarDays, CircleUserRound, Search, WifiOff } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { ArchMark } from "./Arch";
import { LanguageThemeControls } from "./Sidebar";
import { usePwa } from "./PwaProvider";

export default function ShellTopbar({
  onOpenAsk,
  askHidden = false,
}: {
  onOpenAsk: () => void;
  /** Exam/session surfaces: no Ask entry point anywhere. */
  askHidden?: boolean;
}) {
  const { t } = useLang();
  const { mounted, online } = usePwa();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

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

  const iconBtn =
    "tw:grid tw:size-11 tw:flex-none tw:place-items-center tw:rounded-xl tw:border-0 tw:bg-transparent tw:text-[var(--muted)] tw:transition-[color,background-color,transform] tw:duration-150 tw:hover:bg-[var(--surface2)] tw:hover:text-[var(--ink)] tw:active:scale-[.98] tw:motion-reduce:transition-none";

  return (
    <header className="arch-topbar">
      <div className="tw:flex tw:h-14 tw:items-center tw:gap-1.5 tw:px-4 tw:md:px-10">
        <Link
          href="/"
          className="tw:flex tw:min-h-11 tw:items-center tw:gap-2 tw:rounded-xl tw:no-underline tw:md:hidden"
        >
          <ArchMark size={25} className="tw:flex-none tw:text-[var(--teal)]" />
          <span dir="ltr" className="tw:text-base tw:font-semibold tw:tracking-[-0.02em] tw:text-[var(--ink)]">
            ETEA Prep
          </span>
        </Link>
        <div className="tw:ms-auto tw:flex tw:items-center tw:gap-1.5">
          {mounted && !online && (
            <span
              role="status"
              className="tw:flex tw:items-center tw:gap-1.5 tw:rounded-full tw:border tw:border-[var(--line)] tw:px-2.5 tw:py-1 tw:text-xs tw:font-medium tw:text-[var(--muted)]"
            >
              <WifiOff className="tw:size-3.5" aria-hidden="true" />
              {t("pwaOfflineBadge")}
            </span>
          )}
          {!askHidden && (
            <button
              type="button"
              onClick={onOpenAsk}
              aria-haspopup="dialog"
              aria-label={t("askSearchLabel")}
              className={`${iconBtn} tw:md:hidden`}
            >
              <Search className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
          <div ref={menuWrapRef} className="tw:relative">
            <button
              ref={menuBtnRef}
              type="button"
              className={iconBtn}
              aria-haspopup="true"
              aria-expanded={menuOpen}
              aria-label={t("accountMenuLabel")}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <CircleUserRound className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className="tw:absolute tw:end-0 tw:top-full tw:z-50 tw:mt-2 tw:flex tw:w-72 tw:max-w-[calc(100vw-24px)] tw:flex-col tw:gap-4 tw:rounded-[18px] tw:border tw:border-[var(--line)] tw:bg-[var(--card)] tw:p-4 tw:shadow-[var(--shadow-sheet)]">
                <div className="tw:flex tw:min-w-0 tw:items-center tw:gap-2.5">
                  <ArchMark size={24} className="tw:flex-none tw:text-[var(--teal)]" />
                  <div className="tw:min-w-0">
                    <span dir="ltr" className="tw:block tw:truncate tw:text-sm tw:font-semibold tw:text-[var(--ink)]">
                      ETEA Prep
                    </span>
                    <p className="tw:m-0 tw:truncate tw:text-xs tw:text-[var(--muted)]">{t("brandTagline")}</p>
                  </div>
                </div>
                <LanguageThemeControls />
                <div className="tw:border-t tw:border-[var(--line2)]" aria-hidden="true" />
                <div className="tw:flex tw:flex-col">
                  <Link
                    href="/plan"
                    onClick={() => setMenuOpen(false)}
                    className="tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:rounded-xl tw:px-3 tw:text-sm tw:font-medium tw:text-[var(--ink)] tw:no-underline tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none"
                  >
                    <CalendarDays className="tw:size-5 tw:flex-none tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]" strokeWidth={1.8} aria-hidden="true" />
                    {t("plan")}
                  </Link>
                  <Link
                    href="/analysis"
                    onClick={() => setMenuOpen(false)}
                    className="tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:rounded-xl tw:px-3 tw:text-sm tw:font-medium tw:text-[var(--ink)] tw:no-underline tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none"
                  >
                    <BarChart3 className="tw:size-5 tw:flex-none tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]" strokeWidth={1.8} aria-hidden="true" />
                    {t("analysis")}
                  </Link>
                </div>
                <p className="tw:m-0 tw:text-xs tw:text-[var(--muted)]">{t("menuLocalNote")}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
