import { describe, expect, it } from 'vitest';
import { McpStdioClient } from '../src/mcp-client.js';

const server = `const rl = require('node:readline').createInterface({input:process.stdin});
rl.on('line', line => {
  const m = JSON.parse(line);
  if (m.id == null) return;
  if (m.method === 'initialize') console.log(JSON.stringify({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2025-06-18'}}));
  else if (m.method === 'env') console.log(JSON.stringify({jsonrpc:'2.0',id:m.id,result:process.env.MCP_TEST_SECRET || null}));
  else if (m.method === 'error') console.log(JSON.stringify({jsonrpc:'2.0',id:m.id,error:{code:-1,message:'secret-value'}}));
  else if (m.method === 'oversize') process.stdout.write('x'.repeat(3*1024*1024));
});`;

describe('MCP transport security', () => {
  it('does not inherit parent secrets and redacts RPC errors', async () => {
    const previous = process.env.MCP_TEST_SECRET;
    process.env.MCP_TEST_SECRET = 'secret-value';
    try {
      const client = await McpStdioClient.connect({command:process.execPath,args:['-e',server]});
      try {
        expect(await client.request('env')).toBeNull();
        await expect(client.request('error')).rejects.toThrow(/^MCP_RPC_ERROR$/);
        await expect(client.request('oversize')).rejects.toThrow('MCP_CLIENT_CLOSED');
      } finally { client.close(); }
    } finally {
      if (previous === undefined) delete process.env.MCP_TEST_SECRET;
      else process.env.MCP_TEST_SECRET = previous;
    }
  });
  it('rejects failed initialization within the configured timeout', async () => {
    await expect(McpStdioClient.connect({command:process.execPath,args:['-e','setInterval(()=>{},1000)'],connectTimeoutMs:100})).rejects.toThrow('MCP_TIMEOUT');
  });
});
