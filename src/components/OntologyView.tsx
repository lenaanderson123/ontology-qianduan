import React, { useMemo, useState } from 'react';
import { Network, Search } from 'lucide-react';
import type { OntologyData } from '../types/quality';

interface OntologyViewProps {
  ontology: OntologyData | null;
}

export const OntologyView: React.FC<OntologyViewProps> = ({ ontology }) => {
  const [selectedSystem, setSelectedSystem] = useState('');
  const [search, setSearch] = useState('');
  const [selectedEntityId, setSelectedEntityId] = useState<string>('');

  const entities = ontology?.entities || [];
  const relationships = ontology?.relationships || [];
  const systems = ontology?.systems || [];
  const rules = ontology?.rules || [];

  const filteredEntities = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return entities.filter((e) => {
      if (selectedSystem && e.system !== selectedSystem) return false;
      if (kw) {
        const hay = `${e.id} ${e.name} ${e.description || ''} ${e.system || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [entities, selectedSystem, search]);

  const activeEntity = entities.find((e) => e.id === selectedEntityId) || filteredEntities[0];

  const entityRels = useMemo(() => {
    if (!activeEntity) return [];
    return relationships.filter((r) => r.from === activeEntity.id || r.to === activeEntity.id);
  }, [relationships, activeEntity]);

  if (!ontology) {
    return (
      <div className="flex h-full items-center justify-center font-mono-tech text-xs text-slate-500">
        正在载入质量本体结构…
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden p-3">
      <div className="hud-panel flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            {ontology.name}
          </h2>
          <p className="font-mono-tech text-[11px] text-slate-400">
            {entities.length} 实体 · {relationships.length} 关系 · {systems.length} 源系统 · {rules.length} 治理规则
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索实体或主键"
              className="w-48 rounded-xs border border-cyan-500/25 bg-[#040910] py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <select
            value={selectedSystem}
            onChange={(e) => setSelectedSystem(e.target.value)}
            className="rounded-xs border border-cyan-500/25 bg-[#040910] px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">全部源系统 ({systems.length})</option>
            {systems.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[1.1fr_1.2fr_0.9fr]">
        {/* Entities list */}
        <div className="hud-panel flex min-h-0 flex-col overflow-hidden rounded-sm">
          <div className="flex items-center justify-between border-b border-cyan-500/15 px-3 py-2 font-mono-tech text-[10.5px]">
            <span className="text-cyan-300">实体索引</span>
            <span className="text-slate-400">{filteredEntities.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
            {filteredEntities.map((e) => {
              const active = activeEntity?.id === e.id;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setSelectedEntityId(e.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xs border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-white'
                      : 'border-transparent bg-slate-950/40 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium">{e.name}</div>
                    <div className="truncate font-mono-tech text-[9.5px] text-slate-500">
                      {e.id} {e.system ? `· ${e.system}` : ''}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-tech text-[10px] text-amber-300">
                    {relationships.filter((r) => r.from === e.id || r.to === e.id).length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Entity Relations */}
        <div className="hud-panel flex min-h-0 flex-col overflow-hidden rounded-sm">
          <div className="flex items-center justify-between border-b border-cyan-500/15 px-3 py-2 font-mono-tech text-[10.5px]">
            <span className="flex items-center gap-1.5 text-amber-300">
              <Network className="h-3.5 w-3.5" />
              {activeEntity ? `${activeEntity.name} 关联边` : '关系明细'}
            </span>
            <span className="text-slate-400">{entityRels.length} 条</span>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {activeEntity && (
              <div className="rounded-xs border border-slate-800 bg-slate-950/60 p-2.5 text-xs text-slate-300">
                <div className="font-mono-tech text-[10px] text-cyan-300">{activeEntity.id}</div>
                <p className="mt-1 leading-relaxed">{activeEntity.description || '核心质量追溯本体实体。'}</p>
              </div>
            )}
            <div className="space-y-1.5">
              {entityRels.map((r, i) => {
                const outgoing = r.from === activeEntity?.id;
                const peer = outgoing ? r.to : r.from;
                return (
                  <button
                    key={`${r.from}-${r.to}-${i}`}
                    type="button"
                    onClick={() => setSelectedEntityId(peer)}
                    className="flex w-full items-center justify-between gap-2 rounded-xs border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 text-left font-mono-tech text-[10.5px] hover:border-cyan-400/50 cursor-pointer"
                  >
                    <span className="truncate text-slate-200">
                      <span className={outgoing ? 'text-emerald-400' : 'text-amber-300'}>
                        {outgoing ? '→ ' : '← '}
                      </span>
                      {peer}
                    </span>
                    <span className="shrink-0 text-[9.5px] text-slate-400">{r.type || 'link'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Governance Rules */}
        <div className="hud-panel flex min-h-0 flex-col overflow-hidden rounded-sm">
          <div className="flex items-center justify-between border-b border-cyan-500/15 px-3 py-2 font-mono-tech text-[10.5px]">
            <span className="text-emerald-300">闭环治理规则</span>
            <span className="text-slate-400">{rules.length} 条</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {rules.map((rl, i) => (
              <div key={rl.id || i} className="rounded-xs border border-slate-800/80 bg-slate-950/50 p-2.5">
                <div className="flex items-center justify-between font-mono-tech text-[10px]">
                  <span className="text-cyan-300">{rl.id || `RULE-${i + 1}`}</span>
                  {rl.severity && <span className="text-amber-300">{rl.severity}</span>}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-100">{rl.title || rl.name}</div>
                {rl.description && (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{rl.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
