"use client";

import {
  AnimatePresence,
  motion,
  MotionValue,
  useAnimate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Mascot, { CREWS, MascotAgent, Mode, Mood } from "@/components/Mascot";
import PixelBurst from "@/components/PixelBurst";

/*
 * The crew standing above the prompt box (the code crew or the research crew, by mode).
 *  - Box empty: they act out the real pipeline on a loop. The Planner crouches and throws a plan to the Coder,
 *    who squashes as it lands, types (code bits fly out), throws a file to the Reviewer, a check pops,
 *    and they cheer one after another.
 *  - Typing: every letter you type floats up into the Planner, who nods as each one lands.
 *  - Long brief: the whole crew is ready.
 * Eyes follow the pointer; when the pointer rests, they watch whoever is talking or catching.
 */

type Moods = Partial<Record<MascotAgent, Mood>>;
type Action = "throw" | "catch" | "nod" | "cheer";
type Pulse = { action: Action; n: number } | null;

type Token = { to: MascotAgent; icon: "plan" | "file" | "link" | "note" | "doc" };
type Step = {
  ms: number;
  speaker: MascotAgent;
  line: string;
  moods: Moods;
  token?: Token; // thrown by the speaker
  sparks?: [string, number, number][]; // bits that fly out of the speaker while it works
  check?: boolean;
};

const CODE_BITS: [string, number, number][] = [["</>", -50, -14], ["{ }", 48, -20], ["=>", -40, 8], [";", 42, 6], ["( )", -56, -2]];
const WEB_BITS: [string, number, number][] = [["www", -52, -14], ["?", 46, -20], ["http", -44, 8], ["[1]", 44, 6], ["…", -58, -2]];
const DOC_BITS: [string, number, number][] = [["#", -50, -14], ["[2]", 48, -20], ["¶", -40, 8], ["[3]", 44, 6], ["—", -56, -2]];

const RELAYS: Record<Mode, Step[]> = {
  code: [
    { ms: 1600, speaker: "planner", line: "Let me plan it.", moods: { planner: "work" } },
    { ms: 900, speaker: "planner", line: "Here's the plan", moods: { planner: "happy" }, token: { to: "coder", icon: "plan" } },
    { ms: 2000, speaker: "coder", line: "Writing the files…", moods: { coder: "work" }, sparks: CODE_BITS },
    { ms: 900, speaker: "coder", line: "Over to you", moods: { coder: "happy" }, token: { to: "reviewer", icon: "file" } },
    { ms: 1600, speaker: "reviewer", line: "Running the tests…", moods: { reviewer: "work" } },
    { ms: 2300, speaker: "reviewer", line: "All tests pass", moods: { planner: "happy", coder: "happy", reviewer: "happy" }, check: true },
  ],
  research: [
    { ms: 1700, speaker: "search", line: "Searching the web…", moods: { search: "work" }, sparks: WEB_BITS },
    { ms: 900, speaker: "search", line: "Found 9 sources", moods: { search: "happy" }, token: { to: "summarizer", icon: "link" } },
    { ms: 1600, speaker: "summarizer", line: "Taking notes…", moods: { summarizer: "work" } },
    { ms: 900, speaker: "summarizer", line: "Kept the good ones", moods: { summarizer: "happy" }, token: { to: "writer", icon: "note" } },
    { ms: 1800, speaker: "writer", line: "Drafting the report…", moods: { writer: "work" }, sparks: DOC_BITS },
    { ms: 900, speaker: "writer", line: "Check my citations", moods: { writer: "happy" }, token: { to: "critic", icon: "doc" } },
    { ms: 1600, speaker: "critic", line: "Checking every claim…", moods: { critic: "work" } },
    { ms: 2300, speaker: "critic", line: "Every claim is cited", moods: { search: "happy", summarizer: "happy", writer: "happy", critic: "happy" }, check: true },
  ],
};

const THROW_MS = 260; // crouch before the token leaves
const FLIGHT_MS = 700;

// squash and stretch, all from the feet (transform-origin is the bottom)
const MOVES: Record<Action, { keyframes: Record<string, number[]>; duration: number }> = {
  throw: { keyframes: { scaleY: [1, 0.8, 1.14, 1], scaleX: [1, 1.12, 0.92, 1], y: [0, 2, -10, 0] }, duration: 0.6 },
  catch: { keyframes: { scaleY: [1, 0.76, 1.08, 1], scaleX: [1, 1.2, 0.95, 1], y: [0, 3, -2, 0] }, duration: 0.45 },
  nod: { keyframes: { scaleY: [1, 0.92, 1], y: [0, 2, 0] }, duration: 0.22 },
  cheer: { keyframes: { y: [0, -24, 0, -8, 0], scaleY: [1, 1.12, 0.86, 1.04, 1], scaleX: [1, 0.92, 1.12, 0.98, 1], rotate: [0, -10, 6, 0, 0] }, duration: 0.95 },
};

function Typewriter({ text }: { text: string }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (reduce) return setN(text.length);
    setN(0);
    const id = window.setInterval(() => setN((v) => (v >= text.length ? v : v + 1)), 26);
    return () => window.clearInterval(id);
  }, [text, reduce]);
  return (
    <span className="tw">
      <span className="tw-size" aria-hidden>{text}</span>
      <span className="tw-text">{text.slice(0, n)}</span>
    </span>
  );
}

