import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Orbit, Search, Send, Volume2, VolumeX, X } from 'lucide-react';
import { FmeaDiffView } from './components/FmeaDiffView';
import { Galaxy3DViewport, type ProjectedStageBeacon } from './components/Galaxy3DViewport';
import { OntologyView } from './components/OntologyView';
import { PolarRadarMap } from './components/PolarRadarMap';
import { QueryView } from './components/QueryView';
import { ReportModal } from './components/ReportModal';
import { ReportsView } from './components/ReportsView';
import { TetherOverlay } from './components/TetherOverlay';
import { ZenWaveOverlay } from './components/ZenWaveOverlay';
import {
  BottomMatrixLedger,
  GiantCounterPanel,
  LeftBarColumn,
  RightEventStream,
  TopTelemetryBand,
  type ProgressDomUpdater,
} from './components/VideoReplicaPanels';
import { buildStar3DUniverse, type Star3DNode } from './lib/expandedDataset';
import {
  cumulativeHits,
  getClassificationMeta,
  hitsForPlan,
  searchCases,
  STAGES,
} from './lib/qualityEngine';
import { soundEngine } from './lib/soundEngine';
import type {
  OntologyData,
  QualityFailure,
  QualityQueriesMap,
  QualityReport,
  QualityThreadData,
  ViewTab,
  WorkflowPlan,
} from './types/quality';

const NAV_ITEMS: Array<{ id: ViewTab; label: string }> = [
  { id: 'cockpit', label: '全景星图' },
  { id: 'reports', label: '实验报告' },
  { id: 'fmea', label: 'FMEA 修订' },
  { id: 'query', label: '链路问答' },
  { id: 'ontology', label: '本体网络' },
];

