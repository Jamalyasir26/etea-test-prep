// Language (English / Roman Urdu / اردو RTL) + dark mode, persisted in localStorage.
// UI CHROME is translated here: every user-facing UI string (headings,
// descriptions, buttons, placeholders, labels, nav, footer, health
// indicator, privacy disclosures) goes through STRINGS with en + ur.
// CONTENT (notes, MCQs, flashcards, tracks, patterns, vacancy rows) keeps
// its original wording in this pass — see LOCALIZATION-PLAN.md for the
// tri-language content structure (schema + fallback helper live in
// src/lib/data.ts; no content is translated yet).
//
// FALLBACK RULE (documented): t()/tf() look up the current language,
// then fall back to English, then to the key itself. Roman Urdu
// ("roman") is complete for every key (completed in the lazy-load
// batch, Nov 2026 — the 138 long explanatory paragraphs that used to
// fall back to English now have roman entries), and Urdu ("ur") is
// complete for every key: the test suite fails if any key lacks
// roman or ur.
// Deliberate exceptions (English kept, listed in the report): proper
// names (ETEA, KPPSC, Gemini, Groq, OpenRouter), IDs/codes, the scoring
// policy notes (factual precision statements), CORRECTIONS / the pattern
// banner (factual content), and format examples ("e.g. ISL-001").
"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { safeRead, safeWrite } from "./tracking";

export type Lang = "en" | "roman" | "ur";
/** Resolved theme actually applied (dataset.theme is only ever this). */
export type Theme = "light" | "dark";
/** Stored preference (etea_theme_next): an explicit theme, or "system"
 *  to follow prefers-color-scheme live. */
export type ThemePref = Theme | "system";

export type StrEntry = { en: string; roman?: string; ur?: string };

