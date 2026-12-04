"use client";

import { motion, MotionValue, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import Mascot from "../Mascot";

/*
 * Features of both crews (research first, then code) as rounded cards that open like cuberto.com's "What we do" list, each with a small mascot
 * scene on the right that acts the feature out.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

type Feature = { title: string; text: string; file: string; facts: string[]; Scene: () => React.ReactElement };

/* ---------- scenes ---------- */

function PlanScene() {
  const steps = ["Rules in logic.js", "Page in index.html", "Save to the browser", "Tests in logic.test.js"];
  return (
    <div className="fr-scene">
      <Mascot agent="planner" mood="work" size={64} />
      <ol className="fr-paper">
        {steps.map((s, i) => (
          <motion.li key={s} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.35, duration: 0.4, ease: EASE }}>
            <span className="fr-num">{i + 1}</span>
            {s}
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

function CodeScene() {
  const lines = [
    ["function", " addTodo(list, title) {"],
    ["  if", " (!title.trim()) throw new Error(…);"],
    ["  return", " [...list, { title }];"],
    ["", "}"],
  ];
  return (
    <div className="fr-scene">
      <Mascot agent="coder" mood="work" size={64} />
      <div className="fr-code">
        <p className="fr-file">logic.js</p>
        {lines.map(([k, rest], i) => (
          <motion.code key={i} initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ delay: 0.2 + i * 0.45, duration: 0.45, ease: "linear" }}>
            <b>{k}</b>
            {rest}
          </motion.code>
        ))}
      </div>
    </div>
  );
}

function TestScene() {
  // round 1: one test fails and goes back; round 2: all pass
  const [round, setRound] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => setRound(2), 2600);
    return () => clearTimeout(t);
  }, []);
  const tests = ["adds a todo", "toggles done", "rejects an empty title", "keeps the order", "saves the list"];
  return (
    <div className="fr-scene">
      <Mascot agent="reviewer" mood={round === 1 ? "work" : "happy"} size={64} />
      <ul className="fr-tests">
        {tests.map((t, i) => {
          const bad = round === 1 && i === 2;
          return (
            <motion.li key={t + round} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 + i * 0.22 }} className={bad ? "bad" : "ok"}>
              <span>{bad ? "fail" : "pass"}</span>
              {t}
            </motion.li>
          );
        })}
        <li className="fr-round">{round === 1 ? "Round 1: sent back to the Coder" : "Round 2: 5/5 passed"}</li>
      </ul>
    </div>
  );
}

function PreviewScene() {
  return (
    <div className="fr-scene">
      <div className="fr-window">
        <div className="fr-bar"><i /><i /><i /><span>localhost · habit tracker</span></div>
        <motion.div className="fr-app" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5, ease: EASE }}>
          <p className="fr-app-title">My habits</p>
          {["Read 20 pages", "Walk 6,000 steps", "Drink water"].map((h, i) => (
            <motion.p key={h} className="fr-habit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 + i * 0.25 }}>
              <motion.span className="fr-box" initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ delay: 1.2 + i * 0.3, type: "spring", stiffness: 500, damping: 18 }}>
                {i < 2 ? "✓" : ""}
              </motion.span>
              {h}
              <span className="fr-streak">{[12, 5, 0][i]} day streak</span>
            </motion.p>
          ))}
        </motion.div>
      </div>
      <motion.div className="fr-peek" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.6, type: "spring", stiffness: 300, damping: 18 }}>
        <Mascot agent="reviewer" mood="happy" size={48} />
      </motion.div>
    </div>
  );
}

function AskScene() {
  return (
    <div className="fr-scene fr-ask">
      <motion.p className="fr-bubble" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.4, ease: EASE }}>
        add a dark mode
      </motion.p>
      <motion.div className="fr-crew" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
        <Mascot agent="planner" mood="idle" size={48} />
        <Mascot agent="coder" mood="work" size={56} />
        <Mascot agent="reviewer" mood="idle" size={48} />
      </motion.div>
      <motion.p className="fr-note" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }}>
        Round 3 starts from the last version. The earlier changes stay.
      </motion.p>
    </div>
  );
}

