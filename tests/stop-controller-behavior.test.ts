import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const app = readFileSync('public/app.js', 'utf8');
const dashboard = readFileSync('public/dashboard.js', 'utf8');
const start = app.indexOf('      if (name === "stop-activate" || name === "stop-deactivate")');
const end = app.indexOf('      if (name === "setup-refresh")', start);

function harness(initial: boolean | null = false) {
  const state = { user: {}, workspaceId: 'a', view: 'overview', data: { ownerSnapshot: initial === null ? null : { workspaceId: 'a', stop: { active: initial } } } };
  const button = { disabled: false };
  let active = initial;
  const api = vi.fn(async (path: string, _options: unknown) => { active = path.endsWith('/activate'); return { active }; });
  const loadView = vi.fn(async (_view: string) => { state.data.ownerSnapshot = { workspaceId: state.workspaceId, stop: { active: active === true } }; });
  const toast = vi.fn();
  const confirm = vi.fn(() => true);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  const execute = runInNewContext('(async function(name,a){' + app.slice(start,end) + '})', { state, api, loadView, toast, window: { confirm } });
  return { state, button, api, loadView, toast, confirm, execute: (name: string) => execute(name, button) };
}

describe('STOP controller behavior', () => {
  for (const active of [true,false]) {
    it('updates and renders STOP active='+active, async () => {
      const h = harness(!active);
      const action = active ? 'activate' : 'deactivate';
      await h.execute('stop-'+action);
      expect(h.api).toHaveBeenCalledWith('/api/security/kill-switch/'+action, {method:'POST',body:JSON.stringify({reason:'owner_control'})});
      expect(h.state.data.ownerSnapshot).toEqual({workspaceId:'a',stop:{active}});
      const element = {textContent:'',dataset:{}};
      runInNewContext(dashboard+'\nownerCockpit.shell(true,{id:"a",name:"A",role:"OWNER"},snapshot)',{snapshot:h.state.data.ownerSnapshot,document:{getElementById:(id:string)=>id==='owner-stop'?element:null,querySelector:()=>null}});
      expect(element.textContent).toBe(active?'STOP: AKTIV':'STOP: NICHT AKTIV');
      expect(h.button.disabled).toBe(false);
    });
  }
  it('rejects unknown state without mutation', async () => {
    const h = harness(null);
    await expect(h.execute('stop-deactivate')).rejects.toThrow('STOP_STATE_UNAVAILABLE');
    expect(h.api).not.toHaveBeenCalled();
  });
  it('does not refresh another workspace after mutation', async () => {
    const h = harness();
    h.api.mockImplementationOnce(async () => { h.state.workspaceId='b'; return {active:true}; });
    await h.execute('stop-activate');
    expect(h.loadView).not.toHaveBeenCalled();
    expect(h.toast).not.toHaveBeenCalled();
    expect(h.button.disabled).toBe(false);
  });
  it('restores button after failed request', async () => {
    const h = harness();
    h.api.mockRejectedValueOnce(new Error('offline'));
    await expect(h.execute('stop-activate')).rejects.toThrow('offline');
    expect(h.button.disabled).toBe(false);
    expect(h.toast).not.toHaveBeenCalled();
  });
  it('does not mutate when confirmation is cancelled', async () => {
    const h = harness();
    h.confirm.mockReturnValueOnce(false);
    await h.execute('stop-activate');
    expect(h.api).not.toHaveBeenCalled();
  });
});
