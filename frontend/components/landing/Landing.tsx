"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../AuthProvider";
import { GitHubIcon, Logo } from "../Icons";
import ThemePicker from "../ThemePicker";
import { CurtainLink, useCurtain } from "./Curtain";
import { StackCards, WordReveal } from "./parts";
import HeroPrompt from "./HeroPrompt";
import LiveGradient from "./LiveGradient";
import LiveRun from "./LiveRun";
import FeatureReel from "./FeatureReel";
import IntroLoader, { useIntroDone } from "./IntroLoader";
import { useLenis } from "./useLenis";
// ReactBits (reactbits.dev), copied in as source
import AnimatedContent from "../reactbits/AnimatedContent";
import Magnet from "../reactbits/Magnet";
import SplitText from "../reactbits/SplitText";
import ClickSpark from "../reactbits/ClickSpark";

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

export const PAGES = [
  { href: "/how-it-works", label: "How it works", line: "One task, four steps, as many rounds as it needs" },
  { href: "/features", label: "Features", line: "The app, the code and the proof that it works" },
  { href: "/built-with", label: "Built with", line: "The architecture, from your brief to the models" },
];

const REPO = "https://github.com/Jatin083/multi-agent-llm-team";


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
  // entrances wait until the first-visit intro has finished
  const ready = useIntroDone();
  const rise = (delay: number) => ({
    initial: reduced ? false : { opacity: 0, y: 12 },
    animate: ready ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.52, ease: EASE, delay },
  });

  return (
    <section ref={ref} className="hero-c grain">
      <LiveGradient />
      <div className="hero-c-inner">
        <div>
          {ready ? (
            <SplitText
              text="A small team of AI agents that ships tested code"
              tag="h1"
              className="display hero-c-title"
              splitType="words"
              effect="rise"
              trigger="load"
              mask
              delay={45}
              duration={0.7}
              ease="power3.out"
              textAlign="left"
            />
          ) : (
            <h1 className="display hero-c-title" style={{ visibility: "hidden" }}>A small team of AI agents that ships tested code</h1>
          )}
          <motion.p className="hero-c-lede" {...rise(0.65)}>
            Describe an app in one line. The Planner writes the steps, the Coder builds it, and the Reviewer runs the tests
            and sends it back until they pass. Then you open it in a new tab.
          </motion.p>
          <motion.div className="hero-c-ctas" {...rise(0.75)}>
            <HeroPrompt />
            <CurtainLink href="/how-it-works" className="hero-c-link">or see how it works first</CurtainLink>
          </motion.div>
          <motion.p className="mono hero-c-note" {...rise(0.95)}>Runs on Claude, OpenAI, Gemini or a free Groq model</motion.p>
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
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`cnav ${scrolled ? "is-scrolled" : ""}`}>
      <CurtainLink href="/" className="cnav-brand"><Logo size={26} /> Agent Team</CurtainLink>
      <nav aria-label="Pages">
        {PAGES.map((p) => (
          <CurtainLink key={p.href} href={p.href} aria-current={path === p.href ? "page" : undefined}>{p.label}</CurtainLink>
        ))}
      </nav>
      <div className="cnav-right">
        <a className="cnav-icon" href={REPO} target="_blank" rel="noopener noreferrer" aria-label="Agent Team on GitHub (opens in a new tab)" title="View the code on GitHub">
          <GitHubIcon />
        </a>
        <ThemePicker />
        {!user && <button className="cbtn cbtn-ghost" onClick={() => go("/login")}>Log in</button>}
        <Magnet padding={40} magnetStrength={8} maxOffset={6}>
          <button className="cbtn cbtn-primary" onClick={() => go(cta.to)}>{cta.label}</button>
        </Magnet>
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

