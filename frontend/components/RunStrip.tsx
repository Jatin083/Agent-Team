"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { isFinished, TaskDetail } from "@/lib/api";
import { SPRING_FAST } from "@/lib/motion";
import { CodeIcon, FileIcon, PencilIcon, PlanIcon, ReviewIcon, SearchIcon } from "./Icons";

const CODE_AGENTS = [
  { id: "planner", name: "Planner", icon: <PlanIcon size={13} /> },
  { id: "coder", name: "Coder", icon: <CodeIcon size={13} /> },
  { id: "reviewer", name: "Reviewer", icon: <ReviewIcon size={13} /> },
];
const RESEARCH_AGENTS = [
  { id: "search", name: "Search", icon: <SearchIcon size={13} /> },
  { id: "summarizer", name: "Summarize", icon: <FileIcon size={13} /> },
  { id: "writer", name: "Writer", icon: <PencilIcon size={13} /> },
  { id: "critic", name: "Critic", icon: <ReviewIcon size={13} /> },
];
const RESEARCH_STEP: Record<string, string> = {
  queued: "search", searching: "search", summarizing: "summarizer", writing: "writer", critiquing: "critic",
};

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Sticky glass strip over the conversation: who has the work right now, which round,
 * and how long the run has been going. The highlight slides to the working agent.
 */
export default function RunStrip({ detail }: { detail: TaskDetail }) {
  const reduce = useReducedMotion();
  const { status, created_at } = detail.task;
  const running = !isFinished(status);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  // Time since the latest run started (the task, or the newest follow-up request).
  const lastStart = [...detail.events].reverse().find((e) => e.agent === "user")?.created_at ?? created_at;
  const research = detail.task.mode === "research";
  const AGENTS = research ? RESEARCH_AGENTS : CODE_AGENTS;
  const active = research
    ? RESEARCH_STEP[status] ?? null
    : status === "queued" || status === "planning" ? "planner" : status === "coding" ? "coder" : status === "reviewing" ? "reviewer" : null;
  const order = AGENTS.map((a) => a.id);
  const at = active ? order.indexOf(active) : AGENTS.length;
  const rounds = detail.iterations.length;
  const last = detail.iterations[rounds - 1];
  const looped = research && last?.critique && !last.critique.passed;

  const label = research
    ? running
      ? active === "search"
        ? looped ? "Searching for the gaps the Critic found" : "Searching the web"
        : active === "summarizer"
          ? "Reading and summarizing sources"
          : active === "writer"
            ? `Writing draft ${rounds + 1}`
            : `Checking draft ${rounds}`
      : status === "completed"
        ? `Accepted after ${rounds} draft${rounds === 1 ? "" : "s"}`
        : status === "cancelled" ? "Stopped" : status === "failed" ? "Run failed" : `Not accepted after ${rounds} drafts`
    : running
    ? active === "planner"
      ? "Planning the build"
      : active === "coder"
        ? last?.review && !last.review.passed
          ? `Fixing round ${rounds} in round ${rounds + 1}`
          : `Writing round ${Math.max(rounds, 1)}`
        : `Testing round ${rounds}`
    : status === "completed"
      ? `Approved after ${rounds} round${rounds === 1 ? "" : "s"}`
      : status === "cancelled"
        ? "Stopped"
        : status === "failed"
          ? "Run failed"
          : `Not approved after ${rounds} rounds`;

  return (
    <div className={`runstrip ${running ? "is-live" : `is-${status}`}`} role="status" aria-live="polite">
      <ol className="runstrip-agents" aria-hidden>
        {AGENTS.map((a, i) => (
          <li key={a.id} data-agent={a.id} className={i < at ? "passed" : i === at ? "here" : ""}>
            {i === at && (
              <motion.span layoutId="runstrip-pill" className="runstrip-pill" transition={reduce ? { duration: 0 } : SPRING_FAST} />
            )}
            <span className="runstrip-icon">{a.icon}</span>
            <span className="runstrip-name">{a.name}</span>
          </li>
        ))}
      </ol>
      <span className="runstrip-label">{label}</span>
      {running && <span className="runstrip-clock">{clock(now - new Date(lastStart).getTime())}</span>}
    </div>
  );
}
