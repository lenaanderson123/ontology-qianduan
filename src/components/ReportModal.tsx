import React, { useEffect, useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { downloadFile, getReportKindLabel, parseCsv } from '../lib/qualityEngine';
import type { QualityMeasurement, QualityReport } from '../types/quality';

interface ReportModalProps {
  report: QualityReport | null;
  measurements: QualityMeasurement[];
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ report, measurements, onClose }) => {
  const [csvRows, setCsvRows] = useState<Array<Record<string, string>>>([]);

  useEffect(() => {
    if (!report) {
      setCsvRows([]);
      return;
    }
    let cancelled = false;
    const url = `/data/quality-thread/reports/${report.report_uid}-curve.csv`;
    fetch(url)
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (cancelled || !text) return;
        setCsvRows(parseCsv(text));
      })
      .catch(() => {
        if (!cancelled) setCsvRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, [report]);

  if (!report) return null;

  const repMeasurements = measurements.filter((m) => m.report_uid === report.report_uid);

  const handleDownload = () => {
    downloadFile(`${report.report_uid}.md`, report.body || `# ${report.title}`, 'text/markdown;charset=utf-8');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={onClose}
    >
      <div
        className="hud-panel flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-sm border border-cyan-400/35"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-cyan-500/20 px-5 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono-tech text-[10px] text-cyan-300">
              <FileText className="h-3.5 w-3.5" />
              <span>{report.report_uid}</span>
              <span aria-hidden="true">·</span>
              <span>{getReportKindLabel(report.kind)}</span>
              <span aria-hidden="true">·</span>
              <span>{report.version}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">{report.status}</span>
            </div>
            <h2 id="report-modal-title" className="mt-0.5 truncate font-display text-lg font-semibold text-white">
              {report.title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-xs border border-cyan-500/35 bg-cyan-500/12 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              下载 Markdown
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xs border border-slate-700 bg-slate-900/70 p-1.5 text-slate-300 hover:text-white cursor-pointer"
              aria-label="关闭实验报告"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Metadata strip */}
          <div className="grid grid-cols-2 gap-3 rounded-xs border border-slate-800/80 bg-slate-950/60 p-3 font-mono-tech text-[11px] sm:grid-cols-4">
            <div>
              <div className="text-slate-500">关联案例</div>
              <div className="mt-0.5 font-semibold text-amber-300">{report.failure_uid}</div>
            </div>
            <div>
              <div className="text-slate-500">编制方</div>
              <div className="mt-0.5 text-slate-200">{report.owner}</div>
            </div>
            <div>
              <div className="text-slate-500">试验日期</div>
              <div className="mt-0.5 text-slate-200">{report.date}</div>
            </div>
            <div>
              <div className="text-slate-500">样本零件</div>
              <div className="mt-0.5 truncate text-cyan-300">{report.part_uid || '无'}</div>
            </div>
          </div>

          {/* Conclusion */}
          <div className="space-y-1">
            <div className="font-mono-tech text-[11px] font-semibold text-emerald-300">核心结论与证据</div>
            <p className="rounded-xs border border-emerald-500/25 bg-emerald-500/8 p-3 text-sm leading-relaxed text-slate-100">
              {report.conclusion}
            </p>
          </div>

          {/* Structured Measurements Table */}
          {repMeasurements.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono-tech text-[11px] font-semibold text-cyan-300">
                逐项测量记录 ({repMeasurements.length})
              </div>
              <div className="overflow-x-auto rounded-xs border border-slate-800">
                <table className="w-full border-collapse font-mono-tech text-xs">
                  <thead className="bg-slate-900/90 text-slate-400">
                    <tr>
                      <th className="px-3 py-2 text-left">样本</th>
                      <th className="px-3 py-2 text-left">指标</th>
                      <th className="px-3 py-2 text-right">实测值</th>
                      <th className="px-3 py-2 text-left">单位</th>
                      <th className="px-3 py-2 text-right">下限</th>
                      <th className="px-3 py-2 text-right">上限</th>
                      <th className="px-3 py-2 text-center">判定</th>
                    </tr>
                  </thead>
                  <tbody>
                    {repMeasurements.map((m) => {
                      const fail = m.judgement === '不合格';
                      return (
                        <tr key={m.measurement_uid} className="border-t border-slate-800/70">
                          <td className="px-3 py-1.5 text-slate-300">{m.sample_no}</td>
                          <td className="px-3 py-1.5 text-slate-100">{m.metric}</td>
                          <td className={`px-3 py-1.5 text-right font-semibold ${fail ? 'text-rose-400' : 'text-emerald-300'}`}>
                            {m.value}
                          </td>
                          <td className="px-3 py-1.5 text-slate-400">{m.unit}</td>
                          <td className="px-3 py-1.5 text-right text-slate-400">{m.lower ?? '-'}</td>
                          <td className="px-3 py-1.5 text-right text-slate-400">{m.upper ?? '-'}</td>
                          <td className={`px-3 py-1.5 text-center font-semibold ${fail ? 'text-rose-400' : 'text-emerald-300'}`}>
                            {m.judgement}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Optional CSV Curve Data Preview */}
          {csvRows.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-tech text-[11px] font-semibold text-amber-300">
                配套 CSV 数据快照 ({csvRows.length} 行)
              </div>
              <div className="overflow-x-auto rounded-xs border border-slate-800/90 bg-slate-950/60 p-2 font-mono-tech text-[11px] text-slate-300">
                <pre className="whitespace-pre-wrap leading-relaxed">
                  {Object.keys(csvRows[0]).join(' | ')}
                  {'\n'}
                  {csvRows
                    .slice(0, 12)
                    .map((r) => Object.values(r).join(' | '))
                    .join('\n')}
                </pre>
              </div>
            </div>
          )}

          {/* Raw Markdown Body */}
          <div className="space-y-1.5">
            <div className="font-mono-tech text-[11px] font-semibold text-slate-400">
              方法 / 设备 / 限制条件
            </div>
            <div className="grid grid-cols-1 gap-2 font-mono-tech text-[11px] text-slate-300 sm:grid-cols-2">
              <div className="rounded-xs border border-slate-800/70 bg-slate-950/50 p-2.5">
                <span className="text-slate-500">方法：</span>
                {report.method}
                <br />
                <span className="text-slate-500">设备：</span>
                {report.equipment}
                <br />
                <span className="text-slate-500">校准：</span>
                {report.calibration}
              </div>
              <div className="rounded-xs border border-slate-800/70 bg-slate-950/50 p-2.5">
                <span className="text-slate-500">工况：</span>
                {report.conditions}
                <br />
                <span className="text-slate-500">限制：</span>
                {report.limitations}
              </div>
            </div>
          </div>

          <div className="font-mono-tech text-[10px] text-slate-500">
            SHA-256: {report.sha256} · 来源: {report.source_uri}
          </div>
        </div>
      </div>
    </div>
  );
};
