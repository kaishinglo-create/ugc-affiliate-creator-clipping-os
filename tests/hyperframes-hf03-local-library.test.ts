import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SkillManifestSchema } from '../src/render-pipeline-contracts.js';

const manifest = JSON.parse(readFileSync(new URL('../skills/hyperframes/manifest.json', import.meta.url), 'utf8')) as {
  library: string;
  libraryVersion: string;
  contractVersion: string;
  skills: unknown[];
};

const skillFiles = [
  'composition', 'timeline', 'typography', 'subtitles', 'motion-graphics',
  'audio-sync', 'transitions', 'vertical-video', 'longform-video', 'qa',
];

describe('HF-03 local-only HyperFrames skill library', () => {
  it('uses valid HF-04 manifests for all ten skills', () => {
    expect(manifest.contractVersion).toBe('hf.v1');
    expect(manifest.skills).toHaveLength(10);
    for (const skill of manifest.skills) {
      expect(SkillManifestSchema.safeParse(skill).success).toBe(true);
    }
  });

  it('documents explicit input/output and safety boundaries for each skill', () => {
    for (const slug of skillFiles) {
      const content = readFileSync(new URL(`../skills/hyperframes/skills/${slug}/SKILL.md`, import.meta.url), 'utf8');
      expect(content).toMatch(/^## Inputs$/m);
      expect(content).toMatch(/^## Outputs$/m);
      expect(content).toMatch(/^## Free-only limits$/m);
      expect(content).toMatch(/^## Rights and safety boundaries$/m);
      expect(content).toMatch(/^## Execution boundary$/m);
      expect(content).toMatch(/network|API/i);
      expect(content).toMatch(/rights|license/i);
    }
  });

  it('keeps skills non-executable and independent of installed services', () => {
    for (const skill of manifest.skills as Array<{ allowedTools: string[]; dependencies: string[]; securityBoundaries: string[] }>) {
      expect(skill.allowedTools).toEqual([]);
      expect(skill.dependencies).toEqual([]);
      expect(skill.securityBoundaries.some((boundary) => /no network/i.test(boundary))).toBe(true);
    }
  });
});
