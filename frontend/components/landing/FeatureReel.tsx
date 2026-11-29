"use client";

import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import Mascot from "../Mascot";

/*
 * Features as rounded cards in the style of cuberto.com's "What we do" list: as each card scrolls up into
 * view it darkens from the light surface to ink, opens to show its text, and a small mascot scene on the
 * right acts the feature out. Cards above stay open and dark.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

type Feature = { title: string; text: string; Scene: () => React.ReactElement };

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

const FEATURES: Feature[] = [
  { title: "A plan before any code", text: "The Planner turns your one-line brief into steps: which files, what to check, what to test.", Scene: PlanScene },
  { title: "Code that opens anywhere", text: "The Coder writes a small web app with no build step. It runs in any browser.", Scene: CodeScene },
  { title: "Tests decide, not the model", text: "The Reviewer checks every file and runs the unit tests. A failing test sends the code back with the reason.", Scene: TestScene },
  { title: "Live preview next to the chat", text: "The app runs in a sandbox beside the conversation. One click opens it in its own tab.", Scene: PreviewScene },
  { title: "Ask for more, keep what works", text: "Type a change and the team goes another round, starting from the last version.", Scene: AskScene },
];

/** Read a colour token from the page, so scroll-driven colours follow the theme. */
function useToken(name: string, fallback: string) {
  const [v, setV] = useState(fallback);
  useEffect(() => {
    const read = () => setV(getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, [name, fallback]);
  return v;
}

/*
 * One card. As it scrolls up into view its background goes from the light surface to ink, it grows open
 * to show its text, and the mascot scene on the right fades in and starts playing (as on cuberto.com).
 */
function FeatureCard({ f, i, colors }: { f: Feature; i: number; colors: { light: string; mid: string; dark: string; ink: string; paper: string } }) {
  const ref = useRef<HTMLLIElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [h, setH] = useState(0);
  const [play, setPlay] = useState(false);
  // 0 when the card's top enters the bottom of the screen, 1 when it reaches 40% from the top
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.4"] });
  const p = useTransform(scrollYProgress, (v) => (reduce ? 1 : v));
  const bg = useTransform(p, [0, 0.55, 1], [colors.light, colors.mid, colors.dark]);
  const fg = useTransform(p, [0.4, 0.9], [colors.ink, colors.paper]);
  const height = useTransform(p, [0.35, 1], [0, h]);
  const sceneOpacity = useTransform(p, [0.6, 1], [0, 1]);
  const sceneY = useTransform(p, [0.6, 1], [24, 0]);

  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.scrollHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // the scene plays once the card is fully open, and resets when it closes again
  useMotionValueEvent(p, "change", (v) => setPlay(v > 0.92));
  useEffect(() => setPlay(p.get() > 0.92), [p]);

  return (
    <motion.li ref={ref} className="fcard" style={{ backgroundColor: bg, color: fg }}>
      <div className="fcard-head">
        <h3 className="fcard-title">{f.title}</h3>
        <span className="fcard-num">{String(i + 1).padStart(2, "0")}</span>
      </div>
      <motion.div className="fcard-acc" style={{ height }}>
        <div ref={body} className="fcard-body">
          <p className="fcard-text">{f.text}</p>
        </div>
      </motion.div>
      <motion.div className="fcard-visual" style={{ opacity: sceneOpacity, y: sceneY }} aria-hidden>
        {play && <f.Scene />}
      </motion.div>
    </motion.li>
  );
}

export default function FeatureReel() {
  const light = useToken("--c-surface", "#f4f2f8");
  const ink = useToken("--c-text-1", "#15121a");
  const paper = useToken("--c-body", "#ffffff");
  const dark = useToken("--c-brief", "#1e1229");
  const mid = useToken("--c-text-3", "#8a8496");
  const colors = { light, mid, dark, ink, paper };
  return (
    <ol className="fcards">
      {FEATURES.map((f, i) => (
        <FeatureCard key={f.title} f={f} i={i} colors={colors} />
      ))}
    </ol>
  );
}
