"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { reducedMotion } from "./useLenis";

/*
 * Page transition for the landing pages and the step into the app:
 * two panels (ink, then the brand colour) rise from the bottom with a slow-fast-slow ease while the name of
 * the page you're going to rises letter by letter; the route changes behind them, then both leave through
 * the top in reverse order and the new page settles in.
 */
const CurtainContext = createContext<(to: string) => void>(() => {});
export const useCurtain = () => useContext(CurtainContext);

const SNAP = [0.87, 0, 0.13, 1] as const;

const LABELS: Record<string, string> = {
  "/": "Agent Team",
  "/how-it-works": "How it works",
  "/features": "Features",
  "/built-with": "Built with",
  "/login": "Log in",
  "/register": "Create account",
  "/app": "Agent Team",
};

export default function CurtainProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [phase, setPhase] = useState<null | "cover" | "reveal">(null);
  const target = useRef("/");

  const go = useCallback(
    (to: string) => {
      if (reducedMotion()) return router.push(to);
      target.current = to;
      router.prefetch(to);
      setPhase("cover");
    },
    [router],
  );

  const label = LABELS[target.current.split(/[?#]/)[0]] ?? "Agent Team";
  const covering = phase === "cover";

  return (
    <CurtainContext.Provider value={go}>
      {children}
      <AnimatePresence>
        {phase && (
          <div key="curtain" className="curtain" aria-hidden>
            <motion.div
              className="curtain-layer curtain-ink"
              initial={{ clipPath: "inset(100% 0% 0% 0%)" }}
              animate={{ clipPath: covering ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" }}
              transition={{ duration: covering ? 0.7 : 0.75, ease: SNAP, delay: covering ? 0 : 0.12 }}
            />
            <motion.div
              className="curtain-layer curtain-brand"
              initial={{ clipPath: "inset(100% 0% 0% 0%)" }}
              animate={{ clipPath: covering ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" }}
              transition={{ duration: 0.7, ease: SNAP, delay: covering ? 0.12 : 0 }}
              onAnimationComplete={() => {
                if (covering) {
                  router.push(target.current);
                  window.scrollTo(0, 0);
                  setTimeout(() => setPhase("reveal"), 260);
                } else setPhase(null);
              }}
            >
              <p className="curtain-label">
                {[...label].map((c, i) => (
                  <span key={i} className="curtain-char">
                    <motion.span
                      initial={{ y: "110%" }}
                      animate={{ y: covering ? "0%" : "-110%" }}
                      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: covering ? 0.38 + i * 0.025 : i * 0.015 }}
                    >
                      {c === " " ? " " : c}
                    </motion.span>
                  </span>
                ))}
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </CurtainContext.Provider>
  );
}

/** A link that goes through the curtain (plain navigation for new-tab / modified clicks). */
export function CurtainLink({ href, onClick, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const go = useCurtain();
  return (
    <a
      href={href}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        if (typeof window !== "undefined" && window.location.pathname === href) return;
        e.preventDefault();
        go(href);
      }}
    />
  );
}
