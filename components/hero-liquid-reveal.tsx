"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

const FRONT_SRC = "/hero-goggles.webp";
const BACK_SRC = "/hero-curly.webp";

function drawBlob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  t: number
) {
  ctx.beginPath();
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble =
      1 +
      0.22 * Math.sin(a * 3 + t * 0.0025) +
      0.12 * Math.sin(a * 5 - t * 0.0031) +
      0.07 * Math.sin(a * 7 + t * 0.0017);
    const rr = r * wobble;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function HeroLiquidReveal() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frontImgRef = useRef<HTMLImageElement | null>(null);
  const backImgRef = useRef<HTMLImageElement | null>(null);

  const [finePointer, setFinePointer] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);

  const stateRef = useRef({
    blobs: [] as { x: number; y: number; t: number; r: number }[],
    lastMove: 0,
    active: false,
    ptr: { x: 0.5, y: 0.5 },
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mqFine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    setFinePointer(mqFine.matches);
    setReduced(mqReduced.matches);
    const onFine = () => setFinePointer(mqFine.matches);
    const onReduced = () => setReduced(mqReduced.matches);
    mqFine.addEventListener("change", onFine);
    mqReduced.addEventListener("change", onReduced);
    return () => {
      mqFine.removeEventListener("change", onFine);
      mqReduced.removeEventListener("change", onReduced);
    };
  }, []);

  // Load images for canvas drawing.
  useEffect(() => {
    if (!finePointer || reduced) return;
    let cancelled = false;
    const front = new window.Image();
    const back = new window.Image();
    let done = 0;
    const finish = () => {
      done += 1;
      if (done === 2 && !cancelled) {
        frontImgRef.current = front;
        backImgRef.current = back;
        setReady(true);
      }
    };
    front.onload = finish;
    back.onload = finish;
    front.src = FRONT_SRC;
    back.src = BACK_SRC;
    return () => {
      cancelled = true;
    };
  }, [finePointer, reduced]);

  // Canvas render loop + pointer tracking.
  useEffect(() => {
    if (!finePointer || reduced || !ready) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const state = stateRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = true;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const TRAIL_MS = 700;
    const BASE_R = 0.13; // fraction of min dimension

    const onMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      if (x < -0.05 || x > 1.05 || y < -0.05 || y > 1.05) {
        state.active = false;
        return;
      }
      const cx = Math.min(1, Math.max(0, x));
      const cy = Math.min(1, Math.max(0, y));
      state.active = true;
      state.ptr = { x: cx, y: cy };
      state.lastMove = performance.now();
      state.blobs.push({ x: cx, y: cy, t: state.lastMove, r: BASE_R });
      // keep list bounded
      if (state.blobs.length > 60) state.blobs.splice(0, state.blobs.length - 60);
    };
    const onLeave = () => {
      state.active = false;
    };

    window.addEventListener("mousemove", onMove);
    container.addEventListener("mouseleave", onLeave);

    const loop = (now: number) => {
      if (!running) return;
      const rect = container.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const front = frontImgRef.current;
      const back = backImgRef.current;

      // prune old blobs
      state.blobs = state.blobs.filter((b) => now - b.t < TRAIL_MS);

      // draw bottom + top
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.filter = "none";
      if (back) ctx.drawImage(back, 0, 0, w, h);
      if (front) ctx.drawImage(front, 0, 0, w, h);

      // erase with liquid blobs
      if (state.blobs.length > 0) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.filter = "blur(22px)";
        for (const b of state.blobs) {
          const age = now - b.t;
          const life = 1 - age / TRAIL_MS;
          if (life <= 0) continue;
          const rPx = b.r * Math.min(w, h) * (0.55 + 0.45 * life);
          ctx.globalAlpha = Math.min(1, life * 1.1);
          drawBlob(ctx, b.x * w, b.y * h, rPx, now + b.t);
        }
        ctx.globalAlpha = 1;
        ctx.filter = "none";
        ctx.globalCompositeOperation = "source-over";
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("mousemove", onMove);
      container.removeEventListener("mouseleave", onLeave);
    };
  }, [finePointer, reduced, ready]);

  // Fallback (touch / reduced motion / not ready): show the goggles photo.
  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute right-0 top-10 h-[400px] w-auto aspect-[9/16] sm:top-6 sm:h-[560px] lg:inset-y-0 lg:h-[92%] lg:w-auto"
    >
      {/* Fallback plate, always present for no-JS / touch / reduced motion */}
      <Image
        src={FRONT_SRC}
        alt="Kaivalya Singh"
        fill
        priority
        sizes="(max-width: 640px) 70vw, (max-width: 1024px) 56vw, 44vw"
        className="object-contain object-bottom"
        style={{ opacity: ready && finePointer && !reduced ? 0 : 1 }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        style={{
          opacity: ready && finePointer && !reduced ? 1 : 0,
          transition: "opacity 0.4s ease",
        }}
      />
    </div>
  );
}