const STRINGS: Record<string, StrEntry> = {
  // ---- Nav ----
  home: { en: "Home", roman: "Home", ur: "ہوم" },
  library: { en: "Library", roman: "Library", ur: "لائبریری" },
  practice: { en: "Practice", roman: "Mashq", ur: "مشق" },
  mocks: { en: "Mock Tests", roman: "Mock Tests", ur: "موک ٹیسٹ" },
  zamungkor: { en: "ZamungKor 2026", roman: "ZamungKor 2026", ur: "زمونگ کور 2026" },
  flashcards: { en: "Flashcards", roman: "Flashcards", ur: "فلیش کارڈز" },
  tutor: { en: "AI Tutor", roman: "AI Ustad", ur: "اے آئی استاد" },
  plan: { en: "Study Plan", roman: "Mutalaa Mansooba", ur: "مطالعے کا منصوبہ" },
  analysis: { en: "Analysis", roman: "Tajziya", ur: "تجزیہ" },
  tracks: { en: "Post Tracks", roman: "Post Tracks", ur: "عہدوں کے ٹریک" },
  topics: { en: "Past-Paper Topics", roman: "Past-Paper Mozuaat", ur: "پاسٹ پیپر کے موضوعات" },
  vacancies: { en: "Vacancies", roman: "Aasamiyan", ur: "آسامیاں" },
  links: { en: "Official Links", roman: "Sarkari Links", ur: "سرکاری لنکس" },
  issues: { en: "Issues", roman: "Masaail", ur: "مسائل" },
  review: { en: "Review", roman: "Jaaiza", ur: "جائزہ" },
  brandTagline: {
    en: "KP Government Jobs — personal preparation",
    roman: "KP Sarkari Mulazmatein — zaati tayyari",
    ur: "کے پی سرکاری ملازمتیں — ذاتی تیاری",
  },
  navMenuLabel: { en: "Navigation menu", roman: "Menu", ur: "مینیو" },
  mainNavLabel: { en: "Main", roman: "Markazi", ur: "مرکزی" },
  languageLabel: { en: "Language", roman: "Zubaan", ur: "زبان" },
  toggleDarkLabel: { en: "Toggle dark mode", roman: "Dark mode badlein", ur: "تاریک موڈ بدلیں" },
  light: { en: "Light", roman: "Roshan", ur: "روشن" },
  dark: { en: "Dark", roman: "Tareek", ur: "تاریک" },

  // ---- App shell (Stage 3 foundation) ----
  sidebarCollapse: { en: "Collapse sidebar", roman: "Sidebar sametein", ur: "سائڈبار سمیٹیں" },
  sidebarExpand: { en: "Expand sidebar", roman: "Sidebar phelaein", ur: "سائڈبار پھیلائیں" },
  sidebarNavFilter: { en: "Filter navigation…", roman: "Navigation chhantein…", ur: "صفحات فلٹر کریں…" },
  sidebarNavFilterLabel: { en: "Filter navigation links", roman: "Navigation links chhantein", ur: "صفحات فلٹر کریں" },
  closeMenu: { en: "Close navigation menu", roman: "Navigation menu band karein", ur: "مینیو بند کریں" },
  skipToContent: { en: "Skip to main content", roman: "Markazi mawad par jaein", ur: "مرکزی مواد پر سیدھے جائیں" },
  reviewNow: { en: "Review now", roman: "Abhi dohraein", ur: "ابھی دہرائیں" },
  noNavResults: { en: "No matching pages", roman: "Koi mutabiq safha nahi", ur: "کوئی صفحہ نہیں ملا" },

  // ---- Footer ----
  footerP1: {
    en: "All questions are original practice questions, not ETEA papers. Patterns are labelled per project — ETEA sets paper composition per project. Always verify against your specific advertisement / roll number slip.",
    roman: "Tamam sawalat asli mashqi sawalat hain, ETEA ke parchy nahi. Pattern har mansoobe ke lihaaz se bataye gaye hain — ETEA har mansoobe ke liye parchy ki tarkeeb khud tay karta hai. Hamesha apne makhsoos ishtihar / roll number slip se tasdeeq karen.",
    ur: "تمام سوالات اصل مشقی سوالات ہیں، ETEA کے پرچے نہیں۔ پیٹرن ہر پروجیکٹ کے لیے الگ بتائے گئے ہیں۔ ETEA ہر پروجیکٹ کے لیے پرچے کی ترکیب خود طے کرتا ہے۔ ہمیشہ اپنے مخصوص اشتہار / رول نمبر سلپ سے تصدیق کریں۔",
  },
  footerP2: {
    en: "AI Tutor answers are generated from this library only. All practice questions are AI-generated and unreviewed unless marked reviewed — mocks are provisional practice built from those unreviewed items. Trusted mode uses reviewed items only. No Hadith numbers, references, dates or quotes are invented on this site.",
    roman: "AI Tutor ke jawab sirf is library se banaye jate hain. Tamam mashqi sawalat AI se bane hue aur ghair jaiza shuda hain jab tak un par jaiza shuda ka nishan na ho — mock inhi ghair jaiza shuda cheezon par mabni aarzi mashq hain. Trusted mode sirf jaiza shuda cheezain istemal karta hai. Is site par Hadith ke number, hawala jaat, tareekhain ya iqtibasat ghare nahi jate.",
    ur: "اے آئی استاد کے جوابات صرف اس لائبریری کی بنیاد پر بنائے جاتے ہیں۔ تمام مشقی سوالات اے آئی سے بنے ہوئے اور غیر جائزہ شدہ ہیں، جب تک ان پر جائزہ شدہ کا نشان نہ ہو۔ موک انہی غیر جائزہ شدہ سوالات پر مبنی عارضی مشق ہیں۔ قابل اعتماد موڈ صرف جائزہ شدہ سوالات استعمال کرتا ہے۔ اس سائٹ پر حدیث کے نمبر، حوالہ جات، تاریخیں یا اقتباسات گھڑے نہیں جاتے۔",
  },
  footerP3: {
    en: "Search engines are asked not to index this site (robots.txt / noindex), but that is not access control: anyone with the link can open it, and a real access gate is future work.",
    roman: "Search engine se kaha gaya hai ke is site ko index na karen (robots.txt / noindex), lekin yeh rasai ki pabandi nahi hai: link rakhne wala koi bhi ise khol sakta hai, aur asal access gate mustaqbil ka kaam hai.",
    ur: "سرچ انجنوں سے کہا گیا ہے کہ اس سائٹ کو انڈیکس نہ کریں (robots.txt / noindex)، لیکن یہ رسائی کی روک تھام نہیں ہے: جس کے پاس لنک ہو، وہ اسے کھول سکتا ہے، اور رسائی روکنے کا اصل انتظام آئندہ کا کام ہے۔",
  },

  // ---- Shared chrome ----
  dashboard: { en: "Preparation Dashboard", roman: "Tayyari Dashboard", ur: "تیاری کا ڈیش بورڈ" },
  noAttempts: {
    en: "No attempts yet — take a quiz or a mock and your numbers will appear here.",
    roman: "Abhi koi attempt nahi — aik quiz ya mock dein, phir aap ke numbers yahan aayein ge.",
    ur: "ابھی کوئی کوشش نہیں۔ ایک کوئز یا موک دیں، پھر آپ کے نمبر یہاں آئیں گے۔",
  },
  start: { en: "Start", roman: "Shuru karein", ur: "شروع کریں" },
  next: { en: "Next", roman: "Agla", ur: "اگلا" },
  back: { en: "Back", roman: "Peechay", ur: "واپس" },
  submit: { en: "Submit", roman: "Submit karein", ur: "جمع کریں" },
  correct: { en: "Correct!", roman: "Sahi!", ur: "درست!" },
  wrong: { en: "Wrong", roman: "Ghalat", ur: "غلط" },
  score: { en: "Score", roman: "Number", ur: "نمبر" },
  accuracy: { en: "Accuracy", roman: "Durustgi", ur: "درستگی" },
  attempts: { en: "Attempts", roman: "Koshishein", ur: "کوششیں" },
  streak: { en: "Day streak", roman: "Musalsal din", ur: "مسلسل دن" },
  // Phase 4A — Home stats loading skeleton (shown only until the real
  // computed values load after mount; never a fake number).
  statsLoading: { en: "Loading...", roman: "Load ho raha hai...", ur: "لوڈ ہو رہا ہے…" },
  // Stage 4A (PWA) — install affordance, offline badge, tutor offline
  // state, and the service-worker update notice.
  pwaInstallTitle: { en: "Install the app", roman: "App install karein", ur: "ایپ انسٹال کریں" },
  pwaInstallBody: {
    en: "Add ETEA Prep Library to your home screen for offline study.",
    roman: "ETEA Prep Library ko home screen par add karein taake offline parh sakein.",
    ur: "ETEA Prep Library کو اپنی ہوم اسکرین پر شامل کریں تاکہ آف لائن پڑھ سکیں۔",
  },
  pwaInstallButton: { en: "Install App", roman: "App Install Karein", ur: "ایپ انسٹال کریں" },
  pwaInstallDismiss: { en: "Not now", roman: "Abhi nahi", ur: "ابھی نہیں" },
  pwaIosHint: {
    en: "On iPhone/iPad: tap Share, then “Add to Home Screen”.",
    roman: "iPhone/iPad par: Share dabayein, phir “Add to Home Screen” muntakhib karein.",
    ur: "آئی فون / آئی پیڈ پر: Share دبائیں، پھر “Add to Home Screen” منتخب کریں۔",
  },
  pwaOfflineBadge: { en: "Offline", roman: "Offline", ur: "آف لائن" },
  // UI/UX4 §7 honesty: notes/practice are lazy chunks — they work
  // offline only after being opened once online (SW-cached chunk).
  // Flashcards are in the shell bundle (content-core) and always work.
  pwaOfflineTutor: {
    en: "You are offline. The live AI tutor needs an internet connection, so new questions cannot be sent right now. Flashcards keep working offline, and so do notes and practice questions you have already opened once while online.",
    roman: "Aap offline hain. Live AI tutor ko internet chahiye, is liye abhi naye sawal nahi bheje ja sakte. Flashcards offline chalte rahenge; notes aur practice sawal bhi, agar woh pehle aik dafa online khul chuke hon.",
    ur: "آپ آف لائن ہیں۔ براہ راست اے آئی استاد کو انٹرنیٹ درکار ہے، اس لیے ابھی نئے سوالات نہیں بھیجے جا سکتے۔ فلیش کارڈز آف لائن چلتے رہیں گے، اور وہ نوٹس اور مشقی سوالات بھی جو پہلے ایک دفعہ آن لائن کھل چکے ہوں۔",
  },
  pwaUpdateAvailable: {
    en: "A new version is available.",
    roman: "Naya version dastiyab hai.",
    ur: "نیا نسخہ دستیاب ہے۔",
  },
  pwaUpdateRefresh: {
    en: "Refresh to update",
    roman: "Update ke liye refresh karein",
    ur: "اپڈیٹ کے لیے تازہ کریں",
  },
  pwaUpdateDismiss: { en: "Later", roman: "Baad mein", ur: "بعد میں" },
  // Stage 4B (Quran audio) — example recitation blocks on Tajweed
  // notes + the sticky mini player. Rule labels and Surah names are
  // content (proper names / approved labels) and stay in English.
  quranListenHeading: { en: "Example recitation", roman: "Misaal tilawat", ur: "نمونے کی تلاوت" },
  quranListenIntro: {
    en: "Listen to the example ayah, recited by Mishary Alafasy. Audio streams from a free CDN and needs an internet connection.",
    roman: "Misaal ayat sunein, Mishary Alafasy ki tilawat. Audio muft CDN se stream hoti hai aur internet chahiye.",
    ur: "نمونے کی آیت سنیں، Mishary Alafasy کی تلاوت میں۔ آڈیو مفت CDN سے چلتی ہے اور اس کے لیے انٹرنیٹ درکار ہے۔",
  },
  quranPlayAudio: { en: "Play Audio", roman: "Audio chalayein", ur: "آڈیو چلائیں" },
  quranPlay: { en: "Play", roman: "Chalayein", ur: "چلائیں" },
  quranPause: { en: "Pause", roman: "Rokein", ur: "روکیں" },
  quranRetry: { en: "Retry", roman: "Dobara koshish", ur: "دوبارہ کوشش" },
  quranRepeat: { en: "Repeat", roman: "Takraar", ur: "تکرار" },
  quranClosePlayer: { en: "Close player", roman: "Player band karein", ur: "پلیئر بند کریں" },
  quranPlayerLabel: { en: "Quran audio player", roman: "Quran audio player", ur: "قرآن پاک کا آڈیو پلیئر" },
  quranSpeedToggle: { en: "Playback speed: {speed}", roman: "Raftar: {speed}", ur: "چلانے کی رفتار: {speed}" },
  quranAyahRef: { en: "Surah {surah}, Ayah {ayah}", roman: "Surah {surah}, Ayat {ayah}", ur: "سورت {surah}، آیت {ayah}" },
  quranDemoWord: { en: "Example word", roman: "Misaal lafz", ur: "نمونے کا لفظ" },
  quranAudioNeedsInternet: {
    en: "Audio needs an internet connection. Notes keep working offline.",
    roman: "Audio ke liye internet chahiye. Notes offline chalte rahenge.",
    ur: "آڈیو کے لیے انٹرنیٹ چاہیے۔ نوٹس آف لائن چلتے رہیں گے۔",
  },
  quranAudioUnavailable: {
    en: "Audio could not be loaded. Check your connection and try again.",
    roman: "Audio load nahi ho saki. Connection check kar ke dobara koshish karein.",
    ur: "آڈیو لوڈ نہیں ہو سکی۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔",
  },
  timeSpent: { en: "Time spent", roman: "Waqt", ur: "لگایا گیا وقت" },
  weakAreas: { en: "Weak Areas", roman: "Kamzor Hissay", ur: "کمزور حصے" },
  drill: { en: "Drill", roman: "Mashq", ur: "مشق" },
  drillArrow: { en: "Drill →", roman: "Mashq →", ur: "← مشق" },
  export: { en: "Export progress", roman: "Progress export karein", ur: "پیش رفت محفوظ کریں" },
  import: { en: "Import progress", roman: "Progress import karein", ur: "پیش رفت لائیں" },
  loading: { en: "Loading…", roman: "Load ho raha hai…", ur: "لوڈ ہو رہا ہے…" },
  // Lazy banks — chunk-load failure states. The offline variant is
  // shown when the device reports offline (a subject never opened
  // online has no cached chunk); the generic variant otherwise.
  bankLoadFailed: {
    en: "Questions could not be loaded. Please check your connection and try again.",
    roman: "Sawal load nahi ho sake. Connection check kar ke dobara koshish karein.",
    ur: "سوالات لوڈ نہیں ہو سکے۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔",
  },
  bankLoadFailedOffline: {
    en: "You are offline and this subject has not been opened before, so its questions are not saved on this device yet. Connect to the internet once to load it.",
    roman: "Aap offline hain aur yeh subject pehle kabhi nahi khola gaya, is liye is ke sawal is device par save nahi hain. Isay load karne ke liye aik dafa internet connect karein.",
    ur: "آپ آف لائن ہیں اور یہ مضمون پہلے کبھی نہیں کھولا گیا، اس لیے اس کے سوالات اس ڈیوائس پر محفوظ نہیں ہیں۔ اسے لوڈ کرنے کے لیے ایک دفعہ انٹرنیٹ سے جڑیں۔",
  },
  close: { en: "Close", roman: "Band karein", ur: "بند کریں" },
  cancel: { en: "Cancel", roman: "Mansookh karein", ur: "منسوخ کریں" },
  subjectWord: { en: "Subject", roman: "Mazmoon", ur: "مضمون" },
  totalWord: { en: "Total", roman: "Kul", ur: "کل" },
  correctWord: { en: "Correct", roman: "Sahi", ur: "درست" },
  dateWord: { en: "Date", roman: "Tareekh", ur: "تاریخ" },
  questionWord: { en: "Question", roman: "Sawal", ur: "سوال" },
  topicWord: { en: "Topic", roman: "Mauzoo", ur: "موضوع" },
  sourceWord: { en: "Source", roman: "Maakhaz", ur: "ماخذ" },
  sourceLabel: { en: "Source:", roman: "Maakhaz:", ur: "ماخذ:" },
  allWord: { en: "All", roman: "Tamaam", ur: "تمام" },
  passWord: { en: "Pass", roman: "Pass", ur: "پاس" },
  problemWord: { en: "Problem", roman: "Masla", ur: "مسئلہ" },
  typeWord: { en: "Type", roman: "Qism", ur: "قسم" },
  titleWord: { en: "Title", roman: "Unwaan", ur: "عنوان" },
  modeWord: { en: "Mode", roman: "Mode", ur: "موڈ" },
  keyWord: { en: "Key", roman: "Kaleed", ur: "کلید" },
  messageWord: { en: "Message", roman: "Paighaam", ur: "پیغام" },
  minsLabel: { en: "{mins} min", roman: "{mins} minute", ur: "{mins} منٹ" },
  // Phase 2 — count fragments (replaces hardcoded "of" / "Q" literals).
  ofCount: { en: "{a} of {b}", roman: "{b} mein se {a}", ur: "{b} میں سے {a}" },
  questionsShort: { en: "{n} Q", roman: "{n} sawalat", ur: "{n} سوالات" },
  weeksLabel: { en: "{n} weeks", roman: "{n} haftay", ur: "{n} ہفتے" },
  daysLabel: { en: "{n} days", roman: "{n} din", ur: "{n} دن" },
  marksLabel: { en: "marks", roman: "number", ur: "نمبر" },
  scoringWord: { en: "Scoring:", roman: "Number bandi:", ur: "نمبر بندی:" },
  statusWord: { en: "Status:", roman: "Haalat:", ur: "حالت:" },
  byWord: { en: "by", roman: "bazaria", ur: "منجانب" },
  unreviewedWord: { en: "unreviewed", roman: "ghair jaaiza shuda", ur: "غیر جائزہ شدہ" },
  structuralWord: { en: "Structural:", roman: "Saakhti:", ur: "ساختی:" },

  // ---- Home ----
  homeIntro: {
    en: "Personal preparation — everything for upcoming KP tests in one place. {total} MCQs · {notes} notes · {cards} flashcards · {tracks} teaching post tracks · {mocks} mocks.",
    roman: "Zaati tayari — aane wale KP teston ke liye sab kuch ek jagah. {total} MCQs · {notes} notes · {cards} flashcards · {tracks} teaching post tracks · {mocks} mocks.",
    ur: "ذاتی تیاری — آنے والے کے پی ٹیسٹوں کے لیے سب کچھ ایک جگہ۔ {total} ایم سی کیو سوالات · {notes} نوٹس · {cards} فلیش کارڈز · {tracks} تدریسی عہدوں کے ٹریک · {mocks} موک۔",
  },
  correctionsHeading: {
    en: "⚠️ Corrections — read first.",
    roman: "⚠️ Corrections — pehle parhein.",
    ur: "⚠️ تصحیحات — پہلے پڑھیں۔",
  },
  planTasksDone: { en: "Plan tasks done", roman: "Mansoobay ke kaam mukammal", ur: "منصوبے کے کام مکمل" },
  // Stage 3 part 2 — Command Center (home) + analysis charts.
  planProgressLabel: { en: "Plan progress", roman: "Mansoobay ki peshraft", ur: "منصوبے کی پیش رفت" },
  chartDueForecast: { en: "Cards due — next 7 days", roman: "Cards due — agle 7 din", ur: "اگلے 7 دن میں دہرائے جانے والے کارڈ" },
  chartAccuracyTrend: { en: "Accuracy trend — last 14 days", roman: "Accuracy trend — aakhri 14 din", ur: "درستگی کا رجحان — پچھلے 14 دن" },
  chartNoData: { en: "No data for this chart yet.", roman: "Is chart ke liye abhi koi data nahi.", ur: "اس چارٹ کے لیے ابھی کوئی ڈیٹا نہیں۔" },
  chartDueWord: { en: "Due", roman: "Dohraai ke liye tayyar", ur: "دہرائی کے لیے تیار" },
  chartAccuracyWord: { en: "Accuracy", roman: "Durustgi", ur: "درستگی" },
  chartQuestionsWord: { en: "Questions", roman: "Sawalaat", ur: "سوالات" },
  fullAnalysis: { en: "Full analysis →", roman: "Mukammal tajziya →", ur: "← مکمل تجزیہ" },
  patternSelectorHeading: {
    en: "Pattern selector — pick the version your advert follows",
    roman: "Pattern selector — woh version chunein jo aap ke advert ke mutabiq ho",
    ur: "اپنے اشتہار کے مطابق پیٹرن کا نسخہ منتخب کریں۔",
  },
  tutorLiveHeading: { en: "AI Tutor — live.", roman: "AI Ustad — braah-e-raast.", ur: "اے آئی استاد — براہ راست۔" },
  tutorLiveBody: {
    en: "The tutor calls Gemini (primary) with Groq and OpenRouter (free model) as fallbacks, server-side only. It answers from this library only, and says so when a question is outside the library. If live AI is down, the offline Study Assistant (library search) still works.",
    roman: "Tutor Gemini (primary) ko call karta hai, aur Groq aur OpenRouter (free model) fallback ke tor par hain, sirf server par. Woh sirf is library se jawab deta hai, aur jab sawal library se bahar ho to bata deta hai. Agar live AI band ho to offline Study Assistant (library search) phir bhi kaam karta hai.",
    ur: "استاد سب سے پہلے Gemini سے جواب لیتا ہے۔ اگر وہ جواب نہ دے تو Groq اور پھر OpenRouter (مفت ماڈل) سے پوچھتا ہے۔ یہ سب صرف سرور پر ہوتا ہے۔ وہ لائبریری کی بنیاد پر جواب دیتا ہے، اور جب سوال لائبریری سے باہر ہو تو بتا دیتا ہے۔ اگر براہ راست اے آئی کام نہ کرے تو آف لائن مطالعاتی معاون (لائبریری تلاش) پھر بھی کام کرتا ہے۔",
  },
  quickLibraryDesc: {
    en: "301 notes with recall-first prompts",
    roman: "301 notes, recall-first prompts ke saath",
    ur: "301 نوٹس، پہلے یاد کریں، پھر پڑھیں",
  },
  quickPracticeDesc: {
    en: "Topic quizzes, 20 per attempt",
    roman: "Topic quizzes, har attempt mein 20",
    ur: "موضوع وار کوئز، ہر کوشش میں 20 سوالات",
  },
  quickMocksDesc: {
    en: "{mocks} timed mocks / practice tests",
    roman: "{mocks} waqt walay mock / mashqi test",
    ur: "{mocks} مقررہ وقت والے موک / مشقی ٹیسٹ",
  },
  quickFlashDesc: {
    en: "70 cards, FSRS-7 adaptive spaced repetition",
    roman: "70 card, FSRS-7 mutabiqti waqfa takraar",
    ur: "70 کارڈ، FSRS-7 مطابقتی وقفے والی دہرائی",
  },
  quickTutorDesc: {
    en: "Live AI tutor (Gemini, Groq + OpenRouter fallbacks)",
    roman: "Braah-e-raast AI ustad (Gemini, Groq + OpenRouter mutabadil)",
    ur: "براہ راست اے آئی استاد (Gemini بنیادی، Groq اور OpenRouter متبادل)",
  },
  quickPlanDesc: {
    en: "3 / 6 / 12-week study plans",
    roman: "3 / 6 / 12 hafton ke study plans",
    ur: "3 / 6 / 12 ہفتوں کے مطالعے کے منصوبے",
  },
  quickAnalysisDesc: {
    en: "Live accuracy, trends, weak areas",
    roman: "Braah-e-raast durustgi, rujhanaat, kamzor hissay",
    ur: "براہ راست درستگی، رجحانات، کمزور حصے",
  },
  quickTracksDesc: {
    en: "{tracks} post tracks with patterns",
    roman: "{tracks} post tracks, patterns ke saath",
    ur: "{tracks} عہدوں کے ٹریک، پیٹرن کے ساتھ",
  },

  // ---- Tutor ----
  tutorTitle: { en: "AI Tutor — Ustad", roman: "AI Ustad", ur: "اے آئی استاد" },
  tutorIntro: {
    en: "This is the live tutor. It answers from this library only (RAG), in your selected language. If a question is outside the library, it says so instead of inventing. Mocks are provisional practice built from unreviewed AI-generated questions; Trusted mode uses reviewed items only.",
    roman: "Yeh live tutor hai. Woh sirf is library se jawab deta hai (RAG), aap ki muntakhab zuban mein. Agar sawal library se bahar ho to gharne ke bajaye bata deta hai. Mock ghair jaiza shuda AI se bane sawalat par mabni aarzi mashq hain; Trusted mode sirf jaiza shuda cheezain istemal karta hai.",
    ur: "یہ براہ راست استاد ہے۔ وہ صرف اس لائبریری کی بنیاد پر جواب دیتا ہے (RAG)، آپ کی منتخب زبان میں۔ اگر سوال لائبریری سے باہر ہو تو گھڑنے کے بجائے بتا دیتا ہے۔ موک غیر جائزہ شدہ اے آئی سے بنے سوالات پر مبنی عارضی مشق ہیں؛ قابل اعتماد موڈ صرف جائزہ شدہ سوالات استعمال کرتا ہے۔",
  },
  tutorPrivacy: {
    en: "Privacy: your question goes to Gemini, Groq or OpenRouter (the AI providers) to generate the answer. Don't share sensitive personal data. Your questions are not stored on this site.",
    roman: "Privacy: aap ka sawal jawab banane ke liye Gemini, Groq ya OpenRouter (AI providers) ko jata hai. Hassas zaati data share na karen. Aap ke sawalat is site par mehfooz nahi hote.",
    ur: "رازداری: آپ کا سوال جواب بنانے کے لیے Gemini، Groq یا OpenRouter (اے آئی فراہم کنندگان) کو جاتا ہے۔ حساس ذاتی ڈیٹا نہ لکھیں۔ آپ کے سوالات اس سائٹ پر محفوظ نہیں ہوتے۔",
  },
  tutorAnnotationsOn: {
    en: "Your private note annotations are included in this chat (you enabled this in the Library). Turn it off there any time.",
    roman: "Aap ke niji note annotations is chat mein shamil hain (aap ne yeh Library mein enable kiya tha). Wahan se kisi bhi waqt band kar sakte hain.",
    ur: "نوٹوں پر آپ کے نجی حاشیے اس گفتگو میں شامل ہیں (آپ نے یہ لائبریری میں فعال کیا تھا)۔ آپ وہاں سے کسی بھی وقت اسے بند کر سکتے ہیں۔",
  },
  answerLanguage: { en: "Answer language:", roman: "Jawab ki language:", ur: "جواب کی زبان:" },
  answerLanguageHint: {
    en: "Answers come back in this language. The rest of the site keeps your selected language.",
    roman: "Jawab isi language mein aayein ge. Baqi site aap ki selected language mein rahe gi.",
    ur: "جوابات اسی زبان میں آئیں گے۔ باقی سائٹ آپ کی منتخب زبان میں رہے گی۔",
  },
  tutorLangAria: { en: "Tutor answer language", roman: "Ustad ke jawaab ki zubaan", ur: "استاد کے جواب کی زبان" },
  tutorGreeting: {
    en: "Ustad — your AI tutor. Ask about any topic in this library, ask it to explain a wrong answer, or ask for a revision plan. Answers come from this library only.",
    roman: "Ustad — aap ka AI tutor. Is library ke kisi bhi topic par poochhein, ghalat jawab ki wazahat mangein, ya revision plan mangein. Jawab sirf is library se aate hain.",
    ur: "استاد — آپ کا اے آئی استاد۔ اس لائبریری کے کسی بھی موضوع پر پوچھیں، غلط جواب کی وضاحت مانگیں، یا دہرائی کا منصوبہ مانگیں۔ جوابات صرف اس لائبریری سے آتے ہیں۔",
  },
  thinking: { en: "Ustad is thinking…", roman: "Ustad soch raha hai…", ur: "استاد سوچ رہا ہے…" },
  askPlaceholder: {
    en: "Ask a question… e.g. What is scaffolding in pedagogy?",
    roman: "Sawal poochhein… masalan: What is scaffolding in pedagogy?",
    ur: "سوال پوچھیں… مثلاً: تدریسیات میں سکیفولڈنگ کیا ہے؟",
  },
  askLabel: { en: "Ask the tutor", roman: "Tutor se poochhein", ur: "استاد سے پوچھیں" },
  askButton: { en: "Ask", roman: "Poochhein", ur: "پوچھیں" },
  quickBloom: {
    en: "Explain Bloom's Taxonomy",
    roman: "Bloom's Taxonomy samjhayein",
    ur: "بلوم کی درجہ بندی سمجھائیں",
  },
  quickSurahs: { en: "Surahs in the Quran?", roman: "Quran mein Suratein?", ur: "قرآن پاک میں کتنی سورتیں ہیں؟" },
  drillWeakest: {
    en: "Drill my weakest subject",
    roman: "Mere weakest subject ki drill karwayein",
    ur: "میرے کمزور ترین مضمون کی مشق کروائیں",
  },
  explainHeading: { en: "Explain one MCQ", roman: "Aik MCQ ki wazahat", ur: "ایک ایم سی کیو کی وضاحت" },
  explainDesc: {
    en: "Enter a question ID (e.g. ISL-001) to get a full explanation.",
    roman: "Mukammal wazahat ke liye question ID likhein (masalan ISL-001).",
    ur: "مکمل وضاحت کے لیے سوال کا نمبر لکھیں (مثلاً ISL-001)۔",
  },
  explainIdLabel: { en: "Question ID", roman: "Sawaal ka number", ur: "سوال کا نمبر" },
  explainButton: { en: "Explain", roman: "Wazahat karein", ur: "وضاحت کریں" },
  explaining: { en: "Explaining…", roman: "Wazahat ho rahi hai…", ur: "وضاحت ہو رہی ہے…" },
  explainError: {
    en: "Could not explain right now.",
    roman: "Abhi wazahat nahi ho saki.",
    ur: "ابھی وضاحت نہیں ہو سکی۔",
  },
  reachTutorError: {
    en: "Could not reach the tutor.",
    roman: "Tutor tak rasai nahi ho saki.",
    ur: "استاد سے رابطہ نہیں ہو سکا۔",
  },
  reachTutorRetry: {
    en: "Could not reach the tutor. Check your connection and try again.",
    roman: "Tutor tak rasai nahi ho saki. Apna connection check karein aur dobara koshish karein.",
    ur: "استاد سے رابطہ نہیں ہو سکا۔ اپنا کنکشن چیک کریں اور دوبارہ کوشش کریں۔",
  },
  liveUnavailable: {
    en: "Live AI is unavailable right now.",
    roman: "Live AI abhi available nahi hai.",
    ur: "براہ راست اے آئی ابھی دستیاب نہیں ہے۔",
  },
  // Phase 2 — API error codes: routes return { error, code }; the
  // client renders the matching key below when the code is known and
  // falls back to the raw `error` string otherwise (provider
  // diagnostics stay English — see the report's exception list).
  apiErrSameOrigin: {
    en: "This API only accepts requests from the ETEA Prep site itself.",
    roman: "Yeh API sirf ETEA Prep site se requests leti hai.",
    ur: "یہ اے پی آئی صرف ETEA Prep سائٹ کی درخواستیں قبول کرتی ہے۔",
  },
  apiErrEmptyQuestion: {
    en: "Please type a question first.",
    roman: "Pehle aik sawal likhein.",
    ur: "پہلے ایک سوال لکھیں۔",
  },
  apiErrQuestionTooLong: {
    en: "Please keep the question under 2000 characters.",
    roman: "Sawal 2000 characters se kam rakhein.",
    ur: "سوال 2000 حروف سے کم رکھیں۔",
  },
  apiErrRateDaily: {
    en: "Daily limit reached (100 tutor requests/day for one user). Please try again tomorrow — your quizzes, mocks and flashcards still work offline.",
    roman: "Daily limit poori ho gayi (aik user ke liye 100 tutor requests/day). Kal dobara koshish karein — aap ke quiz, mock aur flashcards offline kaam karte hain.",
    ur: "روزانہ کی حد پوری ہو گئی (ایک صارف کے لیے روزانہ استاد سے 100 درخواستیں)۔ کل دوبارہ کوشش کریں۔ آپ کے کوئز، موک اور فلیش کارڈز آف لائن کام کرتے ہیں۔",
  },
  apiErrRateMinute: {
    en: "Too many requests — please wait a minute and try again (10/minute).",
    roman: "Zyada requests — aik minute intezar karein aur dobara koshish karein (10/minute).",
    ur: "درخواستیں بہت زیادہ ہو گئی ہیں۔ ایک منٹ انتظار کریں اور دوبارہ کوشش کریں (10/منٹ)۔",
  },
  apiErrQuestionNotFound: {
    en: "Question not found.",
    roman: "Sawal nahi mila.",
    ur: "سوال نہیں ملا۔",
  },
  apiErrExplainFailed: {
    en: "Could not explain this question right now.",
    roman: "Is sawal ki wazahat abhi nahi ho saki.",
    ur: "اس سوال کی وضاحت ابھی نہیں ہو سکی۔",
  },
  apiErrPlanFailed: {
    en: "Could not generate a plan right now.",
    roman: "Abhi plan nahi ban saka.",
    ur: "ابھی منصوبہ نہیں بن سکا۔",
  },
  apiErrTutorFailed: {
    en: "The tutor could not answer right now. Please try again.",
    roman: "Tutor abhi jawab nahi de saka. Dobara koshish karein.",
    ur: "استاد ابھی جواب نہیں دے سکا۔ دوبارہ کوشش کریں۔",
  },
  offlineFound: {
    en: "Offline search in this library found:",
    roman: "Is library mein offline search ko mila:",
    ur: "اس لائبریری میں آف لائن تلاش سے یہ ملا:",
  },
  offlineNoteLabel: { en: "Note", roman: "Note", ur: "نوٹ" },
  offlineMcqLabel: { en: "MCQ", roman: "MCQ", ur: "ایم سی کیو" },
  noMatchFallback: {
    en: "No matching note or question was found in this library either — try rephrasing, or use the Library section.",
    roman: "Is library mein koi matching note ya sawal nahi mila — dobara lafzon mein poochhen, ya Library section istemal karen.",
    ur: "اس لائبریری میں اس سے ملتا جلتا کوئی نوٹ یا سوال نہیں ملا۔ اپنا سوال دوسرے لفظوں میں پوچھیں، یا لائبریری کا حصہ استعمال کریں۔",
  },
  yourAnnotations: {
    en: "Your annotations on this topic:",
    roman: "Is topic par aap ke hashiye:",
    ur: "اس موضوع پر آپ کے حاشیے:",
  },
  viaLine: {
    en: "— via {provider} (live AI)",
    roman: "— bazaria {provider} (braah-e-raast AI)",
    ur: "— بذریعہ {provider} (براہ راست اے آئی)",
  },

  // ---- Tutor health indicator ----
  checkingStatus: {
    en: "Checking live AI status…",
    roman: "Live AI status check ho raha hai…",
    ur: "براہ راست اے آئی کی حالت چیک ہو رہی ہے…",
  },
  statusFailedSummary: {
    en: "Live AI status could not be checked ({reason}). The tutor page shows details, and the offline library search still works.",
    roman: "Live AI status check nahi ho saki ({reason}). Tutor page par tafseel hai, aur offline library search phir bhi kaam karti hai.",
    ur: "براہ راست اے آئی کی حالت چیک نہیں ہو سکی ({reason})۔ استاد کے صفحے پر تفصیل ہے، اور آف لائن لائبریری تلاش پھر بھی کام کرتی ہے۔",
  },
  statusFailedFull: {
    en: "Live AI status could not be checked ({reason}). The offline library search below still works.",
    roman: "Live AI status check nahi ho saki ({reason}). Neeche offline library search phir bhi kaam karti hai.",
    ur: "براہ راست اے آئی کی حالت چیک نہیں ہو سکی ({reason})۔ نیچے آف لائن لائبریری تلاش پھر بھی کام کرتی ہے۔",
  },
  reasonHttp: {
    en: "the status check returned {status}",
    roman: "status check ne {status} diya",
    ur: "حالت جانچنے پر {status} ملا",
  },
  reasonUnexpected: {
    en: "the status check returned an unexpected response",
    roman: "status check ne ghair mutawaqqa jawab diya",
    ur: "حالت جانچنے پر غیر متوقع جواب ملا",
  },
  reasonTimeout: {
    en: "the status check timed out (cold start can take a while — try Refresh)",
    roman: "status check timeout ho gaya (cold start mein waqt lag sakta hai — Refresh karein)",
    ur: "حالت کی جانچ کا وقت ختم ہو گیا (کولڈ اسٹارٹ میں وقت لگ سکتا ہے، تازہ کر کے دیکھیں)",
  },
  reasonUnreachable: {
    en: "the status check could not be reached",
    roman: "status check tak rasai nahi ho saki",
    ur: "حالت کی جانچ سے رابطہ نہیں ہو سکا",
  },
  refreshStatus: { en: "Refresh status", roman: "Status refresh karein", ur: "حالت تازہ کریں" },
  liveStatusNow: { en: "Live AI status now:", roman: "Live AI status ab:", ur: "براہ راست اے آئی کی حالت اب:" },
  noProvider: {
    en: "no provider is responding — the tutor will use the offline library search.",
    roman: "koi provider jawab nahi de raha — tutor offline library search use kare ga.",
    ur: "کوئی فراہم کنندہ جواب نہیں دے رہا، اس لیے استاد آف لائن لائبریری تلاش استعمال کرے گا۔",
  },
  summaryResponding: { en: "{names} responding", roman: "{names} jawaab de raha hai", ur: "{names} سے جواب آ رہا ہے" },
  summaryNotResponding: {
    en: "{names} not responding",
    roman: "{names} jawab nahi de raha",
    ur: "{names} سے جواب نہیں آ رہا",
  },
  coldStartNote: {
    en: "This check ran on a cold instance — a timeout here usually clears on retry.",
    roman: "Yeh check cold instance par chali — yahan ka timeout aam tor par dobara koshish par saaf ho jata hai.",
    ur: "یہ جانچ کولڈ انسٹینس پر چلی۔ یہاں کا ٹائم آؤٹ عام طور پر دوبارہ کوشش پر ختم ہو جاتا ہے۔",
  },
  statusResponding: { en: "responding", roman: "jawaab de raha hai", ur: "جواب دے رہا ہے" },
  statusNotConfigured: { en: "not configured", roman: "tarteeb nahi di gayi", ur: "ترتیب نہیں دی گئی" },
  statusError: { en: "error", roman: "kharaabi", ur: "خرابی" },
  statusErrorClass: { en: "error ({errorClass})", roman: "kharaabi ({errorClass})", ur: "خرابی ({errorClass})" },
  unknownModel: { en: "unknown model", roman: "namalum model", ur: "نامعلوم ماڈل" },

  // ---- Library ----
  libraryTitle: { en: "Library — Notes", roman: "Library — Notes", ur: "لائبریری — نوٹس" },
  libraryIntro1: {
    en: "Short, exam-focused, original notes.",
    roman: "Mukhtasar, exam par markooz, original notes.",
    ur: "مختصر، امتحان پر مرکوز، اصل نوٹس۔",
  },
  recallFirst: { en: "Recall first:", roman: "Pehle yaad karein:", ur: "پہلے یاد کریں:" },
  libraryIntro2: {
    en: "cover the note, recall it from memory, then read. Plain re-reading is low-utility; retrieval practice is high-utility.",
    roman: "Note dhampen, hafze se yaad karen, phir parhen. Sirf dobara parhna kam faida mand hai; hafze se yaad karne ki mashq zyada faida mand hai.",
    ur: "نوٹ ڈھانپیں، حافظے سے یاد کریں، پھر پڑھیں۔ صرف دوبارہ پڑھنا کم فائدہ مند ہے؛ حافظے سے یاد کرنے کی مشق زیادہ فائدہ مند ہے۔",
  },
  optInLabel: {
    en: "Include my note annotations in tutor answers",
    roman: "Mere note annotations tutor ke jawabon mein shamil karein",
    ur: "نوٹوں پر میرے حاشیے استاد کے جوابات میں شامل کریں",
  },
  optInDesc: {
    en: "Off by default. Your annotations are private notes stored on this device only — they are NOT sent to the AI tutor unless you enable this. When enabled, the tutor sees them as your own notes alongside the library.",
    roman: "Default tor par band hai. Aap ke annotations niji notes hain jo sirf is device par mehfooz hain — jab tak aap yeh enable na karen, AI tutor ko nahi bheje jate. Enable hone par tutor unhein library ke sath aap ke apne notes ke tor par dekhta hai.",
    ur: "بنیادی طور پر بند ہے۔ آپ کے حاشیے نجی نوٹ ہیں جو صرف اس ڈیوائس پر محفوظ ہیں، اور جب تک آپ یہ فعال نہ کریں، اے آئی استاد کو نہیں بھیجے جاتے۔ فعال ہونے پر استاد انہیں لائبریری کے ساتھ آپ کے اپنے نوٹوں کے طور پر دیکھتا ہے۔",
  },
  searchNotesPlaceholder: { en: "Search notes…", roman: "Notes talash karein…", ur: "نوٹس تلاش کریں…" },
  searchNotesLabel: { en: "Search notes", roman: "Notes talash karein", ur: "نوٹس تلاش کریں" },
  noNotesMatch: {
    en: "No notes match that search.",
    roman: "Is search par koi note nahi mila.",
    ur: "اس تلاش میں کوئی نوٹ نہیں ملا۔",
  },
  recallReveal: {
    en: "Recall first — tap to reveal",
    roman: "Pehle yaad karein — zahir karne ke liye dabayein",
    ur: "پہلے یاد کریں، پھر ظاہر کرنے کے لیے دبائیں",
  },
  hideAgain: { en: "Hide again", roman: "Dobara chhupayein", ur: "دوبارہ چھپائیں" },
  annotationLabel: {
    en: "Owner annotation (private — not sent to the tutor unless enabled above)",
    roman: "Owner annotation (private — tutor ko nahi bheja jata jab tak oopar enable na ho)",
    ur: "مالک کا حاشیہ (نجی: جب تک اوپر فعال نہ ہو، استاد کو نہیں بھیجا جاتا)",
  },
  annotationPlaceholder: {
    en: "Your own note on this topic — a correction, a reminder, a link to check…",
    roman: "Is topic par aap ka apna note — aik correction, aik reminder, check karne ke liye link…",
    ur: "اس موضوع پر آپ کا اپنا نوٹ: ایک تصحیح، ایک یاد دہانی، چیک کرنے کے لیے لنک…",
  },
  saveAnnotation: { en: "Save annotation", roman: "Annotation save karein", ur: "حاشیہ محفوظ کریں" },
  annotationSaved: {
    en: "Saved privately on this device.",
    roman: "Is device par privately save ho gaya.",
    ur: "اس ڈیوائس پر نجی طور پر محفوظ ہو گیا۔",
  },
  annotationAria: {
    en: "Owner annotation for {title}",
    roman: "{title} ke liye owner annotation",
    ur: "{title} کے لیے مالک کا حاشیہ",
  },

  // ---- Practice ----
  practiceTitle: { en: "Practice — Topic Quizzes", roman: "Mashq — Mozui Quizzes", ur: "مشق — موضوع وار کوئز" },
  practiceIntro1: {
    en: "20 questions per attempt, shuffled every time. Instant feedback after each question. All questions are original practice questions, labelled “AI-generated — not verified” (drafted by AI, structurally checked).",
    roman: "Har koshish mein 20 sawalat, har bar mile jule. Har sawal ke baad fori feedback. Tamam sawalat asli mashqi sawalat hain, jin par “AI-generated — not verified” ka label hai (AI se likhe gaye, structurally check shuda).",
    ur: "ہر کوشش میں 20 سوالات، ہر بار نئی ترتیب میں۔ ہر سوال کے بعد فوری بازخورد۔ تمام سوالات اصل مشقی سوالات ہیں، جن پر “AI-generated — not verified” کا لیبل ہے (اے آئی سے لکھے گئے، ساختی طور پر جانچے گئے)۔",
  },
  notEteaQuestions: {
    en: "They are not ETEA questions.",
    roman: "Ye ETEA ke questions nahi hain.",
    ur: "یہ ETEA کے سوالات نہیں ہیں۔",
  },
  newSet: { en: "New set (shuffle again)", roman: "Naya set (dobara shuffle)", ur: "نیا سیٹ (دوبارہ ملائیں)" },
  quizTitle: { en: "{subject} quiz — 20 questions", roman: "{subject} quiz — 20 sawalat", ur: "{subject} کوئز — 20 سوالات" },

  // ---- Mock list ----
  mockIntroA: {
    en: "Each mock states which pattern variant it follows. ZamungKor mocks are disjoint (no question repeats across them). Track mocks draw from the",
    roman: "Har mock batata hai ke woh kis pattern variant par hai. ZamungKor mock alag alag hain (un mein koi sawal dohraya nahi jata). Track mock",
    ur: "ہر موک بتاتا ہے کہ وہ پیٹرن کی کس قسم پر مبنی ہے۔ زمونگ کور موک ایک دوسرے سے الگ ہیں (ان میں کوئی سوال دہرایا نہیں جاتا)۔ ٹریک موک",
  },
  mockIntroB: { en: "shared practice bank", roman: "mushtarika mashqi bank", ur: "مشترکہ مشقی بینک" },
  mockIntroC: {
    en: "— questions may repeat across track mocks; this is stated on each mock because the track mocks share the same subject banks.",
    roman: "se bante hain — track mockon mein sawalat dohraye ja sakte hain; yeh har mock par likha hai kyunke track mock aik hi subject bankon se bante hain.",
    ur: "سے لیے جاتے ہیں، اس لیے ٹریک موکوں میں سوالات دہرائے جا سکتے ہیں۔ یہ بات ہر موک پر اس لیے لکھی ہے کہ تمام ٹریک موک مضامین کے ایک ہی بینک سے بنتے ہیں۔",
  },
  mockIntroD: {
    en: "All mocks are practice mocks, not official ETEA papers.",
    roman: "Tamam mocks practice mocks hain, official ETEA papers nahi.",
    ur: "تمام موک مشقی موک ہیں، سرکاری ETEA پرچے نہیں۔",
  },

  // ---- ZamungKor section ----
  zamSectionTitle: {
    en: "ZamungKor 2026 — Current Preparation",
    roman: "ZamungKor 2026 — Maujooda Tayyari",
    ur: "زمونگ کور 2026 — موجودہ تیاری",
  },
  zamSectionIntro: {
    en: "Two halves, kept separate. The current half follows the official ETEA Project 891 syllabus. The previous half keeps the old proxy pattern exactly as it was — it is not the current pattern.",
    roman: "Do hisse, alag alag. Maujooda hissa ETEA Project 891 ke official syllabus par hai. Pichla hissa purane proxy pattern ko bilkul waisa hi rakhta hai jaisa tha — ye maujooda pattern nahi hai.",
    ur: "دو حصے، الگ الگ۔ موجودہ حصہ ETEA پروجیکٹ 891 کے سرکاری نصاب پر مبنی ہے۔ پچھلا حصہ پرانے متبادل پیٹرن کو بالکل ویسا ہی رکھتا ہے جیسا تھا — یہ موجودہ پیٹرن نہیں ہے۔",
  },
  zamSectionCurrentHeading: {
    en: "Current — official syllabus (Project 891)",
    roman: "Maujooda — official syllabus (Project 891)",
    ur: "موجودہ — سرکاری نصاب (پروجیکٹ 891)",
  },
  zamSectionCurrentBadge: {
    en: "Official syllabus — Project 891",
    roman: "Official syllabus — Project 891",
    ur: "سرکاری نصاب — پروجیکٹ 891",
  },
  zamSectionCurrentNote: {
    en: "Composition confirmed from the official ETEA Project 891 course-content PNG. Each paper is 60 questions. The 45-minute duration and computer-based format are the owner's decision, NOT stated by ETEA — confirm on your roll-number slip.",
    roman: "Tarkeeb ETEA Project 891 ke official course-content PNG se confirmed hai. Har paper 60 sawalat ka hai. 45 minute ka waqt aur computer-based format malik ka faisla hai, ETEA ne nahi likha — apni roll-number slip par confirm karein.",
    ur: "ترکیب ETEA پروجیکٹ 891 کے سرکاری کورس مواد (PNG) سے مصدقہ ہے۔ ہر پرچہ 60 سوالات کا ہے۔ 45 منٹ کا وقت اور کمپیوٹر پر مبنی امتحان مالک کا فیصلہ ہے، ETEA نے یہ نہیں لکھا — اپنی رول نمبر سلپ پر تصدیق کریں۔",
  },
  zamSectionPreviousHeading: {
    en: "Previous — proxy pattern (superseded)",
    roman: "Pichla — proxy pattern (khatm shuda)",
    ur: "پچھلا — متبادل پیٹرن (ختم شدہ)",
  },
  zamSectionPreviousBadge: {
    en: "Previous pattern — proxy",
    roman: "Pichla pattern — proxy",
    ur: "پچھلا پیٹرن — متبادل",
  },
  zamSectionPreviousNote: {
    en: "The pattern used before the official syllabus was published: Islamiyat 30, English 15, Urdu 15, Pak Studies 15, Maths 15, Pedagogy 10 — 100 questions, 100 minutes. It comes from the user-supplied Merged-Districts table (NOT VERIFIED) and is superseded by the official syllabus. Kept unchanged for reference and revision.",
    roman: "Official syllabus shaya hone se pehle wala pattern: Islamiyat 30, English 15, Urdu 15, Pak Studies 15, Maths 15, Pedagogy 10 — 100 sawalat, 100 minute. Ye user-supplied Merged-Districts table se hai (NOT VERIFIED) aur official syllabus se khatm ho gaya hai. Hawale aur revision ke liye bilkul waisa hi rakha gaya hai.",
    ur: "سرکاری نصاب شائع ہونے سے پہلے والا پیٹرن: اسلامیات 30، انگریزی 15، اردو 15، مطالعہ پاکستان 15، ریاضی 15، تدریسیات 10 — 100 سوالات، 100 منٹ۔ یہ صارف کی دی ہوئی ضم شدہ اضلاع والی جدول سے ہے (تصدیق نہیں ہوئی) اور سرکاری نصاب سے ختم ہو گیا ہے۔ حوالے اور دہرائی کے لیے اسے بالکل ویسا ہی رکھا گیا ہے۔",
  },
  zamSectionSyllabusLink: {
    en: "Official syllabus — Project 891 course content (PNG)",
    roman: "Official syllabus — Project 891 course content (PNG)",
    ur: "سرکاری نصاب — پروجیکٹ 891 کورس مواد (PNG)",
  },
  zamSectionViewLedger: {
    en: "Coverage ledger (Vacancies page)",
    roman: "Coverage ledger (Vacancies page)",
    ur: "احاطہ جدول (آسامیوں کا صفحہ)",
  },
  zamSectionOpenLink: {
    en: "Open the ZamungKor section — current and previous preparation, kept separate",
    roman: "ZamungKor section kholein — maujooda aur pichli tayyari, alag alag",
    ur: "زمونگ کور سیکشن کھولیں — موجودہ اور پچھلی تیاری، الگ الگ",
  },
  mockProv1: {
    en: "Mocks are provisional practice built from unreviewed AI-generated questions.",
    roman: "Mocks ghair jaiza shuda AI-generated questions par mabni provisional practice hain.",
    ur: "موک غیر جائزہ شدہ اے آئی سے بنے سوالات پر مبنی عارضی مشق ہیں۔",
  },
  trustedModeLabel: { en: "Trusted mode", roman: "Qabil-e-aitemad mode", ur: "قابل اعتماد موڈ" },
  mockProv2: {
    en: "uses reviewed questions only and returns fewer questions when not enough have been reviewed yet — it never fills the gap with unreviewed items.",
    roman: "sirf jaiza shuda sawalat istemal karta hai aur jab kaafi jaiza shuda sawalat na hon to kam sawalat deta hai — khali jagah kabhi ghair jaiza shuda cheezon se nahi bharta.",
    ur: "صرف جائزہ شدہ سوالات استعمال کرتا ہے۔ جب کافی جائزہ شدہ سوالات نہ ہوں تو کم سوالات دیتا ہے، اور کمی کو غیر جائزہ شدہ سوالات سے کبھی نہیں بھرتا۔",
  },
  provisionalMode: { en: "Provisional (all questions)", roman: "Provisional (tamam questions)", ur: "عارضی (تمام سوالات)" },
  trustedMode: { en: "Trusted (reviewed only)", roman: "Trusted (sirf reviewed)", ur: "قابل اعتماد (صرف جائزہ شدہ)" },
  mockModeGroup: { en: "Mock mode", roman: "Mock mode", ur: "موک موڈ" },
  trustedAvailableRest: {
    en: "reviewed questions available in Trusted mode.",
    roman: "reviewed questions Trusted mode mein available hain.",
    ur: "جائزہ شدہ سوالات قابل اعتماد موڈ میں دستیاب ہیں۔",
  },
  noReviewedYet: {
    en: "No reviewed questions yet — provisional practice only.",
    roman: "Abhi koi reviewed questions nahi — sirf provisional practice.",
    ur: "ابھی کوئی جائزہ شدہ سوالات نہیں۔ صرف عارضی مشق۔",
  },
  mockOwnConfig: { en: " — this mock's own config.", roman: " — is mock ki apni config.", ur: " — اس موک کی اپنی ترتیب۔" },
  noPolicyNote: {
    en: " — ETEA has published no negative-marking policy for these projects.",
    roman: " — in mansoobon ke liye ETEA ne negative marking ki koi policy shaya nahi ki.",
    ur: " — ان پروجیکٹوں کے لیے ETEA نے منفی نمبر بندی کی کوئی پالیسی شائع نہیں کی۔",
  },
  scoringForRun: { en: "Scoring for this run: ", roman: "Is run ke liye scoring: ", ur: "اس کوشش کے لیے نمبر بندی: " },
  scoringForAria: { en: "Scoring for {title}", roman: "{title} ke liye scoring", ur: "{title} کے لیے نمبر بندی" },
  scoringDefaultOption: { en: "Mock default ({label})", roman: "Mock default ({label})", ur: "موک ڈیفالٹ ({label})" },
  scoringZeroOption: { en: "No penalty (policy unknown)", roman: "Koi katoti nahi (policy namalum)", ur: "کوئی کٹوتی نہیں (پالیسی نامعلوم)" },
  scoringPenaltyOption: {
    en: "−0.25 per wrong answer (unverified assumption)",
    roman: "Har ghalat jawab par −0.25 katoti (ghair musaddaqa mafrooza)",
    ur: "ہر غلط جواب پر −0.25 کی کٹوتی (غیر مصدقہ مفروضہ)",
  },
  startMock: { en: "Start mock", roman: "Mock shuru karein", ur: "موک شروع کریں" },
  startMockTrusted: { en: "Start mock (Trusted)", roman: "Mock shuru karein (Trusted)", ur: "موک شروع کریں (قابل اعتماد)" },

  // ---- Mock runner ----
  mockNotFound: { en: "Mock not found", roman: "Mock nahi mila", ur: "موک نہیں ملا" },
  backToMocks: { en: "Back to all mocks", roman: "Tamam mocks par wapas", ur: "تمام موکوں پر واپس جائیں" },
  trustedOnlyLabel: { en: "Trusted-only:", roman: "Sirf qabil-e-aitemad:", ur: "صرف قابل اعتماد:" },
  trustedNoteRest: {
    en: "questions — only owner-reviewed/approved items",
    roman: "questions — sirf owner-reviewed/approved items",
    ur: "سوالات — صرف مالک سے جائزہ شدہ/منظور شدہ سوالات",
  },
  trustedNoteReviewed: { en: "{reviewed} reviewed", roman: "{reviewed} jaiza shuda", ur: "{reviewed} جائزہ شدہ" },
  reviewedWord: { en: "reviewed", roman: "jaiza shuda", ur: "جائزہ شدہ" },
  trustedNoteInMock: { en: "in this mock", roman: "is mock mein", ur: "اس موک میں" },
  trustedNoteShortfall: { en: "the shortfall is not filled.", roman: "kami poori nahi ki jati.", ur: "کمی پوری نہیں کی جاتی۔" },
  overrideSuffix: {
    en: " (you overrode the mock default on the mock list)",
    roman: " (aap ne mock list par mock default override kiya tha)",
    ur: " (آپ نے موک فہرست میں موک کا ڈیفالٹ تبدیل کیا تھا)",
  },

  // ---- Plan ----
  studyPlanHeading: { en: "Study Plan", roman: "Mutalaa Mansuba", ur: "مطالعے کا منصوبہ" },
  daysWord: { en: "days", roman: "din", ur: "دن" },
  planAlertTitle: { en: "Sample timetable — adjust to your schedule.", roman: "Sample timetable — apne schedule ke mutabiq adjust karein.", ur: "نمونہ ٹائم ٹیبل ہے، اپنے شیڈول کے مطابق بدلیں۔" },
  planAlertBody: {
    en: "No credible source prescribes 2–3 hours/day for ETEA. The base plan is 21 days, 2–3 hours/day, 63 tasks (~50 hours).",
    roman: "Koi motabar source ETEA ke liye rozana 2–3 ghante tajweez nahi karta. Base plan 21 din, rozana 2–3 ghante, 63 tasks (~50 ghante) hai.",
    ur: "کوئی معتبر ماخذ ETEA کے لیے روزانہ 2–3 گھنٹے تجویز نہیں کرتا۔ بنیادی منصوبہ 21 دن کا ہے، روزانہ 2–3 گھنٹے، 63 کام (~50 گھنٹے)۔",
  },
  tasksDone: { en: "tasks done", roman: "kaam mukammal", ur: "کام مکمل" },
  generateAiPlan: { en: "Generate AI plan", roman: "AI plan banayein", ur: "اے آئی سے منصوبہ بنائیں" },
  planPrivacy: {
    en: "Privacy: generating an AI plan sends your chosen length and weakest subjects to Gemini, Groq or OpenRouter (the AI providers). Don't share sensitive personal data.",
    roman: "Privacy: AI plan banane se aap ki muntakhab muddat aur kamzor tareen mazameen Gemini, Groq ya OpenRouter (AI providers) ko jate hain. Hassas zaati data share na karen.",
    ur: "رازداری: اے آئی منصوبہ بنانے کے لیے آپ کی منتخب کردہ مدت اور کمزور ترین مضامین Gemini، Groq یا OpenRouter (اے آئی فراہم کنندگان) کو بھیجے جاتے ہیں۔ حساس ذاتی ڈیٹا نہ بھیجیں۔",
  },
  generatingPlan: { en: "Generating your plan…", roman: "Aap ka plan ban raha hai…", ur: "آپ کا منصوبہ بن رہا ہے…" },
  planError: { en: "Could not generate a plan right now.", roman: "Abhi plan nahi ban saka.", ur: "ابھی منصوبہ نہیں بن سکا۔" },
  aiPlanHeading: { en: "AI-generated plan ({weeks} weeks)", roman: "AI-generated plan ({weeks} haftay)", ur: "اے آئی سے بنایا گیا منصوبہ ({weeks} ہفتے)" },
  aiPlanNote: {
    en: "AI-generated — not verified. Sample timetable; adjust to your schedule.",
    roman: "AI-generated — not verified. Sample timetable; apne schedule ke mutabiq adjust karein.",
    ur: "اے آئی سے بنایا گیا ہے، تصدیق نہیں ہوئی۔ نمونہ ٹائم ٹیبل ہے، اپنے شیڈول کے مطابق بدلیں۔",
  },
  tasksDoneAria: { en: "{done} of {total} tasks done", roman: "{total} mein se {done} kaam mukammal", ur: "{total} میں سے {done} کام مکمل" },

  // ---- Flashcards ----
  flashTitle: {
    en: "Flashcards — FSRS-7 (adaptive spaced repetition)",
    roman: "Flashcards — FSRS-7 (mutabiqti waqfa takrar)",
    ur: "فلیش کارڈز — FSRS-7 (مطابقتی وقفے والی دہرائی)",
  },
  flashIntro: {
    en: "Answer before flipping the card (retrieval practice). Grade yourself: Again / Hard / Good / Easy. FSRS-7 adapts each card's interval from its stability and difficulty: new cards start with short same-day steps (about 1 and 10 minutes), and each grade button shows the exact interval that grade will set. Only cards due now (plus new cards) are in the session — future-due cards stay out unless you turn on cram mode.",
    roman: "Card palatne se pehle jawab den (retrieval practice). Khud ko grade den: Again / Hard / Good / Easy. FSRS-7 har card ka interval us ke stability aur difficulty ke mutabiq banata hai: naye card mukhtasar same-day steps (taqreeban 1 aur 10 minute) se shuru hote hain, aur har grade button woh exact interval dikhata hai jo woh grade set kare ga. Session mein sirf abhi due card (aur naye card) hote hain — future-due card bahar rehte hain jab tak aap cram mode enable na karen.",
    ur: "کارڈ پلٹنے سے پہلے جواب دیں (حافظے سے یاد کرنے کی مشق)۔ خود کو درجہ دیں: دوبارہ / مشکل / اچھا / آسان۔ FSRS-7 ہر کارڈ کا وقفہ اس کے استحکام اور مشکل کے مطابق مقرر کرتا ہے۔ نئے کارڈ اسی دن کے مختصر مراحل (تقریباً 1 اور 10 منٹ) سے شروع ہوتے ہیں، اور ہر درجے کا بٹن وہی وقفہ دکھاتا ہے جو وہ درجہ مقرر کرے گا۔ سیشن میں صرف وہی کارڈ ہوتے ہیں جن کی دہرائی کا وقت آ گیا ہو (اور نئے کارڈ)۔ آئندہ دہرائی والے کارڈ اس وقت تک شامل نہیں ہوتے جب تک آپ کرام موڈ فعال نہ کریں۔",
  },
  categoryLabel: { en: "Category", roman: "Zumra", ur: "زمرہ" },
  cramLabel: {
    en: "Cram mode (also show future-due cards)",
    roman: "Cram mode (future-due cards bhi dikhayein)",
    ur: "کرام موڈ (آئندہ دہرائی والے کارڈ بھی دکھائیں)",
  },
  sessionLabel: { en: "Session:", roman: "Session:", ur: "سیشن:" },
  recalledLabel: { en: "recalled", roman: "yaad kiye gaye", ur: "یاد کیے گئے" },
  sessionFinished: { en: "Session finished", roman: "Session mukammal", ur: "سیشن مکمل" },
  sessionFinishedBody: {
    en: "Recalled {fraction} cards. Cards still in learning were shown again this session; the rest return on their FSRS-scheduled day. Flashcard self-ratings are kept separate from quiz/mock accuracy on the Analysis page.",
    roman: "{fraction} card yaad kiye gaye. Seekhne ke marhale mein maujood card is session mein dobara dikhaye gaye; baqi apne FSRS muqarrara din wapas aayen ge. Flashcard self-ratings Analysis page par quiz/mock accuracy se alag rakhi jati hain.",
    ur: "{fraction} کارڈ یاد کیے گئے۔ جو کارڈ ابھی سیکھنے کے مرحلے میں ہیں، وہ اسی سیشن میں دوبارہ دکھائے گئے۔ باقی کارڈ FSRS کے مقرر کردہ دن واپس آئیں گے۔ فلیش کارڈ کی خود درجہ بندی تجزیہ صفحے پر کوئز اور موک کی درستگی سے الگ رکھی جاتی ہے۔",
  },
  reviewAgain: { en: "Review again", roman: "Dobara review karein", ur: "دوبارہ دہرائیں" },
  cardLabel: { en: "Card", roman: "Card", ur: "کارڈ" },
  // Stage 2 — FSRS card state line + migration notice. State names are
  // short chrome (roman included); the migration notice is a long
  // paragraph, so roman falls back to English per the fallback rule.
  stateNew: { en: "New", roman: "Naya", ur: "نیا" },
  stateLearning: { en: "Learning", roman: "Seekhna", ur: "سیکھنا" },
  stateReview: { en: "Review", roman: "Jaiza", ur: "دہرائی" },
  stateRelearning: { en: "Relearning", roman: "Dobara seekhna", ur: "دوبارہ سیکھنا" },
  fsrsStateLine: {
    en: "FSRS: {state} · next review {due}",
    roman: "FSRS: {state} · agla review {due}",
    ur: "FSRS: {state} · اگلی دہرائی {due}",
  },
  flashGradedNextReview: {
    en: "Last card graded — next review {date} ({interval})",
    roman: "Pichla card grade ho gaya — agla review {date} ({interval})",
    ur: "پچھلے کارڈ کو درجہ دے دیا گیا۔ اگلی دہرائی: {date} ({interval})",
  },
  flashMigratedNotice: {
    en: "Your flashcard schedule moved to FSRS-7 (adaptive spaced repetition). {migrated} card(s) kept their due dates (intervals restarted); {reset} card(s) had no usable schedule and started fresh. Your previous schedule was saved unchanged as a backup.",
    roman: "Aap ka flashcard schedule FSRS-7 (adaptive spaced repetition) par muntaqil ho gaya. {migrated} card ki due dates barqarar rahin (intervals dobara shuru hue); {reset} card ka koi qaabil istemal schedule nahi tha aur woh naye sire se shuru hue. Aap ka pichla schedule baghair tabdeeli ke backup ke tor par mehfooz kar liya gaya.",
    ur: "آپ کے فلیش کارڈز کا شیڈول FSRS-7 (مطابقتی وقفے والی دہرائی) پر منتقل ہو گیا۔ {migrated} کارڈز کی دہرائی کی تاریخیں برقرار رہیں (وقفے نئے سرے سے شروع ہوئے)؛ {reset} کارڈز کا کوئی قابل استعمال شیڈول نہیں تھا، اس لیے وہ نئے سرے سے شروع ہوئے۔ آپ کا پچھلا شیڈول بغیر کسی تبدیلی کے بیک اپ کے طور پر محفوظ کر لیا گیا۔",
  },
  flashMigrationBackupFailed: {
    en: "The backup of your previous schedule could not be saved, so your previous schedule was left unchanged — the migration will retry on your next visit.",
    roman: "Aap ke pichle schedule ka backup mehfooz nahi ho saka, is liye pichla schedule baghair tabdeeli ke chhor diya gaya — agli bar migration dobara koshish kare gi.",
    ur: "آپ کے پچھلے شیڈول کا بیک اپ محفوظ نہیں ہو سکا، اس لیے پچھلا شیڈول بغیر تبدیلی کے رہنے دیا گیا۔ اگلی مرتبہ منتقلی کی دوبارہ کوشش کی جائے گی۔",
  },
  cardsDueLabel: { en: "Cards due today", roman: "Cards due aaj", ur: "آج دہرائے جانے والے کارڈ" },
  newCard: { en: "new card", roman: "naya card", ur: "نیا کارڈ" },
  flipCard: { en: "Flip card", roman: "Card paltein", ur: "کارڈ پلٹیں" },
  noCardsDue: { en: "No cards due today in this category.", roman: "Is category mein aaj koi card due nahi.", ur: "اس زمرے میں آج دہرائے جانے والا کوئی کارڈ نہیں۔" },
  noCardsDueHint: {
    en: "Turn on cram mode to also review future-due cards, or pick another category.",
    roman: "Future-due cards bhi review karne ke liye cram mode on karein, ya doosri category chunein.",
    ur: "آئندہ دہرائی والے کارڈ بھی دیکھنے کے لیے کرام موڈ فعال کریں، یا دوسرا زمرہ منتخب کریں۔",
  },

  // ---- Analysis ----
  mockWord: { en: "Mock", roman: "Mock", ur: "موک" },
  scoreWord: { en: "Score", roman: "Number", ur: "نمبر" },
  timeWord: { en: "Time", roman: "Waqt", ur: "وقت" },
  closeWord: { en: "Close", roman: "Band karein", ur: "بند کریں" },
  liveSuffix: { en: "— live", roman: "— barah-e-raast", ur: "— براہ راست" },
  storageWarningTitle: {
    en: "Saved-data problem — nothing was deleted.",
    roman: "Saved-data problem — kuch delete nahi hua.",
    ur: "محفوظ ڈیٹا میں مسئلہ ہے۔ کچھ حذف نہیں ہوا۔",
  },
  quarantineBody: {
    en: "{n} stored value(s) could not be read (keys: {keys}). The raw text was quarantined verbatim — download it below to inspect or recover it by hand. The affected section shows its empty state until the stored value is repaired or replaced.",
    roman: "{n} mehfooz shuda value(s) parhi nahi ja sakin (keys: {keys}). Raw text verbatim quarantine kar liya gaya — hath se jaanchne ya recover karne ke liye neeche se download karen. Mutasira hissa us waqt tak khali haalat dikhata hai jab tak mehfooz shuda value repair ya replace na ho.",
    ur: "{n} محفوظ شدہ قدریں پڑھی نہیں جا سکیں (کلیدیں: {keys})۔ خام متن جوں کا توں قرنطینہ میں رکھا گیا ہے۔ اسے ہاتھ سے جانچنے یا بحال کرنے کے لیے نیچے سے ڈاؤن لوڈ کریں۔ متاثرہ حصہ اس وقت تک خالی دکھائی دے گا جب تک محفوظ شدہ قدر درست یا تبدیل نہ ہو جائے۔",
  },
  writeFailedA: { en: "A save failed", roman: "Aik save fail ho gaya", ur: "محفوظ کرنا ناکام رہا" },
  writeFailedB: {
    en: "Your progress may not have been stored — export it now from “Your data” below, then free up browser storage and try again.",
    roman: "Aap ki progress mehfooz nahi hui hogi — neeche “Your data” se abhi export karen, phir browser storage khali karen aur dobara koshish karen.",
    ur: "آپ کی پیش رفت شاید محفوظ نہ ہوئی ہو۔ اسے ابھی نیچے “آپ کا ڈیٹا” سے برآمد کریں، پھر براؤزر اسٹوریج خالی کریں اور دوبارہ کوشش کریں۔",
  },
  readFailedA: { en: "A stored value could not be read", roman: "Aik stored value parhi nahi ja saki", ur: "ایک محفوظ شدہ قدر پڑھی نہیں جا سکی" },
  readFailedB: {
    en: "Check that this browser allows local storage for this site.",
    roman: "Check karein ke ye browser is site ke liye local storage allow karta hai.",
    ur: "چیک کریں کہ یہ براؤزر اس سائٹ کے لیے localStorage کی اجازت دیتا ہے۔",
  },
  downloadQuarantine: { en: "Download quarantined data", roman: "Quarantined data download karein", ur: "قرنطینہ شدہ ڈیٹا ڈاؤن لوڈ کریں" },
  dismissQuarantine: {
    en: "Dismiss and clear quarantined data",
    roman: "Dismiss karein aur quarantined data clear karein",
    ur: "ختم کریں اور قرنطینہ شدہ ڈیٹا صاف کریں",
  },
  quarantineDownloadedMsg: {
    en: "Quarantined data downloaded as a JSON file (raw stored text, verbatim). Nothing was deleted.",
    roman: "Quarantined data JSON file ke tor par download ho gaya (raw stored text, verbatim). Kuch delete nahi hua.",
    ur: "قرنطینہ شدہ ڈیٹا JSON فائل کے طور پر ڈاؤن لوڈ ہو گیا (خام محفوظ شدہ متن، بعینہ)۔ کچھ حذف نہیں ہوا۔",
  },
  quarantineClearConfirm: {
    en: "Clear the quarantined data and dismiss this warning? Only do this after downloading a copy — the raw text will be removed.",
    roman: "Quarantined data saaf karen aur yeh warning khatam karen? Yeh sirf copy download karne ke baad karen — raw text hata diya jaye ga.",
    ur: "قرنطینہ شدہ ڈیٹا صاف کریں اور یہ انتباہ ختم کریں؟ یہ صرف کاپی ڈاؤن لوڈ کرنے کے بعد کریں۔ خام متن ہٹ جائے گا۔",
  },
  quarantineClearedMsg: { en: "Quarantined data cleared by your choice.", roman: "Quarantined data aap ki choice se clear ho gaya.", ur: "قرنطینہ شدہ ڈیٹا آپ کے کہنے پر صاف ہو گیا۔" },
  mcqOnly: { en: "(MCQ only)", roman: "(Sirf MCQ)", ur: "(صرف MCQ)" },
  mcqCorrectLabel: {
    en: "MCQ questions correct (first-pass)",
    roman: "MCQ sawalat durust (pehli koshish)",
    ur: "ایم سی کیو سوالات درست (پہلی کوشش)",
  },
  flashRecalledLabel: {
    en: "Flashcards recalled ({n} session(s) — self-rated, not in MCQ accuracy)",
    roman: "Flashcards recalled ({n} session(s) — self-rated, MCQ accuracy mein nahi)",
    ur: "فلیش کارڈز یاد کیے گئے ({n} سیشن، خود درجہ بندی، ایم سی کیو درستگی میں شامل نہیں)",
  },
  firstAnswerNote: {
    en: "Scores count your first answer to each question; corrected retries never change a score. Flashcard self-ratings are kept separate from MCQ accuracy.",
    roman: "Score har sawal ke aap ke pehle jawab par hote hain; durust shuda dobara koshishain kabhi score nahi badaltin. Flashcard self-ratings MCQ accuracy se alag rakhi jati hain.",
    ur: "نمبر ہر سوال کے پہلے جواب پر ملتے ہیں۔ درست شدہ دوبارہ کوششوں سے نمبر کبھی نہیں بدلتے۔ فلیش کارڈ کی خود درجہ بندی ایم سی کیو درستگی سے الگ رکھی جاتی ہے۔",
  },
  perSubjectHeading: { en: "Per-subject accuracy", roman: "Mazmun ke lehaz se durusti", ur: "ہر مضمون کی درستگی" },
  noSubjectData: { en: "No subject data yet.", roman: "Abhi koi subject data nahi.", ur: "ابھی کسی مضمون کا ڈیٹا نہیں۔" },
  weakHeatmap: { en: "Weak-area heatmap", roman: "Kamzor hisson ka naqsha", ur: "کمزور حصوں کا نقشہ" },
  weakNeedData: {
    en: "Need at least 5 questions per subject before weak areas show.",
    roman: "Weak areas dikhane se pehle har subject mein kam az kam 5 questions chahiye.",
    ur: "کمزور حصے دکھانے کے لیے ہر مضمون میں کم از کم 5 سوالات ضروری ہیں۔",
  },
  weakOver: { en: "over {total} questions", roman: "{total} questions mein", ur: "{total} سوالات کی بنیاد پر" },
  last14Heading: { en: "Last 14 days (MCQ questions per day)", roman: "Aakhri 14 din (rozana MCQ sawalat)", ur: "آخری 14 دن (روزانہ ایم سی کیو سوالات)" },
  noActivity: { en: "No activity yet.", roman: "Abhi koi activity nahi.", ur: "ابھی کوئی سرگرمی نہیں۔" },
  mockHistoryHeading: { en: "Mock history", roman: "Mock ki tareekh", ur: "موک کی تاریخ" },
  noMocks: { en: "No mocks taken yet.", roman: "Abhi koi mock nahi diya.", ur: "ابھی تک کوئی موک نہیں دیا گیا۔" },
  clickDetailTitle: { en: "Click to see the per-item table", roman: "Per-item table dekhne ke liye click karein", ur: "فی سوال جدول دیکھنے کے لیے کلک کریں" },
  allAttemptsHeading: { en: "All attempts (latest 20)", roman: "Tamam koshishein (taaza tareen 20)", ur: "تمام کوششیں (تازہ ترین 20)" },
  noAttemptsYet: { en: "No attempts yet.", roman: "Abhi koi attempt nahi.", ur: "ابھی کوئی کوشش نہیں۔" },
  retriesWord: { en: "Retries", roman: "Dobara koshishein", ur: "دوبارہ کوششیں" },
  firstAnswerWord: { en: "First answer", roman: "Pehla jawab", ur: "پہلا جواب" },
  finalAnswerWord: { en: "Final answer", roman: "Aakhri jawab", ur: "آخری جواب" },
  answeredAtWord: { en: "Answered at", roman: "Jawab diya gaya", ur: "جواب کا وقت" },
  responseTimeWord: { en: "Response time", roman: "Jawab dene ka waqt", ur: "جواب دینے کا وقت" },
  attemptDetailHeading: { en: "Attempt detail — {title} ({date})", roman: "Koshish ki tafseel — {title} ({date})", ur: "کوشش کی تفصیل — {title} ({date})" },
  flashSessionNote: {
    en: "Flashcard session (self-rated). No per-item MCQ table applies.",
    roman: "Flashcard session (self-rated). Koi per-item MCQ table nahi banti.",
    ur: "فلیش کارڈز کا سیشن (خود درجہ بندی)۔ اس پر فی سوال ایم سی کیو جدول لاگو نہیں ہوتا۔",
  },
  firstPassScore: { en: "First-pass score", roman: "Pehli koshish ka number", ur: "پہلی کوشش کا نمبر" },
  retriesCounted: {
    en: "{n} corrected retries (not counted in the score)",
    roman: "{n} corrected retries (score mein nahi gina gaya)",
    ur: "{n} درست شدہ دوبارہ کوششیں (نمبر میں شامل نہیں)",
  },
  retriesCountedOne: {
    en: "{n} corrected retry (not counted in the score)",
    roman: "{n} corrected retry (score mein nahi gina gaya)",
    ur: "{n} درست شدہ دوبارہ کوشش (نمبر میں شامل نہیں)",
  },
  noRetries: { en: "no corrected retries", roman: "koi corrected retry nahi", ur: "کوئی درست شدہ دوبارہ کوشش نہیں" },
  noItemData: {
    en: "No per-item data recorded for this attempt — it was recorded before item-level tracking existed.",
    roman: "Is koshish ke liye per-item data record nahi hua — yeh item-level tracking aane se pehle record hui thi.",
    ur: "اس کوشش کا فی سوال ڈیٹا ریکارڈ نہیں ہوا، کیونکہ یہ فی سوال ریکارڈ رکھنے کے نظام سے پہلے ریکارڈ ہوئی تھی۔",
  },
  yourDataHeading: { en: "Your data", roman: "Aap ka data", ur: "آپ کا ڈیٹا" },
  yourDataBody: {
    en: "Progress lives in this browser only (localStorage). Export it regularly so a cleared browser never loses your history. A full backup covers attempts, plan, flashcards, issues, preferences (language/theme) and in-progress sessions — and never contains API keys (there are none client-side). Import merges into what is already stored (attempts deduplicated by id; a live in-progress session is never overwritten by an import). If a stored value ever fails to parse, its raw text is quarantined — never deleted — and a warning appears at the top of this page with a download option.",
    roman: "Progress sirf is browser mein rehti hai (localStorage). Ise baqaidgi se export karen taake browser saaf hone par aap ki history kabhi zaya na ho. Full backup mein attempts, plan, flashcards, issues, preferences (language/theme) aur in-progress sessions shamil hote hain — aur is mein kabhi API keys nahi hotin (client par koi nahi hain). Import pehle se mehfooz data mein merge ho jati hai (attempts id se duplicate nahi hotin; live in-progress session import se kabhi overwrite nahi hota). Agar koi mehfooz shuda value kabhi parse na ho sake to us ka raw text quarantine kar liya jata hai — kabhi delete nahi hota — aur is page ke upar download ke option ke sath warning aa jati hai.",
    ur: "پیش رفت صرف اس براؤزر میں رہتی ہے (localStorage)۔ اسے باقاعدگی سے برآمد کریں، تاکہ براؤزر صاف ہونے پر آپ کی تاریخ کبھی ضائع نہ ہو۔ مکمل بیک اپ میں کوششیں، منصوبہ، فلیش کارڈز، مسائل، ترجیحات (زبان/تھیم) اور جاری سیشن شامل ہوتے ہیں، اور اس میں کبھی API کیز نہیں ہوتیں (کلائنٹ پر کوئی نہیں ہیں)۔ درآمد پہلے سے محفوظ ڈیٹا میں ضم ہو جاتی ہے (کوششوں کی نقل id سے ختم کر دی جاتی ہے، اور جاری سیشن درآمد سے کبھی نہیں بدلتا)۔ اگر کوئی محفوظ شدہ قدر کبھی پڑھی نہ جا سکے تو اس کا خام متن قرنطینہ کر لیا جاتا ہے، کبھی حذف نہیں ہوتا، اور اس صفحے کے اوپر ڈاؤن لوڈ کے آپشن کے ساتھ انتباہ ظاہر ہوتا ہے۔",
  },
  deleteAttempts: { en: "Delete all attempts", roman: "Tamam attempts delete karein", ur: "تمام کوششیں حذف کریں" },
  deleteAttemptsConfirm: {
    en: "Delete all recorded attempts? This cannot be undone (export first if you want a copy).",
    roman: "Tamam record shuda attempts delete karen? Yeh wapas nahi ho sakta (agar copy chahiye to pehle export karen).",
    ur: "تمام ریکارڈ شدہ کوششیں حذف کریں؟ یہ عمل واپس نہیں ہو سکتا (اگر کاپی چاہیے تو پہلے برآمد کریں)۔",
  },
  attemptsDeletedMsg: { en: "All attempts deleted.", roman: "Tamam attempts delete ho gayein.", ur: "تمام کوششیں حذف ہو گئیں۔" },
  exportMsg: {
    en: "Progress exported as a JSON file (attempts, plan, flashcards, issues, preferences, in-progress sessions).",
    roman: "Progress JSON file ke tor par export ho gayi (attempts, plan, flashcards, issues, preferences, in-progress sessions).",
    ur: "پیش رفت JSON فائل کے طور پر برآمد ہو گئی (کوششیں، منصوبہ، فلیش کارڈز، مسائل، ترجیحات، جاری سیشن)۔",
  },
  importMsg: {
    en: "Imported {a} new attempt(s), {i} issue(s), {s} session(s); merged {p} plan key(s), {f} flashcard(s)",
    roman: "{a} nayi attempt(s), {i} issue(s), {s} session(s) import hue; {p} plan key(s), {f} flashcard(s) merge hue",
    ur: "{a} نئی کوششیں، {i} مسائل، {s} سیشن درآمد ہوئے؛ {p} منصوبے کی کلیدیں ضم ہوئیں اور {f} فلیش کارڈ ضم ہوئے",
  },
  importPrefs: { en: "; preferences applied", roman: "; preferences apply ho gayein", ur: "؛ ترجیحات لاگو ہو گئیں" },
  importSkipped: { en: "; skipped {n} invalid record(s)", roman: "; {n} invalid record(s) skip ho gaye", ur: "؛ {n} غلط ریکارڈ چھوڑ دیے گئے" },
  importFailed: { en: "Import failed.", roman: "Import fail ho gaya.", ur: "درآمد ناکام ہوئی۔" },
  importSimple: { en: "Imported {n} new attempts.", roman: "{n} naye attempts import ho gaye.", ur: "{n} نئی کوششیں درآمد ہوئیں۔" },

  // ---- Review ----
  reviewTitle: {
    en: "Local owner-review workspace — this device only",
    roman: "Local owner-review workspace — sirf is device par",
    ur: "مالک کے جائزے کا مقامی ورک اسپیس — صرف اس ڈیوائس پر",
  },
  reviewAlertTitle: { en: "You are the verifier.", roman: "Aap verifier hain.", ur: "آپ تصدیق کنندہ ہیں۔" },
  reviewAlertBody1: {
    en: "Religious content (Islamiyat, Tajweed, Arabic, Fiqh) is verified by you, the owner — never by the AI. Items that pass the structural check stay",
    roman: "Mazhabi content (Islamiyat, Tajweed, Arabic, Fiqh) ki tasdeeq aap, yani malik, karte hain — AI kabhi nahi karta. Structural check pass karne wali cheezain yahan aap ki tasdeeq tak",
    ur: "مذہبی مواد (اسلامیات، تجوید، عربی، فقہ) کی تصدیق آپ یعنی مالک کرتے ہیں، اے آئی نہیں۔ ساختی جانچ پاس کرنے والے سوالات یہاں آپ کی تصدیق تک",
  },
  draftWord: { en: "draft", roman: "masuda", ur: "مسودہ" },
  reviewAlertBody2: {
    en: "until you verify them here. Verified items feed Trusted Mode; everything else stays provisional.",
    roman: "rehti hain. Tasdeeq shuda cheezain Trusted Mode mein jati hain; baqi sab aarzi rehta hai.",
    ur: "رہتے ہیں۔ تصدیق شدہ سوالات قابل اعتماد موڈ میں استعمال ہوتے ہیں۔ باقی سب عارضی رہتا ہے۔",
  },
  zamProgressLabel: { en: "ZamungKor Mock 1 + 2 progress:", roman: "ZamungKor Mock 1 + 2 ki peshraft:", ur: "زمونگ کور موک 1 + 2 کی پیش رفت:" },
  verifiedWord: { en: "verified", roman: "tasdeeq shuda", ur: "تصدیق شدہ" },
  zamProgressNone: {
    en: "Trusted Mode has no verified items yet, so it returns 0 questions. Verify items below to unlock it.",
    roman: "Trusted Mode mein abhi koi verified items nahi, is liye wo 0 questions deta hai. Unlock karne ke liye neeche items verify karein.",
    ur: "قابل اعتماد موڈ میں ابھی کوئی تصدیق شدہ سوال نہیں، اس لیے اس میں 0 سوالات ملتے ہیں۔ اسے کھولنے کے لیے نیچے سوالات کی تصدیق کریں۔",
  },
  zamProgressSome: {
    en: "these items are available in Trusted Mode.",
    roman: "ye items Trusted Mode mein available hain.",
    ur: "یہ سوالات قابل اعتماد موڈ میں دستیاب ہیں۔",
  },
  countsLine: {
    en: "Current filter: {total} items — {draft} draft · {needs} needs review · {disputed} disputed · {verified} verified. Structural check: {pass} pass · {sneeds} needs review · {prob} problem.",
    roman: "Maujooda filter: {total} items — {draft} draft · {needs} jaiza darkar · {disputed} mutanaza · {verified} tasdeeq shuda. Structural check: {pass} pass · {sneeds} jaiza darkar · {prob} masla.",
    ur: "موجودہ فلٹر میں {total} سوالات ہیں: {draft} مسودہ · {needs} جائزہ درکار · {disputed} متنازع · {verified} تصدیق شدہ۔ ساختی جانچ: {pass} پاس · {sneeds} جائزہ درکار · {prob} مسئلہ۔",
  },
  mockFilterLabel: { en: "Mock", roman: "Mock", ur: "موک" },
  postFilterLabel: { en: "Post", roman: "Ohda", ur: "عہدہ" },
  statusFilterLabel: { en: "Status", roman: "Haalat", ur: "حالت" },
  structuralFilterLabel: { en: "Structural", roman: "Saakhti", ur: "ساختی" },
  mockFilterZam12: {
    en: "ZamungKor Mock 1 + 2 (200) — TT + Qari first",
    roman: "ZamungKor Mock 1 + 2 (200) — TT + Qari pehle",
    ur: "زمونگ کور موک 1 + 2 (200) — ٹی ٹی + قاری پہلے",
  },
  mockFilterZam1: { en: "ZamungKor Mock 1 (100)", roman: "ZamungKor Mock 1 (100)", ur: "زمونگ کور موک 1 (100)" },
  mockFilterZam2: { en: "ZamungKor Mock 2 (100)", roman: "ZamungKor Mock 2 (100)", ur: "زمونگ کور موک 2 (100)" },
  mockFilterZam3: { en: "ZamungKor Mock 3 (100)", roman: "ZamungKor Mock 3 (100)", ur: "زمونگ کور موک 3 (100)" },
  mockFilterTTB: { en: "TT Mock — Version B (pool)", roman: "TT Mock — Version B (pool)", ur: "ٹی ٹی موک — نسخہ B (سوالات کا مجموعہ)" },
  mockFilterQariB: { en: "Qari Mock — Version B (pool)", roman: "Qari Mock — Version B (pool)", ur: "قاری موک — نسخہ B (سوالات کا مجموعہ)" },
  mockFilterATB: { en: "AT Mock — Version B (pool)", roman: "AT Mock — Version B (pool)", ur: "اے ٹی موک — نسخہ B (سوالات کا مجموعہ)" },
  mockFilterAll: { en: "All draft items (whole bank)", roman: "All draft items (poora bank)", ur: "تمام مسودہ سوالات (پورا بینک)" },
  allStatuses: { en: "All statuses", roman: "Tamam haalatein", ur: "تمام حالتیں" },
  statusDraft: { en: "Draft", roman: "Masuda", ur: "مسودہ" },
  statusNeedsReview: { en: "Needs review", roman: "Jaiza darkaar", ur: "جائزہ درکار" },
  statusDisputed: { en: "Disputed", roman: "Mutanaza", ur: "متنازع" },
  statusOwnerReviewed: { en: "Owner-reviewed", roman: "Maalik se jaiza shuda", ur: "مالک سے جائزہ شدہ" },
  statusApproved: { en: "Approved", roman: "Manzoor shuda", ur: "منظور شدہ" },
  structuralPass: { en: "pass", roman: "pass", ur: "پاس" },
  structuralNeedsReview: { en: "needs-review", roman: "jaiza-darkaar", ur: "جائزہ درکار" },
  structuralProblem: { en: "problem", roman: "masla", ur: "مسئلہ" },
  allPosts: { en: "All posts", roman: "Tamam ohde", ur: "تمام عہدے" },
  postTTFirst: { en: "TT (Theology Teacher) first", roman: "TT (Theology Teacher) pehle", ur: "ٹی ٹی (دینیات کا استاد) پہلے" },
  postQariFirst: { en: "Qari / Imam Masjid first", roman: "Qari / Imam Masjid pehle", ur: "قاری / امام مسجد پہلے" },
  showingRest: { en: "items in this filter.", roman: "items is filter mein.", ur: "سوالات دکھائے جا رہے ہیں۔" },
  showingWord: { en: "Showing", roman: "Dikha rahe hain", ur: "اس فلٹر میں" },
  noItemsMatch: { en: "No items match this filter.", roman: "Is filter par koi item nahi mila.", ur: "اس فلٹر میں کوئی سوال نہیں ملا۔" },
  verifyAction: { en: "Verify", roman: "Verify karein", ur: "تصدیق کریں" },
  approveAction: { en: "Approve", roman: "Approve karein", ur: "منظور کریں" },
  needsReviewAction: { en: "Needs review", roman: "Jaiza darkaar", ur: "جائزہ درکار" },
  disputedAction: { en: "Disputed", roman: "Mutanaza", ur: "متنازع" },
  resetDraftAction: { en: "Reset to draft", roman: "Draft par wapas le jayein", ur: "دوبارہ مسودہ بنا دیں" },
  showMore: { en: "Show 25 more", roman: "25 aur dikhayein", ur: "25 اور دکھائیں" },
  leftCount: { en: "({left} left)", roman: "({left} baqi)", ur: "({left} باقی)" },

  // ---- Issues ----
  issuesTitle: { en: "Issues — private correction inbox", roman: "Masaail — niji tasheeh inbox", ur: "مسائل — نجی تصحیح کا ان باکس" },
  issuesIntro: {
    en: "Reports saved privately on this device only — nothing was sent anywhere. Review them here, fix the bank, then delete the resolved ones. Legacy reports (from before the reason / correction fields existed) show “—” for the missing fields.",
    roman: "Reports sirf is device par niji tor par mehfooz hain — kahin nahi bheji gayin. Yahan un ka jaiza len, bank durust karen, phir hal shuda delete kar den. Purani reports (reason / correction fields se pehle ki) ghaib fields ke liye “—” dikhati hain.",
    ur: "رپورٹیں صرف اس ڈیوائس پر نجی طور پر محفوظ ہیں، کہیں نہیں بھیجی گئیں۔ یہاں ان کا جائزہ لیں، بینک درست کریں، پھر حل شدہ رپورٹیں حذف کر دیں۔ پرانی رپورٹیں (وجہ اور تصحیح والے خانوں سے پہلے کی) غائب خانوں کے لیے “—” دکھاتی ہیں۔",
  },
  filterReasonAria: { en: "Filter by reason", roman: "Reason se filter karein", ur: "وجہ سے فلٹر کریں" },
  allReasons: { en: "All reasons ({n})", roman: "Tamam wajuhaat ({n})", ur: "تمام وجوہات ({n})" },
  issueReasonWrongAnswer: { en: "Wrong answer", roman: "Ghalat jawab", ur: "غلط جواب" },
  issueReasonWrongExplanation: { en: "Wrong explanation", roman: "Ghalat wazahat", ur: "غلط وضاحت" },
  issueReasonTypo: { en: "Typo", roman: "Typo", ur: "ٹائپو" },
  issueReasonOutdated: { en: "Outdated", roman: "Purana", ur: "پرانا" },
  issueReasonOther: { en: "Other", roman: "Deegar", ur: "دیگر" },
  noReason: { en: "No reason given", roman: "Koi reason nahi diya", ur: "کوئی وجہ نہیں دی گئی" },
  filterPlaceholder: {
    en: "Filter by subject or question id",
    roman: "Subject ya question id se filter karein",
    ur: "مضمون یا سوال کی id سے فلٹر کریں",
  },
  exportJsonLabel: { en: "Export JSON", roman: "JSON export karein", ur: "JSON برآمد کریں" },
  exportCsvLabel: { en: "Export CSV", roman: "CSV export karein", ur: "CSV برآمد کریں" },
  deleteAll: { en: "Delete all", roman: "Tamam delete karein", ur: "تمام حذف کریں" },
  deleteAllConfirm: {
    en: "Delete all {n} issue report(s)? This cannot be undone (export first if you want a copy).",
    roman: "Tamam {n} issue report(s) delete karen? Yeh wapas nahi ho sakta (agar copy chahiye to pehle export karen).",
    ur: "تمام {n} مسائل کی رپورٹیں حذف کریں؟ یہ عمل واپس نہیں ہو سکتا (اگر کاپی چاہیے تو پہلے برآمد کریں)۔",
  },
  allDeletedMsg: { en: "All issue reports deleted.", roman: "Tamam issue reports delete ho gayein.", ur: "مسائل کی تمام رپورٹیں حذف ہو گئیں۔" },
  exportedJsonMsg: { en: "Exported {n} report(s) as JSON.", roman: "{n} report(s) JSON mein export ho gayein.", ur: "{n} رپورٹیں JSON میں برآمد ہوئیں۔" },
  exportedCsvMsg: { en: "Exported {n} report(s) as CSV.", roman: "{n} report(s) CSV mein export ho gayein.", ur: "{n} رپورٹیں CSV میں برآمد ہوئیں۔" },
  noReports: { en: "No issue reports yet.", roman: "Abhi koi issue report nahi.", ur: "ابھی مسائل کی کوئی رپورٹ نہیں۔" },
  noReportsMatch: { en: "No reports match this filter.", roman: "Is filter par koi report nahi mili.", ur: "اس فلٹر میں کوئی رپورٹ نہیں ملی۔" },
  proposedCorrectionWord: { en: "Proposed correction", roman: "Tajweez shuda tasheeh", ur: "تجویز شدہ تصحیح" },
  deleteWord: { en: "Delete", roman: "Delete karein", ur: "حذف کریں" },
  deleteConfirm: { en: "Delete this report ({qid})?", roman: "Is report ({qid}) ko delete karein?", ur: "اس رپورٹ ({qid}) کو حذف کریں؟" },
  telemetryHeading: { en: "Client errors (this device only)", roman: "Client errors (sirf is device par)", ur: "کلائنٹ خرابیاں (صرف اس ڈیوائس پر)" },
  telemetryIntro: {
    en: "Browser errors and hydration failures recorded on this device, newest first (kept: latest 50). Nothing here was sent anywhere. An empty list means no client error has been recorded since the list was last cleared.",
    roman: "Browser errors aur hydration failures is device par record hain, nayi pehle (rakhi jati hain: latest 50). Yahan se kuch kahin nahi bheja gaya. Khali list ka matlab hai ke list saaf hone ke baad se koi client error record nahi hui.",
    ur: "براؤزر کی خرابیاں اور ہائیڈریشن کی ناکامیاں اس ڈیوائس پر ریکارڈ ہوتی ہیں، نئی پہلے (صرف تازہ ترین 50 رکھی جاتی ہیں)۔ اس میں سے کچھ بھی کہیں نہیں بھیجا گیا۔ خالی فہرست کا مطلب ہے کہ فہرست صاف ہونے کے بعد سے کوئی کلائنٹ خرابی ریکارڈ نہیں ہوئی۔",
  },
  clearTelemetry: { en: "Clear client errors", roman: "Client errors clear karein", ur: "کلائنٹ خرابیاں صاف کریں" },
  clearTelemetryConfirm: {
    en: "Delete all {n} recorded client error(s)? This cannot be undone.",
    roman: "Tamam {n} record shuda client error(s) delete karen? Yeh wapas nahi ho sakta.",
    ur: "تمام {n} ریکارڈ شدہ کلائنٹ خرابیاں حذف کریں؟ یہ عمل واپس نہیں ہو سکتا۔",
  },
  telemetryClearedMsg: { en: "Client-error telemetry cleared.", roman: "Client-error telemetry clear ho gayi.", ur: "کلائنٹ خرابیوں کا ریکارڈ صاف ہو گیا۔" },
  noTelemetry: { en: "No client errors recorded.", roman: "Koi client error record nahi hua.", ur: "کوئی کلائنٹ خرابی ریکارڈ نہیں ہوئی۔" },
  timeUtcWord: { en: "Time (UTC)", roman: "Waqt (UTC)", ur: "وقت (UTC)" },
  routeWord: { en: "Route", roman: "Raasta", ur: "راستہ" },

  // ---- Vacancies ----
  vacTitle: { en: "Vacancy Tracker", roman: "Khaali aasamiyon ki fehrist", ur: "خالی آسامیوں کی فہرست" },
  vacAlertA: { en: "Manually curated — check", roman: "Dasti tor par murattab — taaza tareen ke liye", ur: "دستی طور پر مرتب، تازہ ترین کے لیے" },
  vacAlertB: { en: "for the latest.", roman: "dekhain.", ur: "دیکھیں۔" },
  vacAlertC: {
    en: "No next ESED date is published here — the “Dec 2026/Jan 2027” claim is an unverified Facebook rumour.",
    roman: "Agli ESED date yahan shaya nahi ki jati — “Dec 2026/Jan 2027” ka daawa ghair musaddaqa Facebook afwah hai.",
    ur: "یہاں اگلی ESED تاریخ شائع نہیں ہوتی۔ “دسمبر 2026/جنوری 2027” کا دعویٰ فیس بک کی غیر مصدقہ افواہ ہے۔",
  },
  postWord: { en: "Post", roman: "Ohda", ur: "عہدہ" },
  vacanciesWord: { en: "Vacancies", roman: "Aasamiyan", ur: "آسامیاں" },
  lastDateWord: { en: "Last date", roman: "Aakhri tareekh", ur: "آخری تاریخ" },
  eligibilityWord: { en: "Eligibility", roman: "Ahliyat", ur: "اہلیت" },
  vacTableAria: { en: "Vacancy table", roman: "Aasamiyon ki jadwal", ur: "آسامیوں کی جدول" },

  // ---- Step 3a — teaching-only scope + coverage ledger ----
  teachingOnlyNote: {
    en: "Teaching posts only: non-teaching tracks, mocks and vacancy rows are hidden in this personal teaching-prep build. Their data is retained in the files and can be shown again.",
    roman: "Sirf teaching posts: is zaati teaching-prep build mein ghair teaching tracks, mock aur vacancy rows chhupai gayi hain. Un ka data files mein mehfooz hai aur dobara dikhaya ja sakta hai.",
    ur: "صرف تدریسی عہدے: اس ذاتی تدریسی تیاری والے نسخے میں غیر تدریسی ٹریک، موک اور آسامیوں کی قطاریں چھپا دی گئی ہیں۔ ان کا ڈیٹا فائلوں میں موجود ہے اور دوبارہ دکھایا جا سکتا ہے۔",
  },
  tracksLedgerLink: {
    en: "See the vacancy coverage ledger",
    roman: "Vacancy coverage ledger dekhein",
    ur: "آسامیوں کے احاطے کی فہرست دیکھیں",
  },
  ledgerHeading: {
    en: "Vacancy Coverage Ledger",
    roman: "Aasamiyon ke ihate ki fehrist",
    ur: "آسامیوں کے احاطے کی فہرست",
  },
  ledgerIntro: {
    en: "One row per teaching post. “Exact” means every blueprint subject has at least one note and one practice question — it is not a claim of depth or sufficiency; the per-subject counts show how thin or deep the material is. Sources were last verified on 11 Nov 2026; always re-check your own advertisement and roll-number slip.",
    roman: "Har teaching post ke liye ek row. “Exact” ka matlab hai ke har blueprint subject ke liye kam az kam ek note aur ek mashqi sawal maujood hai — yeh gehrai ya kifayat ka daawa nahi; har subject ki ginti batati hai ke material kitna kam ya zyada hai. Sources ki aakhri tasdeeq 11 Nov 2026 ko hui; hamesha apna ishtihar aur roll-number slip dobara dekhen.",
    ur: "ہر تدریسی عہدے کے لیے ایک قطار ہے۔ “عین مطابق” کا مطلب ہے کہ پیٹرن کے ہر مضمون کے لیے کم از کم ایک نوٹ اور ایک مشقی سوال موجود ہے۔ یہ گہرائی یا کفایت کا دعویٰ نہیں ہے۔ ہر مضمون کی گنتی سے پتا چلتا ہے کہ مواد کتنا کم یا زیادہ ہے۔ ماخذ کی آخری تصدیق 11 نومبر 2026 کو ہوئی۔ ہمیشہ اپنا اشتہار اور رول نمبر سلپ دوبارہ دیکھیں۔",
  },
  ledgerSourceLabel: { en: "Official source", roman: "Sarkari makhaz", ur: "سرکاری ماخذ" },
  ledgerLastVerified: { en: "Last verified", roman: "Aakhri tasdeeq", ur: "آخری تصدیق" },
  ledgerTotalLabel: { en: "Total", roman: "Kul", ur: "کل" },
  ledgerTimeLabel: { en: "Time", roman: "Waqt", ur: "وقت" },
  ledgerLanguageLabel: { en: "Language", roman: "Zuban", ur: "زبان" },
  ledgerNegativeLabel: { en: "Negative marking", roman: "Manfi number", ur: "منفی نمبر بندی" },
  ledgerAvailableLabel: {
    en: "Available material per subject",
    roman: "Har mazmoon ke liye dastiyab mawad",
    ur: "ہر مضمون کے لیے دستیاب مواد",
  },
  ledgerSubjectCounts: {
    en: "{notes} notes · {mcqs} MCQs · {cards} cards",
    roman: "{notes} notes · {mcqs} MCQs · {cards} cards",
    ur: "{notes} نوٹس · {mcqs} ایم سی کیو سوالات · {cards} فلیش کارڈز",
  },
  ledgerMocksLabel: { en: "Mocks", roman: "Mocks", ur: "موک" },
  ledgerSharedMock: { en: "shared", roman: "mushtaraka", ur: "مشترکہ" },
  ledgerNoMock: { en: "No mock yet", roman: "Abhi koi mock nahi", ur: "ابھی کوئی موک نہیں" },
  ledgerBankReview: {
    en: "Owner-reviewed in bank: {n} of {total} MCQs (bank data — your on-device decisions may add more).",
    roman: "Bank mein malik se jaiza shuda: {total} MCQs mein se {n} (bank data — aap ke device ke faisle mazeed shamil kar sakte hain).",
    ur: "بینک میں مالک سے جائزہ شدہ: {total} ایم سی کیو سوالات میں سے {n} (بینک کا ڈیٹا۔ آپ کے ڈیوائس پر کیے گئے فیصلوں سے مزید شامل ہو سکتے ہیں)۔",
  },
  ledgerMissingLabel: { en: "Missing", roman: "Kami", ur: "کمی" },
  ledgerNextLabel: { en: "Next action", roman: "Agla iqdam", ur: "اگلا اقدام" },
  ledgerViewTrack: { en: "View track", roman: "Track dekhein", ur: "ٹریک دیکھیں" },
  ledgerCoverageExact: { en: "Exact", roman: "Ain mutabiq", ur: "عین مطابق" },
  ledgerCoverageExactDetail: {
    en: "Every blueprint subject has at least one note and one practice question, and a mock exists. Not a claim of depth.",
    roman: "Har blueprint subject ke liye kam az kam ek note aur ek mashqi sawal maujood hai, aur mock bhi hai. Gehrai ka daawa nahi.",
    ur: "پیٹرن کے ہر مضمون کے لیے کم از کم ایک نوٹ اور ایک مشقی سوال موجود ہے، اور موک بھی ہے۔ گہرائی کا دعویٰ نہیں۔",
  },
  ledgerCoverageProxy: { en: "Proxy", roman: "Mutabadil", ur: "متبادل" },
  ledgerCoverageProxyDetail: {
    en: "No official pattern — preparing on another post's pattern.",
    roman: "Koi official pattern nahi — doosre post ke pattern par tayari.",
    ur: "کوئی سرکاری پیٹرن نہیں، دوسرے عہدے کے پیٹرن سے تیاری ہو رہی ہے۔",
  },
  ledgerCoveragePartial: { en: "Partial", roman: "Juzvi", ur: "جزوی" },
  ledgerCoveragePartialDetail: {
    en: "Pattern confirmed or provisional, but some subject has no material, or no mock exists.",
    roman: "Pattern confirmed ya aarzi hai, lekin kisi subject ka material nahi ya mock nahi.",
    ur: "پیٹرن مصدقہ یا عارضی ہے، لیکن کسی مضمون کا مواد موجود نہیں، یا موک موجود نہیں۔",
  },
  ledgerCoverageUnknown: { en: "Unknown", roman: "Namaloom", ur: "نامعلوم" },
  ledgerCoverageUnknownDetail: {
    en: "No verified pattern source.",
    roman: "Pattern ka koi verified source nahi.",
    ur: "پیٹرن کا کوئی تصدیق شدہ ماخذ نہیں۔",
  },
  ledgerSourceConfirmed: { en: "Source Confirmed", roman: "Makhaz musaddaqa", ur: "ماخذ مصدقہ" },
  ledgerSourceConfirmedDetail: {
    en: "Pattern confirmed against a named official source.",
    roman: "Pattern ki tasdeeq naam wale official source se hui.",
    ur: "پیٹرن کی تصدیق سرکاری ماخذ سے ہوئی، جس کا نام دیا گیا ہے۔",
  },
  ledgerSourceProvisional: { en: "Provisional", roman: "Aarzi", ur: "عارضی" },
  ledgerSourceProvisionalDetail: {
    en: "Pattern breakdown provisional — verify against the official document.",
    roman: "Pattern ki tafseel aarzi hai — official document se tasdeeq karen.",
    ur: "پیٹرن کی تفصیل عارضی ہے۔ سرکاری دستاویز سے تصدیق کریں۔",
  },
  ledgerSourceUnavailable: {
    en: "Official scope unavailable",
    roman: "Sarkari daira dastiyab nahi",
    ur: "سرکاری دائرہ دستیاب نہیں",
  },
  ledgerSourceUnavailableDetail: {
    en: "No published syllabus or pattern for this post.",
    roman: "Is post ke liye koi shaya shuda syllabus ya pattern nahi.",
    ur: "اس عہدے کے لیے کوئی شائع شدہ نصاب یا پیٹرن نہیں۔",
  },

  // ---- Tracks ----
  mocksCount: { en: "{n} mock(s)", roman: "{n} mock(s)", ur: "{n} موک" },
  trackNotFound: { en: "Track not found", roman: "Track nahi mila", ur: "ٹریک نہیں ملا" },
  backToTracks: { en: "Back to all tracks", roman: "Tamam tracks par wapas", ur: "تمام ٹریکوں پر واپس" },
  eligibilityHeading: { en: "Eligibility", roman: "Ahliyat", ur: "اہلیت" },
  patternHeading: { en: "Pattern", roman: "Pattern", ur: "پیٹرن" },
  mocksForTrack: { en: "Mocks for this track", roman: "Is track ke mocks", ur: "اس ٹریک کے موک" },
  noMockYet: {
    en: "No mock yet — subject bank not built. Use the Library + Practice sections for the subjects in this pattern.",
    roman: "Abhi koi mock nahi — subject bank nahi bana. Is pattern ke subjects ke liye Library + Practice sections use karein.",
    ur: "ابھی کوئی موک نہیں، کیونکہ مضمون کا بینک نہیں بنا۔ اس پیٹرن کے مضامین کے لیے لائبریری اور مشق کے حصے استعمال کریں۔",
  },
  allTracksLink: { en: "← All tracks", roman: "← Tamam tracks", ur: "تمام ٹریک →" },

  // ---- Topics ----
  topicsTitle: { en: "Practice from Past-Paper Topics", roman: "Past-paper mauzuaat se mashq", ur: "پاسٹ پیپر کے موضوعات سے مشق" },
  topicsAlertBold: {
    en: "No past-paper documents or PDFs are hosted here, and no past-paper question is copied verbatim.",
    roman: "Yahan past paper ki koi document ya PDF host nahi ki jati, aur past paper ka koi sawal verbatim copy nahi kiya gaya.",
    ur: "یہاں پاسٹ پیپر کی کوئی دستاویز یا PDF نہیں رکھی گئی، اور پاسٹ پیپر کا کوئی سوال بعینہ نقل نہیں کیا گیا۔",
  },
  topicsAlertRest: {
    en: "Past papers were used only as a source for what topics and facts are tested. Every question below is written in our own words.",
    roman: "Past papers sirf is ke liye istemal hue ke kin topics aur facts ka imtihan hota hai. Neeche har sawal hamare apne alfaaz mein likha gaya hai.",
    ur: "پاسٹ پیپر صرف یہ جاننے کے لیے استعمال ہوئے کہ کن موضوعات اور حقائق کا امتحان ہوتا ہے۔ نیچے ہر سوال ہمارے اپنے الفاظ میں لکھا گیا ہے۔",
  },
  topicsLi1: {
    en: "Original practice questions are labelled: “Original practice question based on past-paper topics — not the actual paper”.",
    roman: "Original practice questions par label hai: “Original practice question based on past-paper topics — not the actual paper”.",
    ur: "اصل مشقی سوالات پر یہ لیبل ہوتا ہے: “پاسٹ پیپر کے موضوعات پر مبنی اصل مشقی سوال۔ اصل پرچہ نہیں۔”",
  },
  topicsLi2: {
    en: "Reworded versions are labelled: “Same concept as a past-paper question, reworded in a different style — not the actual paper”.",
    roman: "Reworded versions par label hai: “Same concept as a past-paper question, reworded in a different style — not the actual paper”.",
    ur: "دوبارہ لکھے گئے نسخوں پر یہ لیبل ہوتا ہے: “پاسٹ پیپر کے سوال کا وہی تصور، مختلف انداز میں دوبارہ لکھا گیا۔ اصل پرچہ نہیں۔”",
  },
  topicsOrigHeading: { en: "Original practice — {n} questions", roman: "Asli mashq — {n} sawalat", ur: "اصل مشق — {n} سوالات" },
  topicsRewordHeading: { en: "Same concepts, reworded — {n} questions", roman: "Wohi tasawwurat, dobara likhe gaye — {n} sawalat", ur: "وہی تصورات، دوبارہ لکھے گئے — {n} سوالات" },
  topicsOrigTitle: {
    en: "Past-paper topics — original practice (20 questions)",
    roman: "Past-paper mauzuaat — asli mashq (20 sawalat)",
    ur: "پاسٹ پیپر کے موضوعات — اصل مشق (20 سوالات)",
  },
  topicsRewordTitle: {
    en: "Past-paper topics — same concepts, reworded (20 questions)",
    roman: "Past-paper mauzuaat — wohi tasawwurat, dobara likhe gaye (20 sawalat)",
    ur: "پاسٹ پیپر کے موضوعات — وہی تصورات، دوبارہ لکھے گئے (20 سوالات)",
  },

  // ---- Links ----
  linksIntro: {
    en: "Link out only — no textbook or past-paper PDFs are hosted on this site. ETEA has published no model-MCQ book and collaborates with no prep institution.",
    roman: "Sirf link out — is site par textbook ya past-paper PDFs host nahi ki jatin. ETEA ne koi model-MCQ book shaya nahi ki aur kisi prep institution se collaborate nahi karta.",
    ur: "یہاں صرف باہر کے لنک ہیں، اس سائٹ پر نصابی کتاب یا پاسٹ پیپر کی کوئی PDF نہیں رکھی گئی۔ ETEA نے کوئی ماڈل ایم سی کیو کتاب شائع نہیں کی اور کسی تیاری کے ادارے سے تعاون نہیں کرتا۔",
  },

  // ---- QuizRunner ----
  reportIssue: { en: "Report an issue", roman: "Issue report karein", ur: "مسئلہ رپورٹ کریں" },
  issueSaved: {
    en: "Saved privately on this device only — nothing was sent. See the Issues page to review or export it.",
    roman: "Sirf is device par privately save ho gaya — kuch bheja nahi gaya. Review ya export ke liye Issues page dekhein.",
    ur: "صرف اس ڈیوائس پر نجی طور پر محفوظ ہو گیا، کچھ بھیجا نہیں گیا۔ جائزہ لینے یا برآمد کرنے کے لیے مسائل کا صفحہ دیکھیں۔",
  },
  issuePrivateNote: {
    en: "Saved privately on this device only — nothing is sent anywhere.",
    roman: "Sirf is device par privately save hota hai — kahin nahi bheja jata.",
    ur: "صرف اس ڈیوائس پر نجی طور پر محفوظ ہوتا ہے، کہیں نہیں بھیجا جاتا۔",
  },
  reasonWord: { en: "Reason", roman: "Wajah", ur: "وجہ" },
  chooseReason: { en: "Choose a reason…", roman: "Aik reason chunein…", ur: "وجہ منتخب کریں…" },
  correctionWord: { en: "Proposed correction", roman: "Tajweez shuda tasheeh", ur: "تجویز شدہ تصحیح" },
  correctionPlaceholder: {
    en: "What should it say instead?",
    roman: "Is ki jagah kya likha hona chahiye?",
    ur: "اس کی جگہ کیا لکھا ہونا چاہیے؟",
  },
  sourceOptional: { en: "Source (optional)", roman: "Makhaz (ikhtiyari)", ur: "ماخذ (اختیاری)" },
  sourcePlaceholder: { en: "e.g. ETEA advert, textbook page", roman: "masalan ETEA advert, textbook page", ur: "مثلاً ETEA اشتہار، نصابی کتاب کا صفحہ" },
  savePrivately: { en: "Save privately", roman: "Privately save karein", ur: "نجی طور پر محفوظ کریں" },
  noQuestions: { en: "No questions available for this set.", roman: "Is set ke liye koi questions nahi hain.", ur: "اس سیٹ کے لیے کوئی سوال دستیاب نہیں ہے۔" },
  provisionalBadge: { en: "Provisional — not verified", roman: "Aarzi — tasdeeq nahi hui", ur: "عارضی — تصدیق نہیں ہوئی" },
  verifiedBadge: { en: "Verified items — owner-reviewed", roman: "Tasdeeq shuda cheezain — malik se jaiza shuda", ur: "تصدیق شدہ سوالات — مالک سے جائزہ شدہ" },
  trustedOnlyNote: {
    en: "Trusted-only (owner-reviewed/approved questions)",
    roman: "Trusted-only (malik se jaiza shuda/manzoor shuda sawalat)",
    ur: "صرف قابل اعتماد (مالک سے جائزہ شدہ/منظور شدہ سوالات)",
  },
  rawVsExam: { en: "Raw accuracy vs exam score", roman: "Khaam durusti bamuqabla imtihani number", ur: "خام درستگی بمقابلہ امتحانی نمبر" },
  rawAccuracyWord: { en: "Raw accuracy:", roman: "Khaam durusti:", ur: "خام درستگی:" },
  rawAccuracyNote: { en: "correct answers only, no penalty.", roman: "sirf sahi jawab, koi penalty nahi.", ur: "صرف درست جوابات، کوئی کٹوتی نہیں۔" },
  examScoreWord: { en: "Exam score:", roman: "Imtihani number:", ur: "امتحانی نمبر:" },
  flooredNote: {
    en: " (floored at 0 — the raw score was negative)",
    roman: " (0 par floor — raw score negative tha)",
    ur: " (خام نمبر منفی تھا، اس لیے نمبر 0 پر محدود کر دیا گیا)",
  },
  qrFirstAnswerNote: {
    en: "Score counts your first answer to each question. Changing an answer afterwards is a retry: it is recorded for learning, but it does not change the score.",
    roman: "Score har sawal ke aap ke pehle jawab par hota hai. Baad mein jawab badalna retry hai: yeh seekhne ke liye record hoti hai, lekin score nahi badalti.",
    ur: "ہر سوال کا نمبر آپ کے پہلے جواب پر ملتا ہے۔ بعد میں جواب بدلنا دوبارہ کوشش ہے: وہ سیکھنے کے لیے محفوظ کی جاتی ہے، لیکن نمبر نہیں بدلتی۔",
  },
  retriesLine: {
    en: "Corrected retries: {n} (not counted in the score).",
    roman: "Corrected retries: {n} (score mein nahi gine gaye).",
    ur: "درست شدہ دوبارہ کوششیں: {n} (نمبر میں شامل نہیں)۔",
  },
  unansweredWord: { en: "Unanswered", roman: "Jawab nahi diya", ur: "بلا جواب" },
  perSubjectFirst: { en: "Per subject (first-pass)", roman: "Fi mazmoon (pehli koshish)", ur: "فی مضمون (پہلی کوشش)" },
  badgeUnanswered: { en: "Unanswered", roman: "Jawab nahi diya", ur: "بلا جواب" },
  badgeCorrectFirst: { en: "Correct (first try)", roman: "Sahi (pehli koshish)", ur: "درست (پہلی کوشش)" },
  badgeWrongFirst: { en: "Wrong (first try)", roman: "Ghalat (pehli koshish)", ur: "غلط (پہلی کوشش)" },
  yourFirstAnswer: { en: " — your first answer", roman: " — aap ka pehla jawab", ur: " — آپ کا پہلا جواب" },
  yourFinalAnswer: { en: " — your final answer", roman: " — aap ka aakhri jawab", ur: " — آپ کا آخری جواب" },
  changedAnswer1: {
    en: "You changed this answer after feedback. First answer:",
    roman: "Aap ne feedback ke baad ye jawab badla. Pehla jawab:",
    ur: "آپ نے بازخورد کے بعد یہ جواب بدلا۔ پہلا جواب:",
  },
  changedAnswerMid: { en: "· Final answer:", roman: "· Aakhri jawab:", ur: "· آخری جواب:" },
  changedAnswerEnd: { en: "· Score uses the first answer.", roman: "· Score pehle jawab par hai.", ur: "· نمبر پہلے جواب پر ملتا ہے۔" },
  ownerReviewedLabel: { en: "owner-reviewed", roman: "malik se jaiza shuda", ur: "مالک سے جائزہ شدہ" },
  notVerifiedLabel: { en: "not verified", roman: "tasdeeq nahi hui", ur: "تصدیق نہیں ہوئی" },
  restartButton: { en: "Restart (discard session)", roman: "Restart (session discard karein)", ur: "دوبارہ شروع کریں (سیشن ختم کریں)" },
  trustedOnlyLine: {
    en: "Trusted-only: only owner-reviewed/approved questions.",
    roman: "Trusted-only: sirf owner-reviewed/approved questions.",
    ur: "صرف قابل اعتماد: مالک سے جائزہ شدہ یا منظور شدہ سوالات ہی شامل ہیں۔",
  },
  timeLeft: { en: "left", roman: "baqi", ur: "باقی" },
  practiceMockNote: {
    en: "Practice mock — shares the practice bank; questions may repeat across track mocks.",
    roman: "Practice mock — practice bank share karta hai; track mocks mein questions repeat ho sakte hain.",
    ur: "مشقی موک ہے اور مشقی بینک مشترک ہے۔ ٹریک موکوں میں سوالات دہرائے جا سکتے ہیں۔",
  },
  firstPassSoFar: { en: "First-pass score so far:", roman: "First-pass score ab tak:", ur: "اب تک پہلی کوشش کا نمبر:" },
  correctCount: { en: "correct", roman: "sahi", ur: "درست" },
  retriesNotCounted: {
    en: "{n} corrected retries (not counted)",
    roman: "{n} corrected retries (nahi gina gaya)",
    ur: "{n} درست شدہ دوبارہ کوششیں (شامل نہیں)",
  },
  retriesNotCountedOne: {
    en: "{n} corrected retry (not counted)",
    roman: "{n} corrected retry (nahi gina gaya)",
    ur: "{n} درست شدہ دوبارہ کوشش (شامل نہیں)",
  },
  timerNote: {
    en: "The timer ends at a fixed time — reloading the page does not reset it.",
    roman: "Timer aik fixed time par khatam hota hai — page reload karne se reset nahi hota.",
    ur: "ٹائمر مقررہ وقت پر ختم ہوتا ہے۔ صفحہ دوبارہ لوڈ کرنے سے ٹائمر دوبارہ شروع نہیں ہوتا۔",
  },
  restartConfirm: {
    en: "Discard this in-progress session and start again? Your recorded attempts are not affected.",
    roman: "Yeh in-progress session khatam kar ke dobara shuru karen? Aap ki record shuda attempts mutasir nahi hon gi.",
    ur: "یہ جاری سیشن ختم کر کے نئے سرے سے شروع کریں؟ آپ کی محفوظ شدہ کوششیں متاثر نہیں ہوں گی۔",
  },
  originalBadge: { en: "Original", roman: "Asal", ur: "اصل" },
  rewordedBadge: { en: "Reworded", roman: "Dobara likha gaya", ur: "دوبارہ لکھا گیا" },

  // ---- Step 2a — semantic badges, Start Here, nav groups, scroll regions, chart alternatives ----
  provisionalBadgeDetail: {
    en: "These items are unreviewed practice material — the owner has not checked them yet.",
    roman: "Yeh cheezain ghair jaiza shuda mashqi material hain — malik ne abhi unhein nahi dekha.",
    ur: "یہ سوالات غیر جائزہ شدہ مشقی مواد ہیں۔ مالک نے ابھی انہیں نہیں دیکھا۔",
  },
  verifiedBadgeDetail: {
    en: "All items in this run were reviewed by the owner on this device — personal review, not official certification.",
    roman: "Is run ke tamam sawalat malik ne is device par dekhe — zaati jaiza, official certification nahi.",
    ur: "اس مرتبہ کے تمام سوالات مالک نے اس ڈیوائس پر دیکھے ہیں۔ یہ ذاتی جائزہ ہے، سرکاری تصدیق نہیں۔",
  },
  mockScoringUnknown: { en: "Scoring policy unknown", roman: "Scoring policy namaloom", ur: "نمبر بندی کی پالیسی نامعلوم" },
  mockScoringUnknownDetail: {
    en: "No official scoring policy is published for this mock; the zero-penalty default is used.",
    roman: "Is test ki koi official scoring policy shaya nahi; zero-penalty default istemal hota hai.",
    ur: "اس موک کے لیے کوئی سرکاری نمبر بندی کی پالیسی شائع نہیں ہوئی، اس لیے بغیر کٹوتی والا پہلے سے طے شدہ اصول استعمال ہوتا ہے۔",
  },
  navGroupStudy: { en: "Study", roman: "Mutalaa", ur: "مطالعہ" },
  navGroupProgress: { en: "Progress", roman: "Pesh raft", ur: "پیش رفت" },
  navGroupResources: { en: "Exam Resources", roman: "Imtihani wasail", ur: "امتحانی وسائل" },
  navGroupQuality: { en: "Quality", roman: "Mayaar", ur: "معیار" },
  startHereHeading: { en: "Start here", roman: "Yahan se shuru karein", ur: "یہاں سے شروع کریں" },
  startHereFresh: {
    en: "Pick where to begin — everything below is built from your own study data.",
    roman: "Chunen ke kahan se shuru karna hai — neeche sab kuch aap ke apne study data se banaya gaya hai.",
    ur: "منتخب کریں کہ کہاں سے شروع کرنا ہے۔ نیچے سب کچھ آپ کے اپنے مطالعے کے ڈیٹا سے بنایا گیا ہے۔",
  },
  startHereReturning: {
    en: "Pick up where you left off — these actions come from your saved progress.",
    roman: "Jahan chhora tha wahin se jaari rakhen — yeh actions aap ki mehfooz progress se hain.",
    ur: "جہاں چھوڑا تھا وہیں سے جاری رکھیں۔ یہ سب آپ کی محفوظ شدہ پیش رفت سے لیا گیا ہے۔",
  },
  startHerePractice: { en: "Start topic practice", roman: "Topic practice shuru karein", ur: "موضوع وار مشق شروع کریں" },
  startHereMock: { en: "Choose mock", roman: "Mock chunein", ur: "موک منتخب کریں" },
  startHereCards: { en: "Review due cards", roman: "Due cards review karein", ur: "دہرائی کے لیے تیار کارڈ دہرائیں" },
  startHerePlan: { en: "Build study plan", roman: "Study plan banayein", ur: "مطالعے کا منصوبہ بنائیں" },
  startHereContinuePlan: { en: "Continue plan", roman: "Plan jaari rakhein", ur: "منصوبہ جاری رکھیں" },
  resumeSession: { en: "Resume: {title}", roman: "Jaari rakhein: {title}", ur: "جاری رکھیں: {title}" },
  continuePractice: { en: "Continue practice: {subject}", roman: "Practice jaari rakhen: {subject}", ur: "مشق جاری رکھیں: {subject}" },
  cardsDueNew: { en: "{due} due · {fresh} new", roman: "{due} due · {fresh} naye", ur: "{due} دہرائی کے لیے تیار · {fresh} نئے" },
  planNextLabel: { en: "Next:", roman: "Agla:", ur: "اگلا:" },
  planComplete: { en: "Study plan complete — all 63 tasks done.", roman: "Study plan complete — tamam 63 tasks done.", ur: "مطالعے کا منصوبہ مکمل ہو گیا۔ تمام 63 کام مکمل ہیں۔" },
  attemptsScope: { en: "{mcq} MCQ questions · {flash} flashcard reviews", roman: "{mcq} MCQ sawalat · {flash} flashcard jaize", ur: "{mcq} ایم سی کیو سوالات · {flash} فلیش کارڈ دہرائی" },
  accuracySample: { en: "{correct} of {total} first-pass answers", roman: "Pehli koshish ke {total} jawabat mein se {correct} durust", ur: "پہلی کوشش کے {total} جوابات میں سے {correct} درست" },
  accuracyNoData: { en: "No answers yet", roman: "Abhi koi jawab nahi", ur: "ابھی کوئی جواب نہیں" },
  streakRule: { en: "Consecutive days with any study", roman: "Musalsal din jin mein koi study hui", ur: "مسلسل دن جن میں کوئی مطالعہ ہوا" },
  timeScope: { en: "Across all attempts", roman: "Tamam koshishon mein", ur: "تمام کوششوں میں" },
  correctionsAck: { en: "I have read these corrections", roman: "Maine yeh corrections parh li hain", ur: "میں نے یہ تصحیحات پڑھ لی ہیں" },
  correctionsShowFull: { en: "Show full notice", roman: "Mukammal notice dikhayein", ur: "مکمل تفصیل دکھائیں" },
  correctionsShowCompact: { en: "Show compact notice", roman: "Mukhtasar notice dikhayein", ur: "مختصر تفصیل دکھائیں" },
  tableScrollHint: {
    en: "This table scrolls horizontally on narrow screens.",
    roman: "Yeh table tang screen par horizontally scroll hoti hai.",
    ur: "تنگ اسکرین پر اس جدول کو افقی سمت میں کھسکایا جا سکتا ہے۔",
  },
  perSubjectTableAria: { en: "Per-subject results table", roman: "Fi mazmoon nataij ki table", ur: "فی مضمون نتائج کی جدول" },
  issuesTableAria: { en: "Reported issues table", roman: "Report shuda masail ki table", ur: "رپورٹ شدہ مسائل کی جدول" },
  telemetryTableAria: { en: "On-device error telemetry table", roman: "Device par error telemetry ki table", ur: "ڈیوائس پر خرابی کی ٹیلی میٹری کی جدول" },
  analysisPerSubjectAria: { en: "Per-subject accuracy table", roman: "Fi mazmoon accuracy ki table", ur: "فی مضمون درستگی کی جدول" },
  mockHistoryTableAria: { en: "Mock history table", roman: "Mock history ki table", ur: "موک کی تاریخ کی جدول" },
  allAttemptsTableAria: { en: "All attempts table", roman: "Tamam attempts ki table", ur: "تمام کوششوں کی جدول" },
  itemRecordsTableAria: { en: "Per-question attempt detail table", roman: "Fi sawal attempt detail ki table", ur: "فی سوال کوشش کی تفصیل کی جدول" },
  chartViewData: { en: "View data as a table", roman: "Data table ki soorat mein dekhein", ur: "ڈیٹا جدول کی صورت میں دیکھیں" },
  chartDueAria: {
    en: "Bar chart: flashcards due each day for the next 7 days. The same data is in the table below.",
    roman: "Bar chart: agle 7 dinon mein har din due flashcards. Wahi data neeche di gayi table mein hai.",
    ur: "بار چارٹ: اگلے 7 دنوں میں ہر دن دہرائے جانے والے فلیش کارڈ۔ وہی ڈیٹا نیچے دی گئی جدول میں ہے۔",
  },
  chartAccuracyAria: {
    en: "Chart: daily MCQ accuracy and questions attempted over the last 14 days with attempts. The same data is in the table below.",
    roman: "Chart: pichle 14 dinon mein rozana MCQ accuracy aur hal shude sawalat. Wahi data neeche di gayi table mein hai.",
    ur: "چارٹ: کوششوں والے پچھلے 14 دنوں میں روزانہ ایم سی کیو درستگی اور آزمائے گئے سوالات۔ وہی ڈیٹا نیچے دی گئی جدول میں ہے۔",
  },

  // ---- Step 2b — pre-start disclosure + session compatibility ----
  prestartHeading: { en: "Before you start", roman: "Shuru karne se pehle", ur: "شروع کرنے سے پہلے" },
  prestartSubjectLabel: { en: "Subject", roman: "Mazmoon", ur: "مضمون" },
  prestartPatternLabel: { en: "Pattern", roman: "Pattern", ur: "پیٹرن" },
  prestartNoPattern: {
    en: "Subject drill — no exam pattern is claimed for this set.",
    roman: "Subject drill — is set ke liye kisi exam pattern ka daawa nahi.",
    ur: "مضمون کی مشق ہے۔ اس سیٹ کے لیے کسی امتحانی پیٹرن کا دعویٰ نہیں۔",
  },
  prestartQuestions: { en: "{n} questions", roman: "{n} sawal", ur: "{n} سوالات" },
  prestartReviewed: { en: "{n} of {total} owner-reviewed", roman: "{n} of {total} malik se jaiza shuda", ur: "{total} میں سے {n} مالک سے جائزہ شدہ" },
  prestartProvisional: {
    en: "{n} provisional (not owner-reviewed)",
    roman: "{n} aarzi (malik se jaiza shuda nahi)",
    ur: "{n} عارضی (مالک سے جائزہ شدہ نہیں)",
  },
  prestartDurationLabel: { en: "Duration", roman: "Doraniya", ur: "دورانیہ" },
  prestartNoTimer: { en: "No timer", roman: "Koi timer nahi", ur: "کوئی ٹائمر نہیں" },
  prestartUnanswered: { en: "Unanswered questions score {marks} marks.", roman: "Bila jawab sawalat ke {marks} marks milte hain.", ur: "بلا جواب سوالات کے {marks} نمبر ملتے ہیں۔" },
  prestartAllocation: { en: "Questions by subject", roman: "Subject ke mutabiq sawal", ur: "مضمون کے مطابق سوالات" },
  prestartResumeNote: {
    en: "You have an unfinished session for this exact set.",
    roman: "Is exact set ke liye aap ka ek namukammal session maujood hai.",
    ur: "اسی سیٹ کے لیے آپ کا ایک نامکمل سیشن موجود ہے۔",
  },
  prestartIncompatible: {
    en: "Your previous session does not match this set ({reason}), so it will not be applied. Start fresh to begin with the current questions.",
    roman: "Aap ka pichla session is set se match nahi karta ({reason}), is liye ise apply nahi kiya jaye ga. Maujooda sawalat se shuru karne ke liye naye sire se shuru karen.",
    ur: "آپ کا پچھلا سیشن اس سیٹ سے مطابقت نہیں رکھتا ({reason})، اس لیے اسے لاگو نہیں کیا جائے گا۔ موجودہ سوالات سے شروع کرنے کے لیے نئے سرے سے شروع کریں۔",
  },
  incompatReasonVersion: { en: "the session format changed", roman: "session format badal gaya", ur: "سیشن کا فارمیٹ بدل گیا" },
  incompatReasonScope: { en: "the session belongs to a different quiz", roman: "session kisi aur quiz ka hai", ur: "سیشن کسی اور کوئز کا ہے" },
  incompatReasonSubject: { en: "the subject changed", roman: "subject badal gaya", ur: "مضمون بدل گیا" },
  incompatReasonMock: { en: "the mock changed", roman: "mock badal gaya", ur: "موک بدل گیا" },
  incompatReasonSeed: { en: "the question set changed", roman: "question set badal gaya", ur: "سوالات کا سیٹ بدل گیا" },
  incompatReasonQuestions: { en: "the questions changed", roman: "sawalat badal gaye", ur: "سوالات بدل گئے" },
  incompatReasonRevision: { en: "the answer-key version changed", roman: "answer-key version badal gaya", ur: "جوابی کلید کا نسخہ بدل گیا" },
  resumeButton: { en: "Resume", roman: "Resume karein", ur: "جاری رکھیں" },
  startFreshButton: { en: "Start fresh", roman: "Naye sire se shuru karein", ur: "نئے سرے سے شروع کریں" },
  questionMapToggle: { en: "Question map", roman: "Sawalon ka map", ur: "سوالات کا نقشہ" },
  questionMapLabel: { en: "Question map — jump to a question", roman: "Sawalat ka map — kisi sawal par jayen", ur: "سوالات کا نقشہ — کسی سوال پر جائیں" },
  questionMapAnswered: { en: "answered", roman: "jawab diya gaya", ur: "جواب دیا گیا" },
  questionMapCurrent: { en: "current", roman: "maujooda", ur: "موجودہ" },
  questionMapFlagged: { en: "flagged", roman: "nishan zad", ur: "نشان زدہ" },
  questionMapUnanswered: { en: "unanswered", roman: "bila jawab", ur: "بلا جواب" },
  flagButton: { en: "Flag for review", roman: "Review ke liye flag karein", ur: "جائزے کے لیے نشان زد کریں" },
  flaggedButton: { en: "Flagged — tap to unflag", roman: "Flagged — hatane ke liye tap karein", ur: "نشان زدہ — ہٹانے کے لیے دبائیں" },
  yourAnswerLine: { en: "Your answer: {answer}", roman: "Aap ka jawab: {answer}", ur: "آپ کا جواب: {answer}" },
  yourBlankLine: { en: "You left this blank.", roman: "Aap ne ise khaali chhoda.", ur: "آپ نے اسے خالی چھوڑا۔" },
  correctAnswerLine: { en: "Correct answer: {answer}", roman: "Durust jawab: {answer}", ur: "درست جواب: {answer}" },
  revealReasonLabel: { en: "Why", roman: "Kyun", ur: "وضاحت" },
  sourceNoteLink: { en: "Open the related note in the Library", roman: "Mutalliqa note Library mein kholein", ur: "متعلقہ نوٹ لائبریری میں کھولیں" },
  firstPassAccuracyLine: {
    en: "First-pass accuracy: {correct} of {answered} answered ({pct}%)",
    roman: "First-pass accuracy: {answered} jawab shuda mein se {correct} durust ({pct}%)",
    ur: "پہلی کوشش کی درستگی: جن {answered} سوالات کے جواب دیے گئے، ان میں سے {correct} درست ({pct}٪)",
  },
  provisionalContentLine: {
    en: "Provisional content: {n} of {total} questions are not owner-reviewed.",
    roman: "Aarzi content: {total} sawalat mein se {n} malik se jaiza shuda nahi.",
    ur: "عارضی مواد: {total} سوالات میں سے {n} مالک سے جائزہ شدہ نہیں۔",
  },
  flaggedResultsLine: { en: "Flagged for review: {list}", roman: "Jaize ke liye nishan zad: {list}", ur: "جائزے کے لیے نشان زد: {list}" },
  noCorrectionChoice: {
    en: "I have no suggested correction",
    roman: "Mere paas koi tajweez shuda tasheeh nahi",
    ur: "میرے پاس کوئی تجویز شدہ تصحیح نہیں ہے",
  },
  issueValidationError: {
    en: "Choose a reason, and either write a correction or tick “I have no suggested correction”.",
    roman: "Ek reason chunen, aur ya to correction likhen ya “I have no suggested correction” par tick karen.",
    ur: "ایک وجہ منتخب کریں، اور یا تو تصحیح لکھیں یا “میرے پاس کوئی تجویز شدہ تصحیح نہیں ہے” پر نشان لگائیں۔",
  },
  noSuggestedCorrectionLabel: { en: "No suggested correction", roman: "Koi tajweez shuda tasheeh nahi", ur: "کوئی تجویز شدہ تصحیح نہیں" },

  // ---- Step 2b — mock labels ----
  mockLabelFull: { en: "Full", roman: "Mukammal", ur: "مکمل" },
  mockLabelFullDetail: {
    en: "All {total} questions are available in this mock.",
    roman: "Is mock mein tamam {total} sawalat dastiyab hain.",
    ur: "اس موک میں تمام {total} سوالات دستیاب ہیں۔",
  },
  mockLabelPartial: { en: "Partial", roman: "Juzvi", ur: "جزوی" },
  mockLabelPartialDetail: {
    en: "Only {n} of {total} questions are available in this mock.",
    roman: "Is mock mein {total} mein se sirf {n} sawalat dastiyab hain.",
    ur: "اس موک میں {total} میں سے صرف {n} سوالات دستیاب ہیں۔",
  },
  mockLabelProxy: { en: "Proxy", roman: "Mutabadil", ur: "متبادل" },
  mockLabelProxyDetail: {
    en: "A proxy mock: practises the pattern from practice items — not an official paper.",
    roman: "Proxy mock: practice items se pattern ki mashq karwata hai — official paper nahi.",
    ur: "متبادل موک: مشقی سوالات سے پیٹرن کی مشق کرواتا ہے۔ یہ سرکاری پرچہ نہیں ہے۔",
  },
  mockLabelReviewedSubset: { en: "Reviewed subset", roman: "Jaiza shuda hissa", ur: "جائزہ شدہ حصہ" },
  mockLabelReviewedSubsetDetail: {
    en: "{n} of {total} questions are owner-reviewed; trusted mode uses only those.",
    roman: "{total} mein se {n} sawalat malik se jaiza shuda hain; trusted mode sirf unhi ko istemal karta hai.",
    ur: "{total} میں سے {n} سوالات مالک سے جائزہ شدہ ہیں؛ قابل اعتماد موڈ صرف انہی کو استعمال کرتا ہے۔",
  },
  startReviewedPractice: {
    en: "Start short reviewed practice — {n}/{total} available",
    roman: "Mukhtasar reviewed practice shuru karein — {n}/{total} dastiyab",
    ur: "مختصر جائزہ شدہ مشق شروع کریں: {n}/{total} دستیاب",
  },

  // ---- Step 2b — tutor warnings, citations, failure recovery ----
  tutorWarningFallback: {
    en: "Fallback order: Gemini first, then Groq, then OpenRouter (free model). If one provider fails, the next is tried automatically.",
    roman: "Fallback order: pehle Gemini, phir Groq, phir OpenRouter (free model). Agar ek provider fail ho jaye to agle ko automatically try kiya jata hai.",
    ur: "متبادل ترتیب: پہلے Gemini، پھر Groq، پھر OpenRouter (مفت ماڈل)۔ اگر ایک فراہم کنندہ ناکام ہو جائے تو اگلے کو خودکار طور پر آزمایا جاتا ہے۔",
  },
  tutorWarningRetention: {
    en: "Retention: the providers may process and keep your question under their own policies — this site does not control or see that retention. Your questions are not stored on this site.",
    roman: "Retention: providers aap ka sawal apni policies ke tehet process aur rakh sakte hain — is site ka us retention par koi control ya nazar nahi. Aap ke sawalat is site par mehfooz nahi hote.",
    ur: "محفوظ رکھنا: فراہم کنندگان آپ کے سوال پر اپنی پالیسیوں کے تحت کارروائی کر سکتے ہیں اور اسے محفوظ رکھ سکتے ہیں۔ اس سائٹ کا اس پر نہ کوئی کنٹرول ہے اور نہ اسے اس کا علم ہوتا ہے۔ آپ کے سوالات اس سائٹ پر محفوظ نہیں ہوتے۔",
  },
  citationsHeading: { en: "Sources from this library", roman: "Is library ke sources", ur: "اس لائبریری کے ماخذ" },
  citationNoteLabel: { en: "Note", roman: "Note", ur: "نوٹ" },
  aiNotAuthority: {
    en: "AI explanations are study help, not the answer key — always check the library note or question yourself.",
    roman: "AI explanations study help hain, answer key nahi — hamesha library note ya sawal khud check karen.",
    ur: "اے آئی وضاحتیں مطالعے میں مدد ہیں، جوابی کلید نہیں۔ ہمیشہ لائبریری کا نوٹ یا سوال خود چیک کریں۔",
  },
  requestCancelled: {
    en: "Request cancelled — your question is back in the box below.",
    roman: "Request cancel ho gayi — aap ka sawal neeche wale box mein wapas aa gaya hai.",
    ur: "درخواست منسوخ ہو گئی۔ آپ کا سوال نیچے والے خانے میں واپس آ گیا ہے۔",
  },
  retryButton: { en: "Retry", roman: "Dobara koshish karein", ur: "دوبارہ کوشش کریں" },
  offlineSearchButton: { en: "Search the library offline", roman: "Library offline talaash karein", ur: "لائبریری آف لائن تلاش کریں" },
  tutorFailedNote: {
    en: "The live tutor could not answer. Your question is preserved below — retry, or search the library offline.",
    roman: "Live tutor jawab nahi de saka. Aap ka sawal neeche mehfooz hai — retry karen, ya library offline search karen.",
    ur: "براہ راست استاد جواب نہیں دے سکا۔ آپ کا سوال نیچے محفوظ ہے۔ دوبارہ کوشش کریں یا لائبریری آف لائن تلاش کریں۔",
  },
  checkedAgeNow: { en: "Checked just now.", roman: "Abhi check hua.", ur: "ابھی چیک ہوا۔" },
  checkedAgeMin: { en: "Checked {n} min ago.", roman: "{n} min pehle check hua.", ur: "{n} منٹ پہلے چیک ہوا۔" },
  checkedAgeOld: { en: "Checked over an hour ago.", roman: "Aik ghantay se zyada pehle check hua.", ur: "ایک گھنٹے سے زیادہ پہلے چیک ہوا۔" },
  refreshCooldownNote: {
    en: "Refresh is available again shortly — probes are rate-limited to protect provider quota.",
    roman: "Refresh jald dobara dastiyab hoga — provider quota bachane ke liye probes rate-limited hain.",
    ur: "تازہ کرنا جلد دوبارہ دستیاب ہوگا۔ فراہم کنندہ کا کوٹہ بچانے کے لیے جانچ کی رفتار محدود رکھی گئی ہے۔",
  },

  // ---- Step 2b — study plan: pacing, calendar, deep links ----
  planPacing3: { en: "21 study units paced over 21 days", roman: "21 study units 21 dinon mein", ur: "21 دنوں میں 21 مطالعاتی اکائیاں" },
  planPacing6: { en: "21 study units paced over 42 days", roman: "21 study units 42 dinon mein", ur: "42 دنوں میں 21 مطالعاتی اکائیاں" },
  planPacing12: { en: "21 study units · two cycles paced over 84 days", roman: "21 study units · do cycles 84 dinon mein", ur: "21 مطالعاتی اکائیاں · دو مرحلے · 84 دن" },
  planCalendarSpan: {
    en: "{study} study days + {rest} rest days over {total} calendar days",
    roman: "{total} calendar dinon mein {study} study days + {rest} rest days",
    ur: "{total} کیلنڈر دنوں میں {study} مطالعے کے دن + {rest} آرام کے دن",
  },
  planRestDay: { en: "Rest day", roman: "Aaram ka din", ur: "آرام کا دن" },
  planRestDayNote: { en: "No tasks — rest and recover.", roman: "Koi task nahi — aaram karein.", ur: "کوئی کام نہیں۔ آرام کریں۔" },
  planCatchUpLabel: { en: "Catch-up day", roman: "Catch-up din", ur: "تلافی کا دن" },
  planCatchUpNote: {
    en: "Redo anything missed before moving on.",
    roman: "Aage barhne se pehle chhoota hua kaam mukammal karein.",
    ur: "آگے بڑھنے سے پہلے رہ جانے والا کام مکمل کریں۔",
  },
  planCycle2Label: { en: "Cycle 2 revisit", roman: "Doosre marhale mein dohrai", ur: "مرحلہ 2 میں دہرائی" },
  planCycle2Note: {
    en: "Revisit this unit with unseen items and mixed practice — not the same questions repeated.",
    roman: "Is unit ko unseen items aur mixed practice ke sath dobara dekhen — wahi sawalat dohraye nahi jate.",
    ur: "اس اکائی کو نئے سوالات اور مخلوط مشق کے ساتھ دہرائیں۔ وہی سوالات دہرائے نہیں جاتے۔",
  },
  planCycle2Banner: {
    en: "12-week plan: two cycles. Cycle 1 builds the units; Cycle 2 revisits each unit with unseen items and mixed practice. One checkbox per task — checking it marks the task done in both cycles.",
    roman: "12-week plan: do cycles. Cycle 1 units banata hai; Cycle 2 har unit ko unseen items aur mixed practice ke sath dobara dekhta hai. Har task ke liye ek checkbox — use tick karne se task dono cycles mein done mark hota hai.",
    ur: "12 ہفتوں کا منصوبہ: دو مرحلے۔ مرحلہ 1 میں اکائیاں تیار ہوتی ہیں، اور مرحلہ 2 میں ہر اکائی کو نئے سوالات اور مخلوط مشق کے ساتھ دہرایا جاتا ہے۔ ہر کام کے لیے ایک چیک باکس ہے۔ اسے نشان زد کرنے سے کام دونوں مرحلوں میں مکمل شمار ہوتا ہے۔",
  },
  planWorkloadWord: { en: "Workload", roman: "Kaam ka bojh", ur: "کام کا بوجھ" },
  planStartDate: { en: "Plan starts: {date}", roman: "Plan shuru: {date}", ur: "منصوبہ شروع: {date}" },
  planResetDates: { en: "Restart plan dates from today", roman: "Plan ki tareekhein aaj se dobara shuru karein", ur: "منصوبے کی تاریخیں آج سے دوبارہ شروع کریں" },
  planResetDatesNote: {
    en: "Only the dates change — your completed tasks stay checked.",
    roman: "Sirf dates badalti hain — aap ke complete tasks checked rehte hain.",
    ur: "صرف تاریخیں بدلتی ہیں۔ آپ کے مکمل شدہ کام نشان زد رہتے ہیں۔",
  },
  planTaskLinkLibrary: { en: "Open in Library", roman: "Library mein kholein", ur: "لائبریری میں کھولیں" },
  planTaskLinkPractice: { en: "Open practice drill", roman: "Practice drill kholein", ur: "مشق کھولیں" },
  planTaskLinkFlashcards: { en: "Open flashcards", roman: "Flashcards kholein", ur: "فلیش کارڈز کھولیں" },
  planTaskLinkMock: { en: "Open mock tests", roman: "Mock tests kholein", ur: "موک ٹیسٹ کھولیں" },
  planTaskLinkAnalysis: { en: "Open analysis", roman: "Analysis kholein", ur: "تجزیہ کھولیں" },

  // ---- Step 2b — flashcards counters + save failure ----
  flashNewLabel: { en: "New", roman: "Naye", ur: "نئے" },
  flashDueReviewsLabel: { en: "Due reviews", roman: "Dohraai ke liye tayyar", ur: "دہرائی کے لیے تیار" },
  flashSessionReviewed: { en: "reviewed this session", roman: "is session mein reviewed", ur: "اس سیشن میں دہرائے گئے" },
  flashSaveFailed: {
    en: "Could not save this grade — the card's progress is not stored yet. Retry, or export your progress first.",
    roman: "Yeh grade save nahi ho saka — card ki progress abhi save nahi hui. Dobara koshish karen, ya pehle apni progress export karen.",
    ur: "یہ درجہ محفوظ نہیں ہو سکا۔ کارڈ کی پیش رفت ابھی محفوظ نہیں ہوئی۔ دوبارہ کوشش کریں، یا پہلے اپنی پیش رفت برآمد کریں۔",
  },
  flashRetrySave: { en: "Retry save", roman: "Save dobara karein", ur: "محفوظ کرنے کی دوبارہ کوشش کریں" },
  flashSaveRecovered: { en: "Saved.", roman: "Save ho gaya.", ur: "محفوظ ہو گیا۔" },

  // ---- Step 2b — analysis: denominators, provisional, filters, data ----
  analysisDenominators: {
    en: "Accuracy {pct}% is over {questions} questions in {attempts} MCQ attempts. Flashcard numbers are self-ratings and are never mixed into MCQ accuracy.",
    roman: "Accuracy {pct}% {attempts} MCQ attempts ke {questions} sawalat par hai. Flashcard numbers self-ratings hain aur kabhi MCQ accuracy mein nahi milaye jate.",
    ur: "درستگی {pct}٪ {attempts} ایم سی کیو کوششوں کے {questions} سوالات پر مبنی ہے۔ فلیش کارڈ کے نمبر آپ کی اپنی درجہ بندی ہیں اور کبھی ایم سی کیو درستگی میں نہیں ملائے جاتے۔",
  },
  provisionalHeading: { en: "Provisional — small sample", roman: "Provisional — chhota sample", ur: "عارضی — چھوٹا نمونہ" },
  provisionalSmallSample: { en: "provisional—small sample", roman: "provisional—chhota sample", ur: "عارضی — چھوٹا نمونہ" },
  provisionalIntro: {
    en: "These subjects have fewer than 5 answered questions, so their accuracy is provisional. They are shown here, not hidden.",
    roman: "In subjects ke 5 se kam jawab shuda sawalat hain, is liye un ki accuracy aarzi hai. Unhein yahan dikhaya gaya hai, chhupaya nahi gaya.",
    ur: "ان مضامین میں جن سوالات کے جواب دیے گئے ہیں وہ 5 سے کم ہیں، اس لیے ان کی درستگی عارضی ہے۔ انہیں یہاں دکھایا گیا ہے، چھپایا نہیں گیا۔",
  },
  run10Drill: { en: "Run 10-question drill", roman: "10 sawalon ki drill chalayein", ur: "10 سوالات کی مشق شروع کریں" },
  filterDateAll: { en: "All time", roman: "Tamam waqt", ur: "تمام وقت" },
  filterDate7: { en: "Last 7 days", roman: "Pichhle 7 din", ur: "پچھلے 7 دن" },
  filterDate30: { en: "Last 30 days", roman: "Pichhle 30 din", ur: "پچھلے 30 دن" },
  filterTrackLabel: { en: "Track", roman: "Track", ur: "ٹریک" },
  filterAllSubjects: { en: "All subjects", roman: "Tamam subjects", ur: "تمام مضامین" },
  filterAllTracks: { en: "All tracks", roman: "Tamam tracks", ur: "تمام ٹریک" },
  filtersHeading: { en: "Filters", roman: "Filters", ur: "فلٹر" },
  filteredNote: { en: "Showing {n} of {total} attempts.", roman: "{total} mein se {n} attempts dikhai ja rahi hain.", ur: "{total} میں سے {n} کوششیں دکھائی جا رہی ہیں۔" },
  lastExportLine: { en: "Last export: {date}", roman: "Aakhri export: {date}", ur: "آخری برآمد: {date}" },
  lastImportLine: { en: "Last import: {date}", roman: "Aakhri import: {date}", ur: "آخری درآمد: {date}" },
  neverExported: { en: "Never exported yet.", roman: "Abhi tak export nahi hua.", ur: "ابھی تک برآمد نہیں ہوا۔" },
  neverImported: { en: "Never imported yet.", roman: "Abhi tak import nahi hua.", ur: "ابھی تک درآمد نہیں ہوا۔" },

  // ---- Step 2b — library: scoped search, source text, related links ----
  searchAllSubjects: { en: "Search all subjects", roman: "Tamam subjects talaash karein", ur: "تمام مضامین تلاش کریں" },
  libraryMatchCount: { en: "{n} of {total} notes", roman: "{total} mein se {n} notes", ur: "{total} میں سے {n} نوٹس" },
  libraryMatchCountQuery: { en: "{n} notes match “{q}”", roman: "“{q}” se {n} notes milte hain", ur: "“{q}” سے {n} نوٹس ملتے ہیں" },
  englishSourceText: { en: "English source text", roman: "English makhaz matn", ur: "انگریزی ماخذ متن" },
  relatedLabel: { en: "Related:", roman: "Mutalliqa:", ur: "متعلقہ:" },
  relatedPractice: { en: "Related practice drill", roman: "Mutalliqa practice drill", ur: "متعلقہ مشق" },
  relatedFlashcards: { en: "Related flashcards", roman: "Mutalliqa flashcards", ur: "متعلقہ فلیش کارڈز" },
  relatedPlan: { en: "Related plan day", roman: "Mutalliqa plan din", ur: "متعلقہ منصوبے کا دن" },

  // ---- Stage 5 — auto-translated content badge (visible text is the
  // literal "[Auto-Translated]" in all languages; this key is only the
  // accessible label / tooltip). ----
  autoTranslatedBadgeAria: { en: "Auto-translated content", roman: "Auto-translated mawaad", ur: "خودکار ترجمہ شدہ مواد" },

  // ---- Step 3b-audit2 (F02) — pending-English explanation label.
  // Phase 4A: the /review queue section (heading/intro/show-more) was
  // removed per owner decision; only the display-only label remains. ----
  explanationPendingLabel: {
    en: "Roman Urdu explanation — English version pending owner review",
    roman: "Roman Urdu explanation — English version owner review ke muntazir hai",
    ur: "رومن اردو وضاحت: انگریزی نسخہ مالک کے جائزے کا منتظر ہے",
  },

  // ---- Step 3b-audit2 (F12) — durable flagged questions ----
  flagsHeading: { en: "Flagged questions", roman: "Flagged sawalat", ur: "نشان زدہ سوالات" },
  flagsIntro: {
    en: "Questions you flagged during practice and mocks. Flags survive submitting the test and reloading the page. Remove them here when done.",
    roman: "Woh sawalat jinhein aap ne practice aur mocks ke dauran flag kiya. Flags test submit karne aur page reload karne ke baad bhi rehte hain. Done hone par yahan se hata den.",
    ur: "وہ سوالات جنہیں آپ نے مشق اور موک ٹیسٹ کے دوران نشان زد کیا۔ نشان زدہ سوالات ٹیسٹ جمع کرانے اور صفحہ دوبارہ لوڈ کرنے کے بعد بھی یہیں رہتے ہیں۔ کام مکمل ہونے پر انہیں یہاں سے ہٹا دیں۔",
  },
  flagsEmpty: {
    en: "No flagged questions yet. Flag a question during practice or a mock to keep it here.",
    roman: "Abhi koi flagged question nahi hai. Kisi sawal ko yahan rakhne ke liye practice ya mock ke dauran use flag karen.",
    ur: "ابھی کوئی نشان زدہ سوال نہیں ہے۔ کسی سوال کو یہاں رکھنے کے لیے مشق یا موک کے دوران اسے نشان زد کریں۔",
  },
  flagsRemove: { en: "Remove", roman: "Hata dein", ur: "ہٹا دیں" },
  flagsClearAll: { en: "Clear all flags", roman: "Tamam flags saaf karein", ur: "تمام نشانات صاف کریں" },
  flagsFromMock: { en: "Mock", roman: "Mock", ur: "موک" },
  flagsFromPractice: { en: "Practice", roman: "Mashq", ur: "مشق" },
  flagsFlaggedOn: { en: "Flagged {date}", roman: "{date} ko flag kiya gaya", ur: "{date} کو نشان زد کیا گیا" },

  // ---- Step 3b-audit2 (F07/F08/F09) — storage failure + multi-tab warnings ----
  storageSaveFailed: {
    en: "A save failed — your latest changes may not be stored (storage may be full or blocked). Download a backup copy, free up space, then retry.",
    roman: "Save fail ho gaya — aap ki latest changes mehfooz nahi hui hon gi (storage full ya blocked ho sakti hai). Backup copy download karen, jagah khali karen, phir dobara koshish karen.",
    ur: "محفوظ کرنا ناکام ہو گیا۔ آپ کی تازہ ترین تبدیلیاں محفوظ نہیں ہوئی ہوں گی (اسٹوریج بھری ہوئی یا بند ہو سکتی ہے)۔ بیک اپ کی کاپی ڈاؤن لوڈ کریں، جگہ خالی کریں، پھر دوبارہ کوشش کریں۔",
  },
  storageOtherTab: {
    en: "Your study data was changed in another open tab. Reload this page to see the latest version before continuing — otherwise your changes here may overwrite it.",
    roman: "Aap ka study data kisi doosre khule tab mein badal gaya hai. Jaari rakhne se pehle latest version dekhne ke liye yeh page reload karen — warna yahan ki changes use overwrite kar sakti hain.",
    ur: "آپ کا مطالعاتی ڈیٹا کسی دوسرے کھلے ٹیب میں تبدیل ہو گیا ہے۔ جاری رکھنے سے پہلے تازہ ترین نسخہ دیکھنے کے لیے یہ صفحہ دوبارہ لوڈ کریں۔ ورنہ یہاں کی تبدیلیاں اسے مٹا سکتی ہیں۔",
  },
  storageReload: { en: "Reload page", roman: "Page dobara load karein", ur: "صفحہ دوبارہ لوڈ کریں" },
  storageDismiss: { en: "Dismiss", roman: "Band karein", ur: "بند کریں" },
  attemptSaveFailed: {
    en: "This result could not be saved — storage may be full. Your answers above are still on screen. Retry the save, or download this result so it is not lost.",
    roman: "Yeh result save nahi ho saka — storage full ho sakti hai. Aap ke jawabat upar screen par maujood hain. Save ki dobara koshish karen, ya yeh result download karen taake zaya na ho.",
    ur: "یہ نتیجہ محفوظ نہیں ہو سکا، کیونکہ اسٹوریج بھری ہوئی ہو سکتی ہے۔ آپ کے جوابات اوپر اسکرین پر موجود ہیں۔ محفوظ کرنے کی دوبارہ کوشش کریں، یا یہ نتیجہ ڈاؤن لوڈ کریں تاکہ ضائع نہ ہو۔",
  },
  attemptRetrySave: { en: "Retry save", roman: "Save dobara karein", ur: "دوبارہ محفوظ کریں" },
  attemptDownloadResult: { en: "Download this result", roman: "Yeh natija download karein", ur: "یہ نتیجہ ڈاؤن لوڈ کریں" },
  attemptSaveRecovered: { en: "Result saved.", roman: "Natija save ho gaya.", ur: "نتیجہ محفوظ ہو گیا۔" },
  issueSaveFailed: {
    en: "This report could not be saved — storage may be full. Your text is still here. Try saving again.",
    roman: "Yeh report save nahi ho saki — storage full ho sakti hai. Aap ka text yahin maujood hai. Dobara save karne ki koshish karen.",
    ur: "یہ رپورٹ محفوظ نہیں ہو سکی، کیونکہ اسٹوریج بھری ہوئی ہو سکتی ہے۔ آپ کا متن یہیں موجود ہے۔ دوبارہ محفوظ کرنے کی کوشش کریں۔",
  },

  // ---- Phase 3: practice advance ----
  practiceModeLabel: { en: "Practice mode", roman: "Mashq mode", ur: "مشق موڈ" },
  practiceModeStandard: { en: "Standard", roman: "Mayari", ur: "معیاری" },
  practiceModeRevise: { en: "Revise", roman: "Dohrai", ur: "دہرائی" },
  practiceModeAdaptive: { en: "Adaptive", roman: "Mutabiqti", ur: "مطابقتی" },
  reviseTitle: { en: "Revise mistakes", roman: "Ghaltiyan dohraein", ur: "غلطیاں دہرائیں" },
  reviseQueueCount: { en: "{n} questions to revise", roman: "{n} sawalat dohrane hain", ur: "{n} سوالات دہرانے ہیں" },
  reviseEmpty: {
    en: "No mistakes to revise. Questions you answered wrong in quizzes and mocks will appear here.",
    roman: "Dohrane ke liye koi ghalti nahi. Quiz aur mock mein ghalat jawab diye gaye sawalat yahan aayen ge.",
    ur: "دہرانے کے لیے کوئی غلطی نہیں۔ جن سوالات کے آپ نے کوئز اور موک میں غلط جواب دیے، وہ یہاں آئیں گے۔",
  },
  reviseClearedNote: {
    en: "Answering a question correctly on the first try removes it from this list.",
    roman: "Kisi sawal ka pehli koshish mein durust jawab use is fehrist se hata deta hai.",
    ur: "کسی سوال کا پہلی کوشش میں درست جواب اسے اس فہرست سے ہٹا دیتا ہے۔",
  },
  adaptivePickedLine: {
    en: "More questions picked from your weakest topics: {topics}",
    roman: "Aap ke kamzor tareen mauzuon se zyada sawalat chune gaye: {topics}",
    ur: "آپ کے کمزور ترین موضوعات سے زیادہ سوالات منتخب کیے گئے: {topics}",
  },
  adaptiveUniformLine: {
    en: "No weak topics yet — questions picked evenly from all topics.",
    roman: "Abhi koi kamzor mauzu nahi — sawalat tamam mauzuon se barabar chune gaye.",
    ur: "ابھی کوئی کمزور موضوع نہیں۔ سوالات تمام موضوعات سے برابر منتخب کیے گئے۔",
  },
  timedToggleLabel: { en: "Timed practice", roman: "Waqt wali mashq", ur: "مقررہ وقت والی مشق" },
  timedMinutesLabel: { en: "Time limit", roman: "Waqt ki had", ur: "وقت کی حد" },
  timedMinutesAria: { en: "Time limit in minutes", roman: "Minute mein waqt ki had", ur: "منٹ میں وقت کی حد" },
  timedExpiryNote: {
    en: "When the time runs out, your answers are submitted automatically.",
    roman: "Waqt khatam hone par aap ke jawab khud ba khud jama ho jayen ge.",
    ur: "وقت ختم ہونے پر آپ کے جوابات خود بخود جمع ہو جائیں گے۔",
  },
  topicAccuracyHeading: { en: "Accuracy by topic", roman: "Mauzu ke lehaz se durustgi", ur: "موضوع کے لحاظ سے درستگی" },
  topicAccuracyIntro: {
    en: "First-pass accuracy for each topic, from your quiz and mock attempts.",
    roman: "Har mauzu mein pehli koshish ki durustgi — aap ke quiz aur mock attempts se.",
    ur: "ہر موضوع میں پہلی کوشش کی درستگی، آپ کی کوئز اور موک کوششوں کی بنیاد پر۔",
  },
  topicAccuracyEmpty: {
    en: "No topic data yet — take a quiz or a mock and your accuracy by topic will appear here.",
    roman: "Abhi koi mauzu data nahi — aik quiz ya mock dein, phir aap ki har mauzu ki durustgi yahan aaye gi.",
    ur: "ابھی موضوع کا کوئی ڈیٹا نہیں۔ ایک کوئز یا موک دیں، پھر آپ کی ہر موضوع کی درستگی یہاں آئے گی۔",
  },
  topicAccuracyTableAria: { en: "Accuracy by topic table", roman: "Mauzu ke lehaz se durustgi ki table", ur: "موضوع کے لحاظ سے درستگی کی جدول" },
  adaptiveDrillLink: {
    en: "Adaptive drill for your weakest subject",
    roman: "Apne kamzor tareen mazmoon ki mutabiqti mashq",
    ur: "اپنے کمزور ترین مضمون کی مطابقتی مشق",
  },
  reviseDrillLink: { en: "Revise your mistakes", roman: "Apni ghaltiyan dohraein", ur: "اپنی غلطیاں دہرائیں" },

  // ---- UI/UX3 (greeting, next action, home cards, ask bar, account menu) ----
  greetMorning: { en: "Good morning!", roman: "Subah bakhair!", ur: "صبح بخیر!" },
  greetAfternoon: { en: "Good afternoon!", roman: "Dopahar bakhair!", ur: "دوپہر بخیر!" },
  greetEvening: { en: "Good evening!", roman: "Shaam bakhair!", ur: "شام بخیر!" },
  greetNight: { en: "Good night!", roman: "Shab bakhair!", ur: "شب بخیر!" },
  homeLaunchQuestion: {
    en: "What do you want to study today?",
    roman: "Aaj aap kya parhna chahte hain?",
    ur: "آج آپ کیا پڑھنا چاہتے ہیں؟",
  },
  homeStreakLine: { en: "{n}-day study streak", roman: "{n} din ka musalsal mutalaa", ur: "{n} دن کا مسلسل مطالعہ" },
  nextReasonResume: {
    en: "You answered {answered} of {total} — pick up where you left off.",
    roman: "Aap ne {total} mein se {answered} jawabat diye hain — jahan chhora tha wahin se jaari rakhen.",
    ur: "آپ نے {total} میں سے {answered} جوابات دیے ہیں۔ جہاں چھوڑا تھا وہیں سے جاری رکھیں۔",
  },
  nextReasonResumeTimed: {
    en: "You answered {answered} of {total} — about {mins} minutes left.",
    roman: "Aap ne {total} mein se {answered} jawabat diye hain — taqreeban {mins} minute baqi hain.",
    ur: "آپ نے {total} میں سے {answered} جوابات دیے ہیں۔ تقریباً {mins} منٹ باقی ہیں۔",
  },
  nextReasonDue: {
    en: "{due} flashcards are due for review now.",
    roman: "{due} flashcard abhi dohrane ke liye tayyar hain.",
    ur: "{due} فلیش کارڈ ابھی دہرائی کے لیے تیار ہیں۔",
  },
  nextReasonRevise: {
    en: "{n} questions you got wrong are waiting to be revised.",
    roman: "{n} sawalat jin ke jawab ghalat hue, dohrane ke muntazir hain.",
    ur: "{n} سوالات جن کے جوابات غلط ہوئے، دہرائی کے منتظر ہیں۔",
  },
  nextActionDrill: { en: "Practise {subject}", roman: "{subject} ki mashq karein", ur: "{subject} کی مشق کریں" },
  nextReasonWeak: {
    en: "{subject} is your weakest subject: {accuracy}% over {total} questions.",
    roman: "{subject} aap ka kamzor tareen mazmoon hai: {total} sawalat mein {accuracy}% durust.",
    ur: "{subject} آپ کا کمزور ترین مضمون ہے: {total} سوالات میں {accuracy}% درست۔",
  },
  nextReasonFreshCards: {
    en: "{fresh} new flashcards are ready for a first review.",
    roman: "{fresh} naye flashcard pehli dohraai ke liye tayyar hain.",
    ur: "{fresh} نئے فلیش کارڈ پہلی دہرائی کے لیے تیار ہیں۔",
  },
  nextReasonMockNone: {
    en: "You have not taken a mock test yet.",
    roman: "Aap ne abhi tak koi mock test nahi diya.",
    ur: "آپ نے ابھی تک کوئی موک ٹیسٹ نہیں دیا۔",
  },
  nextReasonMockStale: {
    en: "Your last mock test was {days} days ago.",
    roman: "Aap ka aakhri mock test {days} din pehle tha.",
    ur: "آپ کا آخری موک ٹیسٹ {days} دن پہلے تھا۔",
  },
  quickZamungkorDesc: {
    en: "Current Project 891 preparation, kept separate from the previous pattern",
    roman: "Maujooda Project 891 ki tayyari, pichle pattern se alag",
    ur: "موجودہ پروجیکٹ 891 کی تیاری، پچھلے پیٹرن سے الگ",
  },
  homeCardOpen: { en: "Open {title}", roman: "{title} kholein", ur: "{title} کھولیں" },
  cardSubjectsCount: { en: "{n} subject banks", roman: "{n} mazameen ke bank", ur: "{n} مضامین کے بینک" },
  cardPracticeWeak: {
    en: "Weakest: {subject} at {accuracy}%",
    roman: "Kamzor tareen: {subject}, {accuracy}%",
    ur: "کمزور ترین: {subject}، {accuracy}%",
  },
  cardPracticeFresh: {
    en: "Instant feedback after every answer",
    roman: "Har jawab ke baad fori feedback",
    ur: "ہر جواب کے بعد فوری بازخورد",
  },
  cardLastMock: {
    en: "Last mock: {correct} of {total} correct",
    roman: "Aakhri mock: {total} mein se {correct} durust",
    ur: "آخری موک: {total} میں سے {correct} درست",
  },
  cardNoMockYet: { en: "No mock taken yet", roman: "Abhi tak koi mock nahi diya", ur: "ابھی تک کوئی موک نہیں دیا" },
  cardMocksTrusted: {
    en: "Trusted mode uses reviewed questions only",
    roman: "Trusted mode mein sirf jaiza shuda sawalat hote hain",
    ur: "قابل اعتماد موڈ میں صرف جائزہ شدہ سوالات ہوتے ہیں",
  },
  cardZamCurrent: {
    en: "{n} current papers — Project 891, 60 questions each",
    roman: "{n} maujooda parchy — Project 891, har aik mein 60 sawalat",
    ur: "{n} موجودہ پرچے — پروجیکٹ 891، ہر ایک میں 60 سوالات",
  },
  cardZamPrevious: {
    en: "Previous pattern mocks kept separate",
    roman: "Pichle pattern ke mock alag rakhe gaye hain",
    ur: "پچھلے پیٹرن کے موک الگ رکھے گئے ہیں",
  },
  cardFlashDue: {
    en: "{due} due · {fresh} new",
    roman: "{due} due · {fresh} naye",
    ur: "{due} دہرائی کے لیے تیار · {fresh} نئے",
  },
  cardFlashReviewed: {
    en: "{n} card reviews so far",
    roman: "Ab tak {n} card ki dohraai ho chuki hai",
    ur: "اب تک {n} کارڈ کی دہرائی ہو چکی ہے",
  },
  cardLibrarySubjects: {
    en: "{notes} notes in {subjects} subjects",
    roman: "{subjects} mazameen mein {notes} notes",
    ur: "{subjects} مضامین میں {notes} نوٹس",
  },
  cardLibraryRecall: {
    en: "Recall first, then read",
    roman: "Pehle yaad karein, phir parhein",
    ur: "پہلے یاد کریں، پھر پڑھیں",
  },
  cardPlanRemaining: {
    en: "{n} plan tasks remaining",
    roman: "Mansoobay ke {n} kaam baqi hain",
    ur: "منصوبے کے {n} کام باقی ہیں",
  },
  cardAccuracy: {
    en: "Accuracy so far: {accuracy}%",
    roman: "Ab tak ki durustgi: {accuracy}%",
    ur: "اب تک کی درستگی: {accuracy}%",
  },
  cardTutorLibrary: {
    en: "Answers from this library only",
    roman: "Jawabat sirf is library ki bunyad par",
    ur: "جوابات صرف اس لائبریری کی بنیاد پر",
  },
  cardTutorAskBar: {
    en: "Or ask from the bar below",
    roman: "Ya neeche wali patti se poochhein",
    ur: "یا نیچے والی پٹی سے پوچھیں",
  },
  askSearchPlaceholder: { en: "Ask or search…", roman: "Poochhein ya talash karein…", ur: "پوچھیں یا تلاش کریں…" },
  askSearchLabel: {
    en: "Ask or search the library",
    roman: "Library mein poochhein ya talash karein",
    ur: "لائبریری میں پوچھیں یا تلاش کریں",
  },
  askTutorRow: { en: "Ask the tutor: {q}", roman: "Ustad se poochhein: {q}", ur: "استاد سے پوچھیں: {q}" },
  askNoResults: {
    en: "No matching notes, mocks or pages",
    roman: "Koi mutabiq note, mock ya safha nahi mila",
    ur: "کوئی مطابق نوٹ، موک یا صفحہ نہیں ملا",
  },
  askTypeNote: { en: "Note", roman: "Note", ur: "نوٹ" },
  askTypePage: { en: "Page", roman: "Safha", ur: "صفحہ" },
  askHint: {
    en: "Press / to search. Enter opens the best match.",
    roman: "Talash ke liye / dabayein. Enter behtareen natija kholta hai.",
    ur: "تلاش کے لیے / دبائیں۔ Enter بہترین نتیجہ کھولتا ہے۔",
  },
  askSubmitLabel: {
    en: "Go to best match or ask the tutor",
    roman: "Behtareen natije par jaein ya ustad se poochhein",
    ur: "بہترین نتیجے پر جائیں یا استاد سے پوچھیں",
  },
  accountMenuLabel: { en: "Language and theme menu", roman: "Zubaan aur theme ka menu", ur: "زبان اور تھیم کا مینیو" },
  themeLabel: { en: "Theme", roman: "Theme", ur: "تھیم" },
  themeSystem: { en: "System", roman: "System", ur: "سسٹم" },
  menuLocalNote: {
    en: "Progress is stored in this browser only.",
    roman: "Pesh raft sirf is browser mein mehfooz hoti hai.",
    ur: "پیش رفت صرف اس براؤزر میں محفوظ ہوتی ہے۔",
  },
  navGroupToggle: { en: "{group} section", roman: "{group} ka hissa", ur: "{group} کا حصہ" },
  navDueBadge: {
    en: "{n} flashcards due",
    roman: "{n} flashcard dohrane ke liye tayyar",
    ur: "{n} فلیش کارڈ دہرائی کے لیے تیار",
  },
  restartConfirmAction: { en: "Yes, restart", roman: "Ji haan, dobara shuru karein", ur: "جی ہاں، دوبارہ شروع کریں" },

  // ---- UI/UX4 (dashboard progress/revision, flashcard keys, notes load) ----
  // Reused, not duplicated: library empty state = noNotesMatch;
  // annotation toast = annotationSaved; due-now count = cardsDueLabel /
  // cardFlashDue / navDueBadge; plan % label = planProgressLabel.
  // Placeholders: tf() with {n} where shown; headings take no vars
  // (callers render the number/% beside them).
  dailyProgress: { en: "Today's progress", roman: "Aaj ki pesh raft", ur: "آج کی پیش رفت" },
  questionsToday: { en: "{n} questions today", roman: "Aaj {n} sawalat", ur: "آج {n} سوالات" },
  overallProgress: { en: "Overall preparation", roman: "Majmooi tayyari", ur: "مجموعی تیاری" },
  upcomingRevision: { en: "Upcoming revision", roman: "Aane wali dohraai", ur: "آنے والی دہرائی" },
  dueTomorrow: { en: "{n} due tomorrow", roman: "Kal {n} card dohrane hain", ur: "کل {n} کارڈ دہرانے ہیں" },
  dueThisWeek: { en: "{n} due in the next 7 days", roman: "Agle 7 din mein {n} card", ur: "اگلے 7 دن میں {n} کارڈ" },
  flashcardKeysHint: {
    en: "Press 1–4 to grade: Again · Hard · Good · Easy",
    roman: "Darja dene ke liye 1–4 dabayein: Dobara · Mushkil · Achha · Aasan",
    ur: "درجہ دینے کے لیے 1–4 دبائیں: دوبارہ · مشکل · اچھا · آسان",
  },
  loadingNotes: { en: "Loading notes…", roman: "Notes load ho rahe hain…", ur: "نوٹس لوڈ ہو رہے ہیں…" },
  // Library notes chunk (loadNotes) failure states. NOTE for
  // W4/coordinator: library/page.tsx should switch its loadError
  // message from bankLoadFailed/bankLoadFailedOffline (question-bank
  // wording) to these two keys — not wired here (i18n-only change).
  notesLoadFailed: {
    en: "Notes could not be loaded. Please check your connection and try again.",
    roman: "Notes load nahi ho sake. Connection check kar ke dobara koshish karein.",
    ur: "نوٹس لوڈ نہیں ہو سکے۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔",
  },
  notesLoadFailedOffline: {
    en: "You are offline and the notes are not saved on this device yet. Connect to the internet once to load them.",
    roman: "Aap offline hain aur notes abhi is device par save nahi hain. Inhein load karne ke liye aik dafa internet connect karein.",
    ur: "آپ آف لائن ہیں اور نوٹس ابھی اس ڈیوائس پر محفوظ نہیں ہیں۔ انہیں لوڈ کرنے کے لیے ایک دفعہ انٹرنیٹ سے جڑیں۔",
  },

  // ---- UI/UX5 v2 "The Arch" (W1 foundation + shell) ----
  // Reused, not duplicated: overall preparation = overallProgress,
  // short Ask label = askButton (پوچھیں), question map =
  // questionMapToggle, close = close. Glossary pins held:
  // تدریسیات، موک ٹیسٹ، مشق، جائزہ/دہرائی، نمبر، سورت، وضاحت، آپ.
  more: { en: "More", roman: "Mazeed", ur: "مزید" },
  mocksShort: { en: "Mocks", roman: "Mock", ur: "موک ٹیسٹ" },
  askTitle: { en: "Ask or search", roman: "Poochhein ya talash karein", ur: "پوچھیں یا تلاش کریں" },
  explore: { en: "Explore", roman: "Dekhein", ur: "دیکھیں" },
  overallPreparation: { en: "Overall preparation", roman: "Majmooi tayyari", ur: "مجموعی تیاری" },
  subjectMastery: { en: "Subject mastery", roman: "Mazameen mein maharat", ur: "مضامین میں مہارت" },
  revisionForecast: { en: "Revision forecast", roman: "Aane wali dohraai", ur: "آئندہ دہرائی" },
  weekPath: { en: "Your week on the path", roman: "Raste par aap ka hafta", ur: "راستے پر آپ کا ہفتہ" },
  todayWord: { en: "Today", roman: "Aaj", ur: "آج" },
  practiseWord: { en: "Practise", roman: "Mashq karein", ur: "مشق کریں" },
  dayWord: { en: "Day", roman: "Din", ur: "دن" },
  nextAction: { en: "Next action", roman: "Agla qadam", ur: "اگلا قدم" },
  sessionComplete: { en: "Session complete", roman: "Session mukammal", ur: "سیشن مکمل" },
  aboutThisPattern: {
    en: "About this pattern",
    roman: "Is pattern ke baare mein",
    ur: "اس پیٹرن کے بارے میں",
  },
  footerAbout: {
    en: "About this library",
    roman: "Is library ke baare mein",
    ur: "اس لائبریری کے بارے میں",
  },
  exitLabel: { en: "Exit", roman: "Bahir niklein", ur: "باہر نکلیں" },
  submitConfirmTitle: {
    en: "Submit this paper?",
    roman: "Yeh paper submit karein?",
    ur: "یہ پرچہ جمع کریں؟",
  },
  keepWorking: { en: "Keep working", roman: "Kaam jaari rakhein", ur: "کام جاری رکھیں" },
  bestWord: { en: "Best", roman: "Behtareen", ur: "بہترین" },
  continueRound: {
    en: "Continue · Round {n}",
    roman: "Jaari rakhein · Round {n}",
    ur: "جاری رکھیں · راؤنڈ {n}",
  },
  aboutTheseNumbers: {
    en: "About these numbers",
    roman: "In numbers ke baare mein",
    ur: "ان نمبروں کے بارے میں",
  },
};

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  /** Explicit choice; alias of setThemePref (kept for existing callers). */
  setTheme: (t: Theme) => void;
  themePref: ThemePref;
  setThemePref: (p: ThemePref) => void;
  t: (key: string) => string;
  /** Template lookup: replaces {name} tokens with the given values.
   *  Missing values become "" (never a raw "{name}" in the UI). */
  tf: (key: string, vars: Record<string, string | number>) => string;
};

