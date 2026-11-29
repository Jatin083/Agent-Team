"use client";

import { motion, useReducedMotion } from "motion/react";
import { FADE, SPRING_FAST } from "@/lib/motion";

/** Segmented control whose white pill slides to the selected option. */
export default function Segmented<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  className = "",
}: {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <div className={`seg ${className}`} role="tablist" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} role="tab" aria-selected={on} className={on ? "on" : ""} onClick={() => onChange(o.value)}>
            {on && <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={reduce ? FADE : SPRING_FAST} />}
            <span className="seg-label">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
