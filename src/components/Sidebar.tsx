// Sidebar — UI/UX5 v2 shell. Desktop: opaque 248px sidebar (arch
// mark + wordmark, search field ⌘K, grouped nav, quiet due line,
// language/theme rows). Mobile navigation lives in the bottom nav +
// More sheet (AskBar.tsx), which reuses NavList + LanguageThemeControls
// from here so link data/groups/badges can never drift apart.
//
// The old collapse rail is dropped; the persisted
// etea_sidebar_collapsed key is simply ignored (never read, never
// deleted), so an existing value cannot break anything.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Flag,
  GraduationCap,
  History,
  Home,
  Languages,
  Layers,
  Link2,
  Monitor,
  Moon,
  PenLine,
  ScrollText,
  Search,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useLang, type Lang, type ThemePref } from "@/lib/i18n";
import { FLASHCARDS } from "@/lib/data";
import { countDueFlashcards } from "@/lib/tracking";
import { cn } from "@/lib/utils";
import { ArchMark } from "./Arch";
import PwaInstall from "./PwaInstall";

// Same 15 destinations as before (same hrefs, same i18n keys).
// Groups: Home top-level; Study, Progress, Exam Resources, Quality.
export type NavGroup = "study" | "progress" | "resources" | "quality";
export const NAV_LINKS: { href: string; key: string; Icon: LucideIcon; group: NavGroup | null }[] = [
  { href: "/", key: "home", Icon: Home, group: null },
  { href: "/library", key: "library", Icon: BookOpen, group: "study" },
  { href: "/practice", key: "practice", Icon: PenLine, group: "study" },
  { href: "/mock", key: "mocks", Icon: FileText, group: "study" },
  { href: "/zamungkor", key: "zamungkor", Icon: ScrollText, group: "study" },
  { href: "/flashcards", key: "flashcards", Icon: Layers, group: "study" },
  { href: "/tutor", key: "tutor", Icon: GraduationCap, group: "study" },
  { href: "/plan", key: "plan", Icon: CalendarDays, group: "progress" },
  { href: "/analysis", key: "analysis", Icon: BarChart3, group: "progress" },
  { href: "/tracks", key: "tracks", Icon: Briefcase, group: "resources" },
  { href: "/topics", key: "topics", Icon: History, group: "resources" },
  { href: "/vacancies", key: "vacancies", Icon: Building2, group: "resources" },
  { href: "/links", key: "links", Icon: Link2, group: "resources" },
  { href: "/issues", key: "issues", Icon: Flag, group: "quality" },
  { href: "/review", key: "review", Icon: ClipboardCheck, group: "quality" },
];

export const NAV_GROUPS: { id: NavGroup; key: string }[] = [
  { id: "study", key: "navGroupStudy" },
  { id: "progress", key: "navGroupProgress" },
  { id: "resources", key: "navGroupResources" },
  { id: "quality", key: "navGroupQuality" },
];

/** Due flashcard count, client-only (localStorage via tracking). */
export function useDueCount(): number | null {
  const [due, setDue] = useState<number | null>(null);
  useEffect(() => {
    setDue(countDueFlashcards(FLASHCARDS, new Date()));
  }, []);
  return due;
}

const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: "en", label: "English" },
  { value: "roman", label: "Roman Urdu" },
  { value: "ur", label: "اردو" },
];

/** Language + theme segmented rows. Shared by the sidebar footer,
 *  the topbar account menu and the mobile More sheet. The menu/sheet
 *  stays open on change so the user sees the RTL/theme flip. */