function Member({
  agents, agent, index, mood, speaking, line, lookDown, gaze, pointer, pointerIdle, pulse, register, overlay,
}: {
  agents: MascotAgent[];
  agent: MascotAgent;
  index: number;
  mood: Mood;
  speaking: boolean;
  line: string;
  lookDown: boolean;
  gaze: MascotAgent | null; // who to watch when the pointer rests
  pointer: { x: MotionValue<number>; y: MotionValue<number> };
  pointerIdle: boolean;
  pulse: Pulse;
  register: (agent: MascotAgent, el: HTMLDivElement | null) => void;
  overlay?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [body, animate] = useAnimate();
  const lx = useSpring(0, { stiffness: 260, damping: 20 });
  const ly = useSpring(0, { stiffness: 260, damping: 20 });
  const tilt = useSpring(0, { stiffness: 160, damping: 14 });
  const lxPx = useTransform(lx, (v) => `${v}px`);
  const lyPx = useTransform(ly, (v) => `${v}px`);

  // where the eyes look
  useEffect(() => {
    if (reduce) return;
    const update = () => {
      if (lookDown) {
        lx.set(0); ly.set(2.2); tilt.set(0);
        return;
      }
      if (pointerIdle || pointer.x.get() < -1000) {
        const target = gaze ? agents.indexOf(gaze) : index;
        const dir = Math.sign(target - index);
        lx.set(dir * 2.6); ly.set(dir === 0 ? 0.6 : 0.2); tilt.set(dir * 4);
        return;
      }
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = pointer.x.get() - (r.left + r.width / 2);
      const dy = pointer.y.get() - (r.top + r.height / 2);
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
  }, [lookDown, gaze, pointerIdle, pointer, index, agents, lx, ly, tilt, reduce]);

  // one-shot body moves
  useEffect(() => {
    if (!pulse || reduce || !body.current) return;
    const m = MOVES[pulse.action];
    animate(body.current, m.keyframes, { duration: m.duration, ease: "easeOut" });
  }, [pulse, reduce, animate, body]);

  return (
    <div
      ref={(el) => { ref.current = el; register(agent, el); }}
      className={`stage-member${speaking ? " is-speaking" : ""}`}
      style={{ ["--blink" as string]: `${3.6 + index * 1.3}s`, ["--blink-delay" as string]: `${index * 0.9}s` }}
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
            transition={{ type: "spring", stiffness: 480, damping: 34 }}
          >
            <Typewriter text={line} />
          </motion.div>
        )}
      </AnimatePresence>

      {overlay}

      <motion.div
        className="stage-float"
        animate={reduce ? undefined : { y: [0, -4, 0] }}
        transition={{ duration: 2.6 + index * 0.35, repeat: Infinity, ease: "easeInOut", delay: index * 0.4 }}
      >
        <motion.div
          style={{ rotate: tilt, ["--lx" as string]: lxPx, ["--ly" as string]: lyPx }}
          whileHover={reduce ? undefined : { y: -6, scale: 1.08 }}
          whileTap={reduce ? undefined : { scale: 0.9, rotate: -8 }}
          transition={{ type: "spring", stiffness: 500, damping: 14 }}
        >
          <div ref={body} className="stage-body">
            <Mascot agent={agent} mood={mood} size={60} title={agent[0].toUpperCase() + agent.slice(1)} />
          </div>
        </motion.div>
      </motion.div>
      <span className="stage-shadow" aria-hidden />
      <span className="stage-name">{agent}</span>
    </div>
  );
}

