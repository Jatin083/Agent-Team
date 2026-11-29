"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { TaskStatus } from "@/lib/api";
import { CheckIcon, CodeIcon, PlanIcon, ReviewIcon } from "./Icons";

/*
 * The Agent Loop: the team drawn as a track. A glowing packet carries the work from
 * agent to agent; when the Reviewer rejects a round, the packet rides the return arc
 * back to the Coder and the arc shows which round starts. The active agent pulses and
 * says what it is doing right now.
 */

export type Stage = "planner" | "coder" | "reviewer" | "done";

export function stageOf(status: TaskStatus): Stage {
  if (status === "queued" || status === "planning") return "planner";
  if (status === "coding") return "coder";
  if (status === "reviewing") return "reviewer";
  return "done";
}

const Y = 100; // track height; the return arc rises above it, labels sit below
const X: Record<Stage, number> = { planner: 70, coder: 230, reviewer: 390, done: 550 };
const ORDER: Stage[] = ["planner", "coder", "reviewer", "done"];
const RETURN_ARC = `M ${X.reviewer} ${Y - 26} C ${X.reviewer} ${Y - 92}, ${X.coder} ${Y - 92}, ${X.coder} ${Y - 26}`;

const NODES: { id: Stage; name: string; icon: React.ReactNode }[] = [
  { id: "planner", name: "Planner", icon: <PlanIcon size={20} /> },
  { id: "coder", name: "Coder", icon: <CodeIcon size={20} /> },
  { id: "reviewer", name: "Reviewer", icon: <ReviewIcon size={20} /> },
  { id: "done", name: "Ready", icon: <CheckIcon size={20} /> },
];

function statusText(id: Stage, stage: Stage, round: number, rework: boolean, outcome?: "approved" | "stopped") {
  const at = ORDER.indexOf(stage), me = ORDER.indexOf(id);
  const active = id === stage;
  if (id === "planner") return active ? "writing the plan" : at > me ? "plan ready" : "waiting";
  if (id === "coder") {
    if (active) return rework ? `fixing it in round ${round + 1}` : `writing round ${Math.max(round, 1)}`;
    return at > me ? `round ${round} written` : "waiting";
  }
  if (id === "reviewer") {
    if (active) return "running the tests";
    if (stage === "coder" && rework) return "sent it back";
    return at > me ? (outcome === "stopped" ? "stopped" : "approved") : "waiting";
  }
  if (active) return outcome === "stopped" ? "stopped" : round > 0 ? `ready after ${round} round${round === 1 ? "" : "s"}` : "ready";
  return "waiting";
}

