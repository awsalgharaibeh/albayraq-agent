// Client for the Albayraq quoting agent API (/api/v1/agent/*).

import { ApiError } from '@/src/lib/api';
import type { StoreName, StoreOffer } from '@/src/types';

export type RunStatus = 'needs_input' | 'awaiting_approval' | 'approved' | 'rejected';
export type CheckStatus = 'pass' | 'warn' | 'fail';

export interface AgentItem {
  id: string;
  role: string;
  name: string;
  model: string;
  quantity: number;
  purchase_quantity: number;
  owned: boolean;
  tier: string;
  unit_jod: number;
  line_jod: number;
  offer: StoreOffer | null;
  offers: StoreOffer[];
  price_source: 'live' | 'estimate' | 'owned';
  added_by_agent?: string;
  notes: string;
}

export interface AgentCheck {
  id: string;
  category: string;
  status: CheckStatus;
  refs: string[];
  title_en: string;
  title_ar: string;
  detail_en: string;
  detail_ar: string;
  fix?: { action: string; role: string; to_model?: string; store?: StoreName; saves_jod?: number; auto: boolean };
}

export interface AgentStep {
  step: 'understand' | 'plan' | 'search' | 'check' | 'fix' | 'approval' | 'export' | 'edit';
  title_en: string;
  title_ar: string;
  decided_en: string;
  decided_ar: string;
  based_on: string;
  tool: string | null;
  output: string;
  ms: number;
  at: string;
}

export interface AgentRunView {
  id: string;
  status: RunStatus;
  engine: string;
  request: string;
  messages: Array<{ from: 'owner' | 'agent'; text: string; text_en?: string; at: string }>;
  question_ar: string | null;
  question_en: string | null;
  robot_type: string | null;
  robot_label: string | null;
  robot_name: string;
  budget_jod: number | null;
  items: AgentItem[];
  removed: AgentItem[];
  alternatives: Record<string, Array<{ model: string; name: string; tier: string; catalog_price_jod: number }>>;
  checks: AgentCheck[];
  totals: { parts_jod: number; budget_jod: number; headroom_jod: number; live_priced: number; estimated: number; owned: number };
  wiring: { controller_label: string; logic_v: number; connections: Array<{ from_ref: string; from_pin: string; to_ref: string; to_pin: string; net: string; kind: string; note?: string }>; pin_map: Record<string, string>; notes: string[]; notes_ar: string[] } | null;
  wiring_guide: {
    wires: Array<{ id: number; color: string; color_name_en: string; color_name_ar: string; from_ref: string; from_pin: string; to_ref: string; to_pin: string; net: string; kind: string; note?: string }>;
    steps: Array<{ title_ar: string; title_en: string; wires: number[]; tip_ar: string; tip_en: string }>;
  } | null;
  mechanical: {
    family: string;
    plate: { length_mm: number; width_mm: number; thickness_mm: number };
    ground_clearance_mm: number;
    printed: Array<{ name: string; name_ar: string; volume_cm3: number }>;
    print: { volume_cm3: number; weight_g: number; cost_jod: number; hours: number; material: string; infill_percent: number };
    notes_en: string[];
    notes_ar: string[];
  } | null;
  code: {
    filename: string;
    content: string;
    libraries: string[];
    upload_steps: string[];
    toolchain?: {
      board: { name: string; board_manager_url: string | null; core_install: string | null; fqbn: string | null; steps_en: string[]; steps_ar: string[] };
      libraries: Array<{ name: string; builtin: boolean; manager_name: string | null; url: string; pio: string | null; install: string | null; note_en: string; note_ar: string }>;
      platformio_ini: string | null;
      arduino_cli: string[];
    };
  } | null;
  trace: AgentStep[];
  summary_ar: string;
  summary_en: string;
  approval: { decision: 'approved' | 'rejected'; at: string; note: string } | null;
  exports_unlocked: boolean;
  exports: Array<{ kind: string; url: string }>;
}

export interface ItemEdit {
  id: string;
  quantity?: number;
  remove?: boolean;
  swap_to_model?: string;
  use_store?: StoreName;
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // keep default
    }
    throw new ApiError(detail, res.status);
  }
  return (await res.json()) as T;
}

export const agentApi = {
  start(message: string): Promise<AgentRunView> {
    return call('/api/v1/agent/runs', { method: 'POST', body: JSON.stringify({ message }) });
  },
  get(id: string): Promise<AgentRunView> {
    return call(`/api/v1/agent/runs/${id}`);
  },
  answer(id: string, message: string): Promise<AgentRunView> {
    return call(`/api/v1/agent/runs/${id}/answer`, { method: 'POST', body: JSON.stringify({ message }) });
  },
  edit(id: string, edits: ItemEdit[]): Promise<AgentRunView> {
    return call(`/api/v1/agent/runs/${id}/items`, { method: 'PATCH', body: JSON.stringify({ edits }) });
  },
  approve(id: string, note: string): Promise<AgentRunView> {
    return call(`/api/v1/agent/runs/${id}/approve`, { method: 'POST', body: JSON.stringify({ note }) });
  },
  assembly(id: string): Promise<{ parts: Array<{ name: string; role: string; color: string; printed: boolean; tris: number[] }> }> {
    return call(`/api/v1/agent/runs/${id}/assembly`);
  },
  robotRenderUrl(id: string, version = 0): string {
    return `/api/v1/agent/runs/${id}/preview/robot-render?v=${version}`;
  },
  wiringPreviewUrl(id: string): string {
    return `/api/v1/agent/runs/${id}/preview/wiring-svg`;
  },
  reject(id: string, note: string): Promise<AgentRunView> {
    return call(`/api/v1/agent/runs/${id}/reject`, { method: 'POST', body: JSON.stringify({ note }) });
  },
};
