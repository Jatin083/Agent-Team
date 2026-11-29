"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { FADE, SPRING } from "@/lib/motion";

interface ToastInput {
  message: string;
  action?: { label: string; run: () => void };
  /** Runs when the toast closes without the action being used. */
  onExpire?: () => void;
  ms?: number;
}
interface ToastItem extends ToastInput {
  id: number;
}

const ToastContext = createContext<(t: ToastInput) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const itemsRef = useRef<ToastItem[]>([]);
  const reduce = useReducedMotion();

  const close = useCallback((id: number, expired: boolean) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    const t = itemsRef.current.find((x) => x.id === id);
    if (!t) return;
    itemsRef.current = itemsRef.current.filter((x) => x.id !== id);
    setItems(itemsRef.current);
    if (expired) t.onExpire?.();
  }, []);

  const show = useCallback(
    (t: ToastInput) => {
      const id = Date.now() + Math.random();
      itemsRef.current = [...itemsRef.current, { ...t, id }];
      setItems(itemsRef.current);
      timers.current.set(id, setTimeout(() => close(id, true), t.ms ?? 5000));
    },
    [close],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout={!reduce}
              className="toast"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
              transition={reduce ? FADE : SPRING}
            >
              <span>{t.message}</span>
              {t.action && (
                <button
                  className="toast-action"
                  onClick={() => {
                    t.action!.run();
                    close(t.id, false);
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
