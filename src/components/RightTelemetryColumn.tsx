import React, { useEffect, useRef, useState } from 'react';
import { Check, FileText, Lock, ShieldAlert, X } from 'lucide-react';
import { STAGES } from '../lib/qualityEngine';
import type { RecordStar, WorkflowPlan } from '../types/quality';

interface RightTelemetryColumnProps {
  plan: WorkflowPlan | null;
  hitsByStage: Array<Set<string>>;
  cumulativeSet: Set<string>;
  totalPool: number;
  activeStage: number;
  selectedStar: RecordStar | null;
  onClearStar: () => void;
  onSelectStage: (idx: number) => void;
  onOpenReportById: (reportUid: string) => void;
  onOpenFmeaTab: () => void;
}

export const RightTelemetryColumn: React.FC<RightTelemetryColumnProps> = ({
  plan,
  hitsByStage,
  cumulativeSet,
  totalPool,
  activeStage,
  selectedStar,
  onClearStar,
  onSelectStage,
  onOpenReportById,
  onOpenFmeaTab,
}) => {
  // Smooth animated glowing counter (matches video's iconic giant green counter!)
  const targetVal = cumulativeSet.size;
  const [displayVal, setDisplayVal] = useState(targetVal);
  const prevRef = useRef(targetVal);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = targetVal;
    prevRef.current = endVal;
    if (startVal === endVal) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplayVal(endVal);
      return;
    }
    const startTime = performance.now();
    const duration = 420;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayVal(Math.round(startVal + (endVal - startVal) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [targetVal]);

  const stageHitBars = STAGES.map((st, idx) => ({
    idx,
    color: st.color,
    count: hitsByStage[idx]?.size ?? 0,
    blocked: plan?.stages?.[idx]?.status === 'blocked',
  }));
  const maxBar = Math.max(1, ...stageHitBars.map((b) => b.count));

  const currentStageData = plan?.stages?.[activeStage];
  const docCount = plan?.documents?.length ?? 0;
  const reportIds = (currentStageData?.evidence || []).filter((e) => e.startsWith('REP-'));

  return (
    <div className="flex h-full flex-col gap-1.5 overflow-hidden">
      {/* Upper: 9-Stage Live Investigation Terminal Stream */}
      <div className="hud-panel flex min-h-0 flex-[1.25] flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1.5">
          <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-amber-300">
            调查阶段事件流
          </span>
          <span className="font-mono-tech text-[9px] text-slate-400">
            点击切换阶段
          </span>
        </div>
        <div className="flex-1 overflow-y-auto px-1.5 py-1.5 space-y-1">
          {STAGES.map((st, idx) => {
            const pStage = plan?.stages?.[idx];
            const isCurrent = idx === activeStage;
            const reached = idx <= activeStage;
            const blocked = pStage?.status === 'blocked';
            const hitCount = hitsByStage[idx]?.size ?? 0;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(idx)}
                className={`flex w-full items-start gap-2 rounded-xs border px-2 py-1 text-left transition-all cursor-pointer ${
                  isCurrent
                    ? blocked
                      ? 'border-rose-400/60 bg-rose-500/15'
                      : 'border-cyan-400/60 bg-cyan-500/15 shadow-[0_0_12px_rgba(34,211,238,0.12)]'
                    : reached
                    ? 'border-slate-800/80 bg-slate-900/55 hover:border-slate-700'
                    : 'border-transparent bg-slate-950/40 opacity-60 hover:opacity-100'
                }`}
              >
                <span
                  className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-xs font-mono-tech text-[9px] font-bold"
                  style={{
                    color: blocked ? '#fb7185' : reached ? st.color : '#64748b',
                    backgroundColor: blocked
                      ? 'rgba(244,63,94,0.16)'
                      : reached
                      ? `${st.color}20`
                      : 'rgba(30,41,59,0.5)',
                  }}
                >
                  {blocked ? <ShieldAlert className="h-2.5 w-2.5" /> : reached ? <Check className="h-2.5 w-2.5" /> : `0${idx + 1}`}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[10.5px] font-medium text-slate-100">
                      0{idx + 1} {st.shortLabel}
                    </span>
                    <span
                      className="shrink-0 font-mono-tech text-[9.5px] font-semibold"
                      style={{ color: blocked ? '#fb7185' : hitCount > 0 ? st.color : '#64748b' }}
                    >
                      {blocked ? '阻断' : hitCount}
                    </span>
                  </div>
                  {pStage && (
                    <p className="mt-0.5 truncate font-mono-tech text-[9px] text-slate-400">
                      {pStage.summary}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Middle: Giant Glowing Emerald Digital Convergence Counter (Signature video motif!) */}
      <div className="hud-panel-amber relative flex flex-col justify-between overflow-hidden rounded-sm px-3 py-2.5 shrink-0">
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-[9.5px] tracking-wider text-emerald-300/90">
            累计命中收敛规模
          </span>
          <span className="font-mono-tech text-[9px] text-amber-300/80">
            池 {totalPool} 条
          </span>
        </div>
        <div className="mt-1 flex items-end justify-between gap-3">
          <div className="font-display text-4xl font-bold leading-none tracking-tight text-emerald-400 glow-emerald tabular-nums">
            {displayVal.toLocaleString()}
          </div>
          {/* Mini 9-bar sparkline histogram beside giant counter */}
          <div className="flex h-9 flex-1 items-end justify-end gap-0.5">
            {stageHitBars.map((b) => {
              const hPct = Math.max(12, Math.round((b.count / maxBar) * 100));
              const active = b.idx === activeStage;
              return (
                <div
                  key={b.idx}
                  className="w-1.5 rounded-t-[1px] transition-all duration-300"
                  style={{
                    height: `${b.idx <= activeStage ? hPct : 14}%`,
                    backgroundColor: b.blocked
                      ? '#f43f5e'
                      : b.idx <= activeStage
                      ? active
                        ? '#4ade80'
                        : b.color
                      : 'rgba(100,116,139,0.28)',
                    boxShadow: active ? '0 0 8px rgba(74,222,128,0.8)' : 'none',
                  }}
                  title={`阶段 0${b.idx + 1}: ${b.count} 条命中`}
                />
              );
            })}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 border-t border-cyan-500/15 pt-1.5 font-mono-tech text-[9.5px]">
          <div>
            <div className="text-slate-500">本阶命中</div>
            <div className="font-semibold text-cyan-300">{hitsByStage[activeStage]?.size ?? 0}</div>
          </div>
          <div>
            <div className="text-slate-500">受控文档</div>
            <div className="font-semibold text-amber-300">{docCount}</div>
          </div>
          <div>
            <div className="text-slate-500">验证次数</div>
            <div className="font-semibold text-emerald-300">{plan?.verification_count ?? 0}</div>
          </div>
        </div>
      </div>

      {/* Lower: Live Evidence / Star Inspector + Quick Controlled Doc Triggers */}
      <div className="hud-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1.5">
          <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-violet-300">
            {selectedStar ? '星体记录详情' : '当前证据与受控文件'}
          </span>
          {selectedStar && (
            <button
              type="button"
              onClick={onClearStar}
              className="flex items-center gap-0.5 font-mono-tech text-[9px] text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-2.5 w-2.5" />
              返回阶段
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto px-2.5 py-2 text-[10.5px] leading-relaxed">
          {selectedStar ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono-tech">
                <span className="font-semibold text-cyan-300">{selectedStar.uid}</span>
                <span className="text-[9.5px]" style={{ color: selectedStar.color }}>
                  {selectedStar.label}
                </span>
              </div>
              <p className="text-slate-200">{selectedStar.summary}</p>
              <div className="space-y-0.5 border-t border-slate-800/80 pt-1.5 font-mono-tech text-[9.5px]">
                {Object.entries(selectedStar.raw)
                  .filter(([k, v]) => v !== null && v !== undefined && k !== 'body' && typeof v !== 'object')
                  .slice(0, 7)
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <span className="shrink-0 text-slate-500">{k}</span>
                      <span className="truncate text-right text-slate-300">{String(v)}</span>
                    </div>
                  ))}
              </div>
            </div>
          ) : currentStageData ? (
            <div className="space-y-2">
              <div className="font-medium text-slate-100">{currentStageData.summary}</div>
              <ul className="space-y-1 text-[10px] text-slate-300/90">
                {currentStageData.details.slice(0, 3).map((d, i) => (
                  <li key={i} className="leading-snug text-slate-300">
                    · {d}
                  </li>
                ))}
              </ul>
              {reportIds.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {reportIds.slice(0, 3).map((rid) => (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => onOpenReportById(rid)}
                      className="flex items-center gap-1 rounded-xs border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono-tech text-[9px] text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                    >
                      <FileText className="h-2.5 w-2.5" />
                      {rid}
                    </button>
                  ))}
                </div>
              )}
              {docCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenFmeaTab}
                  className="flex w-full items-center justify-between rounded-xs border border-violet-500/30 bg-violet-500/10 px-2 py-1 font-mono-tech text-[9.5px] text-violet-200 hover:bg-violet-500/20 cursor-pointer"
                >
                  <span className="flex items-center gap-1">
                    <Lock className="h-2.5 w-2.5" />
                    查看 {docCount} 份受控文件前后修订
                  </span>
                  <span>→</span>
                </button>
              )}
            </div>
          ) : (
            <p className="text-slate-500">点击任意星体或阶段查看证据细节。</p>
          )}
        </div>
      </div>
    </div>
  );
};
