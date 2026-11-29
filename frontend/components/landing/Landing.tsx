"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../AuthProvider";
import { Logo } from "../Icons";
import ThemePicker from "../ThemePicker";
import { useCurtain } from "./Curtain";
import { BlurIn, Spotlight, StackCards, WordReveal } from "./parts";
import HeroPrompt from "./HeroPrompt";
import LiveGradient from "./LiveGradient";
import LiveRun from "./LiveRun";
import { useLenis } from "./useLenis";

const EASE = [0.22, 1, 0.36, 1] as const;

const EXAMPLES = [
  "Todo apps", "Calculators", "Pomodoro timers", "Bill splitters", "Quiz games", "Habit trackers",
  "Markdown previewers", "Unit converters", "Flashcards", "Book managers",
];

const STEPS = [
  {
    n: "01", who: "Planner", title: "Your task becomes a plan",
    text: "The Planner reads what you asked for and writes the steps: which files, what to check, what to test.",
    visual: (
      <ol className="v-plan">
        <li>Keep the rules in logic.js</li>
        <li>Build the page in index.html and app.js</li>
        <li>Save the list in the browser</li>
        <li>Write tests in logic.test.js</li>
      </ol>
    ),
  },
  {
    n: "02", who: "Coder", title: "The plan becomes a working app",
    text: "The Coder writes a small web app that opens in any browser. No build step and nothing to install.",
    visual: (
      <pre className="v-code">
        <b>function</b> addTodo(todos, title) {"{\n  "}
        <b>if</b> (!title.trim()) <b>throw</b> <i>new Error(&quot;Title must not be empty&quot;)</i>;{"\n  "}
        <b>return</b> [...todos, {"{"} id: nextId(todos), title {"}"}];{"\n}"}
      </pre>
    ),
  },
  {
    n: "03", who: "Reviewer", title: "The tests decide, not the model",
    text: "The Reviewer checks every file and runs the unit tests. A failing test sends the code back with the reason.",
    visual: (
      <div className="v-tests">
        <p><span className="ok">pass</span> adds a todo</p>
        <p><span className="ok">pass</span> toggles done</p>
        <p><span className="bad">fail</span> rejects an empty title</p>
        <p className="v-back">Sent back to the Coder for round 2</p>
      </div>
    ),
  },
  {
    n: "04", who: "You", title: "You open it in a new tab",
    text: "Once the tests pass, open the app, read the code, see what changed between rounds, or download the project.",
    visual: (
      <div className="v-open">
        <span className="v-open-main">Open app</span>
        <span>Code</span><span>Changes</span><span>Download .zip</span>
      </div>
    ),
  },
];

const SMALL = [
  ["Line-by-line changes", "See what the Coder fixed after each review"],
  ["Ask for more", "Type “add a dark mode” and the team goes another round"],
  ["Your own history", "Every task saved to your account"],
  ["Three model providers", "Claude, OpenAI or Gemini, or offline with no key"],
];

function Hero({ cta }: { cta: { to: string; label: string } }) {
  const go = useCurtain();
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  // Parallax: the window and the run card drift at different speeds as the hero leaves.
  const still = reduced || !wide;
  const yCard = useTransform(scrollYProgress, [0, 1], [0, still ? 0 : -80]);
  const rise = (delay: number) => ({
    initial: reduced ? false : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.52, ease: EASE, delay },
  });

  return (
    <section ref={ref} className="hero-c grain">
      <LiveGradient />
      <div className="hero-c-inner">
        <div>
          <motion.p className="mono hero-c-kicker" {...rise(0)}>
            <span className="kdot" /> Planner, Coder and Reviewer agents
          </motion.p>
          <BlurIn text="A small team of AI agents that ships tested code" className="display hero-c-title" delay={0.1} />
          <motion.p className="hero-c-lede" {...rise(0.65)}>
            Describe an app in one line. The Planner writes the steps, the Coder builds it, and the Reviewer runs the tests
            and sends it back until they pass. Then you open it in a new tab.
          </motion.p>
          <motion.div className="hero-c-ctas" {...rise(0.75)}>
            <HeroPrompt />
            <a href="#how" className="hero-c-link">or see how it works first</a>
          </motion.div>
          <motion.p className="mono hero-c-note" {...rise(0.95)}>Works offline with a mock model. No key needed to try it.</motion.p>
        </div>
        <motion.div
          className="hero-c-art"
          style={{ y: yCard }}
          initial={reduced ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.2 }}
        >
          <LiveRun />
          <p className="lr-caption">Round 1 fails a test, goes back to the Coder, and round 2 passes.</p>
        </motion.div>
      </div>
    </section>
  );
}

