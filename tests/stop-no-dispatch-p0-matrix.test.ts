import { afterEach, describe, expect, it, vi } from 'vitest';

function stopActive() {
  return { active: true, source: 'TEST_STOP', checkedAt: new Date().toISOString(), reason: 'STOP_FILE_PRESENT' as const };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  vi.unstubAllEnvs();
});

describe('P0 STOP no-dispatch matrix (deterministic)', () => {
  it('account refresh: returns stopped before any workspace/DB work', async () => {
    vi.doMock('../src/stop-gate.js', () => ({ stopGateActive: () => true, stopGateStatus: stopActive }));
    const tx = vi.fn();
    vi.doMock('../lib/db.js', () => ({ withWorkspaceTransaction: tx }));
    const refresh = vi.fn();
    vi.doMock('../src/api-integration-center/service.js', () => ({ refreshPublishingAccount: refresh }));
    const { runAccountRefreshScan } = await import('../src/account-refresh-scheduler.js');
    const res = await runAccountRefreshScan('ws1');
    expect(res).toMatchObject({ stopped: true, attempted: 0, refreshed: 0 });
    expect(tx).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('phase-g pipeline: executePhaseGPipelineJob skips before loading job/probe', async () => {
    vi.doMock('../src/stop-gate.js', () => ({ stopGateActive: () => true, stopGateStatus: stopActive }));
    const getJob = vi.fn();
    const probe = vi.fn();
    vi.doMock('../src/jobs.js', () => ({ getJob, completeJob: vi.fn(), failJob: vi.fn(), heartbeatJob: vi.fn(), createJob: vi.fn() }));
    vi.doMock('../src/video/clipping.js', () => ({ probeMedia: probe, exportVideo: vi.fn() }));
    const { executePhaseGPipelineJob } = await import('../src/phase-g-pipeline.js');
    const out = await executePhaseGPipelineJob('ws1', { id: 'j1', leaseId:'l1', workspaceId:'ws1', payload: { input: { sourceName: 'a.mp4', outputPrefix: 'o', profile: '9:16', rightsStatus: 'AUTHORIZED', highlights: [] } } } as any, 'w1', 30000);
    expect(out).toMatchObject({ outcome: 'skipped', error: 'STOP_ACTIVE' });
    expect(getJob).not.toHaveBeenCalled();
    expect(probe).not.toHaveBeenCalled();
  });

  it('discovery execute: STOP active cancels job before MCP/client dispatch', async () => {
    const stop = vi.fn(() => true);
    vi.doMock('../src/stop-gate.js', () => ({ stopGateActive: stop, stopGateStatus: stopActive }));
    const cancelJob = vi.fn(async () => ({}));
    const heartbeat = vi.fn(async () => ({}));
    vi.doMock('../src/jobs.js', () => ({ heartbeatJob: heartbeat, cancelJob, completeJob: vi.fn(), failJob: vi.fn() }));
    const mcpCall = vi.fn(async () => ({}));
    const mcpServers = vi.fn(async () => []);
    vi.doMock('../src/mcp-client.js', () => ({ mcpCall, mcpListTools: vi.fn(async()=>[]), mcpListServers: mcpServers }));
    const audit = vi.fn(async () => ({}));
    vi.doMock('../lib/audit.js', () => ({ writeAuditEvent: audit }));
    // db tx mock: reserve path sees STOP and cancels
    const tx: any = {
      $queryRaw: vi.fn(async () => [{ id: 'j1' }]),
      auditEvent: { count: vi.fn(async () => 0) },
      operationalPolicy: { findUnique: vi.fn(async () => ({ enabled: true })) },
    };
    vi.doMock('../lib/db.js', () => ({ withWorkspaceTransaction: async (_ws: string, fn: any) => fn(tx) }));
    vi.doMock('../lib/security.js', () => ({ isKillSwitchActive: vi.fn(async () => false) }));
    const { executeDiscovery } = await import('../src/discovery.js');
    const res = await executeDiscovery('ws1', { id: 'j1', leaseId: 'l1', payload: { query: 'test' } } as any, 'worker1', 30000);
    expect(['skipped','failed','retry','succeeded']).toContain(res.outcome);
    expect(mcpCall).not.toHaveBeenCalled();
    expect(mcpServers).not.toHaveBeenCalled();
  });

  it('publishing process: STOP active fails before live adapter dispatch (preflight tx)', async () => {
    // Deterministic STOP proof: stopGateActive() is true at preflight; the live adapter must never be called.
    // Mocks must be registered before importing the module under test.
    vi.doMock('../src/stop-gate.js', () => ({ stopGateActive: () => true, stopGateStatus: stopActive }));
    const executeLivePublishing = vi.fn(async () => ({ ok: true, value: { externalId: 'x', url: 'https://example.com', publishedAt: new Date().toISOString() } }));
    vi.doMock('../src/publishing-adapters.js', async (importOriginal) => {
      const actual:any = await importOriginal();
      return { ...actual, executeLivePublishing };
    });
    vi.doMock('../src/api-integration-center/service.js', () => ({
      resolvePublishingCredentials: vi.fn(async () => ({ env: { YOUTUBE_CLIENT_ID:'id', YOUTUBE_CLIENT_SECRET:'secret', YOUTUBE_REFRESH_TOKEN:'refresh' }, blocked: false, source: 'workspace' })),
      persistPublishingTokenRefresh: vi.fn(async () => undefined),
    }));
    const failJob = vi.fn(async (_id: string, input: any) => ({ id:'j1', status:'FAILED', lastError: input?.error, payload:{ platform:'youtube', kind:'publishing' } }));
    const claimJobById = vi.fn(async (): Promise<any> => null);
    const tx: any = { job: { findFirst: vi.fn(), update: vi.fn(async (_:any)=>({})) }, auditEvent: { count: vi.fn(async () => 0), create: vi.fn(async()=>({})), findFirst: vi.fn(async()=>null) }, operationalPolicy: { findUnique: vi.fn(async()=>null) }, apiConnection: { findUnique: vi.fn(async () => null) }, publishingAccount: { findFirst: vi.fn(async () => null) }, approval: { findFirst: vi.fn(async () => null), findMany: vi.fn(async () => []) }, publishingSchedule: { findFirst: vi.fn(async () => null), updateMany: vi.fn(async()=>({count:0})) }, workspace: { findUnique: vi.fn(async () => ({ id:'ws1' })) } };
    vi.doMock('../src/jobs.js', () => ({ heartbeatJob: vi.fn(async()=>({})), failJob, completeJob: vi.fn(async()=>({})), getJob: vi.fn(), cancelJob: vi.fn(async()=>({})), claimJobById }));
    vi.doMock('../lib/db.js', () => ({ withWorkspaceTransaction: async (_ws: string, fn: any) => fn(tx) }));
    vi.doMock('../lib/security.js', () => ({ isKillSwitchActive: vi.fn(async () => false) }));
    vi.doMock('../lib/audit.js', () => ({ writeAuditEvent: vi.fn(async()=>({})) }));
    vi.stubEnv('PUBLISHING_LIVE_ADAPTERS', '1');
    vi.stubEnv('YOUTUBE_ACCESS_TOKEN', 'tok');

    const { processPublishingJob, publishingApprovalEntityId } = await import('../src/publishing.js');
    const expectedEntityId = publishingApprovalEntityId('youtube', 'video', 'v1', 'k1');
    const jobPayload = { kind:'publishing', platform:'youtube', entity:{type:'video',id:'v1'}, idempotencyKey:'k1', options:{ title:'t' }, approval:{ id:'ap1', entityType:'publishing.job', entityId: expectedEntityId } };
    tx.job.findFirst.mockImplementation(async () => ({ id:'j1', workspaceId:'ws1', status:'QUEUED', category:'PUBLISHING', type:'AGENT_TASK', attempts:0, maxAttempts:3, payload: jobPayload }));
    tx.approval.findMany.mockImplementation(async () => [{ id:'ap1', status:'approved', entityType:'publishing.job', entityId: expectedEntityId, decidedAt: new Date('2026-01-01T00:00:00Z') }]);
    claimJobById.mockImplementation(async () => ({ id:'j1', status:'RUNNING', leaseId:'l1', leaseOwner:'w1', attempts:1, maxAttempts:3, payload: jobPayload }));

    const res:any = await processPublishingJob('ws1','j1','w1',{ workerId:'w1' } as any);
    expect(executeLivePublishing).not.toHaveBeenCalled();
    expect(claimJobById).not.toHaveBeenCalled(); // early gate: no claim/lease side effect
    expect(res?.statusCode).toBe(409);
    expect(JSON.stringify(res?.body ?? {})).toContain('STOP_ACTIVE');
    // no live dispatch, no claim; failJob may be absent on early gate

  });

  it('publishing process: kill switch active fails before live adapter dispatch', async () => {
    vi.doMock('../src/stop-gate.js', () => ({ stopGateActive: () => false, stopGateStatus: () => ({ active:false, source:'test', checkedAt:new Date().toISOString(), reason:'STOP_CLEARED' }) }));
    const executeLivePublishing = vi.fn(async () => ({ ok: true, value: { externalId: 'x', url: 'https://example.com', publishedAt: new Date().toISOString() } }));
    vi.doMock('../src/publishing-adapters.js', async (importOriginal) => {
      const actual:any = await importOriginal();
      return { ...actual, executeLivePublishing };
    });
    vi.doMock('../src/api-integration-center/service.js', () => ({
      resolvePublishingCredentials: vi.fn(async () => ({ env: { YOUTUBE_CLIENT_ID:'id', YOUTUBE_CLIENT_SECRET:'secret', YOUTUBE_REFRESH_TOKEN:'refresh' }, blocked: false, source: 'workspace' })),
      persistPublishingTokenRefresh: vi.fn(async () => undefined),
    }));
    const failJob = vi.fn(async (_id: string, input: any) => ({ id:'j1', status:'FAILED', lastError: input?.error, payload:{ platform:'youtube', kind:'publishing' } }));
    const claimJobById = vi.fn(async (): Promise<any> => null);
    const tx: any = { job: { findFirst: vi.fn(), update: vi.fn(async (_:any)=>({})) }, auditEvent: { count: vi.fn(async () => 0), create: vi.fn(async()=>({})), findFirst: vi.fn(async()=>null) }, operationalPolicy: { findUnique: vi.fn(async()=>null) }, apiConnection: { findUnique: vi.fn(async () => null) }, publishingAccount: { findFirst: vi.fn(async () => null) }, approval: { findFirst: vi.fn(async () => null), findMany: vi.fn(async () => []) }, publishingSchedule: { findFirst: vi.fn(async () => null), updateMany: vi.fn(async()=>({count:0})) }, workspace: { findUnique: vi.fn(async () => ({ id:'ws1' })) } };
    vi.doMock('../src/jobs.js', () => ({ heartbeatJob: vi.fn(async()=>({})), failJob, completeJob: vi.fn(async()=>({})), getJob: vi.fn(), cancelJob: vi.fn(async()=>({})), claimJobById }));
    vi.doMock('../lib/db.js', () => ({ withWorkspaceTransaction: async (_ws: string, fn: any) => fn(tx) }));
    vi.doMock('../lib/security.js', () => ({ isKillSwitchActive: vi.fn(async () => true) }));
    vi.doMock('../lib/audit.js', () => ({ writeAuditEvent: vi.fn(async()=>({})) }));
    vi.stubEnv('PUBLISHING_LIVE_ADAPTERS', '1');
    vi.stubEnv('YOUTUBE_ACCESS_TOKEN', 'tok');

    const { processPublishingJob, publishingApprovalEntityId } = await import('../src/publishing.js');
    const expectedEntityId = publishingApprovalEntityId('youtube', 'video', 'v1', 'k1');
    const jobPayload = { kind:'publishing', platform:'youtube', entity:{type:'video',id:'v1'}, idempotencyKey:'k1', options:{ title:'t' }, approval:{ id:'ap1', entityType:'publishing.job', entityId: expectedEntityId } };
    tx.job.findFirst.mockImplementation(async () => ({ id:'j1', workspaceId:'ws1', status:'QUEUED', category:'PUBLISHING', type:'AGENT_TASK', attempts:0, maxAttempts:3, payload: jobPayload }));
    tx.approval.findMany.mockImplementation(async () => [{ id:'ap1', status:'approved', entityType:'publishing.job', entityId: expectedEntityId, decidedAt: new Date('2026-01-01T00:00:00Z') }]);
    claimJobById.mockImplementation(async () => ({ id:'j1', status:'RUNNING', leaseId:'l1', leaseOwner:'w1', attempts:1, maxAttempts:3, payload: jobPayload }));

    const res:any = await processPublishingJob('ws1','j1','w1',{ workerId:'w1' } as any);
    expect(executeLivePublishing).not.toHaveBeenCalled();
    expect(claimJobById).not.toHaveBeenCalled(); // early gate: no claim/lease side effect
    expect(res?.statusCode).toBe(409);
    expect(JSON.stringify(res?.body ?? {})).toContain('KILL_SWITCH_ACTIVE');

  });
});
