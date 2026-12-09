import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const app = readFileSync('public/app.js', 'utf8');
const backend = readFileSync('src/index.ts', 'utf8');
const dashboard = readFileSync('public/dashboard.js', 'utf8');
function harness(active: boolean, snapshot: any = null) {
  const state = { user: {}, workspaceId: 'a', data: { ownerSnapshot: snapshot } };
  const api = vi.fn(async (_path: string, _opts?: unknown) => ({ active }));
  const render = vi.fn();
  const toast = vi.fn();
  let click: any;
  const document = { addEventListener: (event: string, fn: any) => { if (event === 'click') click = fn; } };
  // Execute the actual STOP dispatcher, excluding unrelated action registrations.
  const start = app.indexOf('async function wireEvents()');
  const end = app.indexOf('      if (name === "setup-refresh")', start);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  runInNewContext(app.slice(start, end) + '} catch (err) { throw err; } }); }\nwireEvents();', {
    state, api, render, toast, document, window: { confirm: () => true }, errorText: String
  });
  const action = (name: string) => click({ target: { closest: (selector: string) => selector === '[data-action]' ? { dataset: { action: name } } : null } });
  return { state, api, render, toast, action };
}
describe('STOP regression', () => {
  for (const action of ['activate', 'deactivate']) {
    it('guards the '+action+' endpoint', () => {
      const start = backend.indexOf("app.post('/api/security/kill-switch/"+action+"'");
      expect(start).toBeGreaterThanOrEqual(0);
      expect(backend.slice(start, start+400)).toContain('!requireOperatorRole(ctx, reply)');
    });
  }
  it('does not destructure the STOP object as an array', () => {
    expect(app).not.toContain('const [stop] = await api');
  });
  for (const active of [true, false]) {
    it('executes STOP handler and renders active='+active, async () => {
      const h = harness(active);
      const action = active ? 'activate' : 'deactivate';
      await h.action('stop-'+action);
      expect(h.api).toHaveBeenNthCalledWith(1, '/api/security/kill-switch/'+action, { method: 'POST', body: JSON.stringify({reason: active ? 'owner_activation' : 'owner_deactivation'}) });
      expect(h.state.data.ownerSnapshot).toEqual({workspaceId:'a', stop:{active}});
      const element = {textContent:'', dataset:{}};
      runInNewContext(dashboard + '\nownerCockpit.shell(true, {id:"a",name:"A"}, snapshot)', {snapshot:h.state.data.ownerSnapshot, document:{getElementById:(id:string)=>id==='owner-stop'?element:null,querySelector:()=>null}});
      expect(element.textContent).toBe(active?'STOP: AKTIV':'STOP: NICHT AKTIV');
    });
  }
  it('rejects stale response after workspace switch', async () => {
    const h = harness(true);
    h.api.mockImplementationOnce(async () => { h.state.workspaceId='b'; return {active:true}; });
    await h.action('stop-activate');
    expect(h.state.data.ownerSnapshot).toBeNull();
    expect(h.render).not.toHaveBeenCalled();
  });
  it('marks STOP unknown on network failure', async () => {
    const h = harness(true, {workspaceId:'a',stop:{active:false}});
    h.api.mockRejectedValueOnce(new Error('offline'));
    await h.action('stop-activate');
    expect(h.state.data.ownerSnapshot.stop).toBeNull();
    expect(h.toast).toHaveBeenCalled();
  });
  it('suppresses duplicate submissions while pending', async () => {
    const h = harness(true);
    let resolve!: (value:{active:boolean})=>void;
    h.api.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
    const first=h.action('stop-activate');
    await h.action('stop-activate');
    expect(h.api).toHaveBeenCalledTimes(1);
    resolve({active:true});
    await first;
    expect(h.api).toHaveBeenCalledTimes(2);
  });
});
