"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";
import ResearchFlow from "@/components/ResearchFlow";
import Mascot from "../Mascot";

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin, useGSAP);

/*
 * The "How it works" page, told differently from the home section:
 * 1. A loop diagram whose path draws itself, with a dot running the relay (GSAP MotionPath).
 * 2. A pinned section that scrolls sideways through four chapters; each chapter's artifact builds
 *    itself as the chapter slides in (ScrollTrigger with containerAnimation).
 * 3. A "when a test fails" timeline whose line draws with the scroll.
 */

const EASE = "power3.out";

const CHAPTERS = [
  {
    n: "01",
    who: "You",
    title: "Write one line",
    text: "In Code mode, describe the app the way you would to a friend. No spec, no setup, no file names.",
    out: ["A brief, saved with the task", "The number of rounds the team may try"],
  },
  {
    n: "02",
    who: "Planner",
    title: "The brief becomes a plan",
    text: "The Planner decides the files, what each one does, what to check and which tests to write.",
    out: ["plan.md with numbered steps", "A design direction for the page"],
  },
  {
    n: "03",
    who: "Coder",
    title: "The plan becomes files",
    text: "The Coder writes a small web app that opens in any browser, plus the unit tests for its logic.",
    out: ["index.html, style.css, app.js, logic.js", "logic.test.js for node --test"],
  },
  {
    n: "04",
    who: "Reviewer",
    title: "The tests decide",
    text: "The Reviewer checks every file and runs the tests. Anything that fails goes back with the reason.",
    out: ["A test report for every round", "Approved, or sent back to the Coder"],
  },
];

function Artifact({ i }: { i: number }) {
  if (i === 0)
    return (
      <div className="hw-art hw-brief">
        <p className="hw-file">New task</p>
        <div className="hw-input">
          <span className="hw-typed">A habit tracker that remembers my streak</span>
          <i className="hw-caret" />
        </div>
        <div className="hw-row">
          <span className="hw-chip">Rounds 3</span>
          <span className="hw-btn">Start build</span>
        </div>
      </div>
    );
  if (i === 1)
    return (
      <div className="hw-art">
        <p className="hw-file">plan.md</p>
        <ol className="hw-plan">
          {["Keep the streak rules in logic.js", "Build the page in index.html", "Save habits in the browser", "Test the streak math in logic.test.js"].map((l, k) => (
            <li key={l} className="hw-item">
              <span>{k + 1}</span>
              {l}
            </li>
          ))}
        </ol>
      </div>
    );
  if (i === 2)
    return (
      <div className="hw-art hw-dark">
        <p className="hw-file">logic.js</p>
        {[
          ["export function", " streak(days) {"],
          ["  let", " count = 0;"],
          ["  for", " (const d of [...days].reverse()) {"],
          ["    if", " (!d.done) break;"],
          ["", "    count++;"],
          ["  }", ""],
          ["  return", " count;"],
          ["}", ""],
        ].map(([k, r], j) => (
          <code key={j} className="hw-item">
            <b>{k}</b>
            {r}
          </code>
        ))}
      </div>
    );
  return (
    <div className="hw-art hw-dark">
      <p className="hw-file">node --test</p>
      {[
        ["ok", "counts a 5 day streak"],
        ["ok", "stops at a missed day"],
        ["not ok", "handles an empty list"],
        ["ok", "keeps the order"],
      ].map(([s, t]) => (
        <code key={t} className={`hw-item ${s === "ok" ? "pass" : "fail"}`}>
          <b>{s}</b> {t}
        </code>
      ))}
      <p className="hw-item hw-verdict">1 failing. Sent back to the Coder with the reason.</p>
    </div>
  );
}

const ROUNDS = [
  { r: "Round 1", t: "3 of 4 tests pass", d: "An empty habit list throws. The Reviewer sends the failing test and the reason back.", bad: true },
  { r: "Round 2", t: "The Coder fixes only that", d: "It starts from the last version, adds the empty-list check and keeps everything else.", bad: false },
  { r: "Round 3", t: "4 of 4 pass, approved", d: "The Reviewer approves. You open the app, read the code or see what changed between rounds.", bad: false },
];

