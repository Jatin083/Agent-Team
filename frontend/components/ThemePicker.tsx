"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { FADE, SPRING_FAST } from "@/lib/motion";
import { CheckIcon, SunMoonIcon } from "./Icons";

export type Theme = "studio" | "blueprint" | "night" | "black" | "aurora";

export const THEMES: { id: Theme; name: string; note: string; swatch: [string, string, string] }[] = [
  { id: "studio", name: "Studio", note: "Lilac paper, lime", swatch: ["#f2eff8", "#c8f135", "#6b3fe0"] },
  { id: "blueprint", name: "Blueprint", note: "Drafting white, cobalt", swatch: ["#eef2f7", "#1d4ed8", "#0c1e3a"] },
  { id: "night", name: "Night", note: "Plum dark, lime", swatch: ["#131017", "#c8f135", "#8b6cff"] },
  { id: "black", name: "Black", note: "Pure black, white", swatch: ["#000000", "#ffffff", "#2dd4a7"] },
  { id: "aurora", name: "Aurora", note: "Charcoal, violet-mint glow", swatch: ["#16181d", "#b9a6ff", "#8ff0cf"] },
];

/** The active theme, remembered in the browser. Studio is the default and needs no attribute. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>("studio");
  useEffect(() => {
    const t = document.documentElement.dataset.theme as Theme | undefined;
    if (t && THEMES.some((x) => x.id === t)) setTheme(t);
  }, []);
  const choose = (next: Theme) => {
    setTheme(next);
    const root = document.documentElement;
    root.classList.add("theme-fade"); // cross-fade instead of a brightness jump
    if (next === "studio") delete root.dataset.theme;
    else root.dataset.theme = next;
    setTimeout(() => root.classList.remove("theme-fade"), 320);
    try {
      if (next === "studio") localStorage.removeItem("theme");
      else localStorage.setItem("theme", next);
    } catch {
      /* storage blocked */
    }
    window.dispatchEvent(new CustomEvent("theme:changed", { detail: next }));
  };
  useEffect(() => {
    const on = (e: Event) => setTheme((e as CustomEvent<Theme>).detail);
    window.addEventListener("theme:changed", on);
    return () => window.removeEventListener("theme:changed", on);
  }, []);
  return [theme, choose];
}

/** Button that opens a small menu of themes, anchored to the button (opens up or down). */
export default function ThemePicker({ direction = "down", className = "" }: { direction?: "up" | "down"; className?: string }) {
  const [theme, choose] = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const current = THEMES.find((t) => t.id === theme)!;
  return (
    <div className={`tpick ${className}`} ref={ref}>
      <button
        className="tpick-btn"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${current.name}. Change theme`}
        title={`Theme: ${current.name}`}
      >
        <SunMoonIcon size={16} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            className={`tpick-menu ${direction}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: direction === "up" ? 6 : -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: direction === "up" ? 6 : -6 }}
            transition={reduce ? FADE : SPRING_FAST}
          >
            <p className="tpick-title">Theme</p>
            {THEMES.map((t) => (
              <button
                key={t.id}
                role="menuitemradio"
                aria-checked={t.id === theme}
                className={`tpick-item ${t.id === theme ? "on" : ""}`}
                onClick={() => {
                  choose(t.id);
                  setOpen(false);
                }}
              >
                <span className="tpick-swatch" aria-hidden>
                  <i style={{ background: t.swatch[0] }} />
                  <i style={{ background: t.swatch[1] }} />
                  <i style={{ background: t.swatch[2] }} />
                </span>
                <span className="tpick-text">
                  <b>{t.name}</b>
                  <small>{t.note}</small>
                </span>
                {t.id === theme && <CheckIcon size={14} />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
