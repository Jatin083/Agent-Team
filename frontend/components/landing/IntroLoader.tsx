"use client";

import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { useEffect, useRef, useState } from "react";
import Mascot, { Mood } from "../Mascot";

/*
 * First-visit intro for the landing pages (once per browser session): the relay boots up.
 * The research crew pops in on a line; a progress line runs from Search to Summarize to the Writer to the Critic, each
 * one gets to work as the line reaches it, the tests pass, the crew hops, and the panel closes like an
 * iris to reveal the page. It is drawn from the theme's own colours, so it matches every theme.
 * The inline script in app/layout.tsx sets <html data-intro="running"> before first paint, so the page
 * never flashes underneath; this component plays the timeline and then sets data-intro="done".
 */

export const INTRO_PATHS = ["/", "/how-it-works", "/features", "/built-with"];
export const INTRO_KEY = "intro-seen";

const CREW = ["search", "summarizer", "writer", "critic"] as const;
const STATUS = ["starting the crew", "searching the web", "taking notes", "writing the report", "checking citations", "every claim cited"];

/** true once the intro has finished (or was never shown), so page entrances can wait for it */
export function useIntroDone() {
  const [done, setDone] = useState(true);
  useEffect(() => {
    const read = () => setDone(document.documentElement.dataset.intro !== "running");
    read();
    window.addEventListener("intro:done", read);
    return () => window.removeEventListener("intro:done", read);
  }, []);
  return done;
}

export default function IntroLoader() {
  const root = useRef<HTMLDivElement>(null);
  // 0 nobody working yet, 1 Search, 2 Summarize, 3 Writer, 4 Critic, 5 all done
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const el = root.current;
    const html = document.documentElement;
    if (!el || html.dataset.intro !== "running") return;

    gsap.registerPlugin(CustomEase);
    const snap = CustomEase.create("intro-snap", ".87,0,.13,1"); // slow, fast, slow
    const page = document.querySelector<HTMLElement>(".landing");
    const q = gsap.utils.selector(el);

    const finish = () => {
      try {
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {
        /* private mode: it just plays again next time */
      }
      html.dataset.intro = "done";
      window.dispatchEvent(new Event("intro:done"));
      if (page) gsap.set(page, { clearProps: "transform,transformOrigin" });
    };

    // calm, critically damped arrivals; the only overshoot is the check, a moment of success
    gsap.set(q(".intro-mate"), { y: 10, scale: 0.92, opacity: 0 });
    gsap.set(q(".intro-fill"), { scaleX: 0 });
    gsap.set(q(".intro-check"), { scale: 0, opacity: 0 });
    if (page) gsap.set(page, { scale: 0.98, transformOrigin: "50% 30%" });

    const tl = gsap.timeline({ onComplete: finish });
    tl.to(q(".intro-mate"), { y: 0, scale: 1, opacity: 1, duration: 0.6, ease: "power3.out", stagger: 0.08 }, 0.1)
      .to(q(".intro-line"), { opacity: 1, duration: 0.3 }, 0.2)
      // the line runs the relay; each agent starts work as it arrives
      .to(q(".intro-fill"), { scaleX: 1, duration: 1.5, ease: snap }, 0.45)
      .call(() => setStage(1), [], 0.45)
      .call(() => setStage(2), [], 0.82)
      .call(() => setStage(3), [], 1.2)
      .call(() => setStage(4), [], 1.58)
      .call(() => setStage(5), [], 2.0)
      // the happy mood's own CSS hop plays here (staggered in chat.css), so no extra bounce on top
      .to(q(".intro-check"), { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(1.6)" }, 2.0)
      // the panel closes like an iris and the page settles in behind it
      .to(el, { clipPath: "circle(0% at 50% 50%)", duration: 0.75, ease: snap }, 2.75);
    if (page) tl.to(page, { scale: 1, duration: 0.9, ease: "power3.out" }, 2.8);

    // a click skips straight to the page
    const skip = () => tl.progress(1);
    el.addEventListener("click", skip);
    return () => {
      el.removeEventListener("click", skip);
      tl.kill();
    };
  }, []);

  const mood = (i: number): Mood => (stage === CREW.length + 1 ? "happy" : stage === i + 1 ? "work" : stage > i + 1 ? "happy" : "idle");

  return (
    <div ref={root} className="intro" aria-hidden>
      <div className="intro-stage">
        <div className="intro-crew">
          <div className="intro-line">
            <i className="intro-fill" />
          </div>
          {CREW.map((a, i) => (
            <div key={a} className={`intro-mate${stage === i + 1 ? " on" : ""}`}>
              <Mascot agent={a} mood={mood(i)} size={64} />
              {a === "critic" && (
                <span className="intro-check">
                  <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                </span>
              )}
            </div>
          ))}
        </div>
        <p className="intro-status">
          <span key={stage}>{STATUS[stage]}</span>
        </p>
        <p className="intro-name">Baton</p>
      </div>
    </div>
  );
}
