// AskBar — UI/UX5 v2 chrome: mobile bottom nav (Home · Practice ·
// Ask filled teal circle · Mocks · More, in-flow reserved space),
// Ask as a mobile bottom sheet / desktop ⌘K command palette, and
// the More sheet (full grouped nav + language/theme rows).
//
// Search behaviour is PRESERVED from UI/UX3: the same lazily-built
// metadata index (390 entries: 301 notes, 13 library subjects, 16
// practice subjects, 26 visible mocks, 12 visible tracks, 7
// flashcard categories, 15 pages), same ranking (ask-search.ts),
// same tutor row (first for question-like queries, otherwise last;
// prefill-only hand-off to /tutor?q=, never auto-sends), same
// keyboard model (arrows, Enter = active/best/tutor, first Escape
// clears). Results are grouped under type eyebrows. Shortcuts:
// ⌘K/Ctrl+K toggles, "/" opens (desktop convention, kept).
//
// Hidden on exam/session surfaces (/practice, /mock/*, /tutor,
// /flashcards): no bottom nav, no Ask — those pages own their
// chrome. The /mock list keeps both.
"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUp, FileText, Home, LayoutGrid, PenLine, Search, Sparkles, X } from "lucide-react";
import { useLang } from "@/lib/i18n";
import {
  BANK_KEYS,
  FLASHCARDS,
  NOTE_SUBJECTS,
  NOTE_TITLES,
  SUBJECT_LABELS,
  VISIBLE_MOCKS,
  VISIBLE_TRACKS,
  flashcardCategoryLabel,
} from "@/lib/data";
import {
  isQuestionLike,
  normalizeSearchText,
  searchEntries,
  type SearchEntry,
  type SearchResult,
} from "@/lib/ask-search";
import { cn } from "@/lib/utils";
import { LanguageThemeControls, NavList } from "./Sidebar";
import PwaInstall from "./PwaInstall";

/** Routes where bottom nav + Ask must not render. */
export function askBarVisible(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname !== "/practice" &&
    !pathname.startsWith("/mock/") &&
    pathname !== "/tutor" &&
    pathname !== "/flashcards"
  );
}

// The 15 destinations, labelled with t(key) in the current UI
// language only (other entry types carry all three languages).
const PAGES: { href: string; key: string }[] = [
  { href: "/", key: "home" },
  { href: "/library", key: "library" },
  { href: "/practice", key: "practice" },
  { href: "/mock", key: "mocks" },
  { href: "/zamungkor", key: "zamungkor" },
  { href: "/flashcards", key: "flashcards" },
  { href: "/tutor", key: "tutor" },
  { href: "/plan", key: "plan" },
  { href: "/analysis", key: "analysis" },
  { href: "/tracks", key: "tracks" },
  { href: "/topics", key: "topics" },
  { href: "/vacancies", key: "vacancies" },
  { href: "/links", key: "links" },
  { href: "/issues", key: "issues" },
  { href: "/review", key: "review" },
];

type Option = { kind: "result"; result: SearchResult } | { kind: "tutor" };

/** Sheet behaviour: focus in on open, Tab trapped, Escape closes,
 *  body scroll locked, focus restored to the opener on close.
 *  The page behind is also inert (AppShell). */
function useSheet(
  open: boolean,
  sheetRef: RefObject<HTMLDivElement | null>,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>,
) {
  const returnFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      (initialFocusRef?.current ?? sheetRef.current)?.focus();
    }, 0);
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll<HTMLElement>(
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
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
      const target = returnFocusRef.current;
      if (target && document.contains(target)) target.focus();
    };
    // onClose identity changes per render in AppShell; the sheet
    // behaviour must bind once per open, not per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

