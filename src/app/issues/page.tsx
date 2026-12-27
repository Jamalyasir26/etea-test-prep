// Issues inbox — the private "Report an issue" list.
// Everything here lives in localStorage only (key `etea_issues_v2`).
// Nothing was ever sent anywhere: reports are saved privately on this
// device, and this page is the only place they can be reviewed, exported
// or deleted. Legacy `etea_issues_next` entries ({qid, date} only) are
// imported on first load with the missing fields shown as "—".
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  clearIssues,
  deleteIssue,
  download,
  ISSUE_REASONS,
  loadIssues,
  type IssueReason,
  type IssueReport,
} from "@/lib/tracking";
import {
  clearTelemetry,
  loadTelemetry,
  type TelemetryEntry,
} from "@/lib/telemetry";
import { lri, useLang } from "@/lib/i18n";
import { formatStoredDate } from "@/lib/format";
import { Eyebrow } from "@/components/Arch";

// Localization Pass 1 — stored issue-reason values are stable English
// keys; only their DISPLAY labels are translated (via i18n.tsx). Same
// mapping as the QuizRunner IssueForm.
const REASON_KEY: Record<IssueReason, string> = {
  "wrong-answer": "issueReasonWrongAnswer",
  "wrong-explanation": "issueReasonWrongExplanation",
  typo: "issueReasonTypo",
  outdated: "issueReasonOutdated",
  other: "issueReasonOther",
};

function csvCell(v: string | null): string {
  const s = v ?? "";
  return `"${s.replace(/"/g, '""')}"`;
}

