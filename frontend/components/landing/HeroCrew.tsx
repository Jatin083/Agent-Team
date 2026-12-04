"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import Mascot, { MascotAgent, Mood } from "../Mascot";

/*
 * The hero's live run: the research crew stands on a relay line, large enough to read their moods.
 * A baton (the work) glides from agent to agent; the agent holding it steps forward and works,
 * the Critic sends draft 1 back to Search once, then accepts draft 2 and the whole crew hops.
 * Motion is calm and critically damped (no overshoot); only the final hop has a little spring.
 */

const CREW: { id: MascotAgent; name: string; color: string }[] = [
  { id: "search", name: "Search", color: "var(--a-planner)" },
  { id: "summarizer", name: "Summarize", color: "var(--a-coder)" },
  { id: "writer", name: "Writer", color: "var(--a-writer)" },
  { id: "critic", name: "Critic", color: "var(--a-reviewer)" },
];

type Step = { at: number; draft: number; ms: number; text: string; tone?: "fail" | "pass"; sources: number; lines: number; done?: boolean };

const STEPS: Step[] = [
  { at: 0, draft: 1, ms: 1700, text: "Split into 4 sub-questions, reading 7 pages", sources: 7, lines: 0 },
  { at: 1, draft: 1, ms: 1600, text: "Kept 6 sources, dropped a weak one", sources: 6, lines: 0 },
  { at: 2, draft: 1, ms: 1700, text: "Draft 1 with 9 citations", sources: 6, lines: 3 },
  { at: 3, draft: 1, ms: 2000, text: "Costs are missing. Back to Search", tone: "fail", sources: 6, lines: 3 },
  { at: 0, draft: 2, ms: 1500, text: "Searching again: cost per kWh", sources: 8, lines: 3 },
  { at: 1, draft: 2, ms: 1400, text: "Two new notes on cost", sources: 8, lines: 3 },
  { at: 2, draft: 2, ms: 1600, text: "Draft 2 with 12 citations", sources: 8, lines: 5 },
  { at: 3, draft: 2, ms: 1700, text: "Every claim cited. Accepted", tone: "pass", sources: 8, lines: 5 },
  { at: 3, draft: 2, ms: 3200, text: "Report ready · 8 sources · .md", tone: "pass", sources: 8, lines: 5, done: true },
];

const REPORT = [
  "Solid-state cells swap the liquid electrolyte for a solid one",
  "Energy density could rise by roughly 40 to 80 percent",
  "Dendrites still crack ceramic separators under fast charge",
  "Cost per kWh stays several times higher than lithium-ion",
  "Pilot lines target first cars late in the decade",
];
const CITES = [[1], [2, 3], [4], [5, 7], [6, 8]];

const STATION = (i: number) => 12.5 + i * 25; // % across the track

export default function HeroCrew() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduce) {
      setI(STEPS.length - 1);
      return;
    }
    const id = setTimeout(() => setI((n) => (n + 1) % STEPS.length), STEPS[i].ms);
    return () => clearTimeout(id);
  }, [i, reduce]);

  const s = STEPS[i];
  const looping = i === 4; // the baton is travelling back from the Critic to Search
  const mood = (k: number): Mood => {
    if (s.done) return "happy";
    if (k === s.at) return s.tone === "fail" ? "sad" : s.tone === "pass" ? "happy" : "work";
    return "idle";
  };
  const progress = s.done ? 100 : STATION(s.at);

  return (
    <div className={`hc${s.done ? " is-done" : ""}`}>
      <div className="hc-head">
        <span className="hc-status">
          <i className="hc-dot" />
          {s.done ? "Done" : "Researching"}
        </span>
        <span className="hc-q">Solid-state batteries: are they worth the hype?</span>
        <span className="hc-draft">draft {s.draft}</span>
      </div>

      <div className="hc-track">
        <div className="hc-line">
          <motion.span
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={{ type: "spring", bounce: 0, duration: 0.7 }}
          />
        </div>
        <svg className={`hc-loop${looping || s.tone === "fail" ? " on" : ""}`} viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden>
          <path d="M87.5 2 C87.5 18, 12.5 18, 12.5 2" vectorEffect="non-scaling-stroke" />
        </svg>
        {CREW.map((a, k) => (
          <div
            key={a.id}
            className={`hc-station${k === s.at && !s.done ? " on" : ""}`}
            style={{ left: `${STATION(k)}%`, ["--agent" as string]: a.color }}
          >
            <span className="hc-halo" />
            <Mascot agent={a.id} mood={mood(k)} size={64} />
            <span className="hc-name">{a.name}</span>
          </div>
        ))}
        <motion.span
          className="hc-baton"
          initial={false}
          animate={{ left: `${STATION(s.at)}%`, y: looping ? 14 : 0, opacity: s.done ? 0 : 1 }}
          transition={{ type: "spring", bounce: 0, duration: looping ? 0.9 : 0.6 }}
          aria-hidden
        >
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M4 5h8M4 8h8M4 11h5" />
          </svg>
        </motion.span>
      </div>

      <div className="hc-say" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={i}
            className={s.tone ? `is-${s.tone}` : ""}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            style={{ ["--agent" as string]: CREW[s.at].color }}
          >
            <b>{CREW[s.at].name}</b> {s.text}
          </motion.p>
        </AnimatePresence>
      </div>

      <div className="hc-report">
        <div className="hc-report-head">
          <span>report.md</span>
          <span className="hc-count">{s.sources} sources</span>
        </div>
        <ul>
          {REPORT.map((t, k) => (
            <li key={t} className={k < s.lines ? "in" : ""} style={{ transitionDelay: `${(k % 3) * 90}ms` }}>
              <span className="hc-text">{t}</span>
              {CITES[k].map((c) => (
                <sup key={c}>[{c}]</sup>
              ))}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
