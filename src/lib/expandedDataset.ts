import { KINDS, seededRand, summarizeRecord, uidOf } from './qualityEngine';
import type { QualityThreadData, RecordStar } from '../types/quality';

export interface Star3DNode extends RecordStar {
  x3: number;
  y3: number;
  z3: number;
  shell: number; // 0..3 concentric layer
  isCore: boolean;
  stageAffinity: number; // 0..8
}

export interface ExtendedCategoryStat {
  key: string;
  label: string;
  color: string;
  total: number;
}

export const TARGET_TOTAL_STARS = 1508;

export const EXTENDED_KINDS: ExtendedCategoryStat[] = [
  ...KINDS.map((k) => ({ key: k.key, label: k.label, color: k.barColor, total: 0 })),
  { key: 'spc_samples', label: 'SPC 过程采样', color: '#22d3ee', total: 0 },
  { key: 'sensor_logs', label: '设备传感器日志', color: '#facc15', total: 0 },
  { key: 'ndt_scans', label: '无损探伤记录', color: '#38bdf8', total: 0 },
  { key: 'calibrations', label: '计量校准档案', color: '#a78bfa', total: 0 },
];

const SUPPLIER_CODES = ['SUP-A', 'SUP-B', 'SUP-C', 'SUP-D'];
const METRIC_SAMPLES = [
  { name: '滚压压力', unit: 'MPa', base: 89, spread: 14 },
  { name: '圆角半径', unit: 'mm', base: 3.01, spread: 0.14 },
  { name: '残余压应力', unit: 'MPa', base: -440, spread: 180 },
  { name: '主轴颈硬度', unit: 'HRC', base: 56.5, spread: 3.2 },
  { name: '磁粉指示长度', unit: 'mm', base: 0.4, spread: 0.9 },
  { name: '夹杂物尺寸', unit: 'μm', base: 19, spread: 16 },
  { name: '同轴度偏差', unit: 'mm', base: 0.018, spread: 0.012 },
];

const STAGE_BY_KIND: Record<string, number> = {
  parts: 0,
  engines: 0,
  installations: 0,
  suppliers: 0,
  sites: 0,
  designs: 0,
  lots: 2,
  failures: 0,
  reports: 1,
  measurements: 1,
  evidence: 3,
  causes: 3,
  actions: 4,
  revisions: 5,
  risk_rows: 5,
  control_rows: 5,
  revision_links: 5,
  verifications: 7,
  spc_samples: 2,
  sensor_logs: 3,
  ndt_scans: 1,
  calibrations: 6,
};

// Build Fibonacci sphere coordinates with lush radial layering matching the video's volumetric 3D sphere
function fibSphereDir(i: number, n: number): [number, number, number] {
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const y = 1 - (i / Math.max(1, n - 1)) * 2;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = goldenAngle * i;
  return [Math.cos(theta) * r, y, Math.sin(theta) * r];
}

