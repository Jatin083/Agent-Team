"use client";

import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../AuthProvider";
import { GitHubIcon, Logo } from "../Icons";
import Mascot from "../Mascot";
import MascotStage from "../MascotStage";
import Segmented from "../Segmented";
import ThemePicker from "../ThemePicker";
import { CurtainLink, useCurtain } from "./Curtain";
import { StackCards, WordReveal } from "./parts";
import HeroPrompt from "./HeroPrompt";
import FeatureReel from "./FeatureReel";
import HowRelay from "./HowRelay";
import HeroCrew from "./HeroCrew";
import CrewLoop from "./CrewLoop";
import CodeTasks from "./CodeTasks";
import IntroLoader, { useIntroDone } from "./IntroLoader";
import { useLenis } from "./useLenis";
// ReactBits (reactbits.dev), copied in as source
import AnimatedContent from "../reactbits/AnimatedContent";
import Magnet from "../reactbits/Magnet";
import SplitText from "../reactbits/SplitText";
import ClickSpark from "../reactbits/ClickSpark";

const EASE = [0.22, 1, 0.36, 1] as const;

const EXAMPLES = [
  "Market scans", "Literature reviews", "Tech comparisons", "Policy briefs", "Health questions", "Buying guides",
  "Competitor notes", "History explainers", "Exam prep", "And todo apps, in Code mode",
];

const STEPS = [
  {
    n: "01", who: "Search", title: "Your question becomes searches",
    text: "Search splits the question into focused sub-questions, runs a web search for each and reads the pages. Every URL is kept.",
    visual: (
      <ol className="v-plan">
        <li>what is a heat pump</li>
        <li>heat pump vs gas boiler running cost</li>
        <li>heat pump performance in cold climates</li>
        <li>heat pump grants 2026</li>
      </ol>
    ),
  },
  {
    n: "02", who: "Summarize", title: "Sources become notes",
    text: "Summarize reads each source, keeps the useful ones and drops thin, off-topic or duplicate pages, with the reason.",
    visual: (
      <div className="v-tests">
        <p><span className="ok">kept</span> [1] energy agency field study</p>
        <p><span className="ok">kept</span> [2] cold-climate trial results</p>
        <p><span className="bad">drop</span> [3] duplicate of [1]</p>
        <p><span className="bad">drop</span> [4] cookie banner, no text</p>
      </div>
    ),
  },
  {
    n: "03", who: "Writer + Critic", title: "A cited report, checked",
    text: "The Writer drafts a Markdown report with inline citations. The Critic checks coverage and citations, and sends it back to Search or Summarize when it falls short.",
    visual: (
      <div className="v-tests">
        <p>Running costs fall by about a third in mild climates [1, 2].</p>
        <p><span className="bad">gap</span> nothing on installation cost</p>
        <p className="v-back">Sent back to Search for round 2</p>
      </div>
    ),
  },
  {
    n: "04", who: "You", title: "Read, click, export",
    text: "Open the report, click any citation to jump to its source, copy it or download it as .md. Need code instead? Switch to Code mode.",
    visual: (
      <div className="v-open">
        <span className="v-open-main">Report</span>
        <span>Sources</span><span>Copy</span><span>Download .md</span>
      </div>
    ),
  },
];

export const PAGES = [
  { href: "/how-it-works", label: "How it works", line: "One question, four agents, as many rounds as it needs" },
  { href: "/features", label: "Features", line: "Cited reports, clickable sources, and a Code mode" },
  { href: "/built-with", label: "Built with", line: "The architecture, from your brief to the models" },
];

const REPO = "https://github.com/Jatin083/Agent-Team";


const HERO = {
  research: {
    title: ["Ask a question.", "Get a report that cites every claim."],
    lede: "Four agents search the web, take notes, write and check. The Critic sends a weak draft back until every claim has a source.",
  },
  code: {
    title: ["Describe an app.", "Get code that passed its tests."],
    lede: "Three agents plan it, write it and test it. The Reviewer sends failing code back until the tests pass, then you open it in a tab.",
  },
} as const;

