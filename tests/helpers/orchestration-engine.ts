import { expect, vi } from 'vitest';
import { runEngineTick } from '../../src/engine.js';
import { getOrchestrationRun } from '../../src/orchestration.js';

const TERMINAL_STATUSES = new Set(['succeeded', 'failed', 'cancelled']);

export async function driveOrchestrationTo(workspaceId: string, runId: string, status: string) {
  const tick = async () => {
    const summary = await runEngineTick({ workspaceId, resumeOrchestrations: true });
    expect(summary.errors).toEqual([]);
    return summary;
  };
  const first = await tick();
  expect(first.orchestrationsResumed).toBe(1);
  return vi.waitFor(async () => {
    let run = await getOrchestrationRun(workspaceId, runId);
    const actual = String(run?.status ?? '');
    // Fail fast on a different terminal state instead of waiting while a
    // swallowed driver error leaves the run stuck at `running`.
    if (actual !== status && TERMINAL_STATUSES.has(actual)) {
      throw new Error(
        `Orchestration ${runId} reached ${actual} before ${status}${run?.error ? `: ${run.error}` : ''}`,
      );
    }
    if (actual !== status) {
      // A driver iteration is bounded (concurrency/budget). On a loaded host
      // the run needs more than one tick; keep driving the same engine rather
      // than only polling a frozen state. Assertions on the target remain.
      await tick();
      run = await getOrchestrationRun(workspaceId, runId);
    }
    expect(run?.status).toBe(status);
    expect(run?.leaseOwner).toBeNull();
    return run;
  }, { timeout: 150_000, interval: 500 });
}
