"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { downloadText, reportMarkdown, slug, Source, TaskDetail } from "@/lib/api";
import Segmented from "./Segmented";
import { CheckIcon, CopyIcon, DownloadIcon, ExternalIcon } from "./Icons";

type Tab = "report" | "sources" | "notes";

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** Turns "[2]" and "[1, 3]" into links to the sources list below the report. */
function linkCitations(md: string) {
  return md.replace(/\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g, (_, nums: string) =>
    nums.split(/\s*,\s*/).map((n) => `[[${n}]](#src-${n})`).join(""),
  );
}

export default function ReportView({
  detail,
  round,
  setRound,
}: {
  detail: TaskDetail;
  round: number | null;
  setRound: (n: number) => void;
}) {
  const [tab, setTab] = useState<Tab>("report");
  const [copied, setCopied] = useState(false);
  const withReport = detail.iterations.filter((i) => i.report);
  const current = withReport.find((i) => i.iteration_no === round) ?? withReport[withReport.length - 1];
  const sources: Source[] = detail.sources ?? [];

  if (!current?.report) {
    return (
      <div className="workspace empty-ws">
        <div className="skeleton-doc" aria-hidden><i /><i /><i /><i /></div>
        <p className="muted">The report appears here as soon as the Writer finishes the first draft.</p>
        {sources.length > 0 && <p className="muted small">{sources.length} sources found so far.</p>}
      </div>
    );
  }
  const report = current.report;
  const full = reportMarkdown(report);
  const name = `${slug(detail.task.user_input)}.md`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="workspace">
      <div className="ws-bar">
        <Segmented
          id="rv"
          label="Output"
          value={tab}
          onChange={setTab}
          options={[
            { value: "report", label: "Report" },
            { value: "sources", label: <>Sources<span className="seg-badge">{report.sources.length}</span></> },
            { value: "notes", label: <>All found<span className="seg-badge">{sources.length}</span></> },
          ]}
        />
        {withReport.length > 1 && (
          <label className="mini-select">
            Draft
            <select value={current.iteration_no} onChange={(e) => setRound(Number(e.target.value))}>
              {withReport.map((i) => (
                <option key={i.iteration_no} value={i.iteration_no}>
                  {i.iteration_no}
                  {i.critique ? (i.critique.passed ? " ✓" : " ✗") : " …"}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="rv-actions">
          <button className="btn btn-outline btn-sm" onClick={copy} title="Copy the report as Markdown">
            {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />} {copied ? "Copied" : "Copy"}
          </button>
          <button className="btn btn-solid btn-sm" onClick={() => downloadText(name, full)} title={`Download ${name}`}>
            <DownloadIcon size={14} /> .md
          </button>
        </div>
      </div>

      {tab === "report" && (
        <div className="report-scroll">
          <article className="report-md">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                a: ({ href, children }) =>
                  href?.startsWith("#src-") ? (
                    <a href={href} className="cite" onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}>{children}</a>
                  ) : (
                    <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
                  ),
              }}
            >
              {linkCitations(report.markdown)}
            </ReactMarkdown>
            <h2>Sources</h2>
            <ol className="src-list">
              {report.sources.map((s) => (
                <li key={s.ref} id={`src-${s.ref}`} value={s.ref}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title || s.url}</a>
                  <small>{host(s.url)}</small>
                </li>
              ))}
            </ol>
          </article>
        </div>
      )}

      {tab === "sources" && (
        <div className="report-scroll">
          <ol className="src-cards">
            {report.sources.map((s) => {
              const full = sources.find((x) => x.n === s.n);
              return (
                <li key={s.ref} className="src-card">
                  <span className="src-ref">{s.ref}</span>
                  <div>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="src-title">
                      {s.title || s.url} <ExternalIcon size={12} />
                    </a>
                    <small className="muted">{host(s.url)}{full?.query ? ` · found by “${full.query}”` : ""}</small>
                    {full?.summary && <p>{full.summary}</p>}
                    {full && full.key_points.length > 0 && (
                      <ul>{full.key_points.map((k, i) => <li key={i}>{k}</li>)}</ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {tab === "notes" && (
        <div className="report-scroll">
          <p className="muted small pad-x">Every source the Search agent found. The Summarizer drops weak, off-topic and duplicate ones.</p>
          <ol className="src-cards">
            {sources.map((s) => (
              <li key={s.n} className={`src-card ${s.kept === false ? "is-dropped" : ""}`}>
                <span className="src-ref">{s.n}</span>
                <div>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="src-title">
                    {s.title || s.url} <ExternalIcon size={12} />
                  </a>
                  <small className="muted">
                    {host(s.url)} · round {s.round_no} ·{" "}
                    {s.kept === null ? "not read yet" : s.kept ? "kept" : `dropped: ${s.reason || "weak"}`}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