function SectionHead({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="shead">
      <div>
        <p className="mono shead-kicker">{kicker}</p>
        <h2 className="display">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Nav({ cta }: { cta: { to: string; label: string } }) {
  const go = useCurtain();
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`cnav ${scrolled ? "is-scrolled" : ""}`}>
      <Link href="/" className="cnav-brand"><Logo size={26} /> Agent Team</Link>
      <nav aria-label="Sections">
        <a href="#how">How it works</a>
        <a href="#features">Features</a>
        <a href="#stack">Built with</a>
      </nav>
      <div className="cnav-right">
        <ThemePicker />
        {!user && <button className="cbtn cbtn-ghost" onClick={() => go("/login")}>Log in</button>}
        <button className="cbtn cbtn-primary" onClick={() => go(cta.to)}>{cta.label}</button>
      </div>
    </header>
  );
}

function Close({ cta }: { cta: { to: string; label: string } }) {
  const go = useCurtain();
  const { user } = useAuth();
  return (
    <section className="close-c">
      <div className="close-c-inner halftone">
        <LiveGradient className="lg-close" intensity={1.4} />
        <span className="close-c-mark"><Logo size={40} /></span>
        <h2 className="display">Give the team its first task</h2>
        <p>Create an account and describe an app. You will be looking at a tested version a few seconds later.</p>
        <div className="close-c-ctas">
          <button className="cbtn cbtn-lg cbtn-paper" onClick={() => go(cta.to)}>{cta.label} <span className="arrow" aria-hidden>→</span></button>
          {!user && <button className="cbtn cbtn-lg cbtn-outline-light" onClick={() => go("/login")}>Log in</button>}
        </div>
      </div>
    </section>
  );
}

function Page() {
  const { user } = useAuth();
  const scrollTo = useLenis();
  const cta = user ? { to: "/app", label: "Open the app" } : { to: "/register", label: "Start building" };

  // In-page links scroll smoothly through Lenis.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      scrollTo(a.getAttribute("href")!);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [scrollTo]);

  return (
    <div className="landing">
      <Nav cta={cta} />
      <main>
        <Hero cta={cta} />

        <section className="marq" aria-label="Things people build with it">
          <ul className="marq-track">
            {[...EXAMPLES, ...EXAMPLES].map((t, i) => (
              <li key={i} aria-hidden={i >= EXAMPLES.length}><span className="kdot" />{t}</li>
            ))}
          </ul>
        </section>

        <WordReveal
          text="One model writes code and hopes it works. Agent Team plans it, builds it and tests it, and keeps going until the tests pass."
          highlight={["plans", "builds", "tests", "pass"]}
        />

        <section className="sec" id="how">
          <SectionHead kicker="How it works" title="One task, four steps, as many rounds as it needs" />
          <StackCards
            items={STEPS}
            render={(s) => (
              <article className="step">
                <div className="step-copy">
                  <p className="mono step-n">{s.n} · {s.who}</p>
                  <h3 className="display">{s.title}</h3>
                  <p>{s.text}</p>
                </div>
                <div className="step-visual">{s.visual}</div>
              </article>
            )}
          />
        </section>

        <section className="sec-paper grain" id="features">
          <div className="sec">
            <SectionHead kicker="Features" title="The app, the code and the proof that it works" />
            <div className="feat">
              <Spotlight className="ccard feat-main">
                <p className="mono shead-kicker">Live preview</p>
                <h3>Run the app next to the chat</h3>
                <p>It runs in a sandbox beside the conversation. One click opens it in its own browser tab.</p>
                <div className="feat-tests">
                  <span className="feat-score display">5/5</span>
                  <span>tests passed on round 2, with the full output one click away</span>
                </div>
              </Spotlight>
              <ul className="ccard feat-list">
                {SMALL.map(([title, line]) => (
                  <li key={title}>
                    <span className="kdot" />
                    <span>
                      <b>{title}</b>
                      <small>{line}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="sec" id="stack">
          <SectionHead kicker="Built with" title="Small parts that each do one job" />
          <div className="stackgrid">
            {[
              ["Interface", "Next.js, React, GSAP, Motion, Lenis"],
              ["Agents", "FastAPI and LangGraph"],
              ["Models", "Claude, OpenAI, Gemini or offline"],
              ["Storage", "SQLite"],
            ].map(([k, v], i) => (
              <div key={k} className="stackcell">
                <span className="stackbar" style={{ background: ["var(--c-brand)", "var(--c-brand-2)", "var(--c-sun)", "var(--c-deep)"][i] }} />
                <span className="mono shead-kicker">{k}</span>
                <span className="stackval">{v}</span>
              </div>
            ))}
          </div>
        </section>

        <Close cta={cta} />
      </main>
      <footer className="cfoot">
        <span>Multi-Agent LLM Team, an MCA (AIML) project by Jatin, SGT University.</span>
        <a href="https://github.com/Jatin083" target="_blank" rel="noopener noreferrer">GitHub</a>
      </footer>
    </div>
  );
}

export default Page;
