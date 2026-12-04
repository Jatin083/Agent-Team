"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { AgentEvent, isFinished, TaskDetail } from "@/lib/api";
import { FADE, SPRING } from "@/lib/motion";
import Mascot, { Crew, Mood } from "./Mascot";
import { ChevronIcon, FileIcon, SpinnerIcon, XIcon } from "./Icons";

type Agent = "search" | "summarizer" | "writer" | "critic";
const NAME: Record<Agent, string> = { search: "Search", summarizer: "Summarize", writer: "Writer", critic: "Critic" };
const CREW = new Set<string>(["search", "summarizer", "writer", "critic"]);

interface Block { agent: Agent; events: AgentEvent[] }
interface Run { request: string | null; blocks: Block[] }

function tidy(msg: string) {
  return msg.length > 220 ? msg.slice(0, 217) + "…" : msg;
}

function Lane({ block, running }: { block: Block; running: boolean }) {
  const [open, setOpen] = useState(false);
  const last = block.events[block.events.length - 1].message;
  const failed = block.agent === "critic" && /MORE (SOURCES|DETAIL) NEEDED/.test(last);
  const state = running ? "running" : failed ? "failed" : "done";
  const mood: Mood = running ? "work" : failed ? "sad" : block.agent === "critic" ? "happy" : "idle";
  const has = block.events.length > 1 || last.length > 220;
  return (
    <li className={`lane ${state}`} data-agent={block.agent}>
      <span className="lane-avatar" aria-hidden>
        <Mascot agent={block.agent} mood={mood} size={34} />
        {running && <span className="lane-ring" />}
      </span>
      <div className="lane-main">
        <button className="lane-line" onClick={() => has && setOpen((o) => !o)} aria-expanded={has ? open : undefined} disabled={!has}>
          <b className="lane-name">{NAME[block.agent]}</b>
          <span className="lane-title">{tidy(last)}</span>
          {failed && <span className="lane-flag"><XIcon size={11} /> sent back</span>}
          {running && <SpinnerIcon size={14} />}
          {has && <span className={`lane-chev ${open ? "open" : ""}`} aria-hidden><ChevronIcon size={14} /></span>}
        </button>
        {has && open && (
          <div className="lane-body">
            <ul className="lane-log">{block.events.map((e) => <li key={e.id}>{e.message}</li>)}</ul>
          </div>
        )}
      </div>
    </li>
  );
}

export default function ResearchThread({
  detail,
  animateNew = false,
  onOpenReport,
}: {
  detail: TaskDetail;
  animateNew?: boolean;
  onOpenReport: (draft: number) => void;
}) {
  const reduce = useReducedMotion();
  const { task, events, iterations } = detail;
  const running = !isFinished(task.status);

  const runs: Run[] = [{ request: null, blocks: [] }];
  for (const e of events) {
    if (e.agent === "user") runs.push({ request: e.message, blocks: [] });
    else if (CREW.has(e.agent)) {
      const blocks = runs[runs.length - 1].blocks;
      const prev = blocks[blocks.length - 1];
      if (prev && prev.agent === e.agent) prev.events.push(e);
      else blocks.push({ agent: e.agent as Agent, events: [e] });
    }
  }
  const failure = task.status === "failed" ? [...events].reverse().find((e) => e.agent === "system")?.message : null;
  const last = iterations[iterations.length - 1];
  const anim = (on: boolean) =>
    on ? { initial: reduce ? { opacity: 0 } : { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: reduce ? FADE : SPRING } : {};

  return (
    <div className="thread">
      {runs.map((run, r) => {
        const final = r === runs.length - 1;
        const live = final && running;
        const outcome = final ? task.status : "completed";
        return (
          <div key={r} className="run">
            <motion.div className="turn-user" {...anim(animateNew)}>
              {run.request && <span className="turn-user-label">Follow-up</span>}
              <div className="bubble">{run.request ?? task.user_input}</div>
            </motion.div>
            <motion.div className="turn-ai" {...anim(animateNew)}>
              <div className="crew-head">
                <Crew mode="research" size={26} mood={live ? "work" : outcome === "completed" ? "happy" : outcome === "cancelled" ? undefined : "sad"} />
                <b>{run.request ? "The crew picked it up again" : "The research crew took the question"}</b>
              </div>
              <ol className="relay-list">
                {run.blocks.map((b, i) => (
                  <Lane key={`${b.agent}-${b.events[0].id}`} block={b} running={live && i === run.blocks.length - 1} />
                ))}
              </ol>
              {live && run.blocks.length === 0 && <p className="shimmer">Starting the crew…</p>}
              {!live && final && (
                <div className="answer">
                  {outcome === "completed" && <p>Your report is ready. The Critic accepted draft {last?.iteration_no}.</p>}
                  {outcome === "max_iterations" && <p>The Critic didn&apos;t accept it within the round limit. The last draft is still here, or ask for a change below.</p>}
                  {outcome === "cancelled" && <p>Stopped. Anything written so far is kept.</p>}
                  {outcome === "failed" && <p className="error">The run failed. {failure}</p>}
                  {last?.report && (
                    <div className="artifact">
                      <button className="artifact-main" onClick={() => onOpenReport(last.iteration_no)}>
                        <span className="artifact-icon" aria-hidden><FileIcon size={18} /></span>
                        <span className="artifact-text">
                          <b>{task.user_input}</b>
                          <small>
                            Report, {last.report.markdown.split(/\s+/).length} words, {last.report.sources.length} sources, draft {last.iteration_no}
                          </small>
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
