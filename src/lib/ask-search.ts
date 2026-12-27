// UI/UX Program 3 — Ask-or-search matching/ranking (DESIGN.md §B.1-B.3, §E.2).
//
// Pure logic only: NO imports at all (in particular no data.ts and no bank
// loader). The AskBar component builds the entry list from metadata already
// in the shell bundle (notes/mocks/tracks/subjects/categories/pages) and
// passes it in; this module only normalises, scores and ranks. Deterministic
// (no clock or randomness) and importable by plain-node tests via
// type-stripping (no enums, namespaces, parameter properties or aliases).
//
// Entry shape (built by AskBar, consumed here + by AskBar's renderer):
//   id           stable unique id, e.g. "note:<subject>:<en title>",
//                "mock:zam4", "page:/plan" — also the final sort tiebreak.
//   type         one of SearchEntryType; drives the type-order tiebreak.
//   href         deep link the result opens (English q for notes, §B.1).
//   titles       display/search title variants by UI language. Notes and
//                mocks carry en+roman+ur; tracks/library subjects are
//                English-only in the data; pages carry only the current UI
//                language (filled into whichever slot matches). The
//                renderer shows titles[lang] ?? titles.en ?? first present.
//   searchTerms  extra searchable strings that are never displayed, e.g. a
//                practice subject's bank key ("drawing_pe").
//   secondary    optional muted second line (a note's subject), display only.
//   typeLabelKey optional i18n key for the type badge (askTypeNote,
//                askTypePage, or a reused section key like "mocks").
// A result wraps the entry untouched plus its score, so the renderer keeps
// full access to href/type/variants without this module knowing about i18n.

export type SearchEntryType =
  | "page"
  | "mock"
  | "track"
  | "practice-subject"
  | "library-subject"
  | "note"
  | "flashcard-category";

/** Tiebreak order after score (§B.2): pages first, flashcard categories last. */
export const SEARCH_TYPE_ORDER: readonly SearchEntryType[] = [
  "page",
  "mock",
  "track",
  "practice-subject",
  "library-subject",
  "note",
  "flashcard-category",
];

export type SearchTitleVariants = {
  en?: string | null;
  roman?: string | null;
  ur?: string | null;
};

export type SearchEntry = {
  id: string;
  type: SearchEntryType;
  href: string;
  titles: SearchTitleVariants;
  searchTerms?: readonly string[];
  secondary?: string | null;
  typeLabelKey?: string | null;
};

export type SearchResult = {
  entry: SearchEntry;
  /** Best variant score: 100 exact, 80 title-prefix, 60+n token-prefix,
   *  40 substring, or 10 x matched tokens (partial, multi-token only). */
  score: number;
  /** Raw (unnormalised) title/search-term variant that produced the score. */
  matchedTitle: string;
  /** Language-neutral display fallback: titles.en ?? roman ?? ur ??
   *  matchedTitle. Also the title used for the alphabetical tiebreak. */
  displayTitle: string;
};

// Arabic-script folding (§B.2), written with escapes so the exact code
// points are unambiguous in source:
//   remove tatweel U+0640, harakat U+064B-U+0652 and U+0670,
//   remove ZWNJ U+200C / ZWJ U+200D (joining, not splitting, the word),
//   map U+064A (Arabic yeh) -> U+06CC (Urdu yeh),
//       U+0643 (Arabic kaf) -> U+06A9 (Urdu kaf),
//       U+0629 (teh marbuta) -> U+06C1 (heh goal),
//       U+0623/U+0625/U+0622 (alef with hamza/madda) -> U+0627 (alef).
const ARABIC_STRIP = /[\u0640\u064B-\u0652\u0670\u200C\u200D]/g;
const ARABIC_FOLD: Record<string, string> = {
  "\u064A": "\u06CC",
  "\u0643": "\u06A9",
  "\u0629": "\u06C1",
  "\u0623": "\u0627",
  "\u0625": "\u0627",
  "\u0622": "\u0627",
};
const ARABIC_FOLD_RE = /[\u0622\u0623\u0625\u0629\u0643\u064A]/g;

function foldArabicScript(s: string): string {
  return s
    .replace(ARABIC_STRIP, "")
    .replace(ARABIC_FOLD_RE, (ch) => ARABIC_FOLD[ch] ?? ch);
}

/**
 * Normalise text for matching (§B.2): lowercase, Arabic-script folding,
 * NFKD + strip combining marks (Latin diacritics), then every run of
 * non-letter/non-digit characters becomes a single space, trimmed.
 * Tokens are the result split on space.
 *
 * Folding runs both before and after NFKD: before, so precomposed alef
 * forms map to plain alef instead of decomposing into alef + a combining
 * hamza that would split the word; after, so letters NFKD decomposes
 * (e.g. U+0626 -> U+064A + hamza) still fold to their Urdu form. Both
 * passes are idempotent, so the result is the §B.2 normal form.
 *
 * Never throws: non-string input normalises to "".
 */
