import type {
  KindMeta,
  QualityFailure,
  QualityThreadData,
  RecordStar,
  StageMeta,
  WorkflowPlan,
} from '../types/quality';

export const STAGES: StageMeta[] = [
  { id: 'identity', label: '识别故障与实物', shortLabel: '实物身份', color: '#34d399', angle: -2.4 },
  { id: 'evidence', label: '串联来源与证据', shortLabel: '全链路取证', color: '#38bdf8', angle: -1.75 },
  { id: 'containment', label: '范围追溯与遏制', shortLabel: '范围与遏制', color: '#facc15', angle: -1.05 },
  { id: 'cause', label: '发生原因与流出原因', shortLabel: '根因验证', color: '#fb7185', angle: -0.35 },
  { id: 'action', label: '永久纠正措施', shortLabel: '永久措施', color: '#22d3ee', angle: 0.32 },
  { id: 'documents', label: '受控文件修订', shortLabel: '文件修订', color: '#a78bfa', angle: 0.98 },
  { id: 'execution', label: '变更执行回执', shortLabel: '变更执行', color: '#2dd4bf', angle: 1.65 },
  { id: 'verification', label: '独立效果验证', shortLabel: '效果验证', color: '#60a5fa', angle: 2.3 },
  { id: 'closure', label: '闭环归档认定', shortLabel: '闭环归档', color: '#4ade80', angle: 2.85 },
];

export const KINDS: KindMeta[] = [
  { key: 'parts', label: '曲轴实物', color: '#38bdf8', barColor: '#38bdf8', sectorAngle: 2.8, radiusBias: 0.52 },
  { key: 'engines', label: '发动机', color: '#60a5fa', barColor: '#60a5fa', sectorAngle: 2.45, radiusBias: 0.62 },
  { key: 'installations', label: '装机履历', color: '#818cf8', barColor: '#818cf8', sectorAngle: 2.1, radiusBias: 0.68 },
  { key: 'lots', label: '供货批次', color: '#facc15', barColor: '#facc15', sectorAngle: 0.45, radiusBias: 0.46 },
  { key: 'suppliers', label: '供方', color: '#fbbf24', barColor: '#fbbf24', sectorAngle: 0.12, radiusBias: 0.35 },
  { key: 'sites', label: '工厂', color: '#fb923c', barColor: '#fb923c', sectorAngle: -0.18, radiusBias: 0.42 },
  { key: 'designs', label: '设计版本', color: '#a78bfa', barColor: '#a78bfa', sectorAngle: -2.0, radiusBias: 0.44 },
  { key: 'reports', label: '实验报告', color: '#22d3ee', barColor: '#22d3ee', sectorAngle: -1.4, radiusBias: 0.58 },
  { key: 'measurements', label: '测量记录', color: '#06b6d4', barColor: '#06b6d4', sectorAngle: -1.0, radiusBias: 0.78 },
  { key: 'failures', label: '故障案例', color: '#f43f5e', barColor: '#f43f5e', sectorAngle: -0.52, radiusBias: 0.32 },
  { key: 'causes', label: '根因', color: '#fb7185', barColor: '#fb7185', sectorAngle: -0.35, radiusBias: 0.56 },
  { key: 'evidence', label: '证据声明', color: '#ff8f78', barColor: '#ff8f78', sectorAngle: -0.68, radiusBias: 0.66 },
  { key: 'actions', label: '永久措施', color: '#2dd4bf', barColor: '#2dd4bf', sectorAngle: 0.85, radiusBias: 0.55 },
  { key: 'revisions', label: '受控文件版本', color: '#c084fc', barColor: '#c084fc', sectorAngle: 1.25, radiusBias: 0.5 },
  { key: 'risk_rows', label: 'FMEA 风险行', color: '#a855f7', barColor: '#a855f7', sectorAngle: 1.58, radiusBias: 0.74 },
  { key: 'control_rows', label: '控制计划行', color: '#8b5cf6', barColor: '#8b5cf6', sectorAngle: 1.86, radiusBias: 0.82 },
  { key: 'revision_links', label: '变更映射', color: '#e879f9', barColor: '#e879f9', sectorAngle: 1.05, radiusBias: 0.62 },
  { key: 'verifications', label: '独立验证', color: '#4ade80', barColor: '#4ade80', sectorAngle: 0.65, radiusBias: 0.72 },
];

export const KIND_MAP = Object.fromEntries(KINDS.map((k) => [k.key, k])) as Record<string, KindMeta>;

export function seededRand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function uidOf(record: Record<string, unknown>): string {
  for (const k of Object.keys(record)) {
    if (k.endsWith('_uid') && record[k]) return String(record[k]);
  }
  return '';
}

