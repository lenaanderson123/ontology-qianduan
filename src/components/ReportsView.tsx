import React, { useMemo, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { getReportKindLabel } from '../lib/qualityEngine';
import type { QualityMeasurement, QualityReport } from '../types/quality';

interface ReportsViewProps {
  reports: QualityReport[];
  measurements: QualityMeasurement[];
  activeCaseId: string;
  onOpenReport: (report: QualityReport) => void;
}

const KIND_FILTERS = [
  { id: '', label: '全部类型' },
  { id: 'fatigue', label: '研发疲劳' },
  { id: 'endurance', label: '发动机耐久' },
  { id: 'teardown', label: '耐久拆检' },
  { id: 'supplier', label: '供方分析' },
  { id: 'validation', label: '独立验证' },
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  reports,
  measurements,
  activeCaseId,
  onOpenReport,
}) => {
  const [kindFilter, setKindFilter] = useState('');
  const [caseFilter, setCaseFilter] = useState('');
  const [keyword, setKeyword] = useState('');

  const cases = useMemo(() => Array.from(new Set(reports.map((r) => r.failure_uid))).sort(), [reports]);

  const measByReport = useMemo(() => {
    const map: Record<string, { total: number; fail: number }> = {};
    measurements.forEach((m) => {
      if (!map[m.report_uid]) map[m.report_uid] = { total: 0, fail: 0 };
      map[m.report_uid].total += 1;
      if (m.judgement === '不合格') map[m.report_uid].fail += 1;
    });
    return map;
  }, [measurements]);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return reports.filter((r) => {
      if (kindFilter && r.kind !== kindFilter) return false;
      if (caseFilter && r.failure_uid !== caseFilter) return false;
      if (kw) {
        const hay = `${r.report_uid} ${r.title} ${r.owner} ${r.conclusion} ${r.failure_uid}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [reports, kindFilter, caseFilter, keyword]);

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden p-3">
      <div className="hud-panel flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            实验报告与样本证据库
          </h2>
          <p className="font-mono-tech text-[11px] text-slate-400">
            共 {reports.length} 份带样本身份与 SHA-256 哈希的虚构实验报告 · 当前匹配 {filtered.length} 份
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="筛选编号、结论或编制方"
              className="w-52 rounded-xs border border-cyan-500/25 bg-[#040910] py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <select
            value={caseFilter}
            onChange={(e) => setCaseFilter(e.target.value)}
            className="rounded-xs border border-cyan-500/25 bg-[#040910] px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">全部案例 ({cases.length})</option>
            {cases.map((cid) => (
              <option key={cid} value={cid}>
                {cid}{cid === activeCaseId ? ' (当前)' : ''}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1 rounded-xs border border-slate-800 bg-slate-950/80 p-0.5">
            {KIND_FILTERS.map((kf) => (
              <button
                key={kf.id}
                type="button"
                onClick={() => setKindFilter(kf.id)}
                className={`rounded-xs px-2 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  kindFilter === kf.id
                    ? 'bg-cyan-500/20 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {kf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((r) => {
          const stats = measByReport[r.report_uid] || { total: 0, fail: 0 };
          const isCurrentCase = r.failure_uid === activeCaseId;
          return (
            <button
              key={r.report_uid}
              type="button"
              onClick={() => onOpenReport(r)}
              className={`hud-panel flex flex-col justify-between gap-2.5 rounded-sm p-3.5 text-left transition-all hover:border-cyan-400/50 cursor-pointer ${
                isCurrentCase ? 'border-amber-400/40' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px]">
                  <span className="flex items-center gap-1.5 text-cyan-300">
                    <FileText className="h-3 w-3" />
                    {r.report_uid}
                  </span>
                  <span className="text-amber-300">{r.failure_uid}</span>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-100">{r.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {r.conclusion}
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono-tech text-[10px] text-slate-400">
                <span>
                  {getReportKindLabel(r.kind)} · {r.date}
                </span>
                <span>
                  测点 {stats.total}
                  {stats.fail > 0 && <span className="ml-1.5 font-semibold text-rose-400">超差 {stats.fail}</span>}
                </span>
              </div>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full flex items-center justify-center py-16 font-mono-tech text-xs text-slate-500">
            没有匹配的实验报告，请调整筛选条件。
          </div>
        )}
      </div>
    </div>
  );
};
