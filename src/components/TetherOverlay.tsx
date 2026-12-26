import React, { useEffect, useRef } from 'react';
import type { ProjectedStageBeacon } from './Galaxy3DViewport';
import { STAGES } from '../lib/qualityEngine';
import type { WorkflowPlan } from '../types/quality';

const STAGE_BRIDGE_COLORS = [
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

interface TetherOverlayProps {
  activeStageRef: React.MutableRefObject<number>;
  planRef: React.MutableRefObject<WorkflowPlan | null>;
  leftCardPortRefs: React.MutableRefObject<Array<HTMLElement | null>>;
  cardPortRefs: React.MutableRefObject<Array<HTMLElement | null>>;
  beaconsRef: React.MutableRefObject<ProjectedStageBeacon[]>;
}

/**
 * Bidirectional 60fps SVG Bezier Tether Bridge:
 *   LEFT[activeStage] ──► 3D Starburst Beacon ◄── RIGHT[activeStage]
 * Zero feGaussianBlur filters + cached card rects for locked 60fps smoothness!
 */
export const TetherOverlay: React.FC<TetherOverlayProps> = ({
  activeStageRef,
  planRef,
  leftCardPortRefs,
  cardPortRefs,
  beaconsRef,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  // Right tethers (active stage + subtle reached history)
  const rGlowRefs = useRef<Array<SVGPathElement | null>>([]);
  const rCoreRefs = useRef<Array<SVGPathElement | null>>([]);
  const rPulseRef = useRef<SVGCircleElement | null>(null);
  const rDotRef = useRef<SVGCircleElement | null>(null);

  // Left tether (active stage only — bold crisp bridge completing Left ↔ 3D ↔ Right!)
  const lGlowRef = useRef<SVGPathElement | null>(null);
  const lCoreRef = useRef<SVGPathElement | null>(null);
  const lPulseRef = useRef<SVGCircleElement | null>(null);
  const lDotRef = useRef<SVGCircleElement | null>(null);

  useEffect(() => {
    const mkRect = () => ({ left: 0, right: 0, top: 0, height: 0, valid: false });
    const rightRects = Array.from({ length: STAGES.length }, mkRect);
    const leftRects = Array.from({ length: STAGES.length }, mkRect);
    let svgLeft = 0, svgTop = 0;
    let lastMeasuredStage = -1;
    let lastMeasureTs = 0;

    const measure = () => {
      const svg = svgRef.current;
      if (!svg) return;
      const sr = svg.getBoundingClientRect();
      svgLeft = sr.left;
      svgTop = sr.top;

      for (let i = 0; i < STAGES.length; i++) {
        const rel = cardPortRefs.current[i];
        if (rel) {
          const r = rel.getBoundingClientRect();
          rightRects[i].left = r.left;
          rightRects[i].right = r.right;
          rightRects[i].top = r.top;
          rightRects[i].height = r.height;
          rightRects[i].valid = r.width > 0 && r.bottom >= sr.top + 6 && r.top <= sr.bottom - 6;
        } else {
          rightRects[i].valid = false;
        }

        const lel = leftCardPortRefs.current[i];
        if (lel) {
          const r = lel.getBoundingClientRect();
          leftRects[i].left = r.left;
          leftRects[i].right = r.right;
          leftRects[i].top = r.top;
          leftRects[i].height = r.height;
          leftRects[i].valid = r.width > 0 && r.bottom >= sr.top + 6 && r.top <= sr.bottom - 6;
        } else {
          leftRects[i].valid = false;
        }
      }
      lastMeasureTs = performance.now();
    };

    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('scroll', measure, { passive: true, capture: true });
    measure();

    let raf = 0;
    let t = 0;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const loop = (now: number) => {
      t = (t + 0.015) % 1;
      const curStage = activeStageRef.current;
      if (curStage !== lastMeasuredStage || now - lastMeasureTs > 280) {
        lastMeasuredStage = curStage;
        measure();
      }

      const beacons = beaconsRef.current;
      const curPlan = planRef.current;

      if (beacons.length === STAGES.length) {
        const beacon = beacons[curStage];
        const isBlocked = curPlan?.stages?.[curStage]?.status === 'blocked';
        const activeColor = isBlocked ? '#fb7185' : STAGE_BRIDGE_COLORS[curStage] || '#38bdf8';

        // 1) Right side tethers (all active/reached subtle + bold active)
        for (let i = 0; i < STAGES.length; i++) {
          const gEl = rGlowRefs.current[i];
          const cEl = rCoreRefs.current[i];
          const pr = rightRects[i];
          const b = beacons[i];
          const isAct = i === curStage;

          if (!gEl || !cEl || !pr.valid || !b || !b.visible || (!isAct && i > curStage)) {
            if (gEl) gEl.setAttribute('opacity', '0');
            if (cEl) cEl.setAttribute('opacity', '0');
            continue;
          }

          const x2 = b.x - svgLeft;
          const y2 = b.y - svgTop;
          const x1 = pr.left - svgLeft;
          const y1 = pr.top + pr.height * 0.5 - svgTop;
          const span = Math.max(52, Math.abs(x2 - x1) * 0.45);
          const cx1 = x1 - span;
          const cx2 = x2 + span * 0.65;
          const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${y1.toFixed(1)}, ${cx2.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
          const col = curPlan?.stages?.[i]?.status === 'blocked' ? '#fb7185' : STAGE_BRIDGE_COLORS[i];

          gEl.setAttribute('d', d);
          gEl.setAttribute('stroke', col);
          gEl.setAttribute('stroke-width', isAct ? '2.2' : '1.0');
          gEl.setAttribute('opacity', isAct ? '0.16' : '0.04');

          cEl.setAttribute('d', d);
          cEl.setAttribute('stroke', col);
          cEl.setAttribute('stroke-width', isAct ? '0.85' : '0.45');
          cEl.setAttribute('opacity', isAct ? '0.86' : '0.15');
          cEl.setAttribute('stroke-dasharray', isAct ? 'none' : '2 5');

          if (isAct) {
            if (rDotRef.current) {
              rDotRef.current.setAttribute('cx', x1.toFixed(1));
              rDotRef.current.setAttribute('cy', y1.toFixed(1));
              rDotRef.current.setAttribute('fill', activeColor);
              rDotRef.current.setAttribute('opacity', '1');
            }
            if (rPulseRef.current && !prefersReduced) {
              const p = t;
              const inv = 1 - p;
              const px = inv * inv * inv * x1 + 3 * inv * inv * p * cx1 + 3 * inv * p * p * cx2 + p * p * p * x2;
              const py = inv * inv * inv * y1 + 3 * inv * inv * p * y1 + 3 * inv * p * p * y2 + p * p * p * y2;
              rPulseRef.current.setAttribute('cx', px.toFixed(1));
              rPulseRef.current.setAttribute('cy', py.toFixed(1));
              rPulseRef.current.setAttribute('opacity', '1');
            }
          }
        }

        // 2) Left side active tether connecting live-scrolled LEFT[curStage] -> SAME 3D Starburst Beacon!
        const liveLeftEl = leftCardPortRefs.current[curStage];
        const lpr = leftRects[curStage];
        if (liveLeftEl && lpr) {
          const lr = liveLeftEl.getBoundingClientRect();
          lpr.left = lr.left;
          lpr.right = lr.right;
          lpr.top = lr.top;
          lpr.height = lr.height;
          lpr.valid = lr.width > 0 && lr.bottom >= svgTop + 6 && lr.top <= svgTop + (svgRef.current?.clientHeight || window.innerHeight) - 6;
        }
        if (lpr && lpr.valid && beacon && beacon.visible) {
          const lx1 = lpr.right - svgLeft;
          const ly1 = lpr.top + lpr.height * 0.5 - svgTop;
          const lx2 = beacon.x - svgLeft;
          const ly2 = beacon.y - svgTop;
          const lSpan = Math.max(52, Math.abs(lx2 - lx1) * 0.45);
          const lcx1 = lx1 + lSpan;
          const lcx2 = lx2 - lSpan * 0.65;
          const ld = `M ${lx1.toFixed(1)} ${ly1.toFixed(1)} C ${lcx1.toFixed(1)} ${ly1.toFixed(1)}, ${lcx2.toFixed(1)} ${ly2.toFixed(1)}, ${lx2.toFixed(1)} ${ly2.toFixed(1)}`;

          if (lGlowRef.current) {
            lGlowRef.current.setAttribute('d', ld);
            lGlowRef.current.setAttribute('stroke', activeColor);
            lGlowRef.current.setAttribute('opacity', '0.16');
          }
          if (lCoreRef.current) {
            lCoreRef.current.setAttribute('d', ld);
            lCoreRef.current.setAttribute('stroke', activeColor);
            lCoreRef.current.setAttribute('opacity', '0.86');
          }
          if (lDotRef.current) {
            lDotRef.current.setAttribute('cx', lx1.toFixed(1));
            lDotRef.current.setAttribute('cy', ly1.toFixed(1));
            lDotRef.current.setAttribute('fill', activeColor);
            lDotRef.current.setAttribute('opacity', '1');
          }
          if (lPulseRef.current && !prefersReduced) {
            const p = t;
            const inv = 1 - p;
            const px = inv * inv * inv * lx1 + 3 * inv * inv * p * lcx1 + 3 * inv * p * p * lcx2 + p * p * p * lx2;
            const py = inv * inv * inv * ly1 + 3 * inv * inv * p * ly1 + 3 * inv * p * p * ly2 + p * p * p * ly2;
            lPulseRef.current.setAttribute('cx', px.toFixed(1));
            lPulseRef.current.setAttribute('cy', py.toFixed(1));
            lPulseRef.current.setAttribute('opacity', '1');
          }
        } else {
          lGlowRef.current?.setAttribute('opacity', '0');
          lCoreRef.current?.setAttribute('opacity', '0');
          lDotRef.current?.setAttribute('opacity', '0');
          lPulseRef.current?.setAttribute('opacity', '0');
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, { capture: true });
    };
  }, [activeStageRef, planRef, leftCardPortRefs, cardPortRefs, beaconsRef]);

  return (
    <svg
      ref={svgRef}
      className="pointer-events-none fixed inset-0 z-10 hidden h-full w-full overflow-visible lg:block"
      aria-hidden="true"
    >
      {/* Left ↔ Center 3D Beacon active hairline tether */}
      <path ref={lGlowRef} fill="none" strokeWidth="2.2" strokeLinecap="round" opacity="0" />
      <path ref={lCoreRef} fill="none" strokeWidth="0.85" strokeLinecap="round" opacity="0" />
      <circle ref={lDotRef} r="2.2" opacity="0" />
      <circle ref={lPulseRef} r="2.0" fill="#ffffff" opacity="0" />

      {/* Center 3D Beacon ↔ Right event stream hairline tethers */}
      {STAGES.map((st, idx) => (
        <g key={st.id}>
          <path ref={(el) => { rGlowRefs.current[idx] = el; }} fill="none" strokeLinecap="round" opacity="0" />
          <path ref={(el) => { rCoreRefs.current[idx] = el; }} fill="none" strokeLinecap="round" opacity="0" />
        </g>
      ))}
      <circle ref={rDotRef} r="2.2" opacity="0" />
      <circle ref={rPulseRef} r="2.0" fill="#ffffff" opacity="0" />
    </svg>
  );
};
