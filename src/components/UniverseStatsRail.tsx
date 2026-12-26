import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Lock, X } from 'lucide-react';
import { EXTENDED_KINDS, type Star3DNode } from '../lib/expandedDataset';
import type { QualityReport, WorkflowPlan } from '../types/quality';

interface UniverseStatsRailProps {
  totalUniverse: number;
  categoryTotals: Record<string, number>;
  cumulativeSet: Set<string>;
  highlightKind: string | null;
  onToggleKind: (kind: string) => void;
  selectedStar: Star3DNode | null;
  onClearStar: () => void;
  plan: WorkflowPlan | null;
  caseReports: QualityReport[];
  onOpenReport: (report: QualityReport) => void;
  onOpenFmeaTab: () => void;
}

export const UniverseStatsRail: React.FC<UniverseStatsRailProps> = ({
  totalUniverse,
  categoryTotals,
  cumulativeSet,
  highlightKind,
  onToggleKind,
  selectedStar,
  onClearStar,
  plan,
  caseReports,
  onOpenReport,
  onOpenFmeaTab,
}) => {
  // Smooth animated glowing emerald counter
  const targetVal = cumulativeSet.size > 0 ? cumulativeSet.size : totalUniverse;
  const [displayNum, setDisplayNum] = useState(targetVal);
  const prevRef = useRef(targetVal);

  useEffect(() => {
    const start = prevRef.current;
    const end = targetVal;
    prevRef.current = end;
    if (start === end) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 480);
      const e = 1 - Math.pow(1 - p, 3);
      setDisplayNum(Math.round(start + (end - start) * e));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [targetVal]);

  const rows = useMemo(() => {
    const hitByKind: Record<string, number> = {};
    cumulativeSet.forEach((k) => {
      const kind = k.split(':')[0];
      hitByKind[kind] = (hitByKind[kind] || 0) + 1;
    });
    const maxTotal = Math.max(1, ...EXTENDED_KINDS.map((k) => categoryTotals[k.key] || 0));
    return EXTENDED_KINDS.map((k) => {
      const total = categoryTotals[k.key] || 0;
      const hit = hitByKind[k.key] || 0;
      return {
        ...k,
        total,
        hit,
        pct: Math.max(total > 0 ? 5 : 0, Math.round((total / maxTotal) * 100)),
        hitPct: total > 0 ? Math.min(100, Math.round((hit / total) * 100)) : 0,
      };
    });
  }, [categoryTotals, cumulativeSet]);

  return (
    <aside
      className="relative z-10 flex h-full w-full flex-col gap-2 overflow-hidden border-l border-cyan-500/18 bg-[#050b13]/96 p-3"
      aria-label="实体分布与详情"
    >
      {/* Giant glowing emerald KPI card */}
      <div className="rounded-xs border border-emerald-400/30 bg-[#061511] px-3 py-2.5">
        <div className="flex items-center justify-between font-mono-tech text-[10px] text-emerald-300/85">
          <span>当前命中 / 实体总数</span>
          <span>池 {totalUniverse.toLocaleString()}</span>
        </div>
        <div className="mt-1 flex items-baseline gap-2 font-display">
          <span className="text-4xl font-bold leading-none text-emerald-400 glow-emerald tabular-nums">
            {displayNum.toLocaleString()}
          </span>
          <span className="font-mono-tech text-xs text-slate-400">条节点</span>
        </div>
      </div>

      {/* Star / Document Inspector if selected */}
      {selectedStar ? (
        <div className="rounded-xs border border-cyan-400/45 bg-[#071522] p-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[11px] font-semibold text-cyan-300 truncate">
              {selectedStar.uid}
            </span>
            <button
              type="button"
              onClick={onClearStar}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="关闭详情"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-1 text-[11px] font-medium text-white">{selectedStar.label}</div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{selectedStar.summary}</p>
        </div>
      ) : null}

      {/* 22-Category Horizontal Neon Bar List */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px] text-cyan-300/85">
          <span>实体分类分布（点击聚焦）</span>
          <span className="text-slate-500">{rows.length} 类</span>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
          {rows.map((r) => {
            const active = highlightKind === r.key;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => onToggleKind(r.key)}
                className={`flex w-full flex-col gap-0.5 rounded-xs px-1.5 py-1 text-left transition-colors cursor-pointer ${
                  active ? 'bg-cyan-500/20 ring-1 ring-cyan-400/60' : 'hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className={r.hit > 0 || active ? 'font-medium text-white' : 'text-slate-300'}>
                    {r.label}
                  </span>
                  <span className="font-mono-tech text-[10.5px] tabular-nums">
                    {r.hit > 0 && (
                      <span className="mr-1 font-semibold text-emerald-400">{r.hit}</span>
                    )}
                    <span className="text-slate-500">{r.total}</span>
                  </span>
                </div>
                <div className="relative h-1.5 w-full overflow-hidden rounded-[1px] bg-slate-900">
                  <div
                    className="absolute inset-y-0 left-0 opacity-35"
                    style={{ width: `${r.pct}%`, backgroundColor: r.color }}
                  />
                  {r.hit > 0 && (
                    <div
                      className="absolute inset-y-0 left-0"
                      style={{ width: `${Math.max(10, r.hitPct)}%`, backgroundColor: r.color }}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Actions: Reports & FMEA */}
      <div className="space-y-1.5 border-t border-cyan-500/15 pt-2">
        <div className="font-mono-tech text-[10px] text-amber-300/90">
          本案证据报告 ({caseReports.length})
        </div>
        <div className="max-h-[82px] space-y-1 overflow-y-auto pr-1">
          {caseReports.slice(0, 3).map((rep) => (
            <button
              key={rep.report_uid}
              type="button"
              onClick={() => onOpenReport(rep)}
              className="flex w-full items-center gap-1.5 rounded-xs border border-slate-800 bg-[#07111d] px-2 py-1 text-left font-mono-tech text-[10px] text-slate-200 hover:border-cyan-400/50 cursor-pointer"
            >
              <FileText className="h-3 w-3 shrink-0 text-cyan-400" />
              <span className="truncate">{rep.report_uid}</span>
            </button>
          ))}
        </div>
        {plan && plan.documents.length > 0 && (
          <button
            type="button"
            onClick={onOpenFmeaTab}
            className="flex w-full items-center justify-between rounded-xs border border-violet-500/40 bg-[#140e27] px-2.5 py-1.5 font-mono-tech text-[10.5px] text-violet-200 hover:border-violet-400 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Lock className="h-3 w-3" />
              查看 {plan.documents.length} 份 FMEA 修订
            </span>
            <span>→</span>
          </button>
        )}
      </div>
    </aside>
  );
};
