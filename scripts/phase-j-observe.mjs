import { mkdir, writeFile, readdir, unlink, lstat, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function alerts(report) {
  const result = [];
  const host = report.host;
  if (host.memoryBytes.free / host.memoryBytes.total < 0.1) result.push({code:'HOST_MEMORY_LOW'});
  if (host.filesystemBytes.available / host.filesystemBytes.total < 0.1) result.push({code:'HOST_DISK_LOW'});
  for (const w of report.workspaces) {
    for (const q of w.quotas) if (q.exhausted) result.push({code:'QUOTA_EXHAUSTED',workspaceId:w.workspaceId,quota:q.name});
    if (w.incidents.criticalOpen > 0) result.push({code:'CRITICAL_INCIDENT',workspaceId:w.workspaceId});
    if (w.jobs.deadLetter > 0) result.push({code:'DEAD_LETTER',workspaceId:w.workspaceId});
  }
  return result;
}
export async function persist(dir, report) {
  await mkdir(dir,{recursive:true,mode:0o700});
  const info = await lstat(dir);
  if (!info.isDirectory() || (info.mode & 0o077) !== 0 || (process.getuid && info.uid !== process.getuid())) throw new Error('HISTORY_DIR_NOT_PRIVATE');
  const filename = new Date().toISOString().replaceAll(':','-')+'-'+randomUUID()+'.json';
  const record = {report,alerts:alerts(report)};
  const temporary = join(dir, '.'+filename+'.tmp');
  try {
    await writeFile(temporary,JSON.stringify(record),{flag:'wx',mode:0o600});
    await rename(temporary,join(dir,filename));
  } finally { await unlink(temporary).catch(()=>{}); }
  const files=(await readdir(dir)).filter(n=>/^\d{4}-\d{2}-\d{2}T[\d.-]+Z-[a-f0-9-]{36}\.json$/.test(n)).sort();
  for(const old of files.slice(0,-288)) await unlink(join(dir,old));
  return record.alerts;
}
async function main(){
  const ids=process.argv.slice(2);
  if(!ids.length || ids.length>100 || ids.some(id=>!/^[A-Za-z0-9_-]{1,64}$/.test(id))) throw new Error('INVALID_INVENTORY');
  const dir=process.env.PHASE_J_HISTORY_DIR;
  if(!dir) throw new Error('HISTORY_DIR_REQUIRED');
  const report=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['scripts/phase-j-status.mjs',...ids],{stdio:['ignore','pipe','ignore']});
    let output='',overflow=false;
    const timer=setTimeout(()=>child.kill('SIGKILL'),60000);
    child.stdout.on('data',chunk=>{output+=chunk;if(output.length>2_000_000){overflow=true;child.kill('SIGKILL');}});
    child.on('error',reject);
    child.on('close',code=>{clearTimeout(timer);if(code!==0||overflow)return reject(new Error('OBSERVATION_FAILED'));try{resolve(JSON.parse(output));}catch(e){reject(e);}});
  });
  console.log(JSON.stringify({alerts:await persist(dir,report)}));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) main().catch(()=>{console.error('PHASE_J_OBSERVE_FAILED');process.exitCode=1;});