const LangCtx = createContext<Ctx>({
  lang: "en",
  setLang: () => {},
  theme: "light",
  setTheme: () => {},
  themePref: "system",
  setThemePref: () => {},
  t: (k) => STRINGS[k]?.en ?? k,
  tf: (k, vars) => replaceVars(STRINGS[k]?.en ?? k, vars),
});

function replaceVars(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = vars[name];
    return v === undefined ? "" : String(v);
  });
}

/** Plain-text bidi isolation for constructed messages (chat fallback
 *  text, tooltips): wraps a Latin-script run in Unicode LRI/PDI so its
 *  punctuation cannot jump in RTL context. Harmless in LTR text. In
 *  JSX, prefer <span dir="ltr"> / dir="auto" instead. */
export function lri(text: string): string {
  return "\u2066" + text + "\u2069";
}

/** Phase 2 — API error codes → STRINGS keys. Routes return
 *  `{ error, code }`: the `error` string stays English (backward
 *  compatibility + provider diagnostics), and `code` names one of
 *  the fixed, localizable failures. Unknown/absent codes fall back
 *  to the raw `error` string, never to a guessed message. */
export const API_ERROR_KEYS: Record<string, string> = {
  same_origin: "apiErrSameOrigin",
  empty_question: "apiErrEmptyQuestion",
  question_too_long: "apiErrQuestionTooLong",
  rate_daily: "apiErrRateDaily",
  rate_minute: "apiErrRateMinute",
  question_not_found: "apiErrQuestionNotFound",
  explain_failed: "apiErrExplainFailed",
  plan_failed: "apiErrPlanFailed",
  tutor_failed: "apiErrTutorFailed",
};

