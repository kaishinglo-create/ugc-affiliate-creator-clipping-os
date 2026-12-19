/**
 * Smart-Setup-Routen (Registrierung durch den Parent in src/index.ts).
 *
 * Alle Routen laufen hinter deps.requireAuthWorkspace; Fortschritt wird
 * ausschliesslich workspace-isoliert ueber die injizierte
 * withWorkspaceTransaction auf OperationalPolicy gelesen/geschrieben.
 * Es gibt keine externen Calls, keine Dispatch-/Publish-Side-Effects und
 * keinen STOP-Bypass durch diese Routen.
 */
import { PROVIDER_DEFINITIONS } from '../api-integration-center/catalog.js';
import { stopGateActive } from '../stop-gate.js';
import {
  BUSINESS_AREAS,
  HARDWARE_PROFILES,
  OWNER_DECISIONS,
  PROGRESS_KEY,
  TOOL_CATALOG,
  TOOL_CATEGORIES,
  TOOL_STATUSES,
  buildSetupPlan,
  deriveStatus,
  recommendHardwareProfile,
  sanitizeProgress,
  type ToolCatalogEntry,
  type ToolStatus,
} from './catalog.js';
import { getHardwareProfile, probeTool, probeAllCatalog, type ProbeResult } from './discovery.js';

export const SMART_SETUP_ROUTES: readonly string[] = [
  '/api/smart-setup/tools',
  '/api/smart-setup/tools/:toolId',
  '/api/smart-setup/hardware',
  '/api/smart-setup/owner-decisions',
  '/api/smart-setup/plan',
  '/api/smart-setup/providers',
  '/api/smart-setup/security',
  '/api/smart-setup/progress',
];

