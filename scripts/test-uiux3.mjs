// UI/UX Program 3 — DESIGN.md §G.2 suite. Real-module checks for the
// pure logic (next-action greeting + pickNextAction priority §E.1,
// ask-search normalisation/ranking/question detection §B.2-B.3,
// practice v2 migration simulation §E.4) plus source-pattern pins for
// the surfaces static analysis can verify (home counts/QUICK/CTA,
// AskBar visibility/placement, account menu, theme "system", sidebar
// badges/group disclosure, restart inline confirm, tutor ?q=
// prefill, no bank-loader imports, the 48 new i18n keys, and the new
// contrast pairs §0.8). Negative assertions pin the OLD pattern as
// gone, so the suite fails on pre-UI/UX3 code.
// Run: node scripts/test-uiux3.mjs  (exit 0 = all pass)
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

let failures = 0;
let total = 0;
function check(name, cond, detail = "") {
  total += 1;
  if (cond) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function read(rel) {
  return fs.readFileSync(join(ROOT, rel), "utf8");
}
function count(src, re) {
  return (src.match(re) ?? []).length;
}
// Body of `function fnName(` up to the next top-level-ish function.
function fnBody(src, fnName) {
  const start = src.indexOf(`function ${fnName}(`);
  if (start < 0) return "";
  const rest = src.slice(start);
  const next = rest.indexOf("\n  function ", 10);
  return next < 0 ? rest : rest.slice(0, next);
}

// Storage stub, installed BEFORE practice.ts is loaded (it touches
// localStorage only inside functions, same pattern as test-step2fixes).
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const { greetingKeyForHour, pickNextAction } = await import("../src/lib/next-action.ts");
const { normalizeSearchText, searchEntries, isQuestionLike } = await import("../src/lib/ask-search.ts");
const practice = await import("../src/lib/practice.ts");
const {
  PRACTICE_STATE_KEY,
  migratePracticeState,
  loadPracticeState,
  resolvePracticeInitial,
  isUnknownPracticeVersion,
  hasUnknownPracticeVersion,
} = practice;

// ================================================================
// §A.1 greeting boundaries (inclusive start): 05-11 morning,
// 12-16 afternoon, 17-20 evening, 21-04 night.
// ================================================================
for (const [hour, key] of [
  [4, "greetNight"],
  [5, "greetMorning"],
  [11, "greetMorning"],
  [12, "greetAfternoon"],
  [16, "greetAfternoon"],
  [17, "greetEvening"],
  [20, "greetEvening"],
  [21, "greetNight"],
  [0, "greetNight"],
  [23, "greetNight"],
]) {
  check(`greeting hour ${hour} -> ${key}`, greetingKeyForHour(hour) === key, greetingKeyForHour(hour));
}
check("greeting non-finite hour degrades to night, never throws", greetingKeyForHour(Number.NaN) === "greetNight");

// ================================================================
// §E.1 pickNextAction — exact priority, adjacencies + thresholds.
// ================================================================
const RESUME = { href: "/mock/zam4", label: "Resume ZamungKor", answered: 12, total: 60, deadlineTs: null };
const WEAK = { subject: "Maths", accuracy: 59, total: 10, href: "/practice?subject=maths" };
const ALL_SIGNALS = {
  returning: true,
  resume: RESUME,
  due: 3,
  fresh: 10,
  flashReviewed: 0,
  reviseCount: 9,
  weakest: WEAK,
  planDone: 5,
  nextTask: "Day 3 task",
  lastMockDaysAgo: 30,
  hasAttempts: true,
};

check(
  "next: brand-new (returning=false) beats every other signal -> practice",
  (() => {
    const a = pickNextAction({ ...ALL_SIGNALS, returning: false });
    return a.kind === "brand-new" && a.href === "/practice" && a.titleKey === "startHerePractice" && a.reasonKey === "startHereFresh";
  })(),
);
check(
  "next: live session beats due cards; verbatim label, untimed reason",
  (() => {
    const a = pickNextAction(ALL_SIGNALS);
    return (
      a.kind === "resume" &&
      a.href === "/mock/zam4" &&
      a.title === "Resume ZamungKor" &&
      a.titleKey === null &&
      a.reasonKey === "nextReasonResume" &&
      a.reasonParams.answered === 12 &&
      a.reasonParams.total === 60
    );
  })(),
);
check(
  "next: timed resume reason carries remaining minutes (ceil)",
  (() => {
    const now = 1_000_000;
    const a = pickNextAction({
      returning: true,
      resume: { ...RESUME, deadlineTs: now + 90_000 },
      nowTs: now,
    });
    return a.reasonKey === "nextReasonResumeTimed" && a.reasonParams.mins === 2;
  })(),
);
check(
  "next: hidden/unknown-scope resume (null) falls through to due",
  pickNextAction({ ...ALL_SIGNALS, resume: null }).kind === "due-cards",
);
check(
  "next: due > 0 beats revise; reason carries due count",
  (() => {
    const a = pickNextAction({ ...ALL_SIGNALS, resume: null });
    return a.href === "/flashcards" && a.titleKey === "startHereCards" && a.reasonKey === "nextReasonDue" && a.reasonParams.due === 3;
  })(),
);
check(
  "next: fresh cards do NOT count as due (due=0, fresh>0, reviewed>0 -> not due-cards)",
  pickNextAction({ returning: true, due: 0, fresh: 70, flashReviewed: 5, hasAttempts: false }).kind !== "due-cards",
);
check(
  "next: revise >= 5 beats weak subject",
  (() => {
    const a = pickNextAction({ ...ALL_SIGNALS, resume: null, due: 0 });
    return a.kind === "revise" && a.href === "/practice?mode=revise" && a.reasonKey === "nextReasonRevise" && a.reasonParams.n === 9;
  })(),
);
check(
  "next: revise = 4 falls through to weak subject",
  pickNextAction({ ...ALL_SIGNALS, resume: null, due: 0, reviseCount: 4 }).kind === "weak-subject",
);
check(
  "next: weak 59% over 10 questions fires with drill href + params",
  (() => {
    const a = pickNextAction({ ...ALL_SIGNALS, resume: null, due: 0, reviseCount: 0 });
    return (
      a.href === "/practice?subject=maths" &&
      a.titleKey === "nextActionDrill" &&
      a.reasonKey === "nextReasonWeak" &&
      a.reasonParams.accuracy === 59 &&
      a.reasonParams.total === 10
    );
  })(),
);
check(
  "next: weak at exactly 60% does NOT fire (falls to plan)",
  pickNextAction({ ...ALL_SIGNALS, resume: null, due: 0, reviseCount: 0, weakest: { ...WEAK, accuracy: 60 } }).kind === "plan",
);
check(
  "next: weak over only 9 questions does NOT fire (falls to plan)",
  pickNextAction({ ...ALL_SIGNALS, resume: null, due: 0, reviseCount: 0, weakest: { ...WEAK, total: 9 } }).kind === "plan",
);
check(
  "next: plan beats fresh cards; continue title when planDone > 0, task text carried",
  (() => {
    const a = pickNextAction({ ...ALL_SIGNALS, resume: null, due: 0, reviseCount: 0, weakest: null });
    return a.href === "/plan" && a.titleKey === "startHereContinuePlan" && a.reasonKey === "planNextLabel" && a.reasonText === "Day 3 task";
  })(),
);
check(
  "next: plan title is startHerePlan when planDone = 0",
  pickNextAction({ returning: true, planDone: 0, nextTask: "Day 1 task" }).titleKey === "startHerePlan",
);
check(
  "next: fresh cards fire only when flashReviewed = 0",
  (() => {
    const a = pickNextAction({ returning: true, fresh: 70, flashReviewed: 0, hasAttempts: true, lastMockDaysAgo: 30 });
    return a.kind === "fresh-cards" && a.href === "/flashcards" && a.reasonKey === "nextReasonFreshCards" && a.reasonParams.fresh === 70;
  })(),
);
check(
  "next: fresh cards skipped once any review exists (falls to mock)",
  pickNextAction({ returning: true, fresh: 70, flashReviewed: 1, hasAttempts: true, lastMockDaysAgo: 30 }).kind === "mock",
);
check(
  "next: no mock yet (lastMockDaysAgo null, has attempts) -> mock, none reason",
  (() => {
    const a = pickNextAction({ returning: true, hasAttempts: true, lastMockDaysAgo: null });
    return a.kind === "mock" && a.href === "/mock" && a.reasonKey === "nextReasonMockNone";
  })(),
);
check(
  "next: mock stale at exactly 7 days fires with days param",
  (() => {
    const a = pickNextAction({ returning: true, hasAttempts: true, lastMockDaysAgo: 7 });
    return a.kind === "mock" && a.reasonKey === "nextReasonMockStale" && a.reasonParams.days === 7;
  })(),
);
check(
  "next: mock 6 days ago does NOT fire (default practice)",
  pickNextAction({ returning: true, hasAttempts: true, lastMockDaysAgo: 6 }).kind === "practice",
);
check(
  "next: mock rule needs attempts (no attempts -> default, not mock)",
  pickNextAction({ returning: true, hasAttempts: false, lastMockDaysAgo: null }).kind === "practice",
);
check(
  "next: default returning action is practice + startHereReturning",
  (() => {
    const a = pickNextAction({ returning: true });
    return a.href === "/practice" && a.titleKey === "startHerePractice" && a.reasonKey === "startHereReturning";
  })(),
);
check(
  "next: empty/null/undefined/garbage inputs never throw and degrade to default",
  [undefined, null, {}, { resume: { href: "" }, weakest: { subject: 7 }, due: "x", reviseCount: Number.NaN }].every(
    (input) => pickNextAction(input).kind === "practice",
  ),
);

// ================================================================
// §B.2 search — normalisation, ranking, cap, type order, languages.
// ================================================================
check("search normalize: Latin diacritics + punctuation folded", normalizeSearchText("Café — Tajweed!") === "cafe tajweed", normalizeSearchText("Café — Tajweed!"));
check(
  "search normalize: Arabic ي/ك fold to Urdu ی/ک",
  normalizeSearchText("\u064A\u0643") === "\u06CC\u06A9",
  JSON.stringify(normalizeSearchText("\u064A\u0643")),
);
check(
  "search normalize: tatweel + harakat stripped",
  normalizeSearchText("\u06A9\u0640\u062A\u064E\u0627\u0628") === "\u06A9\u062A\u0627\u0628",
  JSON.stringify(normalizeSearchText("\u06A9\u0640\u062A\u064E\u0627\u0628")),
);
check("search normalize: non-string -> empty, never throws", normalizeSearchText(null) === "" && normalizeSearchText(42) === "");

const entry = (id, type, titles, extra = {}) => ({ id, type, href: `/${id}`, titles, ...extra });
const RANK_FIXTURE = [
  entry("substring", "note", { en: "Atajweedx" }),
  entry("token", "note", { en: "Basics of Tajweed" }),
  entry("prefix", "note", { en: "Tajweed Basics" }),
  entry("exact", "note", { en: "Tajweed" }),
  entry("nomatch", "note", { en: "Grammar" }),
];
check(
  "search ranking: exact > title-prefix > token-prefix > substring, non-match dropped",
  JSON.stringify(searchEntries(RANK_FIXTURE, "tajweed").map((r) => r.entry.id)) ===
    JSON.stringify(["exact", "prefix", "token", "substring"]),
  searchEntries(RANK_FIXTURE, "tajweed").map((r) => `${r.entry.id}:${r.score}`).join(","),
);
check(
  "search ranking: scores are 100 / 80 / 60+n / 40",
  JSON.stringify(searchEntries(RANK_FIXTURE, "tajweed").map((r) => r.score)) === JSON.stringify([100, 80, 61, 40]),
);
check(
  "search cap: 12 matches capped at 8 by default",
  searchEntries(Array.from({ length: 12 }, (_, i) => entry(`n${i}`, "note", { en: `Tajweed ${i}` })), "tajweed").length === 8,
);
check(
  "search type-order tiebreak: page < mock < track < practice < library < note < flashcard",
  (() => {
    const types = ["flashcard-category", "note", "library-subject", "practice-subject", "track", "mock", "page"];
    const fixture = types.map((t) => entry(t, t, { en: "Plan" }));
    return (
      JSON.stringify(searchEntries(fixture, "plan").map((r) => r.entry.type)) ===
      JSON.stringify(["page", "mock", "track", "practice-subject", "library-subject", "note", "flashcard-category"])
    );
  })(),
);
const TRILINGUAL = [
  entry("note:ikhfa", "note", { en: "Ikhfa Rules", roman: "Ikhfa ke Ahkam", ur: "\u0627\u062E\u0641\u0627 \u06A9\u06D2 \u0627\u062D\u06A9\u0627\u0645" }),
  entry("mock:zam4", "mock", { en: "ZamungKor 891 Mock 4", roman: "ZamungKor 891 Mock 4", ur: "ZamungKor 891 Mock 4" }),
];
check(
  "search: Urdu query matches title_ur",
  searchEntries(TRILINGUAL, "\u0627\u062E\u0641\u0627")[0]?.entry.id === "note:ikhfa",
);
check(
  "search: Arabic-script spelling (ك) matches Urdu title (ک)",
  searchEntries([entry("book", "note", { en: "Book", ur: "\u06A9\u062A\u0627\u0628" })], "\u0643\u062A\u0627\u0628")[0]?.entry.id === "book",
);
check(
  "search: Roman query matches title_roman",
  searchEntries(TRILINGUAL, "ahkam")[0]?.entry.id === "note:ikhfa",
);
check(
  "search: < 2 normalised chars -> no results",
  searchEntries(RANK_FIXTURE, "t").length === 0 && searchEntries(RANK_FIXTURE, " ! ").length === 0 && searchEntries(RANK_FIXTURE, "").length === 0,
);
check(
  "search: hidden mock absent from a visible-only fixture (and AskBar builds from VISIBLE_MOCKS, pinned below)",
  (() => {
    const visibleOnly = [entry("mock:zam4", "mock", { en: "ZamungKor Mock" })];
    return searchEntries(visibleOnly, "mock").every((r) => r.entry.id !== "mock:jc1");
  })(),
);
check(
  "search: malformed entries/input never throw",
  searchEntries(null, "tajweed").length === 0 &&
    searchEntries([null, { id: "x" }, entry("ok", "page", { en: "Tajweed" })], "tajweed").length === 1,
);

// §B.3 question detection (tutor row first vs last).
for (const q of ["What is ikhfa?", "what is ikhfa", "kya hai ikhfa", "\u06A9\u06CC\u0627 \u06C1\u06D2", "ikhfa kya hai\u061F", "How many surahs"]) {
  check(`question-like: ${JSON.stringify(q)}`, isQuestionLike(q) === true);
}
for (const q of ["tajweed rules", "zamungkor mock", "", "   "]) {
  check(`not question-like: ${JSON.stringify(q)}`, isQuestionLike(q) === false);
}
check("question-like: non-string never throws", isQuestionLike(null) === false && isQuestionLike(undefined) === false);

// ================================================================
// §E.4 practice migration simulation (real module + storage stub).
// ================================================================
const isValidSubject = (k) => ["islamiyat", "english", "urdu"].includes(k);
const OLD = { subjectKey: "islamiyat", round: 2, seed: 12345 };

check(
  "practice migrate: old single-object -> v2 map, entry verbatim",
  JSON.stringify(migratePracticeState(OLD, "english")) ===
    JSON.stringify({ version: 2, lastSubject: "islamiyat", entries: { islamiyat: { round: 2, seed: 12345 } } }),
);
store.clear();
store.set(PRACTICE_STATE_KEY, JSON.stringify(OLD));
check(
  "practice load: old shape loads as v2 map (existing session preserved)",
  JSON.stringify(loadPracticeState("english")) ===
    JSON.stringify({ version: 2, lastSubject: "islamiyat", entries: { islamiyat: { round: 2, seed: 12345 } } }),
);
check(
  "practice load: old shape rewritten to storage as v2 immediately",
  JSON.parse(store.get(PRACTICE_STATE_KEY)).version === 2 &&
    JSON.parse(store.get(PRACTICE_STATE_KEY)).entries.islamiyat.seed === 12345,
);
check(
  "practice: writing an english entry leaves the islamiyat entry intact (read-modify-write)",
  (() => {
    const stored = loadPracticeState("english");
    const next = { version: 2, lastSubject: "english", entries: { ...stored.entries, english: { round: 1, seed: 777 } } };
    store.set(PRACTICE_STATE_KEY, JSON.stringify(next));
    const reloaded = loadPracticeState("islamiyat");
    return reloaded.entries.islamiyat.seed === 12345 && reloaded.entries.english.seed === 777 && reloaded.lastSubject === "english";
  })(),
);
check(
  "practice resolve: bare URL restores lastSubject entry",
  JSON.stringify(resolvePracticeInitial("", loadPracticeState("islamiyat"), isValidSubject, 999)) ===
    JSON.stringify({ subjectKey: "english", round: 1, seed: 777 }),
);
check(
  "practice resolve: ?subject= restores that subject's entry",
  JSON.stringify(resolvePracticeInitial("islamiyat", loadPracticeState("english"), isValidSubject, 999)) ===
    JSON.stringify({ subjectKey: "islamiyat", round: 2, seed: 12345 }),
);
check(
  "practice resolve: valid subject with no entry starts fresh (round 0, fresh seed)",
  JSON.stringify(resolvePracticeInitial("urdu", loadPracticeState("english"), isValidSubject, 999)) ===
    JSON.stringify({ subjectKey: "urdu", round: 0, seed: 999 }),
);
store.set(PRACTICE_STATE_KEY, "{not json");
check(
  "practice load: corrupt JSON -> fresh map, no throw",
  JSON.stringify(loadPracticeState("urdu")) === JSON.stringify({ version: 2, lastSubject: "urdu", entries: {} }),
);
store.set(PRACTICE_STATE_KEY, JSON.stringify({ subjectKey: 7, round: "2", seed: "x" }));
check(
  "practice load: wrong-typed old shape -> fresh map",
  JSON.stringify(loadPracticeState("urdu")) === JSON.stringify({ version: 2, lastSubject: "urdu", entries: {} }),
);
check(
  "practice migrate: corrupt single v2 entry dropped, other subjects survive",
  (() => {
    const m = migratePracticeState(
      { version: 2, lastSubject: "english", entries: { islamiyat: { round: 2, seed: 1 }, english: { round: "x", seed: 2 } } },
      "urdu",
    );
    return m.entries.islamiyat.seed === 1 && !("english" in m.entries) && m.lastSubject === "english";
  })(),
);
check(
  "practice migrate: corrupt lastSubject falls back, entries survive",
  (() => {
    const m = migratePracticeState({ version: 2, lastSubject: 7, entries: { islamiyat: { round: 0, seed: 5 } } }, "urdu");
    return m.lastSubject === "urdu" && m.entries.islamiyat.seed === 5;
  })(),
);
check(
  "practice resolve: invalid lastSubject falls back to fallback subject entry",
  JSON.stringify(
    resolvePracticeInitial("", { version: 2, lastSubject: "nope", entries: { islamiyat: { round: 3, seed: 42 } } }, isValidSubject, 999),
  ) === JSON.stringify({ subjectKey: "islamiyat", round: 3, seed: 42 }),
);
const V3_RAW = JSON.stringify({ version: 3, lastSubject: "english", entries: { english: { round: 9, seed: 9 } } });
store.set(PRACTICE_STATE_KEY, V3_RAW);
check("practice: version > 2 recognised as unknown", isUnknownPracticeVersion(JSON.parse(V3_RAW)) === true && hasUnknownPracticeVersion() === true);
check(
  "practice load: version > 2 -> fresh in-memory map",
  JSON.stringify(loadPracticeState("islamiyat")) === JSON.stringify({ version: 2, lastSubject: "islamiyat", entries: {} }),
);
check("practice load: version > 2 storage byte-identical (never overwritten)", store.get(PRACTICE_STATE_KEY) === V3_RAW);
check(
  "practice: version 2 / old shape are NOT unknown versions",
  isUnknownPracticeVersion({ version: 2, entries: {} }) === false && isUnknownPracticeVersion(OLD) === false,
);

// ================================================================
// Source-pattern pins.
// ================================================================
const home = read("src/app/page.tsx");
const askBar = read("src/components/AskBar.tsx");
const askSearch = read("src/lib/ask-search.ts");
const nextAction = read("src/lib/next-action.ts");
const appShell = read("src/components/AppShell.tsx");
const topbar = read("src/components/ShellTopbar.tsx");
const sidebar = read("src/components/Sidebar.tsx");
const i18n = read("src/lib/i18n.tsx");
const qr = read("src/components/QuizRunner.tsx");
const tutor = read("src/app/tutor/page.tsx");
const practicePage = read("src/app/practice/page.tsx");

// --- §A home: counts line call unchanged, greeting, QUICK grid ---
check(
  "home counts line call unchanged (COUNTS + VISIBLE_COUNTS, five params)",
  home.includes(
    'tf("homeIntro", {\n          total: COUNTS.total,\n          notes: COUNTS.notes,\n          cards: COUNTS.cards,\n          tracks: VISIBLE_COUNTS.tracks,\n          mocks: VISIBLE_COUNTS.mocks,\n        })',
  ),
);
check(
  "home brand eyebrow span byte-identical (RTL pin)",
  home.includes('<span dir="ltr">ETEA Prep Library — KP Government Jobs</span>'),
);
check(
  "home greeting mount-gated via greetingKeyForHour(hour)",
  home.includes("{hour !== null ? t(greetingKeyForHour(hour)) : null}"),
);
check("home h1 is the launch question", home.includes('<h1 className="tw:text-3xl tw:font-bold">{t("homeLaunchQuestion")}</h1>'));
check("home streak chip only at streakDays >= 1", home.includes("stats && stats.streakDays >= 1"));
const quickBlock = home.slice(home.indexOf("const QUICK"), home.indexOf("export default function Home"));
check(
  "home QUICK: 8 hrefs in order (Practice, Mocks, ZamungKor, Flashcards, Library, Plan, Analysis, Tutor)",
  JSON.stringify([...quickBlock.matchAll(/href: "([^"]+)"/g)].map((m) => m[1])) ===
    JSON.stringify(["/practice", "/mock", "/zamungkor", "/flashcards", "/library", "/plan", "/analysis", "/tutor"]),
  [...quickBlock.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]).join(","),
);
check("home QUICK: ZamungKor card present with its desc key", quickBlock.includes('key: "zamungkor", descKey: "quickZamungkorDesc"'));
check(
  "home QUICK: Tracks card removed from the grid (sidebar/counts//tracks keep it)",
  !quickBlock.includes('"/tracks"') && !quickBlock.includes('key: "tracks"'),
);
check(
  "home card CTA: dark pill, full width, 44px (min-h-11), uniquely labelled",
  home.includes(
    'className="tw:mt-auto tw:inline-flex tw:min-h-11 tw:w-full tw:items-center tw:justify-center tw:rounded-full tw:bg-[var(--ink)] tw:px-4 tw:font-medium tw:text-[var(--paper)] tw:no-underline"',
  ) && home.includes('tf("homeCardOpen", { title: t(q.key) })'),
);
check(
  "home next-step primary CTA: dark pill 44px linking the recommendation",
  home.includes(
    'className="tw:inline-flex tw:min-h-11 tw:items-center tw:justify-center tw:rounded-full tw:bg-[var(--ink)] tw:px-5 tw:font-medium tw:text-[var(--paper)] tw:no-underline"',
  ) && home.includes("href={nextAction.href}"),
);
check(
  "home secondaries: existing pool minus the primary href",
  home.includes(".filter((a) => a.href !== nextAction.href)"),
);
check(
  "home flashcard card uses cardFlashDue (cardsDueNew stays at its 2 sites)",
  home.includes('tf("cardFlashDue"') && count(home, /tf\("cardsDueNew"/g) === 2,
);

// --- §B AskBar: visibility, placement, combobox, entry sources ---
check(
  "askbar hidden on /practice, /mock/<id>, /tutor (mock list keeps it)",
  askBar.includes('return pathname !== "/practice" && !pathname.startsWith("/mock/") && pathname !== "/tutor";'),
);
check("askbar wrapper fixed z-30 (below player z-40)", askBar.includes('"tw:pointer-events-none tw:fixed tw:inset-x-0 tw:z-30 tw:px-3"'));
check(
  "askbar safe-area bottom + player offset when a track is loaded",
  askBar.includes('"calc(84px + env(safe-area-inset-bottom))"') && askBar.includes('"calc(12px + env(safe-area-inset-bottom))"'),
);
check(
  "askbar desktop sidebar offset via logical padding",
  askBar.includes('collapsed ? "tw:md:ps-16" : "tw:md:ps-64"'),
);
check(
  "appshell spacer: 88px + safe-area, only where the bar is visible, after Footer, bar after spacer",
  appShell.includes('style={{ height: "calc(88px + env(safe-area-inset-bottom))" }}') &&
    appShell.includes("{askBarVisible(pathname) && (") &&
    appShell.indexOf("<Footer />") < appShell.indexOf("askBarVisible(pathname)") &&
    appShell.indexOf("askBarVisible(pathname)") < appShell.indexOf("<AskBar"),
);
check(
  "askbar combobox pattern (aria-expanded/controls/activedescendant + listbox)",
  askBar.includes('role="combobox"') &&
    askBar.includes("aria-expanded={open}") &&
    askBar.includes('aria-controls="ask-listbox"') &&
    askBar.includes("aria-activedescendant=") &&
    askBar.includes('role="listbox"'),
);
check(
  "askbar options + submit are 44px targets",
  askBar.includes('"tw:flex tw:min-h-11 tw:w-full') && askBar.includes("tw:flex tw:size-11 tw:shrink-0"),
);
check(
  "askbar tutor row first for questions, last otherwise, /tutor?q= hand-off",
  askBar.includes("isQuestionLike(query)") &&
    askBar.includes('? [{ kind: "tutor" }, ...resultOptions]') &&
    askBar.includes(': [...resultOptions, { kind: "tutor" }]') &&
    askBar.includes("`/tutor?q=${encodeURIComponent(trimmed)}`"),
);
check(
  "askbar index: visible mocks/tracks only, English note deep link",
  askBar.includes("for (const mock of VISIBLE_MOCKS)") &&
    askBar.includes("for (const trackDef of VISIBLE_TRACKS)") &&
    !/\bMOCKS\b/.test(askBar) &&
    askBar.includes("`/library?subject=${enc(subject)}&q=${enc(note.title)}`"),
);
check(
  "no bank-loader imports in AskBar / ask-search / next-action",
  [askBar, askSearch, nextAction].every((src) => !src.includes("loadBank") && !src.includes("loadAllQuestions")),
);

// --- §D account menu + theme "system" ---
check(
  "menu button: 44px, aria-haspopup + aria-expanded + labelled",
  topbar.includes('className="tw:size-11"') &&
    topbar.includes('aria-haspopup="true"') &&
    topbar.includes("aria-expanded={menuOpen}") &&
    topbar.includes('aria-label={t("accountMenuLabel")}'),
);
check(
  "menu panel: end-0 (RTL-correct), 288px capped to viewport",
  topbar.includes("tw:absolute tw:end-0 tw:top-full tw:z-50") && topbar.includes("tw:w-72 tw:max-w-[calc(100vw-24px)]"),
);
check(
  "menu Escape closes + focus returns; pointerdown outside closes",
  topbar.includes('if (e.key !== "Escape") return;') &&
    topbar.includes("menuBtnRef.current?.focus()") &&
    topbar.includes('document.addEventListener("pointerdown", onPointerDown)') &&
    topbar.includes("!menuWrapRef.current.contains(e.target as Node)"),
);
check(
  "menu segmented controls: aria-pressed + 44px pills, setLang + setThemePref in-file",
  topbar.includes("aria-pressed={lang === o.value}") &&
    topbar.includes("aria-pressed={themePref === value}") &&
    topbar.includes('"tw:flex tw:min-h-11 tw:min-w-0 tw:flex-1') &&
    topbar.includes("onClick={() => setLang(o.value)}") &&
    topbar.includes("onClick={() => setThemePref(value)}"),
);
check(
  "menu replaces select + toggle (no <select>, no setTheme( call in topbar)",
  !topbar.includes("<select\n") && !topbar.includes("<select ") && !/setTheme\(/.test(topbar),
);
check(
  "menu honest local-only note + plan/analysis links close on click",
  topbar.includes('t("menuLocalNote")') && count(topbar, /onClick=\{\(\) => setMenuOpen\(false\)\}/g) === 2,
);
check(
  "theme pref: ThemePref type + system honoured from storage, absent/invalid -> system",
  i18n.includes('export type ThemePref = Theme | "system";') &&
    i18n.includes('th === "light" || th === "dark" || th === "system" ? th : "system"'),
);
check(
  "theme listener: prefers-color-scheme change updates resolved only under system, removed on unmount",
  i18n.includes('window.matchMedia?.("(prefers-color-scheme: dark)")') &&
    i18n.includes('if (themePrefRef.current === "system") setThemeState(e.matches ? "dark" : "light");') &&
    i18n.includes('mq.addEventListener("change", onChange);') &&
    i18n.includes('mq.removeEventListener("change", onChange);'),
);
check(
  "theme write: pref persisted, never the resolved value; dataset.theme stays resolved",
  i18n.includes('safeWrite("etea_theme_next", themePref);') &&
    !i18n.includes('safeWrite("etea_theme_next", theme);') &&
    i18n.includes("document.documentElement.dataset.theme = theme;"),
);
check(
  "theme setTheme alias kept for existing callers",
  i18n.includes("const setTheme = (t: Theme) => setThemePref(t);"),
);
check(
  "backup import guard accepts system theme",
  read("src/lib/tracking.ts").includes('pref.theme === "light" || pref.theme === "dark" || pref.theme === "system"'),
);

// --- §C sidebar badges + group disclosure ---
check(
  "sidebar group toggle: aria-expanded/controls/label, 44px, active group cannot collapse",
  sidebar.includes("aria-expanded={expanded}") &&
    sidebar.includes("aria-controls={listId}") &&
    sidebar.includes('aria-label={tf("navGroupToggle", { group: t(g.key) })}') &&
    sidebar.includes('"tw:flex tw:min-h-11 tw:w-full') &&
    sidebar.includes("disabled={hasActive || query !== \"\"}") &&
    sidebar.includes('const expanded = collapsed || query !== "" || hasActive || !groupCollapsed[g.id];'),
);
check(
  "sidebar due badge: flashcards only, due > 0, teal pill + navDueBadge label",
  sidebar.includes('const dueBadge = href === "/flashcards" && due !== null && due > 0;') &&
    sidebar.includes('<span className="badge teal tw:ms-auto" aria-label={tf("navDueBadge", { n: due })}>'),
);
check(
  "sidebar collapsed rail: amber dot + due count in the link label",
  sidebar.includes("tw:size-2 tw:rounded-full tw:bg-[var(--amber)]") &&
    sidebar.includes("`${t(key)} — ${tf(\"navDueBadge\", { n: due })}`"),
);
check(
  "sidebar ZamungKor 891 info badge by href check; LINKS entry unchanged",
  sidebar.includes('{!collapsed && href === "/zamungkor" && (') &&
    sidebar.includes('<span className="sbadge sbadge-info tw:ms-auto">') &&
    sidebar.includes('<span dir="ltr">891</span>') &&
    sidebar.includes('{ href: "/zamungkor", key: "zamungkor", Icon: ScrollText, group: "study" }'),
);

// --- §E.3 restart inline confirm ---
const restartBody = fnBody(qr, "restart");
check("restart: no window.confirm anywhere in QuizRunner", !qr.includes("window.confirm"));
check(
  "restart: first click arms inline, cancel disarms, confirm runs restart",
  qr.includes("onClick={() => setRestartArmed(true)}") &&
    qr.includes("onClick={() => setRestartArmed(false)}") &&
    qr.includes('<button className="secondary" onClick={restart}>') &&
    qr.includes('{t("restartConfirm")}') &&
    qr.includes('{t("restartConfirmAction")}'),
);
check(
  "restart confirm: clears session/deadline, returns to disclosure, keeps setNow(fresh)",
  restartBody.includes("clearSession(scope);") &&
    restartBody.includes("setDeadlineTs(null);") &&
    restartBody.includes("setStarted(false);") &&
    restartBody.includes('setStoredCheck({ status: "none", session: null });') &&
    restartBody.includes("setNow(fresh);"),
);
check(
  "restart confirm: does NOT set a new deadline (beginFresh owns it)",
  !restartBody.includes("setDeadlineTs(timed") &&
    fnBody(qr, "beginFresh").includes("setDeadlineTs(timed ? fresh + minutes * 60 * 1000 : null);"),
);

// --- §B.3 tutor ?q= prefill, never auto-sends ---
const qEffect = tutor.slice(tutor.indexOf('const qParam = search.get("q")'), tutor.indexOf("return (", tutor.indexOf('const qParam = search.get("q")')));
check(
  "tutor ?q=: read, trimmed, capped at 1000, ref-guarded prefill + focus",
  tutor.includes('const qParam = search.get("q") ?? "";') &&
    qEffect.includes("const q = qParam.trim().slice(0, 1000);") &&
    qEffect.includes("autoQRef.current === q") &&
    qEffect.includes("setInput(q);") &&
    qEffect.includes('document.getElementById("tutor-ask-input")?.focus();') &&
    tutor.includes('id="tutor-ask-input"'),
);
check("tutor ?q=: effect never auto-sends", qEffect !== "" && !qEffect.includes("send("));

// --- §E.4 practice page write/switch contract ---
check(
  "practice page: read-modify-write whole v2 map, unknown version skips writes",
  practicePage.includes("if (hasUnknownPracticeVersion()) return;") &&
    practicePage.includes("entries: { ...stored.entries, [subjectKey]: { round, seed } }") &&
    practicePage.includes("safeWrite(PRACTICE_STATE_KEY, JSON.stringify(next));"),
);
check(
  "practice page: subject switch restores that subject's stored round/seed",
  practicePage.includes("const resolved = resolvePracticeInitial(") &&
    practicePage.includes("loadPracticeState(nextKey)") &&
    practicePage.includes("setRound(resolved.round);") &&
    practicePage.includes("setSeed(resolved.seed);"),
);

// --- §F i18n: the 48 new keys, all three languages, placeholders ---
const NEW_KEYS = [
  "greetMorning", "greetAfternoon", "greetEvening", "greetNight", "homeLaunchQuestion",
  "homeStreakLine", "nextReasonResume", "nextReasonResumeTimed", "nextReasonDue",
  "nextReasonRevise", "nextActionDrill", "nextReasonWeak", "nextReasonFreshCards",
  "nextReasonMockNone", "nextReasonMockStale", "quickZamungkorDesc", "homeCardOpen",
  "cardSubjectsCount", "cardPracticeWeak", "cardPracticeFresh", "cardLastMock",
  "cardNoMockYet", "cardMocksTrusted", "cardZamCurrent", "cardZamPrevious",
  "cardFlashDue", "cardFlashReviewed", "cardLibrarySubjects", "cardLibraryRecall",
  "cardPlanRemaining", "cardAccuracy", "cardTutorLibrary", "cardTutorAskBar",
  "askSearchPlaceholder", "askSearchLabel", "askTutorRow", "askNoResults",
  "askTypeNote", "askTypePage", "askHint", "askSubmitLabel", "accountMenuLabel",
  "themeLabel", "themeSystem", "menuLocalNote", "navGroupToggle", "navDueBadge",
  "restartConfirmAction",
];
check("i18n: exactly 48 new keys listed", NEW_KEYS.length === 48);
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
// STRINGS parser: same entry-span approach as test-i18n/test-idiomatic-urdu
// (entries may be single-line or multi-line).
function parseStrings(src) {
  const start = src.indexOf("const STRINGS");
  const open = src.indexOf("{", start);
  let depth = 0;
  let inStr = null;
  let esc = false;
  let end = -1;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === inStr) inStr = null;
    } else if (ch === '"' || ch === "'" || ch === "`") inStr = ch;
    else if (ch === "/" && src[i + 1] === "/") i = src.indexOf("\n", i);
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) { end = i; break; }
    }
  }
  const objText = src.slice(open, end + 1);
  const entries = {};
  const starts = [...objText.matchAll(/^  ([A-Za-z0-9_]+): \{/gm)];
  for (let i = 0; i < starts.length; i++) {
    const span = objText.slice(starts[i].index, i + 1 < starts.length ? starts[i + 1].index : objText.length);
    const entry = {};
    for (const lang of ["en", "roman", "ur"]) {
      const vm = new RegExp(`${lang}: "((?:\\\\.|[^"\\\\])*)"`).exec(span);
      if (vm) entry[lang] = vm[1];
    }
    entries[starts[i][1]] = entry;
  }
  return entries;
}
const STRINGS = parseStrings(i18n);
for (const key of NEW_KEYS) {
  const e = STRINGS[key];
  check(
    `i18n new key ${key}: en+roman+ur present, placeholders identical`,
    e !== undefined && e.en !== undefined && e.roman !== undefined && e.ur !== undefined &&
      placeholders(e.en) === placeholders(e.roman) && placeholders(e.en) === placeholders(e.ur),
    e ? JSON.stringify(e).slice(0, 120) : "entry not found",
  );
}
check(
  "i18n: STRINGS key count is 760 (712 + 48)",
  Object.keys(STRINGS).length === 760,
  `got ${Object.keys(STRINGS).length}`,
);