export function LanguageThemeControls() {
  const { t, lang, setLang, themePref, setThemePref } = useLang();
  const themeOptions: { value: ThemePref; label: string; Icon: LucideIcon }[] = [
    { value: "light", label: t("light"), Icon: Sun },
    { value: "dark", label: t("dark"), Icon: Moon },
    { value: "system", label: t("themeSystem"), Icon: Monitor },
  ];
  const segmentClass = (selected: boolean) =>
    cn(
      "tw:flex tw:min-h-11 tw:min-w-0 tw:flex-1 tw:items-center tw:justify-center tw:gap-1 tw:rounded-full tw:border-0 tw:px-2 tw:text-[13px] tw:font-medium tw:whitespace-nowrap tw:transition-[color,background-color,transform] tw:duration-150 tw:active:scale-[.98] tw:motion-reduce:transition-none",
      selected
        ? "tw:bg-[var(--card)] tw:text-[var(--ink)] tw:shadow-[0_1px_2px_rgba(22,25,29,0.08)]"
        : "tw:bg-transparent tw:text-[var(--muted)] tw:hover:text-[var(--ink)]",
    );
  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <div>
        <p className="tw:m-0 tw:mb-2 tw:flex tw:items-center tw:gap-2 tw:text-[13px] tw:font-medium tw:text-[var(--muted)]">
          <Languages className="tw:size-4 tw:shrink-0 tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]" aria-hidden="true" />
          {t("languageLabel")}
        </p>
        <div className="tw:flex tw:gap-1 tw:rounded-full tw:border tw:border-[var(--line)] tw:bg-[var(--surface2)] tw:p-1">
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
        <p className="tw:m-0 tw:mb-2 tw:text-[13px] tw:font-medium tw:text-[var(--muted)]">{t("themeLabel")}</p>
        <div className="tw:flex tw:gap-1 tw:rounded-full tw:border tw:border-[var(--line)] tw:bg-[var(--surface2)] tw:p-1">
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
    </div>
  );
}

/** Grouped navigation list (sidebar + More sheet). Due count shows
 *  as quiet meta text on Flashcards (never a loud badge); the
 *  ZamungKor 891 project number is quiet meta too. */