export function registerSmartSetupRoutes(
  app: any,
  deps: {
    requireAuthWorkspace: (req: any, reply: any) => Promise<any>;
    withWorkspaceTransaction: (workspaceId: string, fn: (tx: any) => Promise<any>) => Promise<any>;
  },
): void {
  const categoryIds = new Set<string>(TOOL_CATEGORIES.map((category) => category.id));
  const statusIds = new Set<string>(TOOL_STATUSES);
  const businessAreaIds = new Set<string>(BUSINESS_AREAS.map((area) => area.id));
  const catalogIds = new Set<string>(TOOL_CATALOG.map((entry) => entry.id));

  function currentStopActive(): boolean | null {
    try {
      return stopGateActive();
    } catch {
      return null;
    }
  }

  function enrichTool(
    entry: ToolCatalogEntry,
    probes: ReadonlyMap<string, ProbeResult>,
    stopActive: boolean | null,
  ): ToolCatalogEntry & { status: ToolStatus; probe: { installed: boolean | null; version: string | null } } {
    const probeResult = entry.probeId ? probes.get(entry.probeId) ?? null : null;
    const probe = {
      installed: probeResult ? probeResult.installed : null,
      version: probeResult ? probeResult.version : null,
    };
    const status = deriveStatus(
      entry,
      probeResult ? { installed: probeResult.installed, version: probeResult.version } : null,
      { stopActive },
    );
    return { ...entry, status, probe };
  }

  function parseCsvParam(value: unknown): string[] {
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
    }
    if (Array.isArray(value)) return value.flatMap((item) => parseCsvParam(item));
    return [];
  }

  app.get('/api/smart-setup/tools', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx) return;
    const query: any = req.query ?? {};

    let categoryFilter: string | null = null;
    if (query.category !== undefined) {
      if (typeof query.category !== 'string' || !categoryIds.has(query.category.toLowerCase())) {
        return reply.code(400).send({ error: 'INVALID_FILTER' });
      }
      categoryFilter = query.category.toLowerCase();
    }

    let statusFilter: string | null = null;
    if (query.status !== undefined) {
      if (typeof query.status !== 'string' || !statusIds.has(query.status.toUpperCase())) {
        return reply.code(400).send({ error: 'INVALID_FILTER' });
      }
      statusFilter = query.status.toUpperCase();
    }

    let searchFilter = '';
    if (query.search !== undefined) {
      if (typeof query.search !== 'string') {
        return reply.code(400).send({ error: 'INVALID_FILTER' });
      }
      searchFilter = query.search.trim().toLowerCase();
    }

    const stopActive = currentStopActive();
    const probes = await probeAllCatalog(TOOL_CATALOG);
    let tools = TOOL_CATALOG.map((entry) => enrichTool(entry, probes, stopActive));
    if (categoryFilter !== null) {
      tools = tools.filter((tool) => tool.category.toLowerCase() === categoryFilter);
    }
    if (statusFilter !== null) {
      tools = tools.filter((tool) => tool.status === statusFilter);
    }
    if (searchFilter.length > 0) {
      tools = tools.filter(
        (tool) =>
          tool.id.toLowerCase().includes(searchFilter) ||
          tool.name.toLowerCase().includes(searchFilter) ||
          tool.description.toLowerCase().includes(searchFilter) ||
          tool.category.toLowerCase().includes(searchFilter),
      );
    }

    const byStatus: Record<string, number> = {};
    for (const tool of tools) {
      byStatus[tool.status] = (byStatus[tool.status] ?? 0) + 1;
    }

    return {
      generatedAt: new Date().toISOString(),
      stopActive,
      counts: { total: tools.length, byStatus },
      tools,
    };
  });

  app.get('/api/smart-setup/tools/:toolId', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx) return;
    const toolId = typeof req.params?.toolId === 'string' ? req.params.toolId : '';
    const entry = TOOL_CATALOG.find((candidate) => candidate.id === toolId);
    if (!entry) {
      return reply.code(404).send({ error: 'TOOL_NOT_FOUND' });
    }
    const stopActive = currentStopActive();
    const probes = new Map<string, ProbeResult>();
    if (entry.probeId) {
      probes.set(entry.probeId, await probeTool(entry.probeId));
    }
    return enrichTool(entry, probes, stopActive);
  });

  app.get('/api/smart-setup/hardware', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx) return;
    const hardware = getHardwareProfile();
    return {
      hardware,
      recommendedProfileId: recommendHardwareProfile(hardware),
      profiles: HARDWARE_PROFILES,
    };
  });

  app.get('/api/smart-setup/owner-decisions', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx) return;
    return { decisions: OWNER_DECISIONS };
  });

  app.get('/api/smart-setup/plan', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx) return;
    const query: any = req.query ?? {};
    const ignored: string[] = [];
    const seenIgnored = new Set<string>();
    const rememberIgnored = (value: string): void => {
      if (!seenIgnored.has(value)) {
        seenIgnored.add(value);
        ignored.push(value);
      }
    };

    const businessAreas: string[] = [];
    for (const area of parseCsvParam(query.areas)) {
      if (businessAreaIds.has(area)) {
        if (!businessAreas.includes(area)) businessAreas.push(area);
      } else {
        rememberIgnored(area);
      }
    }

    const selectedToolIds: string[] = [];
    for (const toolId of parseCsvParam(query.tools)) {
      if (catalogIds.has(toolId)) {
        if (!selectedToolIds.includes(toolId)) selectedToolIds.push(toolId);
      } else {
        rememberIgnored(toolId);
      }
    }

    const plan = buildSetupPlan({ businessAreas, selectedToolIds });
    return { ...plan, ignored };
  });

  app.get('/api/smart-setup/providers', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx) return;
    // Nur sichere Anzeige-Felder; KEINE envKeys, Credentials oder Tokens.
    return {
      providers: PROVIDER_DEFINITIONS.map((def: any) => ({
        key: def.key,
        name: def.name,
        category: def.category,
        description: def.description,
        portalUrl: def.portalUrl,
        docsUrl: def.docsUrl,
        authType: def.authType,
        freeTier: def.freeTier,
        liveAdapter: def.liveAdapter,
        oauth: def.oauth
          ? {
              authorizeUrl: def.oauth.authorizeUrl,
              defaultRedirectPath: def.oauth.defaultRedirectPath,
              scopes: [...(def.oauth.scopes ?? [])],
              pkce: def.oauth.pkce,
            }
          : null,
      })),
    };
  });

  app.get('/api/smart-setup/security', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx) return;
    return {
      stopActive: currentStopActive(),
      freeOnlyNote: 'Unbekannte Kosten blockieren (OD-005).',
      statusModel: [...TOOL_STATUSES],
    };
  });

  app.get('/api/smart-setup/progress', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx) return;
    const row = await deps.withWorkspaceTransaction(ctx.workspaceId, (tx: any) =>
      tx.operationalPolicy.findUnique({
        where: { workspaceId_key: { workspaceId: ctx.workspaceId, key: PROGRESS_KEY } },
      }),
    );
    return { progress: row?.value ?? null };
  });

  app.put(
    '/api/smart-setup/progress',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req: any, reply: any) => {
      const ctx = await deps.requireAuthWorkspace(req, reply);
      if (!ctx) return;

      let sanitized: ReturnType<typeof sanitizeProgress>;
      try {
        sanitized = sanitizeProgress(req.body);
      } catch (err: any) {
        const raw =
          typeof err?.code === 'string'
            ? err.code
            : typeof err?.message === 'string'
              ? err.message
              : 'INVALID_PROGRESS';
        const code =
          raw === 'SECRET_FIELD_REJECTED' || raw === 'UNKNOWN_FIELD_REJECTED' || raw === 'INVALID_PROGRESS'
            ? raw
            : 'INVALID_PROGRESS';
        return reply.code(400).send({ error: code });
      }

      // Reine Konfigurationsentwurf-Persistenz, kein Dispatch/Side-Effect:
      // Dieser Write speichert nur den validierten Fortschritts-Entwurf des
      // Workspaces; er löst weder STOP-Pruefungen noch externe Calls aus und
      // umgeht keine Freigabe-Gates.
      const value = { ...sanitized, version: 2, savedAt: new Date().toISOString() };
      await deps.withWorkspaceTransaction(ctx.workspaceId, (tx: any) =>
        tx.operationalPolicy.upsert({
          where: { workspaceId_key: { workspaceId: ctx.workspaceId, key: PROGRESS_KEY } },
          create: { workspaceId: ctx.workspaceId, key: PROGRESS_KEY, value },
          update: { value },
        }),
      );
      return { progress: value };
    },
  );
}
