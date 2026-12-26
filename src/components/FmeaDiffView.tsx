import React, { useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import type { WorkflowPlan } from '../types/quality';

interface FmeaDiffViewProps {
  plan: WorkflowPlan | null;
  activeCaseId: string;
  allCaseIds: string[];
  onSelectCase: (caseId: string) => void;
}

export const FmeaDiffView: React.FC<FmeaDiffViewProps> = ({
  plan,
  activeCaseId,
  allCaseIds,
  onSelectCase,
}) => {
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'DFMEA' | 'PFMEA' | 'CP'>('ALL');

  const docs = (plan?.documents || []).filter((d) => scopeFilter === 'ALL' || d.scope === scopeFilter);

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden p-3">
      <div className="hud-panel flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            FMEA 与控制计划受控修订对比
          </h2>
          <p className="font-mono-tech text-[11px] text-slate-400">
            当前案例 {activeCaseId} · {plan?.failure?.name || ''} · 展示修订前后参数、责任方与变更依据
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeCaseId}
            onChange={(e) => onSelectCase(e.target.value)}
            className="rounded-xs border border-cyan-500/25 bg-[#040910] px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            {allCaseIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1 rounded-xs border border-slate-800 bg-slate-950/80 p-0.5">
            {(['ALL', 'DFMEA', 'PFMEA', 'CP'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScopeFilter(s)}
                className={`rounded-xs px-2.5 py-1 font-mono-tech text-[11px] transition-colors cursor-pointer ${
                  scopeFilter === s
                    ? 'bg-violet-500/25 text-violet-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {s === 'ALL' ? '全部文件' : s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {docs.length > 0 ? (
          docs.map((doc) => {
            const b = doc.before[0];
            const a = doc.after[0];
            const bRpn = b?.rpn;
            const aRpn = a?.rpn;
            const dropped = typeof bRpn === 'number' && typeof aRpn === 'number' && aRpn < bRpn;
            return (
              <article key={doc.document_uid} className="hud-panel rounded-sm p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
                    <Lock className="h-3.5 w-3.5 text-violet-400" />
                    <span className="font-semibold text-white">{doc.scope}</span>
                    <span className="text-slate-400">{doc.before_uid}</span>
                    <ArrowRight className="h-3 w-3 text-cyan-400" />
                    <span className="text-emerald-300">{doc.after_uid}</span>
                    <span className="text-slate-500">· {doc.owner}</span>
                  </div>
                  <div className="font-mono-tech text-[11px]">
                    {typeof bRpn === 'number' && typeof aRpn === 'number' ? (
                      <span>
                        RPN <span className="text-slate-400">{bRpn}</span> →{' '}
                        <span className={dropped ? 'font-bold text-emerald-400 glow-emerald' : 'font-semibold text-amber-300'}>
                          {aRpn}
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">依据: {doc.basis}</span>
                    )}
                  </div>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  <span className="font-mono-tech text-amber-300">变更原因：</span>
                  {doc.reason}
                </p>

                <div className="mt-3 space-y-2">
                  {doc.changes.map((ch, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded-xs border border-slate-800/80 bg-slate-950/60 p-2.5 font-mono-tech text-[11px] lg:grid-cols-[140px_1fr_1fr]"
                    >
                      <div className="font-semibold text-cyan-300">{ch.field}</div>
                      <div className="rounded-xs bg-rose-500/8 px-2.5 py-1.5 text-rose-200/85">
                        <div className="mb-0.5 text-[9.5px] text-rose-400/80">修订前</div>
                        {ch.before}
                      </div>
                      <div className="rounded-xs bg-emerald-500/10 px-2.5 py-1.5 text-emerald-200">
                        <div className="mb-0.5 text-[9.5px] text-emerald-400/80">修订后</div>
                        {ch.after}
                      </div>
                    </div>
                  ))}
                </div>

                {b && a && (b.severity !== undefined || b.operation !== undefined) && (
                  <div className="mt-3 grid grid-cols-1 gap-2 font-mono-tech text-[11px] sm:grid-cols-2">
                    <div className="rounded-xs border border-slate-800 bg-slate-950/40 p-2.5 text-slate-400">
                      <div className="mb-1 text-[10px] text-slate-500">基线快照 ({doc.before_uid})</div>
                      {b.characteristic && <div>特性：{b.characteristic}</div>}
                      {b.severity !== undefined && (
                        <div>
                          S={b.severity} / O={b.occurrence} / D={b.detection} / RPN={b.rpn}
                        </div>
                      )}
                      {b.control_method && <div>控制：{b.control_method}</div>}
                      {b.reaction_plan && <div>反应：{b.reaction_plan}</div>}
                    </div>
                    <div className="rounded-xs border border-emerald-500/25 bg-emerald-500/6 p-2.5 text-slate-200">
                      <div className="mb-1 text-[10px] text-emerald-400">修订后 ({doc.after_uid})</div>
                      {a.characteristic && <div>特性：{a.characteristic}</div>}
                      {a.severity !== undefined && (
                        <div>
                          S={a.severity} / O={a.occurrence} / D={a.detection} / RPN={a.rpn}
                        </div>
                      )}
                      {a.control_method && <div>控制：{a.control_method}</div>}
                      {a.reaction_plan && <div>反应：{a.reaction_plan}</div>}
                    </div>
                  </div>
                )}

                <div className="mt-2.5 font-mono-tech text-[10px] text-slate-500">
                  依据：{doc.basis} · 状态：{doc.approval}
                </div>
              </article>
            );
          })
        ) : (
          <div className="hud-panel flex items-center justify-center rounded-sm py-16 font-mono-tech text-xs text-slate-400">
            本案（{activeCaseId}）当前尚无已生成的 {scopeFilter === 'ALL' ? '' : scopeFilter} 受控修订草案（例如身份缺口或验证未完成阶段）。
          </div>
        )}
      </div>
    </div>
  );
};
