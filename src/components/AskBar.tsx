// AskBar — UI/UX3 §B. Bottom floating "Ask or search" pill: metadata
// search over notes/library subjects/practice subjects/visible mocks/
// visible tracks/flashcard categories/pages, plus an always-offered
// tutor hand-off row. The index is built lazily on first focus from
// metadata already in the shell bundle (generated content-meta titles
// via data.ts — UI/UX4 §7; the notes bodies are a lazy chunk and are
// never loaded here); question-bank JSON is never loaded here either.
// Matching/ranking lives in the pure
// src/lib/ask-search.ts; this component owns entry building,
// rendering, keyboard and routing. Query state is component-local
// and nothing is written to storage.
//
// UI/UX Program 4 (DESIGN.md §3.1, visual only): pill + results are
// .p4-glass, the pill glows on focus-within, the send button is the
// CTA gradient, the active option is violet-tinted, and the Sparkles
// cue rotates on focus-within. Index/search/keyboard/routing logic
// is untouched.
//
// Placement (§B.5): fixed bottom pill, safe-area aware, offset above
// the StickyPlayer when a Quran track is loaded and past the desktop
// sidebar via the collapsed prop (logical padding, RTL-correct).
// Hidden on the timed/graded surfaces (/practice, /mock/<id>) and on
// /tutor, which has its own ask input; the /mock list keeps it.
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUp, Search, Sparkles } from "lucide-react";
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
import { useQuranAudio } from "./QuranAudioProvider";

/** Routes where the bar (and its in-flow spacer) must not render. */
export function askBarVisible(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname !== "/practice" && !pathname.startsWith("/mock/") && pathname !== "/tutor";
}

// The 15 sidebar destinations, labelled with t(key) in the current
// UI language only (§B.1 — STRINGS is not exported; other entry types
// carry all three languages regardless of UI language).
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

