import { describe, expect, it, vi } from 'vitest';
import { resolvePublishingCredentials } from '../src/api-integration-center/service.js';

const { findCredential, findConnection } = vi.hoisted(() => ({
  findCredential: vi.fn(),
  findConnection: vi.fn(),
}));

vi.mock('../lib/db.js', () => ({
  withWorkspaceTransaction: async (_workspaceId: string, operation: (tx: unknown) => unknown) =>
    operation({
      apiCredential: { findUnique: findCredential },
      apiConnection: { findUnique: findConnection },
    }),
}));

describe('Publishing credential blockers', () => {
  it.each([
    { connection: { enabled: true }, error: 'NOT_CONFIGURED' },
    { connection: { enabled: false }, error: 'PROVIDER_DISABLED' },
  ])('reports $error and blocks fallback for a connection without credentials', async ({ connection, error }) => {
    findCredential.mockResolvedValue(null);
    findConnection.mockResolvedValue(connection);

    await expect(resolvePublishingCredentials('workspace', 'youtube')).resolves.toMatchObject({
      source: 'none',
      blocked: true,
      error,
      env: {},
    });
  });
});
