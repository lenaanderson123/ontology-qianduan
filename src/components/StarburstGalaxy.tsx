import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Maximize2, Minimize2, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import { seededRand, STAGES } from '../lib/qualityEngine';
import type { QualityThreadData, RecordStar, WorkflowPlan } from '../types/quality';

interface StarburstGalaxyProps {
  data: QualityThreadData | null;
  stars: RecordStar[];
  hitsByStage: Array<Set<string>>;
  activeStage: number; // 0..8
  plan: WorkflowPlan | null;
  highlightKind: string | null;
  selectedStarKey: string | null;
  onSelectStar: (star: RecordStar | null) => void;
  onSelectStage: (stageIdx: number) => void;
  showFunnelCard: boolean;
  onDismissFunnel: () => void;
  onToggleFunnel: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

interface CoronaFilament {
  angle: number;
  rOuter: number;
  curveBend: number;
  warmBias: number;
  alpha: number;
  width: number;
  speed: number;
  phase: number;
  hasTipDot: boolean;
}

interface DustPoint {
  angle: number;
  r: number;
  size: number;
  alpha: number;
  warmBias: number;
  speed: number;
  phase: number;
}

interface CometPulse {
  fromIdx: number;
  toIdx: number;
  progress: number;
  speed: number;
  kind: 'radial' | 'chord';
}

interface EdgePair {
  a: number;
  b: number;
  stageIdx: number; // -1 for global backbone edge
}

function rgbFromHex(hex: string, a: number) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// Smooth quadratic point helper
function quadPoint(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
): [number, number] {
  const inv = 1 - t;
  return [inv * inv * x0 + 2 * inv * t * cx + t * t * x1, inv * inv * y0 + 2 * inv * t * cy + t * t * y1];
}

export const StarburstGalaxy: React.FC<StarburstGalaxyProps> = ({
  data,
  stars,
  hitsByStage,
  activeStage,
  plan,
  highlightKind,
  selectedStarKey,
  onSelectStar,
  onSelectStage,
  showFunnelCard,
  onDismissFunnel,
  onToggleFunnel,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredStar, setHoveredStar] = useState<{ star: RecordStar; x: number; y: number } | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [zoomDisplay, setZoomDisplay] = useState(100);

  // Smooth spring/damped camera refs (never stutter on React re-renders)
  const rotRef = useRef(0);
  const panRef = useRef({ x: 0, y: 0 });
  const panTargetRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const zoomTargetRef = useRef(1);
  const tiltRef = useRef({ x: 0, y: 0 });
  const tiltTargetRef = useRef({ x: 0, y: 0 });
  const coneAngleRef = useRef(0.05);
  const coneTargetRef = useRef(0.05);

  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number; dist: number } | null>(null);
  const projectedRef = useRef<Array<{ star: RecordStar; x: number; y: number; r: number }>>([]);
  const stageNodesRef = useRef<Array<{ idx: number; x: number; y: number }>>([]);

