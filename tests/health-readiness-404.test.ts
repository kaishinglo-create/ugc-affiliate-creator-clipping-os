import 'dotenv/config';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../src/index.js';

describe('health/readiness/404 contracts', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildServer();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /ready reports readiness via a real database probe', async () => {
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ready' });
  });

  it('unknown /api/* path returns a structured JSON 404', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/definitely-not-a-route' });
    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body && typeof body === 'object').toBe(true);
    expect(typeof body.error).toBe('string');
  });

  it('central error handler returns a JSON error object', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: {} });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'INVALID_INPUT' });
  });
});
