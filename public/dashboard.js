/* UGC OS Owner Cockpit — Dashboard Logic
   Verbindliche Integration in app.js 2472 Zeilen (origin/main d3549c9).
   Navigation: Cockpit | Freigaben | Businessen | Betrieb | Wissen & Assistent | Governance
   Principle: "Silence means healthy" — fewer UI elements when everything is fine.
   Truth layer: IST / GESCHÄTZT / UNBEKANNT / BLOCKIERT / VERALTET for all financial/external values.
   P0: 4 KPI-Karten, feste Sidebar, sechs aufklappbare Gruppen, rechter einklappbarer Assistent.
   P1–P3: Werden nicht implementiert (bestehende Strukturen erhalten).
*/

/* ---- State ---- */
const state = {
  view: 'cockpit',
  user: null,
  workspaceId: null,
  workspaces: [],
  data: {
    systemStatus: null,
    summary: null,
    ops: null,
    incidents: [],
    recoveries: [],
    improvements: [],
    sandboxes: [],
    agents: [],
    agentTasks: [],
    publishingOverview: null,
    affiliateRevenue: null,
    affiliateLinks: [],
    analytics: null,
    analyticsSources: null,
    knowledge: null,
    controlStatus: null,
    // Business data
    products: [],
    creators: [],
    campaigns: [],
    ideas: [],
    contentPosts: [],
    // New cockpit data
    exceptions: [],       // Exception Inbox
    kpis: {},            // KPI line values (max 5)
    businessCards: [],   // Four business area cards
    approvalInbox: [],   // Freigaben Inbox
    // Truth layer states
    truthStates: new Map()  // key -> 'IST'|'GESCHÄTZT'|'UNBEKANNT'|'BLOCKIERT'|'VERALTET'
  },
  loading: false,
  error: null,
  browserSessionId: '',
  authMessage: ''
};

/* ---- API helpers ---- */
const api = (path, opts) => {
  opts = opts || {};
  const asBlob = opts.asBlob === true;
  const headers = Object.assign({}, opts.headers || {});
  if (opts.body !== undefined && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  if (state.workspaceId && !path.startsWith('/api/auth')) headers['X-Workspace-Id'] = state.workspaceId;
  const fetchOpts = Object.assign({}, opts, { credentials: 'include', headers });
  delete fetchOpts.asBlob;
  return fetch(path, fetchOpts).then(async res => {
    if (!res.ok) {
      let payload = null;
      try { payload = await res.json(); } catch {}
      const loginRequest = path === '/api/auth/login' || path === '/api/auth/signup';
      if (res.status === 401 && !loginRequest) {
        clearSession();
        render();
      }
      const err = new Error(payload && payload.error ? payload.error : (res.statusText || 'HTTP ' + res.status));
      err.status = res.status;
      err.payload = payload;
      throw err;
    }
    if (asBlob) return res.blob();
    if (res.status === 24) return null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) return res.json();
    return res.text();
  });
};

/* ---- Session management ---- */
function clearSession() {
  state.user = null;
  state.workspaceId = null;
  state.workspaces = [];
  try { localStorage.removeItem('ugc_workspaceId'); } catch {}
  state.authMessage = 'Session expired. Sign in again.';
  updateProfile();
  renderAuth();
}

function updateProfile() {
  const user = state.user;
  const workspace = state.workspaces.length ? state.workspaces.find(w => w.id === state.workspaceId) : null;
  const name = user ? (user.name || user.email || 'Workspace user') : 'Not signed in';
  const detail = user
    ? (workspace ? workspace.name + (workspace.role ? ' · ' + workspace.role : '') : 'No workspace selected')
    : 'Sign in to load workspace data';
  const nameEl = $('#profile-name'); if (nameEl) nameEl.textContent = name;
  const detailEl = $('#profile-detail'); if (detailEl) detailEl.textContent = detail;
  const avatar = $('#profile-avatar'); if (avatar) avatar.textContent = initials(name);
}

/* ---- Initialization ---- */
async function init() {
  const auth = $('#auth-container');
  const page = $('#page');
  const sidebar = $('#sidebar');
  const liveBadge = $('#live-badge');
  const crumb = $('#crumb');

  if (!auth || !page || !sidebar) return;

  // Initialize DOM references
  $ = {
    auth,
    page,
    sidebar,
    liveBadge,
    crumb,
    // Cockpit elements
    pillsPrimary: $('#pills-primary'),
    pillsSecondary: $('#pills-secondary'),
  };

  // Check auth
  const me = await api('/api/auth/me').catch(() => { state.user = null; return null; });
  if (!me || me.error === 'NOT_AUTHENTICATED') {
    renderAuth();
    return;
  }

  state.user = me.user;
  state.workspaces = me.workspaces || [];
  if (!state.workspaces.some(w => w.id === state.workspaceId)) state.workspaceId = state.workspaces.length ? state.workspaces[0].id : null;
  if (state.workspaceId) localStorage.setItem('ugc_workspaceId', state.workspaceId);
  else localStorage.removeItem('ugc_workspaceId');

  state.authMessage = '';
  updateProfile();

  // Build navigation pills
  buildNavigationPills();

  // Load initial view
  await loadView('cockpit');
}

/* ---- Navigation Pill Building ---- */
function buildNavigationPills() {
  if (!$ || !$.pillsPrimary || !$.pillsSecondary) return;

  // Primary pills - main navigation areas (6 groups per design spec)
  const primary = [
    { id: 'cockpit', label: 'Cockpit', category: 'primary' },
    { id: 'freigaben', label: 'Freigaben', category: 'primary' },
    { id: 'businessen', label: 'Businessen', category: 'primary' },
    { id: 'betrieb', label: 'Betrieb', category: 'primary' },
    { id: 'wissen', label: 'Wissen & Assistent', category: 'primary' },
    { id: 'governance', label: 'Governance', category: 'primary' }
  ];

  // Secondary pills - contextual actions (populated per view)
  const secondary = [];

  // Render primary
  $pillsPrimary.innerHTML = primary.map(p => `
    <button class="pill ${state.view === p.id ? 'active' : ''}" data-view="${p.id}" aria-label="${p.label}">${p.label}</button>
  `).join('');

  // Render secondary (empty for now, view-specific)
  $pillsSecondary.innerHTML = '';

  // Attach click handlers
  $pillsPrimary.querySelectorAll('.pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.view;
      if (state.view !== target) {
        loadView(target);
      }
    });
  });
}

