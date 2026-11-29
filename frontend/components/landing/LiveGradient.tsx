"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef } from "react";

/*
 * A soft single-colour gradient: blurred blobs in lighter and darker tones of the theme's --grad colour.
 * Each blob drifts slowly on its own (CSS) and leans toward the pointer (spring),
 * with a different depth so the layers move apart. Static under reduced motion.
 */
const BLOBS = [
  { color: "var(--grad)", size: "62vw", x: "58%", y: "-18%", depth: 60, drift: "lg-drift-a 26s" },
  { color: "color-mix(in srgb, var(--grad) 55%, white)", size: "40vw", x: "70%", y: "36%", depth: 110, drift: "lg-drift-b 31s" },
  { color: "color-mix(in srgb, var(--grad) 70%, black)", size: "34vw", x: "34%", y: "52%", depth: 150, drift: "lg-drift-c 23s" },
  { color: "color-mix(in srgb, var(--grad) 40%, white)", size: "30vw", x: "-6%", y: "8%", depth: 90, drift: "lg-drift-b 35s" },
];

function Blob({ b, px, py }: { b: (typeof BLOBS)[number]; px: ReturnType<typeof useSpring>; py: ReturnType<typeof useSpring> }) {
  const x = useTransform(px, (v) => v * b.depth);
  const y = useTransform(py, (v) => v * b.depth);
  return (
    <motion.i className="lg-blob" style={{ x, y, left: b.x, top: b.y, width: b.size, height: b.size }}>
      <span style={{ background: b.color, animation: `${b.drift} ease-in-out infinite alternate` }} />
    </motion.i>
  );
}

export default function LiveGradient({ className = "", intensity = 1 }: { className?: string; intensity?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  // Critically damped follow: it trails the pointer smoothly and never overshoots.
  const px = useSpring(mx, { stiffness: 40, damping: 18, mass: 1 });
  const py = useSpring(my, { stiffness: 40, damping: 18, mass: 1 });

  useEffect(() => {
    if (reduce) return;
    const el = ref.current?.parentElement;
    if (!el) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mx.set(((e.clientX - r.left) / r.width - 0.5) * intensity);
      my.set(((e.clientY - r.top) / r.height - 0.5) * intensity);
    };
    const leave = () => {
      mx.set(0);
      my.set(0);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [reduce, intensity, mx, my]);

  return (
    <div ref={ref} className={`lg ${className}`} aria-hidden>
      {BLOBS.map((b, i) => (
        <Blob key={i} b={b} px={px} py={py} />
      ))}
    </div>
  );
}
