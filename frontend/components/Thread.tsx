"use client";

import { motion, useReducedMotion } from "motion/react";
import { createContext, useContext, useState } from "react";
import { api, Iteration, TaskDetail } from "@/lib/api";
import { FADE, SPRING } from "@/lib/motion";
import Mascot, { Crew, Mood } from "./Mascot";
import { ChevronIcon, CodeIcon, ExternalIcon, FileIcon, PlanIcon, ReviewIcon, SpinnerIcon, XIcon } from "./Icons";

// Messages present on first load appear at once; ones that arrive later rise in.
const AnimateNew = createContext(false);

function Appear({ className, children }: { className: string; children: React.ReactNode }) {
  const on = useContext(AnimateNew);
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={on ? (reduce ? { opacity: 0 } : { opacity: 0, y: 8 }) : false}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? FADE : SPRING}
    >
      {children}
    </motion.div>
  );
}

export function splitFeedback(text: string) {
  const [summary, checks] = text.split("\n\n--- Automatic checks ---\n");
  return { summary, checks: checks ?? "" };
}

/** Seconds between two ISO timestamps, as "12s" or "1m 5s". */
export function duration(a: string, b: string) {
  const s = Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

type StepState = "running" | "done" | "failed";
type Agent = "planner" | "coder" | "reviewer";

const AGENT: Record<Agent, { name: string; icon: React.ReactNode }> = {
  planner: { name: "Planner", icon: <PlanIcon size={15} /> },
  coder: { name: "Coder", icon: <CodeIcon size={15} /> },
  reviewer: { name: "Reviewer", icon: <ReviewIcon size={15} /> },
};

/** One agent's turn on the relay. Click it to see what that agent produced. */
function Step({
  agent,
  state,
  title,
  meta,
  children,
}: {
  agent: Agent;
  state: StepState;
  title: React.ReactNode;
  meta?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const has = !!children;
  return (
    <li className={`lane ${state}`} data-agent={agent}>
      <span className="lane-avatar" aria-hidden>
        <Mascot agent={agent} mood={moodOf(agent, state)} size={34} />
        {state === "running" && <span className="lane-ring" />}
      </span>
      <div className="lane-main">
        <button className="lane-line" onClick={() => has && setOpen((o) => !o)} aria-expanded={has ? open : undefined} disabled={!has}>
          <b className="lane-name">{AGENT[agent].name}</b>
          <span className="lane-title">{title}</span>
          {state === "failed" && <span className="lane-flag"><XIcon size={11} /> failed</span>}
          {meta && <span className="lane-meta">{meta}</span>}
          {state === "running" && <SpinnerIcon size={14} />}
          {has && <span className={`lane-chev ${open ? "open" : ""}`} aria-hidden><ChevronIcon size={14} /></span>}
        </button>
        {has && open && <div className="lane-body">{children}</div>}
      </div>
    </li>
  );
}

function moodOf(agent: Agent, state: StepState): Mood {
  if (state === "running") return "work";
  if (state === "failed") return "sad";
  return agent === "reviewer" ? "happy" : "idle";
}

/** The handoff between agents, drawn on the rail. */
function Handoff({ tone = "pass", children }: { tone?: "pass" | "fail"; children: React.ReactNode }) {
  return (
    <li className={`handoff ${tone}`}>
      <span className="handoff-mark" aria-hidden />
      <span className="handoff-text">{children}</span>
    </li>
  );
}

function planTitle(plan: string) {
  const steps = plan.split("\n").filter((l) => /^\s*\d+[.)]/.test(l)).length;
  return steps ? `wrote a ${steps}-step plan` : "wrote the plan";
}

function firstLine(text?: string) {
  if (!text) return "a test failed.";
  const t = text.replace(/^Bug:\s*/, "").split(/(?<=\.)\s/)[0];
  return t.length > 140 ? t.slice(0, 137) + "…" : t;
}

function Shimmer({ text }: { text: string }) {
  return <p className="shimmer">{text}</p>;
}

function Bubble({ text, label }: { text: string; label?: string }) {
  return (
    <Appear className="turn-user">
      {label && <span className="turn-user-label">{label}</span>}
      <div className="bubble">{text}</div>
    </Appear>
  );
}

interface Run {
  request: string | null; // follow-up text; null for the first run
  iterations: Iteration[];
  final: boolean; // last run of the task
}

export default function Thread({
  detail,
  animateNew = false,
  onOpenArtifact,
  onOpenFile,
}: {
  detail: TaskDetail;
  animateNew?: boolean;
  onOpenArtifact: (round: number) => void;
  onOpenFile: (round: number, file: string) => void;
}) {
  const { task, plan, iterations, events } = detail;
  const status = task.status;
  const running = !["completed", "max_iterations", "failed", "cancelled"].includes(status);

  // Split rounds into runs: the first task, then one run per follow-up request.
  const startsAt = new Map<number, string>();
  let pending: string | null = null;
  for (const e of events) {
    if (e.agent === "user") pending = e.message;
    const m = e.agent === "coder" && e.message.match(/^Iteration (\d+): writing code/);
    if (m && pending) {
      startsAt.set(Number(m[1]), pending);
      pending = null;
    }
  }
  const runs: Run[] = [{ request: null, iterations: [], final: false }];
  for (const it of iterations) {
    if (startsAt.has(it.iteration_no)) runs.push({ request: startsAt.get(it.iteration_no)!, iterations: [], final: false });
    runs[runs.length - 1].iterations.push(it);
  }
  if (pending && running) runs.push({ request: pending, iterations: [], final: false });
  runs[runs.length - 1].final = true;

  const summaryOf = (n: number) => {
    const ev = events.find((e) => e.agent === "coder" && e.message.startsWith(`Iteration ${n}: generated`));
    return ev ? ev.message.replace(/^Iteration \d+: generated \d+ file\(s\)\.\s*/, "") : "";
  };
  const roundTime = (n: number) => {
    const start = events.find((e) => e.message.startsWith(`Iteration ${n}: writing code`));
    const end = events.find((e) => e.agent === "reviewer" && new RegExp(`^Iteration ${n}: (ACCEPTED|CHANGES)`).test(e.message));
    return start && end ? duration(start.created_at, end.created_at) : null;
  };
  // What the Coder really changed compared with the round before (not just how many files it returned).
  const changeTitle = (it: Iteration) => {
    const prev = iterations.find((x) => x.iteration_no === it.iteration_no - 1);
    const names = Object.keys(it.files);
    if (!prev) return `wrote ${names.length} files`;
    const changed = names.filter((f) => prev.files[f] !== it.files[f]).length;
    return changed === 0 ? "made no code changes" : `changed ${changed} file${changed === 1 ? "" : "s"}`;
  };
  const failure = status === "failed" ? [...events].reverse().find((e) => e.agent === "system")?.message : null;

  return (
    <AnimateNew.Provider value={animateNew}>
      <div className="thread">
        {runs.map((run, r) => {
          const live = run.final && running;
          const last = run.iterations[run.iterations.length - 1];
          const nextRound = (iterations.length || 0) + 1;
          const waitingForCoder = live && status === "coding" && (!last || !!last.review);
          const outcome = run.final ? status : last?.review?.passed ? "completed" : "max_iterations";
          return (
            <div key={r} className="run">
              <Bubble text={run.request ?? task.user_input} label={run.request ? "Follow-up" : undefined} />

              <Appear className="turn-ai">
                <div className="crew-head">
                  <Crew
                    size={26}
                    moods={
                      live ? { planner: "work", coder: "work", reviewer: "work" }
                      : outcome === "completed" ? { planner: "happy", coder: "happy", reviewer: "happy" }
                      : outcome === "cancelled" ? undefined
                      : { planner: "sad", coder: "sad", reviewer: "sad" }
                    }
                  />
                  <b>{run.request ? "The team picked it up again" : "The team took the task"}</b>
                </div>

                <ol className="relay-list">
                  {r === 0 && (
                    <Step
                      agent="planner"
                      state={plan ? "done" : status === "failed" || status === "cancelled" ? "failed" : "running"}
                      title={plan ? planTitle(plan) : "is writing the plan"}
                    >
                      {plan && <div className="plan-text">{plan}</div>}
                    </Step>
                  )}

                  {run.iterations.map((it) => {
                    const fb = it.review ? splitFeedback(it.review.feedback) : null;
                    const files = Object.keys(it.files);
                    const t = it.review && it.review.tests_total > 0 ? `${it.review.tests_passed}/${it.review.tests_total} tests` : undefined;
                    const time = roundTime(it.iteration_no);
                    return (
                      <li key={it.iteration_no} className="round-block">
                        <span className="round-tag">Round {it.iteration_no}{time && <em>{time}</em>}</span>
                        <ol className="relay-list">
                          <Step agent="coder" state="done" title={changeTitle(it)}>
                            {summaryOf(it.iteration_no) && <p className="step-note">{summaryOf(it.iteration_no)}</p>}
                            <div className="file-chips">
                              {files.map((f) => (
                                <button key={f} className="file-chip" onClick={() => onOpenFile(it.iteration_no, f)}>
                                  <FileIcon size={12} /> {f}
                                </button>
                              ))}
                            </div>
                          </Step>
                          {it.review ? (
                            <Step agent="reviewer" state={it.review.passed ? "done" : "failed"} title={it.review.passed ? "approved it" : "found a problem"} meta={t}>
                              {fb && <p className="step-note">{fb.summary}</p>}
                              {fb?.checks && <pre className="step-pre">{fb.checks}</pre>}
                            </Step>
                          ) : live ? (
                            <Step agent="reviewer" state="running" title="is running the tests" />
                          ) : null}
                          {it.review && !it.review.passed && (it !== last || live) && (
                            <Handoff tone="fail">Sent back to the Coder: {firstLine(fb?.summary)}</Handoff>
                          )}
                        </ol>
                      </li>
                    );
                  })}

                  {waitingForCoder && (
                    <li className="round-block">
                      <span className="round-tag">Round {nextRound}</span>
                      <ol className="relay-list">
                        <Step agent="coder" state="running" title={nextRound > 1 ? "is fixing what failed" : "is writing the app"} />
                      </ol>
                    </li>
                  )}
                </ol>

                {live && (
                  <Shimmer
                    text={
                      status === "queued" || status === "planning"
                        ? "Planning…"
                        : status === "coding"
                          ? `Writing round ${nextRound > 1 && last?.review ? nextRound : Math.max(iterations.length, 1)}…`
                          : "Running the tests…"
                    }
                  />
                )}

                {!live && (
                  <div className="answer">
                    {outcome === "completed" && last && (
                      <p>
                        Your app is ready. The Reviewer approved round {last.iteration_no}
                        {last.review && last.review.tests_total > 0 ? ` with all ${last.review.tests_total} tests passing` : ""}.
                        {run.iterations.length > 1 ? " Earlier rounds were sent back and fixed." : ""}
                      </p>
                    )}
                    {outcome === "max_iterations" && <p>The Reviewer didn&apos;t approve it within the round limit. You can still open the last version, or ask for a fix below.</p>}
                    {outcome === "cancelled" && <p>Stopped. You can open what was built so far.</p>}
                    {outcome === "failed" && <p className="error">The run failed. {failure}</p>}

                    {last && (
                      <div className="artifact">
                        <button className="artifact-main" onClick={() => onOpenArtifact(last.iteration_no)}>
                          <span className="artifact-icon" aria-hidden><CodeIcon size={18} /></span>
                          <span className="artifact-text">
                            <b>{task.user_input}</b>
                            <small>
                              Web app, {Object.keys(last.files).length} files
                              {last.review && last.review.tests_total > 0 ? `, tests ${last.review.tests_passed}/${last.review.tests_total}` : ""}
                              {`, round ${last.iteration_no}`}
                            </small>
                          </span>
                        </button>
                        <a className="artifact-open" href={api.previewUrl(task.share_id, last.iteration_no)} target="_blank" rel="noopener noreferrer" title="Open in a new tab">
                          <ExternalIcon size={15} /> Open
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </Appear>
            </div>
          );
        })}
      </div>
    </AnimateNew.Provider>
  );
}
