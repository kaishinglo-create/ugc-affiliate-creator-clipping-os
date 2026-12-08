import { z } from 'zod';

export const CHAT_PROVIDERS = {
  openai_chat: {
    name: 'ChatGPT / OpenAI',
    model: 'gpt-5.4-mini',
    endpoint: 'https://api.openai.com/v1/responses',
    portal: 'https://platform.openai.com/api-keys',
    docs: 'https://developers.openai.com/api/reference/resources/responses/methods/create',
  },
  claude_chat: {
    name: 'Claude',
    model: 'claude-haiku-5-5',
    endpoint: 'https://api.anthropic.com/v1/messages',
    portal: 'https://platform.claude.com/settings/keys',
    docs: 'https://platform.claude.com/docs/en/api/messages/create',
  },
  opencode_go_chat: {
    name: 'OpenCode Go',
    model: 'kimi-k3',
    endpoint: 'https://opencode.ai/inference/go/openai/v1/chat/completions',
    portal: 'https://opencode.ai/console/go',
    docs: 'https://opencode.ai/docs/console/go/',
  },
  opencode_chat: {
    name: 'OpenCode Zen',
    model: 'big-pickle',
    endpoint: 'https://opencode.ai/inference/openai/v1/chat/completions',
    portal: 'https://opencode.ai/zen',
    docs: 'https://opencode.ai/docs/console/models/',
  },
} as const;

export type ChatProvider = keyof typeof CHAT_PROVIDERS;

export const chatInput = z.object({
  provider: z.enum(['openai_chat', 'claude_chat', 'opencode_chat', 'opencode_go_chat']),
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(8000),
  }).strict()).min(1).max(21),
}).strict().refine(({ messages }) =>
  messages.length % 2 === 1
  && messages.every((entry, index) => entry.role === (index % 2 === 0 ? 'user' : 'assistant'))
  && messages.reduce((total, entry) => total + entry.content.length, 0) <= 24_000
);

type ChatMessage = z.infer<typeof chatInput>['messages'][number];

export class ChatProviderError extends Error {
  constructor(public readonly code: string, public readonly status: number) {
    super(code);
  }
}

const openAiResponse = z.object({
  output: z.array(z.object({
    type: z.string(),
    content: z.array(z.object({ type: z.string(), text: z.string().optional(), refusal: z.string().optional() })).optional(),
  })),
});
const claudeResponse = z.object({ content: z.array(z.object({ type: z.string(), text: z.string().optional() })) });
const zenResponse = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }) })) });

function responseText(provider: ChatProvider, payload: unknown): string {
  if (provider === 'openai_chat') {
    return openAiResponse.parse(payload).output.filter(item => item.type === 'message')
      .flatMap(item => item.content ?? [])
      .map(part => part.type === 'output_text' ? part.text : part.type === 'refusal' ? part.refusal : undefined)
      .filter(Boolean).join('\n');
  }
  if (provider === 'claude_chat') {
    return claudeResponse.parse(payload).content.filter(part => part.type === 'text').map(part => part.text).join('\n');
  }
  return zenResponse.parse(payload).choices[0]?.message.content ?? '';
}

function upstreamError(status: number): ChatProviderError {
  if (status === 401 || status === 403) return new ChatProviderError('CHAT_PROVIDER_CREDENTIAL_REJECTED', 403);
  if (status === 402) return new ChatProviderError('CHAT_PROVIDER_QUOTA_EXHAUSTED', 402);
  if (status === 404 || status === 400) return new ChatProviderError('CHAT_PROVIDER_REQUEST_REJECTED', 422);
  if (status === 429) return new ChatProviderError('CHAT_PROVIDER_RATE_OR_QUOTA_LIMIT', 429);
  return new ChatProviderError('CHAT_PROVIDER_UNAVAILABLE', 502);
}

export async function sendProviderChat(
  provider: ChatProvider,
  apiKey: string,
  messages: ChatMessage[],
  options: { fetchImpl?: typeof fetch; maxTokens?: number } = {},
) {
  const { endpoint, model } = CHAT_PROVIDERS[provider];
  const maxTokens = options.maxTokens ?? 1024;
  if (!Number.isSafeInteger(maxTokens) || maxTokens < 1 || maxTokens > 4096) {
    throw new ChatProviderError('CHAT_INVALID_TOKEN_LIMIT', 400);
  }
  if (!apiKey.trim()) throw new ChatProviderError('CHAT_PROVIDER_CREDENTIAL_REQUIRED', 403);
  const validated = chatInput.safeParse({ provider, messages });
  if (!validated.success) throw new ChatProviderError('INVALID_CHAT_INPUT', 400);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  let body: Record<string, unknown>;
  if (provider === 'claude_chat') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2026-10-21';
    body = { model, messages, max_tokens: maxTokens };
  } else {
    headers.authorization = `Bearer ${apiKey}`;
    body = provider === 'openai_chat'
      ? { model, input: messages, store: false, max_output_tokens: maxTokens }
      : { model, messages, max_tokens: maxTokens, stream: false };
  }

  const signal = AbortSignal.timeout(45_000);
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(endpoint, {
      method: 'POST', headers, body: JSON.stringify(body), signal, redirect: 'error',
    });
  } catch {
    throw signal.aborted ? new ChatProviderError('CHAT_PROVIDER_TIMEOUT', 504)
      : new ChatProviderError('CHAT_PROVIDER_UNAVAILABLE', 502);
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw upstreamError(response.status);
  }
  let text: string;
  try {
    text = responseText(provider, await response.json()).trim();
  } catch {
    throw signal.aborted ? new ChatProviderError('CHAT_PROVIDER_TIMEOUT', 504)
      : new ChatProviderError('CHAT_PROVIDER_RESPONSE_INVALID', 502);
  }
  if (!text) throw new ChatProviderError('CHAT_PROVIDER_NO_TEXT', 502);
  return { provider, model, message: text.slice(0, 8000) };
}
