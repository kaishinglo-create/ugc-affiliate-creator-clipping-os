import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, stat, rm, chmod, symlink, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alerts, persist } from './phase-j-observe.mjs';
const report={host:{memoryBytes:{free:9,total:100},filesystemBytes:{available:10,total:100}},workspaces:[{workspaceId:'a',quotas:[{name:'ai_requests',exhausted:true}],incidents:{criticalOpen:1},jobs:{deadLetter:1}}]};
test('alerts are scoped and threshold is exclusive',()=>{
  assert.deepEqual(alerts(report).map(a=>a.code),['HOST_MEMORY_LOW','QUOTA_EXHAUSTED','CRITICAL_INCIDENT','DEAD_LETTER']);
});
test('history retains at most 288 private records',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ugc-history-'));
  try{
    for(let i=0;i<290;i++) await persist(dir,report);
    const files=await readdir(dir);
    assert.equal(files.length,288);
    const file=join(dir,files[0]);
    assert.equal((await stat(file)).mode & 0o777,0o600);
    assert.deepEqual(JSON.parse(await readFile(file,'utf8')).alerts,alerts(report));
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('history rejects public directories and symlink destinations',async()=>{
  const root=await mkdtemp(join(tmpdir(),'ugc-history-security-'));
  try {
    const target=join(root,'target');
    await mkdir(target,{mode:0o700});
    await chmod(target,0o755);
    await assert.rejects(persist(target,report),/HISTORY_DIR_NOT_PRIVATE/);
    await chmod(target,0o700);
    const alias=join(root,'alias');
    await symlink(target,alias);
    await assert.rejects(persist(alias,report),/HISTORY_DIR_NOT_PRIVATE/);
    assert.deepEqual(await readdir(target),[]);
    await persist(target,report);
    const files=await readdir(target);
    assert.equal(files.length,1);
    assert.match(files[0],/\.json$/);
    assert.deepEqual(JSON.parse(await readFile(join(target,files[0]),'utf8')).report,report);
  } finally { await rm(root,{recursive:true,force:true}); }
});
