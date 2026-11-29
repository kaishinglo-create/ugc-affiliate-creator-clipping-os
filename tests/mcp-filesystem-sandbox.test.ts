import {it,expect,vi} from 'vitest';
import {mcpFilesystemLaunch} from '../src/mcp-filesystem-sandbox.js';
it('preserves compatibility only in off mode',()=>{
 const launch={command:'/usr/bin/node',args:[]};
 expect(mcpFilesystemLaunch(launch,'/tmp/test','off')).toEqual(launch);
 expect(()=>mcpFilesystemLaunch(launch,'/tmp/test','invalid')).toThrow('MCP_FILESYSTEM_SANDBOX_UNAVAILABLE');
});
it('rejects broad root in required Linux mode',()=>{
 if(process.platform!=='linux')return;
 vi.stubEnv('MCP_SANDBOX_CODE_ROOT','/');
 try{expect(()=>mcpFilesystemLaunch({command:'/usr/bin/node',args:[]},'/tmp/test','required')).toThrow('MCP_SANDBOX_ROOT_TOO_BROAD');}
 finally{vi.unstubAllEnvs();}
});
