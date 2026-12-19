import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadCockpit() {
  const code = readFileSync('public/dashboard.js', 'utf8');
  const elements = new Map<string, any>();
  const mk = (id: string) => {
    const el: any = { id, textContent: '', hidden: false, disabled: false, dataset: {}, style: {}, addEventListener() {} };
    elements.set(id, el);
    return el;
  };
  for (const id of ['owner-workspace','owner-stop','owner-health','owner-stop-control','stop-deactivate','stop-activate','live-badge','greeting']) mk(id);
  const sandbox: any = {
    globalThis: {},
    document: {
      getElementById: (id: string) => elements.get(id) || null,
      querySelector: () => null,
      addEventListener() {},
    },
    window: { innerWidth: 1200 },
    sessionStorage: { getItem: () => null, setItem() {} },
    Date,
    console,
  };
  vm.runInNewContext(code, sandbox, { filename: 'dashboard.js' });
  return { cockpit: sandbox.globalThis.ownerCockpit, elements };
}

describe('owner cockpit STOP frontend consistency', () => {
  const app = readFileSync('public/app.js', 'utf8');
  const dash = readFileSync('public/dashboard.js', 'utf8');

  it('uses the selected workspace (not first workspace) for profile role/name', () => {
    expect(app).toContain("state.workspaces.find((w) => w.id === state.workspaceId) || null");
    expect(app).not.toContain("const workspace = state.workspaces[0];");
  });

  it('lands on overview/Kommandozentrale after auth and session restore; setup remains accessible', () => {
    // afterAuth() and boot() must default to overview (command center), not setup.
    const afterAuth = app.slice(app.indexOf('async function afterAuth()'), app.indexOf('async function handleLogin('));
    expect(afterAuth).toContain('await loadView("overview")');
    expect(afterAuth).not.toContain('await loadView("setup")');
    const boot = app.slice(app.indexOf('async function boot()'));
    expect(boot).toContain('await loadView("overview")');
    // setup remains reachable via nav and explicit actions
    expect(app).toContain('case "setup":');
    const html = readFileSync('public/index.html', 'utf8');
    expect(html).toContain('data-view="setup"');
    expect(html).toContain('data-view="overview"');
  });

  it('fails closed in source when snapshot is missing/stale/unknown for current workspace', () => {
    expect(dash).toContain('snapshot.workspaceId === workspace.id');
    // German UI labels are present in the runtime-rendered string
    expect(dash).toContain('AKTIV');
    expect(dash).toContain('NICHT AKTIV');
    expect(dash).toContain('only render ACTIVE/INACTIVE when backend snapshot is confirmed');
    expect(dash).toContain("const can_activate = (role === 'OWNER' || role === 'ADMIN') && is_inactive");
    expect(dash).toContain("const can_deactivate = role === 'OWNER' && is_active");
  });

  it('renders workspace-scoped STOP and hides controls for unknown/stale snapshot (behavioral)', () => {
    const { cockpit, elements } = loadCockpit();
    // stale snapshot (different workspace) must fail closed
    cockpit.shell({ id: 'u1' }, { id: 'ws-a', name: 'QA A', role: 'ADMIN' }, { workspaceId: 'ws-b', stop: { active: false } });
    expect(elements.get('owner-workspace')!.textContent).toBe('Workspace: QA A');
    expect(elements.get('owner-stop')!.textContent).toBe('STOP: UNBEKANNT');
    expect(elements.get('stop-activate')!.hidden).toBe(true);
    expect(elements.get('stop-deactivate')!.hidden).toBe(true);

    // confirmed active snapshot for selected workspace: ADMIN may activate? no, active means no activate; OWNER-only deactivate hidden
    cockpit.shell({ id: 'u1' }, { id: 'ws-a', name: 'QA A', role: 'ADMIN' }, { workspaceId: 'ws-a', stop: { active: true }, status: { db: true } });
    expect(elements.get('owner-stop')!.textContent).toBe('STOP: AKTIV');
    expect(elements.get('stop-activate')!.hidden).toBe(true);
    expect(elements.get('stop-deactivate')!.hidden).toBe(true); // ADMIN cannot deactivate

    // confirmed inactive snapshot for selected workspace: ADMIN can activate
    cockpit.shell({ id: 'u1' }, { id: 'ws-a', name: 'QA A', role: 'ADMIN' }, { workspaceId: 'ws-a', stop: { active: false }, status: { db: true } });
    expect(elements.get('owner-stop')!.textContent).toBe('STOP: NICHT AKTIV');
    expect(elements.get('stop-activate')!.hidden).toBe(false);
    expect(elements.get('stop-deactivate')!.hidden).toBe(true);

    // OWNER can deactivate when active
    cockpit.shell({ id: 'u1' }, { id: 'ws-a', name: 'QA A', role: 'OWNER' }, { workspaceId: 'ws-a', stop: { active: true }, status: { db: true } });
    expect(elements.get('stop-activate')!.hidden).toBe(true);
    expect(elements.get('stop-deactivate')!.hidden).toBe(false);

    // MEMBER never sees write actions
    cockpit.shell({ id: 'u1' }, { id: 'ws-a', name: 'QA A', role: 'MEMBER' }, { workspaceId: 'ws-a', stop: { active: false }, status: { db: true } });
    expect(elements.get('stop-activate')!.hidden).toBe(true);
    expect(elements.get('stop-deactivate')!.hidden).toBe(true);
  });
});
