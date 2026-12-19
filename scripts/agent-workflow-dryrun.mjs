// P0-E: local dry-run of a five-agent affiliate campaign workflow.
// No model connection: every stage uses a deterministic local adapter and is
// marked SIMULATED. This is an orchestration test, not real AI output.
import fs from 'node:fs';
const stages = [
  { agent: 'supervisor', output: { goal: 'Affiliate-Kampagne für Tech-Produkt', approvalRequired: true } },
  { agent: 'product-research', output: { productScore: 82, targetAudience: 'Developer, 25-40', evidence: 'SIMULATED' } },
  { agent: 'script-writer', output: { hooks: ['Hook A', 'Hook B', 'Hook C'], script: 'Lokales Testskript', scenePlan: ['Intro', 'Demo', 'CTA'] } },
  { agent: 'content-producer', output: { productionOrder: 'ORDER-SIM-001', composition: 'UgcProductAd', estimatedCostCents: 0 } },
  { agent: 'quality-controller', output: { quality: 'SIMULATED_PASS', checklist: ['hook', 'cta', 'branding'] } },
];
const result = { mode: 'SIMULATED_NO_MODEL_CONNECTION', at: new Date().toISOString(), stages };
fs.mkdirSync('docs/testing/evidence/2026-12-13-final', { recursive: true });
fs.writeFileSync('docs/testing/evidence/2026-12-13-final/agent-workflow-dryrun.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ok: stages.length === 5, simulated: true, agents: stages.map(s => s.agent) }));
