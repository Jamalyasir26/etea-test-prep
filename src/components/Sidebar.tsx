// Sidebar — Stage 3 foundation. The same 14 nav links as the legacy
// Nav (same hrefs, same i18n keys), with lucide icons, a filter box,
// a due-today card, and a desktop collapse toggle.
//
// RTL: the drawer is anchored with inset-inline-start and bordered
// with border-inline-end, so in Urdu mode (dir="rtl" on <html>) it
// docks to the right automatically. The off-canvas translate
// direction cannot be expressed with logical properties, so it is
// chosen in JS from the current language (translate-x-full in RTL,
// -translate-x-full in LTR). The collapse chevron flips via the
// plain-CSS .shell-flip-rtl rule in globals.css.
//
// KEYBOARD / A11Y (mirrors the legacy Nav's B02 pattern): on mobile
// the drawer opens with focus on its close button, Escape closes it
// and returns focus to the topbar hamburger, and every icon-only link
// in the collapsed rail carries an aria-label + title.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  FileText,
  Flag,
  GraduationCap,
  History,
  Home,
  Layers,
  Link2,
  PenLine,
  ScrollText,
  X,
  type LucideIcon,
} from "lucide-react";
import { useLang } from "@/lib/i18n";
import { FLASHCARDS } from "@/lib/data";
import { countDueFlashcards } from "@/lib/tracking";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Skeleton } from "./ui/skeleton";
import PwaInstall from "./PwaInstall";
import { Counter } from "./motion";