export function NavList({
  onNavigate,
  showDueMeta = true,
  idPrefix = "nav",
}: {
  onNavigate?: () => void;
  showDueMeta?: boolean;
  /** Sidebar and More sheet can both be in the DOM; group heading
   *  ids must not collide. */
  idPrefix?: string;
}) {
  const { t, tf } = useLang();
  const pathname = usePathname();
  const due = useDueCount();
  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname !== null && pathname.startsWith(href + "/"));

  const renderLink = ({ href, key, Icon }: (typeof NAV_LINKS)[number]) => {
    const active = isActive(href);
    const dueMeta = showDueMeta && href === "/flashcards" && due !== null && due > 0;
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          aria-label={dueMeta ? `${t(key)} — ${tf("navDueBadge", { n: due })}` : undefined}
          onClick={onNavigate}
          className={cn(
            "tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:rounded-xl tw:px-2.5 tw:py-2 tw:text-sm tw:font-medium tw:no-underline tw:transition-[color,background-color,transform] tw:duration-150 tw:active:scale-[.98] tw:motion-reduce:transition-none",
            active
              ? "shell-nav-active tw:font-semibold"
              : "tw:text-[var(--muted)] tw:hover:bg-[var(--surface2)] tw:hover:text-[var(--ink)]",
          )}
        >
          <Icon className="tw:size-5 tw:shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span className="tw:min-w-0 tw:flex-1 tw:truncate" title={t(key)}>
            {t(key)}
          </span>
          {dueMeta && (
            <span dir="ltr" className="arch-num tw:ms-auto tw:text-xs tw:font-semibold tw:text-[var(--amber-text)]">
              {due}
            </span>
          )}
          {href === "/zamungkor" && (
            <span dir="ltr" className="arch-num tw:ms-auto tw:text-xs tw:text-[var(--muted)]">
              891
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label={t("mainNavLabel")}>
      <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-0.5 tw:p-0">
        {NAV_LINKS.filter((l) => l.group === null).map(renderLink)}
      </ul>
      {NAV_GROUPS.map((g) => {
        const headingId = `${idPrefix}-group-${g.id}`;
        return (
          <div key={g.id} role="group" aria-labelledby={headingId} className="tw:mt-5">
            <h2 id={headingId} className="arch-eyebrow tw:px-2.5 tw:pb-1.5">
              {t(g.key)}
            </h2>
            <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-0.5 tw:p-0">
              {NAV_LINKS.filter((l) => l.group === g.id).map(renderLink)}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export default function Sidebar({ onOpenAsk }: { onOpenAsk: () => void }) {
  const { t, tf } = useLang();
  const due = useDueCount();
  return (
    <aside
      id="app-sidebar"
      className="arch-sidebar tw:sticky tw:top-0 tw:hidden tw:h-screen tw:w-[248px] tw:flex-none tw:flex-col tw:overflow-y-auto tw:px-4 tw:py-5 tw:md:flex"
    >
      <Link
        href="/"
        className="tw:flex tw:min-h-11 tw:items-center tw:gap-2.5 tw:rounded-xl tw:px-2 tw:py-1 tw:no-underline"
      >
        <ArchMark size={26} className="tw:flex-none tw:text-[var(--teal)]" />
        <span className="tw:min-w-0">
          <span dir="ltr" className="tw:block tw:truncate tw:text-base tw:font-semibold tw:tracking-[-0.02em] tw:text-[var(--ink)]">
            ETEA Prep
          </span>
          <span className="tw:block tw:truncate tw:text-xs tw:text-[var(--muted)]" title={t("brandTagline")}>
            {t("brandTagline")}
          </span>
        </span>
      </Link>

      <button
        type="button"
        onClick={onOpenAsk}
        aria-haspopup="dialog"
        aria-label={t("askSearchLabel")}
        className="tw:mt-4 tw:flex tw:min-h-11 tw:w-full tw:items-center tw:gap-2 tw:rounded-xl tw:border tw:border-[var(--line)] tw:bg-[var(--surface2)] tw:px-3 tw:text-start tw:text-[13px] tw:text-[var(--muted)] tw:transition-[border-color,transform] tw:duration-150 tw:hover:border-[var(--border)] tw:active:scale-[.98] tw:motion-reduce:transition-none"
      >
        <Search className="tw:size-[17px] tw:flex-none" strokeWidth={1.8} aria-hidden="true" />
        <span className="tw:min-w-0 tw:flex-1 tw:truncate">{t("askSearchPlaceholder")}</span>
        <kbd
          dir="ltr"
          className="tw:flex-none tw:rounded-md tw:border tw:border-[var(--line)] tw:border-b-2 tw:bg-[var(--card)] tw:px-1.5 tw:py-px tw:font-[inherit] tw:text-[11px] tw:text-[var(--muted)]"
        >
          ⌘K
        </kbd>
      </button>

      <div className="tw:mt-4 tw:flex-1">
        <NavList showDueMeta={false} />
      </div>

      <div className="tw:mt-6 tw:border-t tw:border-[var(--line2)] tw:pt-4">
        <p className="tw:m-0 tw:flex tw:min-h-11 tw:items-center tw:gap-2 tw:px-2.5 tw:text-[13px] tw:text-[var(--muted)]">
          <span aria-hidden="true" className="tw:size-[7px] tw:flex-none tw:rounded-full tw:bg-[var(--amber)]" />
          {due === null ? (
            <span className="arch-skeleton tw:h-4 tw:w-24" aria-hidden="true" />
          ) : (
            <span className="arch-num">
              {due > 0 ? tf("navDueBadge", { n: due }) : t("cardsDueLabel")}
              {due > 0 ? "" : `: 0`}
            </span>
          )}
        </p>
        <PwaInstall />
        <div className="tw:px-1 tw:pt-2">
          <LanguageThemeControls />
        </div>
      </div>
    </aside>
  );
}