function SearchScene() {
  const qs: [string, number][] = [["heat pump vs gas boiler cost", 4], ["heat pump cold climate", 3], ["heat pump grants 2026", 2]];
  return (
    <div className="fr-scene">
      <Mascot agent="search" mood="work" size={64} />
      <ol className="fr-paper">
        {qs.map(([q, n], i) => (
          <motion.li key={q} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.4, duration: 0.4, ease: EASE }}>
            <span className="fr-num">{i + 1}</span>
            <span style={{ flex: 1 }}>{q}</span>
            <motion.b initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55 + i * 0.4 }} className="fr-count">{n} sources</motion.b>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

function NotesScene() {
  const rows: [string, boolean][] = [["[1] Energy agency field study", true], ["[2] Cold-climate trial", true], ["[3] Duplicate of [1]", false], ["[4] Cookie banner, no text", false]];
  return (
    <div className="fr-scene">
      <Mascot agent="summarizer" mood="work" size={64} />
      <ol className="fr-paper">
        {rows.map(([r, keep], i) => (
          <motion.li key={r} initial={{ opacity: 0, x: -8 }} animate={{ opacity: keep ? 1 : 0.5, x: 0 }} transition={{ delay: 0.25 + i * 0.35, duration: 0.4, ease: EASE }}>
            <span className={`fr-tag ${keep ? "keep" : "drop"}`}>{keep ? "kept" : "drop"}</span>
            <span style={{ textDecoration: keep ? "none" : "line-through" }}>{r}</span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

function ReportScene() {
  return (
    <div className="fr-scene">
      <Mascot agent="writer" mood="work" size={56} />
      <div className="fr-paper fr-report">
        <motion.b initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>Heat pumps vs gas boilers</motion.b>
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.4, ease: EASE }}>
          Running costs fall by about a third in mild climates <sup>[1]</sup><sup>[2]</sup>.
        </motion.p>
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.4, ease: EASE }}>
          Savings shrink below -10°C <sup>[2]</sup>.
        </motion.p>
      </div>
      <motion.div className="fr-peek" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.6, type: "spring", stiffness: 300, damping: 22 }}>
        <Mascot agent="critic" mood="happy" size={48} />
      </motion.div>
    </div>
  );
}

const FEATURES: Feature[] = [
  { title: "Your question becomes searches", text: "Search splits the question into focused sub-questions, searches the web and reads each page. Every URL is kept.", file: "search", facts: ["Search", "DuckDuckGo or Tavily"], Scene: SearchScene },
  { title: "Only the strong sources stay", text: "Summarize writes notes for each source and drops thin, off-topic or duplicate pages, with the reason.", file: "notes", facts: ["Summarize", "drops weak sources"], Scene: NotesScene },
  { title: "A report where every claim is cited", text: "The Writer drafts Markdown with inline citations. The Critic sends it back to Search or Summarize until it holds up. Export it as .md.", file: "report.md", facts: ["Writer + Critic", "clickable [n]"], Scene: ReportScene },
  { title: "Code mode: a plan before any code", text: "The Planner turns your one-line brief into steps: which files, what to check, what to test.", file: "plan.md", facts: ["Planner", "4 steps"], Scene: PlanScene },
  { title: "Code mode: code that opens anywhere", text: "The Coder writes a small web app with no build step. It runs in any browser.", file: "logic.js", facts: ["Coder", "no build step"], Scene: CodeScene },
  { title: "Code mode: tests decide, not the model", text: "The Reviewer checks every file and runs the unit tests. A failing test sends the code back with the reason.", file: "test report", facts: ["Reviewer", "node --test"], Scene: TestScene },
  { title: "Live preview next to the chat", text: "The app runs in a sandbox beside the conversation. One click opens it in its own tab.", file: "localhost · preview", facts: ["sandboxed", "opens in a new tab"], Scene: PreviewScene },
  { title: "Ask for more, keep what works", text: "Type a change and the crew goes another round, from the last report or the last version of the app.", file: "follow-up", facts: ["full context", "next round"], Scene: AskScene },
];

/*
 * Pinned and scroll-driven, measured from cuberto.com's "What we do" list.
 * The whole section is one block of fixed length (the page never grows while you scroll). Inside it the
 * card list moves up with your scroll, and every card's openness follows its own position on screen:
 * it starts opening when its top reaches 85% of the frame and is fully open at 45%. The colour leads,
 * the height eases in behind it, and scrolling back reverses it exactly.
 */

const CLOSED = 136; // px, a collapsed card: title and number only
const OPEN = 420; // px, an open card
const GAP = 12;

// Colour stops per theme: waiting (muted) and open (strong), with the text on each
const STOPS: Record<string, { off: string; on: string; offInk: string; onInk: string }> = {
  studio: { off: "#ebe7f2", on: "#1e1229", offInk: "#1e1229", onInk: "#f2eff8" },
  blueprint: { off: "#e2e8f1", on: "#0c1e3a", offInk: "#0c1e3a", onInk: "#ffffff" },
  night: { off: "#211c29", on: "#ece8f3", offInk: "#ece8f3", onInk: "#131017" },
  black: { off: "#161616", on: "#f2f2f2", offInk: "#f2f2f2", onInk: "#000000" },
  aurora: { off: "#20232b", on: "#eceef2", offInk: "#eceef2", onInk: "#0f1014" },
};