// Same 14 links as src/components/Nav.tsx (same hrefs, same keys).
// Step 2a — navigation GROUPS (report §7): Home stays top-level;
// Study (Library, Practice, Mock, Flashcards), Progress (Plan,
// Analysis), Exam Resources (Tracks, Topics, Vacancies, Official
// Links), Quality (Issues, Review). The report's group list omits
// Tutor; Tutor is placed in Study (it is a study tool, grouped with
// the other study surfaces). Groups are headings + role="group", never
// a visual-only divider.
type NavGroup = "study" | "progress" | "resources" | "quality";
const LINKS: { href: string; key: string; Icon: LucideIcon; group: NavGroup | null }[] = [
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

const GROUPS: { id: NavGroup; key: string }[] = [
  { id: "study", key: "navGroupStudy" },
  { id: "progress", key: "navGroupProgress" },
  { id: "resources", key: "navGroupResources" },
  { id: "quality", key: "navGroupQuality" },
];

type SidebarProps = {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
};

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  returnFocusRef,
}: SidebarProps) {
  const { t, tf, lang } = useLang();
  const pathname = usePathname();
  const [filter, setFilter] = useState("");
  // UI/UX3 §C.1 — group collapse is in-memory only (no new storage
  // key); reload resets to all-expanded, the safe default.
  const [groupCollapsed, setGroupCollapsed] = useState<Record<NavGroup, boolean>>({
    study: false,
    progress: false,
    resources: false,
    quality: false,
  });
  const [due, setDue] = useState<number | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  // Step 2a — focus trap needs the drawer element itself.
  const asideRef = useRef<HTMLElement>(null);

  // Due count is client-only (reads review state from localStorage
  // via countDueFlashcards); a skeleton shows until it loads.
  useEffect(() => {
    setDue(countDueFlashcards(FLASHCARDS, new Date()));
  }, []);

  // Mobile drawer: focus the close button on open; Escape closes and
  // returns focus to the topbar hamburger (same pattern as Nav B02).
  // Step 2a — focus TRAP: Tab/Shift+Tab cycle inside the drawer while
  // it is open (the page behind is inert via AppShell), so keyboard
  // users can never tab into the hidden background.
  useEffect(() => {
    if (!mobileOpen) return;
    closeBtnRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCloseMobile();
        returnFocusRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !asideRef.current) return;
      const focusable = asideRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, onCloseMobile, returnFocusRef]);

  const query = filter.trim().toLowerCase();
  const visible = query ? LINKS.filter((l) => t(l.key).toLowerCase().includes(query)) : LINKS;
  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
  // Off-canvas direction: the drawer docks at the inline-start side,
  // so it slides out toward the inline-start edge (right in RTL).
  const offCanvas = lang === "ur" ? "tw:translate-x-full" : "tw:-translate-x-full";

  // Step 2a — one link renderer for Home and for every group, so the
  // touch target, active state, and aria-current can never drift apart.
  const renderLink = ({ href, key, Icon }: (typeof LINKS)[number]) => {
    const active = isActive(href);
    // UI/UX3 §C.3 — badges rendered by href check (the LINKS entries
    // themselves are unchanged/pinned). Flashcards due reuses the
    // same `due` state as the due Card below (no second read);
    // ZamungKor carries the 891 project-number info pill.
    const dueBadge = href === "/flashcards" && due !== null && due > 0;
    const collapsedLabel = dueBadge
      ? `${t(key)} — ${tf("navDueBadge", { n: due })}`
      : t(key);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          aria-label={collapsed ? collapsedLabel : undefined}
          title={collapsed ? collapsedLabel : undefined}
          onClick={onCloseMobile}
          className={cn(
            // Step 2a — 44px minimum touch target (was ~36px).
            // UI/UX3 §C.2 — radius rounded-md → rounded-xl.
            // UI/UX Program 4 (DESIGN.md §3.1/A11/A15): press scale +
            // icon micro-scale on hover (group), reduced-motion off.
            "tw:group tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:rounded-xl tw:px-3 tw:py-2 tw:text-sm tw:font-medium tw:no-underline tw:transition-[color,background-color,transform,box-shadow] tw:active:scale-[.98] tw:motion-reduce:transition-none",
            collapsed && "tw:relative tw:justify-center",
            // Step 2a — active route uses the semantic selected state
            // (.shell-nav-active: selected surface + 2px logical
            // border + aria-current). Hue alone never marks it.
            active
              ? // Teal selected state (.shell-nav-active + aria-current)
                // is kept; Program 4 adds a 3px violet inline-start bar
                // (inset shadow, flipped for RTL) as non-status emphasis.
                "shell-nav-active tw:shadow-[inset_3px_0_0_0_var(--p4-violet-600)] tw:rtl:shadow-[inset_-3px_0_0_0_var(--p4-violet-600)]"
              : "tw:text-muted-foreground tw:hover:bg-[var(--p4-violet-100)] tw:hover:text-foreground tw:dark:hover:bg-[#2e1065]",
          )}
        >
          <Icon className="tw:size-5 tw:shrink-0 tw:transition-transform tw:group-hover:scale-110 tw:motion-reduce:transition-none" aria-hidden="true" />
          {!collapsed && <span className="tw:min-w-0 tw:flex-1 tw:truncate" title={t(key)}>{t(key)}</span>}
          {!collapsed && dueBadge && (
            <span className="badge teal tw:ms-auto" aria-label={tf("navDueBadge", { n: due })}>
              <span dir="ltr">{due}</span>
            </span>
          )}
          {collapsed && dueBadge && (
            <span
              className="tw:absolute tw:end-1.5 tw:top-1.5 tw:size-2 tw:rounded-full tw:bg-[var(--amber)]"
              aria-hidden="true"
            />
          )}
          {!collapsed && href === "/zamungkor" && (
            <span className="sbadge sbadge-info tw:ms-auto">
              <span dir="ltr">891</span>
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <aside
      id="app-sidebar"
      ref={asideRef}
      className={cn(
        // UI/UX Program 4 (DESIGN.md §3.1): mobile drawer is .p4-glass
        // with 24px inline-end radius; desktop is opaque with a subtle
        // vertical gradient (no backdrop blur — blur budget), navy in
        // dark mode. Logical border-e/start-0 are unchanged (RTL).
        "p4-glass tw:flex tw:flex-col tw:rounded-e-[24px] tw:border-e tw:border-border",
        "tw:md:rounded-none tw:md:[backdrop-filter:none] tw:md:bg-[linear-gradient(180deg,var(--card),color-mix(in_srgb,var(--p4-violet-100)_35%,var(--card)))] tw:md:dark:bg-[linear-gradient(180deg,#0b1020,#131a2e)]",
        // Step 2a — reduced-motion: the drawer opens instantly
        // (motion-reduce:transition-none on both mobile + desktop
        // transition utilities).
        "tw:fixed tw:inset-y-0 tw:start-0 tw:z-40 tw:w-72 tw:max-w-[85vw] tw:transition-transform tw:duration-200 tw:motion-reduce:transition-none",
        "tw:md:sticky tw:md:top-0 tw:md:z-auto tw:md:h-screen tw:md:translate-x-0 tw:md:transition-[width] tw:md:duration-200 tw:md:motion-reduce:transition-none",
        collapsed ? "tw:md:w-16" : "tw:md:w-64",
        mobileOpen ? "tw:translate-x-0" : offCanvas,
      )}
    >
      <div className="tw:flex tw:items-center tw:gap-2 tw:px-3 tw:py-3">
        <Link
          href="/"
          className="tw:flex tw:min-w-0 tw:min-h-11 tw:flex-1 tw:items-center tw:gap-2 tw:rounded-md tw:px-1 tw:py-1 tw:font-semibold tw:text-foreground tw:no-underline"
          aria-label={collapsed ? "ETEA Prep Library" : undefined}
          onClick={onCloseMobile}
        >
          <span className={cn("p4-icon-tile", collapsed && "tw:size-9")} aria-hidden="true">
            <BookOpen className="tw:size-5" aria-hidden="true" />
          </span>
          {!collapsed && (
            <span className="tw:min-w-0 tw:flex-1">
              {/* Proper name kept in English, isolated LTR (same rule
                  as the legacy Nav brand). */}
              <span dir="ltr" className="tw:block tw:truncate tw:text-sm" title="ETEA Prep Library">
                ETEA Prep Library
              </span>
              <span className="tw:block tw:truncate tw:text-xs tw:font-normal tw:text-muted-foreground" title={t("brandTagline")}>
                {t("brandTagline")}
              </span>
            </span>
          )}
        </Link>
        <Button
          ref={closeBtnRef}
          variant="ghost"
          size="icon"
          // Step 2a — 44px touch target (icon size is 36px).
          className="tw:shrink-0 tw:size-11 tw:md:hidden"
          aria-label={t("closeMenu")}
          onClick={onCloseMobile}
        >
          <X aria-hidden="true" />
        </Button>
      </div>

      {!collapsed && (
        <div className="tw:px-3 tw:pb-2">
          <Input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t("sidebarNavFilter")}
            aria-label={t("sidebarNavFilterLabel")}
          />
        </div>
      )}

      <nav aria-label={t("mainNavLabel")} className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto tw:px-2 tw:py-1">
        {/* Step 2a — Home stays top-level, outside the groups. */}
        <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0">
          {visible
            .filter((l) => l.group === null)
            .map((l) => renderLink(l))}
        </ul>
        {/* Step 2a — groups: a labelled group per section. Empty groups
            (no filter match) render nothing; the heading is hidden in
            the collapsed rail, where the group is unnamed but every
            link still carries its own aria-label. */}
        {GROUPS.map((g) => {
          const items = visible.filter((l) => l.group === g.id);
          if (items.length === 0) return null;
          const headingId = `nav-group-${g.id}`;
          const listId = `nav-group-list-${g.id}`;
          // UI/UX3 §C.1 — the group containing the active route can
          // never be collapsed (current page stays visible); while
          // the nav filter has a query, collapse is ignored so all
          // matches show; the collapsed rail always shows its links.
          const hasActive = LINKS.some((l) => l.group === g.id && isActive(l.href));
          const expanded = collapsed || query !== "" || hasActive || !groupCollapsed[g.id];
          return (
            <div
              key={g.id}
              role="group"
              aria-labelledby={collapsed ? undefined : headingId}
              className="tw:mt-3"
            >
              {!collapsed && (
                <h2 id={headingId} className="tw:m-0">
                  <button
                    type="button"
                    className="tw:flex tw:min-h-11 tw:w-full tw:items-center tw:rounded-xl tw:pe-3 tw:text-start tw:disabled:cursor-default"
                    aria-expanded={expanded}
                    aria-controls={listId}
                    aria-label={tf("navGroupToggle", { group: t(g.key) })}
                    disabled={hasActive || query !== ""}
                    onClick={() =>
                      setGroupCollapsed((prev) => ({ ...prev, [g.id]: !prev[g.id] }))
                    }
                  >
                    <span className="tw:m-0 tw:px-3 tw:pb-1 tw:text-xs tw:font-semibold tw:text-muted-foreground tw:flex-1 tw:text-start">
                      {t(g.key)}
                    </span>
                    <ChevronDown
                      className={cn(
                        "tw:size-4 tw:shrink-0 tw:text-muted-foreground tw:transition-transform tw:motion-reduce:transition-none",
                        !expanded && "tw:rotate-180",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </h2>
              )}
              <ul
                id={listId}
                hidden={!expanded}
                className={cn(
                  "tw:m-0 tw:list-none tw:flex-col tw:gap-1 tw:p-0",
                  expanded ? "tw:flex" : "tw:hidden",
                )}
              >
                {items.map((l) => renderLink(l))}
              </ul>
            </div>
          );
        })}
        {!collapsed && visible.length === 0 && (
          <p className="tw:px-3 tw:py-2 tw:text-sm tw:text-muted-foreground">{t("noNavResults")}</p>
        )}
      </nav>

      {!collapsed && (
        <Card className="p4-card tw:mx-3 tw:mb-3 tw:gap-3 tw:px-0 tw:py-4">          <CardHeader className="tw:px-4">
            <CardTitle className="tw:text-sm">{t("cardsDueLabel")}</CardTitle>
            <CardAction>
              {/* FSRS-7 is a version literal (ID/code), not UI text. */}
              <Badge variant="secondary">FSRS-7</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="tw:px-4">
            {due === null ? (
              <Skeleton className="tw:h-8 tw:w-16" aria-hidden="true" />
            ) : (
              <p dir="ltr" className="tw:m-0 tw:text-2xl tw:font-bold">
                {/* UI/UX Program 4 (A6): count-up to the real due count;
                    Counter exposes the final value to assistive tech. */}
                <Counter value={due} />
              </p>
            )}
          </CardContent>
          <CardFooter className="tw:px-4">
            <Link
              href="/flashcards"
              onClick={onCloseMobile}
              className="p4-btn-primary tw:w-full"
            >
              {t("reviewNow")}
            </Link>
          </CardFooter>
        </Card>
      )}

      {/* Stage 4A (PWA) — install affordance, expanded sidebar only
          (the collapsed rail has no room; PwaInstall itself renders
          nothing unless an install path exists). */}
      {!collapsed && <PwaInstall />}

      <div className="tw:hidden tw:border-t tw:border-border tw:p-3 tw:md:block">
        <Button
          variant="ghost"
          size="sm"
          className={cn("tw:w-full tw:min-h-11", collapsed ? "tw:justify-center" : "tw:justify-start")}
          aria-expanded={!collapsed}
          aria-controls="app-sidebar"
          onClick={onToggleCollapse}
        >
          {collapsed ? (
            <ChevronsRight className="shell-flip-rtl" aria-hidden="true" />
          ) : (
            <ChevronsLeft className="shell-flip-rtl" aria-hidden="true" />
          )}
          {!collapsed && <span>{t("sidebarCollapse")}</span>}
          {collapsed && <span className="tw:sr-only">{t("sidebarExpand")}</span>}
        </Button>
      </div>
    </aside>
  );
}
