// UI/UX safe-wins tests (U1 program) — plain node, no dependencies.
// Source-pattern checks for the 12 approved safe wins (SW1–SW12) plus
// the conditional SW13, from ~/workspace/u1-idiomatic-urdu/UI-AUDIT.md
// §11. Each item has at least one assertion; negative assertions pin
// the OLD pattern as gone, so the suite fails on pre-change code.
// Presentation/attribute/ARIA-only changes: no behaviour, wording,
// data-flow, or brand change is asserted (or permitted) here.
// Run: node scripts/test-uiux.mjs  (exit 0 = all pass)
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

let failures = 0;
function check(name, cond, detail = "") {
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

// True when `needle` is wrapped by the given dir within the preceding
// `windowChars` characters (covers both single-line and multi-line
// wrapper spans), and no other dir attribute intervenes.
function wrappedBy(src, needle, dir, windowChars = 60) {
  const i = src.indexOf(needle);
  if (i < 0) return false;
  const window = src.slice(Math.max(0, i - windowChars), i);
  const dirs = [...window.matchAll(/dir="(ltr|auto|rtl)"/g)].map((m) => m[1]);
  return dirs.length > 0 && dirs[dirs.length - 1] === dir;
}

const css = read("src/app/globals.css");
const qr = read("src/components/QuizRunner.tsx");
const sidebar = read("src/components/Sidebar.tsx");
const topbar = read("src/components/ShellTopbar.tsx");
const pwa = read("src/components/PwaInstall.tsx");
const badge = read("src/components/ui/badge.tsx");
const charts = read("src/components/AnalysisCharts.tsx");
const player = read("src/components/StickyPlayer.tsx");
const home = read("src/app/page.tsx");
const analysis = read("src/app/analysis/page.tsx");
const library = read("src/app/library/page.tsx");
const issues = read("src/app/issues/page.tsx");
const practice = read("src/app/practice/page.tsx");
const mockRun = read("src/app/mock/[id]/page.tsx");
const flashcards = read("src/app/flashcards/page.tsx");
const topics = read("src/app/topics/page.tsx");
const review = read("src/app/review/page.tsx");

// ---- SW1: reveal box conditional green/red by pickedCorrect ----
// UI/UX5 — DELIBERATE: reveal is arch-note success/error.
check(
  "SW1: reveal box is green only when pickedCorrect",
  qr.includes('<div className={`arch-note ${pickedCorrect ? "arch-note-success" : "arch-note-error"}`}>'),
);
check("SW1: no unconditional success reveal box remains", !qr.includes('<div className="arch-note arch-note-success">'));
check("SW1: pickedCorrect is still computed from picked vs correctIndex", qr.includes("const pickedCorrect = picked !== null && picked === q.correctIndex;"));

// ---- SW2: picked CSS rule ----
// UI/UX5 — DELIBERATE: .arch-option.picked = teal border + tint
// fill-sweep; --teal itself is theme-aware (#0b5f56/#4fb3a9), so no
// dark override is needed. Legacy .opt mirrors the same states.
check("SW2: .arch-option.picked rule is teal border + fill sweep", css.includes(".arch-option.picked { border-color: var(--teal); background-size: 100% 100%; }"));
check("SW2: .opt.picked legacy rule mirrors teal", css.includes(".opt.picked { border-color: var(--teal); background-size: 100% 100%; }"));
check("SW2: picked-correct/wrong rules untouched", css.includes(".arch-option.picked-correct {") && css.includes("border-color: var(--green);") && css.includes(".arch-option.picked-wrong {") && css.includes("border-color: var(--red);"));

// ---- SW3: sentence wrappers dir="ltr" -> dir="auto" (9 cited spans) ----
const sentenceSites = [
  ["quiz prestartReviewed", qr, 'tf("prestartReviewed"'],
  ["quiz prestartProvisional", qr, 'tf("prestartProvisional"'],
  ["quiz firstPassAccuracyLine", qr, 'tf("firstPassAccuracyLine"'],
  ["quiz provisionalContentLine", qr, 'tf("provisionalContentLine"'],
  ["quiz yourAnswerLine", qr, 'tf("yourAnswerLine"'],
  ["quiz correctAnswerLine", qr, 'tf("correctAnswerLine"'],
  ["analysis filteredNote", analysis, 'tf("filteredNote"'],
  ["library libraryMatchCountQuery", library, 'tf("libraryMatchCountQuery"'],
  ["library libraryMatchCount", library, 'tf("libraryMatchCount", {'],
];
for (const [label, src, needle] of sentenceSites) {
  check(`SW3: ${label} wrapper is dir="auto"`, wrappedBy(src, needle, "auto"));
}
check("SW3: lri() isolation kept on interpolated answers", qr.includes("answer: lri(q.options[picked])") && qr.includes("answer: lri(q.options[q.correctIndex])") && library.includes("q: lri(query.trim())"));
// §10 guards: numeric-label isolation is deliberate and untouched.
check("SW3 guard: prestartQuestions (numeric label) stays dir=ltr", wrappedBy(qr, 'tf("prestartQuestions"', "ltr"));
check("SW3 guard: policy note stays dir=ltr", qr.includes('<span dir="ltr">{scoring.policyNote}</span>'));
check("SW3 guard: quiz timer stays dir=ltr", /<span dir="ltr">\s*\{mm\}:\{ss\}/.test(qr));

// ---- SW4: .alert borders are logical (border-inline-start) ----
// W4 (UI/UX Program 2) — deliberate assertion update: the light alert
// border colour changed var(--amber) -> #b45309 (brand amber is 2.10:1
// vs a white card, below the 3:1 non-text bar; #b45309 is 5.02:1).
// The logical-property intent this pin exists for is unchanged, and the
// dark override keeps brand amber (7.41:1 vs the dark card).
// UI/UX5: quiet note = 3px inline-start rule, amber-text (AA both
// themes via token), no dark override needed.
check("SW4: .alert uses border-inline-start", css.includes("border-inline-start: 3px solid var(--amber-text);"));
check("SW4: .arch-note uses border-inline-start teal rule", css.includes("border-inline-start: 3px solid var(--teal);") && css.includes(".arch-note-warning { border-inline-start-color: var(--amber-text);"));
check("SW4: .alert.red/.green use border-inline-start-color", css.includes("border-inline-start-color: var(--red);") && css.includes("border-inline-start-color: var(--green);"));
check("SW4: no physical border-left remains in globals.css", !css.includes("border-left"));

// ---- SW5: sidebar group headings lose tracking-wide + uppercase ----
// UI/UX3 (§C.1) — DELIBERATE assertion update: the heading label is
// now a span inside the group disclosure button, gaining tw:flex-1 +
// tw:text-start for the button layout. The SW5 intent (same label
// classes, no tracking-wide/uppercase — pinned next) is unchanged.
// UI/UX5 — DELIBERATE: group headings are arch-eyebrows; RTL CSS
// strips uppercase/letterspacing so Urdu never breaks joining.
check("SW5: group heading is arch-eyebrow", sidebar.includes('<h2 id={headingId} className="arch-eyebrow tw:px-2.5 tw:pb-1.5">'));
check("SW5: eyebrow uppercase stripped in RTL", css.includes('[dir="rtl"] .arch-eyebrow { text-transform: none; letter-spacing: 0;'));

// ---- SW6: dark-mode teal contrast fixes ----
// UI/UX5: --teal is theme-aware, bars/arch-bars use it directly
// (dark #4fb3a9 on card = 7.06:1, light #0b5f56 = 7.54:1).
check("SW6: dark --teal token is #4fb3a9", css.includes("--teal: #4fb3a9;"));
check("SW6: .bar fill uses --teal", /\.bar > i \{[\s\S]*?background: var\(--teal\);/.test(css));
check("SW6: home progress is ArchGauge/arch-progress teal fill",
  home.includes("<ArchGauge") &&
  css.includes(".arch-progress-fill {") &&
  css.includes("background: var(--teal);"));
// UI/UX3 (§A.3/§D.1) — DELIBERATE assertion update: the same
// brand-teal/dark-override pair now also styles the home card icons
// (one q.Icon render site) and the account-menu icons, so the total
// is no longer 3. Pin the exact per-file counts instead (home 1
// render site, sidebar 1 brand icon, topbar 5 = brand + menu
// header/languages/plan/analysis) — every brand icon still carries
// the dark override, and any silent add/remove still fails.
// UI/UX4 — DELIBERATE: home/sidebar/topbar brand icons moved into
// .p4-icon-tile (violet-100/#2e1065 bg, --p4-accent-text icon —
// §2.3 contrast pair); the remaining topbar menu icons keep the
// brand-teal + dark #7fd4d8 pair (exact count 3).
// UI/UX5: icons use --teal-strong light / --teal dark pairs;
// ArchMark carries the brand. No p4 tiles remain anywhere.
check(
  "SW6: no p4 icon tiles; teal icon pairs present",
  !home.includes("p4-icon-tile") && !sidebar.includes("p4-icon-tile") && !topbar.includes("p4-icon-tile") &&
    sidebar.includes("tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]") &&
    topbar.includes("<ArchMark"),
);
check("SW6: explore icon tile is surface2 + teal pair (Arch ListRow)",
  read("src/components/Arch.tsx").includes("tw:bg-[var(--surface2)] tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]"));
check("SW6: --teal token is theme-aware v2 pair", css.includes("--teal: #0b5f56;") && css.includes("--teal: #4fb3a9;"));

// ---- SW7: chart ticks/line theme-aware ----
// UI/UX5 v2 chart hexes.
check("SW7: tick fill branches dark #9ba39c / light #565e68", charts.includes('theme === "dark" ? "#9ba39c" : "#565e68"'));
check("SW7: accuracy line branches dark #4fb3a9 / light #0b5f56", charts.includes('const lineStroke = theme === "dark" ? "#4fb3a9" : "#0b5f56";'));
check("SW7: both chart components read theme from useLang", count(charts, /const \{ t, theme \} = useLang\(\);/g) === 2);
check("SW7: axes use the theme-aware tick, line uses lineStroke", count(charts, /tick=\{tick\}/g) === 5 && charts.includes("stroke={lineStroke}"));
check("SW7: hardcoded AXIS_TICK constant is gone", !charts.includes("AXIS_TICK"));
check("SW7: no hardcoded accuracy stroke remains", !charts.includes('stroke="#4fb3a9"') && !charts.includes('stroke="#0b5f56"'));
check("SW7: grid + chart wrappers untouched", charts.includes('strokeOpacity: 0.22') && count(charts, /<div dir="ltr" className="tw:h-64/g) === 2 && charts.includes('<td dir="ltr">{d.date.slice(5)}</td>') && charts.includes('<td dir="ltr">{p.date}</td>') && charts.includes('<span dir="ltr">{p.accuracy}%</span>'));

// ---- SW8: tap targets to 44px ----
// UI/UX3 (§D.1) — DELIBERATE assertion update: the language select
// + theme toggle are replaced by one account-menu button plus
// segmented language/theme controls. SW8 intent (every topbar
// control is a 44px target) is pinned on the new controls.
// UI/UX5: segmented controls shared from Sidebar; topbar icon
// buttons size-11 via one iconBtn class; bottom nav 52px items.
check("SW8: segmented language/theme controls are min-h-11", sidebar.includes('"tw:flex tw:min-h-11 tw:min-w-0 tw:flex-1'));
check("SW8: no h-9 control remains in the topbar", !topbar.includes("tw:h-9"));
check("SW8: topbar icon buttons are size-11", topbar.includes("tw:grid tw:size-11 tw:flex-none"));
check("SW8: account menu button labelled + expanded state", topbar.includes('aria-label={t("accountMenuLabel")}') && topbar.includes("aria-expanded={menuOpen}"));
check("SW8: arch primary buttons are 44px min-height",
  /\.arch-btn,\s*\.arch-btn-primary,\s*\.arch-btn-quiet \{[\s\S]*?min-height: 44px/.test(css));
check("SW8: bottom-nav items are 52px targets", read("src/components/AskBar.tsx").includes("tw:min-h-[52px]"));
check("SW8: PWA dismiss is size-11", pwa.includes('className="tw:size-11 tw:shrink-0"') && !pwa.includes("tw:size-8"));
check("SW8: PWA install button gains min-h-11", pwa.includes('<Button size="sm" className="tw:w-full tw:min-h-11"'));

// ---- SW9: 36px inline overrides removed ----
check("SW9: no minHeight: 36 override in analysis or issues pages", !analysis.includes("minHeight: 36") && !issues.includes("minHeight: 36"));
check("SW9: analysis Close + issues actions keep arch class + handler", analysis.includes('<button className="arch-btn-quiet" onClick={() => setSelected(null)}>') && issues.includes('className="arch-btn-quiet"'));
check("SW9 guard: dead Nav.tsx copy untouched (no deletion route)", read("src/components/Nav.tsx").includes("minHeight: 36"));

// ---- SW10: issue-form errors use .alert.red, keep role="alert" ----
for (const key of ["issueValidationError", "issueSaveFailed"]) {
  const i = qr.indexOf(`t("${key}")`);
  const window = qr.slice(Math.max(0, i - 120), i);
  check(`SW10: ${key} renders inside an arch-note-error role=alert div`, window.includes('<div className="arch-note arch-note-error" role="alert">'));
}
check("SW10: no muted role=alert paragraph remains in QuizRunner", !qr.includes('<p role="alert" className="muted">'));

// ---- SW11: role="status" on loading paragraphs (+ analysis feedback) ----
// UI/UX4 — DELIBERATE: practice renders ONE shared loadingCard
// (status text + aria-hidden skeletons) in both branches;
// topics/review/analysis wrap status text + skeletons in a
// <div role="status">. Intent unchanged: loading is announced.
check("SW11: practice shared loadingCard (status text) rendered in both branches",
  count(practice, /role="status">\{t\("loading"\)\}<\/p>/g) === 1 &&
  count(practice, /^\s*loadingCard$/gm) === 2 &&
  practice.includes("const loadingCard = ("));
for (const [label, src] of [
  ["mock runner", mockRun],
  ["flashcards", flashcards],
]) {
  check(`SW11: ${label} loading paragraph has role=status`, count(src, /role="status">\{t\("loading"\)\}<\/p>/g) === 1);
}
for (const [label, src] of [
  ["topics", topics],
  ["review", review],
  ["analysis", analysis],
]) {
  check(`SW11: ${label} loading status wraps text + aria-hidden skeletons`,
    /<div role="status">\s*<p className="muted">\{t\("loading"\)\}<\/p>/.test(src) &&
    src.includes('aria-hidden="true"'));
}
check("SW11: no bare (unannounced) loading paragraph remains on those pages",
  [practice, mockRun, flashcards, topics, review, analysis].every((s) => {
    if (s.includes("<p>{t(\"loading\")}</p>")) return false;
    // every muted loading <p> must carry role=status itself or sit
    // directly inside a role=status wrapper
    return [...s.matchAll(/<p className="muted"( role="status")?>\{t\("loading"\)\}<\/p>/g)]
      .every((m) => m[1] !== undefined || s.slice(Math.max(0, m.index - 60), m.index).includes('<div role="status">'));
  }));
check("SW11: analysis export/import feedback line has role=status", analysis.includes('<p dir="auto" className="muted" role="status">'));

// ---- SW12: overflow/truncation hardening bundle ----
// UI/UX3 (§C.3) — DELIBERATE assertion update: the label span gains
// tw:min-w-0 tw:flex-1 so the due/891 badges sit at the row end
// without squeezing it. SW12 intent (truncate + full label via
// title) is unchanged.
check("SW12: sidebar nav labels expose the full label via title", /<span className="tw:min-w-0 tw:flex-1 tw:truncate" title=\{t\(key\)\}>\s*\{t\(key\)\}/.test(sidebar));
check("SW12: sidebar brand tagline exposes full text via title", sidebar.includes('title={t("brandTagline")}') && sidebar.includes("ETEA Prep"));
check("SW12: player label exposes the full label via title", player.includes('<p className="quran-player-label" dir="auto" title={labelTitle}>'));
check(
  "SW12: player title reuses the rendered pieces (no new strings)",
  player.includes("const labelTitle = errored") && player.includes('t("quranAudioUnavailable")') && player.includes('tf("quranAyahRef"') && player.includes("Mishary Alafasy"),
);
// UI/UX2 (W3 M02) — DELIBERATE assertion update: the brand span gained
// tw:max-[400px]:hidden (brand text hides below 400px so the offline
// badge + select + theme toggle fit at 360px; the icon stays). The
// shrink + truncate behaviour this check exists to verify is unchanged.
check("SW12: topbar brand link is 44px + wordmark present", topbar.includes('className="tw:flex tw:min-h-11 tw:items-center tw:gap-2 tw:rounded-xl tw:no-underline tw:md:hidden"') && topbar.includes("ETEA Prep"));
check("SW12: IssueForm button row wraps", !qr.includes('style={{ display: "flex", gap: 8 }}') && count(qr, /display: "flex", gap: 8, flexWrap: "wrap"/g) >= 1);
check("SW12: shadcn Badge drops nowrap + overflow-hidden", !badge.includes("tw:whitespace-nowrap") && !badge.includes("tw:overflow-hidden"));
check("SW12: Badge keeps its other base utilities", badge.includes("tw:inline-flex") && badge.includes("tw:shrink-0") && badge.includes("tw:rounded-full"));

// ---- SW13 (conditional, implemented): home next-task resolves via the plan resolver ----
check("SW13: home imports resolvePlanTaskText from @/lib/plan", home.includes("resolvePlanTaskText } from \"@/lib/plan\""));
check("SW13: home reads lang from useLang", home.includes("const { t, tf, lang } = useLang();"));
check("SW13: next task resolves through the plan resolver", home.includes("nextTask = resolvePlanTaskText(tasks[ti], lang).text;"));
check("SW13: no raw English tuple read remains for nextTask", !home.includes("nextTask = tasks[ti][1];"));
check("SW13: task id still hashes the English fields", home.includes("planTaskId(PLAN21[di][0], tasks[ti][0], tasks[ti][1])"));
// UI/UX5: next task renders once (week-path footer), dir=auto.
check("SW13: next-task render site keeps dir=auto", count(home, /<span dir="auto">\{nextTask\}<\/span>/g) === 1);

// ---- W4 (UI/UX Program 2) — mobile-audit globals.css items ----
// M09 (P2, a): mobile .container bottom padding 120px -> 48px. The 72px
// .quran-player-spacer now covers the sticky player; the footer is the
// only .container user, so the two allowances stacked to ~192px.
// UI/UX5: .container is 1080 max, 20px inline / 48px bottom,
// 40px inline on desktop; bottom nav is in-flow (no allowance).
check("W4 M09: .container padding-bottom is 48px", css.includes(".container { max-width: 1080px; margin: 0 auto; padding: 0 20px 48px; }"));
check("W4 M09: old 120px mobile allowance is gone", !css.includes("padding-bottom: 120px"));
check("W4 M09: desktop .container inline padding 40px", css.includes(".container { padding-inline: 40px; }"));
check("W4 M09: 72px player spacer still present (it covers the player now)", css.includes("height: 72px;"));
// M30 (P2, b; U1 F1.4): RTL-only heading line-height 1.5 for wrapped
// Urdu headings. The base 1.3 rule must stay byte-identical (LTR
// rendering unchanged); the RTL rule must be scoped to [dir="rtl"].
// UI/UX5 type scale: h1 26/32, h2 20/26, h3 16/22; RTL headings
// letter-spacing 0 + line-height 1.55 (Urdu joining/ascent room).
check("W4 M30: RTL heading rule present", css.includes('[dir="rtl"] h1, [dir="rtl"] h2, [dir="rtl"] h3 { letter-spacing: 0; line-height: 1.55; }'));
check("W4 M30: base heading scale is v2", css.includes("h1 { font-size: 26px; line-height: 32px;") && css.includes("h2 { font-size: 20px; line-height: 26px;") && css.includes("h3 { font-size: 16px; line-height: 22px;"));
check("W4 M30: no LTR heading line-height override", !css.includes('[dir="ltr"] h1'));

console.log(failures === 0 ? `\nAll UI/UX safe-wins tests passed.` : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
