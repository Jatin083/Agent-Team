"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import Mascot, { MascotAgent, Mood } from "../Mascot";
import Relay, { Stage } from "../Relay";

/*
 * The landing page's live run: the Agent Loop plus a run log that types each handoff,
 * a per-test meter on review steps and a running clock. Loops with a pause at the end.
 */
type Step = {
  stage: Stage;
  round: number;
  rework: boolean;
  ms: number;
  who: MascotAgent;
  mood: Mood;
  text: string;
  tests?: [number, number];
  tone?: "fail" | "pass";
};

const STEPS: Step[] = [
  { stage: "planner", round: 0, rework: false, ms: 1500, who: "planner", mood: "work", text: "Split the brief into 5 steps" },
  { stage: "coder", round: 1, rework: false, ms: 1600, who: "coder", mood: "work", text: "Wrote 6 files for round 1" },
  { stage: "reviewer", round: 1, rework: false, ms: 1900, who: "reviewer", mood: "sad", text: "Empty titles get through", tests: [3, 4], tone: "fail" },
  { stage: "coder", round: 1, rework: true, ms: 1700, who: "coder", mood: "work", text: "Fixed addTodo() in round 2" },
  { stage: "reviewer", round: 2, rework: false, ms: 1700, who: "reviewer", mood: "happy", text: "All tests pass, approved", tests: [4, 4], tone: "pass" },
  { stage: "done", round: 2, rework: false, ms: 3600, who: "planner", mood: "happy", text: "Ready to open in a new tab", tone: "pass" },
];

const NAME: Record<MascotAgent, string> = { planner: "Planner", coder: "Coder", reviewer: "Reviewer" };

function Meter({ passed, total }: { passed: number; total: number }) {
  return (
    <span className="lr-meter" aria-label={`${passed} of ${total} tests passed`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < passed ? "pass" : "fail"} style={{ animationDelay: `${i * 90}ms` }} />
      ))}
      <em>{passed}/{total}</em>
    </span>
  );
}

export default function LiveRun({ task = "Build a todo app" }: { task?: string }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (reduce) {
      setI(STEPS.length - 1);
      return;
    }
    const last = i >= STEPS.length - 1;
    const id = setTimeout(() => setI(last ? 0 : i + 1), STEPS[i].ms);
    return () => clearTimeout(id);
  }, [i, reduce]);

  // A clock that restarts with each run and stops when it is ready.
  useEffect(() => {
    if (reduce) return;
    if (i === 0) setElapsed(0);
    if (STEPS[i].stage === "done") return;
    const id = setInterval(() => setElapsed((e) => e + 0.1), 100);
    return () => clearInterval(id);
  }, [i, reduce]);

  const s = STEPS[i];
  const shown = STEPS.slice(Math.max(0, i - 2), i + 1); // last three lines
  const done = s.stage === "done";

  return (
    <div className={`lr ${done ? "is-done" : "is-live"}`}>
      <div className="lr-inner">
        <div className="lr-head">
          <span className="lr-status">
            <span className="lr-dot" aria-hidden />
            {done ? "Run finished" : "Live run"}
          </span>
          <span className="lr-task">“{task}”</span>
          <span className="lr-clock">{reduce ? "14.2s" : `${elapsed.toFixed(1)}s`}</span>
        </div>

        <Relay stage={s.stage} round={s.round} rework={s.rework} size="lg" outcome="approved" />

        <ol className="lr-log" aria-live="polite">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((st) => {
              const idx = STEPS.indexOf(st);
              const current = idx === i;
              return (
                <motion.li
                  key={idx}
                  layout={!reduce}
                  className={`lr-line ${st.tone ?? ""} ${current ? "now" : ""}`}
                  data-agent={st.who}
                  initial={reduce ? false : { opacity: 0, y: 10, filter: "blur(4px)" }}
                  animate={{ opacity: current ? 1 : 0.55, y: 0, filter: "blur(0px)" }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.45 }}
                >
                  <Mascot agent={st.who} mood={current ? st.mood : st.tone === "fail" ? "sad" : "idle"} size={24} />
                  <b>{st.stage === "done" ? "Team" : NAME[st.who]}</b>
                  <span className="lr-text">{st.text}</span>
                  {st.tests && <Meter passed={st.tests[0]} total={st.tests[1]} />}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      </div>
    </div>
  );
}