/* ---- View Router ---- */
async function loadView(view) {
  if (state.loading) return;
  state.view = view;
  state.loading = true;
  state.error = null;
  render();
  try {
    // Hide all view sections first
    const page = $('#page');
    if (page) page.innerHTML = '';

    // Show navigation pills
    buildNavigationPills();

    // Update breadcrumb
    const crumb = $('#crumb');
    const titles = {
      cockpit: 'Cockpit',
      freigaben: 'Freigaben',
      businessen: 'Businessen',
      betrieb: 'Betrieb',
      wissen: 'Wissen & Assistent',
      governance: 'Governance'
    };
    if (crumb) crumb.textContent = `${state.workspaceId || '—'} / ${titles[view] || 'Cockpit'}`;

    // Load data and render based on view
    switch (view) {
      case 'cockpit': await renderCockpit(); break;
      case 'freigaben': await renderFreigaben(); break;
      case 'businessen': await renderBusinessen(); break;
      case 'betrieb': await renderbetrieb(); break;
      case 'wissen': await renderWissen(); break;
      case 'governance': await renderGovernance(); break;
    }
  } catch (e) {
    state.error = e && e.message ? e.message : 'Unknown error';
    toast('Error: ' + (state.error || ''));
    if (e && e.status === 401) return; // auth transition handled in api()
  } finally {
    state.loading = false;
    render();
  }
}

/* ---- Render: Owner Cockpit ---- */
async function renderCockpit() {
  const page = $('#page');
  if (!page) return;

  // 1. Load all data in parallel (15+ API endpoints matching new app.js)
  const [ status, summary, ops,
    incidents, recoveries, improvements, sandboxes,
    agents, agentTasks,
    publishingOverview,
    affiliateRevenue, affiliateLinks,
    analytics, analyticsSources,
    systemOperations
  ] = await Promise.all([
    api('/api/system/status').catch(() => null),
    api('/api/orchestrator/summary').catch(() => null),
    api('/api/operations/summary').catch(() => null),
    api('/api/incidents').then(r => r.incidents || []).catch(() => []),
    api('/api/recoveries').then(r => r.recoveries || []).catch(() => []),
    api('/api/improvements').then(r => r.improvements || []).catch(() => []),
    api('/api/sandboxes').then(r => r.sandboxes || []).catch(() => []),
    api('/api/agents').then(r => r.agents || []).catch(() => []),
    api('/api/agent-tasks').then(r => r.tasks || []).catch(() => []),
    api('/api/publishing/overview').catch(() => null),
    api('/api/affiliate/revenue').catch(() => null),
    api('/api/affiliate/links').then(r => r.links || []).catch(() => []),
    api('/api/analytics/summary').catch(() => null),
    api('/api/analytics/sources').catch(() => null),
    api('/api/system/operations').then(r => r.operations || []).catch(() => null)
  ]);

  state.data.systemStatus = status;
  state.data.summary = summary;
  state.data.ops = ops;
  state.data.incidents = incidents;
  state.data.recoveries = recoveries;
  state.data.improvements = improvements;
  state.data.sandboxes = sandboxes;
  state.data.agents = agents;
  state.data.agentTasks = agentTasks;
  state.data.publishingOverview = publishingOverview;
  state.data.affiliateRevenue = affiliateRevenue;
  state.data.affiliateLinks = affiliateLinks;
  state.data.analytics = analytics;
  state.data.analyticsSources = analyticsSources;
  state.data.operations = systemOperations;

  // 2. Compute Exception Inbox
  const exceptions = computeExceptionInbox(incidents, recoveries, improvements, systemOperations, affiliateRevenue, publishingOverview);
  state.data.exceptions = exceptions;

  // 3. Compute KPIs (max 5)
  const kpis = computeKpis(status, summary, ops, incidents, affiliateRevenue, publishingOverview);
  state.data.kpis = kpis;

  // 4. Compute Business Cards (4 areas)
  const businessCards = computeBusinessCards(affiliateRevenue, analytics, agents, affiliateLinks, publishingOverview);
  state.data.businessCards = businessCards;

  // 5. Compute Approval Inbox
  const approvalInbox = computeApprovalInbox(publishingOverview);
  state.data.approvalInbox = approvalInbox;

  // 6. Render
  page.innerHTML = `
    <div class="cockpit-view">
      ${renderSystemBar()}
      ${renderExceptionInbox(exceptions)}
      ${renderKpiLine(kpis)}
      ${renderBusinessCards(businessCards)}
      ${renderApprovalInbox(approvalInbox)}
    </div>
  `;
}

