"use client";

import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, useState } from "react";
import Mascot, { MascotAgent, Mood } from "../Mascot";

/*
 * "How it works" as a relay you scroll through. The section pins; as you scroll, a work card is handed
 * from the Planner to the Coder to the Reviewer and on to you, and the panel under the crew shows what is
 * happening at that moment: plan lines being written, code being typed, tests failing once and going back,
 * then passing, then the app opening. Scrolling back plays it in reverse.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

const STEPS = [
  { who: "Planner", title: "Your brief becomes a plan", text: "The Planner reads what you asked for and writes the steps: which files, what to check, what to test." },
  { who: "Coder", title: "The plan becomes a working app", text: "The Coder writes a small web app that opens in any browser. No build step and nothing to install." },
  { who: "Reviewer", title: "The tests decide, not the model", text: "The Reviewer checks every file and runs the unit tests. A failing test sends the code back with the reason." },
  { who: "You", title: "You open it in a new tab", text: "Once the tests pass, open the app, read the code, see what changed between rounds, or download it." },
];

const PLAN = ["Keep the rules in logic.js", "Build the page in index.html", "Save the list in the browser", "Write tests in logic.test.js"];
const CODE = [
  ["function", " addTodo(list, title) {"],
  ["  if", " (!title.trim()) throw new Error(\"Title is empty\");"],
  ["  return", " [...list, { id: nextId(list), title }];"],
  ["", "}"],
];
const TESTS = ["adds a todo", "toggles done", "rejects an empty title", "keeps the order", "saves the list"];

// where each station sits across the stage, in %
const STATIONS = [12.5, 37.5, 62.5, 87.5];

function moodFor(agentStep: number, step: number, sub: number): Mood {
  if (step === agentStep) {
    if (agentStep === 2) return sub < 0.55 ? "work" : sub < 0.62 ? "sad" : sub < 0.85 ? "work" : "happy";
    return sub > 0.85 ? "happy" : "work";
  }
  return step > agentStep ? "happy" : "idle";
}

function Panel({ step, sub }: { step: number; sub: number }) {
  if (step === 0) {
    const n = Math.min(PLAN.length, Math.floor(sub * (PLAN.length + 1)));
    return (
      <ol className="hr-plan">
        {PLAN.map((l, i) => (
          <li key={l} className={i < n ? "on" : ""}>
            <span>{i + 1}</span>
            {l}
          </li>
        ))}
      </ol>
    );
  }
  if (step === 1) {
    const chars = Math.floor(sub * 1.15 * CODE.reduce((t, [a, b]) => t + a.length + b.length, 0));
    let left = chars;
    return (
      <div className="hr-code">
        <p>logic.js</p>
        {CODE.map(([k, rest], i) => {
          const all = k + rest;
          const shown = Math.max(0, Math.min(all.length, left));
          left -= all.length;
          const kk = all.slice(0, Math.min(shown, k.length));
          const rr = all.slice(k.length, shown);
          return (
            <code key={i}>
              <b>{kk}</b>
              {rr}
              {shown > 0 && shown < all.length && <i className="hr-caret" />}
            </code>
          );
        })}
      </div>
    );
  }
  if (step === 2) {
    // round 1 fails one test (sub < 0.6), round 2 passes them all
    const round = sub < 0.6 ? 1 : 2;
    const local = round === 1 ? sub / 0.6 : (sub - 0.6) / 0.4;
    const n = Math.min(TESTS.length, Math.floor(local * (TESTS.length + 1)));
    return (
      <div className="hr-tests">
        <p className="hr-round">Round {round}</p>
        <ul>
          {TESTS.map((t, i) => {
            const bad = round === 1 && i === 2;
            const shown = i < n;
            return (
              <li key={t} className={shown ? (bad ? "bad" : "ok") : ""}>
                <span>{shown ? (bad ? "fail" : "pass") : "…"}</span>
                {t}
              </li>
            );
          })}
        </ul>
        <p className={`hr-verdict ${round === 1 ? "bad" : "ok"}`}>
          {round === 1 ? (n > 2 ? "1 failing, sent back to the Coder" : "Running the tests") : n >= TESTS.length ? "5/5 passed" : "Running the tests"}
        </p>
      </div>
    );
  }
  return (
    <div className="hr-app">
      <div className="hr-bar">
        <i />
        <i />
        <i />
        <span>Todo app · opened in a new tab</span>
      </div>
      <div className="hr-app-body">
        {["Buy milk", "Finish the DBMS assignment", "Call Riya at 6"].map((t, i) => (
          <motion.p key={t} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.12, duration: 0.35, ease: EASE }}>
            <span className={`hr-check${i === 0 ? " done" : ""}`}>{i === 0 ? "✓" : ""}</span>
            {t}
          </motion.p>
        ))}
      </div>
    </div>
  );
}

export default function HowRelay() {
  const track = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: track, offset: ["start 88px", "end end"] });
  const [pos, setPos] = useState({ step: 0, sub: 0 });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const x = Math.min(0.9999, Math.max(0, v)) * STEPS.length;
    const step = Math.floor(x);
    const sub = Math.round((x - step) * 40) / 40; // fewer re-renders
    setPos((p) => (p.step === step && p.sub === sub ? p : { step, sub }));
  });
  // the work card travels from station to station; in round 1 of the tests it goes back to the Coder
  const batonX = useTransform(
    scrollYProgress,
    [0, 0.2, 0.25, 0.45, 0.5, 0.62, 0.64, 0.66, 0.68, 0.8, 0.95, 1],
    [12.5, 12.5, 37.5, 37.5, 62.5, 62.5, 37.5, 37.5, 62.5, 62.5, 87.5, 87.5].map((v) => (reduce ? 87.5 : v)),
  );
  const left = useTransform(batonX, (v) => `${v}%`);
  const fill = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const { step, sub } = pos;
  const agents: (MascotAgent | "you")[] = ["planner", "coder", "reviewer", "you"];

  return (
    <div ref={track} className="hr-track" style={{ height: `${STEPS.length * 70 + 60}vh` }}>
      <div className="hr-pin">
        <ol className="hr-steps">
          {STEPS.map((s, i) => (
            <li key={s.who} className={i === step ? "on" : i < step ? "done" : ""}>
              <p className="hr-who">
                {String(i + 1).padStart(2, "0")} · {s.who}
              </p>
              <h3>{s.title}</h3>
              <AnimatePresence initial={false}>
                {i === step && (
                  <motion.p
                    className="hr-text"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                  >
                    {s.text}
                  </motion.p>
                )}
              </AnimatePresence>
            </li>
          ))}
        </ol>

        <div className="hr-stage">
          <div className="hr-crew">
            <div className="hr-line">
              <motion.span style={{ width: fill }} />
            </div>
            {agents.map((a, i) => (
              <div key={a} className={`hr-station${i === step ? " on" : ""}`} style={{ left: `${STATIONS[i]}%` }}>
                {a === "you" ? (
                  <span className={`hr-you${step === 3 ? " on" : ""}`} aria-hidden>
                    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="16" rx="2" />
                      <path d="M3 8h18M7 6h.01M10 6h.01" />
                    </svg>
                  </span>
                ) : (
                  <Mascot agent={a} mood={moodFor(i, step, sub)} size={60} />
                )}
                <span className="hr-name">{a === "you" ? "You" : a[0].toUpperCase() + a.slice(1)}</span>
              </div>
            ))}
            <motion.span className="hr-baton" style={{ left }} aria-hidden>
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                <path d="M4 5h8M4 8h8M4 11h5" />
              </svg>
            </motion.span>
          </div>

          <div className="hr-panel">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: EASE }}
              >
                <Panel step={step} sub={sub} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
