import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { archiveEnvelope, backupKey, decryptArchive } from './phase-j-backup-crypto.mjs';
import { verifyBackup } from './phase-j-backup-verify.mjs';

const name = 'ugc-restore-' + randomUUID();
const env = { PATH: process.env.PATH, HOME: process.env.HOME };
function run(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { env, stdio: [input ? 'pipe' : 'ignore', 'ignore', 'ignore'] });
    const timer = setTimeout(() => child.kill('SIGKILL'), 300000);
    const completion = new Promise((ok, fail) => {
      child.once('error', fail);
      child.once('close', code => code === 0 ? ok() : fail(new Error('DOCKER_COMMAND_FAILED')));
    });
    Promise.all([completion, input ? pipeline(input, child.stdin) : Promise.resolve()])
      .then(resolve, error => { child.kill(); reject(error); }).finally(() => clearTimeout(timer));
  });
}
async function main() {
  if (process.argv.length !== 3 || process.env.PHASE_J_RESTORE_DRILL !== '1') throw new Error('EXPLICIT_DRILL_REQUIRED');
  const file = process.argv[2], key = backupKey();
  await verifyBackup(file, key);
  let created = false;
  try {
    await run(['create','--name',name,'--network','none','--memory','1g','--cpus','1','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:16']);
    created = true;
    await run(['start',name]);
    let ready = false;
    for (let i=0;i<30;i++) {
      try { await run(['exec',name,'pg_isready','-U','postgres']); ready=true; break; }
      catch { await new Promise(resolve => setTimeout(resolve,1000)); }
    }
    if (!ready) throw new Error('DRILL_NOT_READY');
    await run(['exec',name,'createdb','-U','postgres','ugc_drill']);
    const {iv,tag,start,end}=archiveEnvelope(file);
    const input=createReadStream(file,{start,end}).pipe(decryptArchive(key,iv,tag));
    await run(['exec','-i',name,'pg_restore','-U','postgres','-d','ugc_drill','--no-owner','--no-privileges','--exit-on-error'],input);
    await run(['exec',name,'psql','-U','postgres','-d','ugc_drill','-v','ON_ERROR_STOP=1','-c','SELECT count(*) FROM "Workspace"; SELECT count(*) FROM "Job"; SELECT count(*) FROM "AuditEvent";']);
  } finally {
    if (created) await run(['rm','-f','-v',name]);
  }
  console.log(JSON.stringify({restoreVerified:true,scope:'disposable_container',productionChanged:false}));
}
main().catch(()=>{console.error('RESTORE_DRILL_FAILED');process.exitCode=1;});