/** ReactBits ClickSpark: a small burst of sparks in the theme's brand colour wherever you click. */
function Sparks({ children }: { children: React.ReactNode }) {
  const [color, setColor] = useState("#c8f135");
  useEffect(() => {
    const read = () => setColor(getComputedStyle(document.documentElement).getPropertyValue("--c-brand").trim() || "#c8f135");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return (
    <ClickSpark sparkColor={color} sparkSize={9} sparkRadius={20} sparkCount={8} sparkWidth={2} duration={380} easing="ease-out" style={{ height: "auto" }}>
      {children}
    </ClickSpark>
  );
}

function useCta() {
  const { user } = useAuth();
  return user ? { to: "/app", label: "Open the app" } : { to: "/register", label: "Start building" };
}

function Footer() {
  const { user } = useAuth();
  return (
    <footer className="cfoot">
      <div className="cfoot-top">
        <div className="cfoot-brand">
          <CurtainLink href="/" className="cfoot-logo"><Logo size={28} /> Agent Team</CurtainLink>
          <p>Three AI agents that plan, build and test small web apps. An MCA (AIML) project by Jatin.</p>
          <div className="cfoot-tools">
            <span className="cfoot-label">Theme</span>
            <ThemePicker direction="up" className="cfoot-tpick" />
            <a className="cfoot-gh" href={REPO} target="_blank" rel="noopener noreferrer" aria-label="Agent Team on GitHub (opens in a new tab)">
              <GitHubIcon /> GitHub
            </a>
          </div>
        </div>
        <nav className="cfoot-cols" aria-label="Footer">
          <div>
            <p className="cfoot-label">Product</p>
            <CurtainLink href="/">Home</CurtainLink>
            {PAGES.map((p) => <CurtainLink key={p.href} href={p.href}>{p.label}</CurtainLink>)}
          </div>
          <div>
            <p className="cfoot-label">Account</p>
            {user ? (
              <CurtainLink href="/app">Open the app</CurtainLink>
            ) : (
              <>
                <CurtainLink href="/login">Log in</CurtainLink>
                <CurtainLink href="/register">Create an account</CurtainLink>
              </>
            )}
          </div>
        </nav>
      </div>
      <div className="cfoot-bar">
        <span>MCA (AIML) · SGT University, Gurugram</span>
        <span>2026</span>
      </div>
      <p className="cfoot-mark" aria-hidden>Agent Team</p>
    </footer>
  );
}

/** Nav, a page's own content, the closing call to action and the footer. */
export function LandingShell({ children }: { children: React.ReactNode }) {
  const cta = useCta();
  useLenis();
  return (
    <>
    <IntroLoader />
    <Sparks>
    <div className="landing">
      <Nav cta={cta} />
      <main className="subpage">{children}<Close cta={cta} /></main>
      <Footer />
    </div>
    </Sparks>
    </>
  );
}

export function HowItWorks() {
  return (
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
  );
}

export function Features() {
  return (
        <section className="sec-paper grain" id="features">
          <div className="sec">
            <SectionHead kicker="Features" title="The app, the code and the proof that it works" />
            <FeatureReel />
          </div>
        </section>
  );
}

/** The architecture diagram, made with stack-diagram (github.com/caru-ini/stack-diagram).
 *  A self-contained HTML file in /public; dark themes load its dark variant. */
function StackDiagram() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => setDark(["night", "black", "aurora"].includes(document.documentElement.dataset.theme ?? ""));
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  const src = `/diagram/stack.html?embed${dark ? "#dark" : ""}`;
  const full = `/diagram/stack.html${dark ? "#dark" : ""}`;
  return (
    <figure className="diagram">
      <iframe
        key={src}
        src={src}
        title="Architecture: web app, FastAPI, LangGraph loop of Planner, Coder and Reviewer, and the free model APIs"
        loading="lazy"
      />
      <figcaption>
        <a href={full} target="_blank" rel="noopener">Open full size</a>
      </figcaption>
    </figure>
  );
}

export function BuiltWith() {
  return (
        <section className="sec" id="stack">
          <SectionHead kicker="Built with" title="Small parts that each do one job" />
          <StackDiagram />
          <div className="stackgrid">
            {[
              ["Interface", "Next.js, React, GSAP, Motion, Lenis"],
              ["Agents", "FastAPI and LangGraph"],
              ["Models", "Claude, OpenAI, Gemini, Groq or offline"],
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
  );
}

function Page() {
  const scrollTo = useLenis();
  const cta = useCta();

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
    <>
    <IntroLoader />
    <Sparks>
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

        <HowItWorks />
        <Features />
        <section className="sec explore">
          <SectionHead kicker="Built with" title="See how the team is built" />
          <CurtainLink href="/built-with" className="ccard explore-card explore-wide">
            <span className="explore-label">Architecture</span>
            <span className="explore-line">Next.js, FastAPI and a LangGraph loop of Planner, Coder and Reviewer on free Gemini and Groq models</span>
            <span className="explore-go" aria-hidden>→</span>
          </CurtainLink>
        </section>

        <Close cta={cta} />
      </main>
      <Footer />
    </div>
    </Sparks>
    </>
  );
}

export default Page;
