import {it,expect} from 'vitest';
import {mcpLaunch} from '../src/mcp-resource-limits.js';
it('uses fixed prlimit arguments without shell interpretation',()=>{
 const launch=mcpLaunch('/usr/bin/node',['/srv/server.mjs','--query'],'required','linux',()=>{});
 expect(launch.command).toBe('/usr/bin/prlimit');
 expect(launch.args).toEqual(['--cpu=60:60','--nofile=256:256','--fsize=67108864:67108864','--core=0:0','--','/usr/bin/node','/srv/server.mjs','--query']);
});
it('fails closed if required limits are unavailable',()=>{
 expect(()=>mcpLaunch('/usr/bin/node',[],'required','linux',()=>{throw Error();})).toThrow('MCP_RESOURCE_LIMITS_UNAVAILABLE');
 expect(()=>mcpLaunch('/usr/bin/node',[],'required','darwin')).toThrow('MCP_RESOURCE_LIMITS_UNAVAILABLE');
 expect(()=>mcpLaunch('node',[],'off')).toThrow('MCP_EXECUTABLE_NOT_ABSOLUTE');
 expect(mcpLaunch('/usr/bin/node',[],'off')).toEqual({command:'/usr/bin/node',args:[]});
});
