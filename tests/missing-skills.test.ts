import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const names = ['voice', 'avatar', 'translation', 'compliance', 'rights-management'];
describe('five completed skill gaps', () => {
  it('declares version, schema, permissions, errors and cost checks', () => {
    for (const n of names) {
      const s = readFileSync(`skills/${n}/SKILL.md`, 'utf8');
      for (const token of ['version:', 'status: LOCAL_SIMULATED_ADAPTER', 'Input:', 'Output:', 'Permissions:', 'Error handling:', 'Cost check:', 'Tests:', 'Evaluation:']) {
        expect(s, `${n} missing ${token}`).toContain(token);
      }
    }
  });
  it('does not claim live provider execution', () => {
    for (const n of names) {
      const s = readFileSync(`skills/${n}/SKILL.md`, 'utf8');
      expect(s).toContain('no external paid call');
      expect(s).toContain('simulated=true');
    }
  });
});
