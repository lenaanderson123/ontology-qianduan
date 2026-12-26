import React, { useEffect, useRef } from 'react';
import { seededRand, STAGES } from '../lib/qualityEngine';
import type { WorkflowPlan } from '../types/quality';

interface PolarRadarMapProps {
  activeStage: number;
  plan: WorkflowPlan | null;
  hitsByStage: Array<Set<string>>;
  onSelectStage: (stageIdx: number) => void;
}

export const PolarRadarMap: React.FC<PolarRadarMapProps> = ({
  activeStage,
  plan,
  hitsByStage,
  onSelectStage,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nodesRef = useRef<Array<{ idx: number; x: number; y: number }>>([]);
  const activeStageRef = useRef(activeStage);
  const planRef = useRef(plan);
  const hitsRef = useRef(hitsByStage);

  useEffect(() => { activeStageRef.current = activeStage; }, [activeStage]);
  useEffect(() => { planRef.current = plan; }, [plan]);
  useEffect(() => { hitsRef.current = hitsByStage; }, [hitsByStage]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rng = seededRand(90210);
    const ambient = Array.from({ length: 180 }, () => ({
      a: rng() * Math.PI * 2,
      r: 0.14 + Math.pow(rng(), 0.72) * 0.84,
      c: rng() > 0.62 ? '#fb7185' : rng() > 0.35 ? '#facc15' : '#38bdf8',
      s: 0.6 + rng() * 1.1,
    }));

    let width = 1;
    let height = 1;
    let raf = 0;
    let sweep = 0;
    let last = performance.now();

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(80, Math.floor(rect.width));
      height = Math.max(80, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!prefersReduced) sweep = (sweep + dt * 0.82) % (Math.PI * 2);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const R = Math.min(width, height) * 0.43;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);

      // Concentric calibrated radar rings
      [0.25, 0.5, 0.75, 1.0].forEach((f, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
        ctx.strokeStyle = idx === 3 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(56, 189, 248, 0.1)';
        ctx.lineWidth = 0.8;
        ctx.setLineDash(idx === 1 ? [2, 4] : []);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Axes
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(cx - R, cy);
      ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R);
      ctx.lineTo(cx, cy + R);
      ctx.stroke();

      // Additive silky radar glow & sweep
      ctx.globalCompositeOperation = 'lighter';
      if (!prefersReduced) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
        g.addColorStop(0, 'rgba(244, 63, 94, 0.04)');
        g.addColorStop(1, 'rgba(244, 63, 94, 0.22)');
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R, sweep - 0.65, sweep);
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R);
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.68)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Scattered background glowing vectors
      for (let i = 0; i < ambient.length; i++) {
        const p = ambient[i];
        const x = cx + Math.cos(p.a) * R * p.r;
        const y = cy + Math.sin(p.a) * R * p.r;
        if (i % 5 === 0) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(x, y);
          ctx.strokeStyle = p.c;
          ctx.globalAlpha = 0.1;
          ctx.lineWidth = 0.55;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(x, y, p.s, 0, Math.PI * 2);
        ctx.fillStyle = p.c;
        ctx.globalAlpha = 0.36;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const curHits = hitsRef.current;
      const curStage = activeStageRef.current;
      const curPlan = planRef.current;
      const maxHits = Math.max(4, ...curHits.map((s) => s.size));
      const nodes: Array<{ idx: number; x: number; y: number }> = [];
      STAGES.forEach((_, idx) => {
        const a = (idx / STAGES.length) * Math.PI * 2 - Math.PI / 2;
        const h = curHits[idx]?.size ?? 0;
        const rNorm = 0.25 + Math.min(1, Math.sqrt(h / maxHits)) * 0.66;
        nodes.push({ idx, x: cx + Math.cos(a) * R * rNorm, y: cy + Math.sin(a) * R * rNorm });
      });

      // Smooth closed spline polygon through stage vectors
      ctx.beginPath();
      nodes.forEach((n, idx) => {
        const next = nodes[(idx + 1) % nodes.length];
        const mx = (n.x + next.x) * 0.5;
        const my = (n.y + next.y) * 0.5;
        if (idx === 0) {
          const prev = nodes[nodes.length - 1];
          ctx.moveTo((prev.x + n.x) * 0.5, (prev.y + n.y) * 0.5);
        }
        ctx.quadraticCurveTo(n.x, n.y, mx, my);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.68)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Radiating luminous vectors
      nodes.forEach((n) => {
        const st = STAGES[n.idx];
        const isCurrent = n.idx === curStage;
        const isBlocked = curPlan?.stages?.[n.idx]?.status === 'blocked';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(n.x, n.y);
        ctx.strokeStyle = isBlocked ? 'rgba(244,63,94,0.8)' : isCurrent ? st.color : 'rgba(56,189,248,0.28)';
        ctx.lineWidth = isCurrent ? 1.5 : 0.75;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(n.x, n.y, isCurrent ? 4.4 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = isBlocked ? '#f43f5e' : st.color;
        ctx.fill();
      });

      ctx.globalCompositeOperation = 'source-over';
      nodes.forEach((n) => {
        const a = (n.idx / STAGES.length) * Math.PI * 2 - Math.PI / 2;
        const lx = cx + Math.cos(a) * (R + 10);
        const ly = cy + Math.sin(a) * (R + 10);
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = n.idx === curStage ? '#ffffff' : 'rgba(148,163,184,0.72)';
        ctx.fillText(`0${n.idx + 1}`, lx, ly);
      });

      nodesRef.current = nodes;
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    for (const n of nodesRef.current) {
      if (Math.hypot(mx - n.x, my - n.y) < 16) {
        onSelectStage(n.idx);
        return;
      }
    }
  };

  return (
    <div className="hud-panel flex h-full flex-col overflow-hidden rounded-sm">
      <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1.5">
        <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-rose-300/90">
          闭环雷达覆盖图
        </span>
        <span className="font-mono-tech text-[9px] text-slate-400">9 阶段向量 · 点击跳转</span>
      </div>
      <div ref={containerRef} className="relative flex-1 min-h-[120px]">
        <canvas
          ref={canvasRef}
          onClick={handleClick}
          className="block h-full w-full cursor-pointer"
          aria-label="九阶段闭环雷达覆盖图"
        />
      </div>
    </div>
  );
};