export function BottomNav({
  onAsk,
  onMore,
  moreOpen,
}: {
  onAsk: () => void;
  onMore: () => void;
  moreOpen: boolean;
}) {
  const { t } = useLang();
  const pathname = usePathname();
  const item = (href: string, key: string, Icon: typeof Home) => {
    const active = pathname === href || (href !== "/" && pathname !== null && pathname.startsWith(href + "/"));
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "tw:flex tw:min-h-[52px] tw:flex-1 tw:flex-col tw:items-center tw:justify-center tw:gap-[3px] tw:rounded-xl tw:text-[11px] tw:font-medium tw:no-underline tw:transition-[color,transform] tw:duration-150 tw:active:scale-[.98] tw:motion-reduce:transition-none",
          active
            ? "tw:font-semibold tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]"
            : "tw:text-[var(--muted)]",
        )}
      >
        <Icon className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
        <span className="tw:max-w-full tw:truncate">{t(key)}</span>
      </Link>
    );
  };
  return (
    <nav aria-label={t("mainNavLabel")} className="arch-bottomnav">
      {item("/", "home", Home)}
      {item("/practice", "practice", PenLine)}
      <button
        type="button"
        onClick={onAsk}
        aria-haspopup="dialog"
        aria-label={t("askSearchLabel")}
        className="tw:flex tw:min-h-[52px] tw:flex-1 tw:flex-col tw:items-center tw:justify-center tw:gap-[3px] tw:rounded-xl tw:border-0 tw:bg-transparent tw:text-[11px] tw:font-semibold tw:text-[var(--teal-strong)] tw:transition-transform tw:duration-150 tw:active:scale-[.98] tw:motion-reduce:transition-none tw:dark:text-[var(--teal)]"
      >
        <span className="tw:grid tw:size-12 tw:place-items-center tw:rounded-full tw:border-[3px] tw:border-[var(--card)] tw:bg-[var(--teal)] tw:text-[var(--on-teal)]">
          <Sparkles className="tw:size-[22px]" strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span>{t("askButton")}</span>
      </button>
      {item("/mock", "mocksShort", FileText)}
      <button
        type="button"
        onClick={onMore}
        aria-haspopup="dialog"
        aria-expanded={moreOpen}
        className="tw:flex tw:min-h-[52px] tw:flex-1 tw:flex-col tw:items-center tw:justify-center tw:gap-[3px] tw:rounded-xl tw:border-0 tw:bg-transparent tw:text-[11px] tw:font-medium tw:text-[var(--muted)] tw:transition-[color,transform] tw:duration-150 tw:active:scale-[.98] tw:motion-reduce:transition-none"
      >
        <LayoutGrid className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
        <span>{t("more")}</span>
      </button>
    </nav>
  );
}

export function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLang();
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useSheet(open, sheetRef, onClose, closeRef);
  if (!open) return null;
  return (
    <>
      <div className="arch-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("more")}
        className="arch-sheet"
      >
        <div className="arch-sheet-handle" aria-hidden="true" />
        <div className="tw:flex tw:items-center tw:gap-2">
          <h2 className="arch-title tw:flex-1">{t("more")}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="tw:grid tw:size-11 tw:flex-none tw:place-items-center tw:rounded-xl tw:border-0 tw:bg-transparent tw:text-[var(--muted)] tw:transition-[color,background-color,transform] tw:duration-150 tw:hover:bg-[var(--surface2)] tw:hover:text-[var(--ink)] tw:active:scale-[.98] tw:motion-reduce:transition-none"
          >
            <X className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
        <div className="tw:mt-2">
          <NavList onNavigate={onClose} idPrefix="more-nav" />
        </div>
        <div className="tw:mt-6 tw:border-t tw:border-[var(--line2)] tw:pt-4">
          <PwaInstall />
          <LanguageThemeControls />
          <p className="tw:m-0 tw:mt-4 tw:text-xs tw:text-[var(--muted)]">{t("menuLocalNote")}</p>
        </div>
      </div>
    </>
  );
}

