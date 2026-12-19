/**
 * KDP (Amazon KDP) Department - Foundation routes.
 *
 * LOCAL_ONLY / FREE_ONLY / STOP_ACTIVE / FAIL_CLOSED.
 * - Workspace-authenticated via deps.requireAuthWorkspace.
 * - Workspace-isolated state via deps.withWorkspaceTransaction.
 * - No external KDP/Amazon calls, no publishing side effects, no payments.
 * - STOP gate blocks mutating side-effect-like actions (export/publish-prep jobs).
 *
 * Foundation storage uses OperationalPolicy JSON key (no migration required).
 * Target relational model is documented in prisma schema/migration draft.
 */
import { randomUUID } from 'node:crypto';
import { stopGateActive } from '../stop-gate.js';

export const KDP_ROUTES: readonly string[] = [
  '/api/kdp/overview',
  '/api/kdp/projects',
  '/api/kdp/projects/:id',
  '/api/kdp/projects/:id/chapters',
  '/api/kdp/projects/:id/exports',
  '/api/kdp/projects/:id/compliance-check',
  '/api/kdp/projects/:id/owner-approval',
  '/api/kdp/royalties',
  '/api/kdp/royalties/import',
];

const STATE_KEY = 'kdp_department_foundation_v1';

type KdpProjectStatus = 'DRAFT' | 'RESEARCH' | 'WRITING' | 'REVIEW' | 'EXPORT_READY' | 'APPROVED' | 'BLOCKED';
type KdpProductType = 'EBOOK' | 'PAPERBACK' | 'HARDCOVER' | 'COLORING_BOOK' | 'PUZZLE_BOOK' | 'WORKBOOK' | 'NONFICTION' | 'JOURNAL';

type KdpChapter = { id: string; title: string; order: number; status: 'DRAFT' | 'READY'; wordCount: number | null; updatedAt: string };
type KdpCompliance = { id: string; kind: string; status: 'PENDING' | 'PASS' | 'FAIL' | 'NOT_APPLICABLE'; notes: string; checkedAt: string };
type KdpApproval = { id: string; decision: 'PENDING' | 'APPROVED' | 'REJECTED'; ownerNote: string; decidedAt: string | null };
type KdpExport = { id: string; format: 'PDF' | 'EPUB'; status: 'PREPARED' | 'BLOCKED' | 'NOT_IMPLEMENTED'; localPath: string | null; sha256: string | null; createdAt: string; note: string };

type KdpProject = {
  id: string;
  workspaceId: string;
  title: string;
  subtitle: string;
  language: string;
  productType: KdpProductType;
  status: KdpProjectStatus;
  keywords: string[];
  niche: string;
  manuscript: { status: 'NOT_STARTED' | 'DRAFT' | 'READY'; wordCount: number | null; updatedAt: string | null };
  chapters: KdpChapter[];
  cover: { status: 'NOT_STARTED' | 'DRAFT' | 'READY'; assetRef: string | null; notes: string };
  layout: { status: 'NOT_STARTED' | 'DRAFT' | 'READY'; trimSize: string | null; notes: string };
  metadata: { author: string; description: string; categories: string[]; isbn: string | null; aiContentDeclared: boolean | null };
  compliance: KdpCompliance[];
  approvals: KdpApproval[];
  exports: KdpExport[];
  createdAt: string;
  updatedAt: string;
};

type KdpState = {
  version: 1;
  projects: KdpProject[];
  royalties: Array<{ id: string; projectId: string | null; period: string; market: string; currency: string; amountCents: number; source: 'MANUAL_IMPORT' | 'FIXTURE'; createdAt: string }>;
};

const PRODUCT_TYPES: readonly KdpProductType[] = ['EBOOK','PAPERBACK','HARDCOVER','COLORING_BOOK','PUZZLE_BOOK','WORKBOOK','NONFICTION','JOURNAL'];
const PROJECT_STATUSES: readonly KdpProjectStatus[] = ['DRAFT','RESEARCH','WRITING','REVIEW','EXPORT_READY','APPROVED','BLOCKED'];