export default function Relay({
  stage,
  round,
  rework,
  outcome,
  size = "md",
}: {
  stage: Stage;
  round: number;
  rework: boolean;
  outcome?: "approved" | "stopped";
  size?: "md" | "lg";
}) {
  const reduce = useReducedMotion();
  const prev = useRef<Stage>(stage);
  const [trip, setTrip] = useState<{ path: string; key: number } | null>(null);

  // Work out which way the packet travels when the stage changes.
  useEffect(() => {
    const from = prev.current;
    prev.current = stage;
    if (from === stage || reduce) return;
    const path =
      from === "reviewer" && stage === "coder"
        ? RETURN_ARC
        : `M ${X[from]} ${Y} L ${X[stage]} ${Y}`;
    setTrip({ path, key: Date.now() });
  }, [stage, reduce]);

  const reach = X[stage];
  const sentBack = rework && stage === "coder";
  const done = stage === "done";

  return (
    <div className={`loop loop-${size} ${done ? "is-done" : ""} ${outcome === "stopped" ? "is-stopped" : ""}`} role="img"
      aria-label={`${NODES.find((n) => n.id === stage)?.name}: ${statusText(stage, stage, round, rework, outcome)}`}>
      <svg viewBox="0 0 620 176" className="loop-svg" aria-hidden>
        <defs>
          <filter id={`glow-${size}`} x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* track and progress */}
        <line x1={X.planner} y1={Y} x2={X.done} y2={Y} className="loop-track" />
        <motion.line
          x1={X.planner} y1={Y} y2={Y}
          initial={false}
          animate={{ x2: reach }}
          transition={reduce ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.8 }}
          className="loop-progress"
        />

        {/* return arc: Reviewer back to Coder */}
        <path d={RETURN_ARC} className={`loop-arc ${sentBack ? "hot" : ""}`} />
        <g className={`loop-arc-label ${sentBack ? "hot" : ""}`}>
          <rect x={(X.coder + X.reviewer) / 2 - 50} y={Y - 87} width="100" height="24" rx="12" />
          <text x={(X.coder + X.reviewer) / 2} y={Y - 71} textAnchor="middle">
            {sentBack ? `round ${round + 1}` : "if a test fails"}
          </text>
        </g>

        {/* nodes */}
        {NODES.map((n) => {
          const i = ORDER.indexOf(n.id), at = ORDER.indexOf(stage);
          const state = n.id === stage ? "here" : at > i ? "passed" : "todo";
          return (
            <g key={n.id} className={`loop-node ${state}`} transform={`translate(${X[n.id]} ${Y})`}>
              {state === "here" && !done && !reduce && (
                <>
                  <circle r="26" className="loop-ping" />
                  <circle r="26" className="loop-ping loop-ping-2" />
                </>
              )}
              <circle r="26" className="loop-dot" />
              <g transform="translate(-10 -10)" className="loop-icon">
                {state === "passed" && n.id !== "done" ? <CheckIcon size={20} /> : n.icon}
              </g>
            </g>
          );
        })}

        {/* the packet carrying the work */}
        {trip && (
          <circle key={trip.key} r="7" className="loop-packet" filter={`url(#glow-${size})`}>
            <animateMotion dur={trip.path === RETURN_ARC ? "1s" : "0.75s"} fill="freeze" path={trip.path}
              keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.4 0 0.2 1" />
            <animate attributeName="opacity" values="1;1;0" keyTimes="0;0.85;1" dur={trip.path === RETURN_ARC ? "1s" : "0.75s"} fill="freeze" />
          </circle>
        )}
      </svg>

      <ol className="loop-labels">
        {NODES.map((n) => {
          const here = n.id === stage;
          return (
            <li key={n.id} className={here ? "here" : ""} style={{ left: `${(X[n.id] / 620) * 100}%`, top: `${((Y + 36) / 176) * 100}%` }}>
              <b>{n.name}</b>
              <span>
                {here && !done && <i className="loop-typing" aria-hidden><i /><i /><i /></i>}
                {statusText(n.id, stage, round, rework, outcome)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const DEMO: { stage: Stage; round: number; rework: boolean; ms: number }[] = [
  { stage: "planner", round: 0, rework: false, ms: 1300 },
  { stage: "coder", round: 1, rework: false, ms: 1400 },
  { stage: "reviewer", round: 1, rework: false, ms: 1500 },
  { stage: "coder", round: 1, rework: true, ms: 1600 },
  { stage: "reviewer", round: 2, rework: false, ms: 1400 },
  { stage: "done", round: 2, rework: false, ms: 3200 },
];

/** Plays a whole run, including one send-back. Loops with a pause when `loop` is set. */
export function RelayDemo({ loop = false, size = "lg" }: { loop?: boolean; size?: "md" | "lg" }) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return setI(DEMO.length - 1);
    const last = i >= DEMO.length - 1;
    if (last && !loop) return;
    const id = setTimeout(() => setI(last ? 0 : i + 1), DEMO[i].ms);
    return () => clearTimeout(id);
  }, [i, reduce, loop]);
  const s = DEMO[i];
  return <Relay stage={s.stage} round={s.round} rework={s.rework} size={size} outcome="approved" />;
}
