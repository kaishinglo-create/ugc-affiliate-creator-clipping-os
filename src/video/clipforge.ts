import { assertStopClear } from '../stop-gate.js';

const HEALTH_URL = 'https://ugc-clipforge.onrender.com/healthz';

/** Health-only integration. No production API or paid provider is exposed. */
export function clipforgeStatus() {
  return { provider: 'clipforge', enabled: process.env.CLIPFORGE_ENABLED === 'true',
    freeOnly: true, productionEnabled: false, liveVerified: false };
}

export async function probeClipforge(): Promise<{ reachable: boolean }> {
  if (!clipforgeStatus().enabled) throw new Error('CLIPFORGE_DISABLED');
  assertStopClear('clipforge.health');
  const response = await fetch(HEALTH_URL, {
    method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return { reachable: false };
  }
  const reader = response.body?.getReader();
  if (!reader) return { reachable: false };
  try {
    const { value, done } = await reader.read();
    if (done || !value || value.length > 16) return { reachable: false };
    const next = await reader.read();
    return { reachable: next.done === true && new TextDecoder().decode(value).trim() === 'OK' };
  } finally {
    await reader.cancel();
  }
}
