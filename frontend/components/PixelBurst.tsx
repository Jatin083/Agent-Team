"use client";

import { useEffect, useRef } from "react";
import { clearFrame, composite, createFrame, createFx } from "@/lib/pixelfx/core/index.js";
import * as collectBurst from "@/lib/pixelfx/fx/pickups/collect-burst.js";

/*
 * A pixel-art "collect" burst from pixelfx (github.com/patch-gg/pixelfx, MIT): a flash, a ring and twinkles
 * that wink out in about 1.3 s. Plays once each time `play` changes. Used only for the success moment.
 */

// a green ramp, dark to bright, so the burst reads as "passed"
const PASS = ["#0b2a1f", "#124a33", "#1c6e48", "#2b955e", "#45bd7a", "#7fe0a2", "#c6ffd8", "#ffffff"];

export default function PixelBurst({ play, scale = 2, className = "" }: { play: number; scale?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!play) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const [w, h] = collectBurst.meta.size;
    const [ox, oy] = collectBurst.meta.origin;
    const frame = createFrame(w, h);
    const img = new ImageData(w, h);
    const fx = createFx(collectBurst, { x: ox, y: oy, palette: PASS, seed: play });
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      fx.update(Math.min(0.05, (now - last) / 1000));
      last = now;
      clearFrame(frame);
      fx.draw(frame);
      composite(frame, img.data, null);
      ctx.putImageData(img, 0, 0);
      if (fx.done()) {
        ctx.clearRect(0, 0, w, h);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play]);

  const [w, h] = collectBurst.meta.size;
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      className={`pixel-burst ${className}`}
      style={{ width: w * scale, height: h * scale }}
      aria-hidden
    />
  );
}
