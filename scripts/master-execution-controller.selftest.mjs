import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

const repo = process.cwd();
const ctl = path.join(repo,'scripts/master-execution-controller.mjs');
function tmp(){ return fs.mkdtempSync(path.join(os.tmpdir(),'mctl-')); }
function write(p,o){ fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p, JSON.stringify(o,null,2)); }
function baseState(tasks, extra={}){
  const byStatus={NOT_STARTED:0,IN_PROGRESS:0,IMPLEMENTED_UNVERIFIED:0,PARTIAL:0,VERIFIED_PASS:0,VERIFIED_FAIL:0,BLOCKED:0,OWNER_APPROVAL_REQUIRED:0};
  for(const t of tasks) byStatus[t.status]++;
  return { stateRevision:0, currentCheckpoint:null, currentTask:null, blockers:[], checkpoints:[], summary:{totalTasks:tasks.length, byStatus}, tasks, ...extra };
}
function run(args, cwd=repo){ const r=spawnSync('node',[ctl,...args],{cwd,encoding:'utf8'}); return {code:r.status, out:r.stdout.trim(), err:r.stderr.trim(), json: tryj(r.stdout.trim()||r.stderr.trim())}; }
function tryj(s){ try{return JSON.parse(s)}catch{return null} }
const results=[]; function t(name, fn){ try{ const r=fn(); results.push({name, pass:!!r.pass, detail:r.detail||null}); } catch(e){ results.push({name, pass:false, detail:String(e.stack||e)}); } }
const owner = {decisions:[{id:'OD-001',decision:'APPROVED'},{id:'OD-007',decision:'NOT_APPROVED_FOR_EXECUTION'}]};

t('selects valid P0 task first',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([
 {id:'A',phase:'X',status:'NOT_STARTED',priority:'P1',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
 {id:'B',phase:'X',status:'NOT_STARTED',priority:'P0',description:'b',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
])); const r=run(['next','--state',s]); return {pass:r.code===0 && r.json.next.id==='B', detail:r.json}; });

t('unmet dependency prevents task selection',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([
 {id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:['B'],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
 {id:'B',phase:'X',status:'NOT_STARTED',priority:'P0',description:'b',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
])); const r=run(['next','--state',s]); return {pass:r.code===0 && r.json.next.id==='B', detail:r.json}; });

t('missing dependency ID is detected',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:['NOPE'],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
 const r=run(['validate','--state',s]); return {pass:r.code!==0 && JSON.stringify(r.json).includes('dependency missing'), detail:r.json}; });

t('dependency cycle is detected',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([
 {id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:['B'],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
 {id:'B',phase:'X',status:'NOT_STARTED',priority:'P0',description:'b',dependencies:['A'],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
])); const r=run(['validate','--state',s]); return {pass:r.code!==0 && JSON.stringify(r.json).includes('cycle'), detail:r.json}; });

t('self-dependency is detected',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:['A'],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
 const r=run(['validate','--state',s]); return {pass:r.code!==0 && JSON.stringify(r.json).includes('self dependency'), detail:r.json}; });

t('missing owner approval blocks gated task',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'OWNER_APPROVAL_REQUIRED',priority:'P0',description:'needs owner',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],ownerApprovalRequired:true,executionApproval:{scope:'OWNER_APPROVAL_REQUIRED',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'NOT_APPLICABLE',productionRelease:'PRODUCTION_RELEASE_NOT_APPROVED'}}]));
 const r=run(['next','--state',s], d); return {pass:r.code===0 && r.json.next===null, detail:r.json}; });

t('unknown approval status blocks via validation/selection context',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'task',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],executionApproval:{scope:'',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'NOT_APPLICABLE',productionRelease:'PRODUCTION_RELEASE_NOT_APPROVED'}}]));
 const r=run(['explain','A','--state',s], d); return {pass:r.code===0 && r.json.selectable===false && JSON.stringify(r.json).includes('missing/unknown'), detail:r.json}; });

t('external live action without approval is blocked',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'publish now to live provider',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],executionApproval:{scope:'SCOPE_APPROVED',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'EXTERNAL_ACTION_NOT_APPROVED',productionRelease:'PRODUCTION_RELEASE_NOT_APPROVED'}}]));
 const r=run(['explain','A','--state',s], d); return {pass:r.code===0 && r.json.selectable===false && JSON.stringify(r.json.gateReasons).includes('External/live action blocked'), detail:r.json}; });

