import React, { useMemo } from 'react';
import { KINDS } from '../lib/qualityEngine';
import type { QualityThreadData } from '../types/quality';

interface MatchedRecordsPanelProps {
  data: QualityThreadData | null;
  cumulativeSet: Set<string>;
  highlightKind: string | null;
  onToggleKind: (kind: string) => void;
}

export const MatchedRecordsPanel: React.FC<MatchedRecordsPanelProps> = ({
  data,
  cumulativeSet,
  highlightKind,
  onToggleKind,
}) => {
  const rows = useMemo(() => {
    const counts: Record<string, { hit: number; total: number }> = {};
    for (const k of KINDS) {
      const arr = (data?.[k.key] as unknown[]) || [];
      counts[k.key] = { hit: 0, total: arr.length };
    }
    cumulativeSet.forEach((key) => {
      const kind = key.split(':')[0];
      if (counts[kind]) counts[kind].hit += 1;
    });
    const maxVal = Math.max(1, ...KINDS.map((k) => counts[k.key]?.hit || 0));
    return KINDS.map((k) => ({
      ...k,
      hit: counts[k.key]?.hit || 0,
      total: counts[k.key]?.total || 0,
      pct: Math.max(counts[k.key]?.hit > 0 ? 6 : 0, Math.round(((counts[k.key]?.hit || 0) / maxVal) * 100)),
    }));
  }, [data, cumulativeSet]);

  return (
    <div className="hud-panel flex h-full flex-col overflow-hidden rounded-sm">
      <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1.5">
        <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-cyan-300">
          命中记录分类
        </span>
        <span className="font-mono-tech text-[9px] text-slate-400">
          共 {cumulativeSet.size} / 624
        </span>
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-1.5 space-y-1">
        {rows.map((r) => {
          const isActive = highlightKind === r.key;
          const hasHit = r.hit > 0;
          return (
            <button
              key={r.key}
              type="button"
              onClick={() => onToggleKind(r.key)}
              className={`group flex w-full flex-col gap-0.5 rounded-xs px-1.5 py-1 text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-cyan-500/18 ring-1 ring-cyan-400/50'
                  : 'hover:bg-slate-800/55'
              }`}
              title={`点击在星图中高亮「${r.label}」`}
            >
              <div className="flex items-center justify-between text-[10.5px]">
                <span className={hasHit ? 'font-medium text-slate-100' : 'text-slate-500'}>
                  {r.label}
                </span>
                <span className="font-mono-tech text-[10px]">
                  <span className={hasHit ? 'font-semibold' : 'text-slate-600'} style={{ color: hasHit ? r.barColor : undefined }}>
                    {r.hit}
                  </span>
                  <span className="ml-1 text-[9px] text-slate-600">/{r.total}</span>
                </span>
              </div>
              <div className="relative h-1.5 w-full overflow-hidden rounded-[1px] bg-slate-900/90">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${r.pct}%`,
                    background: hasHit
                      ? `linear-gradient(90deg, ${r.barColor}55 0%, ${r.barColor} 100%)`
                      : 'transparent',
                    boxShadow: hasHit ? `0 0 8px ${r.barColor}99` : 'none',
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
