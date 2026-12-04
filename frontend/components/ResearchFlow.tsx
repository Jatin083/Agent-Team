"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import Mascot, { MascotAgent } from "./Mascot";

/**
 * The research crew as a LangGraph-style workflow:
 *   Query -> Search -> Summarize -> Write -> Critic -> Report
 * with the Critic's two loop-backs (to Search for missing topics, to Summarize for missing detail).
 * A highlight walks the graph, including one trip round the loop, so the flow reads at a glance.
 */

const W = 128;
const H = 56;
const Y = 70;
const NODES: { id: string; label: string; sub: string; x: number; agent?: MascotAgent }[] = [
  { id: "query", label: "Query", sub: "your question", x: 12 },
  { id: "search", label: "Search", sub: "sub-questions, web", x: 172, agent: "search" },
  { id: "summarizer", label: "Summarize", sub: "notes, drop weak", x: 332, agent: "summarizer" },
  { id: "writer", label: "Write", sub: "cited Markdown", x: 492, agent: "writer" },
  { id: "critic", label: "Critic", sub: "coverage, citations", x: 652, agent: "critic" },
  { id: "report", label: "Report", sub: "sources list, .md", x: 812 },
];

// The order the highlight walks: a first pass that fails, the loop back to Search, then acceptance.
const WALK = ["query", "search", "summarizer", "writer", "critic", "loop-search", "search", "summarizer", "writer", "critic", "report"];

const cx = (id: string) => {
  const n = NODES.find((n) => n.id === id)!;
  return n.x + W / 2;
};

export default function ResearchFlow({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setStep((s) => (s + 1) % WALK.length), 1100);
    return () => clearInterval(id);
  }, [reduce]);

  const at = reduce ? "" : WALK[step];
  const loopSearch = at === "loop-search";
  const firstPass = step < 5;

  return (
    <figure className={`rflow ${compact ? "is-compact" : ""} ${className}`} aria-label="Workflow: Query, Search, Summarize, Write, Critic, then Report. The Critic can send the work back to Search or Summarize.">
      <svg viewBox="0 0 952 232" role="img" aria-hidden>
        <defs>
          <marker id="rf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
          </marker>
        </defs>

        {/* forward edges */}
        {NODES.slice(0, -1).map((n, i) => {
          const next = NODES[i + 1];
          const lit = at === next.id || (at === "report" && next.id === "report");
          return (
            <line key={n.id} className={`rf-edge ${lit ? "is-lit" : ""}`} x1={n.x + W} y1={Y + H / 2} x2={next.x - 4} y2={Y + H / 2} markerEnd="url(#rf-arrow)" />
          );
        })}
        <text className="rf-edge-label" x={cx("critic") + 80} y={Y + H / 2 - 10} textAnchor="middle">accept</text>

        {/* loop-backs from the Critic */}
        <path className={`rf-loop ${loopSearch ? "is-lit" : ""}`} d={`M${cx("critic")} ${Y + H} C${cx("critic")} 214, ${cx("search")} 214, ${cx("search")} ${Y + H + 4}`} markerEnd="url(#rf-arrow)" />
        <text className="rf-loop-label" x={(cx("critic") + cx("search")) / 2} y={222} textAnchor="middle">missing topics: search again</text>
        <path className="rf-loop rf-loop-2" d={`M${cx("critic") - 22} ${Y + H} C${cx("critic") - 22} 168, ${cx("summarizer") + 22} 168, ${cx("summarizer") + 22} ${Y + H + 4}`} markerEnd="url(#rf-arrow)" />
        <text className="rf-loop-label" x={(cx("critic") + cx("summarizer")) / 2} y={162} textAnchor="middle">weak citations: summarize again</text>

        {NODES.map((n) => {
          const lit = at === n.id;
          return (
            <g key={n.id} className={`rf-node ${lit ? "is-lit" : ""} ${n.agent ? "" : "is-io"}`} data-agent={n.agent} transform={`translate(${n.x} ${Y})`}>
              <rect width={W} height={H} rx="14" />
              {n.agent && (
                <foreignObject x="8" y="10" width="36" height="36">
                  <Mascot agent={n.agent} size={36} mood={lit ? (n.id === "critic" && firstPass ? "sad" : "work") : at === "report" ? "happy" : "idle"} />
                </foreignObject>
              )}
              <text className="rf-label" x={n.agent ? 50 : W / 2} y={26} textAnchor={n.agent ? "start" : "middle"}>{n.label}</text>
              {!compact && <text className="rf-sub" x={n.agent ? 50 : W / 2} y={42} textAnchor={n.agent ? "start" : "middle"}>{n.sub}</text>}
            </g>
          );
        })}
        <text className="rf-caption" x="12" y="30">LangGraph · max MAX_ITER rounds</text>
      </svg>
    </figure>
  );
}