export function summarizeRecord(kind: string, r: Record<string, unknown>): string {
  switch (kind) {
    case 'parts':
      return `${r.part_serial || r.part_uid} · 批次 ${r.supplier_lot_uid || '缺省'}`;
    case 'engines':
      return `${r.engine_serial || r.engine_uid} · 机型 ${r.product_model || '-'}`;
    case 'installations':
      return `装机 ${r.part_uid || '-'} → ${r.engine_uid || '-'}`;
    case 'lots':
      return `批号 ${r.supplier_lot_no || r.supplier_lot_uid} · 炉号 ${r.heat_no || '-'}`;
    case 'suppliers':
      return `${r.name || r.supplier_uid} · ${r.status || ''}`;
    case 'sites':
      return `${r.name || r.site_uid} · ${r.process_scope || ''}`;
    case 'designs':
      return `版本 ${r.revision || r.design_uid} · 圆角 ${r.fillet_radius_mm ?? '-'}mm`;
    case 'reports':
      return `${r.title || r.report_uid} · ${r.date || ''}`;
    case 'measurements':
      return `${r.metric || '-'} ${r.value ?? '-'}${r.unit || ''} (${r.judgement || '-'})`;
    case 'failures':
      return `${r.name || r.failure_uid} · ${r.status || ''}`;
    case 'causes':
      return `${r.classification || ''} · ${String(r.description || '').slice(0, 46)}`;
    case 'evidence':
      return `${r.verdict || ''} · ${String(r.claim || '').slice(0, 46)}`;
    case 'actions':
      return `${r.name || r.action_uid} · ${r.status || ''}`;
    case 'revisions':
      return `${r.scope || ''} ${r.version || r.revision_uid}`;
    case 'risk_rows':
      return `${r.scope || ''} · ${r.characteristic || ''} (RPN ${r.rpn ?? '-'})`;
    case 'control_rows':
      return `${r.operation || ''} · ${r.characteristic || ''}`;
    case 'revision_links':
      return `${r.before_uid || ''} → ${r.after_uid || ''}`;
    case 'verifications':
      return `${r.result || ''} · 样本 ${r.sample_size ?? '-'}`;
    default:
      return uidOf(r);
  }
}

export function buildRecordStars(data: QualityThreadData): RecordStar[] {
  const rng = seededRand(20260415);
  const stars: RecordStar[] = [];

  for (const meta of KINDS) {
    const arr = (data[meta.key] as Array<Record<string, unknown>> | undefined) || [];
    const total = arr.length;
    arr.forEach((raw, idx) => {
      // Spread densely across a full 360-degree radiant starburst with gentle family clustering
      const clusterSpread = meta.key === 'measurements' || meta.key === 'parts' ? 0.62 : 0.42;
      const t = total > 1 ? idx / (total - 1) - 0.5 : 0;
      const jitterA = (rng() - 0.5) * 0.24;
      const angle = meta.sectorAngle + t * clusterSpread * 2 + jitterA;

      // Golden-spiral radial spacing so rays look organic & full
      const rWave = Math.sqrt((idx + 0.5) / Math.max(1, total));
      const radiusNorm = Math.min(
        0.96,
        Math.max(0.14, 0.16 + rWave * 0.56 + (meta.radiusBias - 0.5) * 0.3 + (rng() - 0.5) * 0.14)
      );

      stars.push({
        key: `${meta.key}:${idx}`,
        kind: meta.key,
        index: idx,
        uid: uidOf(raw) || `${meta.key}-${idx + 1}`,
        label: meta.label,
        summary: summarizeRecord(meta.key, raw),
        color: meta.color,
        angle,
        radiusNorm,
        size: meta.key === 'failures' || meta.key === 'causes' ? 2.6 : 1.15 + rng() * 1.15,
        depth: 0.4 + rng() * 0.8,
        raw,
      });
    });
  }
  return stars;
}

