"use client";

import { useEffect, useRef } from "react";

// Palette
const AMB  = [224, 123, 42] as const;
const TEAL = [45, 212, 191] as const;
const GOLD = [255, 213, 128] as const;

// Logical canvas size (coordinate space for drawing)
const W = 500, H = 640;

function rgba(c: readonly number[], a: number) {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

function flamePath(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(0, -178);
  ctx.bezierCurveTo( 30, -152,  92,  -88,  92,  -18);
  ctx.bezierCurveTo( 92,   62,  66,  115,  28,  158);
  ctx.bezierCurveTo( 18,  170,   8,  175,   0,  177);
  ctx.bezierCurveTo( -8,  175, -18,  170, -28,  158);
  ctx.bezierCurveTo(-66,   62, -92,   62, -92,  -18);
  ctx.bezierCurveTo(-92,  -88, -30, -152,   0, -178);
  ctx.closePath();
}

function drawMouth(ctx: CanvasRenderingContext2D, gape: number) {
  const y0 = 28, ctrl = 48, g = gape * 22;
  ctx.shadowBlur = 9;
  ctx.shadowColor = rgba(GOLD, 0.52);
  if (g > 0.5) {
    ctx.beginPath();
    ctx.moveTo(-28, y0);
    ctx.quadraticCurveTo(0, ctrl, 28, y0);
    ctx.quadraticCurveTo(0, ctrl + g, -28, y0);
    ctx.closePath();
    ctx.fillStyle = "#0D0503";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-28, y0);
  ctx.quadraticCurveTo(0, ctrl, 28, y0);
  ctx.strokeStyle = rgba(GOLD, 0.88);
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.stroke();
  if (g > 0.5) {
    ctx.beginPath();
    ctx.moveTo(-28, y0);
    ctx.quadraticCurveTo(0, ctrl + g, 28, y0);
    ctx.strokeStyle = rgba(GOLD, 0.40);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

function speechAmp(t: number) {
  const phoneme  = (Math.sin(t * 13.8 + 0.7) * Math.sin(t * 8.4) + 1) * 0.5;
  const syllable = Math.max(0, Math.sin(t * 4.6));
  const word     = Math.max(0, Math.sin(t * 2.1 - 0.5));
  return phoneme * (0.3 * syllable + 0.7 * word);
}

interface Props {
  talking?: boolean;
  /** display width in px; height is auto from 500:640 aspect ratio */
  width?: number;
}

export function RetiloMascot({ talking = false, width = 220 }: Props) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const talkingRef = useRef(talking);

  useEffect(() => { talkingRef.current = talking; }, [talking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctxOrNull = canvas.getContext("2d");
    if (!ctxOrNull) return;
    const ctx = ctxOrNull;

    const DPR = window.devicePixelRatio || 1;
    const dh  = Math.round(width * (H / W));

    canvas.width  = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width  = `${width}px`;
    canvas.style.height = `${dh}px`;
    ctx.scale(DPR, DPR);

    // Mutable animation state — never causes React re-renders
    let mouthAmp = 0;
    let gazeX = 0, gazeY = 0, gazeTargetX = 0, gazeTargetY = 0;
    let gazeTimer = 0;
    type BP = "open" | "closing" | "opening";
    let blinkPhase: BP = "open";
    let blinkT = 0;
    let nextBlink = performance.now() + 2000 + Math.random() * 3000;
    let raf = 0;

    function pickGaze() {
      const dirs = [
        [0, 0], [0, 0], [0, 0],       // center-weighted
        [-8, 0], [8, 0],              // look left / right
        [0, -4], [0, 4],              // look up / down
        [-6, -3], [6, -3],            // diagonal glances
      ];
      const d = dirs[Math.floor(Math.random() * dirs.length)];
      gazeTargetX = d[0]; gazeTargetY = d[1];
      gazeTimer = 3000 + Math.random() * 4000;
    }
    pickGaze();

    function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

    function draw(ts: number) {
      const t = ts * 0.001;

      // ── gaze drift
      gazeTimer -= 16;
      if (gazeTimer <= 0) pickGaze();
      gazeX = lerp(gazeX, gazeTargetX, 0.04);
      gazeY = lerp(gazeY, gazeTargetY, 0.04);

      // ── blink state machine
      const now = performance.now();
      const spd = talkingRef.current ? 0.025 : 0.018;
      if (blinkPhase === "open" && now >= nextBlink) {
        blinkPhase = "closing";
      } else if (blinkPhase === "closing") {
        blinkT = Math.min(1, blinkT + spd);
        if (blinkT >= 1) blinkPhase = "opening";
      } else if (blinkPhase === "opening") {
        blinkT = Math.max(0, blinkT - spd);
        if (blinkT <= 0) {
          blinkPhase = "open";
          nextBlink = now + 2500 + Math.random() * 4500;
        }
      }

      // ── mouth amplitude
      mouthAmp = talkingRef.current
        ? lerp(mouthAmp, speechAmp(t), 0.18)
        : lerp(mouthAmp, 0, 0.12);

      // ── breath + flicker
      const breath  = Math.sin(t * 1.1) * 0.012;
      const flicker = Math.sin(t * 11.3 + 0.5) * 0.008 + Math.sin(t * 7.1) * 0.004;

      // ── DRAW ─────────────────────────────────────────────────────
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.5;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(flicker);
      ctx.scale(1 + breath, 1 + breath);

      // Outer ambient glow (pulsing)
      ctx.save();
      ctx.shadowBlur = 70 + Math.sin(t * 2.2) * 20;
      ctx.shadowColor = rgba(AMB, 0.55);
      flamePath(ctx);
      ctx.fillStyle = "transparent";
      ctx.fill();
      ctx.restore();

      // Body fill
      ctx.save();
      ctx.shadowBlur = 32;
      ctx.shadowColor = rgba(GOLD, 0.4);
      flamePath(ctx);
      const bodyGrad = ctx.createRadialGradient(0, 60, 10, 0, -20, 180);
      bodyGrad.addColorStop(0.0,  rgba(AMB,           0.98));
      bodyGrad.addColorStop(0.4,  rgba(AMB,           0.92));
      bodyGrad.addColorStop(0.75, rgba([180, 80, 20], 0.85));
      bodyGrad.addColorStop(1.0,  rgba([120, 40, 8],  0.6));
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.restore();

      // Inner upper highlight
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      flamePath(ctx);
      const hiGrad = ctx.createRadialGradient(0, -80, 0, 0, -80, 120);
      hiGrad.addColorStop(0,   rgba(GOLD, 0.45));
      hiGrad.addColorStop(0.5, rgba(GOLD, 0.1));
      hiGrad.addColorStop(1,   rgba(GOLD, 0));
      ctx.fillStyle = hiGrad;
      ctx.fill();
      ctx.restore();

      // ── Face group
      ctx.save();
      ctx.translate(0, -10);

      // Eyes
      for (let side = -1; side <= 1; side += 2) {
        const ex = side * 32 + gazeX * 0.4;
        const ey = -40        + gazeY * 0.4;
        const blinkScale = 1 - blinkT * 0.95;

        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(1, blinkScale);

        // Eye white
        ctx.save();
        ctx.shadowBlur = 10; ctx.shadowColor = rgba(TEAL, 0.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
        ctx.fillStyle = rgba([240, 250, 250], 0.95);
        ctx.fill();
        ctx.restore();

        // Iris + pupil
        ctx.save();
        ctx.shadowBlur = 8; ctx.shadowColor = rgba(TEAL, 0.7);
        ctx.beginPath();
        ctx.ellipse(gazeX * 0.3, gazeY * 0.3, 7, 8, 0, 0, Math.PI * 2);
        ctx.fillStyle = rgba(TEAL, 0.95);
        ctx.fill();
        ctx.restore();

        ctx.restore(); // eye scale
      }

      // Bindi
      ctx.save();
      ctx.shadowBlur = 10; ctx.shadowColor = rgba(TEAL, 0.6);
      ctx.beginPath();
      ctx.arc(0, -58, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = rgba(TEAL, 0.9);
      ctx.fill();
      ctx.restore();

      // Mouth
      ctx.save();
      ctx.translate(0, 10);
      drawMouth(ctx, mouthAmp);
      ctx.restore();

      ctx.restore(); // face group
      ctx.restore(); // main transform

      raf = requestAnimationFrame(draw);
    }

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [width]);

  return <canvas ref={canvasRef} style={{ display: "block" }} />;
}
