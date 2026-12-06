/**
 * Authoritative agent/department registry.
 *
 * Previously AGENT_KEYS (AI prompt specs), DEPARTMENT_KEYS (orchestration) and
 * the seeded AgentDefinition rows were three independent lists. They are now
 * projections of this single registry. Existing identities, names and rows
 * remain unchanged; only the source of truth is consolidated.
 */
export const DEPARTMENT_KEYS = [
  'research', 'strategy', 'creative', 'video', 'growth',
  'publishing', 'analytics', 'qa', 'security',
] as const;

export type DepartmentKey = (typeof DEPARTMENT_KEYS)[number];

/** Agent keys with an AI prompt spec. COO is hierarchy-only (no prompt spec). */
export const AGENT_KEYS = ['ceo', ...DEPARTMENT_KEYS] as const;
export type AgentKey = (typeof AGENT_KEYS)[number];

export type HierarchyRole = 'CEO' | 'COO' | 'department' | 'specialist';

export interface AgentRegistryEntry {
  key: string;
  name: string;
  role: HierarchyRole;
  departmentKey: DepartmentKey | null;
  capabilities: readonly string[];
}

const DEPARTMENT_NAMES: Record<DepartmentKey, string> = {
  research: 'Research', strategy: 'Strategy', creative: 'Creative', video: 'Video',
  growth: 'Growth', publishing: 'Publishing', analytics: 'Analytics', qa: 'QA',
  security: 'Security',
};

export const REPORT_AGENTS = {
  finance: {
    key: 'finance', name: 'Financial Agent', role: 'specialist', departmentKey: null,
    capabilities: ['read_affiliate_commissions'],
  },
  'affiliate-monitoring': {
    key: 'affiliate-monitoring', name: 'Affiliate Monitoring Agent', role: 'specialist', departmentKey: null,
    capabilities: ['read_affiliate_links', 'review_affiliate_disclosures'],
  },
} as const satisfies Record<string, AgentRegistryEntry>;

export type ReportAgentKey = keyof typeof REPORT_AGENTS;

export const AGENT_REGISTRY: Readonly<Record<string, AgentRegistryEntry>> = Object.freeze({
  ...REPORT_AGENTS,
  ceo: Object.freeze({
    key: 'ceo', name: 'CEO Orchestrator', role: 'CEO', departmentKey: null,
    capabilities: ['decompose', 'delegate', 'synthesize', 'approve'],
  }),
  coo: Object.freeze({
    key: 'coo', name: 'COO Operations', role: 'COO', departmentKey: null,
    capabilities: ['schedule', 'route', 'monitor', 'retry', 'escalate'],
  }),
  ...Object.fromEntries(DEPARTMENT_KEYS.map((key) => [key, Object.freeze({
    key, name: `${DEPARTMENT_NAMES[key]} Lead`, role: 'department' as const,
    departmentKey: key, capabilities: [] as readonly string[],
  })])),
});

export const HIERARCHY_AGENT_KEYS = Object.freeze(['ceo', 'coo', ...DEPARTMENT_KEYS]);

export function registryEntry(key: string): AgentRegistryEntry | null {
  return AGENT_REGISTRY[key] ?? null;
}

export function seededAgentDefinitions(): AgentRegistryEntry[] {
  return [...HIERARCHY_AGENT_KEYS.map((key) => AGENT_REGISTRY[key]), ...Object.values(REPORT_AGENTS)];
}