export default function AskBar({ collapsed }: { collapsed: boolean }) {
  const { t, tf, lang } = useLang();
  const pathname = usePathname();
  const router = useRouter();
  const { track } = useQuranAudio();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [built, setBuilt] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const visible = askBarVisible(pathname);

  // Navigating clears the query (§B.4).
  useEffect(() => {
    setQuery("");
    setOpen(false);
    setActiveIndex(-1);
  }, [pathname]);

  // Global "/" shortcut (§B.4): focus the bar unless the user is
  // already typing somewhere or a modifier is held.
  useEffect(() => {
    if (!visible) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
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
      inputRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [visible]);

  // Metadata-only index, built lazily on first focus (§B.1). Page
  // labels follow the current UI language, so a language change
  // rebuilds (t is derived from lang; lang is the real dependency).
  const entries = useMemo<SearchEntry[]>(() => {
    if (!built) return [];
    const enc = encodeURIComponent;
    const list: SearchEntry[] = [];
    // Notes (301): EN/Roman/Urdu titles from the generated meta (same
    // subject/note order as the old NOTES iteration, so entries and
    // ranking are identical); the deep link passes the ENGLISH subject
    // + title because the library filter matches English title+body
    // only (§0.6).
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
    // Library subjects (13, English names in data).
    for (const subject of NOTE_SUBJECTS) {
      list.push({
        id: `library-subject:${subject}`,
        type: "library-subject",
        href: `/library?subject=${enc(subject)}`,
        titles: { en: subject },
        typeLabelKey: "library",
      });
    }
    // Practice subjects (16): label + bank key as a search term.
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
    // Visible mocks only (26) — hidden mocks stay excluded.
    for (const mock of VISIBLE_MOCKS) {
      list.push({
        id: `mock:${mock.id}`,
        type: "mock",
        href: `/mock/${mock.id}`,
        titles: { en: mock.title, roman: mock.title_roman, ur: mock.title_ur },
        typeLabelKey: "mocks",
      });
    }
    // Visible tracks only (12, English names in data).
    for (const trackDef of VISIBLE_TRACKS) {
      list.push({
        id: `track:${trackDef.id}`,
        type: "track",
        href: `/tracks/${trackDef.id}`,
        titles: { en: trackDef.name },
        typeLabelKey: "tracks",
      });
    }
    // Flashcard categories (7): EN + Roman + Urdu labels, EN deep link.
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
    // Pages (15) in the current UI language.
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
  // Tutor row: always present when the query is non-empty, first for
  // question-like queries, otherwise last (§B.3).
  const options = useMemo<Option[]>(() => {
    if (!trimmed) return [];
    const resultOptions: Option[] = results.map((result) => ({ kind: "result", result }));
    return isQuestionLike(query)
      ? [{ kind: "tutor" }, ...resultOptions]
      : [...resultOptions, { kind: "tutor" }];
  }, [query, results, trimmed]);

  // Keep the keyboard-active option visible in the scrolling panel.
  useEffect(() => {
    if (activeIndex < 0) return;
    document
      .getElementById(`ask-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!visible) return null;

  const normalizedLength = normalizeSearchText(query).replace(/ /g, "").length;
  const showHint = trimmed === "" || normalizedLength < 2;
  const showNoResults = !showHint && results.length === 0;

  function activate(option: Option) {
    const href =
      option.kind === "tutor"
        ? `/tutor?q=${encodeURIComponent(trimmed)}`
        : option.result.entry.href;
    setQuery("");
    setOpen(false);
    setActiveIndex(-1);
    router.push(href);
  }

  // Enter / submit (§B.4): the active option, else the best result,
  // else the tutor row.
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
      setOpen(true);
      setActiveIndex((a) =>
        e.key === "ArrowDown"
          ? (a + 1) % options.length
          : a <= 0
            ? options.length - 1
            : a - 1,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      activateDefault();
    } else if (e.key === "Escape") {
      // First Escape clears + closes; second blurs (§B.4).
      if (query !== "") {
        setQuery("");
        setOpen(false);
        setActiveIndex(-1);
      } else {
        inputRef.current?.blur();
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

  return (
    <div
      className={cn(
        "tw:pointer-events-none tw:fixed tw:inset-x-0 tw:z-30 tw:px-3",
        collapsed ? "tw:md:ps-16" : "tw:md:ps-64",
      )}
      style={{
        // Above the StickyPlayer when a track is loaded (§B.5).
        bottom: track
          ? "calc(84px + env(safe-area-inset-bottom))"
          : "calc(12px + env(safe-area-inset-bottom))",
      }}
    >
      <div ref={wrapRef} className="tw:pointer-events-auto tw:relative tw:mx-auto tw:max-w-xl">
        {open && (
          <div className="p4-glass p4-panel tw:absolute tw:inset-x-0 tw:bottom-full tw:mb-2 tw:max-h-[min(50vh,24rem)] tw:overflow-y-auto tw:rounded-3xl tw:p-2 tw:shadow-[var(--p4-shadow-pop)]">
            {showHint && (
              <p className="tw:m-0 tw:px-3 tw:py-2 tw:text-sm tw:text-muted-foreground">
                {t("askHint")}
              </p>
            )}
            {showNoResults && (
              <p className="tw:m-0 tw:px-3 tw:py-2 tw:text-sm tw:text-muted-foreground">
                {t("askNoResults")}
              </p>
            )}
            <ul
              id="ask-listbox"
              role="listbox"
              aria-label={t("askSearchLabel")}
              className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0"
            >
              {options.map((option, i) => {
                const active = i === activeIndex;
                return (
                  <li key={option.kind === "tutor" ? "tutor" : option.result.entry.id}>
                    <button
                      type="button"
                      id={`ask-option-${i}`}
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(i)}
                      onClick={() => activate(option)}
                      className={cn(
                        "tw:flex tw:min-h-11 tw:w-full tw:items-center tw:gap-2 tw:rounded-xl tw:px-3 tw:py-2 tw:text-start tw:text-sm",
                        // UI/UX4: active/hover option violet tint
                        // (ink on violet-100 / #2e1065 dark, §2.3).
                        active
                          ? "tw:bg-[var(--p4-violet-100)] tw:text-foreground tw:dark:bg-[#2e1065]"
                          : "tw:bg-transparent tw:text-foreground tw:hover:bg-[var(--p4-violet-100)] tw:dark:hover:bg-[#2e1065]",
                      )}
                    >
                      {option.kind === "tutor" ? (
                        <>
                          <Sparkles
                            className="tw:size-5 tw:shrink-0 tw:text-brand-teal tw:dark:text-[#7fd4d8]"
                            aria-hidden="true"
                          />
                          <span dir="auto" className="tw:min-w-0 tw:flex-1 tw:truncate">
                            {tf("askTutorRow", { q: trimmed })}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="tw:min-w-0 tw:flex-1">
                            <span
                              dir="auto"
                              title={displayTitle(option.result)}
                              className="tw:block tw:truncate"
                            >
                              {displayTitle(option.result)}
                            </span>
                            {option.result.entry.secondary && (
                              <span
                                dir="auto"
                                className="tw:block tw:truncate tw:text-xs tw:text-muted-foreground"
                              >
                                {option.result.entry.secondary}
                              </span>
                            )}
                          </span>
                          {option.result.entry.typeLabelKey && (
                            <span className="tw:shrink-0 tw:rounded-full tw:border tw:border-border tw:px-2 tw:py-0.5 tw:text-xs tw:text-muted-foreground">
                              {t(option.result.entry.typeLabelKey)}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="p4-glass tw:group tw:flex tw:min-h-14 tw:items-center tw:gap-2 tw:rounded-full tw:px-4 tw:transition-shadow tw:duration-200 tw:focus-within:shadow-[var(--p4-glow)] tw:motion-reduce:transition-none">
          <Search className="tw:size-5 tw:shrink-0 tw:text-muted-foreground" aria-hidden="true" />
          <Sparkles
            className="tw:size-5 tw:shrink-0 tw:text-[var(--p4-accent-text)] tw:transition-transform tw:duration-200 tw:group-focus-within:rotate-12 tw:motion-reduce:transition-none"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            dir="auto"
            autoComplete="off"
            enterKeyHint="search"
            role="combobox"
            aria-expanded={open}
            aria-controls="ask-listbox"
            aria-activedescendant={activeIndex >= 0 ? `ask-option-${activeIndex}` : undefined}
            aria-label={t("askSearchLabel")}
            placeholder={t("askSearchPlaceholder")}
            value={query}
            onFocus={() => {
              setBuilt(true);
              setOpen(true);
            }}
            onBlur={(e) => {
              // Close only when focus leaves the whole bar, so option
              // and submit clicks still land.
              if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) {
                setOpen(false);
                setActiveIndex(-1);
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={onInputKeyDown}
            // text-base (>=16px) so iOS does not zoom on focus (§B.5).
            className="tw:min-w-0 tw:flex-1 tw:bg-transparent tw:text-base tw:text-foreground tw:outline-none"
          />
          <button
            type="button"
            aria-label={t("askSubmitLabel")}
            disabled={trimmed === ""}
            onClick={activateDefault}
            className="tw:flex tw:size-11 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:bg-[image:var(--p4-gradient-cta)] tw:text-white tw:shadow-[var(--p4-shadow-card)] tw:transition-transform tw:active:scale-[.98] tw:motion-reduce:transition-none tw:disabled:opacity-40"
          >
            <ArrowUp className="tw:size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
