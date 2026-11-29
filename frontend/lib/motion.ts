import type { Transition } from "motion/react";

/** Default UI spring: critically damped, no overshoot (Apple: damping 1.0, response ~0.4). */
export const SPRING: Transition = { type: "spring", bounce: 0, duration: 0.4 };

/** Quicker spring for small controls (tabs, toggles). */
export const SPRING_FAST: Transition = { type: "spring", bounce: 0, duration: 0.3 };

/** Slight bounce, only after a gesture that carried momentum (a flick). */
export const SPRING_FLICK: Transition = { type: "spring", bounce: 0.15, duration: 0.35 };

/** Cross-fade used instead of movement when the user asks for reduced motion. */
export const FADE: Transition = { duration: 0.15, ease: "linear" };

/**
 * Where a flicked element would come to rest, like scroll deceleration.
 * Apple's projection from "Designing Fluid Interfaces": velocity in px/s.
 */
export function project(velocity: number, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}
