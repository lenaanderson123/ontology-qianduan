import React from 'react';
import { Download, FileText, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { getReportKindLabel, STAGES } from '../lib/qualityEngine';
import type { QualityMeasurement, QualityReport, WorkflowPlan } from '../types/quality';

interface BottomDockProps {
  activeStage: number;
  isPlaying: boolean;
  speed: 1 | 2 | 4;
  plan: WorkflowPlan | null;
  measurements: QualityMeasurement[];
  reports: QualityReport[];
  onTogglePlay: () => void;
  onReplay: () => void;
  onStepNext: () => void;
  onChangeSpeed: (s: 1 | 2 | 4) => void;
  onSelectStage: (idx: number) => void;
  onExportBundle: () => void;
  onOpenReport: (report: QualityReport) => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  activeStage,
  isPlaying,
  speed,
  plan,
  measurements,
  reports,
  onTogglePlay,
  onReplay,
  onStepNext,
  onChangeSpeed,
  onSelectStage,
  onExportBundle,
  onOpenReport,
}) => {
  const reportMap = Object.fromEntries(reports.map((r) => [r.report_uid, r]));

  return (
    <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-[1.05fr_1.4fr_0.95fr]">
      {/* Left: Playback & 9-Stage Closed-Loop Progress Bar */}
      <div className="hud-panel flex flex-col justify-between gap-1.5 rounded-sm px-2.5 py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onTogglePlay}
              className={`flex items-center gap-1 rounded-xs border px-2 py-1 text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isPlaying
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
              }`}
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span>{isPlaying ? '暂停' : '播放'}</span>
            </button>
            <button
              type="button"
              onClick={onReplay}
              className="flex items-center gap-1 rounded-xs border border-cyan-500/25 bg-slate-900/70 px-2 py-1 text-[10.5px] text-slate-200 hover:border-cyan-400/50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>重播</span>
            </button>
            <button
              type="button"
              onClick={onStepNext}
              className="flex items-center gap-1 rounded-xs border border-cyan-500/25 bg-slate-900/70 px-2 py-1 text-[10.5px] text-slate-200 hover:border-cyan-400/50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SkipForward className="h-3 w-3" />
              <span>单步</span>
            </button>
          </div>
          <div className="flex items-center gap-1">
            {([1, 2, 4] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChangeSpeed(s)}
                className={`rounded-xs border px-1.5 py-0.5 font-mono-tech text-[10px] transition-colors cursor-pointer ${
                  speed === s
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
                }`}
              >
                {s}×
              </button>
            ))}
            <button
              type="button"
              onClick={onExportBundle}
              className="ml-1 flex items-center gap-1 rounded-xs border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3 w-3" />
              <span>导出</span>
            </button>
          </div>
        </div>
        {/* 9-step segmented progress timeline */}
        <div className="grid grid-cols-9 gap-1">
          {STAGES.map((st, idx) => {
            const isCurrent = idx === activeStage;
            const reached = idx <= activeStage;
            const blocked = plan?.stages?.[idx]?.status === 'blocked';
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(idx)}
                className="group flex flex-col gap-0.5 text-left cursor-pointer"
                title={`0${idx + 1} ${st.label}`}
              >
                <div
                  className={`h-2 w-full rounded-[1px] transition-all ${
                    isCurrent ? 'ring-1 ring-white/80' : ''
                  }`}
                  style={{
                    backgroundColor: blocked
                      ? '#f43f5e'
                      : reached
                      ? st.color
                      : 'rgba(30,41,59,0.85)',
                    boxShadow: isCurrent ? `0 0 10px ${blocked ? '#f43f5e' : st.color}` : 'none',
                  }}
                />
                <span
                  className={`font-mono-tech text-[8.5px] leading-none ${
                    isCurrent ? 'font-bold text-white' : reached ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  0{idx + 1}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Center: Compact Live Measurements Ledger */}
      <div className="hud-panel flex h-[86px] flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1">
          <span className="font-mono-tech text-[10px] font-semibold text-cyan-300">
            关键测量明细
          </span>
          <span className="font-mono-tech text-[9px] text-slate-400">
            点击行打开原始实验报告
          </span>
        </div>
        <div className="flex-1 overflow-y-auto">
          {measurements.length > 0 ? (
            <table className="w-full border-collapse font-mono-tech text-[9.5px]">
              <tbody>
                {measurements.slice(0, 12).map((m) => {
                  const rep = reportMap[m.report_uid];
                  const isFail = m.judgement === '不合格';
                  return (
                    <tr
                      key={m.measurement_uid}
                      onClick={() => rep && onOpenReport(rep)}
                      className={`border-b border-slate-800/60 transition-colors ${
                        rep ? 'cursor-pointer hover:bg-cyan-500/10' : ''
                      }`}
                    >
                      <td className="px-2 py-0.5 text-slate-400 whitespace-nowrap">{m.report_uid.replace('REP-', '')}</td>
                      <td className="px-1.5 py-0.5 text-slate-200 whitespace-nowrap">{m.metric}</td>
                      <td className={`px-1.5 py-0.5 text-right font-semibold whitespace-nowrap ${isFail ? 'text-rose-400' : 'text-emerald-300'}`}>
                        {m.value} <span className="font-normal text-slate-500">{m.unit}</span>
                      </td>
                      <td className="px-1.5 py-0.5 text-slate-500 whitespace-nowrap">
                        {m.lower ?? '-'}~{m.upper ?? '-'}
                      </td>
                      <td className={`px-2 py-0.5 text-right whitespace-nowrap ${isFail ? 'text-rose-400 font-semibold' : 'text-slate-300'}`}>
                        {m.judgement}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="flex h-full items-center justify-center font-mono-tech text-[10px] text-slate-500">
              当前案例无已关联测量记录
            </div>
          )}
        </div>
      </div>

      {/* Right: Associated Reports Quick Launch */}
      <div className="hud-panel flex h-[86px] flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b border-cyan-500/15 px-2.5 py-1">
          <span className="font-mono-tech text-[10px] font-semibold text-amber-300">
            关联实验报告
          </span>
          <span className="font-mono-tech text-[9px] text-slate-400">
            {reports.length} 份
          </span>
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
          {reports.length > 0 ? (
            reports.map((r) => (
              <button
                key={r.report_uid}
                type="button"
                onClick={() => onOpenReport(r)}
                className="flex w-full items-center justify-between gap-2 rounded-xs px-1.5 py-0.5 text-left transition-colors hover:bg-cyan-500/12 cursor-pointer"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <FileText className="h-2.5 w-2.5 shrink-0 text-cyan-400" />
                  <span className="truncate font-mono-tech text-[9.5px] text-slate-200">
                    {r.report_uid}
                  </span>
                </span>
                <span className="shrink-0 font-mono-tech text-[9px] text-slate-400">
                  {getReportKindLabel(r.kind)} · {r.date}
                </span>
              </button>
            ))
          ) : (
            <div className="flex h-full items-center justify-center font-mono-tech text-[10px] text-slate-500">
              本案暂无关联实验报告
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