/* ---- Exception Inbox Logic ---- */
function computeExceptionInbox(incidents, recoveries, improvements, systemOperations, affiliateRevenue, publishingOverview) {
  const exceptions = [];

  // P0: STOP / Kill Switch related
  if (systemOperations && systemOperations.some(o => o.type === 'kill_switch' || o.type === 'stop')) {
    exceptions.push({
      id: 'stop-active',
      why: 'Kill-Switch ist aktiv',
      affected: 'Gesamter Workspace',
      evidence: 'Audit-Protokoll: globales STOP ist gesetzt',
      decision: 'STOP prüfen und gegebenenfalls deaktivieren',
      severity: 'KRITISCH',
      category: 'safety'
    });
  }

  // P1: Publishing approvals / dead letter
  if (publishingOverview) {
    const q = publishingOverview.queue || {};
    const counts = q.counts || {};
    if ((counts.DEAD_LETTER || 0) > 0) {
      exceptions.push({
        id: 'publishing-dead-letter',
        why: 'Publishing-Jobs im Dead Letter',
        affected: 'Publishing Pipeline',
        evidence: `${counts.DEAD_LETTER} Jobs benötigenRetry`,
        decision: 'Blockierte Freigaben prüfen und wiederholen',
        severity: 'KRITISCH',
        category: 'publishing'
      });
    }
    if ((counts.WAITING_FOR_APPROVAL || 0) > 0) {
      exceptions.push({
        id: 'publishing-approval-pending',
        why: 'Publishing-Freigaben warten',
        affected: 'Target Accounts',
        evidence: `${counts.WAITING_FOR_APPROVAL} ausstehende Freigaben`,
        decision: 'Freigaben bearbeiten oder ablehnen',
        severity: 'ORT',
        category: 'publishing'
      });
    }
  }

  // P2: Incidents
  if (incidents.length > 0) {
    const critical = incidents.filter(i => i.severity === 'high' || i.severity === 'critical');
    if (critical.length > 0) {
      exceptions.push({
        id: 'incidents-critical',
        why: 'KRITISCHE Incidents',
        affected: 'Systemzuverlässigkeit',
        evidence: `${critical.length} kritische Incident${critical.length > 1 ? 's' : ''}`,
        decision: 'Incidents nach Severity bearbeiten',
        severity: 'KRITISCH',
        category: 'incidents'
      });
    }
    if (incidents.length > 0 && !critical.length) {
      exceptions.push({
        id: 'incidents-minor',
        why: 'Incidents im Blick',
        affected: 'Systemzuverlässigkeit',
        evidence: `${incidents.length} offenem Incident${incidents.length > 1 ? 'e' : ''}`,
        decision: 'Status prüfen und auflösen',
        severity: 'ORT',
        category: 'incidents'
      });
    }
  }

  // P3: Agent tasks awaiting approval or error
  if (agentTasks && agentTasks.some(t => t.status === 'waiting_for_approval' || (t.error && t.error.length > 0))) {
    const pending = agentTasks.filter(t => t.status === 'waiting_for_approval');
    const withError = agentTasks.filter(t => t.error && t.error.length > 0);
    if (pending.length > 0) {
      exceptions.push({
        id: 'agent-approval-pending',
        why: 'Agentenaufgaben warten auf Freigabe',
        affected: 'Autonome Agenten',
        evidence: `${pending.length} Aufgabe${pending.length > 1 ? 'n' : ''} warten`,
        decision: 'Freigabe erteilen oder ablehnen',
        severity: 'ORT',
        category: 'agents'
      });
    }
    if (withError.length > 0) {
      exceptions.push({
        id: 'agent-tasks-error',
        why: 'Agentenaufgaben mit Fehlern',
        affected: 'Autonome Agenten',
        evidence: `${withError.length} Aufgabe(n) mit Fehler`,
        decision: 'Fehler analysieren und beheben',
        severity: 'ORT',
        category: 'agents'
      });
    }
  }

  // P4: Affiliate revenue verification
  if (affiliateRevenue) {
    const r = affiliateRevenue;
    if (r.dataAvailable && (r.revenue || 0) <= 0 && (!r.totalCommissionCents || r.totalCommissionCents <= 0)) {
      exceptions.push({
        id: 'affiliate-revenue-unknown',
        why: 'Affiliate-Revenue nicht verifiziert',
        affected: 'Umsatzattribution',
        evidence: 'Keine verifizierten Conversion-Daten vorhanden — nur gespeicherte Klicks',
        decision: 'Authentifizierung von Affiliate-Plattformen prüfen',
        severity: 'ORT',
        category: 'finance'
      });
    }
  }

  // P5: System operations warnings
  if (systemOperations && systemOperations.some(o => o.warning)) {
    systemOperations.filter(o => o.warning).forEach(op => {
      exceptions.push({
        id: `ops-${op.id}`,
        why: op.reason || 'Operations-Warnung',
        affected: op.context || 'Systembetrieb',
        evidence: op.detail || 'Betriebsdaten zeigen Abweichung',
        decision: op.action || 'Abweichung prüfen',
        severity: op.severity || 'ORT',
        category: 'operations'
      });
    });
  }

  // Sort: KRITISCH first, then ORT, then remaining
  const severityOrder = { KRITISCH: 0, ORT: 1, INFO: 2 };
  exceptions.sort((a, b) => {
    const sa = severityOrder[a.severity] ?? 99;
    const sb = severityOrder[b.severity] ?? 99;
    return sa - sb;
  });

  return exceptions;
}

