import React, { useEffect, useMemo, useRef } from 'react';
import { Check, Pause, Play, RotateCcw, ShieldAlert, SkipForward } from 'lucide-react';
import { STAGES } from '../lib/qualityEngine';
import type { QualityMeasurement, QualityReport, WorkflowPlan } from '../types/quality';

const STAGE_POOL_META: Array<{ sub: string; kinds: string[]; fg: string; bg: string }> = [
  { sub: '曲轴/发动机/设计', kinds: ['parts', 'engines', 'installations', 'suppliers', 'sites', 'designs', 'failures'], fg: '#f43f5e', bg: 'rgba(244,63,94,0.12)' },
  { sub: '报告/测量记录', kinds: ['reports', 'measurements'], fg: '#fb7185', bg: 'rgba(251,113,133,0.11)' },
  { sub: '批次/无损探伤', kinds: ['lots', 'ndt_scans'], fg: '#fb923c', bg: 'rgba(251,146,60,0.11)' },
  { sub: '根因/证据/传感', kinds: ['causes', 'evidence', 'sensor_logs'], fg: '#f59e0b', bg: 'rgba(245,158,11,0.11)' },
  { sub: '永久措施/SPC', kinds: ['actions', 'spc_samples'], fg: '#facc15', bg: 'rgba(250,204,21,0.10)' },
  { sub: 'FMEA/控制计划', kinds: ['revisions', 'risk_rows', 'control_rows', 'revision_links'], fg: '#38bdf8', bg: 'rgba(56,189,248,0.10)' },
  { sub: '计量校准/回执', kinds: ['calibrations'], fg: '#22d3ee', bg: 'rgba(34,211,238,0.10)' },
  { sub: '独立验证记录', kinds: ['verifications'], fg: '#34d399', bg: 'rgba(52,211,153,0.10)' },
  { sub: '闭环归档认定', kinds: [], fg: '#a78bfa', bg: 'rgba(167,139,250,0.10)' },
];

/* -----------------------------------------------------------
   1) TOP 4-PANEL DENSE TELEMETRY BAND (SYNCED TO MASTER CLOCK!)
----------------------------------------------------------- */
export type ProgressDomUpdater = (prog: number) => void;

