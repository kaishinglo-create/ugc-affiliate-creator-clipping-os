import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, stat, rm } from 'node:fs/promises';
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