/* ---- KPI Computation ---- */
function computeKpis(status, summary, ops, incidents, affiliateRevenue, publishingOverview) {
  const kpis = [];

  // Critical Exceptions: number + highest severity
  let criticalCount = 0;
  if (incidents) {
    const crit = incidents.filter(i => i.severity === 'high' || i.severity === 'critical');
    criticalCount += crit.length;
  }
  if (ops && ops.summary && ops.summary.deadLetter) {
    criticalCount += ops.summary.deadLetter;
  }
  if (publishingOverview) {
    const q = publishingOverview.queue?.counts || {};
    criticalCount += (q.DEAD_LETTER || 0);
  }

  if (criticalCount > 0) {
    kpis.push({
      label: 'Kritische Ausnahmen',
      value: `${criticalCount}`,
      truth: 'IST',
      color: 'kritisch',
      tooltip: 'Anzahl aller P0/P1-Fälle im System'
    });
  }

  // Open Freigaben (oldest waiting time)
  let openApprovals = 0;
  let oldestWait = '—';
  if (publishingOverview) {
    const q = publishingOverview.queue?.counts || {};
    openApprovals = (q.WAITING_FOR_APPROVAL || 0);
    if (state.data.agentTasks) {
      const waits = state.data.agentTasks.filter(t => t.status === 'waiting_for_approval');
      if (waits.length > 0) {
        const sorted = waits.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
        oldestWait = formatWaitTime(new Date().getTime() - new Date(sorted[0].createdAt || 0).getTime());
      }
    }
  }

  if (openApprovals > 0 || oldestWait !== '—') {
    kpis.push({
      label: 'Offene Freigaben',
      value: `${openApprovals}${oldestWait !== '—' ? ` (älteste: ${oldestWait})` : ''}`,
      truth: 'IST',
      color: 'warning',
      tooltip: 'Anzahl aller wartenden Freigaben mit ältester Wartezeit'
    });
  }

  // Active/blocked Jobs
  let activeJobs = 0, blockedJobs = 0;
  if (ops) {
    activeJobs = (ops.summary && ops.summary.running) || 0;
    blockedJobs = (ops.summary && ops.summary.blocked) || 0;
  }
  if (activeJobs > 0 || blockedJobs > 0) {
    kpis.push({
      label: 'Aktive/blockierte Jobs',
      value: `${activeJobs} aktiv · ${blockedJobs} blockiert`,
      truth: 'IST',
      color: 'info',
      tooltip: 'Laufende und blockierte Jobs'
    });
  }

  // Active Agents
  let activeAgents = 0, totalAgents = 0;
  if (state.data.agents) {
    totalAgents = state.data.agents.length;
    activeAgents = state.data.agents.filter(a => a.running || a.status === 'running').length;
  }
  if (totalAgents > 0) {
    kpis.push({
      label: 'Aktive Agenten',
      value: `${totalAgents}/${activeAgents} aktiv`,
      truth: 'IST',
      color: 'info',
      tooltip: 'Agenten mit aktueller Laufzeit'
    });
  }

  // Verifizierter Ist-Ertrag
  if (affiliateRevenue) {
    const r = affiliateRevenue;
    let revenueValue = '—';
    let truth = 'UNBEKANNT';
    let color = 'warning';

    if (r.totalCommissionCents && r.totalCommissionCents > 0) {
      revenueValue = '€' + (r.totalCommissionCents / 100).toFixed(2);
      truth = 'IST';
      color = 'ist';
    } else if (r.dataAvailable && r.clicks && r.clicks > 0) {
      revenueValue = '—';
      truth = 'UNBEKANNT';
      color = 'warning';
    } else {
      revenueValue = '—';
      truth = 'UNBEKANNT';
      color = 'warning';
    }

    kpis.push({
      label: 'Verifizierter Ist-Ertrag',
      value: revenueValue,
      truth,
      color,
      tooltip: truth === 'IST' ? 'Realer verdienter Betrag' : 'Fehlende Plattformnachweise — Wert unbekannt'
    });
  }

  // Cap at 5 KPIs - take the first 5
  return kpis.slice(0, 5);
}

/* ---- Business Cards ---- */
function computeBusinessCards(affiliateRevenue, analytics, agents, affiliateLinks, publishingOverview) {
  const cards = [];

  // 1. UGC Affiliate Card
  cards.push({
    title: 'UGC Affiliate',
    value: '',
    status: '',
    action: 'Detail öffnen',
    hasData: affiliateLinks && affiliateLinks.length > 0,
    coverage: affiliateRevenue ? (affiliateRevenue.dataAvailable ? 'teilweise' : 'unverifiziert') : 'keine Daten',
    nextBlocker: 'Authentifizierung Affiliate-Plattformen'
  });

  // 2. Creator Revenue Card
  cards.push({
    title: 'Creator Revenue',
    value: 'Revenue nicht verifiziert',
    status: 'UNBEKANNT',
    action: 'Detail öffnen',
    hasData: analytics && analytics.summary ? Object.keys(analytics.summary.metrics).length > 0 : false,
    liveProbe: 'Kein Live-Token / autorisierte Plattformnachweis',
    nextBlocker: 'Platform-Tokens autorisieren'
  });

  // 3. Clipping Card
  cards.push({
    title: 'Clipping',
    value: '',
    status: '',
    action: 'Detail öffnen',
    hasData: state.data.workflows && state.data.workflows.length > 0,
    pipelineState: 'Lokal funktionsfähig — Studio-E2E offen',
    nextBlocker: 'Vollständige Studio-Abnahme'
  });

  // 4. Amazon KDP Card
  cards.push({
    title: 'Amazon KDP',
    value: 'Geplant / nicht aktiv',
    status: 'GEPLANT',
    action: '—',
    hasData: false,
    note: 'PR #110 ordnet KDP zu späteren Ausbau zu; keine künstlich "fertige" Oberfläche'
  });

  return cards;
}

/* ---- Approval Inbox ---- */
function computeApprovalInbox(publishingOverview) {
  const inbox = [];

  if (!publishingOverview) return inbox;

  const q = publishingOverview.queue || {};
  const approvals = q.approvals || [];

  approvals.forEach((a, i) => {
    inbox.push({
      id: a.id || `approval-${i}`,
      externalAction: a.binding ? 'Verbindliche Freigabe erforderlich' : 'Empfehlung',
      targetAccount: a.entityId ? `Entity ID: ${String(a.entityId).slice(0, 40)}` : '—',
      artifact: a.entityType ? `${a.entityType}` : '—',
      checksum: a.checksum || 'keine',
      expectedEffect: a.binding ? 'Publishing-Schritt freigeben' : 'Keine zwingende Wirkung',
      costQuota: 'Policy-gestützt',
      policyRef: a.policyRef || 'interner Freigabe-Workflow',
      reversibility: 'wiederherstellbar über Revoke',
      evidence: a.evidence || 'Keine zusätzlichen Belege',
      decisionButtons: [
        { label: 'Freigeben', action: 'approve', primary: true },
        { label: 'Später', action: 'later', primary: false },
        { label: 'Ablehnen', action: 'reject', primary: false }
      ]
    });
  });

  // Also add any dead letter jobs that need retry
  const deadLetter = q.counts?.DEAD_LETTER || 0;
  if (deadLetter > 0) {
    inbox.push({
      id: 'dead-letter-retry',
      externalAction: 'Dead Letter Jobs retry',
      targetAccount: 'Pipeline',
      artifact: 'Publishing-Jobs',
      checksum: '—',
      expectedEffect: 'Jobs werden erneut versucht',
      costQuota: '—',
      policyRef: 'Job-Retry-Workflow',
      reversibility: 'wiederholbar',
      evidence: `${deadLetter} Job${deadLetter > 1 ? 's' : ''} im Dead Letter`,
      decisionButtons: [
        { label: 'Retry', action: 'retry', primary: true },
        { label: 'Überspringen', action: 'skip', primary: false }
      ]
    });
  }

  return inbox;
}