export const TopTelemetryBand: React.FC<{
  plan: WorkflowPlan | null;
  activeStage: number;
  updaterRef: React.MutableRefObject<ProgressDomUpdater | null>;
  measurements: QualityMeasurement[];
}> = ({ plan, activeStage, updaterRef, measurements }) => {
  const glowCurveRef = useRef<SVGPathElement>(null);
  const curveRef = useRef<SVGPathElement>(null);
  const areaRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);

  const traceLines = useMemo(() => {
    if (!plan) return [];
    const out: Array<{ k: string; c: string; v: string }> = [
      { k: 'INIT', c: '#38bdf8', v: `LOAD ${plan.failure.failure_uid} // ${plan.failure.part_uid || '缺省'}` },
      { k: 'LINK', c: '#facc15', v: `${plan.failure.supplier_uid || 'NULL'} → ${plan.failure.supplier_lot_uid || 'NULL'}` },
    ];
    for (let i = 0; i <= activeStage; i++) {
      const s = plan.stages[i];
      if (!s) continue;
      out.push({
        k: `S0${i + 1}`,
        c: s.status === 'blocked' ? '#fb7185' : STAGES[i]?.color || '#4ade80',
        v: `${s.title} · ${s.evidence.length || 0} 证据`,
      });
    }
    return out.slice(-6);
  }, [plan, activeStage]);

  // Register direct DOM curve updater with App's single master rAF clock!
  useEffect(() => {
    const W = 320, H = 74, steps = 26;
    const update = (rawProg: number) => {
      const prog = Math.max(0.05, Math.min(1, rawProg));
      let d = '';
      let lastX = 8, lastY = H - 10;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * prog;
        const x = 8 + u * (W - 18);
        const y = H - 10 - Math.pow(u, 1.55) * (H - 20) + Math.sin(u * 14) * 1.2;
        d += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`;
        lastX = x;
        lastY = y;
      }
      if (glowCurveRef.current) glowCurveRef.current.setAttribute('d', d);
      if (curveRef.current) curveRef.current.setAttribute('d', d);
      if (areaRef.current) areaRef.current.setAttribute('d', `${d} L${lastX.toFixed(1)},${H} L8,${H} Z`);
      if (dotRef.current) {
        dotRef.current.setAttribute('cx', lastX.toFixed(1));
        dotRef.current.setAttribute('cy', lastY.toFixed(1));
      }
      if (haloRef.current) {
        haloRef.current.setAttribute('cx', lastX.toFixed(1));
        haloRef.current.setAttribute('cy', lastY.toFixed(1));
      }
    };
    updaterRef.current = update;
    update(0.42);
    return () => {
      if (updaterRef.current === update) updaterRef.current = null;
    };
  }, [updaterRef]);

  const failMeas = measurements.filter((m) => m.judgement === '不合格');
  const firstFail = failMeas[0];
  const passCount = measurements.filter((m) => m.judgement === '合格').length;

  return (
    <div className="grid shrink-0 grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1.15fr_0.75fr]">
      {/* Panel A: Live Colored Terminal Stream */}
      <div className="flex h-[106px] flex-col overflow-hidden rounded-xs border border-white/10 bg-[#050a11] px-2.5 py-1.5">
        <div className="mb-1 flex shrink-0 items-center justify-between font-mono-tech text-[10px]">
          <span className="font-semibold text-cyan-300">01 追溯查询终端</span>
          <span className="text-emerald-400">实时运行</span>
        </div>
        <div className="flex-1 overflow-hidden space-y-[2px] font-mono-tech text-[9.5px] leading-[1.28]">
          {traceLines.slice(-5).map((l, idx) => (
            <div key={idx} className="truncate">
              <span className="mr-1.5 font-bold" style={{ color: l.c }}>{l.k}</span>
              <span className="text-slate-300">{l.v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Panel B: Stage Execution Matrix */}
      <div className="flex h-[106px] flex-col overflow-hidden rounded-xs border border-white/10 bg-[#050a11] px-2.5 py-1.5">
        <div className="mb-1 flex shrink-0 items-center justify-between font-mono-tech text-[10px]">
          <span className="font-semibold text-amber-300">02 三模型闭环矩阵</span>
          <span className="text-slate-400">0{activeStage + 1} / 09</span>
        </div>
        <div className="grid flex-1 grid-cols-3 gap-1">
          {STAGES.map((st, idx) => {
            const reached = idx <= activeStage;
            const cur = idx === activeStage;
            const blk = plan?.stages?.[idx]?.status === 'blocked';
            return (
              <div
                key={st.id}
                className="flex items-center justify-between rounded-[2px] border px-1.5 py-[2px] font-mono-tech text-[9.5px]"
                style={{
                  borderColor: cur ? (blk ? '#fb7185' : st.color) : 'rgba(51,65,85,0.45)',
                  backgroundColor: cur ? 'rgba(14,32,48,0.9)' : reached ? 'rgba(15,23,42,0.55)' : 'rgba(2,6,12,0.65)',
                  color: blk ? '#fda4af' : reached ? '#e2e8f0' : '#475569',
                }}
              >
                <span className="truncate">0{idx + 1} {st.shortLabel.slice(0, 2)}</span>
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: blk ? '#f43f5e' : reached ? st.color : '#334155' }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Panel C: Live Sweeping Emerald Parabolic Curve */}
      <div className="flex h-[106px] flex-col overflow-hidden rounded-xs border border-white/10 bg-[#050a11] px-2 py-1.5">
        <div className="flex shrink-0 items-center justify-between px-0.5 font-mono-tech text-[10px]">
          <span className="font-semibold text-emerald-300">03 扫描收敛曲线</span>
          <span className="text-slate-400">
            合格 <strong className="text-emerald-400">{passCount}</strong> / 超差 <strong className="text-rose-400">{failMeas.length}</strong>
          </span>
        </div>
        <svg viewBox="0 0 320 74" className="min-h-0 flex-1 w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="vidSweepFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4ade80" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#050a11" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1="0" y1="22" x2="320" y2="22" stroke="rgba(148,163,184,0.14)" strokeDasharray="3 5" strokeWidth="0.8" />
          <line x1="0" y1="48" x2="320" y2="48" stroke="rgba(148,163,184,0.1)" strokeDasharray="3 5" strokeWidth="0.8" />
          <path ref={areaRef} fill="url(#vidSweepFill)" />
          <path ref={glowCurveRef} fill="none" stroke="#4ade80" strokeWidth="6" strokeLinecap="round" opacity="0.24" />
          <path ref={curveRef} fill="none" stroke="#e2ffe9" strokeWidth="2.0" strokeLinecap="round" />
          <circle ref={haloRef} r="7.5" fill="rgba(74,222,128,0.28)" />
          <circle ref={dotRef} r="3.2" fill="#ffffff" />
        </svg>
      </div>

      {/* Panel D: Critical Out-of-Spec Readout */}
      <div className="flex h-[106px] flex-col justify-between overflow-hidden rounded-xs border border-amber-400/20 bg-[#0b0905] px-3 py-1.5">
        <div className="font-mono-tech text-[10px] font-semibold text-amber-300">04 关键异常读数</div>
        {firstFail ? (
          <div>
            <div className="truncate text-[11px] text-slate-300">{firstFail.metric}</div>
            <div className="flex items-baseline gap-1 font-display">
              <span className="text-2xl font-bold leading-none text-rose-400 tabular-nums">{firstFail.value}</span>
              <span className="font-mono-tech text-[10px] text-slate-400">{firstFail.unit}</span>
            </div>
            <div className="font-mono-tech text-[9.5px] text-slate-500">
              限值 {firstFail.lower ?? '-'} ~ {firstFail.upper ?? '-'}
            </div>
          </div>
        ) : (
          <div className="font-mono-tech text-xs text-emerald-300">当前无超差测量项</div>
        )}
      </div>
    </div>
  );
};

/* -----------------------------------------------------------
   2) LEFT 9-STAGE CORRESPONDING RAINBOW BAR CARDS
      (1:1 EXACT ORDER, COLOR, POOL & LIVE HIT MATCH WITH RIGHT!)
----------------------------------------------------------- */
export const LeftBarColumn: React.FC<{
  categoryTotals: Record<string, number>;
  hitsByStage: Array<Set<string>>;
  activeStage: number;
  plan: WorkflowPlan | null;
  scanProgressRef: React.MutableRefObject<number>;
  onSelectStage: (idx: number) => void;
  leftCardPortRefs: React.MutableRefObject<Array<HTMLElement | null>>;
}> = ({ categoryTotals, hitsByStage, activeStage, plan, scanProgressRef, onSelectStage, leftCardPortRefs }) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const hoveredRef = useRef(false);
  const activeStageRef = useRef(activeStage);
  const fillRefs = useRef<Array<HTMLDivElement | null>>([]);
  const numRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const totalsRef = useRef<Array<{ pct: number; total: number; hit: number }>>([]);
  const copy0Refs = useRef<Array<HTMLButtonElement | null>>([]);
  const copy1Refs = useRef<Array<HTMLButtonElement | null>>([]);

  const CARD_H = 44;
  const GAP = 5;
  const STRIDE = CARD_H + GAP;

  const rows = useMemo(() => {
    const raw = STAGES.map((st, idx) => {
      const meta = STAGE_POOL_META[idx];
      const poolTotal = meta.kinds.reduce((sum, k) => sum + (categoryTotals[k] || 0), 0);
      const hitCount = hitsByStage[idx]?.size ?? 0;
      const blocked = plan?.stages?.[idx]?.status === 'blocked';
      return {
        idx,
        code: `0${idx + 1}`,
        label: st.shortLabel,
        sub: meta.sub,
        fg: blocked ? '#fb7185' : meta.fg,
        bg: blocked ? 'rgba(244,63,94,0.14)' : meta.bg,
        total: poolTotal,
        hit: hitCount,
        blocked,
      };
    });
    const max = Math.max(1, ...raw.map((r) => r.total));
    return raw.map((r) => ({
      ...r,
      pct: r.total === 0 ? 18 : Math.max(20, Math.round((r.total / max) * 100)),
    }));
  }, [categoryTotals, hitsByStage, plan]);

  useEffect(() => { activeStageRef.current = activeStage; }, [activeStage]);
  useEffect(() => {
    totalsRef.current = rows.map((r) => ({ pct: r.pct, total: r.total, hit: r.hit }));
  }, [rows]);

  // Smooth GPU-accelerated vertical infinite scroll loop + synced horizontal bar fills
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const totalHeight = rows.length * STRIDE;
    let raf = 0;
    let offset = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const track = trackRef.current;
      const vp = viewportRef.current;
      if (track && vp && totalHeight > 0) {
        if (!prefersReduced && !hoveredRef.current) {
          // Gentle, buttery continuous upward scroll like the reference video!
          offset = (offset + dt * 26) % totalHeight;
        }
        track.style.transform = `translate3d(0, ${(-offset).toFixed(2)}px, 0)`;

        // Point leftCardPortRefs[idx] to whichever duplicate copy is currently inside the viewport
        const vpH = vp.clientHeight;
        for (let i = 0; i < rows.length; i++) {
          const y0 = i * STRIDE - offset;
          const y1 = (i + rows.length) * STRIDE - offset;
          const visible0 = y0 + CARD_H * 0.5 >= 0 && y0 + CARD_H * 0.5 <= vpH;
          const visible1 = y1 + CARD_H * 0.5 >= 0 && y1 + CARD_H * 0.5 <= vpH;
          leftCardPortRefs.current[i] = visible0
            ? copy0Refs.current[i]
            : visible1
            ? copy1Refs.current[i]
            : copy0Refs.current[i];
        }
      }

      // Sync crisp horizontal fill bars & rolling display numbers cleanly
      const prog = Math.max(0.05, Math.min(1, scanProgressRef.current));
      const cur = activeStageRef.current;
      const meta = totalsRef.current;
      for (let i = 0; i < meta.length; i++) {
        const m = meta[i];
        const stageScale = i < cur ? 1 : i === cur ? 0.55 + 0.45 * prog : 0.25 + 0.35 * prog;
        const fillEl = fillRefs.current[i];
        if (fillEl) {
          const w = (m.pct / 100) * stageScale;
          fillEl.style.transform = `scaleX(${Math.max(0.04, Math.min(1, w)).toFixed(3)})`;
        }
        const nEl = numRefs.current[i];
        if (nEl) {
          const target = m.total > 0 ? m.total : m.hit;
          if (target > 0) {
            const val = Math.round(target * (i <= cur ? 1 : 0.65 + 0.35 * prog));
            const nextTxt = String(val);
            if (nEl.textContent !== nextTxt) nEl.textContent = nextTxt;
          } else if (nEl.textContent !== '—') {
            nEl.textContent = '—';
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rows.length, STRIDE, scanProgressRef, leftCardPortRefs]);

  const renderCard = (r: (typeof rows)[number], copyIdx: 0 | 1) => {
    const isActive = r.idx === activeStage;
    const isReached = r.idx <= activeStage;
    return (
      <button
        key={`${copyIdx}-${r.code}`}
        ref={(el) => {
          if (copyIdx === 0) copy0Refs.current[r.idx] = el;
          else copy1Refs.current[r.idx] = el;
        }}
        type="button"
        onClick={() => onSelectStage(r.idx)}
        className={`relative flex w-full shrink-0 items-center justify-between overflow-hidden rounded-[2px] border px-2.5 text-left transition-[opacity,border-color] duration-200 cursor-pointer ${
          isActive ? 'ring-1 ring-white/80 opacity-100' : isReached ? 'opacity-92 hover:opacity-100' : 'opacity-55 hover:opacity-90'
        }`}
        style={{
          height: `${CARD_H}px`,
          marginBottom: `${GAP}px`,
          borderColor: isActive ? r.fg : `${r.fg}44`,
          backgroundColor: r.bg,
        }}
      >
        {/* Clean crisp horizontal bar fill (only bound ref on copy 0 + mirror CSS width on copy 1) */}
        <div
          ref={copyIdx === 0 ? (el) => { fillRefs.current[r.idx] = el; } : undefined}
          className="pointer-events-none absolute inset-y-0 left-0 w-full origin-left opacity-28 transition-transform duration-150"
          style={{
            background: `linear-gradient(90deg, ${r.fg}14, ${r.fg}aa)`,
            transform: copyIdx === 1 ? `scaleX(${Math.max(0.08, (r.pct / 100) * (isReached ? 1 : 0.45)).toFixed(3)})` : undefined,
          }}
        />
        <div
          className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-full origin-left"
          style={{
            backgroundColor: r.fg,
            opacity: isActive ? 0.95 : isReached ? 0.55 : 0.22,
            transform: `scaleX(${Math.max(0.12, (r.pct / 100) * (isReached ? 1 : 0.45)).toFixed(3)})`,
          }}
        />
        <div className="relative z-10 min-w-0 pr-1.5">
          <div className="flex items-center gap-1 truncate text-[11px] font-semibold leading-tight text-white">
            <span className="font-mono-tech text-[10px]" style={{ color: r.fg }}>{r.code}</span>
            <span className="truncate">{r.label}</span>
          </div>
          <div className="truncate font-mono-tech text-[9px] leading-tight text-slate-200/85">
            {r.hit > 0 ? (
              <span className="text-emerald-300">命中 {r.hit} · {r.sub}</span>
            ) : r.blocked ? (
              <span className="text-rose-300">阻断 · {r.sub}</span>
            ) : (
              <span>{r.sub}</span>
            )}
          </div>
        </div>
        <span
          ref={copyIdx === 0 ? (el) => { numRefs.current[r.idx] = el; } : undefined}
          className="relative z-10 shrink-0 font-display text-lg font-bold leading-none tabular-nums"
          style={{ color: r.fg, textShadow: isActive ? `0 0 12px ${r.fg}` : `0 0 8px ${r.fg}55` }}
        >
          {r.total > 0 ? r.total : (r.hit > 0 ? r.hit : '—')}
        </span>
      </button>
    );
  };

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-xs border border-white/10 bg-[#040910]"
      onMouseEnter={() => { hoveredRef.current = true; }}
      onMouseLeave={() => { hoveredRef.current = false; }}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-2.5 py-1 font-mono-tech text-[10px]">
        <span className="font-semibold text-cyan-300">分阶段实体池</span>
        <span className="text-slate-500">自动滚动 · 1:1</span>
      </div>
      <div
        ref={viewportRef}
        className="relative min-h-0 flex-1 overflow-hidden px-1.5"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 6%, black 94%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 6%, black 94%, transparent 100%)',
        }}
      >
        <div ref={trackRef} className="py-1.5 will-change-transform">
          {rows.map((r) => renderCard(r, 0))}
          {rows.map((r) => renderCard(r, 1))}
        </div>
      </div>
    </div>
  );
};

/* -----------------------------------------------------------
   3) RIGHT 9-STAGE EVENT STREAM (1:1 LOCKED WITH LEFT & 3D!)
----------------------------------------------------------- */
export const RightEventStream: React.FC<{
  promptText: string;
  plan: WorkflowPlan | null;
  activeStage: number;
  hitsByStage: Array<Set<string>>;
  scanProgressRef: React.MutableRefObject<number>;
  onSelectStage: (idx: number) => void;
  cardPortRefs: React.MutableRefObject<Array<HTMLElement | null>>;
}> = ({ promptText, plan, activeStage, hitsByStage, scanProgressRef, onSelectStage, cardPortRefs }) => {
  const headerWaveRef = useRef<HTMLCanvasElement>(null);
  const rowWaveRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const activeStageRef = useRef(activeStage);
  const metaRef = useRef<Array<{ color: string; blocked: boolean; hit: number }>>([]);

  useEffect(() => { activeStageRef.current = activeStage; }, [activeStage]);
  useEffect(() => {
    metaRef.current = STAGES.map((st, idx) => {
      const blk = plan?.stages?.[idx]?.status === 'blocked';
      return {
        color: blk ? '#fb7185' : STAGE_POOL_META[idx]?.fg || st.color,
        blocked: blk,
        hit: hitsByStage[idx]?.size ?? 0,
      };
    });
  }, [plan, hitsByStage]);

  // Single shared 60fps Canvas2D rAF loop: live glowing waveform graphs across the entire right column!
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let t = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!prefersReduced) t += dt;

      const curStage = activeStageRef.current;
      const prog = Math.max(0.04, Math.min(1, scanProgressRef.current));
      const metas = metaRef.current;
      const activeCol = metas[curStage]?.color || '#facc15';

      // 1) Top dual-channel sweeping live waveform strip under prompt echo
      const hcv = headerWaveRef.current;
      if (hcv) {
        const ctx = hcv.getContext('2d');
        if (ctx) {
          const W = hcv.width;
          const H = hcv.height;
          ctx.clearRect(0, 0, W, H);
          // center reference line
          ctx.strokeStyle = 'rgba(148,163,184,0.16)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(0, H * 0.5);
          ctx.lineTo(W, H * 0.5);
          ctx.stroke();

          // secondary cyan shimmer wave
          ctx.strokeStyle = 'rgba(56,189,248,0.55)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 2) {
            const u = x / W;
            const env = Math.sin(u * Math.PI);
            const y = H * 0.5 + Math.sin(u * 20 + t * 3.8) * H * 0.28 * env;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // primary filled stage/gold wave
          ctx.beginPath();
          for (let x = 0; x <= W; x += 2) {
            const u = x / W;
            const env = 0.35 + 0.65 * Math.sin(u * Math.PI);
            const y = H * 0.54 - (Math.sin(u * 16 - t * 4.6) * 0.65 + Math.cos(u * 34 + t * 2.5) * 0.35) * env * H * 0.34;
            if (x === 0) ctx.moveTo(x, H);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(W, H);
          ctx.closePath();
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, `${activeCol}52`);
          g.addColorStop(1, `${activeCol}02`);
          ctx.fillStyle = g;
          ctx.fill();

          ctx.strokeStyle = activeCol;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 2) {
            const u = x / W;
            const env = 0.35 + 0.65 * Math.sin(u * Math.PI);
            const y = H * 0.54 - (Math.sin(u * 16 - t * 4.6) * 0.65 + Math.cos(u * 34 + t * 2.5) * 0.35) * env * H * 0.34;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }

      // 2) Per-stage flowing live waveform graph inside each of the 9 right rows
      for (let i = 0; i < metas.length; i++) {
        const cv = rowWaveRefs.current[i];
        if (!cv) continue;
        const ctx = cv.getContext('2d');
        if (!ctx) continue;
        const m = metas[i];
        const W = cv.width;
        const H = cv.height;
        const isActive = i === curStage;
        const isReached = i <= curStage;

        ctx.clearRect(0, 0, W, H);

        // faint horizontal baseline
        ctx.strokeStyle = `${m.color}${isActive ? '33' : '1a'}`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(0, H * 0.62);
        ctx.lineTo(W, H * 0.62);
        ctx.stroke();

        const amp = isActive ? H * 0.34 : isReached ? H * 0.22 * (0.65 + 0.35 * Math.min(1, m.hit / 12)) : H * 0.09;
        const freq = 10 + (i % 4) * 3.5;
        const spd = isActive ? 5.0 : isReached ? 3.2 : 1.6;
        const phase = i * 1.37;

        // soft filled area under waveform
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 2) {
          const u = x / W;
          const env = 0.18 + 0.82 * u; // subtly opens stronger on the right side
          const wave =
            Math.sin(u * freq - t * spd + phase) * 0.62 +
            Math.cos(u * (freq * 2.15) + t * (spd * 0.6) - phase) * 0.38;
          const y = H * 0.62 - wave * amp * env;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        const wg = ctx.createLinearGradient(0, 0, 0, H);
        wg.addColorStop(0, `${m.color}${isActive ? '4a' : isReached ? '26' : '10'}`);
        wg.addColorStop(1, `${m.color}02`);
        ctx.fillStyle = wg;
        ctx.fill();

        // crisp glowing waveform curve
        ctx.strokeStyle = m.color;
        ctx.globalAlpha = isActive ? 0.96 : isReached ? 0.65 : 0.28;
        ctx.lineWidth = isActive ? 1.55 : 1.1;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const u = x / W;
          const env = 0.18 + 0.82 * u;
          const wave =
            Math.sin(u * freq - t * spd + phase) * 0.62 +
            Math.cos(u * (freq * 2.15) + t * (spd * 0.6) - phase) * 0.38;
          const y = H * 0.62 - wave * amp * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // traveling glowing pulse dot along active row's wave
        if (isActive) {
          const dotU = (t * 0.48 + prog * 0.3) % 1;
          const dotEnv = 0.18 + 0.82 * dotU;
          const dotWave =
            Math.sin(dotU * freq - t * spd + phase) * 0.62 +
            Math.cos(dotU * (freq * 2.15) + t * (spd * 0.6) - phase) * 0.38;
          const dx = dotU * W;
          const dy = H * 0.62 - dotWave * amp * dotEnv;
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.95;
          ctx.beginPath();
          ctx.arc(dx, dy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scanProgressRef]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#040910]">
      <div className="flex shrink-0 items-center justify-between border-b border-white/[0.06] px-2.5 py-1 font-mono-tech text-[10px]">
        <span className="font-semibold text-amber-300">步骤追踪事件流</span>
        <span className="text-emerald-400">波形 · 0{activeStage + 1}/09</span>
      </div>
      <div className="shrink-0 border-b border-amber-400/15 bg-[#120d06]/70 px-2.5 py-1 font-mono-tech text-[9.5px] text-amber-200 truncate">
        &gt; {promptText}
      </div>
      <div className="relative h-[30px] shrink-0 overflow-hidden border-b border-white/[0.06] bg-[#03070e]">
        <canvas ref={headerWaveRef} width={280} height={30} className="block h-full w-full" />
        <span className="pointer-events-none absolute left-2 top-0.5 font-mono-tech text-[8.5px] text-amber-300/80">
          实时信号波形
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-1 py-0.5">
        {STAGES.map((st, idx) => {
          const pStage = plan?.stages?.[idx];
          const cur = idx === activeStage;
          const reached = idx <= activeStage;
          const blk = pStage?.status === 'blocked';
          const hit = hitsByStage[idx]?.size ?? 0;
          const accent = blk ? '#fb7185' : st.color;
          const leftColor = blk ? '#fb7185' : STAGE_POOL_META[idx]?.fg || st.color;
          return (
            <button
              key={`${plan?.failure?.failure_uid}-${st.id}`}
              ref={(el) => { cardPortRefs.current[idx] = el; }}
              type="button"
              onClick={() => onSelectStage(idx)}
              className={`relative flex min-h-0 flex-1 w-full flex-col justify-center gap-[1px] overflow-hidden border-0 border-b border-white/[0.045] px-2.5 py-1 text-left transition-[opacity,background] duration-200 last:border-b-0 cursor-pointer ${
                cur ? 'opacity-100' : reached ? 'opacity-90 hover:opacity-100' : 'opacity-46 hover:opacity-82'
              }`}
              style={{
                background: cur
                  ? `linear-gradient(90deg, ${leftColor}1c 0%, rgba(4,9,16,0) 75%)`
                  : 'transparent',
              }}
            >
              {/* Sleek left hairline indicator on active stage (no full box border) */}
              {cur && (
                <span
                  className="pointer-events-none absolute inset-y-1 left-0 w-[2px]"
                  style={{ backgroundColor: leftColor, boxShadow: `0 0 8px ${leftColor}` }}
                />
              )}
              {/* Right-side flowing live waveform graph */}
              <canvas
                ref={(el) => { rowWaveRefs.current[idx] = el; }}
                width={200}
                height={38}
                className="pointer-events-none absolute inset-y-0 right-0 h-full w-[68%]"
              />
              {/* Subtle left scrim keeping typography super crisp */}
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-[50%]"
                style={{
                  background: 'linear-gradient(90deg, rgba(4,9,16,0.88) 45%, rgba(4,9,16,0))',
                }}
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 truncate text-[11px] font-semibold leading-tight text-white">
                  {blk ? (
                    <ShieldAlert className="h-3 w-3 shrink-0 text-rose-400" />
                  ) : cur ? (
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: leftColor }} />
                  ) : reached ? (
                    <Check className="h-3 w-3 shrink-0" style={{ color: accent }} />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-600" />
                  )}
                  <span className="font-mono-tech text-[10px]" style={{ color: leftColor }}>0{idx + 1}</span>
                  <span className="truncate">{st.shortLabel}</span>
                </span>
                <span
                  className="shrink-0 font-mono-tech text-[10.5px] font-bold"
                  style={{ color: leftColor, textShadow: cur ? `0 0 8px ${leftColor}` : 'none' }}
                >
                  {blk ? '阻断' : hit > 0 ? hit : '待办'}
                </span>
              </div>
              {pStage && (
                <p className="relative z-10 truncate font-mono-tech text-[9px] leading-tight text-slate-300/85">
                  {pStage.summary}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* -----------------------------------------------------------
   4) BOTTOM-CENTER DENSE MEASUREMENT MATRIX LEDGER
----------------------------------------------------------- */
export const BottomMatrixLedger: React.FC<{
  measurements: QualityMeasurement[];
  reports: QualityReport[];
  onOpenReport: (r: QualityReport) => void;
}> = ({ measurements, reports, onOpenReport }) => {
  const repMap = Object.fromEntries(reports.map((r) => [r.report_uid, r]));
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xs border border-white/10 bg-[#040910]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1 font-mono-tech text-[10px]">
        <span className="font-semibold text-cyan-300">实测证据明细矩阵</span>
        <span className="text-slate-500">{measurements.length} 条记录 · 点击打开报告</span>
      </div>
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse font-mono-tech text-[10.5px]">
          <thead className="sticky top-0 bg-[#07101c] text-slate-400">
            <tr>
              <th className="px-2.5 py-1 text-left">报告编号</th>
              <th className="px-2 py-1 text-left">检验项目</th>
              <th className="px-2 py-1 text-right">实测值</th>
              <th className="px-2 py-1 text-center">规格区间</th>
              <th className="px-2.5 py-1 text-right">判定</th>
            </tr>
          </thead>
          <tbody>
            {measurements.slice(0, 24).map((m) => {
              const fail = m.judgement === '不合格';
              const rep = repMap[m.report_uid];
              return (
                <tr
                  key={m.measurement_uid}
                  onClick={() => rep && onOpenReport(rep)}
                  className={`border-t border-slate-800/45 transition-colors ${rep ? 'cursor-pointer hover:bg-cyan-500/12' : ''}`}
                >
                  <td className="px-2.5 py-1 text-slate-400 whitespace-nowrap">{m.report_uid.replace('REP-', '')}</td>
                  <td className="px-2 py-1 text-slate-100 whitespace-nowrap">{m.metric}</td>
                  <td className={`px-2 py-1 text-right font-semibold whitespace-nowrap ${fail ? 'text-rose-400' : 'text-emerald-300'}`}>
                    {m.value} <span className="font-normal text-slate-500">{m.unit}</span>
                  </td>
                  <td className="px-2 py-1 text-center text-slate-400 whitespace-nowrap">
                    {m.lower ?? '-'} ~ {m.upper ?? '-'}
                  </td>
                  <td className={`px-2.5 py-1 text-right font-semibold whitespace-nowrap ${fail ? 'text-rose-400' : 'text-slate-300'}`}>
                    {m.judgement}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* -----------------------------------------------------------
   5) BOTTOM-RIGHT ICONIC GIANT GLOWING GREEN COUNTER
      (60fps direct-DOM ticking synced to scanProgressRef!)
----------------------------------------------------------- */
export const GiantCounterPanel: React.FC<{
  updaterRef: React.MutableRefObject<ProgressDomUpdater | null>;
  totalUniverse: number;
  hitsByStage: Array<Set<string>>;
  activeStage: number;
  isPlaying: boolean;
  speed: 1 | 2 | 4;
  onTogglePlay: () => void;
  onReplay: () => void;
  onStepNext: () => void;
  onChangeSpeed: (s: 1 | 2 | 4) => void;
}> = ({
  updaterRef,
  totalUniverse,
  hitsByStage,
  activeStage,
  isPlaying,
  speed,
  onTogglePlay,
  onReplay,
  onStepNext,
  onChangeSpeed,
}) => {
  const numRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const lastTextRef = useRef<string>('');

  useEffect(() => {
    const update = (rawProg: number) => {
      const prog = Math.max(0, Math.min(1, rawProg));
      const val = Math.round(prog * totalUniverse);
      const formatted = val.toLocaleString();
      if (formatted !== lastTextRef.current) {
        lastTextRef.current = formatted;
        if (numRef.current) numRef.current.textContent = formatted;
        if (subRef.current) subRef.current.textContent = `${Math.round(prog * 100)}%`;
      }
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${prog.toFixed(4)})`;
      }
    };
    updaterRef.current = update;
    update(0.42);
    return () => {
      if (updaterRef.current === update) updaterRef.current = null;
    };
  }, [updaterRef, totalUniverse]);

  const bars = STAGES.map((st, idx) => ({ idx, c: st.color, n: hitsByStage[idx]?.size ?? 0 }));
  const maxB = Math.max(1, ...bars.map((b) => b.n));

  return (
    <div className="flex h-full flex-col justify-between overflow-hidden rounded-xs border border-emerald-400/30 bg-[#05100c] px-3 py-2">
      <div className="flex items-center justify-between font-mono-tech text-[10px]">
        <span className="font-semibold text-emerald-300">实时扫描节点</span>
        <div ref={subRef} className="text-emerald-400 font-semibold">42%</div>
      </div>
      <div className="flex items-end justify-between gap-2">
        <div
          ref={numRef}
          className="font-display text-5xl font-bold leading-none text-emerald-400 glow-emerald tabular-nums"
        >
          633
        </div>
        <div className="flex h-11 flex-1 items-end justify-end gap-1">
          {bars.map((b) => (
            <div
              key={b.idx}
              className="w-2 rounded-t-[1px] transition-[height,background-color] duration-300"
              style={{
                height: `${b.idx <= activeStage ? Math.max(16, Math.round((b.n / maxB) * 100)) : 12}%`,
                backgroundColor: b.idx <= activeStage ? (b.idx === activeStage ? '#4ade80' : b.c) : 'rgba(51,65,85,0.4)',
                boxShadow: b.idx === activeStage ? '0 0 8px rgba(74,222,128,0.85)' : 'none',
              }}
            />
          ))}
        </div>
      </div>
      <div className="h-[2px] w-full overflow-hidden rounded-full bg-emerald-950/90">
        <div
          ref={barRef}
          className="h-full w-full origin-left bg-gradient-to-r from-cyan-400 via-emerald-400 to-lime-300 will-change-transform"
          style={{ transform: 'scaleX(0.42)' }}
        />
      </div>
      <div className="flex items-center justify-between gap-1 border-t border-emerald-500/20 pt-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex items-center gap-1 rounded-xs border border-emerald-400/45 bg-emerald-500/18 px-2 py-0.5 text-[10.5px] text-emerald-100 cursor-pointer"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {isPlaying ? '暂停' : '播放'}
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="rounded-xs border border-slate-700 bg-slate-900/70 p-1 text-slate-300 hover:text-white cursor-pointer"
            aria-label="重播"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onStepNext}
            className="rounded-xs border border-slate-700 bg-slate-900/70 p-1 text-slate-300 hover:text-white cursor-pointer"
            aria-label="单步"
          >
            <SkipForward className="h-3 w-3" />
          </button>
        </div>
        <div className="flex items-center gap-1">
          {([1, 2, 4] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChangeSpeed(s)}
              className={`rounded-xs border px-1.5 py-0.5 font-mono-tech text-[10px] cursor-pointer ${
                speed === s ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-slate-800 text-slate-500 hover:text-white'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
