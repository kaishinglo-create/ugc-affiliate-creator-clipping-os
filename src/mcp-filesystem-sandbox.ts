import {accessSync,constants,realpathSync,existsSync} from 'node:fs';
import {dirname,isAbsolute,relative} from 'node:path';

export function mcpNetworkNamespaceArgs(mode:string,filesystemMode:string):string[]{
 if(mode==='shared')return [];
 if(mode!=='offline'||filesystemMode!=='required')throw new Error('MCP_NETWORK_POLICY_UNAVAILABLE');
 return ['--unshare-net'];
}

export function mcpFilesystemLaunch(launch:{command:string;args:string[]},home:string,mode=process.env.MCP_FILESYSTEM_SANDBOX??'off'){
 const networkArgs=mcpNetworkNamespaceArgs(process.env.MCP_NETWORK_MODE??'shared',mode);
 if(mode==='off')return launch;
 if(mode!=='required'||process.platform!=='linux')throw new Error('MCP_FILESYSTEM_SANDBOX_UNAVAILABLE');
 const root=process.env.MCP_SANDBOX_CODE_ROOT??'';
 if(!isAbsolute(root)||!isAbsolute(home))throw new Error('MCP_SANDBOX_ROOT_REQUIRED');
 const code=realpathSync(root);
 // Do not expose a whole home directory or the application repository by default.
 if(code==='/'||code==='/home'||code==='/root'||code===process.env.HOME||code===process.cwd())throw new Error('MCP_SANDBOX_ROOT_TOO_BROAD');
 const bwrap='/usr/bin/bwrap';
 try{accessSync(bwrap,constants.X_OK);}catch{throw new Error('MCP_FILESYSTEM_SANDBOX_UNAVAILABLE');}
 const args=[...networkArgs,'--die-with-parent','--new-session','--unshare-pid','--unshare-ipc','--unshare-uts','--cap-drop','ALL','--proc','/proc','--dev','/dev','--tmpfs','/tmp'];
 for(const path of ['/usr','/lib','/lib64','/bin','/etc/ssl/certs','/etc/resolv.conf','/etc/hosts','/etc/nsswitch.conf']){
  if(existsSync(path))args.push('--ro-bind',path,path);
 }
 const nodeDir=dirname(realpathSync(process.execPath));
 if(relative('/usr',nodeDir).startsWith('..'))args.push('--ro-bind',nodeDir,nodeDir);
 args.push('--ro-bind',code,code,'--bind',home,home,'--chdir',home,'--',launch.command,...launch.args);
 return {command:bwrap,args};
}
