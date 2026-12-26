import React, { useMemo, useState } from 'react';
import { Database, Search } from 'lucide-react';
import { buildSqlForIntent } from '../lib/qualityEngine';
import type { QualityQueriesMap } from '../types/quality';

interface QueryViewProps {
  queries: QualityQueriesMap;
  activeCaseId: string;
}

const INTENT_LABELS: Record<string, string> = {
  suppliers: '供应商与工厂范围',
  chain: '故障单件全链路',
  control: '控制计划修订',
  pfmea: 'PFMEA 改进项',
  dfmea: 'DFMEA 风险复核',
  reports: '实验报告与样本',
  pending: '未闭环待验证项',
};

export const QueryView: React.FC<QueryViewProps> = ({ queries, activeCaseId }) => {
  const keys = Object.keys(queries);
  const [activeKey, setActiveKey] = useState<string>(keys[0] || 'chain');
  const [input, setInput] = useState('');

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.toLowerCase();
    if (q.includes('供方') || q.includes('供应商')) setActiveKey('suppliers');
    else if (q.includes('pfmea')) setActiveKey('pfmea');
    else if (q.includes('dfmea')) setActiveKey('dfmea');
    else if (q.includes('控制计划') || q.includes('cp')) setActiveKey('control');
    else if (q.includes('报告') || q.includes('疲劳') || q.includes('试验')) setActiveKey('reports');
    else if (q.includes('未闭环') || q.includes('待确认') || q.includes('验证')) setActiveKey('pending');
    else setActiveKey('chain');
  };

  const entry = queries[activeKey];
  const caseMatch = input.toUpperCase().match(/QC-\d{3}/)?.[0] || activeCaseId;

  const rows = useMemo(() => {
    if (!entry) return [];
    const customId = input.toUpperCase().match(/QC-\d{3}/)?.[0];
    if (!customId) return entry.rows;
    const filtered = entry.rows.filter((r) => JSON.stringify(r).toUpperCase().includes(customId));
    return filtered.length > 0 ? filtered : entry.rows;
  }, [entry, input]);

  const cols = rows.length > 0 ? Object.keys(rows[0]).slice(0, 7) : [];
  const sqlPreview = buildSqlForIntent(activeKey, caseMatch);

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden p-3">
      <div className="hud-panel rounded-sm p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              链路问答与只读 SQL 追溯
            </h2>
            <p className="font-mono-tech text-[11px] text-slate-400">
              覆盖 7 类核心质量闭环查询模板，可输入自然语言问题或 QC-001..QC-008 编号过滤
            </p>
          </div>
          <form onSubmit={handleAsk} className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="例如：QC-002 的 PFMEA 怎么改？"
                className="w-72 rounded-xs border border-cyan-500/30 bg-[#040910] py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xs border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30 whitespace-nowrap cursor-pointer"
            >
              执行查询
            </button>
          </form>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setActiveKey(k)}
              className={`rounded-xs border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                activeKey === k
                  ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-100'
              }`}
            >
              {INTENT_LABELS[k] || k}
            </button>
          ))}
        </div>
      </div>

      {entry && (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[0.9fr_1.6fr]">
          <div className="flex flex-col gap-3 overflow-y-auto">
            <div className="hud-panel rounded-sm p-3.5">
              <div className="font-mono-tech text-[10px] text-cyan-300">标准问题</div>
              <div className="mt-1 text-sm font-medium text-white">{entry.question}</div>
              <div className="mt-3 font-mono-tech text-[10px] text-emerald-300">追溯结论</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">{entry.answer}</p>
            </div>
            <div className="hud-panel rounded-sm p-3.5">
              <div className="mb-2 flex items-center gap-1.5 font-mono-tech text-[10px] text-amber-300">
                <Database className="h-3.5 w-3.5" />
                <span>只读 SQL 查询映射</span>
              </div>
              <pre className="overflow-x-auto rounded-xs border border-slate-800 bg-[#020509] p-3 font-mono-tech text-[11px] leading-relaxed text-cyan-200">
                {sqlPreview}
              </pre>
            </div>
          </div>

          <div className="hud-panel flex min-h-0 flex-col overflow-hidden rounded-sm">
            <div className="flex items-center justify-between border-b border-cyan-500/15 px-3.5 py-2 font-mono-tech text-[11px]">
              <span className="text-cyan-300">查询结果明细</span>
              <span className="text-slate-400">{rows.length} 行</span>
            </div>
            <div className="flex-1 overflow-auto">
              <table className="w-full border-collapse font-mono-tech text-[11px]">
                <thead className="sticky top-0 bg-[#060d17] text-slate-400">
                  <tr>
                    {cols.map((c) => (
                      <th key={c} className="border-b border-slate-800 px-3 py-2 text-left whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-b border-slate-800/50 hover:bg-cyan-500/8">
                      {cols.map((c) => (
                        <td key={c} className="max-w-[260px] truncate px-3 py-1.5 text-slate-200" title={String(r[c] ?? '')}>
                          {String(r[c] ?? '-')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