export default function App() {
  const [data, setData] = useState<QualityThreadData | null>(null);
  const [workflows, setWorkflows] = useState<Record<string, WorkflowPlan>>({});
  const [queries, setQueries] = useState<QualityQueriesMap>({});
  const [ontology, setOntology] = useState<OntologyData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ViewTab>('cockpit');
  const [activeCaseId, setActiveCaseId] = useState<string>('QC-002');
  const [activeStage, setActiveStage] = useState<number>(3);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [showFunnelCard, setShowFunnelCard] = useState<boolean>(false);
  const [highlightKind, setHighlightKind] = useState<string | null>(null);
  const [selectedStar, setSelectedStar] = useState<Star3DNode | null>(null);
  const [openReport, setOpenReport] = useState<QualityReport | null>(null);

  const [searchInput, setSearchInput] = useState<string>('QC-002');
  const [promptEcho, setPromptEcho] = useState<string>('QC-002 · 滚压不足导致圆角早期疲劳');
  const [candidates, setCandidates] = useState<QualityFailure[]>([]);
  const [searchHint, setSearchHint] = useState<string | null>(null);
  const [clock, setClock] = useState<string>('--:--:--');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [zenMode, setZenMode] = useState<boolean>(false);

  const stageArenaRef = useRef<HTMLDivElement>(null);
  const leftCardPortRefs = useRef<Array<HTMLElement | null>>([]);
  const cardPortRefs = useRef<Array<HTMLElement | null>>([]);
  const beaconsRef = useRef<ProjectedStageBeacon[]>([]);
  const activeStageRef = useRef<number>(activeStage);
  const scanProgressRef = useRef<number>(0.42);
  const curveUpdaterRef = useRef<ProgressDomUpdater | null>(null);
  const counterUpdaterRef = useRef<ProgressDomUpdater | null>(null);
  const planRef = useRef<WorkflowPlan | null>(null);
  const funnelTimerRef = useRef<number | null>(null);
  const climaxHoldRef = useRef<number>(0);

  const pushProgressDom = useCallback((prog: number) => {
    scanProgressRef.current = prog;
    curveUpdaterRef.current?.(prog);
    counterUpdaterRef.current?.(prog);
  }, []);

  useEffect(() => {
    activeStageRef.current = activeStage;
  }, [activeStage]);

  useEffect(() => {
    soundEngine.setPlaying(isPlaying && activeTab === 'cockpit');
  }, [isPlaying, activeTab]);

  // Unlock Web Audio cleanly on first user interaction
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      if (next) soundEngine.playClick();
      return next;
    });
  }, []);

  useEffect(() => {
    const tick = () => {
      setClock(
        new Date().toLocaleTimeString('zh-CN', {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/data/quality-thread/data.json').then((r) => {
        if (!r.ok) throw new Error('质量数据读取失败');
        return r.json();
      }),
      fetch('/data/quality_workflows.json').then((r) => {
        if (!r.ok) throw new Error('工作流数据读取失败');
        return r.json();
      }),
      fetch('/data/quality.json').then((r) => {
        if (!r.ok) throw new Error('问答快照读取失败');
        return r.json();
      }),
      fetch('/data/quality-thread/ontology.json').then((r) => {
        if (!r.ok) throw new Error('本体数据读取失败');
        return r.json();
      }),
    ])
      .then(([d, wf, q, ont]) => {
        if (cancelled) return;
        setData(d);
        setWorkflows(wf);
        setQueries(q);
        setOntology(ont);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : '数据加载异常');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const universe = useMemo(() => (data ? buildStar3DUniverse(data) : null), [data]);
  const plan = workflows[activeCaseId] || null;
  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  const hitsByStage = useMemo(() => hitsForPlan(data, plan), [data, plan]);
  const cumulativeSet = useMemo(() => cumulativeHits(hitsByStage, activeStage), [hitsByStage, activeStage]);
  const caseReports = useMemo(
    () => (data?.reports || []).filter((r) => r.failure_uid === activeCaseId),
    [data, activeCaseId]
  );
  const caseMeasurements = useMemo(() => {
    const ids = new Set(caseReports.map((r) => r.report_uid));
    return (data?.measurements || []).filter((m) => ids.has(m.report_uid));
  }, [data, caseReports]);

  // Brief auto-flash helper when user sends a new prompt or cycle climaxes (mimics video 00:00 / 00:21!)
  const flashFunnelBriefly = useCallback(() => {
    if (funnelTimerRef.current) window.clearTimeout(funnelTimerRef.current);
    setShowFunnelCard(true);
    soundEngine.playFunnelClimax();
    funnelTimerRef.current = window.setTimeout(() => {
      setShowFunnelCard(false);
    }, 2200);
  }, []);

  // Master synchronized 60fps timeline: ONE rAF drives 3D shader uniform, top emerald curve, and giant green counter!
  useEffect(() => {
    if (!isPlaying || !plan || activeTab !== 'cockpit') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      pushProgressDom(1);
      setActiveStage(STAGES.length - 1);
      return;
    }

    let raf = 0;
    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (climaxHoldRef.current > 0) {
        climaxHoldRef.current -= dt;
        if (climaxHoldRef.current <= 0) {
          pushProgressDom(0.02);
          activeStageRef.current = 0;
          setActiveStage(0);
        }
      } else {
        const durationSec = 16 / speed;
        const next = scanProgressRef.current + dt / durationSec;
        if (next >= 1) {
          pushProgressDom(1);
          if (activeStageRef.current !== STAGES.length - 1) {
            activeStageRef.current = STAGES.length - 1;
            setActiveStage(STAGES.length - 1);
          }
          climaxHoldRef.current = 2.4;
          flashFunnelBriefly();
        } else {
          pushProgressDom(next);
          const stageIdx = Math.min(STAGES.length - 1, Math.floor(next * STAGES.length));
          if (stageIdx !== activeStageRef.current) {
            activeStageRef.current = stageIdx;
            setActiveStage(stageIdx);
            const blk = planRef.current?.stages?.[stageIdx]?.status === 'blocked';
            soundEngine.playStageTick(stageIdx, blk);
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, speed, plan, activeTab, flashFunnelBriefly, pushProgressDom]);

  useEffect(() => {
    return () => {
      if (funnelTimerRef.current) window.clearTimeout(funnelTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedStar(null);
        setCandidates([]);
        setOpenReport(null);
        setShowFunnelCard(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSelectCase = useCallback(
    (caseId: string, resetToStart = true, customPrompt?: string) => {
      setActiveCaseId(caseId);
      setSearchInput(caseId);
      const name = workflows[caseId]?.failure?.name || '';
      setPromptEcho(customPrompt || (name ? `${caseId} · ${name}` : caseId));
      setCandidates([]);
      setSearchHint(null);
      setSelectedStar(null);
      setHighlightKind(null);
      if (resetToStart) {
        climaxHoldRef.current = 0;
        pushProgressDom(0.03);
        activeStageRef.current = 0;
        setActiveStage(0);
        setIsPlaying(true);
        soundEngine.playSearchLaunch();
        flashFunnelBriefly();
      }
    },
    [workflows, flashFunnelBriefly, pushProgressDom]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!data || !q) return;
    const result = searchCases(q, data, workflows);
    if (result.exact) {
      handleSelectCase(result.exact, true, q);
      setActiveTab('cockpit');
    } else if (result.candidates.length > 0) {
      setCandidates(result.candidates);
      setSearchHint(`找到 ${result.candidates.length} 个关联案例`);
    } else {
      const lower = q.toLowerCase();
      const smartId =
        lower.includes('夹杂') || lower.includes('材料')
          ? 'QC-003'
          : lower.includes('设计') || lower.includes('连杆')
          ? 'QC-001'
          : lower.includes('拉伤')
          ? 'QC-004'
          : lower.includes('微裂纹')
          ? 'QC-005'
          : lower.includes('超声')
          ? 'QC-006'
          : lower.includes('缺口') || lower.includes('序列号')
          ? 'QC-007'
          : lower.includes('验证')
          ? 'QC-008'
          : 'QC-002';
      handleSelectCase(smartId, true, q);
      setActiveTab('cockpit');
    }
  };

  const handleToggleFullscreen = useCallback(() => {
    const el = stageArenaRef.current;
    if (!el) return;
    if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }, []);

  const handleBeaconsFrame = useCallback((beacons: ProjectedStageBeacon[]) => {
    beaconsRef.current = beacons;
  }, []);

  const allCaseIds = useMemo(() => Object.keys(workflows).sort(), [workflows]);

  const jumpToStage = useCallback((idx: number) => {
    climaxHoldRef.current = 0;
    const clamped = Math.max(0, Math.min(STAGES.length - 1, idx));
    pushProgressDom(Math.min(0.99, (clamped + 0.85) / STAGES.length));
    activeStageRef.current = clamped;
    setActiveStage(clamped);
    setIsPlaying(false);
    const blk = planRef.current?.stages?.[clamped]?.status === 'blocked';
    soundEngine.playStageTick(clamped, blk);
  }, [pushProgressDom]);

  if (loadError) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#03060a] p-6 text-center">
        <div className="rounded-sm border border-rose-500/40 bg-[#0d080c] p-6">
          <h1 className="font-display text-lg font-semibold text-rose-400">数据加载失败</h1>
          <p className="mt-2 font-mono-tech text-xs text-slate-300">{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#03060a] text-[#dce8f2]">
      {/* Thin Crisp Top Header (40px) */}
      <header className="relative z-30 flex h-10 shrink-0 items-center justify-between gap-4 border-b border-cyan-500/20 bg-[#040911] px-3">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <Orbit className="h-4 w-4 text-cyan-400" />
          <span className="font-display text-sm font-bold tracking-wide text-white">
            质量闭环星图
          </span>
          <span className="hidden font-mono-tech text-[10px] text-slate-500 sm:inline">
            · {activeCaseId} · {universe?.nodes.length.toLocaleString() || '1,508'} 节点
          </span>
        </div>

        <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`border-b-2 px-2.5 py-2.5 text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'border-cyan-400 text-cyan-200'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <form onSubmit={handleSearchSubmit} className="flex items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="输入 QC-002 或 故障信息"
                className="w-36 rounded-xs border border-cyan-500/28 bg-[#020509] py-1 pl-6 pr-2 font-mono-tech text-[11px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none sm:w-52"
              />
            </div>
            <button
              type="submit"
              className="ml-1 flex items-center gap-1 rounded-xs border border-emerald-400/55 bg-emerald-500/18 px-2.5 py-1 text-[11px] font-medium text-emerald-100 hover:bg-emerald-500/28 whitespace-nowrap cursor-pointer"
            >
              <Send className="h-2.5 w-2.5" />
              追踪
            </button>
          </form>
          <button
            type="button"
            onClick={toggleSound}
            className={`flex items-center justify-center rounded-xs border p-1 transition-colors cursor-pointer ${
              soundEnabled
                ? 'border-cyan-400/45 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/22'
                : 'border-slate-700 bg-slate-900/60 text-slate-500 hover:text-white'
            }`}
            aria-label={soundEnabled ? '静音' : '开启音效'}
            title={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
          <time className="hidden font-mono-tech text-[11px] text-emerald-400 lg:block whitespace-nowrap">
            {clock}
          </time>
        </div>

        {(candidates.length > 0 || searchHint) && (
          <div className="absolute right-3 top-11 z-40 w-[min(92vw,380px)] rounded-xs border border-amber-400/50 bg-[#050b13] p-2.5 shadow-2xl">
            <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px] text-amber-300">
              <span>{searchHint}</span>
              <button
                type="button"
                onClick={() => { setCandidates([]); setSearchHint(null); }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1">
              {candidates.map((f) => {
                const meta = getClassificationMeta(f.classification);
                return (
                  <button
                    key={f.failure_uid}
                    type="button"
                    onClick={() => {
                      handleSelectCase(f.failure_uid, true);
                      setActiveTab('cockpit');
                    }}
                    className="flex w-full items-center justify-between rounded-xs border border-slate-800 bg-[#07111e] px-2.5 py-1.5 text-left hover:border-cyan-400/60 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-tech text-[11px] font-semibold text-white">
                        {f.failure_uid}
                        <span className="ml-2 font-normal" style={{ color: meta.color }}>{meta.label}</span>
                      </div>
                      <div className="truncate text-[11px] text-slate-300">{f.name}</div>
                    </div>
                    <span className="font-mono-tech text-[10px] text-cyan-300">→</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {!data || !universe ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <Orbit className="h-8 w-8 animate-spin text-cyan-400" />
            <div className="font-mono-tech text-xs text-cyan-200/80">正在渲染 3D 蒲公英星图与 1,508 条记录…</div>
          </div>
        ) : activeTab === 'cockpit' ? (
          zenMode ? (
            <div
              ref={stageArenaRef}
              className="relative h-full min-h-0 w-full flex-1 overflow-hidden bg-[#020408]"
            >
              <Galaxy3DViewport
                nodes={universe.nodes}
                edges={universe.edges}
                stageCentroids={universe.stageCentroids}
                hitsByStage={hitsByStage}
                cumulativeCount={cumulativeSet.size}
                activeStage={activeStage}
                scanProgressRef={scanProgressRef}
                plan={plan}
                highlightKind={highlightKind}
                selectedStarKey={selectedStar?.key || null}
                onSelectStar={(st) => setSelectedStar(st)}
                onStageBeaconsFrame={handleBeaconsFrame}
                showFunnelCard={showFunnelCard}
                onDismissFunnel={() => setShowFunnelCard(false)}
                onToggleFunnel={() => setShowFunnelCard((v) => !v)}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
                zenMode={zenMode}
                onToggleZen={() => setZenMode((v) => !v)}
              />

              {/* Full-bleed graceful coral/stage wave ribbon cutting smoothly through the 3D sphere */}
              <ZenWaveOverlay
                activeStageRef={activeStageRef}
                planRef={planRef}
                beaconsRef={beaconsRef}
              />

              {/* Whisper-minimal bottom stage HUD (zero boxy panels, zero clutter) */}
              <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-center justify-between px-4">
                <div className="pointer-events-auto flex items-center gap-2.5 font-mono-tech text-[10.5px] text-slate-400">
                  <span className="text-white/90">{activeCaseId}</span>
                  <span className="text-slate-600">·</span>
                  <span style={{ color: plan?.stages?.[activeStage]?.status === 'blocked' ? '#fb7185' : STAGES[activeStage]?.color || '#facc15' }}>
                    0{activeStage + 1} {STAGES[activeStage]?.shortLabel}
                  </span>
                  <div className="ml-1 hidden items-center gap-1.5 sm:flex">
                    {STAGES.map((st, idx) => {
                      const isCur = idx === activeStage;
                      const blk = plan?.stages?.[idx]?.status === 'blocked';
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => jumpToStage(idx)}
                          title={`0${idx + 1} ${st.shortLabel}`}
                          className="h-1.5 rounded-full transition-all duration-200 cursor-pointer"
                          style={{
                            width: isCur ? '18px' : '6px',
                            backgroundColor: isCur
                              ? (blk ? '#fb7185' : st.color)
                              : idx < activeStage
                              ? `${st.color}88`
                              : 'rgba(148,163,184,0.28)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
                <div className="pointer-events-auto flex items-center gap-2 font-mono-tech text-[10px]">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((v) => !v)}
                    className="rounded-xs border border-white/12 bg-[#060c14]/75 px-2 py-0.5 text-slate-300 hover:border-cyan-400 hover:text-white cursor-pointer"
                  >
                    {isPlaying ? '暂停' : '播放'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      climaxHoldRef.current = 0;
                      pushProgressDom(0.02);
                      activeStageRef.current = 0;
                      setActiveStage(0);
                      setIsPlaying(true);
                      flashFunnelBriefly();
                    }}
                    className="rounded-xs border border-white/12 bg-[#060c14]/75 px-2 py-0.5 text-slate-300 hover:border-cyan-400 hover:text-white cursor-pointer"
                  >
                    重播
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              ref={stageArenaRef}
              className="flex h-full min-h-0 flex-col gap-1.5 overflow-y-auto bg-[#03060a] p-1.5 lg:overflow-hidden"
            >
              {/* BAND 1: Upper 4-Panel Dense Telemetry Strip */}
              <TopTelemetryBand
                plan={plan}
                activeStage={activeStage}
                updaterRef={curveUpdaterRef}
                measurements={caseMeasurements}
              />

              {/* BAND 2: Middle Hero Stage (Left 1:1 Stage Pools | Center 3D Starburst | Right 1:1 Event Stream) */}
              <div className="grid min-h-[380px] flex-1 grid-cols-1 gap-1.5 overflow-hidden lg:min-h-0 lg:grid-cols-[235px_1fr_265px] xl:grid-cols-[260px_1fr_295px]">
                <LeftBarColumn
                  categoryTotals={universe.categoryTotals}
                  hitsByStage={hitsByStage}
                  activeStage={activeStage}
                  plan={plan}
                  scanProgressRef={scanProgressRef}
                  onSelectStage={jumpToStage}
                  leftCardPortRefs={leftCardPortRefs}
                />

                <div className="relative h-full min-h-[320px] overflow-hidden rounded-xs border border-cyan-500/18">
                  <Galaxy3DViewport
                    nodes={universe.nodes}
                    edges={universe.edges}
                    stageCentroids={universe.stageCentroids}
                    hitsByStage={hitsByStage}
                    cumulativeCount={cumulativeSet.size}
                    activeStage={activeStage}
                    scanProgressRef={scanProgressRef}
                    plan={plan}
                    highlightKind={highlightKind}
                    selectedStarKey={selectedStar?.key || null}
                    onSelectStar={(st) => setSelectedStar(st)}
                    onStageBeaconsFrame={handleBeaconsFrame}
                    showFunnelCard={showFunnelCard}
                    onDismissFunnel={() => setShowFunnelCard(false)}
                    onToggleFunnel={() => setShowFunnelCard((v) => !v)}
                    isFullscreen={isFullscreen}
                    onToggleFullscreen={handleToggleFullscreen}
                    zenMode={zenMode}
                    onToggleZen={() => setZenMode((v) => !v)}
                  />
                </div>

                <RightEventStream
                  promptText={promptEcho}
                  plan={plan}
                  activeStage={activeStage}
                  hitsByStage={hitsByStage}
                  scanProgressRef={scanProgressRef}
                  onSelectStage={jumpToStage}
                  cardPortRefs={cardPortRefs}
                />
              </div>

              {/* BAND 3: Lower 3-Column Bento Floor (Polar Radar | Dense Measurement Ledger | Giant Emerald Counter) */}
              <div className="grid h-[156px] shrink-0 grid-cols-1 gap-1.5 lg:grid-cols-[235px_1fr_265px] xl:grid-cols-[260px_1fr_295px]">
                <PolarRadarMap
                  activeStage={activeStage}
                  plan={plan}
                  hitsByStage={hitsByStage}
                  onSelectStage={jumpToStage}
                />

                <BottomMatrixLedger
                  measurements={caseMeasurements}
                  reports={caseReports}
                  onOpenReport={(r) => setOpenReport(r)}
                />

                <GiantCounterPanel
                  updaterRef={counterUpdaterRef}
                  totalUniverse={universe.nodes.length}
                  hitsByStage={hitsByStage}
                  activeStage={activeStage}
                  isPlaying={isPlaying}
                  speed={speed}
                  onTogglePlay={() => setIsPlaying((v) => !v)}
                  onReplay={() => {
                    climaxHoldRef.current = 0;
                    pushProgressDom(0.02);
                    activeStageRef.current = 0;
                    setActiveStage(0);
                    setIsPlaying(true);
                    flashFunnelBriefly();
                  }}
                  onStepNext={() => {
                    jumpToStage((activeStage + 1) % STAGES.length);
                  }}
                  onChangeSpeed={(s) => setSpeed(s)}
                />
              </div>

              {/* Live 60fps Bidirectional Glowing SVG Tether Bridge: LEFT[active] -> 3D Beacon <- RIGHT[active] */}
              <TetherOverlay
                activeStageRef={activeStageRef}
                planRef={planRef}
                leftCardPortRefs={leftCardPortRefs}
                cardPortRefs={cardPortRefs}
                beaconsRef={beaconsRef}
              />
            </div>
          )
        ) : activeTab === 'reports' ? (
          <ReportsView
            reports={data.reports}
            measurements={data.measurements}
            activeCaseId={activeCaseId}
            onOpenReport={(r) => setOpenReport(r)}
          />
        ) : activeTab === 'fmea' ? (
          <FmeaDiffView
            plan={plan}
            activeCaseId={activeCaseId}
            allCaseIds={allCaseIds}
            onSelectCase={(cid) => handleSelectCase(cid, false)}
          />
        ) : activeTab === 'query' ? (
          <QueryView queries={queries} activeCaseId={activeCaseId} />
        ) : (
          <OntologyView ontology={ontology} />
        )}
      </main>

      <ReportModal
        report={openReport}
        measurements={data?.measurements || []}
        onClose={() => setOpenReport(null)}
      />
    </div>
  );
}
