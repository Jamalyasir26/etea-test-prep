// Semantic token contrast tests — plain node, no dependencies.
// UI/UX5 v2 "The Arch": parses the ACTUAL token values from
// src/app/globals.css (single :root token block + single
// [data-theme="dark"] token block, var() aliases resolved), computes
// WCAG 2.x contrast ratios from the raw values, and asserts
// thresholds on the FULL-PRECISION ratio — never by rounding.
// rgba() tokens (dark tints/lines) are alpha-composited over the
// card surface (backgrounds) or over their paired background
// (foregrounds) before the ratio is computed. Claimed ratios are
// verified within ±0.1. Prints every computed ratio for the record.
// Run: node scripts/test-contrast.mjs  (exit 0 = all pass)
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = fs.readFileSync(join(ROOT, "src/app/globals.css"), "utf8");

let failures = 0;
function check(name, cond, detail = "") {
  if (cond) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// ---- parse custom-property blocks (no nested braces inside) ----
function blocksFor(selectorRe) {
  const out = [];
  const re = new RegExp(`${selectorRe.source}\\s*\\{([^}]*)\\}`, "g");
  for (const m of css.matchAll(re)) out.push(m[1]);
  return out;
}
function parseDecls(block) {
  const map = {};
  for (const m of block.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    map[m[1].trim()] = m[2].trim();
  }
  return map;
}
const rootBlocks = blocksFor(/:root/);
const darkBlocks = blocksFor(/\[data-theme="dark"\]/);
// v2: ONE token block per theme (the only other :root block is the
// --player-nav-offset media rule, which defines no colour tokens).
const lightBlock = rootBlocks.find((b) => b.includes("--surface-page"));
const darkBlock = darkBlocks.find((b) => b.includes("--surface-page"));
check("v2 light token block present (single :root colour block)", !!lightBlock && rootBlocks.filter((b) => b.includes("--surface-page")).length === 1);
check("v2 dark token block present (single dark colour block)", !!darkBlock && darkBlocks.filter((b) => b.includes("--surface-page")).length === 1);
check("no p4 token block remains", !css.includes("--p4-"));

const light = {};
const dark = {};
for (const b of rootBlocks) Object.assign(light, parseDecls(b));
for (const b of rootBlocks) Object.assign(dark, parseDecls(b));
for (const b of darkBlocks) Object.assign(dark, parseDecls(b));

// Resolve var(--x) chains (aliases like --surface-page: var(--paper)).
function resolve(map, name, seen = new Set()) {
  if (seen.has(name)) throw new Error(`token cycle at --${name}`);
  seen.add(name);
  const v = map[name];
  if (v === undefined) throw new Error(`token --${name} not defined`);
  const m = /^var\(--([a-z0-9-]+)\)$/.exec(v);
  return m ? resolve(map, m[1], seen) : v;
}
// Parse #rrggbb or rgba(r, g, b, a) into [r, g, b, alpha].
function parseColor(value) {
  const v = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) {
    return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)).concat(1);
  }
  const m = /^rgba?\(([^)]+)\)$/.exec(v);
  if (m) {
    const parts = m[1].split(",").map((p) => Number(p.trim()));
    return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
  }
  throw new Error(`unparseable colour "${value}"`);
}
function composite(fg, bgRgb) {
  const [r, g, b, a] = fg;
  if (a >= 1) return [r, g, b];
  return [r, g, b].map((c, i) => Math.round(c * a + bgRgb[i] * (1 - a)));
}
// Token colour as opaque RGB: rgba backgrounds composite over the
// card surface; rgba foregrounds composite over `overRgb` (their
// paired background) when given, else over card.
function tokenRgb(map, name, overRgb = null) {
  const parsed = parseColor(resolve(map, name));
  if (parsed[3] >= 1) return parsed.slice(0, 3);
  const base = overRgb ?? tokenRgb(map, "card");
  return composite(parsed, base);
}
function luminance(rgb) {
  const f = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = rgb.map(f);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRgb(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function contrastHex(a, b) {
  return contrastRgb(parseColor(a).slice(0, 3), parseColor(b).slice(0, 3));
}
// Pair ratio with correct compositing order (bg over card first,
// then fg over the composited bg).
function pairRatio(map, fg, bg) {
  const bgRgb = tokenRgb(map, bg);
  const fgRgb = tokenRgb(map, fg, bgRgb);
  return contrastRgb(fgRgb, bgRgb);
}

// ---- v2 exact token values (SPEC-v2 §2), verbatim ----
const exactValues = [
  ["light", "--paper", "#fafaf8"], ["light", "--card", "#ffffff"],
  ["light", "--surface2", "#f4f4f0"], ["light", "--ink", "#16191d"],
  ["light", "--muted", "#565e68"], ["light", "--ink3", "#8a919b"],
  ["light", "--line", "#e8e6df"], ["light", "--line2", "#efede6"],
  ["light", "--teal", "#0b5f56"], ["light", "--teal-strong", "#084a43"],
  ["light", "--teal-tint", "#e7f2f0"], ["light", "--teal-tint2", "#d3e8e3"],
  ["light", "--on-teal", "#ffffff"], ["light", "--amber", "#e8a33d"],
  ["light", "--amber-text", "#9a6206"], ["light", "--amber-tint", "#fbf3e2"],
  ["light", "--on-amber", "#16191d"], ["light", "--green", "#1e7d46"],
  ["light", "--red", "#b3261e"], ["light", "--yellow", "#9a6206"],
  ["light", "--border", "#7a8288"], ["light", "--chart-1", "#0b5f56"],
  ["light", "--chart-2", "#9a6206"], ["light", "--chart-3", "#1e7d46"],
  ["light", "--chart-4", "#565e68"], ["light", "--chart-5", "#16191d"],
  ["light", "--status-success-bg", "#e6f2ea"], ["light", "--status-success-text", "#14532d"],
  ["light", "--status-error-bg", "#fbeaea"], ["light", "--status-error-text", "#8b1e1e"],
  ["dark", "--paper", "#0d100e"], ["dark", "--card", "#151916"],
  ["dark", "--surface2", "#1c211d"], ["dark", "--ink", "#ecefea"],
  ["dark", "--muted", "#9ba39c"], ["dark", "--ink3", "#6e766f"],
  ["dark", "--line", "rgba(236, 239, 234, 0.09)"],
  ["dark", "--teal", "#4fb3a9"], ["dark", "--teal-strong", "#7cc9c0"],
  ["dark", "--teal-tint", "rgba(79, 179, 169, 0.14)"],
  ["dark", "--on-teal", "#06231f"], ["dark", "--amber", "#f0b24a"],
  ["dark", "--amber-text", "#f0b24a"], ["dark", "--amber-tint", "rgba(240, 178, 74, 0.14)"],
  ["dark", "--on-amber", "#16191d"], ["dark", "--green", "#4cc38a"],
  ["dark", "--red", "#ff8a80"], ["dark", "--yellow", "#f0b24a"],
  ["dark", "--border", "#667068"], ["dark", "--chart-1", "#4fb3a9"],
  ["dark", "--chart-2", "#f0b24a"], ["dark", "--chart-3", "#4cc38a"],
  ["dark", "--chart-4", "#9ba39c"], ["dark", "--chart-5", "#ecefea"],
  ["dark", "--selected-text", "#a8dcd4"], ["dark", "--status-info-text", "#a8dcd4"],
  ["dark", "--status-success-bg", "rgba(76, 195, 138, 0.14)"],
  ["dark", "--status-success-text", "#9be7b0"],
  ["dark", "--status-error-bg", "rgba(255, 138, 128, 0.14)"],
  ["dark", "--status-error-text", "#ffb4ab"],
];
for (const [theme, name, want] of exactValues) {
  const map = theme === "light" ? light : dark;
  const got = (map[name.slice(2)] ?? "").toLowerCase();
  check(`token ${name} (${theme}) is the v2 value ${want}`, got === want, `got "${got}"`);
}
// Semantic aliases resolve to the v2 tokens (not stale hexes).
for (const theme of ["light", "dark"]) {
  const map = theme === "light" ? light : dark;
  check(`aliases resolve (${theme}): surface-page=paper, selected-bg=teal-tint, warning=amber pair`,
    resolve(map, "surface-page") === resolve(map, "paper") &&
    resolve(map, "selected-bg") === resolve(map, "teal-tint") &&
    resolve(map, "status-warning-bg") === resolve(map, "amber-tint") &&
    resolve(map, "status-warning-text") === resolve(map, "amber-text") &&
    resolve(map, "brand-primary") === resolve(map, "teal") &&
    resolve(map, "focus-ring") === resolve(map, "teal"));
}

// ---- claimed ratios, recomputed (rgba composited), ±0.1 ----
const claims = [
  ["light", "text-primary", "surface-page", 16.87, "primary/page"],
  ["light", "text-primary", "card", 17.63, "primary/card"],
  ["light", "text-secondary", "surface-page", 6.29, "secondary/page"],
  ["light", "text-secondary", "card", 6.57, "secondary/card"],
  ["light", "link", "surface-page", 7.21, "link/page"],
  ["light", "selected-text", "selected-bg", 8.86, "selected"],
  ["light", "on-primary", "brand-primary", 7.54, "white on teal"],
  ["light", "status-warning-text", "status-warning-bg", 4.61, "warning"],
  ["light", "status-success-text", "status-success-bg", 7.92, "success"],
  ["light", "status-error-text", "status-error-bg", 7.84, "error"],
  ["light", "status-info-text", "status-info-bg", 8.86, "info"],
  ["light", "on-amber", "amber", 8.18, "on-amber/amber"],
  ["dark", "text-primary", "surface-page", 16.49, "primary/page"],
  ["dark", "text-primary", "card", 15.31, "primary/card"],
  ["dark", "text-secondary", "surface-page", 7.39, "secondary/page"],
  ["dark", "text-secondary", "card", 6.86, "secondary/card"],
  ["dark", "link", "surface-page", 7.61, "link/page"],
  ["dark", "selected-text", "selected-bg", 9.27, "selected"],
  ["dark", "on-primary", "brand-primary", 6.59, "dark ink on teal"],
  ["dark", "status-warning-text", "status-warning-bg", 7.19, "warning"],
  ["dark", "status-success-text", "status-success-bg", 9.51, "success"],
  ["dark", "status-error-text", "status-error-bg", 8.24, "error"],
  ["dark", "status-info-text", "status-info-bg", 9.27, "info"],
  ["dark", "on-amber", "amber", 9.38, "on-amber/amber"],
];
console.log("\nComputed ratios (claims in parentheses):");
for (const [theme, fg, bg, claimed, label] of claims) {
  const map = theme === "light" ? light : dark;
  const ratio = pairRatio(map, fg, bg);
  console.log(`  ${theme} ${label}: ${ratio.toFixed(2)} (claim ${claimed.toFixed(2)})`);
  check(`claim reproduced: ${theme} ${label} ≈ ${claimed}`, Math.abs(ratio - claimed) <= 0.1, `computed ${ratio.toFixed(4)}`);
  check(`text threshold: ${theme} ${label} >= 4.5:1`, ratio >= 4.5, `computed ${ratio.toFixed(4)}`);
}

// ---- reviewed + neutral badge pairs; reviewed is not success ----
for (const theme of ["light", "dark"]) {
  const map = theme === "light" ? light : dark;
  const reviewed = pairRatio(map, "status-reviewed-text", "status-reviewed-bg");
  const neutral = pairRatio(map, "status-neutral-text", "status-neutral-bg");
  console.log(`  ${theme} reviewed: ${reviewed.toFixed(2)}; neutral: ${neutral.toFixed(2)}`);
  check(`reviewed badge pair (${theme}) >= 4.5:1`, reviewed >= 4.5, `computed ${reviewed.toFixed(4)}`);
  check(`neutral badge pair (${theme}) >= 4.5:1`, neutral >= 4.5, `computed ${neutral.toFixed(4)}`);
  check(`reviewed pair differs from success pair (${theme})`,
    resolve(map, "status-reviewed-bg") !== resolve(map, "status-success-bg"));
  // --yellow stays aligned to the warning text colour.
  check(`--yellow equals --status-warning-text (${theme})`,
    resolve(map, "yellow") === resolve(map, "status-warning-text"));
  // Accent (shadcn) pair: teal-strong on teal-tint.
  const accent = pairRatio(map, "teal-strong", "teal-tint");
  check(`accent pair teal-strong/teal-tint (${theme}) >= 4.5:1`, accent >= 4.5, `computed ${accent.toFixed(4)}`);
}
check("accent mapping uses --teal-strong on --teal-tint",
  css.includes("--color-accent: var(--teal-tint);") &&
  css.includes("--color-accent-foreground: var(--teal-strong);"));
check(".sbadge-info rule present", css.includes(".sbadge-info { background: var(--status-info-bg); color: var(--status-info-text); }"));

// ---- focus ring + component boundaries + charts: >= 3:1 ----
for (const theme of ["light", "dark"]) {
  const map = theme === "light" ? light : dark;
  for (const bg of ["surface-page", "card"]) {
    const ratio = pairRatio(map, "focus-ring", bg);
    console.log(`  ${theme} focus-ring vs ${bg}: ${ratio.toFixed(2)}`);
    check(`focus ring (${theme}) >= 3:1 vs ${bg}`, ratio >= 3, `computed ${ratio.toFixed(4)}`);
  }
  for (const bg of ["card", "paper"]) {
    const ratio = pairRatio(map, "border", bg);
    console.log(`  ${theme} --border vs ${bg}: ${ratio.toFixed(2)}`);
    check(`--border (${theme}) >= 3:1 vs ${bg}`, ratio >= 3, `computed ${ratio.toFixed(4)}`);
  }
  for (let i = 1; i <= 5; i++) {
    const ratio = pairRatio(map, `chart-${i}`, "card");
    console.log(`  ${theme} chart-${i} vs card: ${ratio.toFixed(2)}`);
    check(`chart-${i} (${theme}) >= 3:1 vs card`, ratio >= 3, `computed ${ratio.toFixed(4)}`);
  }
  // Alert/note rule + option hover border use AA text tokens.
  const alert = pairRatio(map, "amber-text", "card");
  check(`alert rule amber-text (${theme}) >= 3:1 vs card`, alert >= 3, `computed ${alert.toFixed(4)}`);
  const hover = pairRatio(map, "teal", "card");
  check(`option hover teal (${theme}) >= 3:1 vs card`, hover >= 3, `computed ${hover.toFixed(4)}`);
}
check("form controls use --border", css.includes("border: 1px solid var(--border); border-radius: 12px;"));
check("shadcn --color-input maps to --border", css.includes("--color-input: var(--border);"));
check("shadcn --color-border stays --line (hairlines)", css.includes("--color-border: var(--line);"));

// ---- disabled pairs: WCAG-exempt, pinned >= 3:1 + claim ----
for (const [theme, claimed] of [["light", 4.18], ["dark", 6.32]]) {
  const map = theme === "light" ? light : dark;
  const ratio = pairRatio(map, "disabled-text", "disabled-bg");
  console.log(`  ${theme} disabled: ${ratio.toFixed(2)} (claim ${claimed})`);
  check(`disabled claim reproduces (${theme})`, Math.abs(ratio - claimed) <= 0.1, `computed ${ratio.toFixed(4)}`);
  check(`disabled pair (${theme}) >= 3:1`, ratio >= 3, `computed ${ratio.toFixed(4)}`);
}

// ---- old failing values reproduced (suite can still fail) ----
const oldPairs = [
  ["dark accent-fg (old ink on amber)", contrastHex("#e8efef", "#f5a10b"), 1.81, 4.5],
  ["light chart-2 (old amber on card)", contrastHex("#f5a10b", "#ffffff"), 2.10, 3],
  ["light --border (old #a9b8b9 on card)", contrastHex("#a9b8b9", "#ffffff"), 2.05, 3],
  ["old dark badge (white on #4CC38A)", contrastHex("#ffffff", "#4cc38a"), 2.22, 4.5],
];
for (const [label, ratio, want, threshold] of oldPairs) {
  console.log(`  old ${label}: ${ratio.toFixed(2)} (must stay ≈${want}, i.e. failing)`);
  check(`old value reproduced: ${label}`, Math.abs(ratio - want) < 0.03, `computed ${ratio.toFixed(4)}`);
  check(`old pair still fails its threshold: ${label}`, ratio < threshold);
}

// ---- rendered chart bars (AnalysisCharts.tsx, v2 hexes) ----
// Due bar = --chart-2 hex per theme; accuracy line = --teal hex;
// questions bar = neutral ink3/muted SOLID (coordinator fix: at 0.8
// opacity light composited to 2.42:1, below the 3:1 non-text bar;
// solid is 3.18:1 light). Same values in data-table + tooltip.
const chartsSrc = fs.readFileSync(join(ROOT, "src/components/AnalysisCharts.tsx"), "utf8");
check("charts: no hardcoded #F5A10B bar fill remains", !/<Bar[^>]*fill="#F5A10B"/.test(chartsSrc));
check("charts: due bar fill is theme-aware chart-2 hex",
  chartsSrc.includes('const barFill = theme === "dark" ? "#f0b24a" : "#9a6206";'));
check("charts: accuracy line is theme-aware teal hex",
  chartsSrc.includes('const lineStroke = theme === "dark" ? "#4fb3a9" : "#0b5f56";'));
check("charts: questions bar neutral hex solid (no fillOpacity)",
  chartsSrc.includes('const barFill = theme === "dark" ? "#9ba39c" : "#8a919b";') &&
  !chartsSrc.includes("fillOpacity"));
check("charts: data-table disclosures carry the same values",
  (chartsSrc.match(/<details className="arch-disclosure/g) ?? []).length === 2 &&
  chartsSrc.includes("{d.due}") && chartsSrc.includes("{p.questions}"));
for (const theme of ["light", "dark"]) {
  const map = theme === "light" ? light : dark;
  const card = tokenRgb(map, "card");
  const due = contrastRgb(tokenRgb(map, "chart-2"), card);
  console.log(`  ${theme} chart due bar vs card: ${due.toFixed(2)}`);
  check(`chart due bar (${theme}) >= 3:1 vs card`, due >= 3, `computed ${due.toFixed(4)}`);
  const line = contrastRgb(tokenRgb(map, "teal"), card);
  console.log(`  ${theme} chart accuracy line vs card: ${line.toFixed(2)}`);
  check(`chart accuracy line (${theme}) >= 3:1 vs card`, line >= 3, `computed ${line.toFixed(4)}`);
  const neutralName = theme === "light" ? "ink3" : "muted";
  const solid = contrastRgb(tokenRgb(map, neutralName), card);
  console.log(`  ${theme} chart questions bar solid ${solid.toFixed(2)}`);
  check(`chart questions bar solid (${theme}) >= 3:1 vs card`, solid >= 3, `computed ${solid.toFixed(4)}`);
}

console.log(failures === 0 ? `\nAll contrast tests passed.` : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
