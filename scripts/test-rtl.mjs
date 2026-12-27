// RTL isolation tests (Localization Pass 1) — plain node, no dependencies.
// Targeted static checks: every site fixed for the RTL punctuation bug
// (English phrases/sentences rendered inside RTL flow) must carry an
// explicit isolation — dir="ltr" for identifiers/counts/codes, dir="auto"
// for free-form content that may be mixed-script, lri() (Unicode
// LRI/PDI) for plain-text constructed messages. Visual confirmation
// still needs a real browser post-deploy; these checks prove the
// isolation attributes are present at the fixed sites.
// Also guards the bidi-isolate byte trap: invisible isolate characters
// must appear ONLY as explicit "\u2066"/"\u2069" escapes, never as raw
// characters (a raw typed "isolate" was once U+0085, not U+2066).
// Run: node scripts/test-rtl.mjs  (exit 0 = all pass)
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

// ---- Tutor: bubbles + explain output + fallback content ----
const tutor = read("src/app/tutor/page.tsx");
// UI/UX5 — DELIBERATE: typographic chat (multi-line attrs);
// dir=auto on every message block retained.
check("tutor: chat bubbles are dir=auto", /key=\{i\}\s+dir="auto"\s+className=\{`msg/.test(tutor));
check("tutor: thinking bubble is dir=auto (arch-typing dots)",
  tutor.includes('<div dir="auto" className="msg ai tw:self-stretch"') &&
  tutor.includes('className="arch-typing"'));
check("tutor: explain output is dir=auto", /<p dir="auto" className="arch-body[^"]*" style=\{\{ whiteSpace: "pre-wrap"/.test(tutor));
check("tutor: drill-button subject isolated LTR", tutor.includes('<span dir="ltr">({weakest})</span>'));
check("tutor: offline fallback wraps content in lri()", (tutor.match(/lri\(/g) ?? []).length >= 4);
check("tutor: via-line provider wrapped in lri()", tutor.includes("provider: lri(providerName)"));

// ---- QuizRunner: question/options/explanation/policy ----
const qr = read("src/components/QuizRunner.tsx");
check("quiz: question text in dir=auto span", qr.includes('<span dir="auto">{q.question.question}</span>'));
// UI/UX5 — DELIBERATE: eyebrow "Question N · Subject" with both
// parts isolated LTR; option letter chip LTR + option text auto.
check("quiz: Q prefix isolated LTR", /<span dir="ltr" className="arch-num">\s*\{idx \+ 1\}/.test(qr));
check("quiz: subject isolated LTR", qr.includes('· <span dir="ltr">{q.question.subject}</span>'));
check("quiz: option letter LTR + option text auto", qr.includes('<span dir="ltr" className="arch-option-letter" aria-hidden="true">') && qr.includes("{String.fromCharCode(65 + i)}") && /<span dir="auto" className="tw:min-w-0 tw:flex-1">\s*\{o\}/.test(qr));
// Step 3b-audit2 (F02) — the explanation renders go through
// displayExplanation; the dir=auto isolation is unchanged, only the
// expression inside the span differs.
check("quiz: feedback explanation in dir=auto span", qr.includes('<span dir="auto">{currentExpl?.text ?? q.question.explanation}</span>'));
check("quiz: policy note isolated LTR", qr.includes('<span dir="ltr">{examResult.config.policyNote}</span>'));
check("quiz: review question/options/explanation isolated", qr.includes('<span dir="auto">{p.question.question}</span>') && qr.includes('<span dir="auto">{expl.text}</span>') && qr.includes('<span dir="auto">{p.question.pastPaperRef}</span>'));
check("quiz: changed-answer options isolated", (qr.match(/<span dir="auto">\{p\.options\[/g) ?? []).length === 2);

// ---- Library: note title/body/source ----
const library = read("src/app/library/page.tsx");
check("library: note title dir=auto (h2)", library.includes('<h2 dir="auto" className="arch-heading">{shown.title}</h2>'));
check("library: note body dir=auto", library.includes('<p dir="auto" id={bodyId} hidden={isHidden} className="arch-body tw:mt-3">') && library.includes("{shown.body}"));
check("library: reveal control has aria-expanded + aria-controls", library.includes("aria-expanded={!isHidden}") && library.includes("aria-controls={bodyId}"));
check("library: source line dir=auto", library.includes('<span dir="auto">{n.source}</span>'));
check("library: annotation aria-label wraps title in lri()", library.includes("tf(\"annotationAria\", { title: lri(n.title) })"));
// Step 2b — the key is built in the scoped-notes memo (loop variable
// `s`, original note `n` from NOTES); annotations still look up by
// that key, never by the localized title.
check("library: storage key stays on the original title", library.includes("key: `${s}||${n.title}`") && library.includes("annotations[e.key]"));

// ---- Home: brand, corrections, banner, weak areas, pattern ----
const home = read("src/app/page.tsx");
check("home: brand name isolated LTR", home.includes('<span dir="ltr">ETEA Prep Library — KP Government Jobs</span>'));
check("home: correction items dir=ltr", home.includes('<li key={c} dir="ltr">'));
check("home: pattern banner isolated LTR", home.includes('<span dir="ltr">{PATTERN_BANNER}</span>'));
// UI/UX5 — DELIBERATE: weak area folded into subject mastery;
// the weakest subject label flows through MasteryBar (role=img
// aria-label carries "subject: pct%") and the Practise link is
// labelled with the subject via nextActionDrill.
check("home: weak-area subject via MasteryBar + labelled Practise link", home.includes("label={row.subject}") && home.includes('aria-label={tf("nextActionDrill", { subject: row.subject })}'));
check("home: pattern name dir=auto", home.includes('<span dir="auto">{p.name}</span>'));
// Step 2a — the confidence badge is now the semantic TrackConfidenceBadge;
// the LTR isolation lives inside that component (dir="ltr" wrapper).
const statusBadges = read("src/components/StatusBadges.tsx");
check(
  "home: confidence badge isolated LTR",
  home.includes("<TrackConfidenceBadge conf={p.confidence} />") &&
    statusBadges.includes('<span dir="ltr">') &&
    statusBadges.includes("<StatusBadge label={badge.label}"),
);

// ---- Mock list + runner ----
const mockList = read("src/app/mock/page.tsx");
check("mock list: banner isolated LTR", mockList.includes('<span dir="ltr">{PATTERN_BANNER}</span>'));
check("mock list: title + note dir=auto", mockList.includes('<span dir="auto">{view.title}</span>') && mockList.includes('<span dir="auto">{view.note}</span>'));
const mockRun = read("src/app/mock/[id]/page.tsx");
check("mock runner: note dir=auto", mockRun.includes('<span dir="auto">{view.note}</span>'));
// UI/UX5 — DELIBERATE: policy note renders in QuizRunner prestart
// (scoring prop), isolated LTR there.
check("mock runner: policy note isolated LTR (QuizRunner prestart)", qr.includes('<span dir="ltr">{scoring.policyNote}</span>'));

// ---- Plan: day headings, task text, AI plan ----
const plan = read("src/app/plan/page.tsx");
check("plan: day heading dir=auto", plan.includes('<span dir="auto">{dayView.label}</span>'));
check("plan: task text dir=auto", plan.includes('<span dir="auto">{taskView.text}</span>'));
check("plan: AI plan output dir=auto", plan.includes('<p dir="auto" className="arch-body tw:mb-0" style={{ whiteSpace: "pre-wrap" }}>'));

// ---- Flashcards: card content, category, FSRS state line ----
const flash = read("src/app/flashcards/page.tsx");
// UI/UX5 — DELIBERATE: card faces carry dir=auto (or rtl+lang=ur
// for the Urdu toggle) on front/back text in both branches.
check("flashcards: card content dir=auto", (flash.match(/dir=\{showUrdu \? "rtl" : "auto"\}/g) ?? []).length === 3 && flash.includes("{flipped ? backText : frontText}") && flash.includes("{frontText}") && flash.includes("{backText}"));
check("flashcards: category dir=auto (localized label)", flash.includes('<span dir="auto">{cardView?.category ?? card.category}</span>'));
// Stage 2: the old last-grade line is replaced by the FSRS state line;
// the due value (a date or interval label) is wrapped in lri() so it
// cannot flip the Urdu sentence order.
check("flashcards: FSRS state-line due value wrapped in lri()", flash.includes('tf("fsrsStateLine"') && flash.includes("due: lri("));

// ---- Analysis: data cells + messages ----
const analysis = read("src/app/analysis/page.tsx");
check("analysis: title cells dir=auto", (analysis.match(/<td dir="auto">\{[am]\.title\}<\/td>/g) ?? []).length === 2);
check("analysis: date cells dir=auto (localized), kind/mode/time cells dir=ltr", analysis.includes('<td dir="auto">{formatStoredDate(m.date, lang)}</td>') && analysis.includes('<td dir="auto">{formatStoredDate(a.date, lang)}</td>') && analysis.includes('<td dir="ltr">{a.kind}</td>') && analysis.includes('<td dir="ltr">{r.mode}</td>') && analysis.includes('<td dir="ltr">{fmtMs(r.responseMs)}</td>'));
// UI/UX2 (W3 M42) — DELIBERATE assertion update: the question/first-
// answer cells gained style={{ maxWidth: 320, overflowWrap:
// "break-word" }} (bounding the 10-column table's scroll distance).
// The dir="auto" isolation this check exists to verify is unchanged;
// only the exact-cell pin now includes the style attribute.
check("analysis: item question/answers dir=auto", analysis.includes('<td dir="auto" style={{ maxWidth: 320, overflowWrap: "break-word" }}>{r.question}</td>') && analysis.includes('<td dir="auto" style={{ maxWidth: 320, overflowWrap: "break-word" }}>{r.firstAnswer ?? "—"}</td>'));
check("analysis: status message dir=auto", analysis.includes('<p dir="auto" className="muted" role="status">')); // U1 SW11: role="status" added; dir="auto" isolation unchanged
check("analysis: quarantine keys wrapped in lri()", analysis.includes("keys: lri("));

// ---- Review: ids, content, attribution ----
const review = read("src/app/review/page.tsx");
check("review: question id isolated LTR", /<span dir="ltr" className="arch-chip">\s*\{q\.id\}/.test(review));
// Step 3b-audit2 (F02) — the review card renders the display
// explanation (expl.text) in a dir=auto span. Phase 4A removed the
// pending-English queue, so its raw-explanation span
// (<span dir="auto">{q.explanation}</span>) no longer exists; the
// card isolation below is unchanged.
check("review: question/options/explanation dir=auto", review.includes('<span dir="auto" className="arch-heading tw:min-w-[200px] tw:flex-1">{q.question}</span>') && review.includes('<span dir="auto" className="tw:min-w-0">{o}</span>') && review.includes('<span dir="auto">{expl.text}</span>'));
check("review: reviewer isolated LTR, timestamp dir=auto (localized)", review.includes('<span dir="ltr">{by}</span>') && review.includes('<span dir="auto">{formatAppDateTime(new Date(at), lang)}</span>'));
check("review: structural issues dir=auto", review.includes('<span dir="auto">{st.issues.join("; ")}</span>'));

// ---- Issues: ids/dates LTR, free text auto ----
const issues = read("src/app/issues/page.tsx");
check("issues: date dir=auto (localized), qid/subject isolated LTR", issues.includes('<td dir="auto">{formatStoredDate(i.date, lang)}</td>') && issues.includes('<code dir="ltr">{i.qid}</code>') && issues.includes('<td dir="ltr">{i.subject ?? "—"}</td>'));
// Step 2b — the correction cell keeps dir="auto" and the "—" fallback,
// with the explicit no-suggested-correction choice rendered instead
// of an empty dash when the reporter chose it.
check("issues: correction/source dir=auto", issues.includes('i.noSuggestedCorrection ? t("noSuggestedCorrectionLabel") : (i.proposedCorrection ?? "—")') && issues.includes('<td dir="auto">{i.source ?? "—"}</td>') && issues.includes("<td dir=\"auto\">"));
check("issues: telemetry message dir=auto", issues.includes('<td dir="auto" style={{ overflowWrap: "break-word" }}>'));

// ---- Vacancies / tracks / topics / links ----
const vac = read("src/app/vacancies/page.tsx");
check("vacancies: post/elig/src dir=auto, bps/last LTR", vac.includes('<td dir="auto">{v.post}</td>') && vac.includes('<td dir="ltr">{v.bps}</td>') && vac.includes('<td dir="ltr">{v.last}</td>'));
check("vacancies: etea.online link isolated LTR", vac.includes('<a dir="ltr" href="https://etea.online/"'));
const tracks = read("src/app/tracks/page.tsx");
check("tracks: name/pattern dir=auto, bps/conf LTR", tracks.includes('<span dir="auto">{tr.name}</span>') && tracks.includes('<span dir="auto">{tr.pattern}</span>') && tracks.includes('<span dir="ltr" className="arch-chip arch-chip-selected">') && tracks.includes("{tr.bps}"));
const trackDetail = read("src/app/tracks/[id]/page.tsx");
check("track detail: content isolated", trackDetail.includes('<p dir="auto" className="arch-body tw:mt-2">{tr.elig}</p>') && trackDetail.includes('<p dir="auto" className="arch-body tw:mt-2">{tr.pattern}</p>') && trackDetail.includes('<span dir="auto">{view.note}</span>'));
const topics = read("src/app/topics/page.tsx");
// UI/UX5 — DELIBERATE: topics items are arch-rows.
check("topics: label list items dir=auto", (topics.match(/<li dir="auto" className="arch-row">/g) ?? []).length === 2);
const links = read("src/app/links/page.tsx");
check("links: name LTR, note dir=auto", links.includes('<span dir="ltr" className="arch-heading tw:block tw:break-words">{name}</span>') && links.includes('<span dir="auto" className="muted tw:mt-0.5 tw:block">{note}</span>'));

// ---- Components: Nav brand, TutorHealth provider/latency ----
const nav = read("src/components/Nav.tsx");
check("nav: brand name isolated LTR", nav.includes('<span dir="ltr">📚 ETEA Prep Library</span>'));
const health = read("src/components/TutorHealth.tsx");
check("health: provider+model isolated LTR", /<span dir="ltr">\s*\{PROVIDER_LABELS\[key\] \?\? key\} \(\{p\.model/.test(health));
check("health: latency isolated LTR", health.includes('<span dir="ltr">{p.latencyMs} ms</span>'));

// ---- Bidi-isolate byte trap: escapes only, never raw characters ----
const i18n = read("src/lib/i18n.tsx");
check("lri() uses explicit U+2066/U+2069 escapes", i18n.includes('"\\u2066"') && i18n.includes('"\\u2069"'));
const data = read("src/lib/data.ts");
check("data.ts LRI/PDI use explicit escapes", data.includes('const LRI = "\\u2066"') && data.includes('const PDI = "\\u2069"'));

const rawHits = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else {
      const src = fs.readFileSync(p, "utf8");
      // Raw LRI/PDI (U+2066/U+2069) or C1 controls (U+0080-U+009F,
      // including the U+0085 NEL that once impersonated an isolate)
      // must never appear literally in source.
      if (/[\u2066\u2069\u0080-\u009F]/.test(src)) rawHits.push(p);
    }
  }
}
walk(join(ROOT, "src"));
check("no raw isolate/control characters in src/", rawHits.length === 0, rawHits.join(", "));

// ---- Step 2a — duration isolation: every minsLabel render must sit
// inside a dir="ltr" span (a bare duration lets its number jump in RTL
// mode). Each file's render is checked against its own wrapping code.
function isolatedBefore(src, needle, windowChars = 120) {
  const i = src.indexOf(needle);
  if (i < 0) return false;
  return src.slice(Math.max(0, i - windowChars), i).includes('dir="ltr"');
}
const planPage = read("src/app/plan/page.tsx");
const analysisPage = read("src/app/analysis/page.tsx");
// UI/UX5 — DELIBERATE: home time card replaced by today strip
// (streak/questions/accuracy); totalMinutes duration now lives on
// analysis only (pinned below). Home state line stays dir=auto.
check("rtl: home state line dir=auto, no bare duration", home.includes('<span dir="auto">\n                {tf("cardsDueNew"') && !home.includes("stats.totalMinutes"));
check("rtl: plan task duration isolated", isolatedBefore(planPage, 'tf("minsLabel", { mins })'));
check("rtl: quiz results duration isolated", isolatedBefore(qr, 'tf("minsLabel", { mins: Math.round((Date.now() - startTs) / 60000) })'));
// UI/UX4 — DELIBERATE: minsLabel now inside Counter format, still
// wrapped in the dir=ltr span.
check("rtl: analysis time stat duration isolated (Counter format in dir=ltr)",
  analysisPage.includes('<span dir="ltr">') &&
  analysisPage.includes('format={(n) => tf("minsLabel", { mins: Math.round(n) })}') &&
  analysisPage.includes("value={stats.totalMinutes}"));
check("rtl: analysis mock-history duration isolated", isolatedBefore(analysisPage, 'tf("minsLabel", { mins: Math.round(m.seconds / 60) })'));
check("rtl: analysis detail duration isolated", isolatedBefore(analysisPage, 'tf("minsLabel", { mins: Math.round(selected.seconds / 60) })'));
const mockListPage = read("src/app/mock/page.tsx");
const trackDetailPage = read("src/app/tracks/[id]/page.tsx");
check("rtl: mock card duration isolated", isolatedBefore(mockListPage, 'tf("minsLabel", { mins: m.minutes })'));
check("rtl: track detail duration isolated", isolatedBefore(trackDetailPage, 'tf("minsLabel", { mins: m.minutes })'));
// Percentages: the per-subject accuracy cell and the chart table cell.
// UI/UX5 — DELIBERATE: per-subject % via MasteryCell isolated LTR.
check("rtl: analysis per-subject percentage isolated", analysisPage.includes("<MasteryCell accuracy={v.accuracy} />") && /<span dir="ltr" className="arch-num">\s*\{Math\.round\(accuracy\)\}%/.test(analysisPage));
const charts = read("src/components/AnalysisCharts.tsx");
check("rtl: chart table percentage isolated", charts.includes("<span dir=\"ltr\">{p.accuracy}%</span>"));
// Meaning icons are never flipped: scaleX(-1) appears exactly once,
// on the collapse chevron only (.shell-flip-rtl).
const css = read("src/app/globals.css");
check("rtl: only the collapse chevron flips", (css.match(/scaleX\(-1\)/g) ?? []).length === 1 && css.includes(".shell-flip-rtl"));
// "0 / 63" regression: the home plan fraction stays an isolated span.
check("rtl: home plan fraction stays isolated (0/63 regression)", home.includes("<span dir=\"ltr\">") && home.includes("{planDone} / 63"));

console.log(failures === 0 ? `\nAll RTL tests passed.` : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
