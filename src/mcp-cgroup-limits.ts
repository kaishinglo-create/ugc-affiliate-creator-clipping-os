import {accessSync,constants} from 'node:fs';
type Launch={command:string;args:string[]};
export function mcpCgroupLaunch(launch:Launch,mode=process.env.MCP_CGROUP_LIMITS??'off',platform=process.platform,check=(p:string)=>accessSync(p,constants.X_OK)):Launch{
 if(mode==='off')return launch;
 if(mode!=='required'||platform!=='linux')throw new Error('MCP_CGROUP_LIMITS_UNAVAILABLE');
 const runner='/usr/bin/systemd-run';
 try{check(runner);}catch{throw new Error('MCP_CGROUP_LIMITS_UNAVAILABLE');}
 return {command:runner,args:['--user','--wait','--pipe','--quiet','--collect','--service-type=exec','--property=MemoryMax=768M','--property=MemorySwapMax=0','--property=TasksMax=64','--property=CPUQuota=100%','--property=RuntimeMaxSec=90','--property=KillMode=control-group','--property=TimeoutStopSec=5','--',launch.command,...launch.args]};
}