export default function IssuesPage() {
  const { lang, t, tf } = useLang();
  const [issues, setIssues] = useState<IssueReport[]>([]);
  const [reasonFilter, setReasonFilter] = useState<IssueReason | "all" | "__none">("all");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [msg, setMsg] = useState("");
  // Stage 1 P2 (B07) — on-device client-error telemetry (hydration
  // errors etc.), recorded with the route where they happened.
  const [telemetry, setTelemetry] = useState<TelemetryEntry[]>([]);

  function refresh() {
    setIssues(loadIssues());
    setTelemetry(loadTelemetry());
  }
  useEffect(refresh, []);

  const filtered = useMemo(
    () =>
      issues.filter(
        (i) =>
          (reasonFilter === "all" ||
            (reasonFilter === "__none" ? i.reason === null : i.reason === reasonFilter)) &&
          (subjectFilter === "" ||
            (i.subject ?? "").toLowerCase().includes(subjectFilter.toLowerCase()) ||
            i.qid.toLowerCase().includes(subjectFilter.toLowerCase())),
      ),
    [issues, reasonFilter, subjectFilter],
  );

  function exportJson() {
    download(`etea-prep-issues-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(filtered, null, 2));
    setMsg(tf("exportedJsonMsg", { n: filtered.length }));
  }

  function exportCsv() {
    const header = "date,question_id,subject,reason,proposed_correction,source";
    const rows = filtered.map((i) =>
      [
        csvCell(i.date),
        csvCell(i.qid),
        csvCell(i.subject),
        csvCell(i.reason),
        csvCell(i.proposedCorrection),
        csvCell(i.source),
      ].join(","),
    );
    download(
      `etea-prep-issues-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows].join("\n"),
      "text/csv",
    );
    setMsg(tf("exportedCsvMsg", { n: filtered.length }));
  }

  return (
    <div>
      <Eyebrow>{t("issues")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("issuesTitle")}</h1>
      <p className="muted tw:mt-2">{t("issuesIntro")}</p>
      {/* UI/UX5 v2 — quiet filter/export form in an arch card. */}
      <div className="arch-card-static tw:my-3 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <select
          className="tw:min-h-11 tw:rounded-xl"
          aria-label={t("filterReasonAria")}
          value={reasonFilter}
          onChange={(e) => setReasonFilter(e.target.value as IssueReason | "all" | "__none")}
        >
          <option value="all">{tf("allReasons", { n: issues.length })}</option>
          {ISSUE_REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {t(REASON_KEY[r.value])}
            </option>
          ))}
          <option value="__none">{t("noReason")}</option>
        </select>
        <input
          type="text"
          className="tw:min-h-11 tw:rounded-xl"
          aria-label={t("filterPlaceholder")}
          placeholder={t("filterPlaceholder")}
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          // Step 2a (P1.1) — the filter input shrinks inside the
          // viewport instead of pushing the buttons off-screen.
          style={{ flex: 1, minWidth: 0 }}
        />
        <button className="arch-btn-quiet" onClick={exportJson} disabled={filtered.length === 0}>
          {t("exportJsonLabel")}
        </button>
        <button className="arch-btn-quiet" onClick={exportCsv} disabled={filtered.length === 0}>
          {t("exportCsvLabel")}
        </button>
        <button
          className="arch-btn-quiet"
          disabled={issues.length === 0}
          onClick={() => {
            if (window.confirm(tf("deleteAllConfirm", { n: issues.length }))) {
              clearIssues();
              refresh();
              setMsg(t("allDeletedMsg"));
            }
          }}
        >
          {t("deleteAll")}
        </button>
      </div>
      {msg && (
        <p dir="auto" className="muted" role="status">
          {msg}
        </p>
      )}
      {filtered.length === 0 ? (
        <div className="arch-empty tw:my-3">
          <p>{issues.length === 0 ? t("noReports") : t("noReportsMatch")}</p>
        </div>
      ) : (
        <>
          {/* Step 2a (P1.1) — labelled, keyboard-accessible scoped
              horizontal scroll region; the caption tells narrow-screen
              readers the table scrolls. */}
          <p className="muted">{t("tableScrollHint")}</p>
          <div className="arch-card-static tw:my-3 tw:p-3">
          <div className="table-scroll" role="region" aria-label={t("issuesTableAria")} tabIndex={0}>
          <table>
          <thead>
            <tr>
              <th>{t("dateWord")}</th>
              <th>{t("questionWord")}</th>
              <th>{t("subjectWord")}</th>
              <th>{t("reasonWord")}</th>
              <th>{t("proposedCorrectionWord")}</th>
              <th>{t("sourceWord")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((i) => (
              <tr key={i.id} className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none">
                <td dir="auto">{formatStoredDate(i.date, lang)}</td>
                <td>
                  <code dir="ltr">{i.qid}</code>
                </td>
                <td dir="ltr">{i.subject ?? "—"}</td>
                <td>{i.reason ? t(REASON_KEY[i.reason]) : "—"}</td>
                {/* Step 2b — an issue filed with the explicit "no
                    suggested correction" choice shows that choice, not
                    an empty dash (the two are different: one is a
                    decision, the other is missing data). */}
                <td dir="auto">
                  {i.noSuggestedCorrection ? t("noSuggestedCorrectionLabel") : (i.proposedCorrection ?? "—")}
                </td>
                <td dir="auto">{i.source ?? "—"}</td>
                <td>
                  <button
                    className="arch-btn-quiet"
                    onClick={() => {
                      if (window.confirm(tf("deleteConfirm", { qid: lri(i.qid) }))) {
                        deleteIssue(i.id);
                        refresh();
                      }
                    }}
                  >
                    {t("deleteWord")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          </table>
          </div>
          </div>
        </>
      )}

      {/* Stage 1 P2 (B07) — client-error telemetry. Recorded on this
          device only, never sent anywhere. Hydration failures (#418 /
          #425) can only be observed in a real browser, so this list is
          where they surface, with the route attached. */}
      <div className="arch-card-static tw:my-3">
      <h2 className="arch-heading">{t("telemetryHeading")}</h2>
      <p className="muted">{t("telemetryIntro")}</p>
      <button
        className="arch-btn-quiet"
        disabled={telemetry.length === 0}
        onClick={() => {
          if (window.confirm(tf("clearTelemetryConfirm", { n: telemetry.length }))) {
            clearTelemetry();
            refresh();
            setMsg(t("telemetryClearedMsg"));
          }
        }}
      >
        {t("clearTelemetry")}
      </button>
      {telemetry.length === 0 ? (
        <div className="arch-empty tw:my-3">
          <p>{t("noTelemetry")}</p>
        </div>
      ) : (
        <>
          {/* Step 2a (P1.1) — same scroll-region pattern as the issues table. */}
          <p className="muted">{t("tableScrollHint")}</p>
          <div className="table-scroll" role="region" aria-label={t("telemetryTableAria")} tabIndex={0}>
          <table>
          <thead>
            <tr>
              <th>{t("timeUtcWord")}</th>
              <th>{t("routeWord")}</th>
              <th>{t("typeWord")}</th>
              <th>{t("messageWord")}</th>
            </tr>
          </thead>
          <tbody>
            {telemetry.map((t, i) => (
              <tr key={`${t.at}-${i}`} className="tw:transition-colors tw:hover:bg-[var(--surface2)] tw:motion-reduce:transition-none">
                <td dir="ltr">{t.at.replace("T", " ").slice(0, 19)}</td>
                <td>
                  <code dir="ltr">{t.route}</code>
                </td>
                <td dir="ltr">{t.kind}</td>
                <td dir="auto" style={{ overflowWrap: "break-word" }}>
                  {t.message}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
          </div>
        </>
      )}
      </div>
    </div>
  );
}
