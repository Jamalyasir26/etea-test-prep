// UI/UX Program 5 v2 "The Arch" suite — plain node, no deps.
// Pins the owner-approved v2 identity (SPEC-v2.md): exact tokens
// both themes, no p4/gradient/glass/glow system, bottom nav +
// Ask sheet/palette with tutor prefill-only, Arch primitives +
// home data mapping (real data only), quiet badge system,
// no mid-test score, wrong-answer never green, recomputed AA
// contrast pairs, reduced-motion block, counts/deps/SW frozen,
// and the 21 new trilingual i18n keys.
// Run: node scripts/test-uiux5.mjs (exit 0 = all pass)
import fs from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
let total = 0;
function check(name, cond, detail = "") {
  total += 1;
  if (cond) console.log(`PASS  ${name}`);
  else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
const read = (rel) => fs.readFileSync(join(ROOT, rel), "utf8");
const count = (src, re) => (src.match(re) ?? []).length;
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const css = read("src/app/globals.css");
const cssCode = stripComments(css);
const home = read("src/app/page.tsx");
const askBar = read("src/components/AskBar.tsx");
const appShell = read("src/components/AppShell.tsx");
const arch = read("src/components/Arch.tsx");
const qr = read("src/components/QuizRunner.tsx");
const tutor = read("src/app/tutor/page.tsx");

// ---------- exact v2 tokens, both themes (SPEC-v2 §2) ----------
function blocksFor(selectorRe) {
  const out = [];
  const re = new RegExp(`${selectorRe.source}\\s*\\{([^}]*)\\}`, "g");
  for (const m of css.matchAll(re)) out.push(m[1]);
  return out;
}
function parseDecls(block) {
  const map = {};
  for (const m of block.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)) map[m[1]] = m[2].trim();
  return map;
}
const light = {};
const dark = {};
for (const b of blocksFor(/:root/)) Object.assign(light, parseDecls(b));
Object.assign(dark, light);
for (const b of blocksFor(/\[data-theme="dark"\]/)) Object.assign(dark, parseDecls(b));

const LIGHT_TOKENS = {
  paper: "#fafaf8", card: "#ffffff", surface2: "#f4f4f0",
  ink: "#16191d", muted: "#565e68", ink3: "#8a919b",
  line: "#e8e6df", line2: "#efede6",
  teal: "#0b5f56", "teal-strong": "#084a43",
  "teal-tint": "#e7f2f0", "teal-tint2": "#d3e8e3", "on-teal": "#ffffff",
  amber: "#e8a33d", "amber-text": "#9a6206", "amber-tint": "#fbf3e2",
  "on-amber": "#16191d", green: "#1e7d46", red: "#b3261e",
  border: "#7a8288", radius: "18px",
};
const DARK_TOKENS = {
  paper: "#0d100e", card: "#151916", surface2: "#1c211d",
  ink: "#ecefea", muted: "#9ba39c", ink3: "#6e766f",
  line: "rgba(236, 239, 234, 0.09)", line2: "rgba(236, 239, 234, 0.05)",
  teal: "#4fb3a9", "teal-strong": "#7cc9c0",
  "teal-tint": "rgba(79, 179, 169, 0.14)",
  "teal-tint2": "rgba(79, 179, 169, 0.22)", "on-teal": "#06231f",
  amber: "#f0b24a", "amber-text": "#f0b24a",
  "amber-tint": "rgba(240, 178, 74, 0.14)",
  "on-amber": "#16191d", green: "#4cc38a", red: "#ff8a80",
  border: "#667068",
};
for (const [name, want] of Object.entries(LIGHT_TOKENS)) {
  check(`token light --${name}: ${want}`, light[name] === want, `got ${light[name]}`);
}
for (const [name, want] of Object.entries(DARK_TOKENS)) {
  check(`token dark --${name}: ${want}`, dark[name] === want, `got ${dark[name]}`);
}
check("dark cards have no shadow (border only)", dark["shadow-card"] === "none");
check("@theme brand tokens are v2", css.includes("--color-brand-teal: #0b5f56;") && css.includes("--color-brand-paper: #fafaf8;") && css.includes("--color-brand-amber: #e8a33d;") && css.includes("--color-brand-ink: #16191d;"));
check("layout themeColor is paper/charcoal", read("src/app/layout.tsx").includes('color: "#FAFAF8"') && read("src/app/layout.tsx").includes('color: "#0D100E"'));

