/**
 * Thin compatibility surface for `/api/ollama/chat`.
 *
 * There is exactly one HTTP provider implementation (`src/ai/provider.ts`) and
 * one gateway budget. This module no longer opens its own connection; it
 * delegates to the free-only gateway path and maps errors to the historic
 * OLLAMA_* codes expected by the API contract.
 */
import { defaultProvider } from './ai/gateway.js';
import { isFreeModel, resolveFreeAgentModel } from './ai/free-models.js';
import { AIConfigurationError, AIUpstreamError, AIGatewayError } from './ai/errors.js';
import { StopGateError } from './stop-gate.js';

export interface OllamaChatInput {
  prompt: string;
  model?: string;
}

export interface OllamaChatResult {
  model: string;
  content: string;
}

export async function ollamaChat(input: OllamaChatInput): Promise<OllamaChatResult> {
  const requested = String(input.model ?? '').trim();
  if (requested && !isFreeModel(requested)) throw new Error('OLLAMA_NOT_CONFIGURED');
  const model = requested || resolveFreeAgentModel('ollama');
  if (!model) throw new Error('OLLAMA_NOT_CONFIGURED');

  const provider = defaultProvider();
  if (!provider.configured) throw new Error('OLLAMA_NOT_CONFIGURED');
  try {
    const result = await provider.chat({
      model,
      messages: [{ role: 'user', content: input.prompt }],
      responseFormat: 'text',
    });
    return { model: result.model, content: result.content };
  } catch (error) {
    if (error instanceof StopGateError) throw new Error('OLLAMA_NOT_CONFIGURED');
    if (error instanceof AIConfigurationError) throw new Error('OLLAMA_NOT_CONFIGURED');
    if (error instanceof AIUpstreamError) {
      if (error.code === 'AI_TIMEOUT') throw new Error('OLLAMA_TIMEOUT');
      const match = String(error.code).match(/:(\d{3})$/);
      if (match) throw new Error(`OLLAMA_HTTP_${match[1]}`);
      throw new Error('OLLAMA_REQUEST_FAILED');
    }
    if (error instanceof AIGatewayError) throw new Error('OLLAMA_REQUEST_FAILED');
    throw error;
  }
}
