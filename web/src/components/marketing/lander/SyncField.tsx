"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "../useReducedMotion";

type Packet = {
  lane: number;
  t: number;
  speed: number;
  size: number;
  heat: number;
};

/**
 * Sync field
 *
 * Bytes traveling cloud → disk. Mouse warps the lanes. Pauses off-screen.
 *
 * @returns full-bleed canvas
 */
export function SyncField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reduced) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const mouse = { x: 0.62, y: 0.45 };
    const packets: Packet[] = Array.from({ length: 56 }, (_, i) => ({
      lane: i % 7,
      t: Math.random(),
      speed: 0.00035 + Math.random() * 0.0007,
      size: 0.7 + Math.random() * 1.4,
      heat: 0.35 + Math.random() * 0.65,
    }));

    let width = 0;
    let height = 0;
    let frame = 0;
    let running = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = (event.clientX - rect.left) / rect.width;
      mouse.y = (event.clientY - rect.top) / rect.height;
    };

    const pointOnLane = (lane: number, t: number) => {
      const y0 = height * (0.18 + lane * 0.1);
      const warp = (mouse.y - 0.5) * 90;
      const sag = Math.sin(t * Math.PI) * (40 + warp);
      const x = t * width;
      const y = y0 + sag + (mouse.x - 0.5) * 20 * Math.sin(t * Math.PI);
      return { x, y };
    };

    const draw = () => {
      if (!running) return;
      ctx.clearRect(0, 0, width, height);

      for (let lane = 0; lane < 7; lane += 1) {
        ctx.beginPath();
        ctx.strokeStyle = "rgba(243, 234, 216, 0.045)";
        ctx.lineWidth = 1;
        for (let i = 0; i <= 40; i += 1) {
          const p = pointOnLane(lane, i / 40);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      for (const packet of packets) {
        packet.t += packet.speed;
        if (packet.t > 1.08) packet.t = -0.08;
        const p = pointOnLane(packet.lane, Math.min(Math.max(packet.t, 0), 1));
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, packet.size * 5);
        glow.addColorStop(0, `rgba(232, 148, 58, ${0.42 * packet.heat})`);
        glow.addColorStop(1, "rgba(232, 148, 58, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, packet.size * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(243, 234, 216, ${0.55 + packet.heat * 0.4})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, packet.size, 0, Math.PI * 2);
        ctx.fill();
      }

      const hx = width * 0.62;
      const hy = height * 0.48;
      const core = ctx.createRadialGradient(hx, hy, 0, hx, hy, 180);
      core.addColorStop(0, "rgba(232, 148, 58, 0.16)");
      core.addColorStop(1, "rgba(232, 148, 58, 0)");
      ctx.fillStyle = core;
      ctx.fillRect(hx - 180, hy - 180, 360, 360);

      frame = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    frame = requestAnimationFrame(draw);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, [reduced]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden
    />
  );
}
