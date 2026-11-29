"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Logo } from "../Icons";
import { reducedMotion } from "./useLenis";

/*
 * Page transition from the landing page to the auth screens, as in Campus360:
 * a brand panel rises from the bottom, the route changes behind it, then it leaves through the top.
 */
const CurtainContext = createContext<(to: string) => void>(() => {});
export const useCurtain = () => useContext(CurtainContext);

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

  return (
    <CurtainContext.Provider value={go}>
      {children}
      <AnimatePresence>
        {phase && (
          <motion.div
            key="curtain"
            className="curtain"
            initial={{ y: "100%" }}
            animate={{ y: phase === "cover" ? "0%" : "-100%" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            onAnimationComplete={() => {
              if (phase === "cover") {
                router.push(target.current);
                window.scrollTo(0, 0);
                setTimeout(() => setPhase("reveal"), 120);
              } else setPhase(null);
            }}
          >
            <motion.span
              className="curtain-mark"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: phase === "cover" ? 1 : 0, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Logo size={48} />
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </CurtainContext.Provider>
  );
}
