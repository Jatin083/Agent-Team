"use client";

import { useEffect, useState } from "react";
import { api, TaskDetail } from "@/lib/api";
import CodeView, { CopyButton } from "./CodeView";
import DiffView from "./DiffView";
import Segmented from "./Segmented";
import { DownloadIcon, ExternalIcon, FileIcon, MonitorIcon, PhoneIcon, RefreshIcon } from "./Icons";

type Tab = "preview" | "code" | "changes" | "run";

const FILE_ORDER = ["index.html", "app.js", "logic.js", "style.css", "logic.test.js", "README.md"];
const sortFiles = (names: string[]) =>
  [...names].sort((a, b) => {
    const ia = FILE_ORDER.indexOf(a), ib = FILE_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });

export default function Workspace({
  detail,
  round,
  setRound,
  focusFile,
}: {
  detail: TaskDetail;
  round: number | null;
  setRound: (n: number) => void;
  focusFile: { name: string; at: number } | null;
}) {
  const [tab, setTab] = useState<Tab>("preview");
  const [file, setFile] = useState<string | null>(null);
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [reloadKey, setReloadKey] = useState(0);

  const { iterations, task } = detail;
  const current = iterations.find((i) => i.iteration_no === round) ?? iterations[iterations.length - 1];
  const files = current?.files ?? {};
  const names = sortFiles(Object.keys(files));
  const activeFile = file && names.includes(file) ? file : names[0];
  const prev = current ? iterations.find((i) => i.iteration_no === current.iteration_no - 1) : undefined;
  const hasHtml = "index.html" in files;
  const url = current ? api.previewUrl(task.share_id, current.iteration_no) : "";

  // A file chip clicked in the chat opens that file here.
  useEffect(() => {
    if (focusFile) {
      setFile(focusFile.name);
      setTab("code");
    }
  }, [focusFile]);

  // Load the page (CSS and JS already inlined by the server) and show it with srcdoc.
  // The sandbox gives it an opaque origin, so it can't touch this site or its token.
  const [srcDoc, setSrcDoc] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let stop = false;
    setPreviewError(null);
    setSrcDoc(null);
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((html) => !stop && setSrcDoc(html))
      .catch((e) => !stop && setPreviewError(`Couldn't load the preview (${e.message}).`));
    return () => {
      stop = true;
    };
  }, [url, reloadKey]);

  if (!current) {
    return (
      <div className="workspace empty-ws">
        <div className="skeleton-browser" aria-hidden><i /><i /><i /></div>
        <p className="muted">The app appears here as soon as the Coder writes the first version.</p>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; badge?: string }[] = [
    { id: "preview", label: "Preview" },
    { id: "code", label: "Code", badge: String(names.length) },
    { id: "changes", label: "Changes" },
    { id: "run", label: "Run locally" },
  ];

  return (
    <div className="workspace">
      <div className="ws-bar">
        <Segmented
          id="ws"
          label="Output"
          value={tab}
          onChange={setTab}
          options={tabs.map((t) => ({
            value: t.id,
            label: (
              <>
                {t.label}
                {t.badge && <span className="seg-badge">{t.badge}</span>}
              </>
            ),
          }))}
        />
        {iterations.length > 1 && (
          <label className="mini-select">
            Round
            <select value={current.iteration_no} onChange={(e) => setRound(Number(e.target.value))}>
              {iterations.map((i) => (
                <option key={i.iteration_no} value={i.iteration_no}>
                  {i.iteration_no}
                  {i.review ? (i.review.passed ? " ✓" : " ✗") : " …"}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {tab === "preview" && (
        <div className="preview">
          <div className="browser-bar">
            <span className="dots3" aria-hidden><i /><i /><i /></span>
            <span className="url mono" title={url}>{hasHtml ? `round ${current.iteration_no} / index.html` : "no index.html"}</span>
            <button className="icon-btn ghost" onClick={() => setDevice(device === "desktop" ? "phone" : "desktop")} aria-label={device === "desktop" ? "Phone size" : "Desktop size"} title={device === "desktop" ? "Phone size" : "Desktop size"}>
              {device === "desktop" ? <PhoneIcon size={16} /> : <MonitorIcon size={16} />}
            </button>
            <button className="icon-btn ghost" onClick={() => setReloadKey((k) => k + 1)} aria-label="Reload preview" title="Reload">
              <RefreshIcon size={16} />
            </button>
            <a className="btn btn-solid btn-sm" href={url} target="_blank" rel="noopener noreferrer">
              <ExternalIcon size={14} /> Open in new tab
            </a>
          </div>
          <div className={`frame-wrap ${device}`}>
            {previewError ? (
              <p className="muted pad">{previewError}</p>
            ) : srcDoc === null ? (
              <p className="muted pad">Loading the preview…</p>
            ) : (
              // Mounted fresh for each page: updating srcdoc on a live sandboxed frame can leave it blank.
              <iframe
                key={`${reloadKey}:${url}:${srcDoc.length}`}
                srcDoc={srcDoc}
                title="App preview"
                sandbox="allow-scripts allow-forms allow-modals"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
        </div>
      )}

      {tab === "code" && (
        <div className="code-pane">
          <nav className="file-list" aria-label="Files">
            {names.map((f) => (
              <button key={f} className={f === activeFile ? "on" : ""} onClick={() => setFile(f)}>
                <FileIcon size={14} /> <span>{f}</span>
              </button>
            ))}
          </nav>
          {activeFile && <CodeView path={activeFile} code={files[activeFile]} />}
        </div>
      )}

      {tab === "changes" && (
        <div className="changes-pane">
          {prev ? (
            <DiffView before={prev.files} after={files} fromLabel={`round ${prev.iteration_no}`} toLabel={`round ${current.iteration_no}`} />
          ) : (
            <p className="muted pad">
              Round {current.iteration_no} is the first version, so there is nothing to compare yet.
              {iterations.length > 1 && " Pick a later round above to see what the Coder changed after the review."}
            </p>
          )}
        </div>
      )}

      {tab === "run" && <RunPanel taskId={task.id} url={url} />}
    </div>
  );
}

function Step({ n, title, cmd, children }: { n: number; title: string; cmd?: string; children?: React.ReactNode }) {
  return (
    <li className="run-step">
      <span className="run-n">{n}</span>
      <div>
        <b>{title}</b>
        {children}
        {cmd && (
          <div className="cmd">
            <code>{cmd}</code>
            <CopyButton text={cmd} />
          </div>
        )}
      </div>
    </li>
  );
}

function RunPanel({ taskId, url }: { taskId: number; url: string }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="run-pane">
      <div className="run-quick">
        <div>
          <b>Fastest way</b>
          <p className="muted small">Opens the app in its own browser tab. Nothing to install.</p>
        </div>
        <a className="btn btn-solid" href={url} target="_blank" rel="noopener noreferrer">
          <ExternalIcon size={15} /> Open in new tab
        </a>
      </div>
      <h3>Run it on your computer</h3>
      <ol className="run-steps">
        <Step n={1} title="Download the project">
          <p className="muted small">You get a zip with the code, PLAN.md and REVIEW.md.</p>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => api.downloadZip(taskId).catch((e) => setError(e.message))}
          >
            <DownloadIcon size={14} /> Download task-{taskId}.zip
          </button>
          {error && <p className="error">{error}</p>}
        </Step>
        <Step n={2} title="Unzip it and open a terminal in the project folder" cmd={`cd task-${taskId}/project`} />
        <Step n={3} title="Start a local server, then open http://localhost:5500" cmd="python -m http.server 5500">
          <p className="muted small">No Python? Use Node instead: <code>npx serve -l 5500</code>. You can also double-click index.html.</p>
        </Step>
        <Step n={4} title="Run the tests (needs Node.js 18+)" cmd="node --test" />
      </ol>
    </div>
  );
}