t('structured approval: unknown/missing fields block claim',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'safe local verify',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],approval:{actionType:'verify',executionScope:'local',requiredApprovals:[],externalSideEffects:[],requiresDownload:false,productionImpact:'none'}}]));
 const r=run(['claim','A','--state',s,'--owner','tester'], d); return {pass:r.code!==0 && JSON.stringify(r.json).includes('Structured approval blocked') && JSON.stringify(r.json).includes('requiredSecurityGates'), detail:r.json}; });

t('structured approval: misleading text but structured local verify is allowed',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'publish deploy oauth now but actually local test proof',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],approval:{actionType:'verify',executionScope:'local',requiredApprovals:[],externalSideEffects:[],requiresDownload:false,productionImpact:'none',requiredSecurityGates:[]}}]));
 const r=run(['explain','A','--state',s], d); return {pass:r.code===0 && r.json.selectable===true && r.json.gatesOk===true, detail:r.json}; });

t('structured approval: mixed scope blocks claim',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'mixed task',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],approval:{actionType:'implement',executionScope:'mixed',requiredApprovals:['OD-006'],externalSideEffects:['publish'],requiresDownload:false,productionImpact:'none',requiredSecurityGates:[]}}]));
 const r=run(['claim','A','--state',s,'--owner','tester'], d); return {pass:r.code!==0 && JSON.stringify(r.json).includes('mixed must be split'), detail:r.json}; });

t('selection prefers verification/remediation over new implementation at same priority',()=>{ const d=tmp(); const s=path.join(d,'state.json');
 write(s, baseState([
  {id:'N1',phase:'X',status:'NOT_STARTED',priority:'P0',description:'new impl',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
  {id:'V1',phase:'X',status:'IMPLEMENTED_UNVERIFIED',priority:'P0',description:'verify',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
  {id:'P1',phase:'X',status:'PARTIAL',priority:'P0',description:'partial',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']},
 ]));
 const r=run(['next','--state',s]); return {pass:r.code===0 && r.json.next.id==='V1', detail:r.json}; });


t('local publish/media no-dispatch verification task is NOT blocked as external execution',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'STOP No-Dispatch for publishing/media/discovery/provider families. Prove no network/process dispatch when STOP active for publishing, media download, discovery, provider calls.',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],executionApproval:{scope:'SCOPE_APPROVED',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'EXTERNAL_ACTION_NOT_APPROVED',productionRelease:'PRODUCTION_RELEASE_NOT_APPROVED'}}]));
 const r=run(['explain','A','--state',s], d); return {pass:r.code===0 && r.json.selectable===true && r.json.gatesOk===true, detail:r.json}; });

t('model download without approval is blocked',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'download model and install runtime package',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],executionApproval:{scope:'SCOPE_APPROVED',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'DOWNLOAD_NOT_APPROVED',productionRelease:'NOT_APPLICABLE'}}]));
 const r=run(['explain','A','--state',s], d); return {pass:r.code===0 && r.json.selectable===false && JSON.stringify(r.json.gateReasons).includes('download'), detail:r.json}; });

t('production release without approval is blocked',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'deploy release to production now',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],executionApproval:{scope:'SCOPE_APPROVED',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'NOT_APPLICABLE',productionRelease:'PRODUCTION_RELEASE_NOT_APPROVED'}}]));
 const r=run(['explain','A','--state',s], d); return {pass:r.code===0 && r.json.selectable===false && JSON.stringify(r.json.gateReasons).includes('Production release/deploy blocked'), detail:r.json}; });

t('scope approval does not create external execution approval',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'connect live oauth account now',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],executionApproval:{scope:'SCOPE_APPROVED',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'EXTERNAL_ACTION_NOT_APPROVED',productionRelease:'PRODUCTION_RELEASE_NOT_APPROVED'}}]));
 const r=run(['explain','A','--state',s], d); return {pass:r.code===0 && r.json.selectable===false, detail:r.json}; });

t('missing evidence prevents VERIFIED_PASS',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'IN_PROGRESS',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:['missing.md'],nextAction:'n',requiredTests:['t']}]));
 const r=run(['complete','A','--state',s,'--status','VERIFIED_PASS']); return {pass:r.code!==0 && JSON.stringify(r.json).includes('evidence'), detail:r.json}; });

