export type ViewTab = 'cockpit' | 'reports' | 'fmea' | 'query' | 'ontology';

export interface StageMeta {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  angle: number; // radial angle on starburst / radar
}

export interface KindMeta {
  key: string;
  label: string;
  color: string;
  barColor: string;
  sectorAngle: number; // radians 0..2PI
  radiusBias: number;
}

export interface QualityFailure {
  failure_uid: string;
  name: string;
  part_uid: string | null;
  engine_uid: string | null;
  supplier_uid: string | null;
  site_uid: string | null;
  supplier_lot_uid: string | null;
  design_uid: string | null;
  failure_mode: string;
  detected_at: string;
  classification: string;
  status: string;
  hypothesis: string;
  affected_scope: string;
  owner: string;
  supplier_name?: string;
  part_serial?: string | null;
}

export interface QualityReport {
  report_uid: string;
  failure_uid: string;
  kind: 'fatigue' | 'endurance' | 'teardown' | 'supplier' | 'validation' | string;
  title: string;
  version: string;
  owner: string;
  part_uid: string | null;
  engine_uid: string | null;
  design_uid: string | null;
  site_uid: string | null;
  sample_size: number;
  status: string;
  date: string;
  method: string;
  equipment: string;
  calibration: string;
  conditions: string;
  conclusion: string;
  limitations: string;
  raw_files: string[];
  body: string;
  sha256: string;
  source_uri: string;
}

export interface QualityMeasurement {
  measurement_uid: string;
  report_uid: string;
  metric: string;
  value: number;
  unit: string;
  lower: number | null;
  upper: number | null;
  judgement: string;
  sample_no: string;
  method: string;
  repeat: number;
  recorded_at: string;
}

export interface RiskRow {
  risk_uid: string;
  revision_uid: string;
  scope: string;
  owner: string;
  site_uid: string | null;
  design_uid: string | null;
  function?: string;
  characteristic?: string;
  failure_mode?: string;
  effect?: string;
  cause?: string;
  severity?: number;
  occurrence?: number;
  detection?: number;
  rpn?: number;
  action_priority?: string;
  prevention?: string;
  detection_control?: string;
  notes?: string;
  operation?: string;
  specification?: string;
  measurement?: string;
  sample_size?: string;
  frequency?: string;
  control_method?: string;
  reaction_plan?: string;
}

export interface WorkflowDocument {
  document_uid: string;
  scope: 'DFMEA' | 'PFMEA' | 'CP' | string;
  owner: string;
  before_uid: string;
  after_uid: string;
  status: string;
  changes: Array<{ field: string; before: string; after: string }>;
  before: RiskRow[];
  after: RiskRow[];
  reason: string;
  basis: string;
  approval: string;
  case_scoped: boolean;
}

export interface WorkflowStage {
  id: string;
  title: string;
  status: 'complete' | 'blocked' | 'pending' | string;
  summary: string;
  details: string[];
  evidence: string[];
}

export interface WorkflowPlan {
  fictional: boolean;
  mode: string;
  notice: string;
  query: string;
  documents: WorkflowDocument[];
  status: string;
  failure: QualityFailure;
  candidates: QualityFailure[];
  stages: WorkflowStage[];
  closure_eligible: boolean;
  production_closure_status: string;
  sources: Array<{ title: string; url: string }>;
  root_cause: Record<string, unknown> | null;
  action: Record<string, unknown> | null;
  verification_count: number;
  receipt: Record<string, unknown> | null;
}

export interface QualityThreadData {
  version: string;
  fictional: boolean;
  notice: string;
  as_of: string;
  questions: Record<string, unknown>;
  suppliers: Array<{ supplier_uid: string; name: string; status: string; scope: string; contact_role: string }>;
  sites: Array<{ site_uid: string; supplier_uid: string; name: string; process_scope: string }>;
  materials: Array<Record<string, unknown>>;
  designs: Array<Record<string, unknown>>;
  agreements: Array<Record<string, unknown>>;
  lots: Array<Record<string, unknown>>;
  parts: Array<Record<string, unknown>>;
  engines: Array<Record<string, unknown>>;
  installations: Array<Record<string, unknown>>;
  reports: QualityReport[];
  measurements: QualityMeasurement[];
  failures: QualityFailure[];
  causes: Array<Record<string, unknown>>;
  evidence: Array<Record<string, unknown>>;
  actions: Array<Record<string, unknown>>;
  verifications: Array<Record<string, unknown>>;
  revisions: Array<Record<string, unknown>>;
  risk_rows: RiskRow[];
  control_rows: RiskRow[];
  revision_links: Array<Record<string, unknown>>;
  logic: Array<{ title: string; body: string }>;
  [key: string]: unknown;
}

export interface QualityQueryEntry {
  fictional: boolean;
  intent: string;
  question: string;
  answer: string;
  rows: Array<Record<string, unknown>>;
  row_count: number;
}

export type QualityQueriesMap = Record<string, QualityQueryEntry>;

export interface OntologyData {
  id: string;
  name: string;
  version: string;
  created_date: string;
  status: string;
  stages: Array<{ id: string; name: string; description?: string; [key: string]: unknown }>;
  systems: Array<{ id: string; name: string; category?: string; description?: string; [key: string]: unknown }>;
  entities: Array<{
    id: string;
    name: string;
    system?: string;
    stage?: string;
    primary_key?: string;
    description?: string;
    fields?: Array<Record<string, unknown> | string>;
    [key: string]: unknown;
  }>;
  relationships: Array<{
    id?: string;
    from: string;
    to: string;
    type?: string;
    key?: string;
    description?: string;
    [key: string]: unknown;
  }>;
  rules: Array<{ id?: string; title?: string; name?: string; description?: string; severity?: string; [key: string]: unknown }>;
  views: Array<Record<string, unknown>>;
  site_checklist: Array<Record<string, unknown>>;
}

export interface RecordStar {
  key: string; // `${kind}:${index}`
  kind: string;
  index: number;
  uid: string;
  label: string;
  summary: string;
  color: string;
  angle: number;
  radiusNorm: number; // 0.14..0.98
  size: number;
  depth: number;
  raw: Record<string, unknown>;
}
