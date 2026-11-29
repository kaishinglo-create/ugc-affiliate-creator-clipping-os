import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

let root: string;
let control: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'ugc-monitor-'));
  control = path.join(root, 'docs/completion/controller');
  mkdirSync(control, { recursive: true });
  mkdirSync(path.join(root, 'scripts'));
  copyFileSync('scripts/health-monitor.sh', path.join(root, 'scripts/health-monitor.sh'));
  writeFileSync(path.join(root, 'scripts/health-scan.mjs'),
    "import { appendFileSync } from 'node:fs'; appendFileSync('calls', process.argv[2] + '\\n'); process.exit(7);");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
function run() {
  return spawnSync('bash', ['scripts/health-monitor.sh', 'workspace1', '--once'], { cwd: root }).status;
}
it('persists the host budget across failed scans and restarts', () => {
  expect(run()).toBe(7);
  expect(run()).toBe(0);
  expect(readFileSync(path.join(root, 'calls'), 'utf8')).toBe('workspace1\n');
});
it.each(['controller/STOP', 'CONTROLLER_STOP_REQUESTED'])('honors %s before reserving a scan', flag => {
  writeFileSync(path.join(root, 'docs/completion', flag), '');
  expect(run()).toBe(0);
  expect(() => readFileSync(path.join(control, 'health-monitor.last'))).toThrow();
});
it('refuses to scan with corrupt budget state', () => {
  writeFileSync(path.join(control, 'health-monitor.last'), 'invalid\n');
  expect(run()).toBe(65);
});