function nowIso() { return new Date().toISOString(); }
function emptyState(): KdpState { return { version: 1, projects: [], royalties: [] }; }

function asObj(v: unknown): Record<string, unknown> { return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}; }
function asStr(v: unknown, max = 500): string { return typeof v === 'string' ? v.trim().slice(0, max) : ''; }
function asStrArray(v: unknown, maxItems = 20, maxLen = 80): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => asStr(x, maxLen)).filter(Boolean).slice(0, maxItems);
}
function asIntOrNull(v: unknown, min = 0, max = 10_000_000): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n)) return null;
  const i = Math.trunc(n);
  if (i < min || i > max) return null;
  return i;
}

function sanitizeState(raw: unknown): KdpState {
  const o = asObj(raw);
  const projects = Array.isArray(o.projects) ? o.projects.map(sanitizeProject).filter(Boolean) as KdpProject[] : [];
  const royalties = Array.isArray(o.royalties) ? o.royalties.map(sanitizeRoyalty).filter(Boolean) as KdpState['royalties'] : [];
  return { version: 1, projects, royalties };
}

function sanitizeRoyalty(raw: unknown): KdpState['royalties'][number] | null {
  const o = asObj(raw);
  const id = asStr(o.id, 100); if (!id) return null;
  const amountCents = asIntOrNull(o.amountCents, -1_000_000_000, 1_000_000_000);
  if (amountCents === null) return null;
  return { id, projectId: asStr(o.projectId, 100) || null, period: asStr(o.period, 40) || 'UNKNOWN', market: asStr(o.market, 40) || 'UNKNOWN', currency: asStr(o.currency, 10) || 'EUR', amountCents, source: o.source === 'FIXTURE' ? 'FIXTURE' : 'MANUAL_IMPORT', createdAt: asStr(o.createdAt, 40) || nowIso() };
}

function sanitizeProject(raw: unknown): KdpProject | null {
  const o = asObj(raw);
  const id = asStr(o.id, 100);
  const workspaceId = asStr(o.workspaceId, 100);
  const title = asStr(o.title, 200);
  if (!id || !workspaceId || !title) return null;
  const productType = PRODUCT_TYPES.includes(o.productType as KdpProductType) ? (o.productType as KdpProductType) : 'EBOOK';
  const status = PROJECT_STATUSES.includes(o.status as KdpProjectStatus) ? (o.status as KdpProjectStatus) : 'DRAFT';
  const manuscript = asObj(o.manuscript);
  const cover = asObj(o.cover);
  const layout = asObj(o.layout);
  const metadata = asObj(o.metadata);
  return {
    id, workspaceId, title,
    subtitle: asStr(o.subtitle, 300),
    language: asStr(o.language, 20) || 'de',
    productType, status,
    keywords: asStrArray(o.keywords),
    niche: asStr(o.niche, 120),
    manuscript: { status: (['NOT_STARTED','DRAFT','READY'] as const).includes(manuscript.status as any) ? manuscript.status as any : 'NOT_STARTED', wordCount: asIntOrNull(manuscript.wordCount, 0, 5_000_000), updatedAt: asStr(manuscript.updatedAt, 40) || null },
    chapters: Array.isArray(o.chapters) ? o.chapters.map((c) => { const co = asObj(c); const cid = asStr(co.id,100); const t = asStr(co.title,200); if (!cid || !t) return null; return { id: cid, title: t, order: asIntOrNull(co.order,0,100000) ?? 0, status: co.status === 'READY' ? 'READY' as const : 'DRAFT' as const, wordCount: asIntOrNull(co.wordCount,0,5_000_000), updatedAt: asStr(co.updatedAt,40) || nowIso() }; }).filter(Boolean) as KdpChapter[] : [],
    cover: { status: (['NOT_STARTED','DRAFT','READY'] as const).includes(cover.status as any) ? cover.status as any : 'NOT_STARTED', assetRef: asStr(cover.assetRef,500) || null, notes: asStr(cover.notes,500) },
    layout: { status: (['NOT_STARTED','DRAFT','READY'] as const).includes(layout.status as any) ? layout.status as any : 'NOT_STARTED', trimSize: asStr(layout.trimSize,50) || null, notes: asStr(layout.notes,500) },
    metadata: { author: asStr(metadata.author,200), description: asStr(metadata.description,4000), categories: asStrArray(metadata.categories,10,120), isbn: asStr(metadata.isbn,40) || null, aiContentDeclared: typeof metadata.aiContentDeclared === 'boolean' ? metadata.aiContentDeclared : null },
    compliance: Array.isArray(o.compliance) ? o.compliance.map((c) => { const co=asObj(c); const id=asStr(co.id,100); if(!id) return null; return { id, kind: asStr(co.kind,80) || 'GENERAL', status: (['PENDING','PASS','FAIL','NOT_APPLICABLE'] as const).includes(co.status as any) ? co.status as any : 'PENDING', notes: asStr(co.notes,1000), checkedAt: asStr(co.checkedAt,40) || nowIso() }; }).filter(Boolean) as KdpCompliance[] : [],
    approvals: Array.isArray(o.approvals) ? o.approvals.map((a) => { const ao=asObj(a); const id=asStr(ao.id,100); if(!id) return null; return { id, decision: (['PENDING','APPROVED','REJECTED'] as const).includes(ao.decision as any) ? ao.decision as any : 'PENDING', ownerNote: asStr(ao.ownerNote,1000), decidedAt: asStr(ao.decidedAt,40) || null }; }).filter(Boolean) as KdpApproval[] : [],
    exports: Array.isArray(o.exports) ? o.exports.map((e) => { const eo=asObj(e); const id=asStr(eo.id,100); if(!id) return null; return { id, format: eo.format === 'EPUB' ? 'EPUB' as const : 'PDF' as const, status: (['PREPARED','BLOCKED','NOT_IMPLEMENTED'] as const).includes(eo.status as any) ? eo.status as any : 'NOT_IMPLEMENTED', localPath: asStr(eo.localPath,500) || null, sha256: asStr(eo.sha256,128) || null, createdAt: asStr(eo.createdAt,40) || nowIso(), note: asStr(eo.note,500) }; }).filter(Boolean) as KdpExport[] : [],
    createdAt: asStr(o.createdAt,40) || nowIso(),
    updatedAt: asStr(o.updatedAt,40) || nowIso(),
  };
}