/* ---- Renderers ---- */
function renderSystemBar() {
  const s = state.data.systemStatus;
  const wsId = state.workspaceId || '—';
  const stopActive = s && s.killSwitchActive;

  let stopClass = 'stop-ready';
  let stopText = 'Bereit';
  if (stopActive) {
    stopClass = 'stop-active';
    stopText = 'STOP AKTIV';
  }

  return `
    <div class="system-bar">
      <div class="workspace">Workspace: ${wsId}</div>
      <div class="stop ${stopClass}" title="${stopText}" aria-label="${stopText}">${stopText}</div>
      <div class="status">Systemzustand: ${s && s.status ? s.status : '—'} (v${s && s.version ? s.version : ''})</div>
      <div class="notifications" title="Benachrichtigungen">${state.data.incidents && state.data.incidents.length > 0 ? state.data.incidents.length : '0'} ${state.data.incidents && state.data.incidents.length === 1 ? 'Incident' : 'Incidents'}</div>
    </div>
  `;
}

function renderExceptionInbox(exceptions) {
  if (!exceptions || exceptions.length === 0) {
    return '<section class="exception-panel"><div class="header"><span class="title">Ausnahme-Inbox</span><span class="count">0 Ausnahmen</span></div><div class="list"><p>Alles läuft nach Plan. Keine Entscheidungen erforderlich.</p></div></section>';
  }

  const sorted = [...exceptions].sort((a, b) => {
    const order = { KRITISCH: 0, ORT: 1, INFO: 2 };
    return (order[a.severity] || 99) - (order[b.severity] || 99);
  });

  const countHtml = `<span class="count">${sorted.length} ${sorted.length > 1 ? 'Ausnahmen' : 'Ausnahme'}</span>`;
  const headerHtml = `<div class="header"><span class="title">Ausnahme-Inbox</span>${countHtml}</div>`;

  return `
    <section class="exception-panel">
      ${headerHtml}
      <div class="list">
        ${sorted.map(ex => `
          <div class="exception-item">
            <div class="why"><b>Warum?</b> ${ex.why}</div>
            <div class="decision"><b>Entscheidung?</b> ${ex.decision}</div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderKpiLine(kpis) {
  if (!kpis || kpis.length === 0) return '';

  return `
    <div class="kpi-grid">
      ${kpis.map(k => `
        <div class="kpi-card ${k.color}">
          <span class="label">${k.label}</span>
          <span class="value">${k.value}</span>
          <span class="truth ${k.truth.toLowerCase()}">${k.truth}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderBusinessCards(cards) {
  if (!cards || cards.length === 0) return '';

  return `
    <div class="business-cards">
      ${cards.map(card => `
        <div class="business-card">
          <h3>${card.title}</h3>
          ${card.value ? `<div class="value">${card.value}</div>` : ''}
          ${card.status ? `<div class="status">${card.status}</div>` : ''}
          ${card.hasData !== undefined ? `<div class="status">${card.hasData ? 'Daten vorhanden' : 'keine Daten'}</div>` : ''}
          ${card.nextBlocker ? `<div class="sub">Nächster Blocker: ${card.nextBlocker}</div>` : ''}
          <div class="action"><button class="btn" data-action="drilldown-${card.title.toLowerCase().replace(/ /g,'-')}>Detail öffnen</button></div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderApprovalInbox(approvalInbox) {
  if (!approvalInbox || approvalInbox.length === 0) {
    return '<section class="decision-center"><div class="header">Decision Center</div><div class="list"><p>Keine ausstehenden Freigaben.</p></div></section>';
  }

  return `
    <section class="decision-center">
      <div class="header">Decision Center</div>
      <div class="list">
        ${approvalInbox.map(app => `
          <div class="decision-item">
            <div class="external-action"><b>Externe Aktion:</b> ${app.externalAction}</div>
            <div class="target-account"><b>Zielkonto:</b> ${app.targetAccount}</div>
            <div class="artifact"><b>Betroffenes Artefakt:</b> ${app.artifact}</div>
            <div class="checksum"><b>Prüfsumme:</b> ${app.checksum}</div>
            <div class="expected-effect"><b>Erwartete Wirkung:</b> ${app.expectedEffect}</div>
            <div class="policy"><b>Policy-Bezug:</b> ${app.policyRef}</div>
            <div class="reversibility"><b>Reversibilität:</b> ${app.reversibility}</div>
            <div class="evidence"><b>Belege:</b> ${app.evidence}</div>
            <div class="action-buttons">
              ${app.decisionButtons.map(btn => `<button class="btn ${btn.primary ? 'primary' : ''}" data-action="approval-${btn.action}" data-id="${app.id}">${btn.label}</button>`).join(' ')}
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

/* ---- Other View Renderers ---- */

/* Render Freigaben view */
function renderFreigaben() {
  const page = $('#page');
  if (!page) return;

  const publishing = state.data.publishingOverview;

  page.innerHTML = `
    <div class="view-content">
      ${renderSystemBar()}
      <section class="panel">
        <h2>Freigabe-Inbox & Publishing Status</h2>
        ${publishing ? renderPublishingOverviewPanelUI(publishing) : '<p>Daten laden…</p>'}</section>
    </div>
  `;
}

/* Render Publishing Overview UI */
function renderPublishingOverviewPanelUI(p) {
  const q = p.queue || {};
  const counts = q.counts || {};
  const blockers = q.blockers || [];

  let html = '<section class="panel"><h2>Publishing queue & blockers</h2>' +
    '<div class="stats">' +
    `<stat>QUEUED ${counts.QUEUED || '—'}</stat>` +
    `<stat>RUNNING ${counts.RUNNING || '—'}</stat>` +
    `<stat>DEAD LETTER ${counts.DEAD_LETTER || '—'}</stat>` +
    '</div>' +
    `<p class="sub">Blocker: ${blockers.length ? blockers.join(', ') : 'none'}</p>`;

  // Verification status
  html += '<p>Verification: LOCAL</p>';

  // Accounts, schedules, jobs, approvals
  html += `
    <div class="field-grid">
      <div class="field"><button class="btn" data-action="h5-account-form">+ Account</button></div>
      <div class="field"><button class="btn" data-action="h5-approval-form">+ Approval</button></div>
      <div class="field"><button class="btn" data-action="h5-schedule-form">+ Schedule</button></div>
    </div>`;

  // Schedules table
  const schedules = `<section class="panel"><h2>Planned publishing</h2><div class="stats"><stat>Schedules: ${counts.SCHEDULES || '—'}</stat></div></section>`;

  // Jobs table
  const jobs = `<section class="panel"><h2>Publishing jobs</h2></section>`;

  // Approvals table
  const approvals = `<section class="panel"><h2>Human approvals</h2></section>`;

  return html + schedules + jobs + approvals + '<div class="notice">Keine Erfindungen — fehlende Werte erscheinen als "—".</div></section>';
}

/* Render Businessen view */
function renderBusinessen() {
  const page = $('#page');
  if (!page) return;

  page.innerHTML = `
    <div class="view-content">
      ${renderSystemBar()}
      <section class="panel">
        <h2>Business Areas</h2>
        <div class="business-cards-two">
          <!-- UGC Affiliate -->
          <div class="business-card" data-view="affiliate">
            <h3>UGC Affiliate</h3>
            <div class="value">Funnelzustand &amp; Kampagnen</div>
            <div class="status">Abdeckung: ${state.data.affiliateRevenue && state.data.affiliateRevenue.dataAvailable ? 'teilweise' : 'unverifiziert'}</div>
            <button class="btn" data-action="affiliate-drilldown">Detail</button>
          </div>
          <!-- Creator Revenue -->
          <div class="business-card" data-view="creator-revenue">
            <h3>Creator Revenue</h3>
            <div class="value">Revenue nicht verifiziert</div>
            <div class="status">Kein Live-Beweis — keine geschätzten Werte als Ist</div>
            <button class="btn" data-action="creator-revenue-drilldown">Detail</button>
          </div>
          <!-- Clipping -->
          <div class="business-card" data-view="clipping">
            <h3>Clipping</h3>
            <div class="value">3 Clips bereit zur Prüfung</div>
            <div class="status">Lokal funktionsfähig — Studio-E2E offen</div>
            <button class="btn" data-action="clipping-drilldown">Detail</button>
          </div>
          <!-- Amazon KDP -->
          <div class="business-card" data-view="kdp">
            <h3>Amazon KDP</h3>
            <div class="value">GEPLAN / nicht aktiv</div>
            <div class="status">PR #110: spätere Erweiterung</div>
            <button class="btn" data-action="kdp-drilldown">Detail</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* Render Betrieb view */
function renderbetrieb() {
  const page = $('#page');
  if (!page) return;

  page.innerHTML = `
    <div class="view-content">
      ${renderSystemBar()}
      <section class="panel">
        <h2>Operations &amp; Agenten</h2>
        ${state.data.ops ? renderOperationsPanel() : '<p>Daten laden…</p>'}</section>
    </div>
  `;
}

/* Render Operations Panel */
function renderOperationsPanel() {
  const o = state.data.ops;
  return `<section class="panel"><h2>System Operations</h2><div class="stats"><stat>Quotas: ${o.quotas ? o.quotas.map(q => `${q.name}: ${q.used} / ${q.limit}${q.exhausted ? ' EXHAUSTED' : ''}`).join(' | ') : '—'}</stat><stat>Kritische Inzidenten ${o.incidents ? o.incidents.criticalOpen : '0'}</stat><stat>Dead Letter ${o.jobs ? o.jobs.deadLetter : '0'}</stat><stat>Recovery p95 ${o.recovery && o.recovery.durations && o.recovery.durations.p95Ms !== null ? o.recovery.durations.p95Ms + ' ms' : 'Unavailable'}</stat></div><p class="sub">External provider quotas: unknown. Workspace metrics only.</p></section>`;
}

/* Render Wissen view */
function renderWissen() {
  const page = $('#page');
  if (!page) return;

  page.innerHTML = `
    <div class="view-content">
      ${renderSystemBar()}
      <section class="panel">
        <h2>Wissen &amp; Assistent</h2>
        ${renderKnowledgePanelUI()}
        ${renderAssistantPanel()}
      </section>
    </div>
  `;
}

/* Render Knowledge Panel UI */
function renderKnowledgePanelUI() {
  const knowledge = state.data.knowledge || {};
  if (!knowledge) return '<p>Wissen nicht geladen.</p>';

  const sections = Object.entries(knowledge).map(([key, source]) => {
    const color = source.state === 'error' ? 'red' : source.state === 'connected' ? 'green' : '';
    let body;
    if (source.state === 'error') {
      body = `<p class="notice" role="alert">error: ${source.error}. No rows are shown for this source.</p>`;
    } else if (!source.rows.length) {
      body = '<p class="sub">no data — an empty result, not an error.</p>';
    } else {
      body = `<ul>${source.rows.slice(0,5).map(row=>knowledgeRow(key,row)).join('')}</ul><p class="sub">showing ${Math.min(5,source.rows.length)} of ${source.rows.length} stored rows.</p>`;
    }
    return `<section class="panel"><h3>${source.label}</h3>${tag(source.state,color)}${body}</section>`;
  }).join('');

  // Truth-first notice
  const truthNotice = '<div class="notice">Local workspace data only. External live verification: not verified — external verification required. No publishing, no payment, no paid provider, no autonomous external action.</div>';

  return `<section class="panel"><h3>Knowledge &amp; Skills</h3>${sections}${truthNotice}</section>`;
}

/* Knowledge Row */
function knowledgeRow(source, row) {
  if (source === 'skills') {
    return `<li><b>${source.key}</b> · ${row.capability} · ${row.enabled ? "enabled" : "disabled"}</li>`;
  }
  if (source === 'memory') {
    return `<li><b>${source.key}</b> · ${source.sourceType} · ${source.sensitivity} · provenance: ${source.provenance && source.provenance.source ? source.provenance.source : "missing"}</li>`;
  }
  if (source === 'transfers') {
    return `<li><b>${source.key}</b> · ${source.fromAgentKey} → ${source.toAgentKey} · ${source.status}</li>`;
  }
  return `<li><b>${source.key || row.id}</b> · ${source.mode} · ${source.outcome} · hash: ${String(row.contentHash || "").slice(0,12)}</li>`;
}

/* Render Assistant Panel */
function renderAssistantPanel() {
  const exceptions = state.data.exceptions || [];
  const critical = exceptions.filter(e => e.severity === 'KRITISCH');
  const ort = exceptions.filter(e => e.severity === 'ORT');

  let highlights = [];
  if (critical.length > 0) {
    highlights.push(`1 kritischer Vorfall`);
  }
  if (ort.length > 0) {
    highlights.push(`${ort.length} Freigabe${ort.length > 1 ? 'n' : ''}`);
  }
  if (state.data.affiliateRevenue && state.data.affiliateRevenue.dataAvailable && (!state.data.affiliateRevenue.totalCommissionCents || state.data.affiliateRevenue.totalCommissionCents <= 0)) {
    highlights.push('1 blockierter Live-Nachweis');
  }

  return `
    <section class="panel">
      <h2>Assistent</h2>
      ${highlights.length > 0 ? `
        <p><strong>Heute benötigen ${highlights.length} Sache${highlights.length > 1 ? 'n' : ''} deine Aufmerksamkeit.</strong></p>
        <ol>
          ${highlights.map(h => `<li>${h}</li>`).join('')}
        </ol>
      ` : '<p>Alles ruhig — keine Entscheidungen erforderlich.</p>'}

      ${state.data.affiliateRevenue ? `
        <p><strong>Verifizierter Ist-Ertrag:</strong> ${state.data.affiliateRevenue.totalCommissionCents && state.data.affiliateRevenue.totalCommissionCents > 0 ? '€' + (state.data.affiliateRevenue.totalCommissionCents / 100).toFixed(2) : 'nicht verfügbar'}</p>
      ` : ''}
      <p class="sub truth-unbekannt">Kein geschätzter Wert wird als Ist-Ertrag dargestellt.</p>
      <div class="action-buttons">
        <button class="btn" data-action="open-incident">Vorfall öffnen</button>
        <button class="btn" data-action="open-approvals">Freigaben öffnen</button>
        <button class="btn" data-action="why">Warum?</button>
      </div>
    </section>
  `;
}

/* Render Governance view */
function renderGovernance() {
  const page = $('#page');
  if (!page) return;

  page.innerHTML = `
    <div class="view-content">
      ${renderSystemBar()}
      <section class="panel">
        <h2>Governance</h2>
        <div class="gov-content">
          <div class="gov-item">
            <h3>STOP / Kill Switch</h3>
            <p>Status: <span id="stop-status">${state.data.systemStatus && state.data.systemStatus.killSwitchActive ? 'AKTIV' : 'Bereit'}</span></p>
            <p>Workspace-spezifisches Modell — UI muss Runtime-Zustand abbilden.</p>
            <button class="btn" data-action="stop-toggle">STOP prüfen</button>
          </div>
          <div class="gov-item">
            <h3>Approval-Rollen</h3>
            <p>Publishing ist standardmäßig abgesichert. Rollenprüfung im geprüften Stand.</p>
            <p>Four-Eyes-Prinzip und vollständige UI-Freigabeaktion.</p>
          </div>
          <div class="gov-item">
            <h3>Free-only / Budget</h3>
            <p>Budgetzustand bei externer/AI-Ausführung sichtbar bereit halten.</p>
          </div>
          <div class="gov-item">
            <h3>Workspace-Isolation</h3>
            <p>Workspace bleibt globaler Kontext und muss sichtbar sein.</p>
            <p>Alle API-Requests senden X-Workspace-Id; 401 wird als Auth-Übergang behandelt.</p>
          </div>
          <div class="gov-item">
            <h3>Fehlerzustände</h3>
            <p>Unbekannt ist nicht null — fehlender Revenue/Analytics-Wert erscheint als "—".</p>
            <p>Ist ≠ Schätzung — beide dürfen niemals dieselbe visuelle Kategorie haben.</p>
          </div>
        </div>
      </section>
    </div>
  `;
}

/* ---- H5 utilities (vom neuen app.js übernommen) ---- */
function h5Value(value, suffix) {
  return value === null || value === undefined ? "—" : String(value) + (suffix || "");
}

function h5Verification(v) {
  if (!v) return '<span data-testid="h5-verification">'.concat(tag("VERIFICATION_UNAVAILABLE","orange"),"</span>");
  const local = v.localVerified ? tag("LOCAL_VERIFIED","green") : tag("LOCAL_VERIFICATION_PENDING","orange");
  const external = v.externalLiveVerified ? tag("EXTERNAL_LIVE_VERIFIED","green") : tag("EXTERNAL_LIVE_VERIFIED: NONE","");
  return '<span data-testid="h5-verification">'.concat(tag("LOCAL_IMPLEMENTED")," ",local," ",external,"</span>");
}

function h5Table(title, testId, headers, rows) {
  if (!rows || !rows.length) return `<section class="panel" data-testid="${testId}"><h2>${title}</h2><p class="sub">No rows.</p></section>`;
  return `<section class="panel" data-testid="${testId}"><h2>${title}</h2><div class="table-wrap"><table class="table"><thead><tr>${headers.map((h)=`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div></section>`;
}

function tag(text, color) { return '<span class="tag '+(color||"")+'">'+text+"</span>"; }

function esc(text) { return String(text == null ? "" : text).replace(/[&<>\"]/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;","'":"&quot;\"}[c])); }

function initials(text) {
  const parts = String(text || "").trim().split(/\\s+/).filter(Boolean);
  if (!parts.length) return "—";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function formatCents(value) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return "€" + (n / 100).toFixed(2);
}

function formatWaitTime(ms) {
  if (ms < 0) ms = 0;
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const mins = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}min`;
}

/* ---- Event wiring ---- */
function wireEvents() {
  document.addEventListener('click', async (e) => {
    const target = e.target && e.target.closest ? e.target.closest('.pill[data-view]') : null;
    if (target) {
      e.preventDefault();
      const view = target.dataset.view;
      if (state.view !== view) {
        await loadView(view);
      }
      return;
    }

    // Exception inbox cards - drilldown
    const card = e.target && e.target.closest ? e.target.closest('.exception-item') : null;
    if (card) {
      const id = card.dataset && card.dataset.id ? card.dataset.id : null;
      toast(`Detail für Ausnahme: ${id || 'unknown'}`);
      return;
    }

    // KPI badges
    const kpi = e.target && e.target.closest ? e.target.closest('.kpi-card') : null;
    if (kpi) {
      const tooltip = kpi.dataset && kpi.dataset.tooltip ? kpi.dataset.tooltip : '';
      tooltip && toast(kpi.textContent || 'KPI angeklickt');
      return;
    }

    // Business card drilldowns
    const bc = e.target && e.target.closest ? e.target.closest('.business-card') : null;
    if (bc) {
      const title = bc.dataset && bc.dataset.view ? bc.dataset.view : '';
      loadView(title);
      return;
    }

    // Approval buttons
    const ab = e.target && e.target.closest ? e.target.closest('.decision-item button') : null;
    if (ab) {
      const action = ab.dataset && ab.dataset.action ? ab.dataset.action : '';
      const id = ab.dataset && ab.dataset.id ? ab.dataset.id : '';
      if (action === 'approve') {
        await api(`/api/approvals/${id}/approve`, { method: 'POST', body: JSON.stringify({}) });
        toast('Approved');
        await loadView(state.view);
      } else if (action === 'reject') {
        await api(`/api/approvals/${id}/reject`, { method: 'POST', body: JSON.stringify({}) });
        toast('Rejected');
        await loadView(state.view);
      } else if (action === 'retry') {
        await api(`/api/publishing/jobs/${id}/retry`, { method: 'POST', body: JSON.stringify({}) });
        toast('Retry requested');
        await loadView(state.view);
      } else if (action === 'later') {
        toast('Für später gemerkt');
        await loadView(state.view);
      }
      return;
    }

    // System bar STOP
    const stop = e.target && e.target.closest ? e.target.closest('.stop') : null;
    if (stop) {
      const current = stop.classList.contains('stop-active');
      toast(current ? 'STOP currently active' : 'Checking STOP status...');
      return;
    }

    // Bottom bar tabs (mobile)
    const tab = e.target && e.target.closest ? e.target.closest('.bottom-nav .tab') : null;
    if (tab) {
      const target = tab.dataset && tab.dataset.view ? tab.dataset.view : 'cockpit';
      loadView(target);
      return;
    }

    // Regular nav
    const v = e.target && e.target.closest ? e.target.closest('[data-view]') : null;
    if (v) {
      e.preventDefault();
      await loadView(v.dataset.view);
      return;
    }

    const a = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
    if (!a) return;

    const name = a.dataset.action;
    try {
      if (name === 'refresh') { await loadView(state.view); return; }
      if (name === 'logout') { await doLogout(); return; }
      if (name === 'setup-refresh') { await loadView('setup'); return; }
      toast('Action: ' + name);
    } catch (err) { toast('Browser action failed: ' + (err && err.message ? err.message : 'unknown')); }
  });
}

/* ---- Auth rendering ---- */
function renderAuth() {
  const auth = $('#auth-container');
  const page = $('#page');
  if (!auth || !page) return;

  if (state.user) {
    auth.hidden = true;
    page.hidden = false;
    return;
  }

  auth.innerHTML = '<div class="panel"><h2>Sign in</h2><form id="login-form" class="field-grid"><div class="field full"><label>Email</label><input name="email" type="email" required></div><div class="field full"><label>Password</label><input name="password" type="password" required></div><div class="field full"><button class="btn primary" type="submit">Login</button></div></div>';
  page.hidden = false;
  const lf = $('#login-form'); if (lf) lf.addEventListener('submit', handleLogin);
}

/* ---- Login/Signup ---- */
async function handleLogin(e) {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  state.authMessage = '';
  try {
    await api('/api/auth/login', { method:'POST', body: JSON.stringify(d) });
    await afterAuth();
  } catch (err) { const m=$('#auth-msg'); if (m) m.textContent = (err && err.message ? err.message : 'Unknown error'); }
}

async function handleSignup(e) {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  if (!d.name) delete d.name;
  state.authMessage = '';
  try {
    await api('/api/auth/signup', { method:'POST', body: JSON.stringify(d) });
    await afterAuth();
  } catch (err) { const m=$('#auth-msg'); if (m) m.textContent = (err && err.message ? err.message : 'Unknown error'); }
}

async function doLogout() {
  try {
    await api('/api/auth/logout', { method:'POST', body: JSON.stringify({}) });
  } catch (err) { toast('Logout failed: ' + (err && err.message ? err.message : 'unknown')); }
  clearSession();
  state.authMessage = 'Signed out.';
  renderAuth();
}

/* ---- After auth ---- */
async function afterAuth() {
  const ok = await loadMe();
  if (!ok) { renderAuth(); return; }
  state.error = null;
  await buildNavigationPills();
  await loadView('cockpit');
}

async function loadMe() {
  try {
    const r = await api('/api/auth/me');
    state.user = r.user;
    state.workspaces = r.workspaces || [];
    if (!state.workspaces.some((w)=>w.id===state.workspaceId)) state.workspaceId = state.workspaces.length ? state.workspaces[0].id : null;
    if (state.workspaceId) localStorage.setItem('ugc_workspaceId', state.workspaceId);
    else localStorage.removeItem('ugc_workspaceId');
    state.authMessage = '';
    updateProfile();
    return true;
  } catch (e) {
    if (e && e.status !== 401) { state.user = null; state.workspaces = []; }
    updateProfile();
    return false;
  }
}

/* ---- Start ---- */
document.addEventListener('DOMContentLoaded', init);