export function buildStar3DUniverse(data: QualityThreadData): {
  nodes: Star3DNode[];
  edges: Array<{ a: number; b: number; stageIdx: number; isCoreEdge: boolean }>;
  stageCentroids: Array<{ x: number; y: number; z: number }>;
  categoryTotals: Record<string, number>;
} {
  const rng = seededRand(20261225);
  const nodes: Star3DNode[] = [];
  const categoryTotals: Record<string, number> = {};

  // 1) All 624 REAL records from quality-thread/data.json
  const coreRaw: Array<{ kind: string; index: number; raw: Record<string, unknown>; color: string; label: string }> = [];
  for (const meta of KINDS) {
    const arr = (data[meta.key] as Array<Record<string, unknown>> | undefined) || [];
    categoryTotals[meta.key] = arr.length;
    arr.forEach((raw, index) => {
      coreRaw.push({ kind: meta.key, index, raw, color: meta.color, label: meta.label });
    });
  }

  // 2) Generate richly-detailed supplementary records up to EXACTLY 1,508 total 3D stars
  const needed = Math.max(0, TARGET_TOTAL_STARS - coreRaw.length);
  const extSpecs = [
    { key: 'spc_samples', label: 'SPC 过程采样', color: '#22d3ee', count: Math.round(needed * 0.34) },
    { key: 'sensor_logs', label: '设备传感器日志', color: '#facc15', count: Math.round(needed * 0.30) },
    { key: 'ndt_scans', label: '无损探伤记录', color: '#38bdf8', count: Math.round(needed * 0.22) },
    { key: 'calibrations', label: '计量校准档案', color: '#a78bfa', count: 0 },
  ];
  const assigned = extSpecs.slice(0, 3).reduce((acc, s) => acc + s.count, 0);
  extSpecs[3].count = Math.max(0, needed - assigned);

  const allItems: Array<{
    key: string;
    kind: string;
    index: number;
    uid: string;
    label: string;
    summary: string;
    color: string;
    raw: Record<string, unknown>;
    isCore: boolean;
  }> = [];

  coreRaw.forEach((c) => {
    allItems.push({
      key: `${c.kind}:${c.index}`,
      kind: c.kind,
      index: c.index,
      uid: uidOf(c.raw) || `${c.kind}-${c.index + 1}`,
      label: c.label,
      summary: summarizeRecord(c.kind, c.raw),
      color: c.color,
      raw: c.raw,
      isCore: true,
    });
  });

  extSpecs.forEach((spec) => {
    categoryTotals[spec.key] = spec.count;
    for (let i = 0; i < spec.count; i++) {
      const sup = SUPPLIER_CODES[i % SUPPLIER_CODES.length];
      const metric = METRIC_SAMPLES[(i * 3 + spec.key.length) % METRIC_SAMPLES.length];
      const val = Number((metric.base + (rng() - 0.5) * metric.spread).toFixed(2));
      const pad = String(i + 1).padStart(3, '0');
      const prefix =
        spec.key === 'spc_samples'
          ? 'SPC'
          : spec.key === 'sensor_logs'
          ? 'SEN'
          : spec.key === 'ndt_scans'
          ? 'NDT'
          : 'CAL';
      const uid = `${prefix}-${sup}-${pad}`;
      const lotIdx = (i % 20) + 1;
      const lotUid = `LOT-${sup}-${String(Math.ceil(lotIdx / 5)).padStart(2, '0')}`;
      const summary =
        spec.key === 'spc_samples'
          ? `${metric.name} ${val} ${metric.unit} · 批次 ${lotUid}`
          : spec.key === 'sensor_logs'
          ? `${sup} 滚压通道采集 ${val} ${metric.unit} · 漂移监测`
          : spec.key === 'ndt_scans'
          ? `超声/磁粉扫查 · ${metric.name} ${val} ${metric.unit}`
          : `传感器互校台账 · 有效期 2026-12-31`;

      allItems.push({
        key: `${spec.key}:${i}`,
        kind: spec.key,
        index: i,
        uid,
        label: spec.label,
        summary,
        color: spec.color,
        raw: {
          uid,
          supplier_uid: sup,
          lot_uid: lotUid,
          metric: metric.name,
          value: val,
          unit: metric.unit,
          channel: `CH-${(i % 8) + 1}`,
          status: Math.abs(rng()) > 0.14 ? '正常采集' : '波动预警',
        },
        isCore: false,
      });
    }
  });

  // 3) Arrange ALL 1,508 records into a breathtaking 3D Fibonacci Starburst Sphere
  //    Group by stageAffinity angle bands so left-to-galaxy tether lines hit crisp luminous 3D clusters!
  const total = allItems.length;
  allItems.forEach((item, i) => {
    const stageAffinity = STAGE_BY_KIND[item.kind] ?? (i % 9);
    const [fx, fy, fz] = fibSphereDir(i, total);

    // Subtle organic angular grouping so related entity clusters shine together on one hemisphere
    const biasAngle = (stageAffinity / 9) * Math.PI * 2 - Math.PI / 2;
    const bx = Math.cos(biasAngle);
    const bz = Math.sin(biasAngle);
    const blend = item.isCore ? 0.34 : 0.14;
    let dx = fx * (1 - blend) + bx * blend;
    let dy = fy * (1 - blend * 0.65) + (stageAffinity - 4) * 0.04;
    let dz = fz * (1 - blend) + bz * blend;
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len;
    dy /= len;
    dz /= len;

    // 4 volumetric concentric starburst shells (inner bright core → outer airy tips)
    const shell = item.kind === 'failures' || item.kind === 'causes' ? 0 : i % 4;
    const baseR =
      item.kind === 'failures'
        ? 4.6 + rng() * 1.4
        : item.kind === 'causes' || item.kind === 'suppliers'
        ? 6.2 + rng() * 2.0
        : item.isCore
        ? 7.8 + shell * 2.1 + rng() * 1.8
        : 6.5 + rng() * 10.6;

    nodes.push({
      ...item,
      angle: Math.atan2(dz, dx),
      radiusNorm: Math.min(1, baseR / 17.5),
      size: item.kind === 'failures' ? 3.8 : item.isCore ? 2.15 + rng() * 1.15 : 1.05 + rng() * 0.9,
      depth: (dz + 1) * 0.5,
      x3: dx * baseR,
      y3: dy * baseR,
      z3: dz * baseR,
      shell,
      stageAffinity,
    });
  });

  // Compute 3D centroids for each of the 9 stages (for silky tether lines!)
  const stageCentroids = Array.from({ length: 9 }, (_, sIdx) => {
    const members = nodes.filter((n) => n.isCore && n.stageAffinity === sIdx);
    if (members.length === 0) {
      const a = (sIdx / 9) * Math.PI * 2 - Math.PI / 2;
      return { x: Math.cos(a) * 11.5, y: (sIdx - 4) * 1.2, z: Math.sin(a) * 11.5 };
    }
    let sx = 0, sy = 0, sz = 0;
    members.forEach((m) => {
      sx += m.x3;
      sy += m.y3;
      sz += m.z3;
    });
    const inv = 1 / members.length;
    // Push centroid slightly outward so tether anchor lands cleanly on outer illuminated rim
    const cx = sx * inv;
    const cy = sy * inv;
    const cz = sz * inv;
    const d = Math.hypot(cx, cy, cz) || 1;
    const targetR = 11.8;
    return { x: (cx / d) * targetR, y: (cy / d) * targetR, z: (cz / d) * targetR };
  });

  // 4) Real entity-to-entity 3D edges
  const uidToIdx = new Map<string, number>();
  nodes.forEach((n, idx) => {
    if (n.uid) uidToIdx.set(n.uid, idx);
  });

  const edges: Array<{ a: number; b: number; stageIdx: number; isCoreEdge: boolean }> = [];
  const push = (u1: unknown, u2: unknown, stageIdx: number, isCoreEdge = true) => {
    if (!u1 || !u2) return;
    const a = uidToIdx.get(String(u1));
    const b = uidToIdx.get(String(u2));
    if (a !== undefined && b !== undefined && a !== b) {
      edges.push({ a, b, stageIdx, isCoreEdge });
    }
  };

  data.failures.forEach((f) => {
    push(f.failure_uid, f.part_uid, 0);
    push(f.failure_uid, f.engine_uid, 0);
    push(f.failure_uid, f.supplier_uid, 0);
    push(f.failure_uid, f.supplier_lot_uid, 2);
    push(f.failure_uid, f.design_uid, 0);
  });
  data.parts.forEach((p, idx) => {
    if (idx % 2 === 0) push(p.part_uid, p.supplier_lot_uid, 2);
  });
  data.installations.forEach((inst, idx) => {
    if (idx % 2 === 0) push(inst.part_uid, inst.engine_uid, 0);
  });
  data.reports.forEach((r) => {
    push(r.failure_uid, r.report_uid, 1);
    push(r.report_uid, r.part_uid, 1);
  });
  data.measurements.forEach((m, idx) => {
    if (idx % 3 === 0) push(m.report_uid, m.measurement_uid, 1);
  });
  data.evidence.forEach((ev) => {
    push(ev.failure_uid, ev.evidence_uid, 3);
    push(ev.report_uid, ev.evidence_uid, 1);
    push(ev.root_cause_uid, ev.evidence_uid, 3);
  });
  data.causes.forEach((c) => push(c.failure_uid, c.root_cause_uid, 3));
  data.actions.forEach((a) => {
    push(a.failure_uid, a.action_uid, 4);
    push(a.root_cause_uid, a.action_uid, 4);
  });
  data.revision_links.forEach((l) => {
    push(l.failure_uid, l.link_uid, 5);
    push(l.link_uid, l.before_uid, 5);
    push(l.link_uid, l.after_uid, 5);
  });
  data.verifications.forEach((v) => {
    push(v.action_uid, v.verification_uid, 7);
    push(v.report_uid, v.verification_uid, 7);
  });

  // Add subtle cross-shell structural rays for supplementary nodes linked to their suppliers
  nodes.forEach((n, idx) => {
    if (!n.isCore && idx % 5 === 0) {
      const supUid = n.raw.supplier_uid;
      if (supUid) push(n.uid, supUid, n.stageAffinity, false);
    }
  });

  return { nodes, edges, stageCentroids, categoryTotals };
}