/** Display text for an API error payload: the localized message for
 *  a known code, else the raw `error` string, else the caller's
 *  fallback key. Pure; takes `t` so tests can pass a stub. */
export function apiErrorText(
  body: { error?: unknown; code?: unknown },
  t: (key: string) => string,
  fallbackKey: string,
): string {
  const key = typeof body.code === "string" ? API_ERROR_KEYS[body.code] : undefined;
  if (key) return t(key);
  return typeof body.error === "string" && body.error.length > 0 ? body.error : t(fallbackKey);
}

export function useLang() {
  return useContext(LangCtx);
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [theme, setThemeState] = useState<Theme>("light");
  const [themePref, setThemePrefState] = useState<ThemePref>("system");
  const [ready, setReady] = useState(false);
  // Mirror of themePref for the media-query listener (registered once).
  // Updated synchronously wherever the pref changes (mount + setter).
  const themePrefRef = useRef<ThemePref>("system");

  useEffect(() => {
    // Stage 1 P1 Tier 2: safeRead/safeWrite never throw on blocked or
    // full storage — a SecurityError/QuotaExceededError is recorded as
    // a warning instead of crashing the effect.
    const l = safeRead("etea_lang_next") as Lang | null;
    const th = safeRead("etea_theme_next") as ThemePref | null;
    if (l === "en" || l === "roman" || l === "ur") setLangState(l);
    // Stored light/dark/system honoured as-is; absent/invalid → "system"
    // (first-visit resolved value identical to the old OS seed, except
    // it now keeps following the OS instead of freezing).
    const pref: ThemePref = th === "light" || th === "dark" || th === "system" ? th : "system";
    themePrefRef.current = pref;
    setThemePrefState(pref);
    setThemeState(
      pref === "system"
        ? window.matchMedia?.("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : pref,
    );
    setReady(true);
  }, []);

  // Follow OS theme changes only while the preference is "system".
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => {
      if (themePrefRef.current === "system") setThemeState(e.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = lang === "ur" ? "ur" : "en";
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
    document.documentElement.dataset.theme = theme;
    safeWrite("etea_lang_next", lang);
    // Write the PREF, never the resolved theme — writing the resolved
    // value would silently convert "system" into an explicit choice.
    safeWrite("etea_theme_next", themePref);
  }, [lang, theme, themePref, ready]);

  const setLang = (l: Lang) => setLangState(l);
  const setThemePref = (p: ThemePref) => {
    themePrefRef.current = p;
    setThemePrefState(p);
    setThemeState(
      p === "system"
        ? window.matchMedia?.("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : p,
    );
  };
  const setTheme = (t: Theme) => setThemePref(t);
  const t = (key: string) => STRINGS[key]?.[lang] ?? STRINGS[key]?.en ?? key;
  const tf = (key: string, vars: Record<string, string | number>) =>
    replaceVars(STRINGS[key]?.[lang] ?? STRINGS[key]?.en ?? key, vars);

  return (
    <LangCtx.Provider value={{ lang, setLang, theme, setTheme, themePref, setThemePref, t, tf }}>
      {children}
    </LangCtx.Provider>
  );
}
