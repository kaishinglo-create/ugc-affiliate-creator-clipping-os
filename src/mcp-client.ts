/**
 * Minimal Model Context Protocol (MCP) client over stdio.
 *
 * The discovery worker needs to talk to the API Anything pilot as a real MCP
 * peer: `initialize` handshake, `tools/list`, then `tools/call`. A one-shot
 * child process that prints JSON is not an MCP connection, so this client
 * implements the newline-delimited JSON-RPC 2.0 transport directly instead of
 * pulling the MCP SDK into the server dependency tree.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';

export const MCP_PROTOCOL_VERSION = '2025-06-18';

export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: unknown;
}

export interface McpContentBlock {
  type: string;
  text?: string;
}

export interface McpToolResult {
  isError: boolean;
  structuredContent?: unknown;
  content: McpContentBlock[];
}

export interface McpStdioClientOptions {
  /** Executable that starts the MCP server (usually `process.execPath`). */
  command: string;
  args?: string[];
  /** Environment for the child process; callers pass an allow-list. */
  env?: NodeJS.ProcessEnv;
  clientName?: string;
  clientVersion?: string;
  /** Timeout for the initialize handshake. */
  connectTimeoutMs?: number;
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

const MAX_MESSAGE_BYTES = 2 * 1024 * 1024;
const MAX_PENDING = 32;

export class McpStdioClient {
  private nextId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private buffer = '';
  private readonly decoder = new StringDecoder('utf8');
  private closed = false;

  private constructor(private readonly child: ChildProcess) {
    child.stdout?.on('data', (chunk: Buffer) => {
      if (this.closed) return;
      this.buffer += this.decoder.write(chunk);
      let end: number;
      while ((end = this.buffer.indexOf('\n')) >= 0) {
        const line = this.buffer.slice(0, end);
        this.buffer = this.buffer.slice(end + 1);
        if (Buffer.byteLength(line) > MAX_MESSAGE_BYTES) { this.close(); return; }
        this.handleLine(line);
        if (this.closed) return;
      }
      if (Buffer.byteLength(this.buffer) > MAX_MESSAGE_BYTES) this.close();
    });
    child.stderr?.resume();
    child.stdin?.on('error', () => this.close());
    child.stdout?.on('error', () => this.close());
    child.once('exit', () => this.close());
    child.once('error', () => this.close());
  }

  static async connect(options: McpStdioClientOptions): Promise<McpStdioClient> {
    const child = spawn(options.command, options.args ?? [], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: options.env ?? {},
    });
    const client = new McpStdioClient(child);
    try {
    const handshake = await client.request('initialize', {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: {
        name: options.clientName ?? 'ugc-api-anything-worker',
        version: options.clientVersion ?? '0.1.0',
      },
    }, options.connectTimeoutMs ?? 10_000);
    if (!handshake || typeof handshake !== 'object' || (handshake as {protocolVersion?:unknown}).protocolVersion !== MCP_PROTOCOL_VERSION) throw new Error('MCP_PROTOCOL_UNSUPPORTED');
    client.notify('notifications/initialized');
    return client;
    } catch (error) {
      client.close();
      throw error;
    }
  }

  private handleLine(line: string): void {
    const trimmed = line.trim();
    if (!trimmed) return;
    let message: any;
    try {
      message = JSON.parse(trimmed);
    } catch {
      return;
    }
    if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0') { this.close(); return; }
    if (typeof message.method === 'string') {
      // Server-initiated request or notification. This client exposes no
      // capabilities, so only acknowledge requests to keep the server moving.
      if (message.id !== undefined && message.id !== null) {
        this.write({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'Method not found' } });
      }
      return;
    }
    if (!message || typeof message.id !== 'number') return;
    const request = this.pending.get(message.id);
    if (!request) return;
    this.pending.delete(message.id);
    clearTimeout(request.timer);
    if (message.error) {
      request.reject(new Error('MCP_RPC_ERROR'));
    } else {
      request.resolve(message.result);
    }
  }

  private write(message: unknown): void {
    const stdin = this.child.stdin;
    if (this.closed || !stdin?.writable) { this.close(); return; }
    const payload = JSON.stringify(message);
    if (Buffer.byteLength(payload) > MAX_MESSAGE_BYTES || stdin.writableLength > MAX_MESSAGE_BYTES) { this.close(); return; }
    stdin.write(`${payload}\n`);
  }

  request(method: string, params?: unknown, timeoutMs = 15_000): Promise<unknown> {
    if (this.closed) return Promise.reject(new Error('MCP_CLIENT_CLOSED'));
    if (this.pending.size >= MAX_PENDING) return Promise.reject(new Error('MCP_PENDING_LIMIT'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`MCP_TIMEOUT: ${method}`));
      }, Math.max(1, timeoutMs));
      timer.unref?.();
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.write({ jsonrpc: '2.0', id, method, ...(params === undefined ? {} : { params }) });
      } catch {
        this.close();
      }
    });
  }

  notify(method: string, params?: unknown): void {
    this.write({ jsonrpc: '2.0', method, ...(params === undefined ? {} : { params }) });
  }

  async listTools(): Promise<McpTool[]> {
    const result: any = await this.request('tools/list', {});
    if (!Array.isArray(result?.tools) || result.tools.length > 256 || result.tools.some((tool: any) => !tool || typeof tool.name !== 'string' || !/^[A-Za-z0-9_.-]{1,128}$/.test(tool.name))) throw new Error('MCP_INVALID_TOOL_LIST');
    if (new Set(result.tools.map((tool: McpTool) => tool.name)).size !== result.tools.length) throw new Error('MCP_DUPLICATE_TOOL');
    return result.tools;
  }

  async callTool(name: string, args: Record<string, unknown>, timeoutMs = 30_000): Promise<McpToolResult> {
    if (!/^[A-Za-z0-9_.-]{1,128}$/.test(name)) throw new Error('MCP_INVALID_TOOL_NAME');
    const result: any = await this.request('tools/call', { name, arguments: args }, timeoutMs);
    if (!result || typeof result !== 'object' || !Array.isArray(result.content)) throw new Error('MCP_INVALID_TOOL_RESULT');
    return {
      isError: result?.isError === true,
      structuredContent: result?.structuredContent,
      content: Array.isArray(result?.content) ? result.content : [],
    };
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.buffer = '';
    for (const request of this.pending.values()) {
      clearTimeout(request.timer);
      request.reject(new Error('MCP_CLIENT_CLOSED'));
    }
    this.pending.clear();
    this.child.stdin?.destroy();
    this.child.stdout?.destroy();
    this.child.stderr?.destroy();
    if (this.child.exitCode === null && this.child.signalCode === null) {
      this.child.kill('SIGTERM');
      const timer = setTimeout(() => {
        if (this.child.exitCode === null && this.child.signalCode === null) this.child.kill('SIGKILL');
      }, 1000);
      timer.unref();
      this.child.once('exit', () => clearTimeout(timer));
    }
  }
}
