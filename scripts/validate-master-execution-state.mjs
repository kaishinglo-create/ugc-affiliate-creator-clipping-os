import fs from 'node:fs';

const path = process.argv[2] || 'UGC_OS_MASTER_EXECUTION_STATE.json';
const j = JSON.parse(fs.readFileSync(path, 'utf8'));
const allowed = new Set(['NOT_STARTED','IN_PROGRESS','IMPLEMENTED_UNVERIFIED','PARTIAL','VERIFIED_PASS','VERIFIED_FAIL','BLOCKED','OWNER_APPROVAL_REQUIRED']);
const errors = [];
if (!Array.isArray(j.tasks)) errors.push('tasks must be array');
const ids = new Set();
const counts = Object.fromEntries([...allowed].map(k => [k,0]));
for (const [i,t] of (j.tasks||[]).entries()) {
  const where = `tasks[${i}](${t?.id ?? 'no-id'})`;
  for (const k of ['id','phase','status','description','dependencies','acceptanceCriteria','evidence','nextAction']) {
    if (!(k in t)) errors.push(`${where} missing ${k}`);
  }
  if (typeof t.id !== 'string' || !t.id.trim()) errors.push(`${where} invalid id`);
  if (ids.has(t.id)) errors.push(`${where} duplicate id`);
  ids.add(t.id);
  if (!allowed.has(t.status)) errors.push(`${where} invalid status ${t.status}`);
  if (!Array.isArray(t.dependencies)) errors.push(`${where} dependencies must be array`);
  if (!Array.isArray(t.acceptanceCriteria)) errors.push(`${where} acceptanceCriteria must be array`);
  if (!Array.isArray(t.evidence)) errors.push(`${where} evidence must be array`);
  counts[t.status] = (counts[t.status] || 0) + 1;
}
const summary = j.summary || {};
if (summary.totalTasks !== j.tasks?.length) errors.push(`summary.totalTasks=${summary.totalTasks} != ${j.tasks?.length}`);
for (const k of allowed) {
  const actual = counts[k] || 0;
  const declared = summary.byStatus?.[k];
  if (declared !== actual) errors.push(`summary.byStatus.${k}=${declared} != ${actual}`);
}
if (errors.length) {
  console.error('INVALID');
  for (const e of errors) console.error('- ' + e);
  process.exit(1);
}
console.log('VALID');
console.log(JSON.stringify({totalTasks:j.tasks.length, byStatus:counts}, null, 2));
