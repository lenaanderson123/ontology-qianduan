import React, { useMemo } from 'react';
import { getClassificationMeta, STAGES } from '../lib/qualityEngine';
import type { QualityMeasurement, QualityThreadData, WorkflowPlan } from '../types/quality';

interface TelemetryStripProps {
  data: QualityThreadData | null;
  plan: WorkflowPlan | null;
  activeStage: number;
  activeCaseId: string;
  onSelectCase: (caseId: string) => void;
  measurements: QualityMeasurement[];
}

export const TelemetryStrip: React.FC<TelemetryStripProps> = ({
  data,
  plan,
  activeStage,
  activeCaseId,
  onSelectCase,
  measurements,
}) => {
  // Build trace terminal log lines from real current stage + evidence
  const traceLines = useMemo(() => {
    if (!plan) return [];
    const lines: Array<{ tag: string; color: string; text: string }> = [];
    const f = plan.failure;
    lines.push({ tag: 'QUERY', color: '#22d3ee', text: `TRACE "${f.failure_uid}" // ${f.part_uid || '身份缺失'}` });
    lines.push({ tag: 'SCOPE', color: '#facc15', text: `SUP=${f.supplier_uid || 'NULL'} LOT=${f.supplier_lot_uid || 'NULL'} DES=${f.design_uid || 'NULL'}` });
    for (let i = 0; i <= activeStage; i++) {
      const st = plan.stages[i];
      if (!st) continue;
      lines.push({
        tag: `0${i + 1}`,
        color: st.status === 'blocked' ? '#fb7185' : STAGES[i]?.color || '#4ade80',
        text: `${st.title} → ${st.evidence.length > 0 ? st.evidence.slice(0, 3).join(', ') : st.status}`,
      });
    }
    return lines.slice(-6);
  }, [plan, activeStage]);

  // Normalized measurement curve vs spec limits for SVG chart
  const chartPoints = useMemo(() => {
    const valid = measurements.slice(0, 12);
    if (valid.length === 0) return [];
    return valid.map((m, idx) => {
      let ratio = 0.52;
      if (m.lower !== null && m.upper !== null && m.upper !== m.lower) {
        ratio = (m.value - m.lower) / (m.upper - m.lower);
      } else if (m.lower !== null && m.lower !== 0) {
        ratio = m.value / m.lower;
      } else if (m.judgement === '不合格') {
        ratio = 0.14;
      } else if (m.judgement === '合格') {
        ratio = 0.72;
      }
      const clamped = Math.max(-0.2, Math.min(1.25, ratio));
      return {
        idx,
        metric: m.metric,
        value: m.value,
        unit: m.unit,
        judgement: m.judgement,
        yNorm: Math.max(0.08, Math.min(0.92, (clamped + 0.25) / 1.55)),
        isFail: m.judgement === '不合格',
      };
    });
  }, [measurements]);

  // Extract DFMEA / PFMEA RPN bars from real workflow documents
  const rpnBars = useMemo(() => {
    if (!plan) return [];
    const items: Array<{ label: string; before: number; after: number; scope: string }> = [];
    for (const doc of plan.documents) {
      if (doc.scope === 'CP') continue;
      const bRpn = doc.before[0]?.rpn ?? 0;
      const aRpn = doc.after[0]?.rpn ?? bRpn;
      if (bRpn > 0 || aRpn > 0) {
        items.push({
          label: `${doc.scope} ${doc.before_uid.split('-').slice(-1)[0]}→${doc.after_uid.split('-').slice(-1)[0]}`,
          before: bRpn,
          after: aRpn,
          scope: doc.scope,
        });
      }
    }
    return items.slice(0, 4);
  }, [plan]);

  const failures = data?.failures || [];

  // Build silky cubic bezier SVG path for chart
  const svgW = 280;
  const svgH = 66;
  const pts = chartPoints.map((p, i) => {
    const x = chartPoints.length > 1 ? 10 + (i / (chartPoints.length - 1)) * (svgW - 20) : svgW / 2;
    const y = svgH - 8 - p.yNorm * (svgH - 16);
    return { ...p, x, y };
  });
  let linePath = '';
  if (pts.length > 0) {
    linePath = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cpX = ((prev.x + curr.x) * 0.5).toFixed(1);
      linePath += ` C${cpX},${prev.y.toFixed(1)} ${cpX},${curr.y.toFixed(1)} ${curr.x.toFixed(1)},${curr.y.toFixed(1)}`;
    }
  }
  const areaPath =
    pts.length > 1
      ? `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${svgH} L${pts[0].x.toFixed(1)},${svgH} Z`
      : '';

  const failCount = measurements.filter((m) => m.judgement === '不合格').length;
  const passCount = measurements.filter((m) => m.judgement === '合格').length;

  return (
    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
      {/* Module 1: Live Monospace Trace Terminal */}
      <div className="hud-panel relative flex h-[96px] flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1">
          <span className="font-mono-tech text-[10px] font-semibold text-cyan-300">
            01 追溯查询终端
          </span>
          <span className="font-mono-tech text-[9px] text-emerald-400">
            STAGE 0{activeStage + 1}/09
          </span>
        </div>
        <div className="relative flex-1 overflow-hidden px-2.5 py-1 font-mono-tech text-[9.5px] leading-[1.45]">
          {traceLines.map((l, idx) => (
            <div key={idx} className="flex items-baseline gap-1.5 truncate">
              <span className="shrink-0 font-semibold" style={{ color: l.color }}>
                [{l.tag}]
              </span>
              <span className="truncate text-slate-300/90">{l.text}</span>
            </div>
          ))}
          <span className="animate-cursor inline-block h-2.5 w-1.5 bg-cyan-400 align-middle" />
        </div>
      </div>

      {/* Module 2: Glowing Real Measurement Spec-Drift Curve */}
      <div className="hud-panel flex h-[96px] flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1">
          <span className="font-mono-tech text-[10px] font-semibold text-emerald-300">
            02 指标边界与偏离
          </span>
          <span className="font-mono-tech text-[9px] text-slate-300">
            <span className="text-emerald-400">合格 {passCount}</span>
            <span className="mx-1 text-slate-600">/</span>
            <span className={failCount > 0 ? 'text-rose-400' : 'text-slate-400'}>
              超差 {failCount}
            </span>
          </span>
        </div>
        <div className="relative flex-1 px-1 pb-0.5">
          {pts.length > 0 ? (
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-full w-full" preserveAspectRatio="none">
              <defs>
                <linearGradient id="specAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {/* Spec window dashed bounds */}
              <line x1="0" y1="16" x2={svgW} y2="16" stroke="rgba(250,204,21,0.28)" strokeDasharray="3 4" strokeWidth="0.8" />
              <line x1="0" y1="44" x2={svgW} y2="44" stroke="rgba(244,63,94,0.34)" strokeDasharray="3 4" strokeWidth="0.8" />
              {areaPath && <path d={areaPath} fill="url(#specAreaGrad)" />}
              <path
                d={linePath}
                fill="none"
                stroke="#34d399"
                strokeWidth="1.6"
                style={{ filter: 'drop-shadow(0 0 4px rgba(52,211,153,0.65))' }}
              />
              {pts.map((p) => (
                <circle
                  key={p.idx}
                  cx={p.x}
                  cy={p.y}
                  r={p.isFail ? 3.2 : 2.1}
                  fill={p.isFail ? '#fb7185' : '#38bdf8'}
                >
                  <title>{`${p.metric}: ${p.value} ${p.unit} (${p.judgement})`}</title>
                </circle>
              ))}
            </svg>
          ) : (
            <div className="flex h-full items-center justify-center font-mono-tech text-[10px] text-slate-500">
              本案暂无实验测量曲线
            </div>
          )}
        </div>
      </div>

      {/* Module 3: DFMEA / PFMEA RPN Convergence */}
      <div className="hud-panel flex h-[96px] flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1">
          <span className="font-mono-tech text-[10px] font-semibold text-amber-300">
            03 FMEA 风险收敛
          </span>
          <span className="font-mono-tech text-[9px] text-slate-400">
            修订前 vs 修订后 RPN
          </span>
        </div>
        <div className="flex flex-1 flex-col justify-center gap-1.5 px-2.5 py-1">
          {rpnBars.length > 0 ? (
            rpnBars.map((item, idx) => {
              const bPct = Math.min(100, (item.before / 400) * 100);
              const aPct = Math.min(100, (item.after / 400) * 100);
              const dropped = item.after < item.before;
              return (
                <div key={idx} className="space-y-0.5">
                  <div className="flex items-center justify-between font-mono-tech text-[9px]">
                    <span className="truncate text-slate-300">{item.label}</span>
                    <span className="shrink-0">
                      <span className="text-slate-400">{item.before}</span>
                      <span className="mx-1 text-slate-600">→</span>
                      <span className={dropped ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                        {item.after}
                      </span>
                    </span>
                  </div>
                  <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-800/80">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-rose-500/45"
                      style={{ width: `${bPct}%` }}
                    />
                    <div
                      className={`absolute inset-y-0 left-0 rounded-full ${
                        dropped ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${aPct}%` }}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex h-full items-center justify-center font-mono-tech text-[10px] text-slate-500">
              当前阶段尚未形成 RPN 修订
            </div>
          )}
        </div>
      </div>

      {/* Module 4: Interactive QC-001..QC-008 Case Heatmap Matrix */}
      <div className="hud-panel flex h-[96px] flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1">
          <span className="font-mono-tech text-[10px] font-semibold text-violet-300">
            04 全案矩阵切换
          </span>
          <span className="font-mono-tech text-[9px] text-slate-400">
            {failures.length} 组虚构案例
          </span>
        </div>
        <div className="grid flex-1 grid-cols-4 gap-1 p-1.5">
          {failures.map((f) => {
            const meta = getClassificationMeta(f.classification);
            const active = f.failure_uid === activeCaseId;
            return (
              <button
                key={f.failure_uid}
                type="button"
                onClick={() => onSelectCase(f.failure_uid)}
                className={`flex flex-col items-start justify-between rounded-xs border px-1.5 py-0.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/20 shadow-[0_0_12px_rgba(34,211,238,0.25)]'
                    : 'border-slate-800/90 bg-slate-900/50 hover:border-slate-600'
                }`}
                title={`${f.failure_uid}: ${f.name}`}
              >
                <span className="font-mono-tech text-[9.5px] font-bold text-slate-100">
                  {f.failure_uid.replace('QC-', 'Q')}
                </span>
                <span className="w-full truncate font-mono-tech text-[8.5px]" style={{ color: meta.color }}>
                  {meta.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
