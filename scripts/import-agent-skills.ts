import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { AGENT_REGISTRY } from '../src/agent-registry.js';
import { createSkill, listSkills, SKILL_KEY_RE } from '../src/skill-registry.js';
import { createSkillVersion, listSkillVersions, versionHash } from '../src/skill-versioning.js';
import { evaluateSkillBehaviour } from '../src/skill-runtime.js';

const catalogSchema = z.array(z.object({
  key: z.string().regex(SKILL_KEY_RE),
  name: z.string().min(1).max(120),
  description: z.string().min(1).max(500),
  capability: z.string().regex(SKILL_KEY_RE),
  definition: z.object({
    catalog: z.literal('ugc-agent-skills'),
    agentKey: z.string(),
    inputs: z.string().min(1),
    output: z.string().min(1),
    steps: z.array(z.string()).min(1),
    checklist: z.array(z.string().min(1)).min(2),
  }),
})).min(1);

async function main() {
  const [target, ...extra] = process.argv.slice(2);
  if (!target || extra.length || (target !== '--check' && !/^[A-Za-z0-9_-]{1,64}$/.test(target))) {
    throw new Error('Usage: node --import tsx scripts/import-agent-skills.ts <workspace-id|--check>');
  }
  const skills = catalogSchema.parse(JSON.parse(await readFile(new URL('../skills/ugc-agent-skills.json', import.meta.url), 'utf8')));
  const keys = new Set(skills.map((skill) => skill.key));
  if (keys.size !== skills.length) throw new Error('Duplicate catalog keys');
  for (const { key, capability, definition } of skills) {
    if (!Object.hasOwn(AGENT_REGISTRY, definition.agentKey)
      || capability !== key || !key.startsWith(definition.agentKey + '.')
      || !evaluateSkillBehaviour(definition).ok) {
      throw new Error('Invalid catalog skill: ' + key);
    }
  }
  const agentCount = new Set(skills.map((skill) => skill.definition.agentKey)).size;
  if (target === '--check') {
    console.log(JSON.stringify({ validated: keys.size, agents: agentCount }));
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');

  const existing = new Map((await listSkills(target)).map((row) => [row.key, row]));
  let created = 0;
  let skipped = 0;
  for (const skill of skills) {
    const expectedHash = versionHash(1, skill.definition, []);
    let row = existing.get(skill.key);
    if (row && versionHash(1, row.definition, []) !== expectedHash) {
      skipped++;
      continue;
    }
    row ??= await createSkill(target, skill);
    const versions = await listSkillVersions(target, row.id);
    if (versions.length) {
      skipped++;
      continue;
    }
    await createSkillVersion(target, row.id, { version: 1, payload: skill.definition, dependencies: [] });
    created++;
  }
  console.log(JSON.stringify({ draftVersionsCreated: created, skipped, agents: agentCount }));
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Skill catalog import failed');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
