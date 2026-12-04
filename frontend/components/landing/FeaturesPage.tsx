"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import CountUp from "../reactbits/CountUp";
import Mascot from "../Mascot";

/*
 * The "Features" page, told differently from the home section: a sticky index on the left names each
 * feature and highlights the one in view, while large product mockups scroll past on the right and build
 * themselves as they arrive (Motion). It ends with a strip of real numbers that count up.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

const rise = (d = 0) => ({
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.5 },
  transition: { duration: 0.5, ease: EASE, delay: d },
});

function Window({ title, children, dark = false }: { title: string; children: React.ReactNode; dark?: boolean }) {
  return (
    <div className={`fp-win${dark ? " dark" : ""}`}>
      <div className="fp-bar">
        <i />
        <i />
        <i />
        <span>{title}</span>
      </div>
      <div className="fp-body">{children}</div>
    </div>
  );
}

function Preview() {
  return (
    <Window title="localhost · habit tracker">
      <p className="fp-h">My habits</p>
      {[
        ["Read 20 pages", "12 day streak", true],
        ["Walk 6,000 steps", "5 day streak", true],
        ["Drink water", "0 day streak", false],
      ].map(([t, s, done], i) => (
        <motion.p key={t as string} className="fp-habit" {...rise(0.1 + i * 0.1)}>
          <span className={`fp-box${done ? " on" : ""}`}>{done ? "✓" : ""}</span>
          {t}
          <span className="fp-muted">{s}</span>
        </motion.p>
      ))}
      <motion.div className="fp-peek" initial={{ y: 30, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.5, type: "spring", stiffness: 300, damping: 18 }}>
        <Mascot agent="reviewer" mood="happy" size={44} />
      </motion.div>
    </Window>
  );
}

function Diff() {
  const lines: [string, string][] = [
    [" ", "export function streak(days) {"],
    ["+", "  if (!days.length) return 0;"],
    [" ", "  let count = 0;"],
    ["-", "  for (const d of days.reverse()) {"],
    ["+", "  for (const d of [...days].reverse()) {"],
    [" ", "    if (!d.done) break;"],
  ];
  return (
    <Window title="logic.js · round 1 → round 2" dark>
      {lines.map(([k, t], i) => (
        <motion.code key={i} className={`fp-diff ${k === "+" ? "add" : k === "-" ? "del" : ""}`} {...rise(0.06 * i)}>
          <b>{k}</b>
          {t}
        </motion.code>
      ))}
    </Window>
  );
}

function Tests() {
  return (
    <Window title="test report · round 2" dark>
      {["counts a 5 day streak", "stops at a missed day", "handles an empty list", "keeps the order"].map((t, i) => (
        <motion.code key={t} className="fp-test" {...rise(0.08 * i)}>
          <b>ok</b> {t}
        </motion.code>
      ))}
      <motion.p className="fp-pass" {...rise(0.45)}>
        4/4 passed · approved by the Reviewer
      </motion.p>
    </Window>
  );
}

function FollowUp() {
  return (
    <Window title="conversation">
      <motion.p className="fp-you" {...rise(0)}>
        add a dark mode and keep my streaks
      </motion.p>
      <motion.div className="fp-agent" {...rise(0.25)}>
        <Mascot agent="coder" mood="work" size={36} />
        <p>Round 3 starts from the last version. Dark mode added, streak logic unchanged.</p>
      </motion.div>
      <motion.div className="fp-agent" {...rise(0.5)}>
        <Mascot agent="reviewer" mood="happy" size={36} />
        <p>4/4 tests still pass. Approved.</p>
      </motion.div>
    </Window>
  );
}

function History() {
  return (
    <Window title="all tasks">
      {[
        ["Habit tracker", "Approved · 3 rounds"],
        ["Bill splitter for 4 friends", "Approved · 1 round"],
        ["Pomodoro with a soft bell", "Approved · 2 rounds"],
        ["Flashcards for DBMS", "Stopped by you"],
      ].map(([t, s], i) => (
        <motion.p key={t} className="fp-hist" {...rise(0.08 * i)}>
          <span>{t}</span>
          <span className="fp-muted">{s}</span>
        </motion.p>
      ))}
    </Window>
  );
}

function Zip() {
  return (
    <Window title="habit-tracker.zip">
      {["index.html", "style.css", "app.js", "logic.js", "logic.test.js", "README.md"].map((f, i) => (
        <motion.p key={f} className="fp-file" {...rise(0.06 * i)}>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M4 1.5h5l3 3v10H4z M9 1.5v3h3" />
          </svg>
          {f}
        </motion.p>
      ))}
      <motion.span className="fp-dl" {...rise(0.45)}>
        Download .zip
      </motion.span>
    </Window>
  );
}

function Models() {
  const rows = [
    ["Search", "Groq gpt-oss-120b", "Cerebras, Gemini 3.5 Flash"],
    ["Summarize", "Gemini 3.5 Flash", "Groq, Cerebras"],
    ["Writer", "Gemini 3.6 Flash", "Gemini 3.5 Flash, Cerebras"],
    ["Critic", "Groq gpt-oss-120b", "Cerebras, Gemini 3.5 Flash"],
    ["Planner", "Groq gpt-oss-120b", "Gemini 3.5 Flash"],
    ["Coder", "Gemini 3.6 Flash", "Gemini 3.5 Flash, Groq"],
    ["Reviewer", "Groq gpt-oss-120b", "Gemini 3.5 Flash"],
  ];
  return (
    <Window title="models · free tier">
      {rows.map(([a, m, f], i) => (
        <motion.div key={a} className="fp-model" {...rise(0.1 * i)}>
          <span className="fp-agentname">{a}</span>
          <span>{m}</span>
          <span className="fp-muted">if busy: {f}</span>
        </motion.div>
      ))}
    </Window>
  );
}

function Themes() {
  const t = [
    ["Studio", "#f2eff8", "#c8f135"],
    ["Blueprint", "#eef2f7", "#1d4ed8"],
    ["Night", "#131017", "#c8f135"],
    ["Black", "#000000", "#ffffff"],
    ["Aurora", "#16181d", "#b9a6ff"],
  ];
  return (
    <Window title="themes">
      <div className="fp-themes">
        {t.map(([n, bg, ac], i) => (
          <motion.div key={n} className="fp-theme" {...rise(0.07 * i)}>
            <span className="fp-sw" style={{ background: bg }}>
              <i style={{ background: ac }} />
            </span>
            {n}
          </motion.div>
        ))}
      </div>
    </Window>
  );
}

const FEATURES = [
  { t: "Live preview", d: "The app runs in a sandbox beside the chat. One click opens it in its own tab.", V: Preview },
  { t: "Line-by-line changes", d: "See exactly what the Coder changed between rounds, as a diff.", V: Diff },
  { t: "A test report every round", d: "The real output of node --test, so you see why a round passed or failed.", V: Tests },
  { t: "Ask for more", d: "Type a change and the team goes another round from the last version, keeping earlier changes.", V: FollowUp },
  { t: "Your own history", d: "Every task is saved to your account, with its rounds, reviews and files.", V: History },
  { t: "Download the project", d: "Take the whole app as a .zip: the page, the logic, the tests and a README.", V: Zip },
  { t: "Free models with a backup", d: "Each agent has its own model. If one is busy or rate-limited, the next one takes over.", V: Models },
  { t: "Five themes", d: "Studio, Blueprint, Night, Black and Aurora, remembered in your browser.", V: Themes },
];

function Panel({ i, onActive, children }: { i: number; onActive: (i: number) => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-45% 0px -45% 0px" });
  useEffect(() => {
    if (inView) onActive(i);
  }, [inView, i, onActive]);
  return (
    <div ref={ref} className="fp-panel">
      {children}
    </div>
  );
}

export default function FeaturesPage() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const f = FEATURES[active];

  return (
    <div className="fp">
      <section className="sec fp-hero">
        <motion.h1 className="fp-title" initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}>
          Everything you get from one brief
        </motion.h1>
        <motion.p className="fp-lede" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.15 }}>
          A cited report with clickable sources and .md export in Research mode; a running, tested app in Code mode.
        </motion.p>
      </section>

      <section className="sec fp-split">
        <aside className="fp-index">
          <ol>
            {FEATURES.map((x, i) => (
              <li key={x.t} className={i === active ? "on" : ""}>
                <span className="fp-num">{String(i + 1).padStart(2, "0")}</span>
                {x.t}
                {i === active && <motion.span layoutId="fp-mark" className="fp-mark" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              </li>
            ))}
          </ol>
          <AnimatePresence mode="wait">
            <motion.p key={active} className="fp-desc" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: EASE }}>
              {f.d}
            </motion.p>
          </AnimatePresence>
        </aside>
        <div className="fp-panels">
          {FEATURES.map((x, i) => (
            <Panel key={x.t} i={i} onActive={setActive}>
              <p className="fp-panel-title">{x.t}</p>
              <x.V />
            </Panel>
          ))}
        </div>
      </section>

      <section className="sec fp-facts">
        {[
          [4, "agents in every research run"],
          [5, "themes"],
          [7, "model providers you can plug in"],
          [1, "question to start"],
        ].map(([n, l]) => (
          <div key={l as string} className="fp-fact">
            <span className="fp-fact-n">
              <CountUp to={n as number} duration={1.2} />
            </span>
            <span>{l}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