t('invalid status transition is prevented',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
 const r=run(['complete','A','--state',s,'--status','VERIFIED_PASS']); return {pass:r.code!==0 && JSON.stringify(r.json).includes('Invalid transition'), detail:r.json}; });

t('blocked task is not auto-completed',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'BLOCKED',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
 const r=run(['complete','A','--state',s,'--status','VERIFIED_PASS']); return {pass:r.code!==0, detail:r.json}; });

t('corrupted state prevents execution',()=>{ const d=tmp(); const s=path.join(d,'state.json'); fs.writeFileSync(s,'{broken'); const r=run(['next','--state',s]); return {pass:r.code!==0 && JSON.stringify(r.json).includes('Invalid JSON'), detail:r.json}; });

t('concurrent controllers cannot claim same task (lock)',()=>{ const d=tmp(); const s=path.join(d,'state.json'); const lock=s+'.lock.json'; write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
 write(lock,{taskId:'OTHER',owner:'someone',pid:999999,command:'claim',createdAt:new Date().toISOString(),nonce:'x'});
 const r=run(['claim','A','--state',s,'--owner','tester'], d); return {pass:r.code!==0 && JSON.stringify(r.json).includes('Lock exists'), detail:r.json}; });

t('stale state revision prevents overwrite',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
 const r=run(['claim','A','--state',s,'--owner','tester','--expected-revision','99'], d); return {pass:r.code!==0 && JSON.stringify(r.json).includes('revision mismatch'), detail:r.json}; });

t('process interruption does not corrupt state (atomic write) and recovery is controlled',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(s, baseState([{id:'A',phase:'X',status:'IN_PROGRESS',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
 const lock=s+'.lock.json'; write(lock,{taskId:'A',owner:'someone',pid:999999,command:'claim',createdAt:new Date(Date.now()-3600000).toISOString(),nonce:'x'});
 const r1=run(['recover','--state',s], d); const r2=run(['recover','--state',s,'--force','true','--stale-minutes','1'], d); const st=JSON.parse(fs.readFileSync(s,'utf8'));
 return {pass:r1.code!==0 && r2.code===0 && st.tasks[0].status==='IN_PROGRESS' && !fs.existsSync(lock), detail:{r1:r1.code,r2:r2.code,status:st.tasks[0].status}}; });

t('valid task can be claimed, checkpointed, completed and summary recomputed',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'safe local task',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],executionApproval:{scope:'SCOPE_APPROVED',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'NOT_APPLICABLE',productionRelease:'PRODUCTION_RELEASE_NOT_APPROVED'}}]));
 const r1=run(['claim','A','--state',s,'--owner','tester'], d); const r2=run(['checkpoint','A','--state',s,'--owner','tester','--note','cp1'], d); const r3=run(['complete','A','--state',s,'--owner','tester','--status','IMPLEMENTED_UNVERIFIED','--note','done'], d);
 const st=JSON.parse(fs.readFileSync(s,'utf8')); return {pass:r1.code===0&&r2.code===0&&r3.code===0&&st.tasks[0].status==='IMPLEMENTED_UNVERIFIED'&&st.summary.byStatus.IMPLEMENTED_UNVERIFIED===1&&st.summary.byStatus.NOT_STARTED===0, detail:{codes:[r1.code,r2.code,r3.code],summary:st.summary}}; });