export function AskSheet({
  open,
  onOpen,
  onClose,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const { t, tf, lang } = useLang();
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [built, setBuilt] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const visible = askBarVisible(pathname);

  useSheet(open, sheetRef, onClose, inputRef);

  // Navigating clears the query and closes the sheet.
  useEffect(() => {
    setQuery("");
    setActiveIndex(-1);
    if (open) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Shortcuts: ⌘K / Ctrl+K toggles; "/" opens unless typing.
  useEffect(() => {
    if (!visible) return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
        else onOpen();
        return;
      }
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || open) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      onOpen();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [visible, open, onOpen, onClose]);

  // Build the metadata index lazily on first open.
  useEffect(() => {
    if (open) setBuilt(true);
  }, [open]);

  const entries = useMemo<SearchEntry[]>(() => {
    if (!built) return [];
    const enc = encodeURIComponent;
    const list: SearchEntry[] = [];
    for (const [subject, notes] of Object.entries(NOTE_TITLES)) {
      for (const note of notes) {
        list.push({
          id: `note:${subject}:${note.title}`,
          type: "note",
          href: `/library?subject=${enc(subject)}&q=${enc(note.title)}`,
          titles: { en: note.title, roman: note.title_roman, ur: note.title_ur },
          secondary: subject,
          typeLabelKey: "askTypeNote",
        });
      }
    }
    for (const subject of NOTE_SUBJECTS) {
      list.push({
        id: `library-subject:${subject}`,
        type: "library-subject",
        href: `/library?subject=${enc(subject)}`,
        titles: { en: subject },
        typeLabelKey: "library",
      });
    }
    for (const bankKey of BANK_KEYS) {
      list.push({
        id: `practice-subject:${bankKey}`,
        type: "practice-subject",
        href: `/practice?subject=${enc(bankKey)}`,
        titles: { en: SUBJECT_LABELS[bankKey] ?? bankKey },
        searchTerms: [bankKey],
        typeLabelKey: "practice",
      });
    }
    for (const mock of VISIBLE_MOCKS) {
      list.push({
        id: `mock:${mock.id}`,
        type: "mock",
        href: `/mock/${mock.id}`,
        titles: { en: mock.title, roman: mock.title_roman, ur: mock.title_ur },
        typeLabelKey: "mocks",
      });
    }
    for (const trackDef of VISIBLE_TRACKS) {
      list.push({
        id: `track:${trackDef.id}`,
        type: "track",
        href: `/tracks/${trackDef.id}`,
        titles: { en: trackDef.name },
        typeLabelKey: "tracks",
      });
    }
    for (const category of [...new Set(FLASHCARDS.map((c) => c.category))]) {
      list.push({
        id: `flashcard-category:${category}`,
        type: "flashcard-category",
        href: `/flashcards?category=${enc(category)}`,
        titles: {
          en: category,
          roman: flashcardCategoryLabel(category, "roman"),
          ur: flashcardCategoryLabel(category, "ur"),
        },
        typeLabelKey: "flashcards",
      });
    }
    for (const page of PAGES) {
      list.push({
        id: `page:${page.href}`,
        type: "page",
        href: page.href,
        titles: { [lang]: t(page.key) } as SearchEntry["titles"],
        typeLabelKey: "askTypePage",
      });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [built, lang]);

  const trimmed = query.trim();
  const results = useMemo(
    () => (built && trimmed ? searchEntries(entries, query, 8) : []),
    [built, entries, query, trimmed],
  );
  // Group results by type (first-appearance group order, ranking
  // preserved inside each group); tutor row first for question-like
  // queries, otherwise last — exactly as before.
  const options = useMemo<Option[]>(() => {
    if (!trimmed) return [];
    const groups = new Map<string, SearchResult[]>();
    for (const result of results) {
      const key = result.entry.typeLabelKey ?? result.entry.type;
      const group = groups.get(key);
      if (group) group.push(result);
      else groups.set(key, [result]);
    }
    const grouped: Option[] = [...groups.values()].flat().map((result) => ({ kind: "result", result }));
    return isQuestionLike(query)
      ? [{ kind: "tutor" }, ...grouped]
      : [...grouped, { kind: "tutor" }];
  }, [query, results, trimmed]);

  useEffect(() => {
    if (activeIndex < 0) return;
    document.getElementById(`ask-option-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!visible || !open) return null;

  const normalizedLength = normalizeSearchText(query).replace(/ /g, "").length;
  const showHint = trimmed === "" || normalizedLength < 2;
  const showNoResults = !showHint && results.length === 0;

  function activate(option: Option) {
    const href =
      option.kind === "tutor"
        ? `/tutor?q=${encodeURIComponent(trimmed)}`
        : option.result.entry.href;
    setQuery("");
    setActiveIndex(-1);
    onClose();
    router.push(href);
  }

  function activateDefault() {
    if (options.length === 0) return;
    const active = activeIndex >= 0 ? options[activeIndex] : undefined;
    const best = options.find((o) => o.kind === "result") ?? options[0];
    activate(active ?? best);
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (options.length === 0) return;
      e.preventDefault();
      setActiveIndex((a) =>
        e.key === "ArrowDown" ? (a + 1) % options.length : a <= 0 ? options.length - 1 : a - 1,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      activateDefault();
    } else if (e.key === "Escape") {
      // First Escape clears; second closes (sheet-level handler).
      if (query !== "") {
        e.preventDefault();
        e.stopPropagation();
        setQuery("");
        setActiveIndex(-1);
      }
    }
  }

  function displayTitle(result: SearchResult): string {
    const titles = result.entry.titles;
    for (const v of [titles[lang], titles.en, titles.roman, titles.ur]) {
      if (typeof v === "string" && v.trim() !== "") return v;
    }
    return result.displayTitle;
  }

  let lastGroup: string | null = null;

  return (
    <>
      <div className="arch-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ask-sheet-title"
        className="arch-sheet"
      >
        <div className="arch-sheet-handle" aria-hidden="true" />
        <div className="tw:flex tw:items-center tw:gap-2">
          <h2 id="ask-sheet-title" className="arch-title tw:flex-1">
            {t("askTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="tw:grid tw:size-11 tw:flex-none tw:place-items-center tw:rounded-xl tw:border-0 tw:bg-transparent tw:text-[var(--muted)] tw:transition-[color,background-color,transform] tw:duration-150 tw:hover:bg-[var(--surface2)] tw:hover:text-[var(--ink)] tw:active:scale-[.98] tw:motion-reduce:transition-none"
          >
            <X className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        <div className="tw:mt-3.5 tw:flex tw:min-h-[52px] tw:items-center tw:gap-2.5 tw:rounded-xl tw:border tw:border-[var(--line)] tw:bg-[var(--surface2)] tw:px-3.5 tw:transition-colors tw:focus-within:border-[var(--teal)] tw:motion-reduce:transition-none">
          <Search className="tw:size-[18px] tw:flex-none tw:text-[var(--muted)]" strokeWidth={1.8} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            dir="auto"
            autoComplete="off"
            enterKeyHint="search"
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls="ask-listbox"
            aria-activedescendant={activeIndex >= 0 ? `ask-option-${activeIndex}` : undefined}
            aria-label={t("askSearchLabel")}
            placeholder={t("askSearchPlaceholder")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(-1);
            }}
            onKeyDown={onInputKeyDown}
            // text-base (>=16px) so iOS does not zoom on focus.
            className="tw:min-h-11 tw:min-w-0 tw:flex-1 tw:border-0 tw:bg-transparent tw:text-base tw:text-[var(--ink)] tw:outline-none"
          />
          <kbd
            dir="ltr"
            aria-hidden="true"
            className="tw:hidden tw:flex-none tw:rounded-md tw:border tw:border-[var(--line)] tw:border-b-2 tw:bg-[var(--card)] tw:px-1.5 tw:py-px tw:font-[inherit] tw:text-[11px] tw:text-[var(--muted)] tw:md:block"
          >
            ⌘K
          </kbd>
          <button
            type="button"
            aria-label={t("askSubmitLabel")}
            disabled={trimmed === ""}
            onClick={activateDefault}
            className="tw:grid tw:size-11 tw:flex-none tw:place-items-center tw:rounded-full tw:border-0 tw:bg-[var(--teal)] tw:text-[var(--on-teal)] tw:transition-[opacity,transform] tw:duration-150 tw:active:scale-[.98] tw:disabled:opacity-40 tw:motion-reduce:transition-none"
          >
            <ArrowUp className="tw:size-5" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        {showHint && <p className="tw:m-0 tw:px-1 tw:py-3 tw:text-[13px] tw:text-[var(--muted)]">{t("askHint")}</p>}
        {showNoResults && (
          <p className="tw:m-0 tw:px-1 tw:py-3 tw:text-[13px] tw:text-[var(--muted)]">{t("askNoResults")}</p>
        )}

        <ul
          id="ask-listbox"
          role="listbox"
          aria-label={t("askSearchLabel")}
          className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:p-0"
        >
          {options.map((option, i) => {
            const active = i === activeIndex;
            const groupKey =
              option.kind === "tutor" ? null : (option.result.entry.typeLabelKey ?? option.result.entry.type);
            const showGroup = groupKey !== null && groupKey !== lastGroup;
            if (groupKey !== null) lastGroup = groupKey;
            return (
              <li key={option.kind === "tutor" ? "tutor" : option.result.entry.id}>
                {showGroup && groupKey && (
                  <p className="arch-eyebrow tw:px-2.5 tw:pt-4 tw:pb-1" aria-hidden="true">
                    {t(groupKey)}
                  </p>
                )}
                <button
                  type="button"
                  id={`ask-option-${i}`}
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => activate(option)}
                  className={cn(
                    "tw:flex tw:min-h-[52px] tw:w-full tw:items-center tw:gap-3 tw:rounded-xl tw:border-0 tw:px-2.5 tw:py-2 tw:text-start tw:text-sm tw:transition-colors tw:duration-150 tw:motion-reduce:transition-none",
                    option.kind === "tutor" && "tw:mt-3 tw:min-h-[60px] tw:rounded-[14px] tw:px-3.5",
                    active
                      ? "tw:bg-[var(--selected-bg)] tw:text-[var(--ink)]"
                      : option.kind === "tutor"
                        ? "tw:bg-[var(--teal-tint)] tw:text-[var(--ink)] tw:hover:bg-[var(--selected-bg)]"
                        : "tw:bg-transparent tw:text-[var(--ink)] tw:hover:bg-[var(--surface2)]",
                  )}
                >
                  {option.kind === "tutor" ? (
                    <>
                      <span className="tw:grid tw:size-[38px] tw:flex-none tw:place-items-center tw:rounded-full tw:bg-[var(--teal)] tw:text-[var(--on-teal)]">
                        <Sparkles className="tw:size-[18px]" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      <span className="tw:min-w-0 tw:flex-1">
                        <span dir="auto" className="tw:block tw:truncate tw:font-semibold tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]">
                          {tf("askTutorRow", { q: trimmed })}
                        </span>
                        <span className="tw:block tw:truncate tw:text-xs tw:text-[var(--muted)]">
                          {t("cardTutorLibrary")}
                        </span>
                      </span>
                    </>
                  ) : (
                    <span className="tw:min-w-0 tw:flex-1">
                      <span dir="auto" title={displayTitle(option.result)} className="tw:block tw:truncate tw:font-medium">
                        {displayTitle(option.result)}
                      </span>
                      {option.result.entry.secondary && (
                        <span dir="auto" className="tw:block tw:truncate tw:text-xs tw:text-[var(--muted)]">
                          {option.result.entry.secondary}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

export default AskSheet;
