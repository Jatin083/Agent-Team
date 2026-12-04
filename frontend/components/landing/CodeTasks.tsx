"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/*
 * The code crew's mini task list for the hero, the twin of the research card's report preview:
 * the Planner's steps appear, the Coder ticks them off, the Reviewer runs the tests, one fails in round 1,
 * the Coder fixes it and round 2 passes. Self-timed, calm, and the finished state under reduced motion.
 */

const TASKS = ["Plan the data model for todos", "Build the list and the add form", "Save todos to localStorage", "Add due dates and sorting", "Write 5 unit tests"];

// t: tick. Each tick is one beat of the run.
type Beat = { planned: number; done: number; working: number; round: number; tests?: [number, number]; note: string; tone?: "fail" | "pass" };
const BEATS: Beat[] = [
  { planned: 0, done: 0, working: -1, round: 1, note: "Planner is splitting the brief" },
  { planned: 5, done: 0, working: -1, round: 1, note: "5 steps planned" },
  { planned: 5, done: 0, working: 0, round: 1, note: "Coder is writing files" },
  { planned: 5, done: 2, working: 2, round: 1, note: "Coder is writing files" },
  { planned: 5, done: 5, working: -1, round: 1, note: "Reviewer is running the tests" },
  { planned: 5, done: 5, working: -1, round: 1, tests: [4, 5], note: "Empty titles get through. Back to the Coder", tone: "fail" },
  { planned: 5, done: 4, working: 1, round: 2, tests: [4, 5], note: "Coder is fixing addTodo()" },
  { planned: 5, done: 5, working: -1, round: 2, tests: [5, 5], note: "All tests pass. Ready to open", tone: "pass" },
];
const MS = [1300, 1100, 1200, 1300, 1300, 2000, 1500, 3200];

export default function CodeTasks() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduce) {
      setI(BEATS.length - 1);
      return;
    }
    const id = setTimeout(() => setI((n) => (n + 1) % BEATS.length), MS[i]);
    return () => clearTimeout(id);
  }, [i, reduce]);

  const b = BEATS[i];
  return (
    <div className="hc-report ct">
      <div className="hc-report-head">
        <span>plan.md</span>
        <span className="hc-count">round {b.round}</span>
      </div>
      <ul>
        {TASKS.map((t, k) => {
          const state = k >= b.planned ? "" : k === b.working ? "is-work" : k < b.done ? "is-done" : "is-todo";
          return (
            <li key={t} className={`${k < b.planned ? "in" : ""} ${state}`} style={{ transitionDelay: `${k * 70}ms` }}>
              <span className="ct-box" aria-hidden>
                <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              </span>
              <span className="hc-text">{t}</span>
            </li>
          );
        })}
      </ul>
      <div className={`ct-foot${b.tone ? ` is-${b.tone}` : ""}`}>
        <span className="ct-note">{b.note}</span>
        {b.tests && (
          <span className="ct-meter" aria-label={`${b.tests[0]} of ${b.tests[1]} tests passed`}>
            {Array.from({ length: b.tests[1] }, (_, k) => (
              <i key={k} className={k < b.tests![0] ? "pass" : "fail"} />
            ))}
            <em>{b.tests[0]}/{b.tests[1]}</em>
          </span>
        )}
      </div>
    </div>
  );
}
