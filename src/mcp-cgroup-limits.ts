/**
 * K.2 optional cgroup resource profile for MCP child processes.
 *
 * Default `off`: no runtime dependency and no behaviour change. `required`
 * wraps the launch in a bounded systemd transient unit and fails closed when
 * systemd-run is unavailable or the platform is not Linux. This is an opt-in
 * hardening profile, not proof of OS-level sandboxing on every host.
 */
import { accessSync, constants } from 'node:fs';

type Launch = { command: string; args: string[] };

export function mcpCgroupLaunch(
  launch: Launch,
  env: NodeJS.ProcessEnv,
  mode = process.env.MCP_CGROUP_LIMITS ?? 'off',
  platform = process.platform,
  check: (path: string) => void = (path) => { accessSync(path, constants.X_OK); },
): Launch {
  if (mode === 'off') return launch;
  if (mode !== 'required' || platform !== 'linux') throw new Error('MCP_CGROUP_LIMITS_UNAVAILABLE');
  const runner = '/usr/bin/systemd-run';
  try {
    check(runner);
  } catch {
    throw new Error('MCP_CGROUP_LIMITS_UNAVAILABLE');
  }
  const cleanEnv = Object.entries(env)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    .map(([key, value]) => `${key}=${value}`);
  return {
    command: runner,
    args: [
      '--user', '--wait', '--pipe', '--quiet', '--collect', '--service-type=exec',
      '--property=MemoryMax=768M', '--property=MemorySwapMax=0', '--property=TasksMax=64',
      '--property=CPUQuota=100%', '--property=RuntimeMaxSec=90',
      '--property=KillMode=control-group', '--property=TimeoutStopSec=5',
      '--', '/usr/bin/env', '-i', ...cleanEnv, launch.command, ...launch.args,
    ],
  };
}