// ---------- no p4 / decorative gradient / glass / glow ----------
check("no --p4-* tokens in globals.css", !cssCode.includes("--p4-"));
const srcFiles = walk(join(ROOT, "src")).filter((p) => /\.(ts|tsx|css)$/.test(p));
const p4Hits = srcFiles
  .filter((p) => /\bp4-/.test(stripComments(fs.readFileSync(p, "utf8"))))
  .map((p) => relative(ROOT, p));
check("no p4-* classes/vars anywhere in src", p4Hits.length === 0, p4Hits.join(", "));
check("no backdrop-filter/glass in globals.css", !cssCode.includes("backdrop-filter") && !cssCode.includes("backdrop-blur"));
check("no glow token/shadow in globals.css", !/--[\w-]*glow/.test(cssCode));
const gradientCount = count(cssCode, /linear-gradient\(/g);
const sweeps = [...cssCode.matchAll(/linear-gradient\((var\(--[\w-]+\))\s*,\s*(var\(--[\w-]+\))\)/g)];
check(
  "only same-colour fill-sweep linear-gradients (identical stops)",
  gradientCount > 0 && sweeps.length === gradientCount && sweeps.every((m) => m[1] === m[2]),
  `${sweeps.length}/${gradientCount}`,
);
check("no radial/conic gradients", !cssCode.includes("radial-gradient") && !cssCode.includes("conic-gradient"));
const tsxGradientHits = srcFiles
  .filter((p) => p.endsWith(".tsx"))
  .filter((p) => /linear-gradient|radial-gradient|backdrop-blur/.test(stripComments(fs.readFileSync(p, "utf8"))))
  .map((p) => relative(ROOT, p));
check("no decorative gradients/blur in components/pages", tsxGradientHits.length === 0, tsxGradientHits.join(", "));

// ---------- bottom nav + hidden routes + Ask sheet/palette ----------
const visibleBody = askBar.match(/export function askBarVisible\([^)]*\)[^{]*\{([\s\S]*?)\n\}/)[1];
const askBarVisible = new Function("pathname", visibleBody);
for (const [route, want] of [
  ["/", true], ["/mock", true], ["/library", true], ["/plan", true],
  ["/practice", false], ["/mock/zam1", false], ["/tutor", false],
  ["/flashcards", false], [null, false],
]) {
  check(`askBarVisible(${route}) === ${want}`, askBarVisible(route) === want);
}
check("AppShell gates chrome on askBarVisible", appShell.includes("const chromeVisible = askBarVisible(pathname);") && appShell.includes("{chromeVisible && ("));
check("bottom nav items: Home/Practice/Ask/Mocks/More",
  askBar.includes('item("/", "home", Home)') &&
  askBar.includes('item("/practice", "practice", PenLine)') &&
  askBar.includes('t("askButton")') &&
  askBar.includes('item("/mock", "mocksShort", FileText)') &&
  askBar.includes('t("more")'));
check("Ask is filled teal circle in-bar", askBar.includes("tw:size-12 tw:place-items-center tw:rounded-full") && askBar.includes("tw:bg-[var(--teal)] tw:text-[var(--on-teal)]"));
check("bottom nav sticky in-flow + safe-area + desktop hidden",
  css.includes(".arch-bottomnav") && css.includes("position: sticky; bottom: 0; z-index: 30;") &&
  css.includes("calc(6px + env(safe-area-inset-bottom))") &&
  css.includes(".arch-bottomnav { display: none; }"));
check("Ask sheet is modal dialog with scrim + handle",
  askBar.includes('role="dialog"') && askBar.includes('aria-modal="true"') &&
  askBar.includes('className="arch-scrim"') && askBar.includes('className="arch-sheet"') &&
  askBar.includes('className="arch-sheet-handle"'));
check("Ask combobox/listbox/option pattern retained",
  askBar.includes('role="combobox"') && askBar.includes('role="listbox"') &&
  askBar.includes('role="option"') && askBar.includes("aria-activedescendant="));
check("Ask shortcuts: Cmd/Ctrl+K toggle + slash open",
  askBar.includes('(e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"') &&
  askBar.includes('e.key !== "/"'));
check("Ask tutor row first for questions, last otherwise",
  askBar.includes("isQuestionLike(query)") &&
  askBar.includes('? [{ kind: "tutor" }, ...grouped]') &&
  askBar.includes(': [...grouped, { kind: "tutor" }]'));
check("Ask hand-off is /tutor?q= prefill only",
  askBar.includes("`/tutor?q=${encodeURIComponent(trimmed)}`") &&
  !askBar.includes("send("));
const qEffect = tutor.slice(
  tutor.indexOf('const qParam = search.get("q")'),
  tutor.indexOf("return (", tutor.indexOf('const qParam = search.get("q")')),
);
check("tutor ?q= prefills + focuses, never auto-sends",
  qEffect.includes("setInput(q);") && !qEffect.includes("send(") &&
  tutor.includes('id="tutor-ask-input"'));
check("sheet behaviour: focus trap + Escape + focus return + inert page",
  askBar.includes('e.key !== "Tab"') && askBar.includes('e.key === "Escape"') &&
  askBar.includes("target.focus()") && appShell.includes("inert={sheetOpen}"));
check("More sheet reuses NavList + language/theme controls",
  askBar.includes("<NavList onNavigate={onClose}") && askBar.includes("<LanguageThemeControls />"));

// ---------- Arch primitives + home data mapping ----------
for (const name of ["ArchMark", "ArchGauge", "StreakChain", "PathNodes", "MasteryBar", "ForecastColumns", "Eyebrow", "ListRow"]) {
  check(`Arch primitive ${name} exported`, arch.includes(`export function ${name}(`));
}
check("ArchGauge is arch path + role=img label + tabular %",
  arch.includes('d="M32 172 V84 A68 68 0 0 1 168 84 V172"') &&
  arch.includes('role="img"') && arch.includes("arch-num"));
check("StreakChain dots + PathNodes dotted line classes exist",
  css.includes(".arch-streak-dot") && css.includes(".arch-path-node") &&
  arch.includes("border-dotted"));
check("home gauge maps planDone + mocksAttempted over real denominators",
  home.includes("const overallDone = planDone + mocksAttempted;") &&
  home.includes("const overallTotal = 63 + VISIBLE_COUNTS.mocks;") &&
  home.includes("value: `${planDone} / 63`") &&
  home.includes("value: `${mocksAttempted} / ${VISIBLE_COUNTS.mocks}`"));
check("home forecast maps forecastDue buckets to ForecastColumns",
  home.includes("setForecast(forecastDue(FLASHCARDS, flashState, now, 8));") &&
  home.includes("<ForecastColumns") && home.includes("days={forecastDays}"));
check("home streak/mastery/week-path/explore all rendered",
  home.includes("<StreakChain") && home.includes("<MasteryBar") &&
  home.includes("<PathNodes") && home.includes("<ListRow") &&
  home.includes('t("subjectMastery")') && home.includes('t("revisionForecast")') &&
  home.includes('t("weekPath")') && home.includes('t("explore")'));
check("flashcards session gauge + streak + complete state",
  read("src/app/flashcards/page.tsx").includes("<ArchGauge") &&
  read("src/app/flashcards/page.tsx").includes("<StreakChain") &&
  read("src/app/flashcards/page.tsx").includes('label={t("sessionComplete")}'));
check("plan gauge present", read("src/app/plan/page.tsx").includes("<ArchGauge"));

// ---------- quiet badge system ----------
const badges = read("src/components/StatusBadges.tsx");
check("badge = text + icon + title + aria-label (never hue alone)",
  badges.includes("title={detail}") &&
  badges.includes("aria-label={`${label}. ${detail}`}") &&
  badges.includes('aria-hidden="true"'));
for (const tone of ["draft", "reviewed", "proxy", "partial", "unknown", "official", "topic", "extracted", "error", "info"]) {
  check(`.sbadge-${tone} quiet tone defined`, css.includes(`.sbadge-${tone} {`));
}
check("proxy/unknown/extracted distinguished by border style",
  /\.sbadge-proxy \{[^}]*border-style: dashed/.test(css) &&
  /\.sbadge-unknown \{[^}]*border-style: dotted/.test(css) &&
  /\.sbadge-extracted \{[^}]*border-style: dashed/.test(css));
check("sidebar due/891 are quiet meta, not loud badges",
  read("src/components/Sidebar.tsx").includes("tw:text-[var(--amber-text)]") &&
  !read("src/components/Sidebar.tsx").includes("badge teal"));

// ---------- exam runner: no mid-test score, wrong never green ----------
check("no firstPassSoFar / correct-so-far in QuizRunner",
  !qr.includes("firstPassSoFar") && !/correct[- ]so[- ]far/i.test(qr));
check("in-test progressbar is answered count, not score",
  qr.includes("aria-valuenow={answeredCount}") && qr.includes("aria-valuemax={total}"));
check("answered progress + map sheet/rail + submit confirm present",
  qr.includes('t("questionMapAnswered")') &&
  qr.includes('aria-label={t("questionMapLabel")}') &&
  qr.includes('t("submitConfirmTitle")') && qr.includes('t("keepWorking")'));
check("restart in overflow menu, inline confirm",
  qr.includes('aria-label={t("more")}') &&
  qr.includes("setRestartArmed(true)") && qr.includes('t("restartConfirm")'));
check("results use MasteryBars (per-subject)",
  qr.includes("<MasteryBar") && qr.includes('t("perSubjectFirst")'));
check("picked-wrong uses red token, never green",
  /\.arch-option\.picked-wrong \{[^}]*border-color: var\(--red\);/.test(css) &&
  !/\.arch-option\.picked-wrong \{[^}]*(green|#1e7d46|#4cc38a)/.test(css) &&
  css.includes(".arch-option.picked-wrong .arch-option-letter {") &&
  /picked-wrong \.arch-option-letter \{[^}]*background: var\(--red\);/.test(css));
check("reveal note success/error verdict-conditional",
  qr.includes('pickedCorrect ? "arch-note-success" : "arch-note-error"'));

// ---------- recomputed AA contrast (key pairs, both themes) ----------
function parseColor(v) {
  v = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)).concat(1);
  const p = v.match(/^rgba?\(([^)]+)\)$/)[1].split(",").map((x) => Number(x.trim()));
  return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
}
function resolve(map, name) {
  const v = map[name];
  const m = /^var\(--([\w-]+)\)$/.exec(v ?? "");
  return m ? resolve(map, m[1]) : v;
}
function rgbOf(map, name, over = null) {
  const [r, g, b, a] = parseColor(resolve(map, name));
  if (a >= 1) return [r, g, b];
  const base = over ?? rgbOf(map, "card");
  return [r, g, b].map((c, i) => Math.round(c * a + base[i] * (1 - a)));
}
function lum(rgb) {
  const f = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = rgb.map(f);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(map, fg, bg) {
  const bgRgb = rgbOf(map, bg);
  const fgRgb = rgbOf(map, fg, bgRgb);
  const [hi, lo] = [lum(fgRgb), lum(bgRgb)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
for (const [theme, map] of [["light", light], ["dark", dark]]) {
  for (const [fg, bg] of [
    ["ink", "paper"], ["ink", "card"], ["muted", "paper"], ["muted", "card"],
    ["teal", "card"], ["on-teal", "teal"], ["amber-text", "amber-tint"],
    ["ink", "teal-tint"], ["ink", "amber-tint"],
  ]) {
    const r = ratio(map, fg, bg);
    check(`contrast ${theme} --${fg} on --${bg} >= 4.5:1`, r >= 4.5, `${r.toFixed(2)}:1`);
  }
  const border = ratio(map, "border", "card");
  check(`contrast ${theme} --border on card >= 3:1`, border >= 3, `${border.toFixed(2)}:1`);
}

// ---------- reduced motion ----------
check("reduced-motion block present and kills arch animation",
  css.includes("@media (prefers-reduced-motion: reduce)") &&
  css.includes("animation: none !important") &&
  css.includes(".arch-streak-dot.today::after"));
check("Arch primitives respect useReducedMotion", arch.includes("useReducedMotion()"));

// ---------- counts / deps / SW frozen ----------
const content = JSON.parse(read("src/data/content.json"));
check("counts frozen 8212/301/70 in content.json",
  content.counts.total === 8212 && content.counts.notes === 301 && content.counts.cards === 70);
check("home counts derive from VISIBLE_COUNTS (no hardcoded 8212)",
  home.includes("VISIBLE_COUNTS.total") && home.includes("VISIBLE_COUNTS.notes") &&
  home.includes("VISIBLE_COUNTS.cards") && home.includes("VISIBLE_COUNTS.tracks") &&
  home.includes("VISIBLE_COUNTS.mocks") && !/\b8212\b/.test(home));
const pkg = JSON.parse(read("package.json"));
check("dependencies unchanged (baseline set)",
  JSON.stringify(Object.keys(pkg.dependencies).sort()) === JSON.stringify(
    ["@google/genai", "class-variance-authority", "clsx", "groq-sdk", "lucide-react",
     "motion", "next", "react", "react-dom", "recharts", "tailwind-merge", "ts-fsrs"].sort()));
check("SW cache version bumped to etea-prep-v5",
  read("public/sw.js").includes('const CACHE_VERSION = "etea-prep-v5";'));
check("package.json has test:uiux5 script",
  pkg.scripts["test:uiux5"] === "node scripts/test-uiux5.mjs");

// ---------- disclosures / footer / library chips ----------
check("footer one line + footerAbout disclosure with verbatim paragraphs",
  read("src/components/Footer.tsx").includes('t("footerAbout")') &&
  read("src/components/Footer.tsx").includes('t("footerP1")') &&
  read("src/components/Footer.tsx").includes('t("footerP2")') &&
  read("src/components/Footer.tsx").includes('t("footerP3")'));
check("zamungkor disclosures present (syllabus open, previous closed)",
  read("src/app/zamungkor/page.tsx").includes('<details open className="arch-disclosure') &&
  read("src/app/zamungkor/page.tsx").includes('<details className="arch-disclosure'));
check("mock list aboutThisPattern disclosure; no penalty select on rows",
  read("src/app/mock/page.tsx").includes('t("aboutThisPattern")') &&
  !read("src/app/mock/page.tsx").includes("<select"));
check("library subject chips + reading panel",
  read("src/app/library/page.tsx").includes("arch-chip") &&
  read("src/app/library/page.tsx").includes('aria-pressed={subject === s}') &&
  read("src/app/library/page.tsx").includes("{shown.body}"));

// ---------- 21 new i18n keys, trilingual ----------
const i18n = read("src/lib/i18n.tsx");
const NEW_KEYS = [
  "more", "mocksShort", "askTitle", "explore", "overallPreparation",
  "subjectMastery", "revisionForecast", "weekPath", "todayWord",
  "practiseWord", "dayWord", "nextAction", "sessionComplete",
  "aboutThisPattern", "footerAbout", "exitLabel", "submitConfirmTitle",
  "keepWorking", "bestWord", "continueRound", "aboutTheseNumbers",
];
check("exactly 21 UI/UX5 keys listed", NEW_KEYS.length === 21);
for (const key of NEW_KEYS) {
  const at = i18n.indexOf(`\n  ${key}: {`);
  const span = at >= 0 ? i18n.slice(at, at + 500) : "";
  check(`i18n ${key}: en+roman+ur present`,
    at >= 0 && span.includes("en:") && span.includes("roman:") && span.includes("ur:"),
    at >= 0 ? span.slice(0, 80) : "not found");
}

if (failures > 0) {
  console.log(`\n${failures} FAILURES (${total} checks)`);
  process.exit(1);
}
console.log(`\nAll UI/UX5 checks passed (${total} checks).`);