t('removed safety-gate edges do not bypass explicit production gate',()=>{ const d=tmp(); const s=path.join(d,'state.json'); write(path.join(d,'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json'), owner);
 write(s, baseState([{id:'REL',phase:'T',status:'NOT_STARTED',priority:'P0',description:'deploy release to production now',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t'],executionApproval:{scope:'SCOPE_APPROVED',localImplementation:'LOCAL_IMPLEMENTATION_APPROVED',externalAction:'NOT_APPLICABLE',productionRelease:'PRODUCTION_RELEASE_NOT_APPROVED'}}]));
 const r=run(['explain','REL','--state',s], d); return {pass:r.code===0 && r.json.selectable===false && r.json.depsOk===true && r.json.gatesOk===false, detail:r.json}; });


t('import-tasks dry-run validates and does not mutate state',()=>{
  const d=tmp(); const s=path.join(d,'state.json'); const f=path.join(d,'import.json');
  write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
  write(f,{tasks:[{id:'B',phase:'X',status:'NOT_STARTED',priority:'P1',description:'b',dependencies:['A'],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]});
  const before=fs.readFileSync(s,'utf8');
  const r=run(['import-tasks','--file',f,'--state',s,'--dry-run','true'], d);
  const after=fs.readFileSync(s,'utf8');
  return {pass:r.code===0 && r.json.ok===true && r.json.dryRun===true && r.json.addedCount===1 && before===after, detail:r.json};
});

t('import-tasks rejects invalid schema',()=>{
  const d=tmp(); const s=path.join(d,'state.json'); const f=path.join(d,'import.json');
  write(s, baseState([]));
  write(f,{tasks:[{id:'B',phase:'X',status:'NOT_STARTED',description:'b',dependencies:[],acceptanceCriteria:['x'],evidence:[] /* missing nextAction */}]});
  const r=run(['import-tasks','--file',f,'--state',s,'--dry-run','true'], d);
  return {pass:r.code!==0 && JSON.stringify(r.json).includes('missing nextAction'), detail:r.json};
});

t('import-tasks rejects duplicate IDs in import file',()=>{
  const d=tmp(); const s=path.join(d,'state.json'); const f=path.join(d,'import.json');
  write(s, baseState([]));
  const task={id:'B',phase:'X',status:'NOT_STARTED',priority:'P1',description:'b',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n'};
  write(f,{tasks:[task, {...task}]});
  const r=run(['import-tasks','--file',f,'--state',s,'--dry-run','true'], d);
  return {pass:r.code!==0 && JSON.stringify(r.json).includes('duplicate id in import file'), detail:r.json};
});

t('import-tasks rejects conflicting existing ID and missing dependency',()=>{
  const d=tmp(); const s=path.join(d,'state.json'); const f=path.join(d,'import.json');
  write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
  write(f,{tasks:[{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'DIFFERENT',dependencies:['NOPE'],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]});
  const r=run(['import-tasks','--file',f,'--state',s,'--dry-run','true'], d);
  return {pass:r.code!==0 && JSON.stringify(r.json).includes('already exists with different content'), detail:r.json};
});

t('import-tasks is idempotent for identical existing task and rejects revision conflict',()=>{
  const d=tmp(); const s=path.join(d,'state.json'); const f=path.join(d,'import.json');
  const task={id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']};
  write(s, baseState([task]));
  write(f,{tasks:[task]});
  const r1=run(['import-tasks','--file',f,'--state',s,'--dry-run','true'], d);
  const r2=run(['import-tasks','--file',f,'--state',s,'--dry-run','false','--expected-revision','99'], d);
  return {pass:r1.code===0 && r1.json.skippedCount===1 && r1.json.addedCount===0 && r2.code!==0 && JSON.stringify(r2.json).includes('revision mismatch'), detail:{r1:r1.json,r2:r2.json}};
});

t('import-tasks non-dry-run mutates only temp copy atomically and preserves valid state',()=>{
  const d=tmp(); const s=path.join(d,'state.json'); const f=path.join(d,'import.json');
  write(s, baseState([{id:'A',phase:'X',status:'NOT_STARTED',priority:'P0',description:'a',dependencies:[],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]));
  write(f,{tasks:[{id:'B',phase:'X',status:'NOT_STARTED',priority:'P1',description:'b',dependencies:['A'],acceptanceCriteria:['x'],evidence:[],nextAction:'n',requiredTests:['t']}]});
  const r=run(['import-tasks','--file',f,'--state',s,'--dry-run','false','--expected-revision','0'], d);
  const st=JSON.parse(fs.readFileSync(s,'utf8'));
  return {pass:r.code===0 && r.json.addedCount===1 && st.tasks.length===2 && st.summary.totalTasks===2 && st.stateRevision===1 && st.checkpoints.some(c=>c.type==='import_tasks'), detail:{r:r.json,rev:st.stateRevision,cp:st.checkpoints.length}};
});

const pass=results.filter(r=>r.pass).length; const fail=results.filter(r=>!r.pass);
console.log(JSON.stringify({pass,fail:fail.length,total:results.length,failures:fail,results},null,2));
process.exit(fail.length?1:0);