async function readState(tx: any, workspaceId: string): Promise<KdpState> {
  let row: any;
  try {
    row = await tx.operationalPolicy.findUnique({ where: { workspaceId_key: { workspaceId, key: STATE_KEY } } });
  } catch (e) {
    throw err('KDP state read failed', 503, 'KDP_STATE_READ_FAILED');
  }
  return sanitizeState(row?.value ?? null);
}

async function writeState(tx: any, workspaceId: string, state: KdpState): Promise<void> {
  await tx.operationalPolicy.upsert({
    where: { workspaceId_key: { workspaceId, key: STATE_KEY } },
    create: { id: randomUUID(), workspaceId, key: STATE_KEY, value: state as any, status: 'ACTIVE' },
    update: { value: state as any, status: 'ACTIVE' },
  });
}

function err(message: string, statusCode = 400, code = 'KDP_INVALID') { return Object.assign(new Error(message), { statusCode, code }); }
function currentStop() { try { return stopGateActive(); } catch { return null; } }

function requireRole(req: any, reply: any, roles: readonly string[]): boolean {
  const role = String(req?.auth?.role || req?.workspaceRole || '').toUpperCase();
  if (roles.includes(role)) return true;
  reply.code(403).send({ error: 'INSUFFICIENT_ROLE' });
  return false;
}
const READ_ROLES = ['OWNER','ADMIN','MEMBER','VIEWER'] as const;
const WRITE_ROLES = ['OWNER','ADMIN'] as const;