function Hero() {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<"research" | "code">("research");
  const [brief, setBrief] = useState("");
  // entrances wait until the first-visit intro has finished: one orchestrated load, then motion only answers the switch
  const ready = useIntroDone();
  const rise = (delay: number) => ({
    initial: reduced ? false : { opacity: 0, y: 14 },
    animate: ready ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.6, ease: EASE, delay },
  });
  const swap = {
    initial: reduced ? false : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: reduced ? undefined : { opacity: 0, y: -8 },
    transition: { duration: 0.28, ease: EASE },
  };
  const copy = HERO[mode];

  return (
    <section className="hero-c grain">
      <div className="hero-c-inner">
        <div className="hero-c-text">
          <motion.div className="hero-c-mode" {...rise(0)}>
            <Segmented id="hero-mode" label="Crew" value={mode} onChange={setMode} options={[{ value: "research", label: "Research" }, { value: "code", label: "Code" }]} />
          </motion.div>
          <motion.h1 className="display hero-c-title" {...rise(0.08)} aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={mode} className="hero-c-lines" {...swap}>
                <span>{copy.title[0]}</span> <span>{copy.title[1]}</span>
              </motion.span>
            </AnimatePresence>
          </motion.h1>
          <motion.div className="hero-c-lede-wrap" {...rise(0.16)}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p key={mode} className="hero-c-lede" {...swap}>{copy.lede}</motion.p>
            </AnimatePresence>
          </motion.div>
          <motion.div className="hero-c-ctas" {...rise(0.24)}>
            <HeroPrompt mode={mode} onValue={setBrief} />
            <CurtainLink href="/how-it-works" className="hero-c-link">See how the crews work</CurtainLink>
          </motion.div>
        </div>
        <motion.div
          className="hero-c-art"
          initial={reduced ? false : { opacity: 0, y: 16 }}
          animate={ready ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode} {...swap}>
              {mode === "research" ? (
                <HeroCrew />
              ) : (
                <div className="hc hc-stage">
                  <MascotStage text={brief} mode="code" />
                  <CodeTasks />
                </div>
              )}
              <p className="lr-caption">
                {mode === "research"
                  ? "Draft 1 misses a topic, goes back to Search, and draft 2 is accepted"
                  : "The same crew you get in the app: Planner, Coder and Reviewer pass the work along"}
              </p>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

function SectionHead({ kicker, title, children }: { kicker?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="shead">
      <div>
        {kicker && <p className="mono shead-kicker">{kicker}</p>}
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
      <CurtainLink href="/" className="cnav-brand"><Logo size={26} /> Baton</CurtainLink>
      <nav aria-label="Pages">
        {PAGES.map((p) => (
          <CurtainLink key={p.href} href={p.href} aria-current={path === p.href ? "page" : undefined}>{p.label}</CurtainLink>
        ))}
      </nav>
      <div className="cnav-right">
        <a className="cnav-icon" href={REPO} target="_blank" rel="noopener noreferrer" aria-label="Baton on GitHub (opens in a new tab)" title="View the code on GitHub">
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
  const reduced = useReducedMotion();
  const [brief, setBrief] = useState("");
  const [mode, setMode] = useState<"research" | "code">("research");
  // one rise when the panel scrolls in
  const up = (d: number) => ({
    initial: reduced ? false : { opacity: 0, y: 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.4 },
    transition: { duration: 0.6, ease: EASE, delay: d },
  });
  return (
    <section className="close-c">
      <div className="close-c-inner">
        <div className="close-c-copy">
          <motion.h2 className="close-c-title" {...up(0)}>
            Give the crew its first question
          </motion.h2>
          <motion.p className="close-c-text" {...up(0.08)}>
            Ask a question in one line. The crew searches, reads, writes and checks, and a few minutes later you read a report with every claim cited.
          </motion.p>
          <motion.div className="close-c-links" {...up(0.16)}>
            <button className="close-c-link" onClick={() => go(user ? cta.to : "/login")}>
              {user ? "Open the app" : "Have an account? Log in"}
            </button>
          </motion.div>
        </div>
        {/* the moment: a working mini composer. The crew acts out the relay and reacts as you type,
            and the prompt carries your brief straight into the app */}
        <motion.div className="close-c-card" {...up(0.12)}>
          <div className="close-c-mode">
            <Segmented id="close-mode" label="Mode" value={mode} onChange={setMode} options={[{ value: "research", label: "Research" }, { value: "code", label: "Code" }]} />
          </div>
          <MascotStage text={brief} mode={mode} />
          <HeroPrompt id="close-task" onValue={setBrief} mode={mode} />
          <p className="close-c-note">{mode === "research" ? "a cited report in a few minutes" : "about 2 minutes a round"} · free models</p>
        </motion.div>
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
  return user ? { to: "/app", label: "Open the app" } : { to: "/register", label: "Start researching" };
}

const FOOT_CREW: { a: "search" | "summarizer" | "writer" | "critic" | "planner" | "coder" | "reviewer"; name: string }[] = [
  { a: "search", name: "Search" },
  { a: "summarizer", name: "Summarize" },
  { a: "writer", name: "Writer" },
  { a: "critic", name: "Critic" },
  { a: "planner", name: "Planner" },
  { a: "coder", name: "Coder" },
  { a: "reviewer", name: "Reviewer" },
];

/* The finish line: both crews stand on the line above the wordmark. Hover one and it cheers. */
function FootCrew() {
  const [hot, setHot] = useState<string | null>(null);
  return (
    <div className="cfoot-crew" aria-hidden onMouseLeave={() => setHot(null)}>
      {FOOT_CREW.map((m, i) => (
        <span key={m.a} className={`cfoot-mate${i === 4 ? " is-gap" : ""}`} onMouseEnter={() => setHot(m.a)}>
          <Mascot agent={m.a} size={44} mood={hot === m.a ? "happy" : "idle"} />
          <em>{m.name}</em>
        </span>
      ))}
    </div>
  );
}

function Footer() {
  const { user } = useAuth();
  return (
    <footer className="cfoot">
      <div className="cfoot-grid">
        <div className="cfoot-brand">
          <CurtainLink href="/" className="cfoot-logo" aria-label="Baton home">
            <Logo size={28} />
            <span>Baton</span>
          </CurtainLink>
          <p className="cfoot-about">Pass a question or an app brief to a crew of AI agents. Each one does its part and hands it on, and nothing comes back until it is cited or tested.</p>
        </div>
        <nav aria-label="Product">
          <p className="cfoot-label">Product</p>
          <ul className="cfoot-list">
            <li><CurtainLink href="/">Home</CurtainLink></li>
            {PAGES.map((p) => (
              <li key={p.href}><CurtainLink href={p.href}>{p.label}</CurtainLink></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Crews">
          <p className="cfoot-label">Crews</p>
          <ul className="cfoot-list">
            <li><CurtainLink href="/app?mode=research">Research crew</CurtainLink></li>
            <li><CurtainLink href="/app?mode=code">Code crew</CurtainLink></li>
          </ul>
        </nav>
        <nav aria-label="Account">
          <p className="cfoot-label">Account</p>
          <ul className="cfoot-list">
            {user ? (
              <li><CurtainLink href="/app">Open the app</CurtainLink></li>
            ) : (
              <>
                <li><CurtainLink href="/login">Log in</CurtainLink></li>
                <li><CurtainLink href="/register">Create an account</CurtainLink></li>
              </>
            )}
          </ul>
        </nav>
      </div>
      <div className="cfoot-bar">
        <span>Made by Jatin for MCA (AIML), SGT University, 2026</span>
        <div className="cfoot-tools">
          <div className="cfoot-theme">
            <span>Theme</span>
            <ThemePicker direction="up" className="cfoot-tpick" />
          </div>
          <a className="cfoot-gh" href={REPO} target="_blank" rel="noopener noreferrer" aria-label="Baton on GitHub (opens in a new tab)">
            <GitHubIcon size={16} /> GitHub
          </a>
        </div>
      </div>
      <div className="cfoot-finish">
        <FootCrew />
        <p className="cfoot-mark" aria-hidden>Baton</p>
      </div>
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
          <SectionHead title="One question, four agents, as many rounds as it needs" />
          <div className="rsteps">
            {STEPS.map((s) => (
              <article key={s.n} className="rstep">
                <span className="mono shead-kicker">{s.n} · {s.who}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <div className="rstep-visual">{s.visual}</div>
              </article>
            ))}
          </div>
          <SectionHead title="Code mode: one brief, three agents, tested before you see it" />
          <HowRelay />
        </section>
  );
}

export function Features() {
  return (
        <section className="sec-paper grain" id="features">
          <div className="sec">
            <SectionHead title="Cited reports, clickable sources, and a Code mode" />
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
        title="Architecture: web app, FastAPI, LangGraph loop of Search, Summarize, Writer and Critic, web search, and the free model APIs"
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
          <SectionHead title="Small parts that each do one job" />
          <CrewLoop />
          <StackDiagram />
          <div className="stackgrid">
            {[
              ["Interface", "Next.js, React, GSAP, Motion, Lenis"],
              ["Agents", "FastAPI and LangGraph, two crews"],
              ["Search", "DuckDuckGo (ddgs) or Tavily"],
              ["Models", "Gemini, Groq, Cerebras, OpenRouter or offline"],
              ["Storage", "SQLite: tasks, sources, reports"],
            ].map(([k, v], i) => (
              <div key={k} className="stackcell">
                <span className="stackbar" style={{ background: ["var(--c-brand)", "var(--c-brand-2)", "var(--c-sun)", "var(--c-deep)", "var(--a-writer)"][i] }} />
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
        <Hero />

        <section className="marq" aria-label="Things people research with it">
          <ul className="marq-track">
            {[...EXAMPLES, ...EXAMPLES].map((t, i) => (
              <li key={i} aria-hidden={i >= EXAMPLES.length}><span className="kdot" />{t}</li>
            ))}
          </ul>
        </section>

        <WordReveal
          text="One model answers from memory and hopes it is right. Baton passes it along a crew that searches, reads, cites and checks, and keeps going until the report holds up."
          highlight={["searches", "cites", "checks", "holds"]}
        />

        <HowItWorks />
        <Features />
        <section className="sec explore">
          <SectionHead title="See how the team is built" />
          <CurtainLink href="/built-with" className="ccard explore-card explore-wide">
            <span className="explore-label">Architecture</span>
            <span className="explore-line">Next.js, FastAPI and a LangGraph loop of Search, Summarize, Writer and Critic on free Gemini and Groq models</span>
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