  const autoRotateRef = useRef(true);
  const selectedKeyRef = useRef<string | null>(selectedStarKey);
  const highlightKindRef = useRef<string | null>(highlightKind);
  const activeStageRef = useRef(activeStage);
  const hitsRef = useRef(hitsByStage);
  const starsRef = useRef(stars);
  const planRef = useRef(plan);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);
  useEffect(() => {
    selectedKeyRef.current = selectedStarKey;
  }, [selectedStarKey]);
  useEffect(() => {
    highlightKindRef.current = highlightKind;
  }, [highlightKind]);
  useEffect(() => {
    activeStageRef.current = activeStage;
    coneTargetRef.current = (activeStage - 3) * 0.14 + 0.05;
  }, [activeStage]);
  useEffect(() => {
    hitsRef.current = hitsByStage;
  }, [hitsByStage]);
  useEffect(() => {
    starsRef.current = stars;
  }, [stars]);
  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  // 1) Rich background corona filaments (~440 ultra-silky optical threads radiating 360°)
  const filaments = useMemo<CoronaFilament[]>(() => {
    const rng = seededRand(51509);
    const list: CoronaFilament[] = [];
    const total = 440;
    for (let i = 0; i < total; i++) {
      const angle = (i / total) * Math.PI * 2 + (rng() - 0.5) * 0.018;
      const tier = i % 3;
      const rOuter = tier === 0 ? 0.82 + rng() * 0.16 : tier === 1 ? 0.56 + rng() * 0.24 : 0.34 + rng() * 0.22;
      const rightness = (Math.cos(angle) + 1) * 0.5;
      list.push({
        angle,
        rOuter,
        curveBend: (rng() - 0.5) * 0.24 + (rightness > 0.5 ? -0.06 : 0.06),
        warmBias: Math.min(1, Math.max(0, rightness * 1.15 - 0.1 + (rng() - 0.5) * 0.18)),
        alpha: tier === 0 ? 0.22 + rng() * 0.18 : 0.14 + rng() * 0.14,
        width: tier === 0 ? 0.85 : 0.58,
        speed: 0.4 + rng() * 1.2,
        phase: rng() * Math.PI * 2,
        hasTipDot: i % 2 === 0,
      });
    }
    return list;
  }, []);

  // 2) Atmospheric star dust (~1,400 sparkling depth points)
  const dust = useMemo<DustPoint[]>(() => {
    const rng = seededRand(88192);
    const arr: DustPoint[] = [];
    for (let i = 0; i < 1400; i++) {
      const golden = (i * 2.399963229728653) % (Math.PI * 2);
      const dist = Math.pow(rng(), 0.65);
      const r = 0.08 + dist * 1.02;
      const rightness = (Math.cos(golden) + 1) * 0.5;
      arr.push({
        angle: golden + (rng() - 0.5) * 0.12,
        r,
        size: 0.4 + rng() * 1.15,
        alpha: 0.12 + (1 - dist * 0.5) * 0.52 * rng(),
        warmBias: Math.min(1, Math.max(0, rightness * 1.1 - 0.08)),
        speed: 0.6 + rng() * 1.6,
        phase: rng() * Math.PI * 2,
      });
    }
    return arr;
  }, []);

  // 3) REAL topological entity-to-entity edges from data.json (failure ↔ report ↔ measurement ↔ part ↔ engine ↔ revision!)
  const realEdges = useMemo<EdgePair[]>(() => {
    if (!data || stars.length === 0) return [];
    const uidToIdx = new Map<string, number>();
    stars.forEach((s, i) => {
      if (s.uid) uidToIdx.set(s.uid, i);
    });
    const pairs: EdgePair[] = [];
    const pushPair = (u1: unknown, u2: unknown, stageIdx: number) => {
      if (!u1 || !u2) return;
      const a = uidToIdx.get(String(u1));
      const b = uidToIdx.get(String(u2));
      if (a !== undefined && b !== undefined && a !== b) {
        pairs.push({ a, b, stageIdx });
      }
    };

    // Part ↔ Lot, Engine, Design, Supplier
    data.parts.forEach((p) => {
      pushPair(p.part_uid, p.supplier_lot_uid, 2);
      pushPair(p.part_uid, p.design_uid, 0);
    });
    data.installations.forEach((inst) => {
      pushPair(inst.part_uid, inst.engine_uid, 0);
    });
    // Failure ↔ Part, Engine, Lot, Supplier, Site, Design
    data.failures.forEach((f) => {
      pushPair(f.failure_uid, f.part_uid, 0);
      pushPair(f.failure_uid, f.engine_uid, 0);
      pushPair(f.failure_uid, f.supplier_lot_uid, 2);
      pushPair(f.failure_uid, f.supplier_uid, 0);
      pushPair(f.failure_uid, f.design_uid, 0);
    });
    // Report ↔ Failure, Part, Engine
    data.reports.forEach((r) => {
      pushPair(r.failure_uid, r.report_uid, 1);
      pushPair(r.report_uid, r.part_uid, 1);
    });
    // Measurements ↔ Report
    data.measurements.forEach((m, idx) => {
      if (idx % 2 === 0) pushPair(m.report_uid, m.measurement_uid, 1);
    });
    // Evidence ↔ Report, Failure, Cause
    data.evidence.forEach((ev) => {
      pushPair(ev.failure_uid, ev.evidence_uid, 3);
      pushPair(ev.report_uid, ev.evidence_uid, 1);
      pushPair(ev.root_cause_uid, ev.evidence_uid, 3);
    });
    // Causes ↔ Failure
    data.causes.forEach((c) => pushPair(c.failure_uid, c.root_cause_uid, 3));
    // Actions ↔ Failure, Cause
    data.actions.forEach((a) => {
      pushPair(a.failure_uid, a.action_uid, 4);
      pushPair(a.root_cause_uid, a.action_uid, 4);
    });
    // Revision links ↔ Before, After, Action
    data.revision_links.forEach((l) => {
      pushPair(l.failure_uid, l.link_uid, 5);
      pushPair(l.link_uid, l.before_uid, 5);
      pushPair(l.link_uid, l.after_uid, 5);
      pushPair(l.action_uid, l.link_uid, 5);
    });
    // Verifications ↔ Action, Report, Revision
    data.verifications.forEach((v) => {
      pushPair(v.action_uid, v.verification_uid, 7);
      pushPair(v.report_uid, v.verification_uid, 7);
      pushPair(v.revision_uid, v.verification_uid, 7);
    });
    return pairs;
  }, [data, stars]);

  const edgesRef = useRef<EdgePair[]>(realEdges);
  useEffect(() => {
    edgesRef.current = realEdges;
  }, [realEdges]);

  const pulsesRef = useRef<CometPulse[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 1;
    let height = 1;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(100, Math.floor(rect.width));
      height = Math.max(100, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    // Seed silky comet-tail pulses (both radial optical fibers AND inter-entity chords)
    const rng = seededRand(7721);
    pulsesRef.current = Array.from({ length: 58 }, (_, i) => ({
      fromIdx: Math.floor(rng() * Math.max(1, starsRef.current.length)),
      toIdx: Math.floor(rng() * Math.max(1, starsRef.current.length)),
      progress: rng(),
      speed: 0.22 + rng() * 0.36,
      kind: i % 3 === 0 ? 'chord' : 'radial',
    }));

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!prefersReduced) {
        elapsed += dt;
        if (autoRotateRef.current) {
          rotRef.current += dt * 0.04;
        }
      }

      // Silky exponential damping on camera pan, zoom, parallax tilt, and golden cone angle
      const easeK = 1 - Math.exp(-dt * 6.5);
      panRef.current.x += (panTargetRef.current.x - panRef.current.x) * easeK;
      panRef.current.y += (panTargetRef.current.y - panRef.current.y) * easeK;
      zoomRef.current += (zoomTargetRef.current - zoomRef.current) * easeK;
      tiltRef.current.x += (tiltTargetRef.current.x - tiltRef.current.x) * (1 - Math.exp(-dt * 4));
      tiltRef.current.y += (tiltTargetRef.current.y - tiltRef.current.y) * (1 - Math.exp(-dt * 4));
      coneAngleRef.current += (coneTargetRef.current - coneAngleRef.current) * (1 - Math.exp(-dt * 2.8));

      const cx = width * 0.5 + panRef.current.x;
      const cy = height * 0.5 + panRef.current.y;
      const maxR = Math.min(width, height) * 0.465 * zoomRef.current;
      const ellipY = 0.9 + tiltRef.current.y * 0.08;
      const rot = rotRef.current;
      const coneAngle = coneAngleRef.current;

      // Clear deep obsidian void
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);

      // Ambient dual-tone volumetric glow backdrop
      const coolNeb = ctx.createRadialGradient(
        cx - maxR * 0.24,
        cy + maxR * 0.04,
        maxR * 0.02,
        cx - maxR * 0.14,
        cy,
        maxR * 1.15
      );
      coolNeb.addColorStop(0, 'rgba(34, 211, 238, 0.15)');
      coolNeb.addColorStop(0.42, 'rgba(14, 165, 233, 0.06)');
      coolNeb.addColorStop(1, 'rgba(3, 6, 10, 0)');
      ctx.fillStyle = coolNeb;
      ctx.fillRect(0, 0, width, height);

      const gx = Math.cos(coneAngle);
      const gy = Math.sin(coneAngle);
      const warmNeb = ctx.createRadialGradient(
        cx + gx * maxR * 0.34,
        cy + gy * maxR * 0.2,
        maxR * 0.02,
        cx + gx * maxR * 0.28,
        cy + gy * maxR * 0.18,
        maxR * 0.88
      );
      warmNeb.addColorStop(0, 'rgba(250, 204, 21, 0.22)');
      warmNeb.addColorStop(0.42, 'rgba(245, 158, 11, 0.085)');
      warmNeb.addColorStop(1, 'rgba(3, 6, 10, 0)');
      ctx.fillStyle = warmNeb;
      ctx.fillRect(0, 0, width, height);

      // Precision calibrated polar rings & segmented outer telemetry gauge
      ctx.save();
      [0.18, 0.38, 0.58, 0.78, 0.94].forEach((frac, i) => {
        ctx.beginPath();
        ctx.ellipse(cx, cy, maxR * frac, maxR * frac * ellipY, 0, 0, Math.PI * 2);
        ctx.strokeStyle = i === 4 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = i === 4 ? 1 : 0.7;
        ctx.setLineDash(i === 1 || i === 3 ? [3, 6] : []);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Stage progress outer glowing arc
      const progressEnd = -Math.PI / 2 + ((activeStageRef.current + 1) / STAGES.length) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, maxR * 0.96, maxR * 0.96 * ellipY, 0, -Math.PI / 2, progressEnd);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.52)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Perimeter calibration ticks
      for (let t = 0; t < 72; t++) {
        const a = (t / 72) * Math.PI * 2 + rot * 0.08;
        const inner = maxR * (t % 6 === 0 ? 0.92 : 0.945);
        const outer = maxR * 0.968;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner * ellipY);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer * ellipY);
        ctx.strokeStyle = t % 6 === 0 ? 'rgba(125, 211, 252, 0.42)' : 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = t % 6 === 0 ? 1.1 : 0.55;
        ctx.stroke();
      }
      ctx.restore();

      // === SWITCH TO ADDITIVE BLENDING FOR SILKY OPTICAL FIBER BLOOM ===
      ctx.globalCompositeOperation = 'lighter';

      // 1) Draw 440 silky curved corona filaments radiating from inner halo
      const innerOrigin = maxR * 0.04;
      for (let i = 0; i < filaments.length; i++) {
        const f = filaments[i];
        const a = f.angle + rot * 0.16;
        const pulse = prefersReduced ? 1 : 0.8 + 0.2 * Math.sin(elapsed * f.speed + f.phase);
        const rPx = f.rOuter * maxR;
        const x0 = cx + Math.cos(a) * innerOrigin;
        const y0 = cy + Math.sin(a) * innerOrigin * ellipY;
        const x1 = cx + Math.cos(a) * rPx;
        const y1 = cy + Math.sin(a) * rPx * ellipY;
        const ctrlA = a + f.curveBend;
        const ctrlR = rPx * 0.52;
        const qx = cx + Math.cos(ctrlA) * ctrlR;
        const qy = cy + Math.sin(ctrlA) * ctrlR * ellipY;

        const coneDot = Math.cos(a - coneAngle);
        const warmMix = coneDot > 0.15 ? Math.min(1, (coneDot - 0.1) * 1.18) : f.warmBias * 0.24;

        const grad = ctx.createLinearGradient(x0, y0, x1, y1);
        if (warmMix > 0.45) {
          grad.addColorStop(0, `rgba(255, 248, 200, ${f.alpha * 0.65 * pulse})`);
          grad.addColorStop(0.55, `rgba(250, 194, 48, ${f.alpha * 1.15 * pulse * Math.max(0.6, warmMix)})`);
          grad.addColorStop(1, `rgba(251, 146, 60, ${f.alpha * 0.22 * pulse})`);
        } else {
          grad.addColorStop(0, `rgba(224, 247, 255, ${f.alpha * 0.58 * pulse})`);
          grad.addColorStop(0.55, `rgba(56, 189, 248, ${f.alpha * 0.92 * pulse})`);
          grad.addColorStop(1, `rgba(34, 211, 238, ${f.alpha * 0.16 * pulse})`);
        }

        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(qx, qy, x1, y1);
        ctx.strokeStyle = grad;
        ctx.lineWidth = f.width;
        ctx.stroke();

        if (f.hasTipDot) {
          ctx.beginPath();
          ctx.arc(x1, y1, warmMix > 0.5 ? 1.25 : 0.95, 0, Math.PI * 2);
          ctx.fillStyle = warmMix > 0.5
            ? `rgba(253, 224, 71, ${0.55 * pulse})`
            : `rgba(125, 211, 252, ${0.42 * pulse})`;
          ctx.fill();
        }
      }

      // 2) Draw atmospheric starfield dust
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        const a = d.angle + rot * (0.12 + d.r * 0.12);
        const tw = prefersReduced ? 1 : 0.7 + 0.3 * Math.sin(elapsed * d.speed + d.phase);
        const x = cx + Math.cos(a) * d.r * maxR;
        const y = cy + Math.sin(a) * d.r * maxR * ellipY;
        const warm = Math.cos(a - coneAngle) > 0.22;
        ctx.beginPath();
        ctx.arc(x, y, d.size, 0, Math.PI * 2);
        ctx.fillStyle = warm
          ? `rgba(253, 224, 71, ${d.alpha * tw * 0.72})`
          : `rgba(186, 230, 253, ${d.alpha * tw * 0.65})`;
        ctx.fill();
      }

      // Compute star positions ONCE per frame for fast edges + pulses + hit-testing
      const curStars = starsRef.current;
      const curStage = activeStageRef.current;
      const allHits = hitsRef.current;
      const currentHits = allHits[curStage] || new Set<string>();
      const priorHits = new Set<string>();
      for (let s = 0; s < curStage; s++) {
        allHits[s]?.forEach((k) => priorHits.add(k));
      }
      const filterKind = highlightKindRef.current;
      const selKey = selectedKeyRef.current;

      const xs = new Float32Array(curStars.length);
      const ys = new Float32Array(curStars.length);
      const angles = new Float32Array(curStars.length);
      const radii = new Float32Array(curStars.length);
      const proj: Array<{ star: RecordStar; x: number; y: number; r: number }> = [];

      for (let i = 0; i < curStars.length; i++) {
        const st = curStars[i];
        const a = st.angle + rot * 0.38;
        const rPx = st.radiusNorm * maxR;
        const x = cx + Math.cos(a) * rPx + tiltRef.current.x * st.depth * 10;
        const y = cy + Math.sin(a) * rPx * ellipY;
        xs[i] = x;
        ys[i] = y;
        angles[i] = a;
        radii[i] = rPx;
      }

      // 3) Draw REAL entity-to-entity curved topological connecting lines!!
      const edges = edgesRef.current;
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const sa = curStars[e.a];
        const sb = curStars[e.b];
        if (!sa || !sb) continue;

        const aActive = currentHits.has(sa.key) || priorHits.has(sa.key);
        const bActive = currentHits.has(sb.key) || priorHits.has(sb.key);
        const bothCurrent = currentHits.has(sa.key) && currentHits.has(sb.key);
        const bothActive = aActive && bActive;
        const touchesSel = sa.key === selKey || sb.key === selKey;
        const matchesFilter = filterKind ? sa.kind === filterKind || sb.kind === filterKind : false;

        if (filterKind && !matchesFilter && !touchesSel) continue;

        // Curve elegantly inward toward center for a luxury chord-diagram aesthetic
        const mx = (xs[e.a] + xs[e.b]) * 0.5;
        const my = (ys[e.a] + ys[e.b]) * 0.5;
        const qx = mx * 0.72 + cx * 0.28;
        const qy = my * 0.72 + cy * 0.28;

        ctx.beginPath();
        ctx.moveTo(xs[e.a], ys[e.a]);
        ctx.quadraticCurveTo(qx, qy, xs[e.b], ys[e.b]);

        if (touchesSel) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1.65;
        } else if (bothCurrent) {
          ctx.strokeStyle = rgbFromHex(STAGES[curStage]?.color || '#facc15', 0.72);
          ctx.lineWidth = 1.35;
        } else if (bothActive) {
          const edgeColor = STAGES[Math.min(curStage, Math.max(0, e.stageIdx))]?.color || '#38bdf8';
          ctx.strokeStyle = rgbFromHex(edgeColor, 0.36);
          ctx.lineWidth = 0.9;
        } else if (matchesFilter) {
          ctx.strokeStyle = rgbFromHex(sa.color, 0.34);
          ctx.lineWidth = 0.85;
        } else {
          // Subtle silky web across all background records so the entire galaxy feels interconnected!
          if (i % 2 !== 0) continue;
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.085)';
          ctx.lineWidth = 0.55;
        }
        ctx.stroke();
      }

      // 4) Draw glowing curved radial fibers & crisp record stars for all 624 real records
      for (let i = 0; i < curStars.length; i++) {
        const star = curStars[i];
        const x = xs[i];
        const y = ys[i];
        const a = angles[i];
        const rPx = radii[i];
        const isCurrent = currentHits.has(star.key);
        const isPrior = priorHits.has(star.key);
        const isSel = star.key === selKey;
        const isFiltered = filterKind ? star.kind === filterKind : false;
        const dimmed = Boolean(filterKind && !isFiltered && !isSel);
        const coneDot = Math.cos(a - coneAngle);
        const inWarmCone = coneDot > 0.22;

        // Luminous fiber thread from core to active/hit/selected stars
        if (!dimmed && (isCurrent || isPrior || isFiltered || isSel)) {
          const ctrlR = rPx * 0.54;
          const ctrlAngle = a + (inWarmCone ? -0.1 : 0.1);
          const qx = cx + Math.cos(ctrlAngle) * ctrlR;
          const qy = cy + Math.sin(ctrlAngle) * ctrlR * ellipY;

          const fg = ctx.createLinearGradient(cx, cy, x, y);
          if (isSel) {
            fg.addColorStop(0, 'rgba(255,255,255,0.65)');
            fg.addColorStop(1, 'rgba(255,255,255,0.95)');
            ctx.lineWidth = 1.9;
          } else if (isCurrent) {
            const c = STAGES[curStage]?.color || '#facc15';
            fg.addColorStop(0, 'rgba(255,255,255,0.18)');
            fg.addColorStop(0.5, rgbFromHex(c, 0.52));
            fg.addColorStop(1, rgbFromHex(c, 0.85));
            ctx.lineWidth = 1.3;
          } else if (isFiltered) {
            fg.addColorStop(0, rgbFromHex(star.color, 0.12));
            fg.addColorStop(1, rgbFromHex(star.color, 0.72));
            ctx.lineWidth = 1.15;
          } else {
            const col = inWarmCone ? '#facc15' : star.color;
            fg.addColorStop(0, 'rgba(255,255,255,0.06)');
            fg.addColorStop(1, rgbFromHex(col, 0.36));
            ctx.lineWidth = 0.85;
          }
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(qx, qy, x, y);
          ctx.strokeStyle = fg;
          ctx.stroke();
        }

        // Draw crisp glowing star node
        let radius = star.size;
        let fill = inWarmCone ? '#fde68a' : '#bae6fd';
        let alpha = dimmed ? 0.12 : 0.6;

        if (isCurrent) {
          radius = Math.max(3.1, star.size + 1.5);
          fill = STAGES[curStage]?.color || '#facc15';
          alpha = 1;
        } else if (isFiltered) {
          radius = Math.max(2.9, star.size + 1.3);
          fill = star.color;
          alpha = 1;
        } else if (isPrior) {
          radius = Math.max(2.2, star.size + 0.65);
          fill = inWarmCone ? '#facc15' : star.color;
          alpha = 0.92;
        } else if (inWarmCone && !dimmed) {
          fill = i % 2 === 0 ? '#facc15' : '#fb923c';
          alpha = 0.82;
        }
        if (isSel) {
          radius = 5.2;
          fill = '#ffffff';
          alpha = 1;
        }

        if (!dimmed && (isCurrent || isSel || isFiltered)) {
          const halo = ctx.createRadialGradient(x, y, 0.3, x, y, radius * 4.8);
          halo.addColorStop(0, rgbFromHex(fill, 0.85));
          halo.addColorStop(0.35, rgbFromHex(fill, 0.25));
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, y, radius * 4.8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = rgbFromHex(fill, alpha);
        ctx.fill();

        proj.push({ star, x, y, r: Math.max(7, radius * 3) });
      }
      projectedRef.current = proj;

      // 5) Draw SILKY COMET-TAIL optical pulses streaming along fibers & topological chords!
      if (!prefersReduced && curStars.length > 0) {
        const pulses = pulsesRef.current;
        for (let p = 0; p < pulses.length; p++) {
          const pkt = pulses[p];
          pkt.progress += dt * pkt.speed;
          if (pkt.progress > 1) {
            pkt.progress = 0;
            if (pkt.kind === 'chord' && edges.length > 0) {
              const pick = edges[(p * 13 + Math.floor(elapsed * 5)) % edges.length];
              pkt.fromIdx = pick.a;
              pkt.toIdx = pick.b;
            } else if (currentHits.size > 0) {
              const keys = Array.from(currentHits);
              const k = keys[(p * 7 + Math.floor(elapsed * 3)) % keys.length];
              const idx = curStars.findIndex((s) => s.key === k);
              pkt.fromIdx = idx >= 0 ? idx : (p * 19) % curStars.length;
            } else {
              pkt.fromIdx = (pkt.fromIdx + 23) % curStars.length;
            }
          }

          if (pkt.kind === 'chord' && pkt.fromIdx < xs.length && pkt.toIdx < xs.length) {
            const x0 = xs[pkt.fromIdx], y0 = ys[pkt.fromIdx];
            const x1 = xs[pkt.toIdx], y1 = ys[pkt.toIdx];
            const qx = ((x0 + x1) * 0.5) * 0.72 + cx * 0.28;
            const qy = ((y0 + y1) * 0.5) * 0.72 + cy * 0.28;
            const tTail = Math.max(0, pkt.progress - 0.16);
            const [hx, hy] = quadPoint(x0, y0, qx, qy, x1, y1, pkt.progress);
            const [tx, ty] = quadPoint(x0, y0, qx, qy, x1, y1, tTail);
            const tg = ctx.createLinearGradient(tx, ty, hx, hy);
            tg.addColorStop(0, 'rgba(34,211,238,0)');
            tg.addColorStop(1, 'rgba(186,230,253,0.92)');
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(hx, hy);
            ctx.strokeStyle = tg;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          } else if (pkt.fromIdx < xs.length) {
            const x1 = xs[pkt.fromIdx], y1 = ys[pkt.fromIdx];
            const a = angles[pkt.fromIdx], rPx = radii[pkt.fromIdx];
            const inWarm = Math.cos(a - coneAngle) > 0.22;
            const qx = cx + Math.cos(a + (inWarm ? -0.1 : 0.1)) * (rPx * 0.54);
            const qy = cy + Math.sin(a + (inWarm ? -0.1 : 0.1)) * (rPx * 0.54) * ellipY;
            const tTail = Math.max(0, pkt.progress - 0.18);
            const [hx, hy] = quadPoint(cx, cy, qx, qy, x1, y1, pkt.progress);
            const [tx, ty] = quadPoint(cx, cy, qx, qy, x1, y1, tTail);
            const tg = ctx.createLinearGradient(tx, ty, hx, hy);
            if (inWarm) {
              tg.addColorStop(0, 'rgba(250,204,21,0)');
              tg.addColorStop(1, 'rgba(254,249,195,0.95)');
            } else {
              tg.addColorStop(0, 'rgba(34,211,238,0)');
              tg.addColorStop(1, 'rgba(224,247,255,0.95)');
            }
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(hx, hy);
            ctx.strokeStyle = tg;
            ctx.lineWidth = 1.65;
            ctx.stroke();
          }
        }
      }

      // 6) Blazing multi-ring inner starburst core
      const corePulse = prefersReduced ? 1 : 0.94 + 0.06 * Math.sin(elapsed * 2.6);
      const coreGlow = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, maxR * 0.17 * corePulse);
      coreGlow.addColorStop(0, 'rgba(255, 255, 255, 1)');
      coreGlow.addColorStop(0.18, 'rgba(254, 240, 138, 0.72)');
      coreGlow.addColorStop(0.45, 'rgba(56, 189, 248, 0.32)');
      coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 0.17 * corePulse, 0, Math.PI * 2);
      ctx.fill();

      // Switch back to normal compositing for crisp HUD stage nodes & readable typography
      ctx.globalCompositeOperation = 'source-over';

      ctx.beginPath();
      ctx.ellipse(cx, cy, maxR * 0.085, maxR * 0.085 * ellipY, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([2, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 7) 9 Stage nodes connected with silky glowing spline path
      const sNodes: Array<{ idx: number; x: number; y: number }> = [];
      const curPlan = planRef.current;
      STAGES.forEach((st, idx) => {
        const a = st.angle + rot * 0.05;
        const dist = maxR * 0.84;
        sNodes.push({ idx, x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist * ellipY });
      });

      // Smooth connecting curve through all 9 stage nodes
      if (sNodes.length > 1) {
        ctx.beginPath();
        ctx.moveTo(sNodes[0].x, sNodes[0].y);
        for (let i = 1; i < sNodes.length; i++) {
          const prev = sNodes[i - 1];
          const curr = sNodes[i];
          const mx = (prev.x + curr.x) * 0.5;
          const my = (prev.y + curr.y) * 0.5;
          const qx = mx * 0.85 + cx * 0.15;
          const qy = my * 0.85 + cy * 0.15;
          ctx.quadraticCurveTo(qx, qy, curr.x, curr.y);
          ctx.strokeStyle =
            i <= curStage ? rgbFromHex(STAGES[i].color, 0.58) : 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = i <= curStage ? 1.6 : 0.8;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(curr.x, curr.y);
        }
      }

      // Draw crisp stage markers + labels
      sNodes.forEach((sn) => {
        const st = STAGES[sn.idx];
        const reached = sn.idx <= curStage;
        const isCurrent = sn.idx === curStage;
        const isBlocked = curPlan?.stages?.[sn.idx]?.status === 'blocked';
        const col = isBlocked ? '#f43f5e' : st.color;

        if (isCurrent) {
          ctx.beginPath();
          ctx.arc(sn.x, sn.y, 13 + (prefersReduced ? 0 : Math.sin(elapsed * 4) * 2.5), 0, Math.PI * 2);
          ctx.strokeStyle = rgbFromHex(col, 0.72);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(sn.x, sn.y, isCurrent ? 5.2 : reached ? 3.8 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = reached || isBlocked ? col : 'rgba(148, 163, 184, 0.42)';
        ctx.fill();

        const label = `0${sn.idx + 1} ${st.shortLabel}`;
        ctx.font = `${isCurrent ? '600' : '500'} 10px "JetBrains Mono", "PingFang SC", sans-serif`;
        ctx.textAlign = sn.x >= cx ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isCurrent
          ? '#ffffff'
          : isBlocked
          ? '#fda4af'
          : reached
          ? 'rgba(226, 232, 240, 0.88)'
          : 'rgba(148, 163, 184, 0.5)';
        ctx.fillText(label, sn.x + (sn.x >= cx ? 11 : -11), sn.y);
      });
      stageNodesRef.current = sNodes;

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [dust, filaments]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseX: panTargetRef.current.x,
      baseY: panTargetRef.current.y,
      dist: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // Gentle holographic 3D parallax tilt
    tiltTargetRef.current = {
      x: (mx / Math.max(1, rect.width) - 0.5) * 2,
      y: (my / Math.max(1, rect.height) - 0.5) * 2,
    };

    if (dragRef.current) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      dragRef.current.dist = Math.hypot(dx, dy);
      panTargetRef.current = {
        x: Math.max(-200, Math.min(200, dragRef.current.baseX + dx)),
        y: Math.max(-160, Math.min(160, dragRef.current.baseY + dy)),
      };
      rotRef.current += dx * 0.00025;
      return;
    }

    let best: { star: RecordStar; x: number; y: number } | null = null;
    let bestDist = 14;
    for (const p of projectedRef.current) {
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = { star: p.star, x: p.x, y: p.y };
      }
    }
    setHoveredStar(best);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.dist > 6) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    for (const sn of stageNodesRef.current) {
      if (Math.hypot(mx - sn.x, my - sn.y) < 18) {
        onSelectStage(sn.idx);
        return;
      }
    }

    let best: RecordStar | null = null;
    let bestDist = 16;
    for (const p of projectedRef.current) {
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = p.star;
      }
    }
    onSelectStar(best);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const next = Math.max(0.7, Math.min(1.9, zoomTargetRef.current * Math.exp(-e.deltaY * 0.0011)));
    zoomTargetRef.current = next;
    setZoomDisplay(Math.round(next * 100));
  };

  const resetView = () => {
    panTargetRef.current = { x: 0, y: 0 };
    zoomTargetRef.current = 1;
    setZoomDisplay(100);
    onSelectStar(null);
  };

  const activeMeta = STAGES[activeStage] || STAGES[0];
  const stagePlan = plan?.stages?.[activeStage];
  const stageHitCount = hitsByStage[activeStage]?.size ?? 0;
  const totalPool = stars.length || 624;
  const cumulativeCount = useMemo(() => {
    const out = new Set<string>();
    for (let i = 0; i <= activeStage; i++) hitsByStage[i]?.forEach((k) => out.add(k));
    return out.size;
  }, [hitsByStage, activeStage]);

  const isBlocked = stagePlan?.status === 'blocked';

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full w-full overflow-hidden rounded-sm border border-cyan-500/20 bg-[#03060a]"
    >
      {/* Top-left unobtrusive overlay title */}
      <div className="pointer-events-none absolute left-3 top-2.5 z-10 flex flex-col gap-0.5">
        <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-wider text-cyan-300/80">
          <span>质量记录辐射星图</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-300">{plan?.failure?.failure_uid || 'QC-002'}</span>
          <span aria-hidden="true">·</span>
          <span>{realEdges.length} 条实体连线</span>
        </div>
        <h2 className="font-display text-sm font-semibold tracking-wide text-white sm:text-base">
          {plan?.failure?.name || '正在载入质量星图'}
        </h2>
      </div>

      {/* Top-right sleek canvas controls */}
      <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleFunnel}
          className={`flex items-center gap-1 rounded-xs border px-2 py-1 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            showFunnelCard
              ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-200'
              : 'border-cyan-500/25 bg-[#060c14]/80 text-cyan-200/85 hover:border-cyan-400/50 hover:text-white'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          <span>漏斗闪卡</span>
        </button>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="flex items-center gap-1 rounded-xs border border-cyan-500/25 bg-[#060c14]/80 px-2 py-1 text-[10px] text-cyan-200/85 transition-colors hover:border-cyan-400/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          {autoRotate ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span>{autoRotate ? '暂停' : '旋转'}</span>
        </button>
        <button
          type="button"
          onClick={resetView}
          className="flex items-center justify-center rounded-xs border border-cyan-500/25 bg-[#060c14]/80 p-1 text-cyan-200/85 transition-colors hover:border-cyan-400/50 hover:text-white cursor-pointer"
          aria-label="恢复视角"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex items-center justify-center rounded-xs border border-cyan-500/25 bg-[#060c14]/80 p-1 text-cyan-200/85 transition-colors hover:border-cyan-400/50 hover:text-white cursor-pointer"
            aria-label={isFullscreen ? '退出全屏' : '全屏星图'}
          >
            {isFullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          </button>
        )}
      </div>

      {/* Main 60fps Additive-Blend Holographic Canvas */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-crosshair touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current = null;
          tiltTargetRef.current = { x: 0, y: 0 };
          setHoveredStar(null);
        }}
        onWheel={handleWheel}
        aria-label="质量记录辐射星图，包含真实实体连线与九阶段轨迹，拖动平移，滚轮缩放"
      />

      {/* Optional Funnel Compression Flash Card (unobstructed by default!) */}
      {showFunnelCard && stagePlan && (
        <div
          key={`${plan?.failure?.failure_uid}-${activeStage}`}
          className="animate-flash-in absolute left-1/2 top-1/2 z-20 w-[min(90%,330px)] -translate-x-1/2 -translate-y-1/2 rounded-sm border bg-[#040a11]/92 px-5 py-4 backdrop-blur-md"
          style={{
            borderColor: isBlocked ? 'rgba(244,63,94,0.6)' : 'rgba(74,222,128,0.5)',
            boxShadow: isBlocked
              ? '0 0 50px rgba(244,63,94,0.28)'
              : '0 0 50px rgba(16,185,129,0.28)',
          }}
        >
          <button
            type="button"
            onClick={onDismissFunnel}
            className="absolute right-2 top-2 rounded-xs p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="关闭漏斗闪卡"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="font-mono-tech text-[10px] tracking-wider text-slate-300">
            阶段 0{activeStage + 1} / 09 · {activeMeta.shortLabel}
          </div>
          <div className="mt-1 font-display text-base font-bold text-white">{stagePlan.title}</div>
          <div className="mt-2 flex items-baseline gap-2.5 font-mono-tech">
            <span className="text-2xl font-bold text-slate-300/80">{totalPool.toLocaleString()}</span>
            <span className="text-lg text-cyan-400">→</span>
            <span className={`text-4xl font-bold ${isBlocked ? 'text-rose-400' : 'text-emerald-400 glow-emerald'}`}>
              {stageHitCount.toLocaleString()}
            </span>
          </div>
          <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-300">{stagePlan.summary}</p>
        </div>
      )}

      {/* Hover Star Crosshair Tooltip */}
      {hoveredStar && (
        <div
          className="pointer-events-none absolute z-30 max-w-[230px] rounded-xs border border-cyan-400/50 bg-[#040910]/95 px-2.5 py-1.5 shadow-xl backdrop-blur-sm"
          style={{
            left: Math.min(hoveredStar.x + 14, (containerRef.current?.clientWidth || 500) - 240),
            top: Math.max(8, hoveredStar.y - 46),
          }}
        >
          <div className="flex items-center gap-1.5 font-mono-tech text-[10px]">
            <Crosshair className="h-2.5 w-2.5" style={{ color: hoveredStar.star.color }} />
            <span className="font-semibold text-white">{hoveredStar.star.uid}</span>
            <span className="text-slate-400">· {hoveredStar.star.label}</span>
          </div>
          <div className="mt-0.5 truncate text-[10px] text-slate-300">{hoveredStar.star.summary}</div>
        </div>
      )}

      {/* Quiet bottom status bar */}
      <div className="pointer-events-none absolute bottom-2 left-3 right-3 z-10 flex items-center justify-between font-mono-tech text-[10px] text-slate-300/75">
        <div className="flex items-center gap-3">
          <span>
            0{activeStage + 1} {activeMeta.shortLabel} · 累计命中 <strong className="text-emerald-400">{cumulativeCount}</strong>
          </span>
          {highlightKind && <span className="text-cyan-300">· 已聚焦单类</span>}
        </div>
        <span>拖动平移 · 滚轮缩放 {zoomDisplay}%</span>
      </div>
    </div>
  );
};