export function normalizeSearchText(value: unknown): string {
  if (typeof value !== "string" || value === "") return "";
  const lowered = value.toLowerCase();
  const folded = foldArabicScript(lowered);
  const decomposed = folded.normalize("NFKD").replace(/\p{M}/gu, "");
  const refolded = foldArabicScript(decomposed);
  return refolded.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function tokensOf(normalized: string): string[] {
  return normalized === "" ? [] : normalized.split(" ");
}

/**
 * Score one normalised title variant against the normalised query (§B.2).
 * Returns the best applicable score, or 0 for no match:
 *   exact title == query                       -> 100
 *   title starts with query                    -> 80
 *   every query token prefixes a title token   -> 60 + matched token count
 *   title contains query as substring          -> 40
 *   partial token-prefix overlap (>=2 query
 *     tokens, >=1 matched)                     -> 10 x matched query tokens
 * Query tokens are deduplicated before counting, so repeating a word in the
 * query cannot inflate the score. No fuzzy/edit-distance matching in v1.
 */
function scoreVariant(
  title: string,
  query: string,
  queryTokens: string[],
): number {
  if (title === "" || query === "") return 0;
  if (title === query) return 100;

  let best = 0;
  if (title.startsWith(query)) best = 80;

  const titleTokens = tokensOf(title);
  let matched = 0;
  for (const qt of queryTokens) {
    if (titleTokens.some((tt) => tt.startsWith(qt))) matched += 1;
  }
  if (matched === queryTokens.length && matched > 0) {
    best = Math.max(best, 60 + matched);
  } else if (queryTokens.length >= 2 && matched >= 1) {
    best = Math.max(best, 10 * matched);
  }

  if (title.includes(query)) best = Math.max(best, 40);
  return best;
}

function variantStrings(entry: SearchEntry): string[] {
  const out: string[] = [];
  const titles =
    entry.titles && typeof entry.titles === "object" ? entry.titles : {};
  // Fixed variant order (en, roman, ur, then search terms) so equal-scoring
  // variants resolve deterministically to the first one listed here.
  for (const v of [titles.en, titles.roman, titles.ur]) {
    if (typeof v === "string" && v.trim() !== "") out.push(v);
  }
  if (Array.isArray(entry.searchTerms)) {
    for (const v of entry.searchTerms) {
      if (typeof v === "string" && v.trim() !== "") out.push(v);
    }
  }
  return out;
}

function displayTitleOf(entry: SearchEntry, matchedTitle: string): string {
  const titles =
    entry.titles && typeof entry.titles === "object" ? entry.titles : {};
  for (const v of [titles.en, titles.roman, titles.ur]) {
    if (typeof v === "string" && v.trim() !== "") return v;
  }
  return matchedTitle;
}

function typeRank(type: unknown): number {
  const idx = SEARCH_TYPE_ORDER.indexOf(type as SearchEntryType);
  return idx === -1 ? SEARCH_TYPE_ORDER.length : idx;
}

/**
 * Search entries for a query (§B.2). The query needs at least 2 normalised
 * (non-space) characters, otherwise there are no results. Each entry scores
 * as the best of its title variants + search terms; zero-score entries are
 * dropped. Sort: score desc, then type order (page, mock, track,
 * practice-subject, library-subject, note, flashcard-category), then display
 * title ascending by code unit, then id ascending (final deterministic
 * tiebreak). Capped at `limit` results (default 8, §B.2).
 *
 * Never throws and never mutates the input: malformed entries (non-object,
 * missing/blank href, no usable title variant) are skipped, and a
 * non-array `entries` or non-string `query` yields [].
 */
export function searchEntries(
  entries: readonly SearchEntry[] | null | undefined,
  query: string,
  limit: number = 8,
): SearchResult[] {
  if (!Array.isArray(entries)) return [];
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.replace(/ /g, "").length < 2) return [];
  const cap =
    typeof limit === "number" && Number.isFinite(limit)
      ? Math.floor(limit)
      : 8;
  if (cap <= 0) return [];

  const queryTokens = [...new Set(tokensOf(normalizedQuery))];
  const results: SearchResult[] = [];

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    if (typeof entry.href !== "string" || entry.href.trim() === "") continue;
    let bestScore = 0;
    let matchedTitle = "";
    for (const variant of variantStrings(entry)) {
      const score = scoreVariant(
        normalizeSearchText(variant),
        normalizedQuery,
        queryTokens,
      );
      if (score > bestScore) {
        bestScore = score;
        matchedTitle = variant;
        if (bestScore === 100) break;
      }
    }
    if (bestScore <= 0) continue;
    results.push({
      entry,
      score: bestScore,
      matchedTitle,
      displayTitle: displayTitleOf(entry, matchedTitle),
    });
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const rankDiff = typeRank(a.entry.type) - typeRank(b.entry.type);
    if (rankDiff !== 0) return rankDiff;
    if (a.displayTitle < b.displayTitle) return -1;
    if (a.displayTitle > b.displayTitle) return 1;
    const aId = typeof a.entry.id === "string" ? a.entry.id : "";
    const bId = typeof b.entry.id === "string" ? b.entry.id : "";
    if (aId < bId) return -1;
    if (aId > bId) return 1;
    return 0;
  });

  return results.slice(0, cap);
}

// First-token question words (§B.3): English, Roman Urdu and Urdu script.
// Urdu forms are stored pre-normalised; isQuestionLike normalises the query
// before comparing, so Arabic-script spellings (e.g. with U+064A) fold to
// these forms and match too.
const QUESTION_FIRST_TOKENS: ReadonlySet<string> = new Set([
  "what",
  "how",
  "why",
  "when",
  "where",
  "which",
  "who",
  "kya",
  "kaise",
  "kyun",
  "kab",
  "kahan",
  "کیا",
  "کیسے",
  "کیوں",
  "کب",
  "کہاں",
]);

/**
 * Whether a query looks like a question for the tutor (§B.3): it ends with
 * "?" or the Urdu question mark "؟" (U+061F), or its first normalised token
 * is a listed English/Roman/Urdu question word. Question-like queries list
 * the tutor row first; all others list it last. Never throws.
 */
export function isQuestionLike(query: unknown): boolean {
  if (typeof query !== "string") return false;
  const trimmed = query.trim();
  if (trimmed === "") return false;
  if (trimmed.endsWith("?") || trimmed.endsWith("\u061F")) return true;
  const first = tokensOf(normalizeSearchText(trimmed))[0];
  return first !== undefined && QUESTION_FIRST_TOKENS.has(first);
}