// --- §0.8 new contrast pairs (WCAG formula, as test-contrast) ---
function luminance(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
check("contrast: ink pill light (--paper #fdfbf1 on --ink #1b272b) >= 14:1", contrast("#fdfbf1", "#1b272b") >= 14, contrast("#fdfbf1", "#1b272b").toFixed(2));
check("contrast: ink pill dark (#10191c on #e8efef) >= 15:1", contrast("#10191c", "#e8efef") >= 15, contrast("#10191c", "#e8efef").toFixed(2));
check("contrast: info badge light (#1e40af on #dbeafe) >= 7:1", contrast("#1e40af", "#dbeafe") >= 7, contrast("#1e40af", "#dbeafe").toFixed(2));
check("contrast: info badge dark (#bfdbfe on #172554) >= 10:1", contrast("#bfdbfe", "#172554") >= 10, contrast("#bfdbfe", "#172554").toFixed(2));
check("contrast: check green light (#1e7d46 on white) >= 5:1", contrast("#1e7d46", "#ffffff") >= 5, contrast("#1e7d46", "#ffffff").toFixed(2));
check("contrast: check green dark (#4cc38a on #182628) >= 7:1", contrast("#4cc38a", "#182628") >= 7, contrast("#4cc38a", "#182628").toFixed(2));
check(
  "home check icon uses the pinned green pair; 891 badge uses sbadge-info",
  home.includes("tw:text-[#1e7d46] tw:dark:text-[#4cc38a]") && home.includes('<span className="sbadge sbadge-info">'),
);

if (failures > 0) {
  console.log(`\n${failures} of ${total} UIUX3 checks FAILED`);
  process.exit(1);
}
console.log(`\nAll ${total} UIUX3 checks passed`);
