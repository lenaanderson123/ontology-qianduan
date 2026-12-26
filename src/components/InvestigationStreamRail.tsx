import React from 'react';
import { Check, ShieldAlert } from 'lucide-react';
import { STAGES } from '../lib/qualityEngine';
import type { WorkflowPlan } from '../types/quality';

interface InvestigationStreamRailProps {
  promptText: string;
  plan: WorkflowPlan | null;
  activeStage: number;
  hitsByStage: Array<Set<string>>;
  totalUniverse: number;
  onSelectStage: (idx: number) => void;
  onQuickPrompt: (query: string) => void;
  cardPortRefs: React.MutableRefObject<Array<HTMLElement | null>>;
}

const PRESETS = [
  { label: 'QC-002 工艺', q: 'QC-002' },
  { label: 'QC-001 设计', q: 'QC-001' },
  { label: '鲁东精工', q: '曲轴 鲁东精工' },
  { label: 'QC-007 缺口', q: 'QC-007' },
  { label: 'QC-008 待验', q: 'QC-008' },
];

export const InvestigationStreamRail: React.FC<InvestigationStreamRailProps> = ({
  promptText,
  plan,
  activeStage,
  hitsByStage,
  totalUniverse,
  onSelectStage,
  onQuickPrompt,
  cardPortRefs,
}) => {
  return (
    <aside
      className="relative z-10 flex h-full w-full flex-col gap-2 overflow-hidden border-r border-cyan-500/18 bg-[#050b13]/96 p-3"
      aria-label="故障调查事件流"
    >
      {/* Header */}
      <div className="flex items-baseline justify-between border-b border-cyan-500/15 pb-2">
        <div>
          <div className="font-mono-tech text-[10px] tracking-wider text-cyan-300/80">
            实时追溯事件流
          </div>
          <h2 className="font-display text-base font-bold text-white">故障逐步展开与连线</h2>
        </div>
        <span className="font-mono-tech text-xs font-semibold text-emerald-400">
          0{activeStage + 1}/09
        </span>
      </div>

      {/* Echoed user fault input */}
      <div className="rounded-xs border border-amber-400/35 bg-[#120e07] px-3 py-2">
        <div className="font-mono-tech text-[10px] text-amber-300/85">当前输入指令</div>
        <div className="mt-0.5 flex items-center gap-1.5 font-mono-tech text-xs font-medium text-amber-100">
          <span className="text-amber-400">&gt;</span>
          <span className="truncate">{promptText || 'QC-002'}</span>
          <span className="animate-cursor inline-block h-3.5 w-1.5 shrink-0 bg-amber-400" />
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {PRESETS.map((p) => (
            <button
              key={p.q}
              type="button"
              onClick={() => onQuickPrompt(p.q)}
              className="rounded-xs border border-cyan-500/25 bg-[#07121e] px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-300 transition-colors hover:border-cyan-400 hover:text-white whitespace-nowrap cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pop-in stage cards with right-edge SVG tether anchor ports */}
      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {STAGES.map((st, idx) => {
          const pStage = plan?.stages?.[idx];
          const revealed = idx <= activeStage;
          if (!revealed) return null;
          const isCurrent = idx === activeStage;
          const blocked = pStage?.status === 'blocked';
          const hitCount = hitsByStage[idx]?.size ?? 0;
          const accent = blocked ? '#fb7185' : st.color;

          return (
            <button
              key={`${plan?.failure?.failure_uid}-${st.id}`}
              ref={(el) => {
                cardPortRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => onSelectStage(idx)}
              className="animate-card-pop relative flex w-full flex-col gap-1 rounded-xs border px-3 py-2.5 text-left transition-colors cursor-pointer"
              style={{
                borderColor: isCurrent ? accent : 'rgba(56,189,248,0.18)',
                backgroundColor: isCurrent
                  ? blocked
                    ? 'rgba(76, 17, 29, 0.72)'
                    : 'rgba(10, 25, 38, 0.92)'
                  : 'rgba(7, 13, 22, 0.85)',
                boxShadow: isCurrent ? `0 0 18px ${accent}26` : 'none',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-xs font-mono-tech text-[10px] font-bold"
                    style={{ backgroundColor: `${accent}26`, color: accent }}
                  >
                    {blocked ? (
                      <ShieldAlert className="h-3 w-3" />
                    ) : isCurrent ? (
                      `0${idx + 1}`
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                  </span>
                  <span className="truncate text-[13px] font-semibold text-white">
                    {st.label}
                  </span>
                </div>
                <span
                  className="shrink-0 font-mono-tech text-xs font-bold tabular-nums"
                  style={{ color: accent }}
                >
                  {blocked ? '阻断' : hitCount}
                </span>
              </div>

              {pStage && (
                <p className="line-clamp-2 text-[11.5px] leading-relaxed text-slate-300">
                  {pStage.summary}
                </p>
              )}

              {isCurrent && (
                <div className="mt-0.5 flex items-center justify-between border-t border-white/10 pt-1 font-mono-tech text-[10px] text-slate-400">
                  <span>
                    星图收敛 {totalUniverse.toLocaleString()} → <strong style={{ color: accent }}>{hitCount}</strong>
                  </span>
                  <span style={{ color: accent }}>已连线至 3D 节点</span>
                </div>
              )}
            </button>
          );
        })}

        {activeStage < STAGES.length - 1 && (
          <div className="px-2 py-2 font-mono-tech text-[11px] text-slate-500">
            后续还有 {STAGES.length - 1 - activeStage} 个步骤待展开…
          </div>
        )}
      </div>
    </aside>
  );
};