export function hitsForPlan(data: QualityThreadData | null, plan: WorkflowPlan | null): Array<Set<string>> {
  const sets = STAGES.map(() => new Set<string>());
  if (!data || !plan?.failure) return sets;

  const f = plan.failure;
  const fid = f.failure_uid;
  const add = (i: number, kind: string, pred: (r: Record<string, unknown>) => boolean) => {
    const arr = (data[kind] as Array<Record<string, unknown>> | undefined) || [];
    arr.forEach((r, n) => {
      if (pred(r)) sets[i].add(`${kind}:${n}`);
    });
  };
  const blocked = (i: number) => plan.stages?.[i]?.status === 'blocked';

  const identity = new Set(
    [f.part_uid, f.engine_uid, f.supplier_uid, f.site_uid, f.supplier_lot_uid, f.design_uid, fid].filter(Boolean) as string[]
  );
  for (const kind of ['parts', 'engines', 'suppliers', 'sites', 'lots', 'designs', 'failures']) {
    add(0, kind, (r) => identity.has(uidOf(r)));
  }
  add(0, 'installations', (r) => Boolean(f.part_uid) && r.part_uid === f.part_uid);

  const reportIds = new Set(
    (data.reports || []).filter((r) => r.failure_uid === fid).map((r) => r.report_uid)
  );
  add(1, 'reports', (r) => reportIds.has(String(r.report_uid)));
  add(1, 'measurements', (r) => reportIds.has(String(r.report_uid)));
  add(1, 'evidence', (r) => r.failure_uid === fid);

  if (f.supplier_lot_uid) {
    const lotParts = new Set(
      (data.parts || [])
        .filter((p) => p.supplier_lot_uid === f.supplier_lot_uid)
        .map((p) => String(p.part_uid))
    );
    add(2, 'parts', (r) => lotParts.has(String(r.part_uid)));
    add(2, 'installations', (r) => lotParts.has(String(r.part_uid)));
    add(2, 'lots', (r) => r.supplier_lot_uid === f.supplier_lot_uid);
  }

  if (!blocked(3)) {
    add(3, 'causes', (r) => r.failure_uid === fid && Boolean(r.verified));
    add(3, 'evidence', (r) => r.failure_uid === fid);
  }

  const actions = new Set(
    (data.actions || [])
      .filter((a) => a.failure_uid === fid)
      .map((a) => String(a.action_uid))
  );
  if (!blocked(4)) add(4, 'actions', (r) => actions.has(String(r.action_uid)));

  const links = (data.revision_links || []).filter((l) => l.failure_uid === fid);
  const before = new Set(links.map((l) => String(l.before_uid)));
  const after = new Set(links.map((l) => String(l.after_uid)));
  if (!blocked(5)) {
    add(5, 'revision_links', (r) => r.failure_uid === fid);
    add(5, 'revisions', (r) => before.has(String(r.revision_uid)) || after.has(String(r.revision_uid)));
    add(5, 'risk_rows', (r) => after.has(String(r.revision_uid)));
    add(5, 'control_rows', (r) => after.has(String(r.revision_uid)));
  }
  if (!blocked(6) && plan.receipt) {
    add(6, 'revisions', (r) => after.has(String(r.revision_uid)));
  }
  if (!blocked(7)) {
    add(7, 'verifications', (r) => actions.has(String(r.action_uid)));
  }
  if (!blocked(8) && plan.receipt) {
    sets.slice(0, 8).forEach((s) => s.forEach((k) => sets[8].add(k)));
  }
  return sets;
}

export function cumulativeHits(hitsByStage: Array<Set<string>>, upToStage: number): Set<string> {
  const out = new Set<string>();
  const cap = Math.min(upToStage, hitsByStage.length - 1);
  for (let i = 0; i <= cap; i++) {
    hitsByStage[i].forEach((k) => out.add(k));
  }
  return out;
}

export function searchCases(
  query: string,
  data: QualityThreadData,
  workflows: Record<string, WorkflowPlan>
): { exact?: string; candidates: QualityFailure[] } {
  const raw = query.trim();
  if (!raw) return { candidates: [] };
  const upper = raw.toUpperCase();

  // Direct QC ID match
  const idMatch = upper.match(/QC-\d{3}/);
  if (idMatch && workflows[idMatch[0]]) {
    return { exact: idMatch[0], candidates: [] };
  }

  // Exact part_uid / engine_uid / lot match
  const byExactEntity = data.failures.filter(
    (f) =>
      f.failure_uid.toUpperCase() === upper ||
      (f.part_uid && f.part_uid.toUpperCase() === upper) ||
      (f.engine_uid && f.engine_uid.toUpperCase() === upper) ||
      (f.supplier_lot_uid && f.supplier_lot_uid.toUpperCase() === upper)
  );
  if (byExactEntity.length === 1) return { exact: byExactEntity[0].failure_uid, candidates: [] };
  if (byExactEntity.length > 1) return { candidates: byExactEntity };

  // Multi-token fuzzy search (e.g. "曲轴 鲁东精工")
  const tokens = raw.split(/\s+/).filter(Boolean).map((t) => t.toLowerCase());
  const supMap = Object.fromEntries(data.suppliers.map((s) => [s.supplier_uid, s.name]));
  const matched = data.failures.filter((f) => {
    const supName = f.supplier_uid ? supMap[f.supplier_uid] || '' : '身份缺口';
    const hay = `${f.failure_uid} ${f.name} ${f.failure_mode} ${f.classification} ${f.status} ${f.hypothesis} ${supName} ${f.part_uid || ''} ${f.engine_uid || ''}`.toLowerCase();
    return tokens.every((tk) => hay.includes(tk));
  });

  if (matched.length === 1) return { exact: matched[0].failure_uid, candidates: [] };
  if (matched.length > 1) return { candidates: matched };
  // If user enters a partial keyword with no strict AND match, fall back to OR match
  const fallback = data.failures.filter((f) => {
    const supName = f.supplier_uid ? supMap[f.supplier_uid] || '' : '';
    const hay = `${f.failure_uid} ${f.name} ${supName} ${f.failure_mode}`.toLowerCase();
    return tokens.some((tk) => hay.includes(tk));
  });
  return { candidates: fallback };
}

