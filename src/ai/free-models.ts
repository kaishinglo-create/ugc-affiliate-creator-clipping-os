/**
 * Free-only model enforcement. The dated allowlist is the authoritative source
 * for every model id the AI gateway may send to a provider. Unknown or paid
 * models are rejected fail-closed; there is no silent fallback to a paid model.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AIConfigurationError } from './errors.js';

const allowlistPath = resolve(import.meta.dirname, '../../scripts/free-models.json');

type FreeModelCatalog = {
  provider: string;
  verifiedAt: string;
  models: string[];
  liveVerified?: boolean;
};

function loadCatalog(): FreeModelCatalog {
  try {
    const parsed = JSON.parse(readFileSync(allowlistPath, 'utf8')) as FreeModelCatalog;
    if (!parsed || !Array.isArray(parsed.models) || !parsed.models.every((id) => typeof id === 'string' && id.length > 0)) {
      throw new Error('INVALID_FREE_MODEL_CATALOG');
    }
    return parsed;
  } catch {
    // Fail closed: an unreadable catalog authorises no model at all.
    return { provider: 'none', verifiedAt: '1970-01-01', models: [] };
  }
}

const catalog = loadCatalog();
export const FREE_MODEL_CATALOG = Object.freeze(catalog);
export const FREE_MODEL_IDS: readonly string[] = Object.freeze([...catalog.models]);

export function isFreeModel(model: string | null | undefined): boolean {
  return typeof model === 'string' && FREE_MODEL_IDS.includes(model.trim());
}

export function assertFreeModel(model: string | null | undefined): string {
  const normalized = String(model ?? '').trim();
  if (!isFreeModel(normalized)) {
    throw new AIConfigurationError('AI_MODEL_NOT_FREE', { model: normalized || null, provider: catalog.provider });
  }
  return normalized;
}

/**
 * Resolve a model for a specific agent from the allowlist only. An unlisted
 * configured model is rejected; no default paid model is ever substituted.
 */
export function resolveFreeAgentModel(agentKey: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const candidates = [env[`OPENCODE_MODEL_${agentKey.toUpperCase()}`], env.OPENCODE_MODEL, env[`OLLAMA_MODEL_${agentKey.toUpperCase()}`], env.OLLAMA_MODEL, FREE_MODEL_IDS[0]];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && isFreeModel(candidate)) return candidate.trim();
  }
  return null;
}
