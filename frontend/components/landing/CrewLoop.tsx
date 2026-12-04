"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import Mascot, { MascotAgent, Mood } from "../Mascot";

/*
 * The research graph drawn with the same crew as the hero: Search, Summarize, Writer and Critic on a relay
 * line, with the Critic's two ways back under them. Weak citations send the work back to Summarize;
 * missing topics send it back to Search. The run below takes both loops once, then the Critic accepts.
 */

const CREW: { id: MascotAgent; name: string; color: string }[] = [
  { id: "search", name: "Search", color: "var(--a-planner)" },
  { id: "summarizer", name: "Summarize", color: "var(--a-coder)" },
  { id: "writer", name: "Writer", color: "var(--a-writer)" },
  { id: "critic", name: "Critic", color: "var(--a-reviewer)" },
];

type Loop = "search" | "summarize";
type Step = { at: number; draft: number; ms: number; text: string; tone?: "fail" | "pass"; back?: Loop; loop?: Loop; done?: boolean };

const STEPS: Step[] = [
  { at: 0, draft: 1, ms: 1600, text: "Splits the question into sub-questions and reads the pages" },
  { at: 1, draft: 1, ms: 1500, text: "Keeps the useful sources, drops weak and duplicate ones" },
  { at: 2, draft: 1, ms: 1500, text: "Writes draft 1 with inline citations [n]" },
  { at: 3, draft: 1, ms: 2000, text: "Weak citations: claims need more detail. Back to Summarize", tone: "fail", loop: "summarize" },
  { at: 1, draft: 2, ms: 1500, text: "Reads the sources again with the Critic's feedback", back: "summarize" },
  { at: 2, draft: 2, ms: 1400, text: "Writes draft 2 from the richer notes" },
  { at: 3, draft: 2, ms: 2000, text: "Missing topics: costs are not covered. Back to Search", tone: "fail", loop: "search" },
  { at: 0, draft: 3, ms: 1500, text: "Searches only the gaps the Critic named", back: "search" },
  { at: 1, draft: 3, ms: 1300, text: "Adds notes from the new sources" },
  { at: 2, draft: 3, ms: 1400, text: "Writes draft 3" },
  { at: 3, draft: 3, ms: 1700, text: "Every part covered, every claim cited. Accepted", tone: "pass" },
  { at: 3, draft: 3, ms: 2800, text: "Report ready", tone: "pass", done: true },
];

const STATION = (i: number) => 12.5 + i * 25; // % across the track

export default function CrewLoop() {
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
  const hot: Loop | undefined = s.loop ?? s.back;
  const mood = (k: number): Mood => {
    if (s.done) return "happy";
    if (k === s.at) return s.tone === "fail" ? "sad" : s.tone === "pass" ? "happy" : "work";
    return "idle";
  };

  return (
    <div className={`hc cl${s.done ? " is-done" : ""}`}>
      <div className="hc-head">
        <span className="hc-status">
          <i className="hc-dot" />
          {s.done ? "Done" : "LangGraph run"}
        </span>
        <span className="hc-q">Query, Search, Summarize, Write, Critic, Report</span>
        <span className="hc-draft">draft {s.draft}</span>
      </div>

      <div className="hc-track cl-track">
        <div className="hc-line">
          <motion.span
            initial={false}
            animate={{ width: `${s.done ? 100 : STATION(s.at)}%` }}
            transition={{ type: "spring", bounce: 0, duration: 0.7 }}
          />
        </div>
        <svg className="cl-loops" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden>
          <path className={hot === "summarize" ? "on" : ""} d="M87.5 2 C87.5 26, 37.5 26, 37.5 2" vectorEffect="non-scaling-stroke" />
          <path className={hot === "search" ? "on" : ""} d="M87.5 2 C87.5 56, 12.5 56, 12.5 2" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className={`cl-tag cl-tag-sum${hot === "summarize" ? " on" : ""}`}>weak citations: summarize again</span>
        <span className={`cl-tag cl-tag-search${hot === "search" ? " on" : ""}`}>missing topics: search again</span>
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
          animate={{ left: `${STATION(s.at)}%`, y: s.back === "search" ? 40 : s.back === "summarize" ? 20 : 0, opacity: s.done ? 0 : 1 }}
          transition={{ type: "spring", bounce: 0, duration: s.back ? 0.9 : 0.6 }}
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
    </div>
  );
}
