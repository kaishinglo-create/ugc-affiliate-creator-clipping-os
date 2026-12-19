// Eight-role UGC business unit dry-run. All outputs are SIMULATED.
const stages = [
  ['supervisor', { goal: 'Kampagne', approvalRequired: true }],
  ['product-analyst', { productScore: 85, audience: 'Tech-Käufer' }],
  ['creative-strategist', { positioning: 'Qualität', hooks: ['A', 'B', 'C'] }],
  ['script-writer', { script: 'SIMULATED_SCRIPT', scenes: 4 }],
  ['voice-producer', { voice: 'SIMULATED_VOICE', audio: 'test-voice.aac' }],
  ['video-producer', { composition: 'UgcProductAd', output: 'SIMULATED_MP4' }],
  ['quality-controller', { result: 'SIMULATED_PASS', checks: ['text', 'audio', 'duration'] }],
  ['finance-controller', { estimatedCostCents: 0, marginState: 'UNKNOWN' }],
] as const;
console.log(JSON.stringify({ mode: 'SIMULATED_NO_MODEL_CONNECTION', agents: stages.map(s => s[0]), stages }));
