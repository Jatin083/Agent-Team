// Types for the parts of pixelfx's core that the app uses (the library itself is plain JS).
export type Frame = { w: number; h: number; ox: number; oy: number; color: Uint32Array; light: Uint32Array };
export type Fx = { update(dt: number): void; draw(frame: Frame, layer?: "back" | "front"): void; stop(): void; done(): boolean };
export function createFrame(w: number, h: number, ox?: number, oy?: number): Frame;
export function clearFrame(f: Frame): Frame;
export function createFx(mod: unknown, o?: Record<string, unknown>): Fx;
export function composite(f: Frame, out: Uint8ClampedArray, bg?: number | Uint32Array | null, lightK?: number): void;
