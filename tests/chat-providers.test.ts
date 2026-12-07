import { describe, expect, it, vi } from 'vitest';
import { CHAT_PROVIDERS, chatInput, sendProviderChat, type ChatProvider } from '../src/chat-providers.js';

const messages = [{ role: 'user' as const, content: 'Hallo' }];

describe('interactive chat providers', () => {
  it.each([
    ['openai_chat', { output: [{ type: 'message', content: [{ type: 'output_text', text: 'Antwort' }] }] },
      { authorization: 'Bearer fixture-key' }, { input: messages, store: false, max_output_tokens: 1024 }],
    ['claude_chat', { content: [{ type: 'text', text: 'Antwort' }] },
      { 'x-api-key': 'fixture-key', 'anthropic-version': '2026-10-21' }, { messages, max_tokens: 1024 }],
    ['opencode_go_chat', { choices: [{ message: { content: 'Antwort' } }] },
      { authorization: 'Bearer fixture-key' }, { messages, max_tokens: 1024, stream: false }],
    ['opencode_chat', { choices: [{ message: { content: 'Antwort' } }] },
      { authorization: 'Bearer fixture-key' }, { messages, max_tokens: 1024, stream: false }],
  ] as const)('uses the official request format for %s', async (name, body, headers, request) => {
    const provider: ChatProvider = name;
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body));
    await expect(sendProviderChat(provider, 'fixture-key', messages, { fetchImpl })).resolves.toEqual({
      provider, model: CHAT_PROVIDERS[provider].model, message: 'Antwort',
    });
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe(CHAT_PROVIDERS[provider].endpoint);
    expect(options).toMatchObject({ method: 'POST', headers, redirect: 'error' });
    expect(JSON.parse(String(options?.body))).toEqual({ model: CHAT_PROVIDERS[provider].model, ...request });
  });

  it('rejects custom endpoints, tool roles and oversized history', () => {
    expect(chatInput.safeParse({ provider: 'claude_chat', messages }).success).toBe(true);
    expect(chatInput.safeParse({ provider: 'claude_chat', messages, endpoint: 'https://example.com' }).success).toBe(false);
    expect(chatInput.safeParse({ provider: 'claude_chat', messages: [{ role: 'tool', content: 'Hallo' }] }).success).toBe(false);
    expect(chatInput.safeParse({ provider: 'claude_chat', messages: [{ role: 'user', content: 'x'.repeat(8001) }] }).success).toBe(false);
  });

  it('rejects invalid provider inputs before any billable network call', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    await expect(sendProviderChat('opencode_go_chat', 'fixture-key', messages, { fetchImpl, maxTokens: 4097 }))
      .rejects.toMatchObject({ message: 'CHAT_INVALID_TOKEN_LIMIT', status: 400 });
    await expect(sendProviderChat('opencode_go_chat', '', messages, { fetchImpl }))
      .rejects.toMatchObject({ message: 'CHAT_PROVIDER_CREDENTIAL_REQUIRED', status: 403 });
    await expect(sendProviderChat('opencode_go_chat', 'fixture-key',
      [{ role: 'assistant', content: 'Invalid ordering' }], { fetchImpl }))
      .rejects.toMatchObject({ message: 'INVALID_CHAT_INPUT', status: 400 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('returns a sanitized error on credential rejection and never retries a billable request', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('fixture-key private error', { status: 401 }));
    await expect(sendProviderChat('openai_chat', 'fixture-key', messages, { fetchImpl }))
      .rejects.toMatchObject({ message: 'CHAT_PROVIDER_CREDENTIAL_REJECTED', status: 403 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
