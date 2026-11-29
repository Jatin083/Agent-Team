"use client";

import { motion, MotionValue, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

/** Headline whose words arrive out of a blur, one after another. */
export function BlurIn({ text, className = "", delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  const words = text.split(" ");
  return (
    <h1 className={className} aria-label={text}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="blur-word"
          initial={reduced ? false : { opacity: 0, filter: "blur(14px)", y: 14 }}
          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: delay + i * 0.07 }}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </h1>
  );
}

function Word({ word, progress, range, accent }: { word: string; progress: MotionValue<number>; range: [number, number]; accent: boolean }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  return (
    <motion.span style={{ opacity }} className={accent ? "reveal-accent" : undefined}>
      {word}{" "}
    </motion.span>
  );
}

/** A sentence that fills in word by word as you scroll past it (sticky). */
export function WordReveal({ text, highlight = [] }: { text: string; highlight?: string[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const words = text.split(" ");
  if (reduced) {
    return (
      <section className="reveal reveal-static" aria-label="Why a team">
        <p className="reveal-text">{text}</p>
      </section>
    );
  }
  return (
    <section ref={ref} className="reveal" aria-label="Why a team">
      <div className="reveal-sticky">
        <p className="reveal-text" aria-label={text}>
          {words.map((w, i) => {
            const start = (i / words.length) * 0.85;
            const end = start + (1.6 / words.length) * 0.85;
            return <Word key={i} word={w} progress={scrollYProgress} range={[start, end]} accent={highlight.includes(w.replace(/[.,]/g, ""))} />;
          })}
        </p>
      </div>
    </section>
  );
}

function StackCard({ i, n, progress, children }: { i: number; n: number; progress: MotionValue<number>; children: React.ReactNode }) {
  // Each card scales down a little as the next one slides over it.
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - i) * 0.035]);
  return (
    <div className="stack-slot" style={{ top: `calc(96px + ${i * 22}px)` }}>
      <motion.div className="stack-card" style={{ scale }}>
        {children}
      </motion.div>
    </div>
  );
}

/** Cards that pin and stack as you scroll; plain list under reduced motion. */
export function StackCards<T>({ items, render }: { items: T[]; render: (item: T, i: number) => React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  if (reduced) return <div className="stack-static">{items.map((it, i) => <div key={i} className="stack-card">{render(it, i)}</div>)}</div>;
  return (
    <div ref={ref} className="stack">
      {items.map((it, i) => (
        <StackCard key={i} i={i} n={items.length} progress={scrollYProgress}>
          {render(it, i)}
        </StackCard>
      ))}
    </div>
  );
}

/** A card with a soft light that follows the pointer. */
export function Spotlight({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={`spotlight ${className}`}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
      }}
    >
      {children}
    </div>
  );
}
