"use client";

import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { useEffect, useRef, useState } from "react";

/*
 * First-visit intro for the landing pages (once per browser session).
 * 1. An inverted panel; a band in the brand colour opens at the left.
 * 2. The band runs across while a "loading /0-100" counter fills and the wordmark rises letter by letter.
 * 3. The letters drop out, the band floods the screen, and the panel wipes upward to reveal the page.
 * The inline script in app/layout.tsx sets <html data-intro="running"> before first paint, so the page
 * never flashes underneath; this component plays the timeline and then sets data-intro="done".
 */

export const INTRO_PATHS = ["/", "/how-it-works", "/features", "/built-with"];
export const INTRO_KEY = "intro-seen";
const WORD = "Agent Team";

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

  useEffect(() => {
    const el = root.current;
    const html = document.documentElement;
    if (!el || html.dataset.intro !== "running") return;

    gsap.registerPlugin(CustomEase);
    const snap = CustomEase.create("intro-snap", ".87,0,.13,1"); // slow, fast, slow
    const hop = CustomEase.create("intro-hop", "M0,0 C0.29,0 0.348,0.05 0.422,0.134 0.494,0.217 0.484,0.355 0.5,0.5 0.518,0.662 0.515,0.793 0.596,0.876 0.701,0.983 0.72,0.987 1,1");
    const page = document.querySelector<HTMLElement>(".landing");
    const count = el.querySelector<HTMLElement>(".intro-count b");
    const num = { v: 0 };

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

    const q = gsap.utils.selector(el);
    gsap.set(q(".intro-word span"), { y: 0, yPercent: 110 }); // replaces the CSS start offset
    const tl = gsap.timeline({ onComplete: finish });
    if (page) gsap.set(page, { scale: 0.96, transformOrigin: "50% 0%" });
    tl.to(q(".intro-band"), { clipPath: "polygon(0% 47%, 26% 47%, 26% 53%, 0% 53%)", duration: 0.8, ease: snap }, 0.2)
      .to(q(".intro-band"), { clipPath: "polygon(0% 47%, 100% 47%, 100% 53%, 0% 53%)", duration: 1.3, ease: snap }, 1.0)
      .to(num, { v: 100, duration: 1.3, ease: snap, onUpdate: () => count && (count.textContent = String(Math.round(num.v)).padStart(3, "0")) }, 1.0)
      .to(q(".intro-word span"), { yPercent: 0, duration: 0.9, stagger: 0.04, ease: "power4.out" }, 1.05)
      .to(q(".intro-word span"), { yPercent: 110, duration: 0.6, stagger: -0.03, ease: "power3.in" }, 2.35)
      .to(q(".intro-band"), { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", duration: 0.8, ease: snap }, 2.45)
      .to(q(".intro-meta"), { opacity: 0, duration: 0.2 }, 2.45)
      .to(el, { clipPath: "inset(0% 0% 100% 0%)", duration: 1.1, ease: hop }, 3.2);
    if (page) tl.to(page, { scale: 1, duration: 1.3, ease: "power3.inOut" }, 3.2);

    // a click skips straight to the page
    const skip = () => tl.progress(1);
    el.addEventListener("click", skip);
    return () => {
      el.removeEventListener("click", skip);
      tl.kill();
    };
  }, []);

  return (
    <div ref={root} className="intro" aria-hidden>
      <div className="intro-band">
        <span className="intro-meta intro-label">loading</span>
        <span className="intro-meta intro-count">/<b>000</b></span>
      </div>
      <p className="intro-word">
        {[...WORD].map((c, i) => (
          <span key={i}>{c === " " ? " " : c}</span>
        ))}
      </p>
    </div>
  );
}
