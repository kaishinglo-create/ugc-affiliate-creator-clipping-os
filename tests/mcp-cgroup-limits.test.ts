import {it,expect} from 'vitest';
import {mcpCgroupLaunch} from '../src/mcp-cgroup-limits.js';
it('wraps connector in bounded transient service and clears manager environment',()=>{
 const launch=mcpCgroupLaunch({command:'/usr/bin/node',args:['/srv/server.mjs']},{HOME:'/tmp/private'},'required','linux',()=>{});
 expect(launch.command).toBe('/usr/bin/systemd-run');
 expect(launch.args).toContain('--property=MemoryMax=768M');
 expect(launch.args).toContain('--property=KillMode=control-group');
 expect(launch.args.slice(-5)).toEqual(['/usr/bin/env','-i','HOME=/tmp/private','/usr/bin/node','/srv/server.mjs']);
});
it('rejects unavailable required mode',()=>{
 expect(()=>mcpCgroupLaunch({command:'/usr/bin/node',args:[]},{},'required','linux',()=>{throw Error();})).toThrow('MCP_CGROUP_LIMITS_UNAVAILABLE');
});
