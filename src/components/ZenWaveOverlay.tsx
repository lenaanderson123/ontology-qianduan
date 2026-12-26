import React, { useEffect, useRef } from 'react';
import type { ProjectedStageBeacon } from './Galaxy3DViewport';
import type { WorkflowPlan } from '../types/quality';

const STAGE_WAVE_COLORS = [
  '#f43f5e',
  '#fb7185',
  '#fb923c',
  '#f59e0b',
  '#facc15',
  '#38bdf8',
  '#22d3ee',
  '#34d399',
  '#a78bfa',
];

interface ZenWaveOverlayProps {
  activeStageRef: React.MutableRefObject<number>;
  planRef: React.MutableRefObject<WorkflowPlan | null>;
  beaconsRef: React.MutableRefObject<ProjectedStageBeacon[]>;
}

/**
 * Full-bleed graceful horizontal energy wave cutting smoothly across the pure obsidian void
 * right through the active 3D beacon node — inspired directly by the user's 4 favorite frames.
 * Zero feGaussianBlur, zero React re-renders per frame, locked 60fps damped SVG Bezier curve.
 */
export const ZenWaveOverlay: React.FC<ZenWaveOverlayProps> = ({
  activeStageRef,
  planRef,
  beaconsRef,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const ghostRef = useRef<SVGPathElement>(null);
  const haloRef = useRef<SVGPathElement>(null);
  const coreRef = useRef<SVGPathElement>(null);
  const beadLRef = useRef<SVGCircleElement>(null);
  const beadRRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let smoothBx = 0;
    let smoothBy = 0;
    let init = false;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!prefersReduced) elapsed += dt;

      const svg = svgRef.current;
      if (svg) {
        const sr = svg.getBoundingClientRect();
        const W = Math.max(200, sr.width);
        const H = Math.max(200, sr.height);
        const curStage = activeStageRef.current;
        const curPlan = planRef.current;
        const blk = curPlan?.stages?.[curStage]?.status === 'blocked';
        const color = blk ? '#fb7185' : STAGE_WAVE_COLORS[curStage] || '#fb7185';
        const beacon = beaconsRef.current[curStage];

        const targetX = beacon && beacon.visible ? beacon.x - sr.left : W * 0.5;
        const targetY = beacon && beacon.visible ? beacon.y - sr.top : H * 0.5;

        if (!init) {
          smoothBx = targetX;
          smoothBy = targetY;
          init = true;
        } else {
          const k = 1 - Math.exp(-dt * 4.5);
          smoothBx += (targetX - smoothBx) * k;
          smoothBy += (targetY - smoothBy) * k;
        }

        // Smooth sinusoidal curve passing cleanly through (smoothBx, smoothBy)
        const baseY = H * 0.46;
        const amp = Math.min(115, H * 0.17);
        const freq = 0.0044;
        const phase = elapsed * 0.42;
        const steps = 48;

        const evalY = (x: number, phaseOffset: number, extraAmp: number) => {
          // Natural wave offset locked precisely onto the active 3D beacon center
          const distFromBeacon = x - smoothBx;
          const pin = Math.exp(-(distFromBeacon * distFromBeacon) / (W * W * 0.065));
          const waveY = baseY + Math.sin(x * freq - phase + phaseOffset) * (amp + extraAmp);
          return waveY * (1 - pin) + smoothBy * pin;
        };

        let dMain = '';
        let dGhost = '';
        for (let i = 0; i <= steps; i++) {
          const x = (i / steps) * W;
          const ym = evalY(x, 0, 0);
          const yg = evalY(x, 1.35, -18) + Math.cos(x * 0.0031 + elapsed * 0.25) * 14;
          dMain += i === 0 ? `M ${x.toFixed(1)} ${ym.toFixed(1)}` : ` L ${x.toFixed(1)} ${ym.toFixed(1)}`;
          dGhost += i === 0 ? `M ${x.toFixed(1)} ${yg.toFixed(1)}` : ` L ${x.toFixed(1)} ${yg.toFixed(1)}`;
        }

        if (haloRef.current) {
          haloRef.current.setAttribute('d', dMain);
          haloRef.current.setAttribute('stroke', color);
        }
        if (coreRef.current) {
          coreRef.current.setAttribute('d', dMain);
          coreRef.current.setAttribute('stroke', color);
        }
        if (ghostRef.current) {
          ghostRef.current.setAttribute('d', dGhost);
          ghostRef.current.setAttribute('stroke', color);
        }

        // Two delicate crisp white traveling pulse beads gliding along the ribbon
        const uL = (elapsed * 0.09 + 0.14) % 0.48;
        const uR = 0.52 + ((elapsed * 0.09 + 0.31) % 0.46);
        const xL = uL * W;
        const yL = evalY(xL, 0, 0);
        const xR = uR * W;
        const yR = evalY(xR, 0, 0);
        if (beadLRef.current) {
          beadLRef.current.setAttribute('cx', xL.toFixed(1));
          beadLRef.current.setAttribute('cy', yL.toFixed(1));
        }
        if (beadRRef.current) {
          beadRRef.current.setAttribute('cx', xR.toFixed(1));
          beadRRef.current.setAttribute('cy', yR.toFixed(1));
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [activeStageRef, planRef, beaconsRef]);

  return (
    <svg
      ref={svgRef}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <path ref={ghostRef} fill="none" strokeWidth="0.6" strokeLinecap="round" opacity="0.16" />
      <path ref={haloRef} fill="none" strokeWidth="2.8" strokeLinecap="round" opacity="0.16" />
      <path ref={coreRef} fill="none" strokeWidth="1.1" strokeLinecap="round" opacity="0.88" />
      <circle ref={beadLRef} r="2.1" fill="#ffffff" opacity="0.95" />
      <circle ref={beadRRef} r="2.1" fill="#ffffff" opacity="0.95" />
    </svg>
  );
};