export function getClassificationMeta(cls: string): { label: string; color: string } {
  switch (cls) {
    case 'design':
      return { label: '设计根因', color: '#a78bfa' };
    case 'process':
      return { label: '工艺根因', color: '#fb923c' };
    case 'material':
      return { label: '材料根因', color: '#facc15' };
    case 'identity_gap':
      return { label: '身份缺口', color: '#f43f5e' };
    case 'pending_test':
      return { label: '验证中', color: '#38bdf8' };
    case 'suspected_design':
      return { label: '疑似设计', color: '#c084fc' };
    default:
      return { label: '待确认', color: '#94a3b8' };
  }
}

export function getReportKindLabel(kind: string): string {
  switch (kind) {
    case 'fatigue':
      return '研发疲劳';
    case 'endurance':
      return '发动机耐久';
    case 'teardown':
      return '耐久拆检';
    case 'supplier':
      return '供方分析';
    case 'validation':
      return '独立验证';
    default:
      return kind;
  }
}

export function buildSqlForIntent(intent: string, caseId?: string): string {
  const filter = caseId ? `WHERE f.failure_uid = '${caseId}'` : `WHERE 1=1`;
  switch (intent) {
    case 'suppliers':
      return `SELECT s.supplier_uid, s.name, st.site_uid, COUNT(f.failure_uid) AS cases\nFROM suppliers s\nLEFT JOIN sites st ON st.supplier_uid = s.supplier_uid\nLEFT JOIN failures f ON f.supplier_uid = s.supplier_uid\nGROUP BY s.supplier_uid, st.site_uid\nORDER BY cases DESC;`;
    case 'chain':
      return `SELECT f.failure_uid, p.part_serial, l.heat_no, e.engine_serial, d.revision\nFROM failures f\nLEFT JOIN parts p ON p.part_uid = f.part_uid\nLEFT JOIN lots l ON l.supplier_lot_uid = f.supplier_lot_uid\nLEFT JOIN engines e ON e.engine_uid = f.engine_uid\nLEFT JOIN designs d ON d.design_uid = f.design_uid\n${filter};`;
    case 'control':
      return `SELECT c.revision_uid, c.operation, c.characteristic, c.specification, c.control_method\nFROM control_rows c\nJOIN revision_links rl ON rl.after_uid = c.revision_uid\nJOIN failures f ON f.failure_uid = rl.failure_uid\n${filter};`;
    case 'pfmea':
      return `SELECT r.revision_uid, r.characteristic, r.severity, r.occurrence, r.detection, r.rpn\nFROM risk_rows r\nWHERE r.scope = 'PFMEA'\nORDER BY r.rpn DESC LIMIT 20;`;
    case 'dfmea':
      return `SELECT r.revision_uid, r.characteristic, r.failure_mode, r.severity, r.occurrence, r.detection, r.rpn\nFROM risk_rows r\nWHERE r.scope = 'DFMEA'\nORDER BY r.rpn DESC LIMIT 20;`;
    case 'reports':
      return `SELECT rp.report_uid, rp.failure_uid, rp.kind, rp.version, rp.owner, rp.status\nFROM reports rp\n${caseId ? `WHERE rp.failure_uid = '${caseId}'` : ''}\nORDER BY rp.date DESC;`;
    default:
      return `SELECT f.failure_uid, f.name, f.classification, f.status, f.owner\nFROM failures f\nWHERE f.status NOT LIKE '%已验证%';`;
  }
}

export function parseCsv(text: string): Array<Record<string, string>> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = line.split(',');
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = (vals[i] ?? '').trim();
    });
    return row;
  });
}

export function downloadFile(filename: string, content: string, mime = 'application/json;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
