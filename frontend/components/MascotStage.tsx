"use client";

import {
  AnimatePresence,
  motion,
  MotionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Mascot, { MascotAgent, Mood } from "@/components/Mascot";

/*
 * The crew standing above the prompt box.
 *  - Box empty: they act out the real pipeline on a loop. The Planner hands a plan to the Coder,
 *    the Coder types (code bits fly up), hands a file to the Reviewer, a check pops, everyone cheers.
 *  - Typing: every letter you type floats up into the Planner, who takes notes; eyes look down at the box.
 *  - Long brief: the whole crew is ready.
 * Eyes follow the pointer the whole time.
 */

const AGENTS: MascotAgent[] = ["planner", "coder", "reviewer"];
type Moods = Record<MascotAgent, Mood>;

type Step = { ms: number; speaker: MascotAgent; line: string; moods: Moods; token?: "plan" | "file"; sparks?: boolean; check?: boolean };

const RELAY: Step[] = [
  { ms: 1500, speaker: "planner", line: "Let me plan it.", moods: { planner: "work", coder: "idle", reviewer: "idle" } },
  { ms: 800, speaker: "planner", line: "Here's the plan!", moods: { planner: "happy", coder: "idle", reviewer: "idle" }, token: "plan" },
  { ms: 1900, speaker: "coder", line: "Writing the files…", moods: { planner: "idle", coder: "work", reviewer: "idle" }, sparks: true },
  { ms: 800, speaker: "coder", line: "Over to you!", moods: { planner: "idle", coder: "happy", reviewer: "idle" }, token: "file" },
  { ms: 1500, speaker: "reviewer", line: "Running the tests…", moods: { planner: "idle", coder: "idle", reviewer: "work" } },
  { ms: 1900, speaker: "reviewer", line: "All tests pass.", moods: { planner: "happy", coder: "happy", reviewer: "happy" }, check: true },
];

type Glyph = { id: number; ch: string; x: number };

function Member({
  agent, mood, speaking, line, lookDown, pointer, register, overlay,
}: {
  agent: MascotAgent;
  mood: Mood;
  speaking: boolean;
  line: string;
  lookDown: boolean;
  pointer: { x: MotionValue<number>; y: MotionValue<number> };
  register: (agent: MascotAgent, el: HTMLDivElement | null) => void;
  overlay?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const lx = useSpring(0, { stiffness: 260, damping: 20 });
  const ly = useSpring(0, { stiffness: 260, damping: 20 });
  const tilt = useSpring(0, { stiffness: 160, damping: 14 });
  const lxPx = useTransform(lx, (v) => `${v}px`);
  const lyPx = useTransform(ly, (v) => `${v}px`);

  useEffect(() => {
    if (reduce) return;
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (lookDown) {
        lx.set(0);
        ly.set(2.2);
        tilt.set(0);
        return;
      }
      const px = pointer.x.get();
      const py = pointer.y.get();
      if (px < -1000) return; // pointer not seen yet
      const dx = px - cx;
      const dy = py - cy;
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, d / 140);
      lx.set((dx / d) * 2.6 * reach);
      ly.set((dy / d) * 2 * reach);
      tilt.set(Math.max(-1, Math.min(1, dx / 320)) * 6);
    };
    update();
    const a = pointer.x.on("change", update);
    const b = pointer.y.on("change", update);
    return () => { a(); b(); };
  }, [lookDown, pointer, lx, ly, tilt, reduce]);

  return (
    <div
      ref={(el) => { ref.current = el; register(agent, el); }}
      className={`stage-member${speaking ? " is-speaking" : ""}`}
    >
      <AnimatePresence>
        {speaking && (
          <motion.div
            key="bubble"
            layoutId="stage-bubble"
            className="stage-bubble"
            initial={{ opacity: 0, y: 6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={line}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                {line}
              </motion.span>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {overlay}

      <motion.div
        className="stage-float"
        animate={reduce ? undefined : mood === "happy" ? { y: [0, -14, 0, -6, 0] } : { y: [0, -4, 0] }}
        transition={
          mood === "happy"
            ? { duration: 0.75, ease: "easeOut" }
            : { duration: 2.6, repeat: Infinity, ease: "easeInOut" }
        }
      >
        <motion.div
          style={{ rotate: tilt, ["--lx" as string]: lxPx, ["--ly" as string]: lyPx }}
          whileHover={reduce ? undefined : { y: -6, scale: 1.08 }}
          whileTap={reduce ? undefined : { scale: 0.9, rotate: -8 }}
          transition={{ type: "spring", stiffness: 500, damping: 14 }}
        >
          <Mascot agent={agent} mood={mood} size={60} title={agent[0].toUpperCase() + agent.slice(1)} />
        </motion.div>
      </motion.div>
      <span className="stage-shadow" aria-hidden />
      <span className="stage-name">{agent}</span>
    </div>
  );
}

function Sparks() {
  // they burst out to the sides, clear of the speech bubble above
  const bits: [string, number, number][] = [["</>", -50, -14], ["{ }", 48, -20], ["=>", -40, 8], [";", 42, 6], ["( )", -56, -2]];
  return (
    <span className="stage-sparks" aria-hidden>
      {bits.map(([b, x, y], i) => (
        <motion.i
          key={b}
          initial={{ opacity: 0, y: 0, x: 0 }}
          animate={{ opacity: [0, 1, 0], y: [0, y], x: [0, x], scale: [0.6, 1, 0.9] }}
          transition={{ duration: 1.1, delay: i * 0.28, repeat: Infinity, repeatDelay: 0.3, ease: "easeOut" }}
        >
          {b}
        </motion.i>
      ))}
    </span>
  );
}

function Check() {
  return (
    <motion.span
      className="stage-check"
      aria-hidden
      initial={{ scale: 0, rotate: -40 }}
      animate={{ scale: 1, rotate: 0 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ type: "spring", stiffness: 520, damping: 13 }}
    >
      <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </motion.span>
  );
}

export default function MascotStage({ text }: { text: string }) {
  const reduce = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const els = useRef<Partial<Record<MascotAgent, HTMLDivElement | null>>>({});
  const [centers, setCenters] = useState<Record<MascotAgent, number> | null>(null);
  const [step, setStep] = useState(0);
  const [typing, setTyping] = useState(false);
  const [glyphs, setGlyphs] = useState<Glyph[]>([]);
  const prev = useRef(text);
  const glyphId = useRef(0);
  const px = useMotionValue(-9999);
  const py = useMotionValue(-9999);
  const pointer = useRef({ x: px, y: py }).current;

  const register = useCallback((agent: MascotAgent, el: HTMLDivElement | null) => {
    els.current[agent] = el;
  }, []);

  // horizontal centre of each mascot inside the stage, for the hand-off and the letters
  useLayoutEffect(() => {
    const measure = () => {
      const c = {} as Record<MascotAgent, number>;
      for (const a of AGENTS) {
        const el = els.current[a];
        if (el) c[a] = el.offsetLeft + el.offsetWidth / 2;
      }
      setCenters(c);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => { px.set(e.clientX); py.set(e.clientY); };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [px, py]);

  const empty = text.trim().length === 0;
  const long = text.trim().length >= 24;

  // the relay loop runs only while the box is empty
  useEffect(() => {
    if (!empty || reduce) return;
    const id = window.setTimeout(() => setStep((s) => (s + 1) % RELAY.length), RELAY[step].ms);
    return () => window.clearTimeout(id);
  }, [empty, step, reduce]);
  useEffect(() => { if (!empty) setStep(0); }, [empty]);

  // each new letter floats up into the Planner
  useEffect(() => {
    const before = prev.current;
    prev.current = text;
    if (text === before) return;
    setTyping(true);
    const t = window.setTimeout(() => setTyping(false), 900);
    if (!reduce && text.length > before.length) {
      const ch = text.slice(-1).trim();
      if (ch) {
        const id = ++glyphId.current;
        const x = (Math.random() - 0.5) * 220;
        setGlyphs((g) => [...g.slice(-9), { id, ch, x }]);
        window.setTimeout(() => setGlyphs((g) => g.filter((q) => q.id !== id)), 900);
      }
    }
    return () => window.clearTimeout(t);
  }, [text, reduce]);

  let s: Step;
  if (empty) s = reduce ? RELAY[0] : RELAY[step];
  else if (!long)
    s = { ms: 0, speaker: "planner", line: typing ? "Taking notes…" : "Tell me a bit more.", moods: { planner: "work", coder: "idle", reviewer: "idle" } };
  else
    s = {
      ms: 0,
      speaker: "coder",
      line: typing ? "Ooh, I can build that." : "Ready when you are.",
      moods: { planner: "happy", coder: typing ? "work" : "happy", reviewer: typing ? "idle" : "happy" },
    };

  const from = s.token === "plan" ? "planner" : "coder";
  const to = s.token === "plan" ? "coder" : "reviewer";

  return (
    <div className="stage" ref={stageRef} aria-live="polite">
      {AGENTS.map((a) => (
        <Member
          key={a}
          agent={a}
          mood={s.moods[a]}
          speaking={s.speaker === a}
          line={s.line}
          lookDown={!empty && typing}
          pointer={pointer}
          register={register}
          overlay={
            <AnimatePresence>
              {a === "coder" && s.sparks && <Sparks key="sparks" />}
              {a === "reviewer" && s.check && <Check key="check" />}
            </AnimatePresence>
          }
        />
      ))}

      {/* the hand-off: a plan card, then a file, arcs from one agent to the next */}
      <AnimatePresence>
        {centers && s.token && empty && !reduce && (
          <motion.span
            key={`${s.token}-${step}`}
            className={`stage-token t-${s.token}`}
            aria-hidden
            initial={{ x: centers[from], y: 0, opacity: 0, scale: 0.6, rotate: -20 }}
            animate={{
              x: [centers[from], (centers[from] + centers[to]) / 2, centers[to]],
              y: [0, -46, 0],
              opacity: [0, 1, 1, 0],
              scale: [0.6, 1.1, 0.8],
              rotate: [-20, 0, 15],
            }}
            transition={{ duration: 0.75, ease: "easeInOut" }}
          >
            {s.token === "plan" ? (
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 5h8M4 8h8M4 11h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            ) : (
              <b>&lt;/&gt;</b>
            )}
          </motion.span>
        )}
      </AnimatePresence>

      {/* letters you type float up into the Planner */}
      {centers &&
        glyphs.map((g) => {
          const start = (centers.coder ?? 0) + g.x;
          return (
            <motion.span
              key={g.id}
              className="stage-glyph"
              aria-hidden
              initial={{ x: start, y: 70, opacity: 0, scale: 1.2 }}
              animate={{ x: [start, (start + centers.planner) / 2, centers.planner], y: [70, 10, -18], opacity: [0, 1, 0], scale: [1.2, 1, 0.5] }}
              transition={{ duration: 0.85, ease: "easeOut" }}
            >
              {g.ch}
            </motion.span>
          );
        })}
    </div>
  );
}
