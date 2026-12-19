import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export const DEFAULT_QUERY = 'creator video clipping workflow';
const WORKER_FLAG = '--worker';
const CURSOR_FLAG = '--cursor';
const OPTION_TERMINATOR = '--';

/**
 * Parse the client's own argv tail into the MCP call parameters.
 *
 * `args` is the argument list *after* the script name, i.e. `process.argv.slice(2)`,
 * so `args[0]` is `process.argv[2]`. The contract matches what `src/discovery.ts`
 * emits: `['--', <query>, ('--cursor', <cursor>)?, '--worker']`.
 *
 * - `--` separator tokens are skipped wherever they appear and are never used
 *   as the query. Options stay recognised after the separator because the issuer
 *   emits `['--', <query>, ('--cursor', <cursor>)?, '--worker']`.
 * - `--worker` is a flag and is recognised anywhere in the argument list.
 * - `--cursor <value>` consumes the next argument; a trailing `--cursor` yields
 *   `cursor: undefined`.
 * - The first remaining positional argument is the query; without one the
 *   historical default query is used.
 *
 * @param {string[]} [args] argv tail (`process.argv.slice(2)`)
 * @returns {{ query: string, cursor: string | undefined, worker: boolean }}
 */
export function parseClientArgs(args = []) {
  const tokens = Array.isArray(args) ? args : [];
  let cursor;
  let worker = false;
  let query;

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === OPTION_TERMINATOR) continue;
    if (token === WORKER_FLAG) {
      worker = true;
      continue;
    }
    if (token === CURSOR_FLAG) {
      const value = tokens[index + 1];
      if (value !== undefined) {
        cursor = value;
        index += 1;
      }
      continue;
    }
    if (query === undefined) query = token;
  }

  return { query: query ?? DEFAULT_QUERY, cursor, worker };
}

function isMainModule() {
  const entry = process.argv[1];
  return Boolean(entry) && fileURLToPath(import.meta.url) === resolve(entry);
}

async function main() {
  const { query, cursor, worker } = parseClientArgs(process.argv.slice(2));

  const networkEnv = {};
  for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'NODE_USE_ENV_PROXY', 'NODE_EXTRA_CA_CERTS']) {
    if (process.env[key] !== undefined) networkEnv[key] = process.env[key];
  }

  const client = new Client({ name: 'ugc-api-anything-smoke', version: '0.1.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('./server.mjs', import.meta.url))],
    env: networkEnv,
  });

  try {
    await client.connect(transport, { timeout: 10_000 });
    const { tools } = await client.listTools({}, { timeout: 5_000 });
    if (tools.length !== 1 || tools[0].name !== 'youtube_search') throw new Error('Unexpected tool list');
    const result = await client.callTool(
      { name: 'youtube_search', arguments: { query, ...(cursor ? { cursor } : {}) } },
      undefined,
      { timeout: 30_000 },
    );
    const response = result.structuredContent;
    if (worker) {
      if (result.isError || !response) throw new Error('Invalid MCP response');
      console.log(JSON.stringify(response));
    } else if (result.isError || response?.ok !== true || response.tier !== 1 ||
        !Array.isArray(response.candidates) || response.candidates.length === 0) {
      throw new Error(`Search did not return Tier 1 candidates (${response?.reason ?? response?.class ?? 'empty_or_invalid'})`);
    } else {
      console.log(JSON.stringify(response, null, 2));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

if (isMainModule()) await main();
