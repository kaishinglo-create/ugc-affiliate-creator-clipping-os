import { describe, expect, it } from 'vitest';
import { mcpCgroupLaunch } from '../src/mcp-cgroup-limits.js';

describe('K.2 optional cgroup resource profile', () => {
  it('is a no-op by default and never adds a runtime dependency', () => {
    const launch = { command: '/usr/bin/node', args: ['server.mjs'] };
    expect(mcpCgroupLaunch(launch, { HOME: '/tmp' }, 'off', 'linux', () => { throw new Error('must not check'); })).toBe(launch);
  });

  it('wraps required mode in a bounded transient unit with a clean environment', () => {
    const launch = mcpCgroupLaunch({ command: '/usr/bin/node', args: ['/srv/server.mjs'] }, { HOME: '/tmp/private' }, 'required', 'linux', () => {});
    expect(launch.command).toBe('/usr/bin/systemd-run');
    for (const arg of ['--property=MemoryMax=768M', '--property=TasksMax=64', '--property=KillMode=control-group', '--property=RuntimeMaxSec=90']) {
      expect(launch.args).toContain(arg);
    }
    expect(launch.args.slice(-5)).toEqual(['/usr/bin/env', '-i', 'HOME=/tmp/private', '/usr/bin/node', '/srv/server.mjs']);
  });

  it('fails closed when the required profile is unavailable', () => {
    expect(() => mcpCgroupLaunch({ command: 'x', args: [] }, {}, 'required', 'linux', () => { throw new Error('missing'); }))
      .toThrow('MCP_CGROUP_LIMITS_UNAVAILABLE');
    expect(() => mcpCgroupLaunch({ command: 'x', args: [] }, {}, 'required', 'darwin', () => {}))
      .toThrow('MCP_CGROUP_LIMITS_UNAVAILABLE');
  });
});
