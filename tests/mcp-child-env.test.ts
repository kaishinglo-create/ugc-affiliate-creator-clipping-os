import {it,expect} from 'vitest';
import {stat,access} from 'node:fs/promises';
import {withIsolatedMcpEnvironment} from '../src/mcp-child-env.js';
it('uses a private temporary home without inherited secrets and cleans up on failure',async()=>{
 let home='';
 await expect(withIsolatedMcpEnvironment(async env=>{
  home=env.HOME!;
  expect(home).not.toBe(process.env.HOME);
  expect((await stat(home)).mode & 0o777).toBe(0o700);
  expect(Object.keys(env).sort()).toEqual(['HOME','TMPDIR','XDG_CONFIG_HOME','XDG_CACHE_HOME','XDG_DATA_HOME','PATH','LANG'].sort());
  throw new Error('test failure');
 })).rejects.toThrow('test failure');
 await expect(access(home)).rejects.toThrow();
});
