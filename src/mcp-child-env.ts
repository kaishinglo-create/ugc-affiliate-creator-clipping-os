import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';

export function isolatedMcpEnvironment(home:string):NodeJS.ProcessEnv{
 return {HOME:home,TMPDIR:home,XDG_CONFIG_HOME:home,XDG_CACHE_HOME:home,XDG_DATA_HOME:home,PATH:dirname(process.execPath)+':/usr/bin:/bin',LANG:'C.UTF-8'};
}
export async function withIsolatedMcpEnvironment<T>(run:(env:NodeJS.ProcessEnv)=>Promise<T>):Promise<T>{
 const home=await mkdtemp(join(tmpdir(),'ugc-mcp-'));
 try{return await run(isolatedMcpEnvironment(home));}
 finally{await rm(home,{recursive:true,force:true});}
}