export function registerKdpRoutes(app: any, deps: {
  requireAuthWorkspace: (req: any, reply: any) => Promise<any>;
  withWorkspaceTransaction: (workspaceId: string, fn: (tx: any) => Promise<any>) => Promise<any>;
}): void {
  app.get('/api/kdp/overview', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, READ_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const state = await readState(tx, workspaceId);
      const byStatus: Record<string, number> = {};
      for (const p of state.projects) byStatus[p.status] = (byStatus[p.status] || 0) + 1;
      return { ok: true, workspaceId, department: 'KDP', mode: 'LOCAL_ONLY_FOUNDATION', stopActive: currentStop(), counts: { projects: state.projects.length, royalties: state.royalties.length }, projectsByStatus: byStatus, capabilities: { projectCrud: 'IMPLEMENTED_FOUNDATION', manuscriptChapters: 'IMPLEMENTED_FOUNDATION', exportPreparation: 'IMPLEMENTED_LOCAL_PREP_ONLY', pdfEpubGeneration: 'BLOCKED_NO_LOCAL_RUNTIME_VERIFIED', complianceChecklist: 'IMPLEMENTED_FOUNDATION', ownerApproval: 'IMPLEMENTED_FOUNDATION', royaltyImport: 'IMPLEMENTED_MANUAL_LOCAL', amazonPublishing: 'NOT_IMPLEMENTED_BLOCKED_BY_POLICY' }, truth: { revenue: 'UNBEKANNT', listings: 'UNBEKANNT', externalConnection: 'NICHT_VERBUNDEN' } };
    });
  });

  app.get('/api/kdp/projects', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, READ_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => ({ ok: true, workspaceId, projects: (await readState(tx, workspaceId)).projects }));
  });

  app.post('/api/kdp/projects', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, WRITE_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    const body = asObj(req.body);
    const title = asStr(body.title, 200);
    if (!title) throw err('title ist erforderlich');
    const productType = PRODUCT_TYPES.includes(body.productType as KdpProductType) ? (body.productType as KdpProductType) : 'EBOOK';
    const project: KdpProject = { id: randomUUID(), workspaceId, title, subtitle: asStr(body.subtitle, 300), language: asStr(body.language, 20) || 'de', productType, status: 'DRAFT', keywords: asStrArray(body.keywords), niche: asStr(body.niche, 120), manuscript: { status: 'NOT_STARTED', wordCount: null, updatedAt: null }, chapters: [], cover: { status: 'NOT_STARTED', assetRef: null, notes: '' }, layout: { status: 'NOT_STARTED', trimSize: null, notes: '' }, metadata: { author: asStr(asObj(body.metadata).author, 200), description: asStr(asObj(body.metadata).description, 4000), categories: asStrArray(asObj(body.metadata).categories, 10, 120), isbn: asStr(asObj(body.metadata).isbn, 40) || null, aiContentDeclared: typeof asObj(body.metadata).aiContentDeclared === 'boolean' ? (asObj(body.metadata).aiContentDeclared as boolean) : null }, compliance: [], approvals: [], exports: [], createdAt: nowIso(), updatedAt: nowIso() };
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const state = await readState(tx, workspaceId);
      state.projects.push(project);
      await writeState(tx, workspaceId, state);
      reply.code(201);
      return { ok: true, project };
    });
  });

  app.get('/api/kdp/projects/:id', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, READ_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    const id = asStr(req.params?.id, 100);
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const project = (await readState(tx, workspaceId)).projects.find((p) => p.id === id);
      if (!project) throw err('KDP project not found', 404, 'KDP_NOT_FOUND');
      return { ok: true, project };
    });
  });

  app.patch('/api/kdp/projects/:id', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, WRITE_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    const id = asStr(req.params?.id, 100);
    const body = asObj(req.body);
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const state = await readState(tx, workspaceId);
      const project = state.projects.find((p) => p.id === id);
      if (!project) throw err('KDP project not found', 404, 'KDP_NOT_FOUND');
      if (body.title !== undefined) { const t = asStr(body.title, 200); if (!t) throw err('title darf nicht leer sein'); project.title = t; }
      if (body.subtitle !== undefined) project.subtitle = asStr(body.subtitle, 300);
      if (body.language !== undefined) project.language = asStr(body.language, 20) || project.language;
      if (body.niche !== undefined) project.niche = asStr(body.niche, 120);
      if (body.keywords !== undefined) project.keywords = asStrArray(body.keywords);
      if (body.productType !== undefined && PRODUCT_TYPES.includes(body.productType as KdpProductType)) project.productType = body.productType as KdpProductType;
      if (body.status !== undefined) {
        if (!PROJECT_STATUSES.includes(body.status as KdpProjectStatus)) throw err('invalid status');
        const next = body.status as KdpProjectStatus;
        if (next === 'APPROVED') throw err('APPROVED status requires owner approval workflow', 403, 'KDP_APPROVAL_REQUIRED');
        project.status = next;
      }
      if (body.manuscript !== undefined) { const m = asObj(body.manuscript); if ((['NOT_STARTED','DRAFT','READY'] as const).includes(m.status as any)) project.manuscript.status = m.status as any; if (m.wordCount !== undefined) project.manuscript.wordCount = asIntOrNull(m.wordCount, 0, 5_000_000); project.manuscript.updatedAt = nowIso(); }
      if (body.cover !== undefined) { const c = asObj(body.cover); if ((['NOT_STARTED','DRAFT','READY'] as const).includes(c.status as any)) project.cover.status = c.status as any; if (c.assetRef !== undefined) project.cover.assetRef = asStr(c.assetRef, 500) || null; if (c.notes !== undefined) project.cover.notes = asStr(c.notes, 500); }
      if (body.layout !== undefined) { const l = asObj(body.layout); if ((['NOT_STARTED','DRAFT','READY'] as const).includes(l.status as any)) project.layout.status = l.status as any; if (l.trimSize !== undefined) project.layout.trimSize = asStr(l.trimSize, 50) || null; if (l.notes !== undefined) project.layout.notes = asStr(l.notes, 500); }
      if (body.metadata !== undefined) { const m = asObj(body.metadata); if (m.author !== undefined) project.metadata.author = asStr(m.author, 200); if (m.description !== undefined) project.metadata.description = asStr(m.description, 4000); if (m.categories !== undefined) project.metadata.categories = asStrArray(m.categories, 10, 120); if (m.isbn !== undefined) project.metadata.isbn = asStr(m.isbn, 40) || null; if (m.aiContentDeclared !== undefined) project.metadata.aiContentDeclared = typeof m.aiContentDeclared === 'boolean' ? m.aiContentDeclared : null; }
      project.updatedAt = nowIso();
      await writeState(tx, workspaceId, state);
      return { ok: true, project };
    });
  });

  app.post('/api/kdp/projects/:id/chapters', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, WRITE_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    const id = asStr(req.params?.id, 100);
    const body = asObj(req.body);
    const title = asStr(body.title, 200);
    if (!title) throw err('chapter title ist erforderlich');
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const state = await readState(tx, workspaceId);
      const project = state.projects.find((p) => p.id === id);
      if (!project) throw err('KDP project not found', 404, 'KDP_NOT_FOUND');
      const chapter = { id: randomUUID(), title, order: asIntOrNull(body.order, 0, 100000) ?? project.chapters.length + 1, status: 'DRAFT' as const, wordCount: asIntOrNull(body.wordCount, 0, 5_000_000), updatedAt: nowIso() };
      project.chapters.push(chapter); project.updatedAt = nowIso(); await writeState(tx, workspaceId, state); reply.code(201);
      return { ok: true, chapter, project };
    });
  });

  app.post('/api/kdp/projects/:id/exports', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, WRITE_ROLES)) return;
    if (currentStop()) throw err('STOP active; no export side effect was attempted.', 409, 'STOP_ACTIVE');
    const workspaceId = String(req.workspaceId);
    const id = asStr(req.params?.id, 100);
    const body = asObj(req.body);
    const format = body.format === 'EPUB' ? 'EPUB' : body.format === 'PDF' ? 'PDF' : null;
    if (!format) throw err('format must be PDF or EPUB');
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const state = await readState(tx, workspaceId);
      const project = state.projects.find((p) => p.id === id);
      if (!project) throw err('KDP project not found', 404, 'KDP_NOT_FOUND');
      const exportRec: KdpExport = { id: randomUUID(), format, status: 'NOT_IMPLEMENTED', localPath: null, sha256: null, createdAt: nowIso(), note: 'Lokale PDF/EPUB-Erzeugung nicht verifiziert. Kein Export ausgeführt.' };
      project.exports.push(exportRec); project.updatedAt = nowIso(); await writeState(tx, workspaceId, state); reply.code(202);
      return { ok: true, export: exportRec, project, warning: 'NOT_IMPLEMENTED: no local export runtime executed' };
    });
  });

  app.post('/api/kdp/projects/:id/compliance-check', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, WRITE_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    const id = asStr(req.params?.id, 100);
    const body = asObj(req.body);
    const kind = asStr(body.kind, 80) || 'GENERAL';
    const status = (['PENDING','PASS','FAIL','NOT_APPLICABLE'] as const).includes(body.status as any) ? body.status as any : 'PENDING';
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const state = await readState(tx, workspaceId);
      const project = state.projects.find((p) => p.id === id);
      if (!project) throw err('KDP project not found', 404, 'KDP_NOT_FOUND');
      const rawNotes = asStr(body.notes, 1000);
      const notes = status === 'PASS' ? `[SELF_REPORTED_NOT_VERIFIED] ${rawNotes}`.trim().slice(0,1000) : rawNotes;
      const check: KdpCompliance = { id: randomUUID(), kind, status, notes, checkedAt: nowIso() };
      project.compliance.push(check); project.updatedAt = nowIso(); await writeState(tx, workspaceId, state); reply.code(201);
      return { ok: true, compliance: check, project };
    });
  });

  app.post('/api/kdp/projects/:id/owner-approval', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, WRITE_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    const id = asStr(req.params?.id, 100);
    const body = asObj(req.body);
    const decision = (['PENDING','APPROVED','REJECTED'] as const).includes(body.decision as any) ? body.decision as any : null;
    if (!decision) throw err('decision must be PENDING|APPROVED|REJECTED');
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const state = await readState(tx, workspaceId);
      const project = state.projects.find((p) => p.id === id);
      if (!project) throw err('KDP project not found', 404, 'KDP_NOT_FOUND');
      const approval: KdpApproval = { id: randomUUID(), decision, ownerNote: asStr(body.ownerNote, 1000), decidedAt: nowIso() };
      project.approvals.push(approval);
      if (decision === 'APPROVED') project.status = 'APPROVED';
      if (decision === 'REJECTED') project.status = 'BLOCKED';
      project.updatedAt = nowIso(); await writeState(tx, workspaceId, state); reply.code(201);
      return { ok: true, approval, project };
    });
  });

  app.get('/api/kdp/royalties', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, READ_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => ({ ok: true, workspaceId, royalties: (await readState(tx, workspaceId)).royalties, truth: 'IST_NUR_MANUELL_IMPORTIERT_ODER_FIXTURE' }));
  });

  app.post('/api/kdp/royalties/import', async (req: any, reply: any) => {
    const ctx = await deps.requireAuthWorkspace(req, reply);
    if (!ctx || !requireRole(req, reply, WRITE_ROLES)) return;
    const workspaceId = String(req.workspaceId);
    const body = asObj(req.body);
    const amountCents = asIntOrNull(body.amountCents, -1_000_000_000, 1_000_000_000);
    if (amountCents === null) throw err('amountCents ist erforderlich');
    return deps.withWorkspaceTransaction(workspaceId, async (tx) => {
      const state = await readState(tx, workspaceId);
      const projectId = asStr(body.projectId, 100) || null;
      if (projectId && !state.projects.some((p) => p.id === projectId)) throw err('projectId not found in workspace', 404, 'KDP_PROJECT_REF_NOT_FOUND');
      const rec = { id: randomUUID(), projectId, period: asStr(body.period, 40) || 'UNKNOWN', market: asStr(body.market, 40) || 'UNKNOWN', currency: asStr(body.currency, 10) || 'EUR', amountCents, source: 'MANUAL_IMPORT' as const, createdAt: nowIso() };
      state.royalties.push(rec); await writeState(tx, workspaceId, state); reply.code(201);
      return { ok: true, royalty: rec };
    });
  });
}
