import {accessSync,constants} from 'node:fs';
import {isAbsolute} from 'node:path';

export function mcpLaunch(command:string,args:string[],mode=process.env.MCP_RESOURCE_LIMITS??'off',platform=process.platform,check=(path:string)=>accessSync(path,constants.X_OK)){
 if(!isAbsolute(command))throw new Error('MCP_EXECUTABLE_NOT_ABSOLUTE');
 if(mode==='off')return {command,args};
 if(mode!=='required'||platform!=='linux')throw new Error('MCP_RESOURCE_LIMITS_UNAVAILABLE');
 const limiter='/usr/bin/prlimit';
 try{check(limiter);}catch{throw new Error('MCP_RESOURCE_LIMITS_UNAVAILABLE');}
 // V8 reserves substantial virtual address space; this is not a resident RAM cap.
 return {command:limiter,args:['--cpu=60:60','--nofile=256:256','--fsize=67108864:67108864','--core=0:0','--',command,...args]};
}
