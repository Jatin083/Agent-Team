"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Smooth wheel scrolling for the landing page, driven by GSAP's ticker so
 * ScrollTrigger and Lenis read the same scroll position every frame.
 * Off under reduced motion; touch keeps native scrolling.
 */
export function useLenis() {
  const ref = useRef<Lenis | null>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const lenis = new Lenis({ duration: 1.05, easing: (t) => 1 - Math.pow(1 - t, 3), smoothWheel: true });
    ref.current = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // re-measure whenever the page height changes (sections opening, the diagram loading), so the
    // scroll limit never lags behind and the page always scrolls to the very bottom
    // (html and body are fixed at 100% height here, so watch the page content itself)
    const ro = new ResizeObserver(() => lenis.resize());
    document.querySelectorAll(".landing, main").forEach((el) => ro.observe(el));
    return () => {
      ro.disconnect();
      gsap.ticker.remove(tick);
      lenis.destroy();
      ref.current = null;
    };
  }, []);

  /** Scrolls to an in-page anchor, smoothly when Lenis runs. */
  return (target: string) => {
    const el = document.querySelector(target) as HTMLElement | null;
    if (!el) return;
    if (ref.current) ref.current.scrollTo(el, { offset: -64 });
    else el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
  };
}
