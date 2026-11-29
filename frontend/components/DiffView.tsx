"use client";

import { diffLines } from "diff";
import { useMemo, useState } from "react";

type Line = { kind: "add" | "del" | "same" | "gap"; text: string; oldNo?: number; newNo?: number };

/** Line diff with unchanged stretches folded to 3 lines of context. */
function buildLines(before: string, after: string): { lines: Line[]; added: number; removed: number } {
  const out: Line[] = [];
  let o = 1, n = 1, added = 0, removed = 0;
  for (const part of diffLines(before, after)) {
    const rows = part.value.replace(/\n$/, "").split("\n");
    if (part.added) {
      for (const t of rows) out.push({ kind: "add", text: t, newNo: n++ });
      added += rows.length;
    } else if (part.removed) {
      for (const t of rows) out.push({ kind: "del", text: t, oldNo: o++ });
      removed += rows.length;
    } else {
      rows.forEach((t, i) => {
        const keep = i < 3 || i >= rows.length - 3;
        if (keep) out.push({ kind: "same", text: t, oldNo: o, newNo: n });
        else if (i === 3) out.push({ kind: "gap", text: `${rows.length - 6} unchanged lines` });
        o++;
        n++;
      });
    }
  }
  return { lines: out, added, removed };
}

export default function DiffView({
  before,
  after,
  fromLabel,
  toLabel,
}: {
  before: Record<string, string>;
  after: Record<string, string>;
  fromLabel: string;
  toLabel: string;
}) {
  const changed = useMemo(() => {
    const names = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    return names
      .filter((f) => before[f] !== after[f])
      .map((f) => ({ file: f, status: !(f in before) ? "new" : !(f in after) ? "deleted" : "changed", ...buildLines(before[f] ?? "", after[f] ?? "") }));
  }, [before, after]);
  const [openFile, setOpenFile] = useState<string | null>(null);

  if (changed.length === 0) return <p className="muted pad">No files changed between {fromLabel} and {toLabel}.</p>;

  return (
    <div className="diff">
      <p className="muted small pad-x">
        {changed.length} file{changed.length > 1 ? "s" : ""} changed from {fromLabel} to {toLabel}
      </p>
      {changed.map((c) => {
        const isOpen = openFile === null ? c === changed[0] : openFile === c.file;
        return (
          <section key={c.file} className="diff-file">
            <button className="diff-head" onClick={() => setOpenFile(isOpen ? "" : c.file)} aria-expanded={isOpen}>
              <span className="mono">{c.file}</span>
              {c.status !== "changed" && <span className="tag">{c.status}</span>}
              <span className="diff-count"><b className="plus">+{c.added}</b> <b className="minus">−{c.removed}</b></span>
            </button>
            {isOpen && (
              <div className="diff-body">
                {c.lines.map((l, i) =>
                  l.kind === "gap" ? (
                    <div key={i} className="dl gap">⋯ {l.text}</div>
                  ) : (
                    <div key={i} className={`dl ${l.kind}`}>
                      <span className="ln">{l.oldNo ?? ""}</span>
                      <span className="ln">{l.newNo ?? ""}</span>
                      <span className="sign">{l.kind === "add" ? "+" : l.kind === "del" ? "−" : " "}</span>
                      <span className="txt">{l.text || " "}</span>
                    </div>
                  ),
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