export default function HowPage() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // 1. the hero title and the loop diagram
        gsap.from(".hw-hero .hw-word", { yPercent: 110, duration: 0.9, ease: "power4.out", stagger: 0.06, delay: 0.1 });
        gsap.from(".hw-hero .hw-lede", { y: 16, opacity: 0, duration: 0.7, ease: EASE, delay: 0.5 });
        const path = document.querySelector<SVGPathElement>(".hw-path");
        if (path) {
          const len = path.getTotalLength();
          gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.8, ease: "power2.inOut", delay: 0.4 });
        }
        gsap.from(".hw-node", { scale: 0.4, opacity: 0, duration: 0.6, ease: "back.out(2)", stagger: 0.18, delay: 0.5 });
        gsap.from(".hw-back", { opacity: 0, duration: 0.6, delay: 1.8 });
        gsap.to(".hw-dot", {
          motionPath: { path: ".hw-path", align: ".hw-path", alignOrigin: [0.5, 0.5] },
          duration: 4,
          ease: "power1.inOut",
          repeat: -1,
          repeatDelay: 0.6,
          delay: 2.2,
        });

        // 3. the retry timeline: the line draws with the scroll, each round rises as the line reaches it
        gsap.fromTo(".hw-tl-line i", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".hw-tl", start: "top 70%", end: "bottom 60%", scrub: true } });
        gsap.utils.toArray<HTMLElement>(".hw-round").forEach((el) =>
          gsap.from(el, { x: 24, opacity: 0, duration: 0.6, ease: EASE, scrollTrigger: { trigger: el, start: "top 75%" } }),
        );
      });

      // 2. sideways chapters, on wide screens only (phones read them stacked)
      mm.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
        const track = document.querySelector<HTMLElement>(".hw-track");
        const pin = document.querySelector<HTMLElement>(".hw-pin");
        if (!track || !pin) return;
        const distance = () => track.scrollWidth - pin.clientWidth;
        const slide = gsap.to(track, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: { trigger: pin, start: "top 80px", end: () => "+=" + distance(), pin: true, scrub: 0.6, invalidateOnRefresh: true },
        });
        // the progress bar under the chapters
        gsap.fromTo(".hw-progress i", { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { trigger: pin, start: "top 80px", end: () => "+=" + distance(), scrub: true } });
        // each chapter builds its artifact as it slides in
        gsap.utils.toArray<HTMLElement>(".hw-chapter").forEach((ch) => {
          gsap.from(ch.querySelectorAll(".hw-item"), {
            y: 14,
            opacity: 0,
            duration: 0.5,
            ease: EASE,
            stagger: 0.08,
            scrollTrigger: { trigger: ch, containerAnimation: slide, start: "left 70%" },
          });
          gsap.from(ch.querySelector(".hw-copy"), {
            x: 40,
            opacity: 0,
            duration: 0.7,
            ease: EASE,
            scrollTrigger: { trigger: ch, containerAnimation: slide, start: "left 80%" },
          });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  // the first-visit intro scales the page while it runs; measure again once it is done
  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("intro:done", refresh);
    return () => window.removeEventListener("intro:done", refresh);
  }, []);

  return (
    <div ref={root} className="hw">
      <section className="hw-hero sec">
        <h1 className="hw-title">
          {"From one question to a cited report".split(" ").map((w, i) => (
            <span key={i}>
              <span className="hw-mask">
                <span className="hw-word">{w}</span>
              </span>{" "}
            </span>
          ))}
        </h1>
        <p className="hw-lede">Four agents pass the work along a LangGraph workflow. When the Critic finds a gap or a weak citation, the work goes back to Search or Summarize, and nothing reaches you until the report holds up.</p>
        <ResearchFlow className="hw-rflow" />
        <ol className="hw-rsteps">
          <li><b>Search</b> splits your question into sub-questions, searches the web (DuckDuckGo, or Tavily with a key) and reads each page.</li>
          <li><b>Summarize</b> keeps strong sources, drops weak or duplicate ones with a reason, and writes notes with key facts.</li>
          <li><b>Writer</b> drafts a Markdown report with sections, inline citations [n] and a sources list.</li>
          <li><b>Critic</b> scores coverage and citations. Missing topics go back to Search, thin notes back to Summarize, at most MAX_ITER rounds.</li>
        </ol>
        <h2 className="hw-code-title">Code mode: Planner, Coder, Reviewer</h2>
        <p className="hw-lede">Switch to Code mode and the second crew builds a small web app. When a test fails, the work goes back to the Coder.</p>

        <div className="hw-loop" aria-hidden>
          <svg viewBox="0 0 1000 220" preserveAspectRatio="none">
            <path className="hw-path" d="M80 110 C 200 20, 300 20, 380 110 S 560 200, 640 110 S 820 20, 920 110" fill="none" />
            <path className="hw-back" d="M640 182 C 600 250, 420 250, 380 182" fill="none" />
            <circle className="hw-dot" r="7" cx="80" cy="110" />
          </svg>
          {[
            { a: "planner", x: 8, label: "Planner" },
            { a: "coder", x: 38, label: "Coder" },
            { a: "reviewer", x: 64, label: "Reviewer" },
          ].map((n) => (
            <div key={n.a} className="hw-node" style={{ left: `${n.x}%` }}>
              <Mascot agent={n.a as "planner" | "coder" | "reviewer"} mood="idle" size={64} />
              <span>{n.label}</span>
            </div>
          ))}
          <div className="hw-node hw-you" style={{ left: "92%" }}>
            <span className="hw-you-box">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M3 8h18M7 6h.01M10 6h.01" />
              </svg>
            </span>
            <span>You</span>
          </div>
          <span className="hw-back-label">fails go back</span>
        </div>
      </section>

      <section className="hw-pin">
        <div className="hw-track">
          {CHAPTERS.map((c, i) => (
            <article key={c.n} className="hw-chapter">
              <div className="hw-copy">
                <p className="hw-n">
                  {c.n} · {c.who}
                </p>
                <h2>{c.title}</h2>
                <p>{c.text}</p>
                <ul>
                  {c.out.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </div>
              <Artifact i={i} />
            </article>
          ))}
        </div>
        <div className="hw-progress" aria-hidden>
          <i />
        </div>
      </section>

      <section className="hw-tl sec">
        <h2 className="hw-tl-title">Nothing ships until the tests pass</h2>
        <div className="hw-tl-body">
          <div className="hw-tl-line" aria-hidden>
            <i />
          </div>
          <ol>
            {ROUNDS.map((r) => (
              <li key={r.r} className={`hw-round${r.bad ? " bad" : ""}`}>
                <span className="hw-round-dot" aria-hidden />
                <p className="hw-round-n">{r.r}</p>
                <h3>{r.t}</h3>
                <p>{r.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