function Sparks({ bits }: { bits: [string, number, number][] }) {
  // they burst out to the sides, clear of the speech bubble above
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
  const [play] = useState(() => Date.now()); // one burst each time the check appears
  return (
    <>
    <PixelBurst play={play} scale={1.5} className="stage-burst" />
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
    </>
  );
}

type Glyph = { id: number; ch: string; x: number };

export default function MascotStage({ text, mode = "code" }: { text: string; mode?: Mode }) {
  const reduce = useReducedMotion();
  const AGENTS = CREWS[mode];
  const RELAY = RELAYS[mode];
  const first = AGENTS[0];
  const els = useRef<Partial<Record<MascotAgent, HTMLDivElement | null>>>({});
  const [centers, setCenters] = useState<Partial<Record<MascotAgent, number>> | null>(null);
  const [step, setStep] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [typing, setTyping] = useState(false);
  const [glyphs, setGlyphs] = useState<Glyph[]>([]);
  const [pulses, setPulses] = useState<Partial<Record<MascotAgent, Pulse>>>({});
  const [tokenOut, setTokenOut] = useState(false);
  const [pointerIdle, setPointerIdle] = useState(true);
  const prev = useRef(text);
  const glyphId = useRef(0);
  const pulseN = useRef(0);
  const lastNod = useRef(0);
  const px = useMotionValue(-9999);
  const py = useMotionValue(-9999);
  const pointer = useRef({ x: px, y: py }).current;

  const register = useCallback((agent: MascotAgent, el: HTMLDivElement | null) => {
    els.current[agent] = el;
  }, []);

  const fire = useCallback((agent: MascotAgent, action: Action) => {
    pulseN.current += 1;
    const n = pulseN.current;
    setPulses((p) => ({ ...p, [agent]: { action, n } }));
  }, []);

  // horizontal centre of each mascot inside the stage, for the hand-off and the letters
  useLayoutEffect(() => {
    const measure = () => {
      const c: Partial<Record<MascotAgent, number>> = {};
      for (const a of AGENTS) {
        const el = els.current[a];
        if (el) c[a] = el.offsetLeft + el.offsetWidth / 2;
      }
      setCenters(c);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [AGENTS]);

  // switching crews restarts the relay
  useEffect(() => { setStep(0); setTokenOut(false); setPulses({}); }, [mode]);

  // pointer position, and whether it has rested for a moment
  useEffect(() => {
    let t = 0;
    const move = (e: PointerEvent) => {
      px.set(e.clientX);
      py.set(e.clientY);
      setPointerIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setPointerIdle(true), 2200);
    };
    window.addEventListener("pointermove", move);
    return () => { window.removeEventListener("pointermove", move); window.clearTimeout(t); };
  }, [px, py]);

  const empty = text.trim().length === 0;
  const long = text.trim().length >= 24;

  // the relay loop runs only while the box is empty
  useEffect(() => {
    if (!empty || reduce) return;
    const id = window.setTimeout(() => {
      setStep((s) => {
        const next = (s + 1) % RELAY.length;
        if (next === 0) setCycle((c) => c + 1);
        return next;
      });
    }, (RELAY[step] ?? RELAY[0]).ms);
    return () => window.clearTimeout(id);
  }, [empty, step, reduce, RELAY]);
  useEffect(() => { if (!empty) { setStep(0); setTokenOut(false); } }, [empty]);

  // body moves for each step: crouch-and-throw, squash on catch, staggered cheer
  useEffect(() => {
    if (!empty || reduce) return;
    const s = RELAY[step] ?? RELAY[0];
    const timers: number[] = [];
    if (s.token) {
      const from = s.speaker;
      const to = s.token.to;
      fire(from, "throw");
      timers.push(window.setTimeout(() => setTokenOut(true), THROW_MS));
      timers.push(window.setTimeout(() => { setTokenOut(false); fire(to, "catch"); }, THROW_MS + FLIGHT_MS - 40));
    }
    if (s.check) {
      AGENTS.forEach((a, i) => timers.push(window.setTimeout(() => fire(a, "cheer"), 220 + i * 120)));
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [empty, step, cycle, reduce, fire, RELAY, AGENTS]);

  // each new letter floats up into the Planner, who nods as it lands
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
        window.setTimeout(() => {
          setGlyphs((g) => g.filter((q) => q.id !== id));
          const now = Date.now();
          if (now - lastNod.current > 160) {
            lastNod.current = now;
            fire(first, "nod");
          }
        }, 820);
      }
    }
    return () => window.clearTimeout(t);
  }, [text, reduce, fire, first]);

  // the crew cheers once when the brief becomes long enough
  const wasLong = useRef(false);
  useEffect(() => {
    if (long && !wasLong.current && !reduce) AGENTS.forEach((a, i) => window.setTimeout(() => fire(a, "cheer"), i * 110));
    wasLong.current = long;
  }, [long, reduce, fire, AGENTS]);

  let s: Step;
  const second = AGENTS[1];
  if (empty) s = reduce ? RELAY[0] : RELAY[step] ?? RELAY[0];
  else if (!long)
    s = { ms: 0, speaker: first, line: typing ? "Taking notes…" : mode === "research" ? "What should I look up?" : "Tell me a bit more.", moods: { [first]: "work" } };
  else
    s = {
      ms: 0,
      speaker: second,
      line: typing ? (mode === "research" ? "Ooh, I can dig into that." : "Ooh, I can build that.") : "Ready when you are.",
      moods: Object.fromEntries(AGENTS.map((a) => [a, typing && a !== first ? (a === second ? "work" : "idle") : "happy"])) as Moods,
    };

  const from = s.speaker;
  const to = s.token?.to ?? s.speaker;
  const gaze: MascotAgent = s.token ? (tokenOut ? to : from) : s.speaker;

  return (
    <div className={`stage stage-${mode}`} aria-live="polite">
      {AGENTS.map((a, i) => (
        <Member
          key={a}
          agents={AGENTS}
          agent={a}
          index={i}
          mood={s.moods[a] ?? "idle"}
          speaking={s.speaker === a}
          line={s.line}
          lookDown={!empty && typing}
          gaze={gaze}
          pointer={pointer}
          pointerIdle={pointerIdle}
          pulse={pulses[a] ?? null}
          register={register}
          overlay={
            <AnimatePresence>
              {a === s.speaker && s.sparks && <Sparks key={`sparks-${a}`} bits={s.sparks} />}
              {a === AGENTS[AGENTS.length - 1] && s.check && <Check key="check" />}
            </AnimatePresence>
          }
        />
      ))}

      {/* the hand-off: a plan card, then a file, arcs from one agent to the next */}
      <AnimatePresence>
        {centers && s.token && tokenOut && empty && !reduce && centers[from] != null && centers[to] != null && (
          <motion.span
            key={`${s.token.icon}-${step}-${cycle}`}
            className={`stage-token t-${s.token.icon === "plan" || s.token.icon === "link" ? "plan" : "file"}`}
            aria-hidden
            initial={{ x: centers[from], y: -6, opacity: 0, scale: 0.6, rotate: -20 }}
            animate={{
              x: [centers[from]!, (centers[from]! + centers[to]!) / 2, centers[to]!],
              y: [-6, -54, -4],
              opacity: [0, 1, 1, 1],
              scale: [0.6, 1.15, 0.85],
              rotate: [-20, 160, 360],
            }}
            exit={{ opacity: 0, scale: 0.3, transition: { duration: 0.12 } }}
            transition={{ duration: FLIGHT_MS / 1000, ease: [0.3, 0, 0.4, 1] }}
          >
            {s.token.icon === "plan" || s.token.icon === "note" ? (
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 5h8M4 8h8M4 11h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            ) : s.token.icon === "link" ? (
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M7 9.5a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.8.8M9 6.5a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.8-.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            ) : s.token.icon === "doc" ? (
              <b>[n]</b>
            ) : (
              <b>&lt;/&gt;</b>
            )}
          </motion.span>
        )}
      </AnimatePresence>

      {/* letters you type float up into the Planner */}
      {centers &&
        glyphs.map((g) => {
          const target = centers[first] ?? 0;
          const start = (centers[second] ?? 0) + g.x;
          return (
            <motion.span
              key={g.id}
              className="stage-glyph"
              aria-hidden
              initial={{ x: start, y: 70, opacity: 0, scale: 1.2 }}
              animate={{ x: [start, (start + target) / 2, target], y: [70, 4, -14], opacity: [0, 1, 0.2], scale: [1.2, 1, 0.4] }}
              transition={{ duration: 0.82, ease: "easeOut" }}
            >
              {g.ch}
            </motion.span>
          );
        })}
    </div>
  );
}