function useThemeName() {
  const [t, setT] = useState("studio");
  useEffect(() => {
    const read = () => setT(document.documentElement.dataset.theme || "studio");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return t;
}

/** Blend two #rrggbb colours (t = 0 gives a, 1 gives b). */
function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((k) => parseInt(a.slice(k, k + 2), 16));
  const pb = [1, 3, 5].map((k) => parseInt(b.slice(k, k + 2), 16));
  return "#" + pa.map((v, k) => Math.round(v + (pb[k] - v) * t).toString(16).padStart(2, "0")).join("");
}

type Stops = (typeof STOPS)[string];

function FeatureCard({ f, i, open, colors }: { f: Feature; i: number; open: MotionValue<number>; colors: Stops }) {
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [round, setRound] = useState(0);
  // colour leads; the height follows a little later (as measured on cuberto.com)
  const bg = useTransform(open, [0, 0.6, 1], [colors.off, mix(colors.off, colors.on, 0.75), colors.on]);
  const fg = useTransform(open, [0.3, 0.8], [colors.offInk, colors.onInk]);
  const height = useTransform(open, (o) => CLOSED + (OPEN - CLOSED) * Math.pow(o, 1.4));
  const body = useTransform(open, [0.55, 1], [0, 1]);
  const bodyY = useTransform(open, [0.55, 1], [16, 0]);
  useMotionValueEvent(open, "change", (o) => setPlaying(o > 0.9));
  useEffect(() => setPlaying(open.get() > 0.9), [open]);

  useEffect(() => {
    if (!playing || reduce) return;
    const id = setInterval(() => setRound((n) => n + 1), 6000);
    return () => clearInterval(id);
  }, [playing, reduce]);

  return (
    <motion.li className="fcard" style={{ height, backgroundColor: bg, color: fg }}>
      <div className="fcard-head">
        <h3 className="fcard-title">{f.title}</h3>
        <span className="fcard-num">{String(i + 1).padStart(2, "0")}</span>
      </div>
      <motion.div className="fcard-body" style={{ opacity: body, y: bodyY }}>
        <p className="fcard-text">{f.text}</p>
        <p className="fcard-facts">
          {f.facts.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </p>
      </motion.div>
      <motion.div className="fcard-visual" style={{ opacity: body, y: bodyY }} aria-hidden>
        <div className="fcard-win">
          <i />
          <i />
          <i />
          <span>{f.file}</span>
        </div>
        <div className="fcard-stage">{playing && <f.Scene key={round} />}</div>
      </motion.div>
    </motion.li>
  );
}

export default function FeatureReel() {
  const theme = useThemeName();
  const colors = STOPS[theme] ?? STOPS.studio;
  const track = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const n = FEATURES.length;
  // one openness value per card (0 waiting, 1 open)
  const o0 = useMotionValue(1);
  const o1 = useMotionValue(0);
  const o2 = useMotionValue(0);
  const o3 = useMotionValue(0);
  const o4 = useMotionValue(0);
  const o5 = useMotionValue(0);
  const o6 = useMotionValue(0);
  const o7 = useMotionValue(0);
  const opens = [o0, o1, o2, o3, o4, o5, o6, o7]; // one per feature (hooks can't be made in a loop)
  const [frameH, setFrameH] = useState(800);

  const { scrollYProgress } = useScroll({ target: track, offset: ["start 80px", "end end"] });
  // the list moves up by exactly enough for the last card to end fully open near the top
  const full = n * OPEN + (n - 1) * GAP;
  const y = useTransform(scrollYProgress, (p) => -Math.max(0, full - frameH + 24) * p);

  // each card opens by where its top sits in the frame: 85% of the frame height closed, 45% open.
  // Worked out from the layout itself (list offset plus the heights above), so it never lags a frame.
  const place = (offset: number) => {
    let top = offset;
    for (let i = 0; i < n; i++) {
      const o = Math.min(1, Math.max(0, (0.85 * frameH - top) / (0.4 * frameH)));
      opens[i].set(o);
      top += CLOSED + (OPEN - CLOSED) * Math.pow(o, 1.4) + GAP;
    }
  };
  useMotionValueEvent(y, "change", place);
  useEffect(() => place(y.get()));
  useEffect(() => {
    const fr = frame.current;
    if (!fr) return;
    const ro = new ResizeObserver(() => setFrameH(fr.clientHeight));
    ro.observe(fr);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={track} className="fpin-track" style={{ height: `calc(${n} * 45vh + 100vh)` }}>
      <div ref={frame} className="fpin-frame">
        <motion.ol className="fcards" style={{ y }}>
          {FEATURES.map((f, i) => (
            <FeatureCard key={`${theme}-${f.title}`} f={f} i={i} open={opens[i]} colors={colors} />
          ))}
        </motion.ol>
      </div>
    </div>
  );
}
