/**
 * Smart-Setup-Discovery: allowlistete lokale Probes + Hardware-Profil.
 *
 * Sicherheit:
 * - Ausschliesslich execFile mit festem Argument-Array (kein Shell, keine
 *   User-Eingabe in Kommando oder Argumente).
 * - Unbekannte Probe-IDs werden OHNE Ausfuehrung als UNKNOWN_PROBE gemeldet.
 * - Nur die erste Ausgabezeile wird (gekürzt) als Version uebernommen;
 *   keine Pfade/Hostnamen/User werden aus der Hardware-Abfrage exponiert.
 */
import { execFile } from 'node:child_process';
import { arch, cpus, freemem, platform, totalmem, uptime } from 'node:os';

export interface ProbeResult {
  probeId: string | null;
  installed: boolean | null;
  version: string | null;
  error: string | null;
}

interface ProbeDefinition {
  command: string;
  args: readonly string[];
}

const VERSION_ARGS: readonly string[] = ['--version'];

/**
 * Feste Allowlist: probeId -> (Binary, fixe Argumente).
 * ffmpeg/ffprobe nutzen '-version' (ein Bindestrich); alle anderen
 * '--version'. Chromium hat einen zweiten festen Eintrag 'google-chrome'
 * als Fallback, wenn 'chromium' nicht vorhanden ist.
 */
export const PROBE_ALLOWLIST: ReadonlyMap<string, ProbeDefinition> = new Map<string, ProbeDefinition>([
  ['node', { command: 'node', args: VERSION_ARGS }],
  ['python3', { command: 'python3', args: VERSION_ARGS }],
  ['ffmpeg', { command: 'ffmpeg', args: ['-version'] }],
  ['ffprobe', { command: 'ffprobe', args: ['-version'] }],
  ['git', { command: 'git', args: VERSION_ARGS }],
  ['gh', { command: 'gh', args: VERSION_ARGS }],
  ['psql', { command: 'psql', args: VERSION_ARGS }],
  ['docker', { command: 'docker', args: VERSION_ARGS }],
  ['ollama', { command: 'ollama', args: VERSION_ARGS }],
  ['whisper', { command: 'whisper', args: VERSION_ARGS }],
  ['piper', { command: 'piper', args: VERSION_ARGS }],
  ['tesseract', { command: 'tesseract', args: VERSION_ARGS }],
  ['vercel', { command: 'vercel', args: VERSION_ARGS }],
  ['opencode', { command: 'opencode', args: VERSION_ARGS }],
  ['hyperframes', { command: 'hyperframes', args: VERSION_ARGS }],
  ['chromium', { command: 'chromium', args: VERSION_ARGS }],
  ['google-chrome', { command: 'google-chrome', args: VERSION_ARGS }],
]);

const PROBE_TIMEOUT_MS = 2500;
const PROBE_CACHE_TTL_MS = 60_000;

const probeCache = new Map<string, { expiresAt: number; result: ProbeResult }>();

function sanitizeVersionLine(line: string): string {
  return line.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 120);
}

function runProbe(definition: ProbeDefinition): Promise<Omit<ProbeResult, 'probeId'>> {
  return new Promise((resolve) => {
    execFile(
      definition.command,
      [...definition.args],
      { timeout: PROBE_TIMEOUT_MS, maxBuffer: 64 * 1024, windowsHide: true },
      (error, stdout) => {
        if (error) {
          const code = (error as { code?: unknown }).code;
          if (code === 'ENOENT') {
            resolve({ installed: false, version: null, error: null });
          } else {
            resolve({ installed: null, version: null, error: 'PROBE_FAILED' });
          }
          return;
        }
        const firstLine = String(stdout ?? '').split(/\r\n|\r|\n/)[0] ?? '';
        const version = sanitizeVersionLine(firstLine);
        resolve({ installed: true, version: version.length > 0 ? version : null, error: null });
      },
    );
  });
}

/**
 * Prueft genau eine allowlistete Probe.
 * - Unbekannte ID -> { installed: null, error: 'UNKNOWN_PROBE' } ohne Ausfuehrung.
 * - ENOENT -> installed:false; sonstiger Fehler/Timeout -> installed:null, error:'PROBE_FAILED'.
 * - 'chromium' faellt bei ENOENT auf 'google-chrome' zurueck (probeId bleibt 'chromium').
 * - Ergebnisse werden 60s gecacht (Map, TTL 60_000ms).
 */
export async function probeTool(probeId: unknown): Promise<ProbeResult> {
  const requested = typeof probeId === 'string' && probeId.length > 0 ? probeId : null;
  const definition = requested ? PROBE_ALLOWLIST.get(requested) : undefined;
  if (!requested || !definition) {
    return { probeId: requested, installed: null, version: null, error: 'UNKNOWN_PROBE' };
  }

  const cached = probeCache.get(requested);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.result };
  }

  let outcome = await runProbe(definition);
  if (requested === 'chromium' && outcome.installed === false) {
    const fallback = PROBE_ALLOWLIST.get('google-chrome');
    if (fallback) outcome = await runProbe(fallback);
  }

  const result: ProbeResult = {
    probeId: requested,
    installed: outcome.installed,
    version: outcome.version,
    error: outcome.error,
  };
  probeCache.set(requested, { expiresAt: Date.now() + PROBE_CACHE_TTL_MS, result: { ...result } });
  return { ...result };
}

/**
 * Probt alle benoetigten Probe-IDs eines Katalog-Ausschnitts, jede ID nur
 * einmal (parallel). Rueckgabe: Map probeId -> ProbeResult.
 */
export async function probeAllCatalog(
  entries: readonly { probeId: string | null }[],
): Promise<Map<string, ProbeResult>> {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const id = entry.probeId;
    if (typeof id === 'string' && id.length > 0 && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  const results = await Promise.all(ids.map((id) => probeTool(id)));
  const byId = new Map<string, ProbeResult>();
  results.forEach((result, index) => {
    const id = ids[index];
    if (id) byId.set(id, result);
  });
  return byId;
}

export interface HardwareProfileInfo {
  platform: string;
  arch: string;
  cpuModel: string;
  cpuCount: number;
  totalMemMb: number;
  freeMemMb: number;
  uptimeSec: number;
  nodeVersion: string;
}

/**
 * Hardware-Profil der laufenden Node-Instanz (nur node:os, keine
 * Hostnamen/User/Pfade).
 */
export function getHardwareProfile(): HardwareProfileInfo {
  const cpuList = cpus();
  return {
    platform: platform(),
    arch: arch(),
    cpuModel: cpuList[0]?.model?.trim() ?? '',
    cpuCount: cpuList.length,
    totalMemMb: Math.round(totalmem() / 1024 / 1024),
    freeMemMb: Math.round(freemem() / 1024 / 1024),
    uptimeSec: Math.floor(uptime()),
    nodeVersion: process.version,
  };
}
