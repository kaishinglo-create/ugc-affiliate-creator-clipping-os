const state = {
  view: "overview",
  setup: null,
  user: null,
  workspaces: [],
  workspaceId: localStorage.getItem("ugc_workspaceId"),
  data: {
    products: [], creators: [], campaigns: [], tasks: [], assets: [],
    workflows: [], ideas: [], insights: [], experiments: [], agents: [],
    agentTasks: [], contentPosts: [], incidents: [], approvals: [],
    analytics: null, integrations: [], systemStatus: null, summary: null,
    browser: null, niches: [], items: [], candidates: [], discoveryError: null,
    controlStatus: null, media: null,
    apiIntegrations: [], apiIntegrationHealth: null, apiIntegrationDetail: null,
    publishingOverview: null, affiliateRevenue: null, affiliateLinks: [], analyticsSources: null,
    incidents: [], recoveries: [], improvements: [], sandboxes: [],
    knowledge: null,
    kdpOverview: null,
    kdpProjects: []
  },
  loading: false,
  error: null,
  browserSessionId: "",
  chat: null,
  authMessage: ""
};

const titles = {setup:"Einrichtung",overview:"Kommandozentrale",radar:"Product Radar",creators:"Creators",campaigns:"Campaigns",scripts:"Script Studio",clipping:"Clipping Studio","ai-video-studio":"AI Video Studio",youtube:"YouTube Intelligence",phaseg:"Phase G Studio",content:"Content Factory",calendar:"Publishing Calendar",analytics:"Analytics & Revenue",agents:"Agent Control",integrations:"Integrations","api-integrations":"API Integration Center","ai-chat":"AI Chat","agent-browser":"Agent Browser",strategy:"Strategie & Ziele",decisions:"Entscheidungen",risks:"Risiken",business:"Geschäftsbereiche",kdp:"KDP",jobs:"Aufgaben & Prozesse",assets:"Ressourcen",knowledge:"Lernen & Wissen",system:"Systemkontrolle",audit:"Protokolle & Audit",help:"Hilfe & Dokumentation",autonomous:"Autonome Ausführung"};
const CONTROL_FALLBACK_URL = "http://127.0.0.1:3031/";
const WORKFLOW_ACTIONS = ["echo", "delay"];
const MEDIA_LANGUAGES = ["de", "en", "auto"];

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2300);
}

function errorText(err) {
  const code = err && (err.code || (err.details && err.details.code));
  return code ? code + ": " + (err && err.message ? err.message : code) : String(err && err.message || err || "Unknown error");
}

function tag(text, color) { return '<span class="tag '+(color||"")+'">'+esc(text)+"</span>"; }
function heading(title, desc, action) { return '<div class="heading"><div><div class="eyebrow">CREATOR OPERATIONS</div><h1>'+title+'</h1><p>'+desc+'</p></div>'+(action||"")+'</div>'; }
function button(text, action, primary) { return '<button class="btn '+(primary?"primary":"")+'" data-action="'+action+'">'+text+'</button>'; }
function stat(label, value, note, symbol) { return '<article class="stat"><div class="stat-label">'+label+'<span class="symbol">'+symbol+'</span></div><div class="value">'+value+'</div><div class="sub">'+note+'</div></article>'; }

// Guards against stale in-flight auth requests clobbering a newer session
// (e.g. boot's unauthenticated /api/auth/me resolving after signup succeeded).
let sessionEpoch = 0;
function clearSession() {
  sessionEpoch += 1;
  state.user = null;
  state.data.ownerSnapshot = null;
  state.chat = null;
  state.setup = null;
  state.workspaces = [];
  state.workspaceId = null;
  state.authMessage = "Session expired. Sign in again.";
  try { localStorage.removeItem("ugc_workspaceId"); } catch {}
}

function apiError(res, payload, status) {
  const code = payload && payload.error ? String(payload.error) : null;
  const err = new Error(code || (res && res.statusText) || "HTTP " + status);
  err.status = status;
  err.code = code;
  err.payload = payload;
  return err;
}

async function api(path, opts) {
  opts = opts || {};
  const epochAtStart = sessionEpoch;
  const asBlob = opts.asBlob === true;
  // Only declare JSON when a body exists; Fastify rejects a bare JSON header
  // without a body (this broke /api/auth/logout).
  const headers = Object.assign({}, opts.headers || {});
  if (opts.body !== undefined && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  if (state.workspaceId && !path.startsWith("/api/auth")) headers["X-Workspace-Id"] = state.workspaceId;
  const fetchOpts = Object.assign({}, opts, { credentials:"include", headers });
  delete fetchOpts.asBlob;
  const res = await fetch(path, fetchOpts);
  if (!res.ok) {
    let payload = null;
    try { payload = await res.json(); } catch {}
    // An expired session is an auth transition, not stale data. Do not let the
    // caller paint an error banner over data that no longer belongs to a user.
    // Authentication probes are expected to answer 401 when signed out; they
    // must never clear a newer session or force the login screen on their own.
    const loginRequest = path === "/api/auth/login" || path === "/api/auth/signup" || path === "/api/auth/me";
    if (res.status === 401 && !loginRequest && epochAtStart === sessionEpoch) {
      clearSession();
      renderAuth();
    }
    throw apiError(res, payload, res.status);
  }
  if (asBlob) return res.blob();
  if (res.status === 204) return null;
  const ct = (res.headers && res.headers.get ? res.headers.get("content-type") : "") || "";
  if (ct.includes("application/json")) return res.json();
  return res.text();
}

function formatCents(value) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return "€" + (n / 100).toFixed(2);
}

function parseCents(raw, label) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error((label || "Amount") + " must be a non-negative whole number of cents");
  return value;
}

function centsField(data, key, label) {
  const value = parseCents(data[key], label);
  return value === undefined ? {} : { [key]: value };
}

function parseNumberField(raw, label, opts) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(label + " must be a number");
  if (opts && opts.integer && !Number.isInteger(n)) throw new Error(label + " must be a whole number");
  if (opts && opts.min !== undefined && n < opts.min) throw new Error(label + " must be at least " + opts.min);
  return n;
}

function initials(text) {
  const parts = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "—";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function updateProfile() {
  const user = state.user;
  const workspace = state.workspaces.find((w) => w.id === state.workspaceId) || null;
  const name = user ? (user.name || user.email || "Workspace user") : "Not signed in";
  const detail = user
    ? (workspace ? workspace.name + (workspace.role ? " · " + workspace.role : "") : (state.workspaceId ? "Workspace " + state.workspaceId : "No workspace selected"))
    : "Sign in to load workspace data";
  const nameEl = $("#profile-name"); if (nameEl) nameEl.textContent = name;
  const detailEl = $("#profile-detail"); if (detailEl) detailEl.textContent = detail;
  const avatar = $("#profile-avatar"); if (avatar) avatar.textContent = initials(name);
}

function updateRadarBadge() {
  const badge = $("#radar-count");
  if (!badge) return;
  const products = state.data.products;
  if (!Array.isArray(products)) { badge.textContent = ""; badge.hidden = true; return; }
  badge.textContent = String(products.length);
  badge.hidden = products.length === 0;
}

function updateControlLink() {
  const link = $("#control-link");
  if (!link) return;
  const status = state.data.controlStatus;
  const url = status && typeof status.url === "string" && /^https?:\/\//.test(status.url) ? status.url : CONTROL_FALLBACK_URL;
  if ('href' in link) link.href = url;
  link.dataset.controlUrl = url;
  link.title = status && status.reachable
    ? "MECE Control Center (reachable; URL from /api/control/status)"
    : "MECE Control Center (separate loopback service; default URL, status not confirmed)";
}

async function loadMe() {
  const epochAtStart = sessionEpoch;
  try {
    const r = await api("/api/auth/me");
    if (epochAtStart !== sessionEpoch) return false;
    state.user = r.user;
    state.workspaces = r.workspaces || [];
    if (!state.workspaces.some((w)=>w.id===state.workspaceId)) state.workspaceId = state.workspaces.length ? state.workspaces[0].id : null;
    if (state.workspaceId) localStorage.setItem("ugc_workspaceId", state.workspaceId);
    else localStorage.removeItem("ugc_workspaceId");
    state.authMessage = "";
    updateProfile();
    return true;
  } catch (e) {
    if (epochAtStart !== sessionEpoch) return false;
    if (e && e.status !== 401) { state.user = null; state.workspaces = []; }
    updateProfile();
    return false;
  }
}

async function loadProductCount() {
  try {
    state.data.products = (await api("/api/products")).products || [];
  } catch (e) {
    if (e && e.status === 401) return;
    state.data.products = null;
  }
  updateRadarBadge();
}

async function loadControlStatus() {
  try { state.data.controlStatus = await api("/api/control/status"); }
  catch (e) { if (e && e.status === 401) return; state.data.controlStatus = null; }
  updateControlLink();
}

function authScreen() {
  return '<div class="page auth-wrap"><section class="panel"><h2>Sign in</h2><form id="login-form" class="field-grid"><div class="field full"><label>Email</label><input name="email" type="email" required></div><div class="field full"><label>Password</label><input name="password" type="password" required></div><div class="field full"><button class="btn primary" type="submit">Login</button></div></form><p class="sub"><a href="#" id="show-forgot">Passwort vergessen?</a></p><p class="sub">No account? <a href="#" id="show-signup">Sign up</a></p><div id="auth-msg" class="sub" role="status">'+esc(state.authMessage)+'</div></section></div>';
}

function signupScreen() {
  return '<div class="page auth-wrap"><section class="panel"><h2>Sign up</h2><form id="signup-form" class="field-grid"><div class="field full"><label>Email</label><input name="email" type="email" required></div><div class="field full"><label>Password (min 10)</label><input name="password" type="password" required minlength="10"></div><div class="field full"><label>Name</label><input name="name"></div><div class="field full"><label>Workspace name</label><input name="workspaceName" required></div><div class="field full"><label>Workspace slug</label><input name="workspaceSlug" required></div><div class="field full"><button class="btn primary" type="submit">Create account</button></div></form><p class="sub">Already have an account? <a href="#" id="show-login">Login</a></p><div id="auth-msg" class="sub" role="status">'+esc(state.authMessage)+'</div></section></div>';
}

let authMode = "login";
let resetToken = "";
function recoveryScreen() {
  const reset = authMode === "reset";
  return '<div class="page auth-wrap"><section class="panel"><h2>'+(reset?'Neues Passwort':'Passwort vergessen')+'</h2><form id="recovery-form" class="field-grid">'+(reset?'<div class="field full"><label for="reset-password">Neues Passwort (mindestens 10 Zeichen)</label><input id="reset-password" name="password" type="password" autocomplete="new-password" minlength="10" maxlength="200" required></div><div class="field full"><label for="reset-confirm">Passwort wiederholen</label><input id="reset-confirm" name="confirm" type="password" autocomplete="new-password" required></div>':'<div class="field full"><label for="recovery-email">E-Mail</label><input id="recovery-email" name="email" type="email" autocomplete="email" required></div>')+'<div class="field full"><button class="btn primary" type="submit">'+(reset?'Passwort speichern':'Reset-Link anfordern')+'</button></div></form><p><a href="#" id="show-login">Zur Anmeldung</a></p><div id="auth-msg" role="status">'+esc(state.authMessage)+'</div></section></div>';
}
async function handleRecovery(e) {
  e.preventDefault();
  const form = e.target;
  const d = Object.fromEntries(new FormData(form));
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  const msg = $("#auth-msg");
  try {
    if (authMode === "reset") {
      if (!/^[a-f0-9]{64}$/.test(resetToken)) throw new Error("Reset-Link ungültig oder abgelaufen.");
      if (d.password !== d.confirm) throw new Error("Passwörter stimmen nicht überein.");
      await api("/api/auth/reset", {method:"POST",body:JSON.stringify({token:resetToken,password:d.password})});
      resetToken = "";
      clearSession();
      authMode = "login";
      state.authMessage = "Passwort geändert. Bitte erneut anmelden.";
      renderAuth();
    } else {
      await api("/api/auth/forgot", {method:"POST",body:JSON.stringify({email:d.email})});
      if (msg) msg.textContent = "Falls ein Konto existiert, wird ein Reset-Link angefordert.";
    }
  } catch (err) {
    if (msg) msg.textContent = err?.status === 503 ? "Passwort-Wiederherstellung ist derzeit nicht verfügbar." : errorText(err);
  } finally { button.disabled = false; }
}

async function afterAuth() {
  const epochAtStart = sessionEpoch;
  const ok = await loadMe();
  if (epochAtStart !== sessionEpoch) return;
  if (!ok) { renderAuth(); return; }
  sessionEpoch += 1; // invalidate in-flight pre-auth loads
  state.error = null;
  await loadProductCount();
  await loadControlStatus();
  // Default landing is Kommandozentrale (overview). Setup remains available
  // via navigation; do not force the Setup/Einrichtung view after auth.
  await loadView("overview");
}

async function handleLogin(e) {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  state.authMessage = "";
  try {
    await api("/api/auth/login", { method:"POST", body: JSON.stringify(d) });
    await afterAuth();
  } catch (err) { const m=$("#auth-msg"); if (m) m.textContent = errorText(err); }
}

async function handleSignup(e) {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  if (!d.name) delete d.name;
  state.authMessage = "";
  try {
    await api("/api/auth/signup", { method:"POST", body: JSON.stringify(d) });
    await afterAuth();
  } catch (err) { const m=$("#auth-msg"); if (m) m.textContent = errorText(err); }
}

async function doLogout() {
  // The server revokes the session on POST; an empty JSON object keeps the
  // request valid for Fastify's JSON body parser.
  try {
    await api("/api/auth/logout", { method:"POST", body: JSON.stringify({}) });
  } catch (err) {
    toast("Logout failed: " + errorText(err));
    return;
  }
  clearSession();
  authMode = "login";
  state.authMessage = "Signed out.";
  renderAuth();
}

async function loadCrossBusinessTruth() {
  try {
    const [readModel, margin] = await Promise.all([
      api("/api/revenue/read-model").catch(() => null),
      api("/api/revenue/margin").catch(() => null),
    ]);
    state.data.crossBusiness = {
      readModel: readModel?.readModel ?? null,
      margin: margin?.margin ?? null,
      available: Boolean(readModel?.readModel && margin?.margin),
    };
  } catch (e) {
    if (e && e.status === 401) throw e;
    state.data.crossBusiness = { readModel: null, margin: null, available: false };
  }
}

async function loadView(view) {
  const epochAtStart = sessionEpoch;
  if (state.view === "ai-chat" && state.chat && $("#chat-message")) {
    chatThread(state.chat, state.chat.selected).draft = $("#chat-message").value;
  }
  state.view = view;
  const workspace = state.workspaceId;
  state.loading = true;
  state.error = null;
  render();
  try {
    switch (view) {
      case "setup": {
        const [center, health, ai, agents, skills, readiness] = await Promise.all([
          api("/api/api-integrations"),
          api("/api/api-integrations/health").catch(()=>null),
          api("/api/ai/status").catch(()=>null),
          api("/api/company/agents").then(r=>r.agents || []).catch(()=>null),
          api("/api/skills/evaluation-overview").then(r=>r.overview).catch(()=>null),
          api("/api/agents/readiness").catch(()=>null),
        ]);
        if (workspace !== state.workspaceId) return;
        state.setup = { workspaceId: workspace, providers: center.providers || [], health, ai, agents, skills, readiness };
        break;
      }
      case "overview": {
        const [status, summary, ops, publishing] = await Promise.all([
          api("/api/system/status").catch(()=>null),
          api("/api/orchestrator/summary").catch(()=>null),
          api("/api/operations/summary").catch(()=>null),
          api("/api/publishing/overview").catch(()=>null)
        ]);
        if (workspace !== state.workspaceId || !state.user) return;
        state.data.publishingOverview = publishing;
        state.data.systemStatus = status;
        state.data.summary = summary;
        state.data.ops = ops;
        await loadControlStatus();
        break;
      }
      case "radar": state.data.products = (await api("/api/products")).products || []; updateRadarBadge(); break;
      case "creators": state.data.creators = (await api("/api/creators")).creators || []; break;
      case "campaigns": {
        const [campaigns, links] = await Promise.all([
          api("/api/campaigns").then((r)=>r.campaigns||[]),
          api("/api/affiliate/links").then((r)=>r.links||[]).catch(()=>[])
        ]);
        state.data.campaigns = campaigns;
        state.data.affiliateLinks = links;
        break;
      }
      case "analytics": await loadAnalyticsData(); break;
      case "integrations": state.data.integrations = (await api("/api/integrations")).integrations || []; break;
      case "ai-chat": await loadChatProviders(); break;
      case "api-integrations": {
        const [center, health, mcp] = await Promise.all([
          api("/api/api-integrations"),
          api("/api/api-integrations/health").catch(()=>null),
          api("/api/mcp/connectors").catch(()=>null)
        ]);
        state.data.apiIntegrations = center.providers || [];
        state.data.mcpConnectors = mcp ? mcp.connectors : null;
        state.data.apiIntegrationHealth = health;
        state.data.apiIntegrationDetail = null;
        break;
      }
      case "agents": await loadAgentsData(); break;
      case "content": state.data.contentPosts = (await api("/api/content-posts")).posts || []; break;
      case "scripts": state.data.ideas = (await api("/api/ideas")).ideas || []; break;
      case "clipping": await loadClippingData(); break;
      case "ai-video-studio": await loadAiVideoStudio(); break;
      case "youtube": await loadDiscoveryData(); break;
      case "calendar": {
        const [tasks, publishing] = await Promise.all([
          api("/api/tasks").then((r)=>r.tasks||[]),
          api("/api/publishing/overview").catch(()=>null)
        ]);
        state.data.tasks = tasks;
        state.data.publishingOverview = publishing;
        break;
      }
      case "agent-browser": state.data.browser = await loadBrowserData(); break;
      case "decisions": {
        const approvals = await api("/api/approvals").catch(()=>({approvals:[]}));
        state.data.approvals = approvals.approvals || approvals.items || [];
        break;
      }
      case "risks": {
        const [incidents, sec] = await Promise.all([api("/api/incidents").catch(()=>({incidents:[]})), api("/api/security/events").catch(()=>({events:[]}))]);
        state.data.incidents = incidents.incidents || incidents.items || [];
        state.data.securityEvents = sec.events || sec.items || [];
        break;
      }
      case "audit": {
        const sec = await api("/api/security/events").catch(()=>({events:[]}));
        state.data.securityEvents = sec.events || sec.items || [];
        break;
      }
      case "autonomous": {
        const r = await api("/api/autonomous/status").catch(()=>null);
        state.data.autonomous = r || null;
        break;
      }
      case "assets": {
        const a = await api("/api/assets").catch(()=>({assets:[]}));
        state.data.assets = a.assets || a.items || [];
        break;
      }
      case "jobs": {
        const [engine, ops, history] = await Promise.all([
          api("/api/engine/status").catch(()=>null),
          api("/api/system/operations").catch(()=>null),
          api("/api/system/operations/history").catch(()=>({available:false,samples:[]}))
        ]);
        state.data.engine = engine; state.data.operations = ops; state.data.operationsHistory = history;
        break;
      }
      case "system": await loadAgentsData(); break;
      case "business":
        await loadCrossBusinessTruth();
        break;
      case "kdp": {
        const [ov, pr] = await Promise.all([
          api('/api/kdp/overview').catch(()=>null),
          api('/api/kdp/projects').catch(()=>({projects:[]}))
        ]);
        state.data.kdpOverview = ov;
        state.data.kdpProjects = Array.isArray(pr?.projects) ? pr.projects : [];
        break;
      }
      case "strategy":
      case "help":
        break;
      case "knowledge":
        await loadKnowledge();
        break;
    }
  } catch (e) {
    // 401 already switched to the login screen inside api(). Never call it
    // "STALE DATA" — that would invite the user to trust another workspace.
    if (e && e.status === 401) return;
    state.error = errorText(e);
    toast("Error: " + errorText(e));
  } finally {
    // A newer auth transition or a newer view must not be overwritten by a
    // stale in-flight load (e.g. boot's overview finishing after signup).
    if (epochAtStart !== sessionEpoch || view !== state.view) {
      // Never leave the shell stuck in the loading state; a newer load/auth
      // transition will re-render with authoritative data.
      if (view === state.view) { state.loading = false; render(); }
      return;
    }
    if (state.user && workspace === state.workspaceId) {
      const read = path => api(path).catch(() => null);
      const [stop, status, summary, incidents, operations, revenue, agents, agentTasks] = await Promise.all([
        read("/api/security/kill-switch"), read("/api/system/status"),
        read("/api/orchestrator/summary"), read("/api/system/incidents"),
        read("/api/system/operations"), view === "overview" ? read("/api/affiliate/revenue") : Promise.resolve(null),
        view === "overview" ? read("/api/agents") : Promise.resolve(null),
        view === "overview" ? read("/api/agent-tasks") : Promise.resolve(null)
      ]);
      if (state.user && workspace === state.workspaceId) state.data.ownerSnapshot = { workspaceId: workspace, stop, status, summary, incidents, operations, revenue, agents, agentTasks };
    }
    state.loading = false;
    render();
  }
}

async function loadAgentsData() {
  const [agents, tasks, engine, ai, publishing, incidents, recoveries, improvements, sandboxes, operations, operationsHistory] = await Promise.all([
    api("/api/agents").then((r)=>r.agents || []),
    api("/api/agent-tasks").then((r)=>r.tasks || []),
    api("/api/engine/status").catch(()=>null),
    api("/api/ai/status").catch(()=>null),
    api("/api/publishing/overview").catch(()=>null),
    api("/api/incidents").then((r)=>r.incidents || []).catch(()=>[]),
    api("/api/recoveries").then((r)=>r.recoveries || []).catch(()=>[]),
    api("/api/improvements").then((r)=>r.improvements || []).catch(()=>[]),
    api("/api/sandboxes").then((r)=>r.sandboxes || []).catch(()=>[]),
    api("/api/system/operations").then(r=>r.operations).catch(()=>null),
    api("/api/system/operations/history").catch(()=>null)
  ]);
  state.data.agents = agents;
  state.data.agentTasks = tasks;
  state.data.engine = engine;
  state.data.ai = ai;
  state.data.publishingOverview = publishing;
  state.data.incidents = incidents;
  state.data.recoveries = recoveries;
  state.data.improvements = improvements;
  state.data.sandboxes = sandboxes;
  state.data.operations = operations;
  state.data.operationsHistory = operationsHistory;
  try { await loadKnowledgeData(); }
  catch (err) { if (err && err.status === 401) throw err; }
}

const KNOWLEDGE_SOURCES = {
  skills: { url: "/api/skills", field: "skills", label: "Skills" },
  memory: { url: "/api/memory", field: "memories", label: "Enterprise Memory" },
  transfers: { url: "/api/knowledge-transfers", field: "transfers", label: "Knowledge Transfers" },
  replays: { url: "/api/replays", field: "replays", label: "Decision Replays" }
};

async function loadKnowledgeData() {
  const result = {};
  await Promise.all(Object.entries(KNOWLEDGE_SOURCES).map(async ([key, source]) => {
    try {
      const response = await api(source.url);
      const rows = Array.isArray(response[source.field]) ? response[source.field] : [];
      result[key] = { label: source.label, state: rows.length ? "connected" : "no data", rows, error: null };
    } catch (err) {
      if (err && err.status === 401) throw err;
      result[key] = { label: source.label, state: "error", rows: [], error: errorText(err) };
    }
  }));
  state.data.knowledge = result;
}

function knowledgeRow(source, row) {
  if (source === "skills") {
    const definition = row.definition;
    const label = '<b>'+esc(row.name || row.key)+'</b> · '+esc(row.capability)+' · '+esc(row.enabled ? "enabled" : "disabled");
    if (definition?.catalog !== "ugc-agent-skills") return '<li>'+label+'</li>';
    const version = row.versions?.[0];
    const versionLabel = version ? ' · v'+esc(version.version)+' '+esc(version.status) : '';
    const canActivate = row.enabled && version?.status === "DRAFT";
    return '<li><details><summary>'+label+versionLabel+'</summary><p>Eingaben: '+esc(definition.inputs)+'</p><p>Ergebnis: '+esc(definition.output)+'</p><ol>'+
      (Array.isArray(definition.checklist) ? definition.checklist.map(item=>'<li>'+esc(item)+'</li>').join("") : '')+
      '</ol>'+(canActivate?'<button class="btn" type="button" data-action="skill-evaluate-activate" data-id="'+esc(row.id)+'" data-version="'+esc(version.version)+'">Prüfen und aktivieren</button>':'')+
      '</details></li>';
  }
  if (source === "memory") {
    return '<li><b>'+esc(row.key)+'</b> · '+esc(row.sourceType)+' · '+esc(row.sensitivity)+' · provenance: '+esc(row.provenance && row.provenance.source ? row.provenance.source : "missing")+'</li>';
  }
  if (source === "transfers") {
    return '<li><b>'+esc(row.key)+'</b> · '+esc(row.fromAgentKey)+' → '+esc(row.toAgentKey)+' · '+esc(row.status)+'</li>';
  }
  return '<li><b>'+esc(row.key || row.id)+'</b> · '+esc(row.mode)+' · '+esc(row.outcome)+' · hash: '+esc(String(row.contentHash || "").slice(0,12))+'</li>';
}

function knowledgePanel() {
  const knowledge = state.data.knowledge;
  if (!knowledge) {
    return heading("Knowledge & Skills", "Phase L local knowledge systems.", "") + '<section class="panel"><p class="sub">not loaded — no data displayed.</p></section>';
  }
  const sections = Object.entries(knowledge).map(([key, source]) => {
    const color = source.state === "error" ? "red" : source.state === "connected" ? "green" : "";
    let body;
    if (source.state === "error") {
      body = '<p class="notice" role="alert">error: '+esc(source.error)+'. No rows are shown for this source.</p>';
    } else if (!source.rows.length) {
      body = '<p class="sub">no data — an empty result, not an error.</p>';
    } else if (key === "skills") {
      const byAgent = new Map();
      for (const row of source.rows) {
        const agent = row.definition?.agentKey || String(row.capability || "").split(".")[0] || "Andere";
        if (!byAgent.has(agent)) byAgent.set(agent, []);
        byAgent.get(agent).push(row);
      }
      body = [...byAgent].sort(([a],[b])=>a.localeCompare(b)).map(([agent, rows])=>
        '<details><summary>'+esc(agent)+' ('+rows.length+')</summary><ul>'+rows.map(row=>knowledgeRow(key,row)).join("")+'</ul></details>'
      ).join("");
    } else {
      body = '<ul>'+source.rows.slice(0,5).map(row=>knowledgeRow(key,row)).join("")+'</ul>'+
        '<p class="sub">showing '+Math.min(5,source.rows.length)+' of '+source.rows.length+' stored rows.</p>';
    }
    return '<section class="panel"><h3>'+esc(source.label)+'</h3>'+tag(source.state,color)+body+'</section>';
  }).join("");
  return heading("Knowledge & Skills", "Phase L local knowledge systems. Truth-first: every source shows its own state; no fake or live-verified values.") +
    '<div class="notice">Local workspace data only. External live verification: not verified — external verification required. No publishing, no payment, no paid provider, no autonomous external action.</div>' + sections;
}

async function loadClippingData() {
  state.data.workflows = (await api("/api/workflows")).workflows || [];
  const media = mediaState();
  if (media.job && media.job.id) {
    try { await pollMediaJob(media.job.id); }
    catch (e) { media.error = mediaErrorText(e); }
  }
}

async function loadDiscoveryData() {
  try {
    state.data.candidates = (await api("/api/discovery/candidates")).candidates || [];
    state.data.discoveryError = null;
  } catch (e) {
    if (e && e.status === 401) throw e;
    state.data.candidates = [];
    state.data.discoveryError = errorText(e);
  }
}

async function loadAnalyticsData() {
  const [summary, posts, sources, revenue, links] = await Promise.all([
    api("/api/analytics/summary").catch(()=>null),
    api("/api/content-posts").catch(()=>({posts:[]})),
    api("/api/analytics/sources").catch(()=>null),
    api("/api/affiliate/revenue").catch(()=>null),
    api("/api/affiliate/links").then((r)=>r.links||[]).catch(()=>[])
  ]);
  state.data.analytics = summary;
  state.data.contentPosts = (posts && posts.posts) || [];
  state.data.analyticsSources = sources;
  state.data.affiliateRevenue = revenue;
  state.data.affiliateLinks = links;
}

function loadingBlock() { return state.loading && state.view !== 'overview' ? '<p class="sub">Loading…</p>' : ''; }

function overview() {
  // Command center is primary. Legacy/secondary functions remain reachable via sidebar "Weitere Module".
  return ownerCockpit.overview(state.data.ownerSnapshot?.workspaceId === state.workspaceId && !state.loading ? state.data.ownerSnapshot : null, esc);
}

function radar() {
  const items = state.data.products || [];
  const cards = items.length ? items.map(p=>'<article class="card"><div class="card-top">'+tag(p.category||"product","purple")+'<span class="score">'+formatCents(p.priceCents)+'</span></div><h3>'+esc(p.name)+'</h3><p>Persisted product opportunity.</p><div class="metrics"><div><small>Source</small><b>'+esc(p.source||"—")+'</b></div><div><small>Status</small><b>'+esc(p.status||"new")+'</b></div></div></article>').join("") : '<div class="panel">No products yet. Add one.</div>';
  return heading("Product Radar","Persisted products from /api/products.", button("＋ Add product","add-product",true)) + '<div class="cards">'+cards+'</div>' + loadingBlock();
}

function creators() {
  const rows = state.data.creators || [];
  const body = rows.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Creator</th><th>Email</th><th>Niches</th><th>Platforms</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.email||"—")+'</td><td>'+esc(r.niches||"—")+'</td><td>'+esc(r.platforms||"—")+'</td></tr>').join("")+'</tbody></table></div></section>' : '<div class="panel">No creators yet.</div>';
  return heading("Creators","Persisted creators from /api/creators.", button("＋ Add creator","add-creator",true)) + body + loadingBlock();
}

function campaigns() {
  const rows = state.data.campaigns || [];
  const body = rows.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Campaign</th><th>Goal</th><th>Status</th><th>Budget</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.goal||"—")+'</td><td>'+tag(r.status||"draft")+'</td><td>'+formatCents(r.budgetCents)+'</td></tr>').join("")+'</tbody></table></div></section>' : '<div class="panel">No campaigns yet.</div>';
  const campaignLinks = h5Table("Affiliate links for campaigns", "h5-campaign-affiliate-links", ["Token","Offer","Campaign","Disclosure"],
    (state.data.affiliateLinks||[]).map((l)=>'<tr><td><code>'+esc(l.token)+'</code></td><td>'+esc(l.offerId)+'</td><td>'+esc(l.campaignId||"—")+'</td><td>'+esc(l.disclosureText||"—")+'</td></tr>'));
  return heading("Campaigns","Persisted campaigns from /api/campaigns plus affiliate links.", button("＋ Add campaign","add-campaign",true)) + body + campaignLinks + '<p class="sub"><button class="btn" data-view="analytics" data-testid="h5-campaign-revenue-link">Open Analytics &amp; Revenue</button></p>' + loadingBlock();
}

function scripts() {
  const rows = state.data.ideas || [];
  const body = rows.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Idea</th><th>Format</th><th>Score</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.title)+'</td><td>'+esc(r.format||"—")+'</td><td>'+esc(r.score)+'</td></tr>').join("")+'</tbody></table></div></section>' : '<div class="panel">No ideas yet.</div>';
  return heading("Script Studio / Ideas","Persisted content ideas from /api/ideas.", button("＋ Add idea","add-idea",true)) + body + loadingBlock();
}

function workflowStepsHtml(steps) {
  if (!Array.isArray(steps) || !steps.length) return "keine";
  return esc(steps.map((s) => (s && s.name ? s.name : "—") + ":" + (s && s.action ? s.action : "—")).join(", "));
}

function clipping() {
  const rows = state.data.workflows || [];
  const body = rows.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Workflow</th><th>Steps</th><th>Run</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+workflowStepsHtml(r.steps)+'</td><td><button class="btn" data-action="workflow-run" data-workflow-id="'+esc(r.id)+'">Run</button></td></tr>').join("")+'</tbody></table></div></section>' : '<div class="panel">No workflows yet.</div>';
  const workflowForm = '<section class="panel"><h2>Workflow step editor</h2><form id="workflow-form" class="field-grid"><div class="field full"><label>Name</label><input name="name" required></div><div class="field"><label>Step name</label><input name="stepName"></div><div class="field"><label>Action</label><select name="action">'+WORKFLOW_ACTIONS.map(a=>'<option value="'+a+'">'+a+'</option>').join("")+'</select></div><div class="field"><button class="btn primary" type="submit">Create workflow</button></div></form><p class="sub">Steps use only registered backend actions ('+esc(WORKFLOW_ACTIONS.join(", "))+'). This build has no update route: create a new definition to change steps.</p></section>';
  const aiProducerPanel = '<section class="panel"><h2>AI Producer by OpusClip</h2>' +
    '<p class="sub">Bearbeite dein Video bei AI Producer und exportiere es als MP4. Importiere die MP4 anschließend direkt hier. Danach kannst du sie unter Media jobs ansehen und weiterverarbeiten.</p>' +
    '<p class="sub">Die Bearbeitung läuft über dein OpusClip-Konto und kann Credits verbrauchen.</p>' +
    '<a class="btn" href="https://producer.opus.pro/" target="_blank" rel="noopener noreferrer">AI Producer öffnen</a>' +
    '<form id="ai-producer-import-form" class="field-grid"><div class="field full"><label for="ai-producer-export">Exportierte MP4-Datei</label><input id="ai-producer-export" name="file" type="file" accept=".mp4,video/mp4" required></div><div class="field"><button class="btn primary" type="submit">MP4 importieren</button></div></form></section>';
  return heading("Clipping Studio","Persisted workflows via /api/workflows. Media jobs are shown only when the backend returns them.", button("Refresh","refresh",true)) + workflowForm + body + aiProducerPanel + mediaPanel() + loadingBlock();
}

function content() {
  const rows = state.data.contentPosts || [];
  const body = rows.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Platform</th><th>External ID</th><th>Title</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.platform)+'</td><td>'+esc(r.externalId)+'</td><td>'+esc(r.title||"—")+'</td></tr>').join("")+'</tbody></table></div></section>' : '<div class="panel">No content posts yet.</div>';
  return heading("Content Factory","Persisted content posts from /api/content-posts.", button("＋ Add post","add-post",true)) + body + loadingBlock();
}

function youtube() {
  const rows = state.data.candidates || [];
  const notice = state.data.discoveryError
    ? '<div class="notice" role="alert">'+esc(state.data.discoveryError)+'. Stored candidates below are the only discovery data shown.</div>'
    : '<div class="notice">Candidates are stored rows from /api/discovery/candidates. A search needs the server-side discovery MCP client/server.</div>';
  const form = '<section class="panel"><h2>Run discovery search</h2><form id="discovery-form" class="field-grid"><div class="field full"><label>Query</label><input name="query" required></div><div class="field"><button class="btn primary" type="submit">Queue search</button></div></form><p class="sub">POST /api/discovery/searches returns 503 DISCOVERY_NOT_CONFIGURED when no provider is configured.</p></section>';
  const body = rows.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Title</th><th>Channel</th><th>Link</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.title)+'</td><td>'+esc(r.channel||"—")+'</td><td><a href="'+esc(r.url||"#")+'" target="_blank" rel="noopener noreferrer">Open</a></td></tr>').join("")+'</tbody></table></div></section>' : '<div class="panel">No discovery candidates stored yet.</div>';
  return heading("YouTube Intelligence","Real discovery candidates and searches; no fabricated research.") + notice + form + body + loadingBlock();
}

function phaseg() {
  const out = state.data.phasegOutput ? '<pre class="panel" id="phaseg-result">'+esc(JSON.stringify(state.data.phasegOutput,null,2))+'</pre>' : '<div class="panel" id="phaseg-result">No Phase G request run yet.</div>';
  const form = '<section class="panel"><h2>Phase G Studio</h2><p class="sub">Live YouTube routes fail closed with YOUTUBE_NOT_CONFIGURED until a server-side API key is configured. All other actions use real backend endpoints.</p>'+
  '<p class="sub">Rights: release/pipeline actions require explicit confirmation for the selected file. This is an operator assertion, not as proof of verified rights. Auto clip ranking sends no highlights and returns an empty ranking; use Clipping Studio highlights for real ranking.</p>'+
  '<div class="field-grid"><div class="field full"><label>Discovery query</label><input id="phaseg-query" value="creator workflow"></div>'+
  '<div class="field"><button class="btn primary" data-action="phaseg-youtube">YouTube search</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-trending">Trending (DE)</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-creators">Creator discovery</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-score">Score candidate</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-sources">Media sources</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-profiles">Production profiles</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-quality">Quality reports</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-score-save">Persist score</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-scores">Stored scores</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-auto-clips">Auto clip ranking</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-thumbnail">Thumbnail (9:16)</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-vtt">SRT → VTT</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-release">Request release</button></div>'+
  '<div class="field"><button class="btn" data-action="phaseg-releases">Releases</button></div>'+
  '<div class="field"><button class="btn primary" data-action="phaseg-pipeline">Run full pipeline job</button></div>'+
  '<div class="field full"><label>Source / output name</label><input id="phaseg-source" value="source.mp4"><input id="phaseg-output" value="clip-9x16.mp4"></div>'+
  '<div class="field full"><label>SRT name for SRT → VTT</label><input id="phaseg-srt" value="captions.srt"></div>'+
  '</div></section>';
  return heading("Phase G Studio","Discovery, research, media and quality controls backed by real APIs.") + form + out + loadingBlock();
}

/* Phase H.5 read models. All values come from the API; null stays visible. */
function h5Value(value, suffix) {
  return value === null || value === undefined ? "—" : esc(String(value) + (suffix || ""));
}

function h5Verification(v) {
  if (!v) return '<span data-testid="h5-verification">'+tag("VERIFICATION_UNAVAILABLE","orange")+'</span>';
  const local = v.localVerified ? tag("LOCAL_VERIFIED","green") : tag("LOCAL_VERIFICATION_PENDING","orange");
  const external = v.externalLiveVerified ? tag("EXTERNAL_LIVE_VERIFIED","green") : tag("EXTERNAL_LIVE_VERIFIED: NONE","");
  return '<span data-testid="h5-verification">'+tag("LOCAL_IMPLEMENTED")+" "+local+" "+external+'</span>';
}

function h5Table(title, testId, headers, rows) {
  if (!rows || !rows.length) return '<section class="panel" data-testid="'+testId+'"><h2>'+esc(title)+'</h2><p class="sub">No rows.</p></section>';
  return '<section class="panel" data-testid="'+testId+'"><h2>'+esc(title)+'</h2><div class="table-wrap"><table class="table"><thead><tr>'+
    headers.map((h)=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div></section>';
}

function publishingOverviewPanel() {
  // Read models must stay visible in a fresh or failing workspace: an absent
  // overview is reported as zero rows / pending verification, not as a hidden
  // panel. No value is invented — h5Value renders null/undefined as "—".
  const p = state.data.publishingOverview || {};
  const q = p.queue || {};
  const counts = q.counts || {};
  const blockers = q.blockers || [];
  const summary = '<section class="panel" data-testid="h5-publishing-queue"><h2>Publishing queue & blockers</h2>'+
    '<div class="stats">'+
      stat("QUEUED", h5Value(counts.QUEUED), "Durable jobs", "◷")+
      stat("RUNNING", h5Value(counts.RUNNING), "Leased", "▶")+
      stat("DEAD LETTER", h5Value(counts.DEAD_LETTER), "Needs retry", "⚠")+
    '</div>'+
    '<p class="sub">Blockers: '+(blockers.length ? esc(blockers.join(", ")) : "none")+'</p>'+
    h5Verification(p.verification || { localVerified:false, externalLiveVerified:false })+
    '<div class="field-grid"><div class="field"><button class="btn" data-action="h5-account-form">＋ Account</button></div>'+
    '<div class="field"><button class="btn" data-action="h5-approval-form">＋ Approval</button></div>'+
    '<div class="field"><button class="btn" data-action="h5-schedule-form">＋ Schedule</button></div></div></section>';
  const schedules = h5Table("Planned publishing (timezone aware)", "h5-publishing-schedules",
    ["Platform","Account","Local time","Timezone","Run at (UTC)","Status","Last error"],
    (p.schedules||[]).map((s)=>'<tr><td>'+esc(s.platform)+'</td><td>'+esc(s.accountKey||"—")+'</td><td>'+esc(s.localTime)+'</td><td>'+esc(s.timezone)+'</td><td>'+esc(s.runAt)+'</td><td>'+tag(s.status)+'</td><td>'+esc(s.lastError||"—")+'</td></tr>'));
  const jobs = h5Table("Publishing jobs", "h5-publishing-jobs",
    ["Job","Platform","Status","Attempts","Progress","Action"],
    (p.jobs||[]).map((j)=>'<tr><td>'+esc(j.id)+'</td><td>'+esc(j.payload?.platform||"—")+'</td><td>'+tag(j.status)+'</td><td>'+esc(j.attempts)+'/'+esc(j.maxAttempts)+'</td><td>'+esc(j.progress?.stage||"—")+'</td><td>'+(j.status==="DEAD_LETTER"?'<button class="btn primary" data-action="h5-job-retry" data-job-id="'+esc(j.id)+'">Retry</button>':"—")+'</td></tr>'));
  const approvals = h5Table("Human approvals", "h5-publishing-approvals",
    ["Approval","Status","Binding","Decided at","Action"],
    (p.approvals||[]).map((a)=>'<tr><td>'+esc(a.id)+'</td><td>'+tag(a.status)+'</td><td><code>'+esc(String(a.entityId||"").slice(0,80))+'</code></td><td>'+esc(a.decidedAt||"—")+'</td><td>'+(a.status==="approved"?'<button class="btn primary" data-action="h5-approval-revoke" data-id="'+esc(a.id)+'">Revoke</button>':"—")+'</td></tr>'));
  const accounts = h5Table("Target accounts", "h5-publishing-accounts",
    ["Platform","Account","Display name","Status","Credentials","Token expiry / retry","Action"],
    (p.accounts||[]).map((a)=>'<tr><td>'+esc(a.platform)+'</td><td>'+esc(a.accountKey)+'</td><td>'+esc(a.displayName||"—")+'</td><td>'+tag(a.status)+'</td><td>'+esc(a.credentialConfigured===true?(a.credentialReadable===false?"Stored; unreadable":a.identityVerified===true?"Identity previously verified":"Stored; identity unverified"):a.credentialConfigured===false?"Not configured":"Unknown")+'</td><td>'+esc(a.credentialExpiresAt||"—")+(a.refreshInProgress?' · Refresh running':a.nextRefreshAt?' · Retry after '+esc(a.nextRefreshAt):'')+'</td><td>'+(a.status==="ACTIVE"?'<button class="btn primary" data-action="h5-account-disable" data-id="'+esc(a.id)+'">Disable</button>':'<button class="btn" data-action="h5-account-enable" data-id="'+esc(a.id)+'">Enable</button>')+(a.credentialConfigured===true?' <button class="btn" data-action="h5-account-disconnect" data-id="'+esc(a.id)+'">Disconnect locally</button>':"")+(['youtube','tiktok','instagram'].includes(a.platform) && a.status==='ACTIVE'?' <button class="btn" data-action="h5-account-oauth" data-platform="'+esc(a.platform)+'" data-id="'+esc(a.id)+'">Authorize '+esc(a.platform)+'</button>':'')+(['youtube','tiktok','instagram'].includes(a.platform) && a.status==='ACTIVE' && a.identityVerified===true?' <button class="btn" data-action="h5-account-refresh" data-id="'+esc(a.id)+'">Refresh</button>':'')+(['youtube','tiktok','instagram'].includes(a.platform) && a.identityVerified===true?' <button class="btn" data-action="h5-account-revoke" data-id="'+esc(a.id)+'">Revoke provider grant</button>':'')+'</td></tr>'));
  const adapters = h5Table("Official adapters", "h5-publishing-adapters",
    ["Platform","Status","Credential source","Missing variables"],
    (p.adapters||[]).map((a)=>'<tr><td>'+esc(a.platform)+'</td><td>'+tag(a.status)+'</td><td>'+esc(a.credentials?.source||"—")+'</td><td>'+esc((a.credentials?.missingEnv||[]).join(", ")||"—")+'</td></tr>'));
  return summary + schedules + jobs + approvals + accounts + adapters;
}

function affiliateRevenuePanel() {
  // The revenue panel is a fixed part of the analytics view. With no rows it
  // shows explicit missing markers ("—") instead of disappearing; this is an
  // empty state, not an invented zero or a fabricated earning.
  const r = state.data.affiliateRevenue || {};
  const links = state.data.affiliateLinks || [];
  const dimensions = (title, testId, rows) => h5Table(title, testId, ["Key","Clicks","Conversions","Revenue (cents)","Commission (cents)"],
    (rows||[]).map((d)=>'<tr><td>'+esc(d.key)+'</td><td>'+esc(d.clicks)+'</td><td>'+esc(d.conversions)+'</td><td>'+esc(d.revenueCents)+'</td><td>'+h5Value(d.commissionCents)+'</td></tr>'));
  const stats = '<section class="panel" data-testid="h5-affiliate-revenue">'+
    '<div data-testid="h5-affiliate-summary"><h2>Truth-first affiliate revenue</h2>'+
    '<div class="stats">'+
      stat("Total commission", h5Value(r.totalCommissionCents), "Only real supplied commissions", "€")+
      stat("Disclosed clicks", h5Value(r.disclosedClicks), "Links with disclosure text", "✓")+
      stat("Undisclosed clicks", h5Value(r.undisclosedClicks), "No disclosure on link", "⚠")+
      stat("Duplicate events", h5Value(r.duplicateExternalEvents), "Deduplicated", "◇")+
    '</div>'+
    '<p class="sub">Revenue is approved + paid conversions only. Missing values stay "—" instead of becoming zero.</p>'+
    '<button class="btn" data-action="h5-link-form">＋ Affiliate link</button></div></section>';
  const linkRows = h5Table("Affiliate links & disclosure", "h5-affiliate-links", ["Token","Offer","Campaign","Creator","Commission bps","Disclosure"],
    links.map((l)=>'<tr><td><code>'+esc(l.token)+'</code></td><td>'+esc(l.offerId)+'</td><td>'+esc(l.campaignId||"—")+'</td><td>'+esc(l.creatorId||"—")+'</td><td>'+h5Value(l.commissionBps)+'</td><td>'+esc(l.disclosureText||"—")+'</td></tr>'));
  return stats +
    dimensions("Revenue per clip", "h5-revenue-by-clip", r.byClip||[]) +
    dimensions("Revenue per creator", "h5-revenue-by-creator", r.byCreator||[]) +
    dimensions("Revenue per platform", "h5-revenue-by-platform", r.byPlatform||[]) +
    dimensions("Revenue per campaign", "h5-revenue-by-campaign", r.byCampaign||[]) +
    dimensions("Revenue per UTM source", "h5-revenue-by-utm", r.byUtmSource||[]) + linkRows;
}

function analyticsSourcesPanel() {
  const s = state.data.analyticsSources || {};
  const sources = Array.isArray(s.sources) ? s.sources : [];
  const missing = Array.isArray(s.missing) ? s.missing : ["sources:UNAVAILABLE"];
  const cards = sources.length
    ? sources.map((x)=>'<article class="card">'+tag(x.available?"OK":x.reason, x.available?"green":"orange")+'<h3>'+esc(x.source)+'</h3><p class="sub">'+esc(x.rowCount)+' rows</p></article>').join("")
    : '<article class="card">'+tag("NOT_CONFIGURED","orange")+'<h3>analytics sources</h3><p class="sub">0 rows</p></article>';
  return '<section class="panel" data-testid="h5-analytics-sources"><h2>Data sources & missing markers</h2><div class="cards">'+
    cards+'</div><p class="sub">Missing: '+esc(missing.join(", ")||"none")+'</p></section>';
}

function calendar() {
  const rows = state.data.tasks || [];
  const body = rows.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Task</th><th>Status</th><th>Priority</th><th>Due</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.title)+'</td><td>'+esc(r.status)+'</td><td>'+esc(r.priority)+'</td><td>'+esc(r.dueDate?new Date(r.dueDate).toLocaleDateString():"—")+'</td></tr>').join("")+'</tbody></table></div></section>' : '<div class="panel">No tasks yet.</div>';
  return heading("Publishing Calendar / Tasks","Persisted tasks and Phase H publishing plans, approvals, queue and blockers.", button("＋ Add task","add-task",true)) + body + publishingOverviewPanel() + loadingBlock();
}

function analytics() {
  const a = state.data.analytics;
  const m = a && a.summary ? a.summary.metrics : {};
  const clicks = a && a.summary ? a.summary.clicks : 0;
  const convs = a && a.summary ? a.summary.conversions : 0;
  const posts = state.data.contentPosts || [];
  const postOptions = posts.length ? posts.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.platform+": "+(p.title||p.externalId))+'</option>').join("") : '';
  return heading("Analytics & Revenue","Aggregated from persisted snapshots/clicks. No external analytics connected.") +
  '<div class="notice">Values reflect manually recorded snapshots and clicks only. No affiliate network or analytics provider is connected.</div>' +
  '<div class="stats">'+stat("Clicks", clicks, "Recorded", "↗")+stat("Conversions", convs, "Recorded", "✓")+stat("Metrics", Object.keys(m).length, "Distinct", "⌁")+'</div>' +
  '<section class="panel"><h2>Record a metric snapshot</h2><form id="analytics-snapshot-form" class="field-grid"><div class="field"><label>Metric</label><input name="metric" required></div><div class="field"><label>Value</label><input name="value" type="number" step="any" required></div><div class="field full"><label>Source</label><input name="source" value="manual"></div><div class="field"><button class="btn primary" type="submit">Save snapshot</button></div></form></section>' +
  '<section class="panel"><h2>Record an affiliate click</h2><form id="analytics-click-form" class="field-grid"><div class="field"><label>Content post ID</label><input name="contentId"></div><div class="field"><label>Offer ID</label><input name="offerId"></div><div class="field full"><label>Idempotency key (optional)</label><input name="idempotencyKey"></div><div class="field"><button class="btn" type="submit">Save click</button></div></form></section>' +
  '<section class="panel"><h2>Content post snapshot</h2>' + (postOptions ? '<form id="content-snapshot-form" class="field-grid"><div class="field full"><label>Post</label><select name="postId" required>'+postOptions+'</select></div><div class="field"><label>Views</label><input name="views" type="number" min="0" step="1" value="0"></div><div class="field"><label>Likes</label><input name="likes" type="number" min="0" step="1" value="0"></div><div class="field"><label>Comments</label><input name="comments" type="number" min="0" step="1" value="0"></div><div class="field"><label>Shares</label><input name="shares" type="number" min="0" step="1" value="0"></div><div class="field"><label>Watch time (sec)</label><input name="watchTimeSec" type="number" min="0" step="any"></div><div class="field"><button class="btn" type="submit">Save post snapshot</button></div></form>' : '<p class="sub">Add a content post in Content Factory first; snapshots need a real post ID.</p>') + '</section>' +
  (Object.keys(m).length ? '<section class="panel"><h2>Metrics</h2><pre>'+esc(JSON.stringify(m,null,2))+'</pre></section>' : '') +
  analyticsSourcesPanel() + affiliateRevenuePanel() + loadingBlock();
}

function phaseJHistoryPanel() {
  const h = state.data.operationsHistory;
  const start = '<section class="panel" data-testid="phase-j-history"><h2>Operational history</h2>';
  if (!state.data.operations || state.data.operations.workspaceId !== state.workspaceId || !h || h.workspaceId !== state.workspaceId || !h.available || !h.samples.length) return start+'<p>No measured history available.</p></section>';
  const samples = h.samples.slice(-288);
  const max = Math.max(1,...samples.flatMap(s=>[s.queued,s.deadLetter,s.criticalOpen]));
  const series = ['queued','deadLetter','criticalOpen'].map((key,i)=>{
    const points = samples.map((s,j)=>(10+580*j/Math.max(1,samples.length-1))+','+(110-100*s[key]/max)).join(' ');
    return '<polyline fill="none" stroke="'+['#38bdf8','#f59e0b','#ef4444'][i]+'" stroke-width="2" points="'+esc(points)+'"/>';
  }).join('');
  return start+'<p>Queued (blue), dead letter (amber), critical incidents (red). Maximum scale: '+esc(max)+'</p><svg role="img" aria-label="Operational history" viewBox="0 0 600 120" width="100%">'+series+'</svg><p>'+esc(samples[0].measuredAt)+' – '+esc(samples[samples.length-1].measuredAt)+'</p></section>';
}

function phaseJOperationsPanel() {
  const o = state.data.operations;
  const start = '<section class="panel" data-testid="phase-j-operations"><h2>Operational metrics</h2>';
  if (!o || o.workspaceId !== state.workspaceId) return start+'<p>Metrics unavailable or access restricted.</p></section>';
  return start+'<p class="sub">Measured: '+esc(o.measuredAt)+'</p><div class="stats">'+
    o.quotas.map(q=>stat(esc(q.name),esc(q.used)+' / '+esc(q.limit),q.exhausted?'EXHAUSTED':'UTC daily quota','◷')).join('')+
    stat("Critical incidents",o.incidents.criticalOpen,"Unresolved","⚠")+
    stat("Dead letter",o.jobs.deadLetter,"Jobs","⚠")+
    stat("Recovery p95",o.recovery.durations.p95Ms===null?"Unavailable":esc(o.recovery.durations.p95Ms)+" ms","24h sample","↻")+
    '</div><p class="sub">External provider quotas: unknown. Workspace metrics only.</p></section>';
}

function phaseIHealthPanel() {
  const incidents = state.data.incidents || [];
  const recoveries = state.data.recoveries || [];
  const improvements = state.data.improvements || [];
  const sandboxes = state.data.sandboxes || [];
  const open = incidents.filter((i)=>i.status==="open").length;
  const stats = '<section class="panel" data-testid="h5i-summary"><h2>System Health</h2><div class="stats">'+
    stat("OPEN INCIDENTS", open, "persisted", "⚠")+
    stat("RECOVERIES", recoveries.length, "auditiert", "↻")+
    stat("IMPROVEMENTS", improvements.length, "evidenzbasiert", "↑")+
    stat("SANDBOXES", sandboxes.length, "isoliert", "▤")+
    '</div><p class="sub">Autonomous actions are approval-gated. Foreign processes and transactions are never stopped automatically.</p></section>';
  const inc = h5Table("Incident Center", "h5i-incidents", ["Kind","Severity","Status","Detected"],
    incidents.map((i)=>'<tr><td>'+esc(i.kind)+'</td><td>'+tag(i.severity)+'</td><td>'+tag(i.status)+'</td><td>'+esc(i.detectedAt||"—")+'</td></tr>'));
  const rec = h5Table("Recovery Queue & History", "h5i-recoveries", ["Recovery","Incident","Status","Action"],
    recoveries.map((r)=>'<tr><td>'+esc(r.id)+'</td><td>'+esc(r.incidentId)+'</td><td>'+tag(r.status)+'</td><td>'+esc(r.plan&&r.plan.action||"—")+'</td></tr>'));
  const imp = h5Table("Improvement Backlog", "h5i-improvements", ["Title","Score","Risk","Status"],
    improvements.map((t)=>'<tr><td><button class="btn" data-action="improvement-open" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button></td><td>'+esc(t.priorityScore)+'</td><td>'+tag(t.risk)+'</td><td>'+tag(t.status)+'</td></tr>'));
  const sb = h5Table("Coding-Agent Sandboxes", "h5i-sandboxes", ["ID","Status","Review","Approved by"],
    sandboxes.map((s)=>'<tr><td>'+esc(s.id)+'</td><td>'+tag(s.status)+'</td><td>'+esc(s.reviewJson?(s.reviewJson.approved?"approved":"rejected"):"—")+'</td><td>'+esc(s.approvedBy||"—")+'</td></tr>'));
  return stats + inc + rec + imp + sb;
}

function enginePanel() {
  const payload = state.data.engine;
  if (!payload || !payload.engine) {
    return '<section class="panel"><h2>Automation engine</h2><p class="sub">'+(state.loading ? 'Runtime status loading…' : 'Runtime status unavailable.')+'</p></section>';
  }
  const engine = payload.engine;
  const counts = (payload.queue && payload.queue.counts) || {};
  const lastTick = engine.lastTickAt ? new Date(engine.lastTickAt).toLocaleTimeString() : "not yet";
  return '<section class="panel"><h2>Automation engine</h2>' +
    '<p>' + tag(engine.running ? "RUNNING" : "IDLE", engine.running ? "green" : "orange") +
    ' <span class="sub">worker ' + esc(engine.workerId) + ' · polls every ' + Math.round((engine.intervalMs||0)/1000) + 's · last tick ' + esc(lastTick) + '</span></p>' +
    (engine.lastError ? '<p class="sub">Last error: ' + esc(engine.lastError) + '</p>' : '') +
    '<p>Queued ' + (counts.queued||0) + ' · running ' + (counts.running||0) + ' · retry ' + (counts.retryWait||0) +
    ' · waiting approval ' + (counts.waitingForApproval||0) + ' · dead letter ' + (counts.deadLetter||0) +
    ' · succeeded ' + (counts.succeeded||0) + '</p>' +
    '<button class="btn primary" data-action="engine-tick">Run engine now</button>' +
    '</section>';
}

function aiPanel() {
  const ai = state.data.ai;
  if (!ai) {
    return '<section class="panel"><h2>AI gateway</h2><p class="sub">'+(state.loading ? 'Gateway status loading…' : 'Gateway status unavailable.')+'</p></section>';
  }
  const agents = ai.agents || [];
  const budget = ai.budget || {};
  return '<section class="panel"><h2>AI gateway</h2>' +
    '<p>' + tag(ai.configured ? "OLLAMA KEY CONFIGURED" : "NOT CONFIGURED", ai.configured ? "green" : "orange") +
    ' <span class="sub">provider ' + esc(ai.provider) + ' · mode ' + esc(ai.mode) + '</span></p>' +
    '<p class="sub">Configuration/budget only — no live provider call is implied by this badge.</p>' +
    '<p>Requests today: ' + (budget.used || 0) + ' / ' + (budget.limit || 0) + ' <span class="sub">UTC day</span></p>' +
    (agents.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Agent</th><th>Model</th></tr></thead><tbody>' +
      agents.map(a => '<tr><td>' + esc(a.agentKey) + '</td><td>' + esc(a.model) + '</td></tr>').join("") + '</tbody></table></div>' : '') +
    (ai.configured ? '' : '<p class="sub">Set OLLAMA_API_KEY server-side to run agents on Ollama. Until then agent tasks use the deterministic planner, and each task output is labelled with its source.</p>') +
    '</section>';
}

function specialistReport(key) {
  const report = state.data.agentReports?.[key];
  if (!report) return "";
  if (key === "finance") {
    const totals = report.totals.map(({ currency, approvedCents, paidCents }) => {
      const amount = cents => cents === null ? "—" : (cents / 100).toFixed(2) + " " + currency;
      return '<li>Genehmigt: '+esc(amount(approvedCents))+' · Ausgezahlt: '+esc(amount(paidCents))+'</li>';
    }).join("");
    return (totals ? '<ul>'+totals+'</ul>' : '<p>Keine Provisionen mit Betrag und Währung erfasst.</p>') +
      '<p>Ohne Provisionsbetrag: '+esc(report.missingCommission)+' · Ohne Währung: '+esc(report.missingCurrency)+'</p>';
  }
  const offers = report.missingDisclosureOffers;
  return '<p>Aktive Links: '+esc(report.activeLinks)+' · Inaktive Links: '+esc(report.inactiveLinks)+'</p>' +
    (offers.length ? '<p>Angebote mit aktivem Link ohne Werbehinweis: '+esc(offers.join(", "))+'</p>' : '');
}

function agents() {
  const agents = state.data.agents || [];
  const tasks = state.data.agentTasks || [];
  const runnableAgents = agents.filter(a=>a.runnable);
  const agentOptions = runnableAgents.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join("");
  const runnableIds = new Set(runnableAgents.map(a=>a.id));
  const taskList = tasks.map(task=>{
    const ready = !task.orchestrationId && runnableIds.has(task.agentId) && (["queued","failed"].includes(task.status)
      || (task.status==="running" && Date.now()-Date.parse(task.startedAt)>120000));
    const output = task.output;
    const source = output?._meta?.source;
    const label = source === "ai" ? "KI-Ergebnis" : source === "workspace_data" ? "Workspace-Bericht"
      : source === "deterministic_planner" ? "Planungsentwurf" : "Ergebnis";
    return '<article><p><strong>'+esc(task.name)+'</strong> · '+esc(task.executionStatus || task.status)+' '+
      (task.orchestrationId?' · Run '+esc(task.orchestrationId):'')+
      (!task.orchestrationId && task.status === "queued" ? ' <button class="btn" type="button" data-action="agent-task-run" data-id="'+esc(task.id)+'">Orchestrierung starten</button>' : '')+
      (ready?'<button class="btn" type="button" data-action="agent-task-run-manual" data-id="'+esc(task.id)+'">Ausführen</button>':'')+'</p>'+
      (task.error?'<p role="alert">'+esc(task.error)+'</p>':'')+
      (output?'<details><summary>'+esc(label)+'</summary><pre class="pre-wrap">'+esc(JSON.stringify(output,null,2))+'</pre></details>':'')+
      '</article>';
  }).join("");
  const specialists = agents.filter(a=>a.enabled && ["finance", "affiliate-monitoring"].includes(a.role));
  return heading("Agent Control","Persisted agents/tasks from /api/agents and /api/agent-tasks plus publishing agent status.") +
  enginePanel() +
  phaseJOperationsPanel() +
  phaseJHistoryPanel() +
  phaseIHealthPanel() +
  publishingOverviewPanel() +
  aiPanel() +
  knowledgePanel() +
  specialists.map(a=>'<section class="panel"><h2>'+esc(a.name)+'</h2><button class="btn" type="button" data-action="specialist-report" data-agent-role="'+esc(a.role)+'">Bericht abrufen</button>'+specialistReport(a.role)+'</section>').join("") +
  '<section class="panel"><h2>Add agent</h2><form id="agent-form" class="field-grid"><div class="field"><label>Name</label><input name="name" required></div><div class="field"><label>Role</label><input name="role" required></div><div class="field"><button class="btn primary" type="submit">Create agent</button></div></form>' + (agents.length ? agents.map(a=>'<p>'+esc(a.name)+' — '+esc(a.role)+'</p>').join("") : '<p class="sub">No agents yet.</p>') + '</section>' +
  '<section class="panel"><h2>Agentenaufträge</h2><form id="agent-task-form" class="field-grid"><div class="field"><label for="agent-task-name">Auftrag</label><input id="agent-task-name" name="name" maxlength="160" required></div>'+
  '<div class="field"><label for="agent-task-agent">Agent</label><select id="agent-task-agent" name="agentId"><option value="">Ohne Zuordnung (Orchestrierung)</option>'+agentOptions+'</select></div>'+
  '<div class="field full"><label for="agent-task-input">Briefing</label><textarea id="agent-task-input" name="input" maxlength="4000" rows="3"></textarea></div>'+
  '<div class="field"><button class="btn primary" type="submit">Auftrag anlegen</button></div></form>'+
  (taskList||'<p class="sub">Noch keine Aufträge.</p>')+'</section>'+loadingBlock();
}

function integrations() {
  const rows = state.data.integrations || [];
  const cards = rows.length ? rows.map(i=>{
    const status = String(i.status || "NOT_CONFIGURED");
    const liveAdapter = i.liveAdapter === true ? "liveAdapter: true" : "liveAdapter: false";
    return '<article class="card">'+tag(status, status==="CREDENTIALS_ONLY"||status==="CONFIGURED"?"orange":"")+'<h3>'+esc(i.name||i.provider)+'</h3><p>'+esc(i.description||"")+'</p><p class="sub">provider: '+esc(i.provider||"")+' · '+esc(liveAdapter)+'</p><p class="sub">No live adapter connected; status reflects stored credentials only.</p></article>';
  }).join("") : '<div class="panel">No integrations.</div>';
  const options = rows.map(i=>'<option value="'+esc(i.provider)+'">'+esc(i.name||i.provider)+'</option>').join("");
  const form = rows.length ? '<section class="panel"><h2>Save a credential</h2><form id="integration-form" class="field-grid"><div class="field"><label>Provider</label><select name="provider" required>'+options+'</select></div><div class="field"><label>API key</label><input name="apiKey" type="password" autocomplete="off" required></div><div class="field"><button class="btn primary" type="submit">Save credential</button></div></form><p class="sub">POST /api/integrations/:provider stores only a masked hint server-side. liveAdapter:false — this does not establish a live connection.</p></section>' : '<section class="panel"><p class="sub">No providers available for credential entry.</p></section>';
  return heading("Integrations","Honest status from /api/integrations. No secrets stored in browser.") + '<div class="notice">Credentials are never stored in browser code. Set API keys server-side via env or POST /api/integrations/:provider.</div>' + form + '<div class="cards">'+cards+'</div>' + loadingBlock();
}

function mediaState() {
  if (!state.data.media) state.data.media = { asset:null, job:null, clips:[], highlights:[], subtitles:"", subtitlesCues:[], subtitlesName:"", previewUrl:null, selectedClips:[], selectedHighlights:[], exports:[], error:null };
  return state.data.media;
}

function mediaErrorText(err) {
  const code = err && (err.code || (err.details && err.details.code));
  if (code === "NOT_CONFIGURED") return "NOT_CONFIGURED: media runtime is not configured on the server.";
  if (err?.status === 413) return "Die Datei überschreitet das Upload-Limit.";
  if (code === "INVALID_MP4_IMPORT") return "Wähle eine exportierte MP4-Datei aus.";
  return errorText(err);
}

function fileNameFrom(file) {
  const raw = typeof file === "string" ? file : (file && file.name || "");
  return String(raw).split(/[\\/]/).pop() || "";
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    if (typeof file.content === "string") { resolve(file.content); return; }
    if (typeof FileReader === "undefined") { reject(new Error("FILE_READER_UNAVAILABLE")); return; }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",").pop() || "");
    reader.onerror = () => reject(reader.error || new Error("FILE_READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

function extractMediaResult(result) {
  const media = mediaState();
  // The backend persists exported clips in `result.items` (and a transcription
  // projection in `result.transcription`), not in `result.clips`.
  const items = result && Array.isArray(result.items) ? result.items : (result && Array.isArray(result.clips) ? result.clips : []);
  media.clips = items.map((item, index) => ({
    name: item && (item.outputName || item.name) || "clip-" + (index + 1) + ".mp4",
    ok: item && item.ok === true,
    error: item && item.error || null,
    durationMs: item && item.durationMs || 0,
  }));
  const transcription = result && result.transcription;
  media.highlights = transcription && Array.isArray(transcription.highlights) ? transcription.highlights : (result && Array.isArray(result.highlights) ? result.highlights : []);
  // Full transcript text is intentionally not returned by the job result.
  media.subtitles = transcription && transcription.textLength ? "Transcript available (" + transcription.textLength + " characters); full text via the transcription endpoint." : "";
  media.subtitlesCues = result && Array.isArray(result.cues) ? result.cues : [];
  media.selectedClips = media.selectedClips.filter((i) => i < media.clips.length);
}

function mediaResult(job) {
  return job && job.payload && job.payload.result ? job.payload.result : (job && job.result ? job.result : null);
}

async function uploadMedia(file, fromAiProducer = false) {
  const basename = fileNameFrom(file);
  if (!basename) throw new Error("INVALID_FILE_NAME");
  const workspaceId = state.workspaceId;
  const res = fromAiProducer
    ? await api("/api/media/upload?source=ai-producer&name=" + encodeURIComponent(basename), {
        method:"POST", headers:{"Content-Type":"application/octet-stream"}, body:file
      })
    : await api("/api/media/upload", {
        method:"POST", body:JSON.stringify({ name:basename, contentBase64:await readFileAsBase64(file) })
      });
  if (workspaceId !== state.workspaceId) return null;
  if (fromAiProducer) {
    const previousPreview = mediaState().previewUrl;
    if (previousPreview) URL.revokeObjectURL(previousPreview);
    state.data.media = null;
  }
  const media = mediaState();
  media.asset = res && (res.upload || res.asset || res.file) || null;
  media.error = null;
  return media.asset;
}

async function createMediaJob(name, language) {
  const clean = String(name || "").trim();
  if (!clean) throw new Error("FILE_NAME_REQUIRED");
  const lang = MEDIA_LANGUAGES.indexOf(language) >= 0 ? language : "auto";
  const media = mediaState();
  // Backend contract: sourceName + clips[] (each with name/start/duration).
  // Use real detected highlights when present; otherwise start from a bounded
  // local draft clip and let the backend report CLIP_OUT_OF_RANGE honestly.
  const highlights = Array.isArray(media.highlights) ? media.highlights : [];
  const clips = highlights.length
    ? highlights.slice(0, 12).map((highlight, index) => ({
        name: clean.replace(/\.[^.]+$/, "") + "-highlight-" + (index + 1) + ".mp4",
        start: clipTime(highlight, "start"),
        duration: Math.max(0.1, clipTime(highlight, "end") - clipTime(highlight, "start")),
        vertical: true,
      }))
    : [{ name: clean.replace(/\.[^.]+$/, "") + "-draft-1.mp4", start: 0, duration: 10, vertical: true }];
  const body = { sourceName: clean, language: lang, clips };
  if (media.subtitlesName) body.subtitlesName = media.subtitlesName;
  const res = await api("/api/media/jobs", { method:"POST", body: JSON.stringify(body) });
  media.job = res && (res.job || res) || null;
  media.error = null;
  return media.job;
}

async function processMediaJob(id) {
  const jobId = String(id || "").trim();
  if (!jobId) throw new Error("JOB_ID_REQUIRED");
  const res = await api("/api/media/jobs/" + encodeURIComponent(jobId) + "/process", { method:"POST", body: JSON.stringify({}) });
  const media = mediaState();
  media.job = res && (res.job || res) || media.job;
  const result = mediaResult(media.job);
  if (result) extractMediaResult(result);
  return media.job;
}

async function pollMediaJob(id) {
  const jobId = String(id || "").trim();
  if (!jobId) throw new Error("JOB_ID_REQUIRED");
  const res = await api("/api/media/jobs/" + encodeURIComponent(jobId));
  const media = mediaState();
  media.job = res && (res.job || res) || null;
  const result = mediaResult(media.job);
  if (result) extractMediaResult(result);
  return media.job;
}

async function previewMediaFile(name) {
  const clean = String(name || "").trim();
  if (!clean) throw new Error("FILE_NAME_REQUIRED");
  const blob = await api("/api/media/files/" + encodeURIComponent(clean), { asBlob:true });
  const media = mediaState();
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    if (media.previewUrl && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(media.previewUrl);
    media.previewUrl = URL.createObjectURL(blob);
  }
  return media.previewUrl;
}

async function cancelMediaJob(id) {
  const jobId = String(id || "").trim();
  if (!jobId) throw new Error("JOB_ID_REQUIRED");
  return api("/api/jobs/" + encodeURIComponent(jobId) + "/cancel", { method:"POST", body: JSON.stringify({}) });
}

async function retryMediaJob(id) {
  const jobId = String(id || "").trim();
  if (!jobId) throw new Error("JOB_ID_REQUIRED");
  return api("/api/jobs/" + encodeURIComponent(jobId) + "/retry", { method:"POST", body: JSON.stringify({}) });
}

async function detectHighlights() {
  const media = mediaState();
  // Job results already carry bounded highlight projections from the real
  // transcript. Reuse them; only fall back to an explicit text analysis when
  // the caller supplies transcript text (the job deliberately omits full text).
  const jobResult = mediaResult(media.job);
  const existing = jobResult && jobResult.transcription && Array.isArray(jobResult.transcription.highlights)
    ? jobResult.transcription.highlights : [];
  if (existing.length) {
    media.highlights = existing;
    return media.highlights;
  }
  const text = media.subtitles && !media.subtitles.startsWith("Transcript available") ? media.subtitles : "";
  if (!String(text).trim()) throw new Error("NO_TRANSCRIPT_TO_ANALYZE");
  const keywords = $("#media-keywords") ? String($("#media-keywords").value || "").split(",").map((k) => k.trim()).filter(Boolean) : [];
  const res = await api("/api/media/transcription/highlights", { method:"POST", body: JSON.stringify({ text:String(text), keywords:keywords, limit:5 }) });
  media.highlights = res && Array.isArray(res.highlights) ? res.highlights : [];
  return media.highlights;
}

async function writeSubtitles() {
  const media = mediaState();
  if (!media.subtitlesCues.length) throw new Error("NO_CUES_IN_JOB_RESULT");
  const base = fileNameFrom(media.asset && (media.asset.name || media.asset.basename) || (media.job && media.job.name) || "captions");
  const name = String(base || "captions").replace(/\.[^.]+$/, "") + ".srt";
  const res = await api("/api/media/subtitles", { method:"POST", body: JSON.stringify({ name, cues: media.subtitlesCues }) });
  media.subtitlesName = res && res.subtitles && res.subtitles.path ? name : media.subtitlesName;
  return res;
}

function clipTime(clip, key) {
  const ms = Number(clip && clip[key + "Ms"]);
  if (Number.isFinite(ms)) return ms / 1000;
  const sec = Number(clip && clip[key + "Sec"]);
  if (Number.isFinite(sec)) return sec;
  return 0;
}

async function exportSelectedClips() {
  const media = mediaState();
  const indices = media.selectedClips.filter((i) => media.clips[i]);
  if (!indices.length) throw new Error("SELECT_AT_LEAST_ONE_CLIP");
  const inputName = fileNameFrom(media.asset && (media.asset.name || media.asset.basename) || (media.job && media.job.inputName) || "");
  if (!inputName) throw new Error("UPLOAD_A_FILE_FIRST");
  const exports = [];
  for (const i of indices) {
    const clip = media.clips[i];
    const start = clipTime(clip, "start");
    const end = clipTime(clip, "end");
    // Job results report durationMs; export expects seconds. Accept both real
    // projections and older second-based shapes, never fabricate a duration.
    const ms = Number(clip && clip.durationMs);
    const duration = end > start ? end - start
      : Number.isFinite(ms) && ms > 0 ? ms / 1000
      : Number(clip && clip.durationSec || clip && clip.duration);
    if (!Number.isFinite(duration) || duration <= 0) throw new Error("CLIP_" + i + "_HAS_NO_DURATION");
    const outputName = fileNameFrom(clip.name || clip.fileName || "clip-" + (i + 1) + ".mp4") || "clip-" + (i + 1) + ".mp4";
    const body = { inputName, outputName, start, duration, vertical:true };
    if (media.subtitlesName) body.subtitlesName = media.subtitlesName;
    exports.push(await api("/api/media/export", { method:"POST", body: JSON.stringify(body) }));
  }
  media.exports = exports;
  return exports;
}

function mediaPanel() {
  const media = mediaState();
  const job = media.job;
  const assetName = fileNameFrom(media.asset && (media.asset.name || media.asset.basename) || (job && job.name) || "");
  const stage = job && job.stage !== undefined && job.stage !== null ? esc(job.stage) : "—";
  const progress = job && typeof job.progress === "number" && Number.isFinite(job.progress) ? esc(Math.round(job.progress * 100) + "%") : "—";
  const clips = Array.isArray(media.clips) && media.clips.length ? media.clips.map((c, i) => {
    const range = c && c.startMs !== undefined && c.startMs !== null && c.endMs !== undefined && c.endMs !== null
      ? c.startMs + "–" + c.endMs + " ms" : "times unavailable";
    return '<label class="task"><input type="checkbox" data-action="clip-toggle" data-clip-index="'+i+'"'+(media.selectedClips.indexOf(i) >= 0 ? ' checked' : '')+'><span class="task-text"><b>'+esc(c.name || c.fileName || "clip-" + (i + 1))+'</b><small>'+esc(range)+'</small></span></label>';
  }).join("") : '<p class="sub">No clips returned by the job result yet.</p>';
  const highlights = Array.isArray(media.highlights) && media.highlights.length ? media.highlights.map((h, i) => '<label class="task"><input type="checkbox" data-action="highlight-toggle" data-highlight-index="'+i+'"'+(media.selectedHighlights.indexOf(i) >= 0 ? ' checked' : '')+'><span class="task-text"><b>'+esc(String(h.text || "").slice(0, 120))+'</b><small>score '+esc(h.score)+' · '+esc((h.reasons || []).join(", "))+'</small></span></label>').join("") : '<p class="sub">No highlights returned yet.</p>';
  const controls = job && job.id ? '<p><button class="btn" data-action="media-process">Process</button> <button class="btn" data-action="media-poll">Poll status</button> <button class="btn" data-action="media-cancel">Cancel</button> <button class="btn" data-action="media-retry">Retry</button></p>' : '<p class="sub">Start a job to enable process/poll/cancel/retry.</p>';
  return '<section class="panel"><h2>Media jobs</h2>' +
    (media.error ? '<div class="notice" role="alert">'+esc(media.error)+'</div>' : '') +
    '<form id="media-upload-form" class="field-grid"><div class="field full"><label>Video/audio file</label><input id="media-file" name="file" type="file" accept="video/*,audio/*" required></div><div class="field"><button class="btn primary" type="submit">Upload</button></div></form>' +
    '<form id="media-job-form" class="field-grid"><div class="field full"><label>Uploaded file name</label><input id="media-name" name="name" value="'+esc(assetName)+'" required></div><div class="field"><label>Language</label><select id="media-language" name="language">'+MEDIA_LANGUAGES.map((l) => '<option value="'+l+'"'+(l === "auto" ? ' selected' : '')+'>'+l+'</option>').join("")+'</select></div><div class="field"><button class="btn" type="submit">Start transcription job</button></div><div class="field"><button class="btn" type="button" data-action="media-preview">Preview file</button></div></form>' +
    '<div class="metrics"><div><small>Job</small><b>'+esc(job && job.id || "—")+'</b></div><div><small>Stage</small><b>'+stage+'</b></div><div><small>Progress</small><b>'+progress+'</b></div></div>' + controls +
    (media.previewUrl ? '<video controls class="max-w-full" src="'+esc(media.previewUrl)+'"></video>' : '<p class="sub">No preview loaded. Preview uses GET /api/media/files/:name.</p>') +
    '<h3>Subtitle preview</h3><textarea id="media-subtitle-text" rows="5" readonly>'+esc(media.subtitles || "")+'</textarea>' +
    '<form id="media-highlights-form" class="field-grid"><div class="field full"><label>Keywords (comma separated)</label><input id="media-keywords" name="keywords"></div><div class="field"><button class="btn" type="submit">Detect highlights</button></div><div class="field"><button class="btn" type="button" data-action="media-subtitles">Write SRT</button></div></form>' +
    '<h3>Highlight selection</h3>'+highlights+
    '<h3>Clip selection (multiple)</h3>'+clips+
    '<p><button class="btn primary" data-action="media-export">Export selected clips</button></p>' +
    '<p class="sub">All stages, clips and subtitles come from the media job result. NOT_CONFIGURED and missing credentials are shown as returned by the backend.</p></section>';
}

async function runMediaAction(action, message) {
  const workspaceId = state.workspaceId;
  try {
    const result = await action();
    if (workspaceId !== state.workspaceId) return null;
    mediaState().error = null;
    if (message) toast(message);
    render();
    return result;
  } catch (e) {
    if (workspaceId !== state.workspaceId) return null;
    const message = mediaErrorText(e);
    mediaState().error = message;
    toast(message);
    render();
    return null;
  }
}

async function loadBrowserData() {
  const status = await api('/api/browser/status').catch(()=>({runtime:{available:false,message:'status unavailable'}, tools:[]}));
  const sessions = await api('/api/browser/sessions').catch(()=>({sessions:[]}));
  const toolList = await api('/api/browser/mcp/tools').catch(()=>({tools:[]}));
  const list = sessions.sessions || [];
  const sid = state.browserSessionId || (list[0] && list[0].id) || '';
  state.browserSessionId = sid;
  const session = sid ? await api('/api/browser/sessions/'+sid).then(r=>r.session).catch(()=>null) : null;
  const screen = session && session.runtimeSessionId ? await api('/api/browser/sessions/'+sid+'/screenshot').catch(()=>null) : null;
  const tools = Array.isArray(toolList.tools) ? toolList.tools.map((t) => t.name || t).filter(Boolean) : (Array.isArray(status.tools) ? status.tools : []);
  return { status, list, sid, session, screen, tools, read:null, result:null };
}

function browserActor() { return { actorType:"human", actorId:(state.user && state.user.id) || "human" }; }

function agentBrowser() {
  const b = state.data.browser || { status:{runtime:{available:false,message:'not loaded'}}, list:[], sid:'', session:null, screen:null, tools:[], read:null, result:null };
  const status = b.status;
  const sid = b.sid;
  const session = b.session;
  const screen = b.screen;
  const tabs = (session && Array.isArray(session.tabs)) ? session.tabs : [];
  const statusText = status.runtime && status.runtime.available ? 'Runtime connected' : 'Runtime blocked/unavailable';
  const workspaceText = state.workspaceId ? state.workspaceId : 'none';
  const controlText = session ? session.controllerState : 'none';
  const controllerText = session ? (session.controllerActorId || 'none') : 'none';
  const tabsHtml = tabs.length ? tabs.map(function(t) {
    return '<span class="tag '+(t.id===session.activeTabId?'blue':'')+'">'+esc(t.title||t.url||t.id)+'</span> ' +
      '<button class="btn '+(t.id===session.activeTabId?'primary':'')+'" data-action="browser-switch-tab" data-tab-id="'+esc(t.id)+'">Switch</button> ' +
      '<button class="btn" data-action="browser-close-tab" data-tab-id="'+esc(t.id)+'">Close</button> ';
  }).join('<br>') : '<div class="panel">No tabs yet.</div>';
  const tools = Array.isArray(b.tools) ? b.tools : [];
  const toolOptions = tools.length ? tools.map((t) => '<option value="'+esc(t)+'">'+esc(t)+'</option>').join("") : '';
  return heading("Agent Browser","Shared human/agent browser workspace. Runtime: "+statusText) +
    '<section class="panel"><div class="field-grid">' +
      '<div class="field full"><label>Workspace</label><input value="'+esc(workspaceText)+'" readonly></div>' +
      '<div class="field full"><label>Session</label><input value="'+esc(sid||'none')+'" readonly></div>' +
      '<div class="field full"><label>Control</label><input value="'+esc(controlText)+'" readonly></div>' +
      '<div class="field full"><label>Controller</label><input value="'+esc(controllerText)+'" readonly></div>' +
      '<div class="field full"><label>Address</label><input id="browser-url" value="'+esc(session ? session.url : 'https://example.com')+'"></div>' +
      '<div class="field"><button class="btn primary" data-action="browser-create">New session</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-home" title="Fills the address field with the session URL or an allowed example URL; press Navigate to request navigation.">Home shortcut</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-navigate">Navigate</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-back">Back</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-forward">Forward</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-reload">Reload</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-new-tab">New tab</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-screenshot">Screenshot</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-takeover">Take over</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-close-session">Close session</button></div>' +
    '</div>' +
    '<div class="panel"><h3>Tabs</h3>'+tabsHtml+'</div>' +
    (screen && screen.base64 ? '<img alt="browser screenshot" class="max-w-full border-subtle" src="data:'+esc(screen.mimeType||'image/png')+';base64,'+screen.base64+'">' : '<div class="panel">No screenshot (runtime may be blocked).</div>') +
    '</section>' +
    '<section class="panel"><h2>Page actions</h2><div class="field-grid">' +
      '<div class="field full"><label>Selector</label><input id="browser-selector" placeholder="css selector"></div>' +
      '<div class="field full"><label>Text to type</label><input id="browser-text"></div>' +
      '<div class="field"><label>Wait ms</label><input id="browser-ms" type="number" min="0" step="100" value="500"></div>' +
      '<div class="field"><label>Download URL</label><input id="browser-download-url"></div>' +
      '<div class="field"><button class="btn" data-action="browser-read">Read</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-click">Click</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-type">Type</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-wait">Wait</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-download">Download</button></div>' +
    '</div>' + (b.read ? '<h3>Read result (untrusted page content)</h3><pre>'+esc(JSON.stringify(b.read,null,2))+'</pre>' : '<p class="sub">No read result yet. Page content is untrusted data.</p>') + '</section>' +
    '<section class="panel"><h2>Control handoff</h2><div class="field-grid"><div class="field full"><label>Agent ID</label><input id="browser-agent-id"></div>' +
      '<div class="field"><button class="btn" data-action="browser-control-request">Request control</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-control-approve">Approve control</button></div>' +
      '<div class="field"><button class="btn" data-action="browser-control-release">Release control</button></div></div></section>' +
    '<section class="panel"><h2>MCP tool call</h2>' + (toolOptions ? '<form id="browser-mcp-form" class="field-grid"><div class="field full"><label>Tool</label><select name="tool" required>'+toolOptions+'</select></div><div class="field full"><label>Arguments (JSON object; sessionId added automatically)</label><textarea name="arguments" rows="4">{}</textarea></div><div class="field"><button class="btn primary" type="submit">Call tool</button></div></form>' : '<p class="sub">No MCP tools reported by /api/browser/mcp/tools.</p>') +
      (b.result ? '<h3>Last tool result</h3><pre>'+esc(JSON.stringify(b.result,null,2))+'</pre>' : '') + '</section>' + loadingBlock();
}

function apiIntegrationStatusTag(status) {
  const color = status === "CONNECTED" ? "green"
    : ["RATE_LIMITED", "QUOTA_EXHAUSTED", "TOKEN_EXPIRED", "PROVIDER_UNAVAILABLE"].includes(status) ? "orange"
    : status === "ADAPTER_NOT_IMPLEMENTED" ? "purple" : "";
  return tag(status || "NOT_CONFIGURED", color);
}

function apiIntegrationButton(label, action, provider, primary) {
  return '<button class="btn '+(primary?"primary":"")+'" data-action="'+action+'" data-provider="'+esc(provider)+'">'+esc(label)+'</button>';
}

function apiIntegrationRedirectUri(provider) {
  if (!provider || !provider.oauth || !provider.oauth.defaultRedirectPath) return '';
  try { return new URL(provider.oauth.defaultRedirectPath, window.location.href).toString(); }
  catch { return String(provider.oauth.defaultRedirectPath); }
}

function apiIntegrationDetailPanel() {
  const d = state.data.apiIntegrationDetail;
  if (!d) return '<section class="panel"><h2>Setup assistant</h2><p class="sub">Select a provider card and choose <b>Details</b> to see official portal links, required permissions, real free-tier facts and the setup steps.</p></section>';
  const c = d.connection || {};
  const steps = (d.manualSteps||[]).map((s)=>'<li>'+esc(s)+'</li>').join('');
  const permissions = (d.requiredPermissions||[]).map((s)=>'<li>'+esc(s)+'</li>').join('');
  const unavailable = (d.unavailableWithoutCredentials||[]).map((s)=>'<li>'+esc(s)+'</li>').join('');
  const links = [d.portalUrl ? '<a href="'+esc(d.portalUrl)+'" target="_blank" rel="noopener noreferrer">Developer portal</a>' : '', d.docsUrl ? '<a href="'+esc(d.docsUrl)+'" target="_blank" rel="noopener noreferrer">Official docs</a>' : ''].filter(Boolean).join(' · ');
  const redirectHint = apiIntegrationRedirectUri(d) ? '<p class="sub">OAuth redirect URI to register: <code>'+esc(apiIntegrationRedirectUri(d))+'</code></p>' : '';
  const fields = (d.credentialFields||[]).map((f)=>'<div class="field full"><label>'+esc(f.label)+'</label><input name="'+esc(f.key)+'" type="'+esc(f.type)+'" autocomplete="off"'+(f.required?' required':'')+'><div class="sub">'+esc(f.help)+'</div></div>').join('');
  const form = fields ? '<form id="api-integration-credential-form" data-provider="'+esc(d.key)+'" class="field-grid">'+fields+'<div class="field full"><button class="btn primary" type="submit">Save encrypted credential</button></div></form>' : '<p class="sub">This provider needs no stored credential.</p>';
  const history = (d.history||[]).map((h)=>'<tr><td>'+esc(new Date(h.createdAt).toLocaleString())+'</td><td>'+esc(h.type)+'</td><td>'+esc(h.outcome)+'</td><td>'+esc(h.errorCode||"—")+'</td></tr>').join('');
  return '<section class="panel"><h2>'+esc(d.name)+' — setup</h2><p>'+esc(d.description)+'</p><p class="sub">Status: '+esc(c.status||'NOT_CONFIGURED')+' · credential: '+esc(c.credentialHint||'none')+' · token expires: '+esc(c.tokenExpiresAt||'not reported')+'</p><p>'+(links||'<span class="sub">No official portal link for an unimplemented adapter.</span>')+'</p>'+redirectHint+
    '<h3>Manual steps</h3><ol>'+(steps||'<li>No manual steps documented.</li>')+'</ol>'+
    '<h3>Required permissions</h3><ul>'+(permissions||'<li>None</li>')+'</ul>'+
    '<h3>Credentials</h3>'+form+
    '<h3>Free tier (as documented)</h3><p>'+esc(d.freeTier||'')+'</p>'+
    '<h3>Without credentials</h3><ul>'+(unavailable||'<li>None</li>')+'</ul>'+
    '<h3>Adapter note</h3><p>'+esc(d.adapterNote||'')+'</p>'+
    '<h3>Last successful call</h3><p>'+esc(c.lastSuccessAt||'never')+'</p>'+
    '<h3>Quota</h3><pre>'+esc(JSON.stringify(c.quota||{source:'not_supplied_by_provider'},null,2))+'</pre>'+
    '<h3>History</h3><div class="table-wrap"><table class="table"><thead><tr><th>Time</th><th>Event</th><th>Outcome</th><th>Error</th></tr></thead><tbody>'+(history||'<tr><td colspan="4">No events yet.</td></tr>')+'</tbody></table></div></section>';
}

function mcpConnectorPanel() {
  const connectors = state.data.mcpConnectors;
  if (!Array.isArray(connectors)) return '<section class="panel"><h3>MCP connectors</h3><p>Connector status unavailable.</p></section>';
  return '<section class="panel"><h3>MCP connectors</h3><p>Configuration and workspace policy only. Connectivity is not verified.</p>'+
    (connectors.length ? connectors.map(c=>'<article class="card"><h3>'+esc(c.id)+'</h3>'+
      '<p>'+esc(c.configured?'Configured':'Not configured')+' · '+esc(c.enabled?'Enabled':'Disabled')+' · '+esc(c.connectivity)+'</p>'+
      '<p>Tools: '+esc((c.tools||[]).join(', '))+' · '+esc(c.readOnly?'Read only':'Write capable')+' · Daily limit: '+esc(String(c.dailyLimit))+'</p>'+
      '<button class="btn" data-action="mcp-connector-toggle" data-id="'+esc(c.id)+'">'+(c.enabled?'Disable':'Enable')+'</button></article>').join(''):'<p>No registered connectors.</p>')+'</section>';
}

function apiIntegrationCenter() {
  const providers = state.data.apiIntegrations || [];
  const health = state.data.apiIntegrationHealth || {};
  const cards = providers.length ? providers.map((p)=>{
    const c = p.connection || {};
    return '<article class="card" data-provider="'+esc(p.key)+'">'+
      apiIntegrationStatusTag(c.status)+
      '<h3>'+esc(p.name)+'</h3><p>'+esc(p.description)+'</p>'+
      '<p class="sub">'+esc(p.category)+' · adapter: '+(p.liveAdapter?'live':'not implemented')+'</p>'+
      '<p class="sub">Credential: '+esc(c.credentialHint||'none')+' · source: '+esc(c.credentialSource||'none')+' · last success: '+esc(c.lastSuccessAt||'never')+'</p>'+
      '<div class="field-grid">'+
        apiIntegrationButton('Details','api-integration-detail',p.key,true)+
        apiIntegrationButton('Test connection','api-integration-test',p.key)+
        apiIntegrationButton('Refresh token','api-integration-refresh',p.key)+
        apiIntegrationButton(c.enabled?'Disable':'Enable','api-integration-toggle',p.key)+
        apiIntegrationButton('Disconnect','api-integration-disconnect',p.key)+
        (p.oauth ? apiIntegrationButton('OAuth authorize','api-integration-oauth',p.key) : '')+
      '</div></article>';
  }).join('') : '<div class="panel">No providers available.</div>';
  return heading("API Integration Center","Official provider status from real connection tests. No secrets are returned by the API.")+
    '<div class="stats">'+
      stat('Providers', String(providers.length), 'registry entries', '⚡')+
      stat('Connected', String((health.byStatus&&health.byStatus.CONNECTED)||0), 'verified by a real call', '✓')+
      stat('Open circuits', String(health.openCircuits||0), 'cooldown active', '⏱')+
      stat('Credential store', health.credentialStoreAvailable?'ready':'unavailable', 'separate master key', '🔐')+
    '</div>'+
    '<div class="notice">CONNECTED is shown only after a successful official API call or verified local adapter. Missing credentials are never simulated.</div>'+
    mcpConnectorPanel()+
    apiIntegrationDetailPanel()+
    '<div class="cards">'+cards+'</div>'+loadingBlock();
}

function setupCenter() {
  const snapshot = state.setup && state.setup.workspaceId === state.workspaceId ? state.setup : null;
  const providers = snapshot ? snapshot.providers : [];
  const health = snapshot && snapshot.health || {};
  const configured = providers.filter(p => p.connection && p.connection.credentialSource !== "none");
  const connected = providers.filter(p => p.connection && p.connection.status === "CONNECTED");
  const groups = [
    { name:"KI-Modelle", intro:"Verbinde deinen bevorzugten Chat-Provider. Ein KI-Key wird nicht automatisch für Agent-Aufgaben aktiviert.", keys:["openai_chat","claude_chat","opencode_chat","opencode_go_chat"] },
    { name:"Social Media", intro:"Für YouTube, TikTok und Instagram zuerst die App-Credentials speichern, dann OAuth autorisieren.", keys:["youtube_google","youtube_analytics","tiktok","instagram_meta"] },
    { name:"Creator & Produktion", intro:"Verbinde die Tools, die du wirklich nutzt. Nicht implementierte Adapter werden ausdrücklich gekennzeichnet.", keys:["opusclip","klap","clippingmini","higgsfield","yaps"] },
  ];
  const providerCard = p => {
    const c = p.connection || {};
    const verified = c.status === "CONNECTED";
    const hint = verified ? "Verifiziert" : c.status === "CONFIGURED" ? "Gespeichert – Test ausstehend" : c.status === "ADAPTER_NOT_IMPLEMENTED" ? "Adapter fehlt" : c.status === "NOT_CONFIGURED" ? "Noch nicht eingerichtet" : c.status || "Status unbekannt";
    return '<article class="card"><h3>'+esc(p.name)+'</h3>'+apiIntegrationStatusTag(c.status)+
      '<p class="sub">'+esc(hint)+' · '+esc(p.authType === "oauth2" ? "OAuth" : p.authType === "api_key" ? "API-Key" : p.authType)+'</p>'+
      '<p class="sub">'+esc(p.liveAdapter ? "Live-Test verfügbar" : "Keine Live-Verbindung verfügbar")+'</p>'+
      '<button class="btn primary" data-action="setup-provider" data-provider="'+esc(p.key)+'">'+(verified?"Verbindung ansehen":"Einrichten")+'</button></article>';
  };
  const sections = groups.map(group=>{
    const found = group.keys.map(k=>providers.find(p=>p.key===k)).filter(Boolean);
    return '<section class="panel"><h2>'+esc(group.name)+'</h2><p class="sub">'+esc(group.intro)+'</p><div class="cards">'+(found.length?found.map(providerCard).join(""):'<p>Für diese Kategorie sind keine Provider registriert.</p>')+'</div></section>';
  }).join("");
  const other = providers.filter(p=>!groups.some(group=>group.keys.includes(p.key)));
  const agentAvailable = !!(snapshot && snapshot.ai && snapshot.ai.configured);
  const enabledAgents = snapshot && Array.isArray(snapshot.agents) ? snapshot.agents.filter(agent => agent.enabled === true) : [];
  const agentsSeeded = enabledAgents.length > 0;
  const agentsKnown = !!(snapshot && Array.isArray(snapshot.agents));
  const skills = snapshot && snapshot.skills && Array.isArray(snapshot.skills.rows) ? snapshot.skills : null;
  const skillRows = skills ? skills.rows : [];
  const activatableSkills = skillRows.filter(row=>row.enabled === true && row.outcome === "passed" && row.versionStatus === "DRAFT");
  const readiness = snapshot?.readiness;
  const readinessRows = Array.isArray(readiness?.agents) ? readiness.agents : null;
  const readinessPanel = '<section class="panel"><h2>Agent Readiness Center</h2><p class="sub">Konfigurationsprüfung – kein Nachweis einer erfolgreichen Live-Ausführung.</p>'+
    (readinessRows ? '<p>Provider: '+esc(readiness.provider)+' · '+esc(String(readinessRows.filter(a=>a.configurationReady).length))+' / '+esc(String(readinessRows.length))+' konfigurationsbereit</p><div class="table-wrap"><table><thead><tr><th>Agent</th><th>Abteilung</th><th>Aktive Skills</th><th>Konfiguration</th><th>Blocker</th><th>Steuerung</th></tr></thead><tbody>'+
      readinessRows.map(a=>'<tr><td>'+esc(a.name)+'</td><td>'+esc(a.department)+'</td><td>'+esc(String(a.activeSkills))+' / '+esc(String(a.skills))+'</td><td>'+(a.configurationReady?tag("Bereit","green"):tag("Offen","orange"))+'</td><td>'+esc((a.blockers || []).join(", ") || "Keine bekannten") +'</td><td><button class="btn" data-action="setup-agent-toggle" data-agent-id="'+esc(a.id)+'" data-enabled="'+(a.enabled===true?"false":"true")+'">'+(a.enabled===true?"Deaktivieren":"Aktivieren")+'</button> <button class="btn" data-action="setup-agent-profile" data-agent-id="'+esc(a.id)+'">Profil bearbeiten</button> <button class="btn" data-action="setup-agent-draft" data-agent-id="'+esc(a.id)+'">Konfigurationsentwurf</button> <button class="btn" data-action="setup-agent-preflight" data-agent-id="'+esc(a.id)+'">Agent prüfen</button><p class="sub">'+esc(a.aiProvider || "Systemstandard")+' · '+esc(a.aiModel || "Standardmodell")+' · Limit: '+esc(String(a.dailyRequestLimit ?? "Standard"))+'</p></td></tr>').join("")+'</tbody></table></div>' : '<p>Status nicht verfügbar. Backend oder Zugriffsrechte prüfen.</p>')+'</section>';
  const skillPanel = '<section class="panel"><h2>Skill-Evaluation</h2>'+
    '<p class="sub">Lokale, deterministische Prüfungen. Erfolgreich evaluiert bedeutet nicht automatisch aktiviert oder produktiv ausgeführt.</p>'+
    (skills ? '<p>'+esc(String(skills.passed))+' bestanden · '+esc(String(skills.failed))+' fehlgeschlagen · '+
      esc(String(skills.notEvaluated))+' ungeprüft · '+esc(String(skills.missingVersion))+' ohne Version</p>'+
      '<button class="btn primary" data-action="setup-skills-evaluate" '+(!skills.total?'disabled':'')+'>Skills prüfen / erneut evaluieren</button>'+
      '<button class="btn" data-action="setup-skills-activate" '+(!activatableSkills.length?'disabled':'')+'>Bestandene Skills aktivieren ('+esc(String(activatableSkills.length))+')</button>'+
      '<div class="table-wrap"><table><thead><tr><th>Skill</th><th>Version</th><th>Prüfung</th><th>Aktivierung</th></tr></thead><tbody>'+
      skillRows.map(row=>'<tr><td>'+esc(row.key)+'</td><td>'+esc(row.version == null ? '—' : String(row.version))+'</td><td>'+
        esc(row.outcome)+'</td><td>'+esc(row.versionStatus || '—')+'</td></tr>').join('')+
      '</tbody></table></div>' :
      '<p class="sub">Skill-Status nicht abrufbar. Backend oder Zugriffsrechte prüfen.</p>')+
    '</section>';
  const checks = [
    { name:"Workspace", done:!!state.workspaceId, note:"Angemeldet und Workspace ausgewählt" },
    { name:"Verschlüsselter Credential Store", done:health.credentialStoreAvailable===true, note:health.credentialStoreAvailable?"Bereit":"Backend-Master-Key prüfen" },
    { name:"Externe API-Verbindung", done:connected.length>0, note:connected.length+" erfolgreich live getestete Provider" },
    { name:"Agenten-KI", done:agentAvailable, note:agentAvailable?"Laut Backend konfiguriert":"Provider-Runtime serverseitig noch nicht aktiviert" },
    { name:"Company Agents", done:agentsSeeded, note:agentsSeeded?String(enabledAgents.length)+" aktive Agenten registriert":agentsKnown?"Noch keine Company Agents – als Admin initialisieren":"Status nicht abrufbar" },
  ];
  return heading("UGC Setup Center","Schritt für Schritt starten – der Status kommt aus deinem Workspace und der API.")+
    '<div class="stats">'+stat("Workspace",state.workspaceId?"Aktiv":"Fehlt","Session-gebunden","✓")+
    stat("Zugangsdaten",String(configured.length),"API-/OAuth-Konfigurationen","🔐")+
    stat("Verifiziert",String(connected.length),"Nur erfolgreiche Live-Tests","✓")+
    stat("Agenten-KI",agentAvailable?"Konfiguriert":"Nicht bereit","Live-Ausführung nicht nachgewiesen","◉")+'</div>'+
    '<section class="panel"><h2>Einrichtungs-Checkliste</h2>'+checks.map((check,i)=>
      '<p>'+(check.done?tag("OK","green"):tag("OFFEN","orange"))+' <strong>'+esc(String(i+1)+". "+check.name)+'</strong> – '+esc(check.note)+'</p>').join("")+
      '<p class="sub">Gespeichert bedeutet nicht verbunden. Ein echter CONNECTED-Status erfordert einen erfolgreichen API-Test. Kostenpflichtige Tests nur bewusst starten.</p>'+
      '<button class="btn" data-action="setup-refresh">Status aktualisieren</button> '+
      (agentsKnown && !agentsSeeded ? '<button class="btn" data-action="setup-seed">Company Agents anlegen</button> ' : "")+
      '<button class="btn primary" data-view="agents">Agent Control öffnen</button></section>'+
    readinessPanel+
    skillPanel+
    sections+
    '<section class="panel"><h2>Weitere Integrationen</h2><div class="cards">'+(other.length?other.map(providerCard).join(""):'<p>Keine weiteren Adapter.</p>')+'</div></section>'+
    loadingBlock();
}

function chatState() {
  if (state.chat?.workspaceId !== state.workspaceId || state.chat?.userId !== state.user?.id || !state.chat) {
    state.chat = { workspaceId:state.workspaceId, userId:state.user?.id, providers:[], selected:"", threads:{} };
  }
  return state.chat;
}

async function loadChatProviders() {
  const chat = chatState();
  const response = await api("/api/chat/providers");
  if (state.chat !== chat || state.workspaceId !== chat.workspaceId) return;
  chat.providers = response.providers;
  if (!chat.providers.some(provider=>provider.key === chat.selected)) chat.selected = chat.providers[0]?.key || "";
}

function chatThread(chat, provider) {
  return (chat.threads[provider] ||= { messages:[], pending:false, draft:"", error:"" });
}

function aiChat() {
  const chat = chatState();
  const provider = chat.providers.find(item=>item.key === chat.selected);
  const title = heading("AI Chat", "ChatGPT, Claude und OpenCode Zen");
  if (!provider) return title + loadingBlock();
  const thread = chatThread(chat, provider.key);
  const ready = provider.enabled && provider.configured;
  const tabs = chat.providers.map(item=>'<button type="button" class="btn '+(item.key===provider.key?"primary":"")+
    '" data-action="chat-provider" data-provider="'+esc(item.key)+'" aria-pressed="'+(item.key===provider.key)+'">'+esc(item.name)+'</button>').join("");
  const conversation = thread.messages.map(message=>'<article class="chat-message '+message.role+'"><strong>'+
    esc(message.role === "user" ? "Du" : provider.name)+'</strong><p>'+esc(message.content)+'</p></article>').join("") ||
    '<p class="sub chat-empty-state">Noch keine Nachrichten in diesem Chat. Der Verlauf bleibt leer, bis du eine Nachricht sendest.</p>';
  const keyForm = '<details class="panel"'+(!provider.configured?' open':'')+'><summary>API-Key '+(provider.configured?'ändern':'hinterlegen')+
    '</summary><p><a href="'+esc(provider.portal)+'" target="_blank" rel="noopener noreferrer">API-Key beim Anbieter erstellen</a></p>'+
    '<form id="chat-key-form" data-provider="'+esc(provider.key)+'" class="field-grid"><div class="field full"><label for="chat-api-key">API-Key</label>'+
    '<input id="chat-api-key" name="apiKey" type="password" maxlength="512" autocomplete="off" required></div>'+
    '<div class="field"><button class="btn" type="submit">Verschlüsselt speichern</button></div></form></details>';
  return title + '<div class="chat-provider-tabs" aria-label="Anbieter">'+tabs+'</div>'+keyForm+
    '<section class="panel chat-panel"><div class="chat-header"><h2>'+esc(provider.name)+'</h2><span>'+esc(provider.model)+'</span>'+
    '<button type="button" class="btn" data-action="chat-clear"'+(thread.pending?' disabled':'')+'>Neuer Chat</button></div>'+
    '<p class="sub">'+(!provider.enabled?'Die Integration ist deaktiviert. ':!provider.configured?'Hinterlege einen API-Key, um zu chatten. ':'')+
    'Beim Senden erhält der Anbieter deine Nachricht und den zuletzt verwendeten Gesprächskontext. API-Aufrufe können Kosten verursachen.</p>'+
    '<div class="chat-history" role="log" aria-label="Chatverlauf">'+conversation+
    (thread.pending?'<p role="status">Antwort wird geladen …</p>':'')+'</div>'+
    (thread.error?'<p class="notice" role="alert">'+esc(thread.error)+'</p>':'')+
    '<form id="chat-send-form" data-provider="'+esc(provider.key)+'"><label for="chat-message">Nachricht</label>'+
    '<textarea id="chat-message" name="message" rows="3" maxlength="8000" required'+(!ready||thread.pending?' disabled':'')+'>'+
    esc(thread.draft)+'</textarea><button class="btn primary" type="submit"'+(!ready||thread.pending?' disabled':'')+'>Senden</button></form></section>';
}

async function sendChatMessage(provider, message) {
  const chat = chatState();
  const thread = chatThread(chat, provider);
  if (!message || thread.pending || !chat.providers.some(p=>p.key===provider && p.enabled && p.configured)) return;
  const userMessage = { role:"user", content:message };
  const context = [userMessage];
  let length = message.length;
  for (let i=thread.messages.length-2; i>=0 && context.length<21; i-=2) {
    const pair = thread.messages.slice(i,i+2);
    length += pair[0].content.length + pair[1].content.length;
    if (length > 24000) break;
    context.unshift(...pair);
  }
  thread.pending = true;
  thread.error = "";
  thread.draft = "";
  thread.messages.push(userMessage);
  render();
  try {
    const result = await api("/api/chat/messages", { method:"POST", body:JSON.stringify({ provider, messages:context }) });
    if (state.chat !== chat || state.workspaceId !== chat.workspaceId) return;
    thread.messages.push({ role:"assistant", content:result.message });
    if (thread.messages.length > 100) thread.messages.splice(0, 2);
  } catch (error) {
    thread.messages.pop();
    thread.draft = message;
    thread.error = errorText(error);
  } finally {
    thread.pending = false;
    if (state.chat === chat && state.workspaceId === chat.workspaceId && state.view === "ai-chat" && chat.selected === provider) {
      render();
      const history = $(".chat-history");
      if (history) history.scrollTop = history.scrollHeight;
    }
  }
}


function strategy() {
  const d = state.data.ownerSnapshot || {};
  const revenue = d.revenue?.totalCommissionCents;
  const goals = Array.isArray(state.data.goals) ? state.data.goals : null;
  return heading("Strategie & Ziele","Ziele und Kennzahlen aus echten Workspace-Daten. Keine erfundenen Zielwerte.", button("Aktualisieren","refresh",true)) +
    '<div class="stats">'+
      stat("Umsatz gesamt (IST)", revenue===undefined||revenue===null?"—": "€ "+(Number(revenue)/100).toLocaleString("de-DE",{maximumFractionDigits:0}), revenue===undefined||revenue===null?"UNBEKANNT":"Erfasste Provisionen","€")+
      stat("Gewinn MTD","—","UNBEKANNT (keine Kostenbasis)","↗")+
      stat("Zielerreichung","—","UNBEKANNT (keine Ziele erfasst)","◎")+
      stat("Offene Freigaben", d.summary?.summary?.pendingApprovals ?? "—", "IST aus Summary","✓")+
    '</div>' +
    '<section class="panel"><h2>Ziele</h2>' + (goals && goals.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Ziel</th><th>Status</th><th>Wert</th></tr></thead><tbody>'+goals.map(g=>'<tr><td>'+esc(g.name||g.title||g.id)+'</td><td>'+esc(g.status||"—")+'</td><td>'+esc(g.targetValue??"—")+'</td></tr>').join("")+'</tbody></table></div>' : '<p class="sub">Keine Ziele im Backend gespeichert. Anzeige bleibt leer statt Beispielwerte zu zeigen.</p>') + '</section>' +
    '<section class="panel"><h2>Strategie-Hinweise (datenbasiert)</h2><p class="sub">Empfehlungen werden nur aus verifizierten Workspace-Signalen abgeleitet. Bei fehlenden Daten: UNBEKANNT.</p><ul class="exception-list">'+
      ((d.stop?.active===true)?'<li class="exception-item"><span class="dot red"></span><span>STOP aktiv — Strategieausführung blockiert.</span></li>':'')+
      ((Number(d.summary?.summary?.pendingApprovals)>0)?'<li class="exception-item"><span class="dot orange"></span><span>Offene Freigaben blockieren operative Umsetzung.</span></li>':'')+
      ((d.stop?.active!==true && !Number(d.summary?.summary?.pendingApprovals))?'<li class="exception-item"><span class="dot gray"></span><span>Keine kritischen Blocker aus den abgefragten Quellen.</span></li>':'')+
    '</ul></section>' + loadingBlock();
}
function decisions() {
  const rows = Array.isArray(state.data.approvals) ? state.data.approvals : [];
  const pending = rows.filter(r => String(r.status||'').toLowerCase() === 'pending' || (!r.decidedAt && !r.status) || r.status==='PENDING');
  const body = rows.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Titel/Typ</th><th>Status</th><th>Erstellt</th><th>Aktion</th></tr></thead><tbody>'+rows.map(r=>{
    const st = String(r.status||'pending');
    const isPending = st.toLowerCase()==='pending';
    return '<tr><td>'+esc(r.title||r.actionType||r.type||r.id)+'</td><td>'+tag(st, st==='approved'?'green':st==='rejected'?'red':'orange')+'</td><td>'+esc(r.createdAt?new Date(r.createdAt).toLocaleString():"—")+'</td><td>'+(isPending?'<button class="btn" data-action="approval-approve" data-id="'+esc(r.id)+'">Freigeben</button> <button class="btn" data-action="approval-reject" data-id="'+esc(r.id)+'">Ablehnen</button>':'—')+'</td></tr>';
  }).join("")+'</tbody></table></div></section>' : '<section class="panel"><p class="sub">Keine Freigaben geladen. Leerer Zustand = keine erfassten Freigaben oder kein Zugriff.</p></section>';
  return heading("Entscheidungen","Reale Freigaben aus /api/approvals. Aktionen nutzen bestehende Backend-Endpunkte.", button("Aktualisieren","refresh",true)) +
    '<div class="stats">'+stat("Offen", pending.length, "IST", "✓")+stat("Gesamt", rows.length, "IST", "▤")+stat("Genehmigt", rows.filter(r=>String(r.status).toLowerCase()==='approved').length, "IST","✓")+stat("Abgelehnt", rows.filter(r=>String(r.status).toLowerCase()==='rejected').length, "IST","×")+'</div>' +
    body + loadingBlock();
}
function risks() {
  const incidents = Array.isArray(state.data.incidents) ? state.data.incidents : [];
  const open = incidents.filter(i => i.status === 'open');
  const body = incidents.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Incident</th><th>Schweregrad</th><th>Status</th><th>Erkannt</th></tr></thead><tbody>'+incidents.map(i=>'<tr><td>'+esc(i.title||i.type||i.id)+'</td><td>'+esc(i.severity||"—")+'</td><td>'+tag(i.status||"open", i.status==='open'?'orange':'green')+'</td><td>'+esc(i.detectedAt?new Date(i.detectedAt).toLocaleString():"—")+'</td></tr>').join("")+'</tbody></table></div></section>' : '<section class="panel"><p class="sub">Keine Incidents geladen.</p></section>';
  return heading("Risiken","Incidents und Sicherheitsereignisse aus realen Backend-Endpunkten.") +
    '<div class="stats">'+stat("Offene Incidents", open.length, "IST", "⚠")+stat("Gesamt", incidents.length, "IST", "▤")+stat("STOP", (state.data.ownerSnapshot?.stop?.active===true?"AKTIV":state.data.ownerSnapshot?.stop?.active===false?"INAKTIV":"UNBEKANNT"), "Backend-Status", "■")+'</div>' +
    body + loadingBlock();
}
function crossBusinessTruthPanel() {
  const t = state.data.crossBusiness || {};
  const rm = t.readModel;
  const m = t.margin;
  const cents = (v) => Number.isSafeInteger(v) ? "€ " + (v / 100).toLocaleString("de-DE", { maximumFractionDigits: 0 }) : "UNBEKANNT";
  const rows = Array.isArray(rm?.sources) && rm.sources.length
    ? rm.sources.map((s) => '<tr><td>' + esc(s.source) + '</td><td>' + esc(cents(s.amountCents)) + '</td><td>' + esc(s.status) + '</td><td>' + esc(s.amountState) + '</td></tr>').join('')
    : '<tr><td colspan="4">Keine erfassten Umsätze — UNBEKANNT, keine simulierten Werte.</td></tr>';
  return '<section class="panel cross-business-truth"><h2>Übergreifende Wahrheit: Umsatz &amp; Marge</h2>' +
    '<p class="sub">Nur verifizierte Workspace-Daten aus /api/revenue/read-model und /api/revenue/margin. Fehlende Werte bleiben UNBEKANNT.</p>' +
    '<div class="stats"><article class="stat"><div class="stat-label">Bestätigter Umsatz</div><div class="value">' + esc(cents(rm?.totalConfirmedCents)) + '</div></article>' +
    '<article class="stat"><div class="stat-label">Bestätigte Kosten</div><div class="value">' + esc(cents(m?.costConfirmedCents)) + '</div></article>' +
    '<article class="stat"><div class="stat-label">Marge</div><div class="value">' + esc(cents(m?.marginCents)) + '</div><div class="sub">' + esc(m?.marginState || 'UNBEKANNT') + '</div></article></div>' +
    '<div class="table-wrap"><table class="table"><thead><tr><th>Quelle</th><th>Betrag</th><th>Status</th><th>Wert</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    (t.available ? '' : '<p class="sub">Backend-Verbund nicht verfügbar — keine Werte angezeigt.</p>') + '</section>';
}

function business() {
  const d = state.data.ownerSnapshot || {};
  const rev = d.revenue?.totalCommissionCents;
  const revText = Number.isSafeInteger(rev) ? "€ "+(rev/100).toLocaleString("de-DE",{maximumFractionDigits:0}) : "—";
  const card = (name,desc,metric,meta,view,statusCls,planned) => '<article class="panel business-card '+(planned?'planned':'')+'" data-view="'+esc(view)+'"><div class="b-head"><span class="b-name">'+esc(name)+'</span><span class="tag '+(planned?'gray':statusCls)+'">'+esc(planned?'GEPLANT':(statusCls==='green'?'Verbunden':'Status offen'))+'</span></div><p class="sub">'+esc(desc)+'</p><div class="b-metric '+(metric==='—'?'unknown':'')+'">'+esc(metric)+'</div><div class="b-sub">'+esc(meta)+'</div></article>';
  return heading("Geschäftsübersicht","Reale Bereiche und Status. Keine erfundenen Umsätze.", button("Aktualisieren","refresh",true)) +
    '<div class="owner-business grid-2">' +
      card("UGC Affiliate","Produkte, Creators, Kampagnen, Affiliate-Links",revText, Number.isSafeInteger(rev)?"IST (erfasste Provisionen)":"UNBEKANNT","radar","green",false) +
      card("Creator Revenue","YouTube/Creator-Workflows und Publishing", "—","UNBEKANNT (keine Kanaldaten verknüpft)","youtube","green",false) +
      card("Clipping","Clipping-Workflows, Media-Jobs, Exporte","—","UNBEKANNT (keine Renditedaten)","clipping","green",false) +
      card("Amazon KDP","KDP-Foundation lokal (Projekte/Compliance/Freigaben). Keine Amazon-Anbindung.","—","FOUNDATION · lokal · keine Live-Daten","kdp","green",false) +
    '</div>' + crossBusinessTruthPanel() + loadingBlock();
}
function kdp() {
  const ov = state.data.kdpOverview || {};
  const projects = Array.isArray(state.data.kdpProjects) ? state.data.kdpProjects : [];
  const caps = ov.capabilities || {};
  const truth = ov.truth || {};
  const stop = ov.stopActive;
  const capTag = (v) => {
    const s = String(v||'');
    if (s.startsWith('IMPLEMENTED')) return '<span class="tag green">IMPLEMENTIERT</span>';
    if (s.startsWith('BLOCKED') || s.startsWith('NOT_IMPLEMENTED')) return '<span class="tag amber">NOT_IMPLEMENTED/BLOCKED</span>';
    return '<span class="tag gray">'+esc(s||'UNBEKANNT')+'</span>';
  };
  const rows = projects.length ? projects.map(p => '<tr><td>'+esc(p.title||'')+'</td><td>'+esc(p.productType||'')+'</td><td>'+esc(p.status||'')+'</td><td>'+esc((p.language||'de').toUpperCase())+'</td><td>'+esc(String((p.chapters||[]).length))+'</td><td>'+esc(p.updatedAt?new Date(p.updatedAt).toLocaleString('de-DE'):'—')+'</td></tr>').join('') : '<tr><td colspan="6" class="sub">Keine KDP-Projekte vorhanden. Leerer Zustand = keine erfassten Projekte.</td></tr>';
  const capRows = Object.entries(caps).map(([k,v]) => '<tr><td>'+esc(k)+'</td><td>'+capTag(v)+'</td></tr>').join('') || '<tr><td colspan="2" class="sub">Keine Capability-Daten geladen.</td></tr>';
  return heading("Amazon KDP","KDP-Department Foundation (lokal, kein Amazon-Live). Nur echte Workspace-Daten.", button("Aktualisieren","refresh",true)) +
    '<div class="notice">LOCAL_ONLY · FREE_ONLY · STOP_ACTIVE. Keine Amazon-Verbindung, keine Veröffentlichung, keine Fake-Umsätze.</div>' +
    '<div class="stats">'+
      stat("Projekte", ov.counts?.projects ?? projects.length ?? "—", "IST", "◫")+
      stat("Royalties (manuell)", ov.counts?.royalties ?? "—", "IST nur manuell/Fixture", "€")+
      stat("STOP", stop === true ? "AKTIV" : stop === false ? "INAKTIV" : "UNBEKANNT", "Systemstatus", "⛔")+
      stat("Amazon-Verbindung", truth.externalConnection || "NICHT_VERBUNDEN", "kein Live-API", "⚡")+
    '</div>' +
    '<section class="panel"><h2>Neues Buchprojekt</h2><p class="sub">Legt ein lokales KDP-Projekt im aktuellen Workspace an (keine externe Wirkung).</p>' +
    '<div class="form-grid">' +
      '<label>Title<input id="kdp-title" placeholder="Buchtitel" /></label>' +
      '<label>Produkttyp<select id="kdp-type"><option value="EBOOK">E-Book</option><option value="PAPERBACK">Taschenbuch</option><option value="HARDCOVER">Gebunden</option><option value="COLORING_BOOK">Malbuch</option><option value="PUZZLE_BOOK">Rätselbuch</option><option value="WORKBOOK">Arbeitsbuch</option><option value="NONFICTION">Sachbuch</option><option value="JOURNAL">Journal</option></select></label>' +
      '<label>Sprache<input id="kdp-lang" value="de" /></label>' +
      '<label>Nische<input id="kdp-niche" placeholder="z. B. Achtsamkeit" /></label>' +
    '</div><div class="actions-row mt-10"><button class="btn primary" id="kdp-create">Projekt anlegen</button></div></section>' +
    '<section class="panel"><h2>Projektübersicht</h2><div class="table-wrap"><table class="table"><thead><tr><th>Titel</th><th>Typ</th><th>Status</th><th>Sprache</th><th>Kapitel</th><th>Aktualisiert</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>' +
    '<section class="panel"><h2>KDP-Fähigkeiten (ehrlicher Status)</h2><div class="table-wrap"><table class="table"><thead><tr><th>Bereich</th><th>Status</th></tr></thead><tbody>'+capRows+'</tbody></table></div></section>' +
    '<section class="panel"><h2>Bereiche (Foundation)</h2>' +
    '<div class="stats">'+
      stat("Research / Keywords","NOT_IMPLEMENTED","Modell/Workflow vorbereitet, UI/API-Basis folgt","🔎")+
      stat("Manuskript / Kapitel","FOUNDATION","Kapitel-API vorhanden, Editor noch minimal","✎")+
      stat("Cover / Illustrationen","NOT_IMPLEMENTED","Asset-Referenzen/Review geplant","▣")+
      stat("Layout / PDF / EPUB","BLOCKED","Kein lokaler Export-Runtime-Nachweis","📄")+
    '</div>' +
    '<div class="stats">'+
      stat("Metadaten","FOUNDATION","Felder vorhanden, Validierung ausbaubar","⌘")+
      stat("Compliance","FOUNDATION","Checkliste/Records lokal erfassbar","✓")+
      stat("Owner Review","FOUNDATION","Approval-Record vorhanden","👤")+
      stat("Tantiemen/Analytics","FOUNDATION","Nur manueller Import, keine Live-Daten","€")+
    '</div></section>' +
    '<section class="panel"><h2>Sicherheit / Governance</h2><p class="sub">Workspace-Isolation, Auth, STOP-Gate für Export-Vorbereitung, Owner-Approval und Auditierbarkeit über bestehende Plattform. Keine automatische Veröffentlichung. Keine externen KDP-API-Aufrufe.</p></section>' +
    loadingBlock();
}
function jobs() {
  const q = state.data.engine?.queue?.counts || state.data.ops?.queue?.counts || {};
  const queueKnown = (v) => v !== undefined && v !== null;
  const queueUnknownNote = (!queueKnown(q.queued) && !queueKnown(q.running) && !queueKnown(q.retryWait) && !queueKnown(q.deadLetter))
    ? '<p class="sub">Keine Queue-Zahlen vom Backend geliefert — die Werte bleiben UNBEKANNT, es werden keine Ersatzzahlen angezeigt.</p>'
    : '';
  return heading("Jobs & Prozesse","Echte Queue-/Engine-/Operations-Daten.", button("Aktualisieren","refresh",true)) +
    enginePanel() + phaseJOperationsPanel() + phaseJHistoryPanel() +
    '<section class="panel"><h2>Queue-Überblick</h2>' + queueUnknownNote + '<div class="stats">'+
      stat("Queued", q.queued ?? "—",queueKnown(q.queued) ? "IST" : "UNBEKANNT","◷")+stat("Running", q.running ?? "—",queueKnown(q.running) ? "IST" : "UNBEKANNT","▶")+stat("Retry/Wait", q.retryWait ?? "—",queueKnown(q.retryWait) ? "IST" : "UNBEKANNT","↻")+stat("Dead letter", q.deadLetter ?? "—",queueKnown(q.deadLetter) ? "IST" : "UNBEKANNT","⚠")+
    '</div></section>' + loadingBlock();
}
function assets() {
  const assets = Array.isArray(state.data.assets) ? state.data.assets : [];
  return heading("Ressourcen & Assets","Persistierte Assets aus /api/assets.", button("Aktualisieren","refresh",true)) +
    '<div class="stats">'+stat("Assets", assets.length, "IST", "◫")+stat("Workflows", (state.data.workflows||[]).length || "—", "geladen wenn vorhanden","⚙")+stat("Posts", (state.data.contentPosts||[]).length || "—", "geladen wenn vorhanden","✳")+'</div>' +
    (assets.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Typ</th><th>Status</th></tr></thead><tbody>'+assets.map(a=>'<tr><td>'+esc(a.name||a.title||a.id)+'</td><td>'+esc(a.type||a.kind||"—")+'</td><td>'+esc(a.status||"—")+'</td></tr>').join("")+'</tbody></table></div></section>' : '<section class="panel"><p class="sub">Keine Assets geladen. Leerer Zustand = keine erfassten Assets oder Endpoint nicht verfügbar.</p></section>') + loadingBlock();
}
function knowledge() { return knowledgePanel() + loadingBlock(); }
function system() {
  return heading("Systemkontrolle","STOP, Runtime, Sicherheit und Betrieb. Nur echte Backend-Zustände.") +
    '<div class="notice">STOP nutzt den bestehenden Backend-Kill-Switch. Keine kosmetische UI.</div>' +
    phaseIHealthPanel() + phaseJOperationsPanel() + enginePanel() + aiPanel() + loadingBlock();
}
function audit() {
  const events = Array.isArray(state.data.securityEvents) ? state.data.securityEvents : [];
  return heading("Audit & Protokolle","Sicherheits- und Betriebsereignisse aus dem Workspace.", button("Aktualisieren","refresh",true)) +
    (events.length ? '<section class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Zeit</th><th>Typ</th><th>Ergebnis</th></tr></thead><tbody>'+events.slice(0,100).map(e=>'<tr><td>'+esc(e.createdAt?new Date(e.createdAt).toLocaleString():"—")+'</td><td>'+esc(e.type||e.action||"—")+'</td><td>'+esc(e.result||e.status||"—")+'</td></tr>').join("")+'</tbody></table></div></section>' : '<section class="panel"><p class="sub">Keine Audit-Ereignisse geladen. Endpoint /api/security/events wird beim Öffnen abgefragt.</p></section>') + loadingBlock();
}
function help() {
  return heading("Hilfe & Dokumentation","Betriebsdokumentation und sichere Nutzung des Owner Cockpits.") +
    '<section class="panel"><h2>Sicherheit</h2><ul class="exception-list"><li class="exception-item"><span class="dot red"></span><span>STOP blockiert autonome Ausführung über den echten Backend-Kill-Switch.</span></li><li class="exception-item"><span class="dot orange"></span><span>Freigaben sind erforderlich, bevor sensible Aktionen ausgeführt werden.</span></li><li class="exception-item"><span class="dot gray"></span><span>Keine bezahlten Provider, kein Publishing, keine Produktion ohne explizite Freigabe.</span></li></ul></section>' +
    '<section class="panel"><h2>Wahrheitsregeln</h2><p class="sub">Kennzahlen werden nur als IST/UNBEKANNT/BLOCKIERT/GEPLANT angezeigt. Leere Zustände bleiben leer. Keine Beispielumsätze als echte Daten.</p></section>' +
    '<section class="panel"><h2>Navigation</h2><p class="sub">Die sechs Hauptgruppen entsprechen der Design-Referenz: Kommandozentrale, Freigaben, Geschäftsbereiche, Betrieb, Wissen &amp; Assistent, Governance.</p></section>' + loadingBlock();
}
function autonomous() {
  const a = state.data.autonomous || {};
  const s = a.state || {};
  const p = a.plan || {};
  const action = (name, label, primary) => '<button class="btn ' + (primary ? 'primary ' : '') + 'ghost" data-action="autonomous-' + name + '">' + esc(label) + '</button>';
  return heading("Autonome Ausführung", "Lokaler Runner, standardmäßig deaktiviert. STOP und Freigaben bleiben bindend.") +
    '<div class="notice">Keine produktive Autonomie ohne Owner-Freigabe. Der Runner führt nur explizit erlaubte, kostenlose Befehle aus.</div>' +
    '<div class="stats">' +
      stat("Modus", esc(s.mode || "UNBEKANNT"), s.enabled ? "AKTIV" : "INAKTIV", "gray", "agents", "gray") +
      stat("Revision", Number.isFinite(p.stateRevision) ? String(p.stateRevision) : "—", p.valid ? "Controller gültig" : "UNBEKANNT", "gray", "jobs", "gray") +
      stat("Nächste Aufgabe", esc(p.next?.id || "—"), p.next?.actionable ? "ausführbar" : "nicht ausführbar", "gray", "agents", "gray") +
      stat("Checkpoint", esc(String(s.lastCheckpoint || "—").slice(0, 40)), s.lastCheckpoint ? "vorhanden" : "keiner", "gray", "goal", "gray") +
    '</div>' +
    '<section class="panel"><h2>Steuerung</h2><p class="sub">' +
      'Freigabe: ' + esc(p.ownerAutonomyApproval ? "nicht erforderlich" : "nicht erteilt / nicht abgefragt") +
      ' · STOP: ' + esc(p.stopActive ? "AKTIV" : "nicht aktiv") +
      ' · Budgetprofile: ' + esc(p.budgetStatus || "UNBEKANNT") +
      ' · RAM frei: ' + (Number.isFinite(p.resources?.freeMB) ? esc(p.resources.freeMB + " MB") : "UNBEKANNT") + '</p>' +
      '<div class="panel-actions">' + action("dry-run", "Dry-run", true) + action("run-once", "Einzelaufgabe") + action("pause", "Pause") + action("resume", "Resume") + action("start", "Start (OWNER)") + action("stop", "Stop (OWNER)") + '</div>' +
    '</section>' +
    '<section class="panel"><h2>Letzte Läufe</h2>' +
      (Array.isArray(s.lastRuns) && s.lastRuns.length
        ? '<div class="table-wrap"><table class="table"><thead><tr><th>Zeit</th><th>Aufgabe</th><th>Ergebnis</th><th>Versuch</th></tr></thead><tbody>' + s.lastRuns.map(r => '<tr><td>' + esc(String(r.at || "").slice(0, 19)) + '</td><td>' + esc(r.taskId || "—") + '</td><td>' + esc(r.classification || "—") + '</td><td>' + esc(String(r.attempts || 1)) + '</td></tr>').join("") + '</tbody></table></div>'
        : '<p class="sub">Noch keine Runner-Läufe in dieser Umgebung.</p>') + '</section>' + loadingBlock();
}

async function loadAiVideoStudio() {
  const root = $("#page");
  root.innerHTML = `
  <div class="heading"><div><p class="eyebrow">VIDEO PRODUCTION</p><h1>AI Video Studio — Agnes</h1><p>Real backend wiring. No fake generation, no fake costs.</p></div>
  <div class="decision-actions"><span class="tag blue" id="agnes-mode-badge">FREE-ONLY / NOT CONFIGURED</span><button class="btn" id="agnes-refresh">Aktualisieren</button></div></div>
  <div class="studio-grid studio-grid">
    <section class="panel"><h2><span class="panel-icon">⚙</span>Project & Config</h2>
      <div class="field"><label>Project</label><select id="agnes-project-select"><option value="">(new / unsaved)</option></select></div>
      <div class="field"><label>Project name</label><input id="agnes-project" placeholder="Project name"></div>
      <div class="field"><label>Brief / Script</label><textarea id="agnes-prompt" rows="7" placeholder="Hook, product benefit, CTA, style..."></textarea></div>
      <div class="field"><label>Type</label><select id="agnes-kind"><option value="simple">simple / Text-to-Video</option><option value="creative">creative</option><option value="manuscript">manuscript</option><option value="poetry">poetry</option><option value="anchor">anchor</option></select></div>
      <div class="field"><label>Format</label><select id="agnes-aspect"><option value="9:16">9:16</option><option value="16:9">16:9</option><option value="1:1">1:1</option></select></div>
      <p class="sub">Only real backend actions. Provider/cost remains server-side; default is free-only/not configured.</p>
      <div class="panel-actions"><button class="btn" id="agnes-save-project">Save Project</button><button class="btn primary" id="agnes-create">Create Task</button></div>
      <div id="agnes-create-result" class="sub mt-8"></div>
    </section>
    <section class="panel"><h2><span class="panel-icon">▣</span>Canvas / Preview</h2>
      <div id="agnes-canvas" class="agnes-canvas">
        <div id="agnes-canvas-empty"><div class="agnes-empty-title">No media loaded</div><div class="sub">Import a completed Agnes result to preview it here. No placeholder video.</div></div>
        <video id="agnes-preview" controls playsinline class="agnes-preview"></video>
      </div>
      <div class="agnes-grid-3 mt-10">
        <div class="notice"><b>Selected clip</b><div class="sub" id="agnes-selected-clip">none</div></div>
        <div class="notice"><b>Trim/Export</b><div class="sub">Uses existing FFmpeg media jobs.</div></div>
        <div class="notice"><b>Persistence</b><div class="sub">Project/meta saved in DB; media in workspace store.</div></div>
      </div>
      <div class="agnes-grid-4">
        <div class="field m-0"><label>Start (s)</label><input id="agnes-trim-start" type="number" min="0" step="0.1" value="0"></div>
        <div class="field m-0"><label>End (s)</label><input id="agnes-trim-end" type="number" min="0" step="0.1" value="5"></div>
        <div class="field m-0"><label>Output name</label><input id="agnes-export-name" placeholder="export-clip.mp4"></div>
        <button class="btn" id="agnes-export-trim">Export trim</button>
      </div>
      <div id="agnes-export-result" class="sub mt-8"></div>
    </section>
    <section class="panel"><h2><span class="panel-icon">◉</span>Agent / Live</h2>
      <div id="agnes-status" class="notice">Loading status…</div>
      <div class="status-lines mt-10">
        <div class="status-line"><span class="status-icon green">●</span><div><div class="status-label">Service</div><div class="status-text" id="agnes-service-state">unknown</div></div></div>
        <div class="status-line"><span class="status-icon orange">●</span><div><div class="status-label">Provider</div><div class="status-text" id="agnes-provider-state">not configured (free-only default)</div></div></div>
        <div class="status-line"><span class="status-icon blue">●</span><div><div class="status-label">Queue/Jobs</div><div class="status-text" id="agnes-queue-state">—</div></div></div>
      </div>
      <div class="panel-actions"><button class="btn" id="agnes-test">Check connection</button></div>
      <p class="sub">Live data comes from real backend endpoints. No simulated agent runs.</p>
    </section>
  </div>
  <section class="panel mt-16"><h2><span class="panel-icon">▤</span>Timeline / Editor</h2>
    <div class="notice">Functional timeline uses real imported media refs. Reorder/split/trim actions persist in project meta and exports use existing FFmpeg jobs.</div>
    <div class="panel-actions panel-actions m-8-0"><button class="btn" id="agnes-undo">Undo</button><button class="btn" id="agnes-redo">Redo</button><button class="btn" id="agnes-split-clip">Split at playhead</button><button class="btn" id="agnes-delete-clip">Remove selected</button></div>
    <div id="agnes-timeline" class="agnes-timeline"></div>
  </section>
  <section class="panel mt-16"><h2><span class="panel-icon">▦</span>Tasks / Generation Queue</h2><div id="agnes-tasks" class="table-wrap"><p class="sub">Not loaded.</p></div></section>`;

  let currentProject = null;
  let clips = []; // {id,name,url,taskId,duration?,inSec,outSec}
  let selectedClipId = null;
  let history = [];
  let historyIdx = -1;

  function pushHistory() {
    const snap = JSON.stringify({clips, selectedClipId, name: $("#agnes-project")?.value||'', brief: $("#agnes-prompt")?.value||''});
    history = history.slice(0, historyIdx + 1);
    history.push(snap);
    if (history.length > 50) history.shift();
    historyIdx = history.length - 1;
  }
  function restoreHistory(idx) {
    if (idx < 0 || idx >= history.length) return;
    historyIdx = idx;
    const s = JSON.parse(history[idx]);
    clips = s.clips || [];
    selectedClipId = s.selectedClipId || null;
    if ($("#agnes-project")) $("#agnes-project").value = s.name || '';
    if ($("#agnes-prompt")) $("#agnes-prompt").value = s.brief || '';
    renderTimeline(); renderPreview();
  }

  function selectedClip() { return clips.find(c => c.id === selectedClipId) || null; }
  function renderPreview() {
    const clip = selectedClip();
    const v = $("#agnes-preview");
    const empty = $("#agnes-canvas-empty");
    $("#agnes-selected-clip").textContent = clip ? `${clip.name} (${clip.inSec ?? 0}s–${clip.outSec ?? 'end'}s)` : 'none';
    if (clip && clip.url) {
      v.classList.add('is-visible'); empty.hidden = true;
      if (v.dataset.src !== clip.url) { v.src = clip.url; v.dataset.src = clip.url; }
    } else {
      v.classList.remove('is-visible'); empty.hidden = false; v.removeAttribute('src'); v.dataset.src='';
    }
  }
  function renderTimeline() {
    const el = $("#agnes-timeline");
    const tracks = ['Video','Audio','Voiceover','Subtitles','Overlay'];
    el.innerHTML = tracks.map((t,i) => {
      const row = i === 0 ? (clips.length ? clips.map((c,idx) => `<button class="btn ${c.id===selectedClipId?'primary':''}" data-clip="${esc(c.id)}" class="btn clip-chip">${idx+1}. ${esc(c.name)}${c._split?' (split)':''}</button>`).join('') : '<span class="sub">No clips yet — import a completed Agnes task result.</span>')
        : `<span class="sub">No ${t.toLowerCase()} track data (real track available after media/import/export).</span>`;
      return `<div class="agnes-track-row"><div class="agnes-track-label">${t}</div><div class="agnes-track-content">${row}</div></div>`;
    }).join('');
    el.querySelectorAll('[data-clip]').forEach(btn => btn.addEventListener('click', () => { selectedClipId = btn.dataset.clip; renderTimeline(); renderPreview(); }));
  }

  async function loadProjects() {
    try {
      const r = await api('/api/studio/agnes/projects');
      const sel = $("#agnes-project-select");
      const current = sel.value;
      sel.innerHTML = '<option value="">(new / unsaved)</option>' + (r.projects||[]).map(p=>`<option value="${esc(p.id)}">${esc(p.name)} (${p._count?.scenes||0}s/${p._count?.jobs||0}j)</option>`).join('');
      if (current) sel.value = current;
    } catch {}
  }

  async function saveProject() {
    const name = $("#agnes-project")?.value?.trim() || 'Untitled Video Project';
    const brief = $("#agnes-prompt")?.value || '';
    const meta = { clips, selectedClipId, aspect: $("#agnes-aspect")?.value || '9:16', kind: $("#agnes-kind")?.value || 'simple' };
    const payload = { name, brief, meta };
    let r;
    if (currentProject?.id) r = await api(`/api/studio/agnes/projects/${encodeURIComponent(currentProject.id)}`, { method:'PUT', body: JSON.stringify(payload) });
    else r = await api('/api/studio/agnes/projects', { method:'POST', body: JSON.stringify(payload) });
    currentProject = r.project;
    $("#agnes-project-select").value = currentProject.id;
    toast('Project saved');
    await loadProjects();
    $("#agnes-project-select").value = currentProject.id;
  }

  async function openProject(id) {
    if (!id) { currentProject = null; clips=[]; selectedClipId=null; renderTimeline(); renderPreview(); return; }
    const r = await api(`/api/studio/agnes/projects/${encodeURIComponent(id)}`);
    currentProject = r.project;
    $("#agnes-project").value = currentProject.name || '';
    $("#agnes-prompt").value = currentProject.brief || '';
    const meta = currentProject.meta || {};
    clips = Array.isArray(meta.clips) ? meta.clips : [];
    selectedClipId = meta.selectedClipId || (clips[0]?.id || null);
    if (meta.aspect) $("#agnes-aspect").value = meta.aspect;
    if (meta.kind) $("#agnes-kind").value = meta.kind;
    history=[]; historyIdx=-1; pushHistory();
    renderTimeline(); renderPreview();
  }

  async function refresh() {
    const statusEl = $("#agnes-status");
    const tasksEl = $("#agnes-tasks");
    try {
      const s = await api("/api/studio/agnes/status");
      $("#agnes-mode-badge").textContent = s.configured ? `AGNES ${String(s.status).toUpperCase()}` : 'FREE-ONLY / NOT CONFIGURED';
      statusEl.textContent = `Status: ${s.status}${s.detail ? " (" + s.detail + ")" : ""}`;
      $("#agnes-service-state").textContent = `${s.status} (baseUrlConfigured=${s.baseUrlConfigured})`;
      $("#agnes-provider-state").textContent = s.configured ? 'Agnes service configured; real provider/cost must be verified before generation' : 'not configured (free-only default)';
      await loadProjects().catch(()=>{});
      if (!s.configured) {
        $("#agnes-queue-state").textContent = 'blocked: AGNES_BASE_URL missing';
        tasksEl.innerHTML = `<p class="sub">Agnes not configured. Set <code>AGNES_BASE_URL</code> server-side. No fake tasks.</p>`;
        return;
      }
      const t = await api("/api/studio/agnes/tasks");
      const rows = (t.tasks || []);
      $("#agnes-queue-state").textContent = `${rows.length} task(s) from service`;
      if (!rows.length) { tasksEl.innerHTML = `<p class="sub">No tasks.</p>`; return; }
      tasksEl.innerHTML = `<table class="table"><thead><tr><th>ID</th><th>Status</th><th>Type</th><th>Updated</th><th>Action</th></tr></thead><tbody>${rows.map(x=>{
        const st=String(x.status||'').toLowerCase();
        const canImport=['completed','done','success','succeeded','finished'].includes(st);
        return `<tr><td>${esc(x.id||'')}</td><td>${esc(x.status||'')}</td><td>${esc(x.type||'')}</td><td>${esc(x.updatedAt||x.createdAt||'')}</td><td>${canImport?`<button class="btn small" data-import="${esc(x.id||'')}" data-kind="${esc(x.type||'video')}">Import result</button>`:'<span class="sub">—</span>'}</td></tr>`;
      }).join('')}</tbody></table>`;
      tasksEl.querySelectorAll('[data-import]').forEach(btn => btn.addEventListener('click', async () => {
        btn.disabled = true; btn.textContent = 'Importing…';
        try {
          const r = await api(`/api/studio/agnes/tasks/${encodeURIComponent(btn.dataset.import)}/import`, { method:'POST', body: JSON.stringify({}) });
          const media = r.media;
          const clip = { id: `clip_${Date.now()}_${Math.random().toString(36).slice(2,7)}`, name: media.name, url: media.url, taskId: btn.dataset.import, inSec: 0, outSec: null };
          if (!clips.find(c => c.url === media.url)) clips.push(clip);
          selectedClipId = clip.id;
          pushHistory(); renderTimeline(); renderPreview();
          toast(`Imported: ${media.name}${r.deduped?' (deduped)':''}`);
          if (currentProject?.id) await saveProject().catch(()=>{});
        } catch (e) { toast(`Import failed: ${e.message||e}`); }
        finally { btn.disabled = false; btn.textContent = 'Import result'; }
      }));
    } catch (e) {
      statusEl.textContent = `Error: ${e.message || e}`;
    }
  }

  $("#agnes-refresh")?.addEventListener("click", refresh);
  $("#agnes-test")?.addEventListener("click", refresh);
  $("#agnes-save-project")?.addEventListener("click", () => saveProject().catch(e=>toast(`Save failed: ${e.message||e}`)));
  $("#agnes-project-select")?.addEventListener("change", (e) => openProject(e.target.value).catch(err=>toast(`Load failed: ${err.message||err}`)));
  $("#agnes-create")?.addEventListener("click", async () => {
    const kind = $("#agnes-kind")?.value || "simple";
    const prompt = $("#agnes-prompt")?.value || "";
    const out = $("#agnes-create-result");
    out.textContent = "Sending request…";
    try {
      const r = await api("/api/studio/agnes/tasks", { method:"POST", body: JSON.stringify({ kind, prompt, options: { aspect_ratio: $("#agnes-aspect")?.value || "9:16" } }) });
      out.textContent = `Task created: ${r.task?.id || 'ok'} (${r.task?.status || 'unknown'})`;
      toast(`Agnes task created: ${r.task?.id || 'ok'}`);
      await refresh();
    } catch (e) { out.textContent = `Error: ${e.message || e}`; toast(`Agnes error: ${e.message || e}`); }
  });

  $("#agnes-undo")?.addEventListener('click', () => restoreHistory(historyIdx - 1));
  $("#agnes-redo")?.addEventListener('click', () => restoreHistory(historyIdx + 1));
  $("#agnes-delete-clip")?.addEventListener('click', async () => {
    if (!selectedClipId) return;
    clips = clips.filter(c => c.id !== selectedClipId);
    selectedClipId = clips[0]?.id || null;
    pushHistory(); renderTimeline(); renderPreview();
    if (currentProject?.id) await saveProject().catch(()=>{});
  });
  $("#agnes-split-clip")?.addEventListener('click', async () => {
    const clip = selectedClip(); if (!clip) return toast('Select a clip first');
    const v = $("#agnes-preview");
    const t = Number.isFinite(v?.currentTime) ? v.currentTime : Number($("#agnes-trim-start")?.value || 0);
    const left = { ...clip, id: `clip_${Date.now()}_a`, outSec: t, _split: true };
    const right = { ...clip, id: `clip_${Date.now()}_b`, inSec: t, _split: true };
    const idx = clips.findIndex(c => c.id === clip.id);
    clips.splice(idx, 1, left, right);
    selectedClipId = right.id;
    pushHistory(); renderTimeline(); renderPreview();
    if (currentProject?.id) await saveProject().catch(()=>{});
  });
  $("#agnes-export-trim")?.addEventListener('click', async () => {
    const clip = selectedClip(); if (!clip) return toast('Select an imported clip first');
    const start = Math.max(0, Number($("#agnes-trim-start")?.value || 0));
    const end = Math.max(start + 0.1, Number($("#agnes-trim-end")?.value || (start + 5)));
    const outputName = ($("#agnes-export-name")?.value || '').trim() || `export-${Date.now()}.mp4`;
    const out = $("#agnes-export-result");
    out.textContent = 'Creating real FFmpeg trim job…';
    try {
      const r = await api('/api/media/jobs', { method:'POST', body: JSON.stringify({ kind:'trim', input:{ sourceName: clip.name, outputName, startSeconds: start, endSeconds: end } }) });
      out.textContent = `Job created: ${r.job?.id || 'ok'} status=${r.job?.status || 'queued'}. Check Media Jobs for output.`;
      toast(`Export job created: ${r.job?.id || 'ok'}`);
    } catch (e) { out.textContent = `Export failed: ${e.message || e}`; }
  });

  pushHistory();
  renderTimeline(); renderPreview();
  await refresh();
}

function aiVideoStudio() { return `<div id="ai-video-studio-root"></div>`; }
const views = {setup:setupCenter,overview,radar,creators,campaigns,scripts,clipping,"ai-video-studio":aiVideoStudio,youtube,phaseg,content,calendar,analytics,agents,integrations,"api-integrations":apiIntegrationCenter,"ai-chat":aiChat,"agent-browser":agentBrowser,strategy,decisions,risks,business,kdp,jobs,assets,knowledge,system,audit,help,autonomous};


function renderAuth() {
  ownerCockpit.shell(state.user, state.workspaces.find(w => w.id === state.workspaceId), state.loading ? null : state.data.ownerSnapshot);
  const auth = $("#auth-container");
  const markup = authMode === "login" ? authScreen() : authMode === "signup" ? signupScreen() : recoveryScreen();
  if (auth) {
    auth.innerHTML = markup;
    auth.hidden = false;
    const page = $("#page"); if (page) page.hidden = true;
  } else {
    // Never replace document.body: keep the shell and all event wiring intact.
    const page = $("#page");
    if (page) { page.innerHTML = markup; page.hidden = false; }
  }
  const rf = $("#recovery-form"); if (rf) rf.addEventListener("submit", handleRecovery);
  const fg = $("#show-forgot"); if (fg) fg.addEventListener("click", e=>{e.preventDefault(); authMode="forgot"; state.authMessage=""; renderAuth();});
  const lf = $("#login-form"); if (lf) lf.addEventListener("submit", handleLogin);
  const sf = $("#signup-form"); if (sf) sf.addEventListener("submit", handleSignup);
  const sl = $("#show-login"); if (sl) sl.addEventListener("click", (e)=>{e.preventDefault(); authMode="login"; resetToken=""; state.authMessage=""; renderAuth();});
  const ss = $("#show-signup"); if (ss) ss.addEventListener("click", (e)=>{e.preventDefault(); authMode="signup"; renderAuth();});
}

// Renders into #page only; the auth screen has its own container.
function renderPage() {
  if (!state.user) { renderAuth(); return; }
  const auth = $("#auth-container"); if (auth) auth.hidden = true;
  const page = $("#page");
  if (!page) { if (window && window.location) window.location.reload(); return; }
  page.hidden = false;
  document.body.dataset.view = state.view || "";
  const errorBanner = state.error
    ? '<div class="notice" role="alert">Data could not be refreshed: '+esc(state.error)+'. Displayed values may be out of date.</div>'
    : '';
  page.innerHTML = errorBanner + (views[state.view]||overview)();
  updateProfile();
  updateRadarBadge();
  updateControlLink();
  ownerCockpit.shell(state.user, state.workspaces.find(w => w.id === state.workspaceId), state.loading ? null : state.data.ownerSnapshot);
  const badge = $("#live-badge");
  if (badge) {
    badge.textContent = state.error ? '● STALE DATA' : state.loading ? '● LOADING' : '● WORKSPACE DATA';
    badge.classList.toggle('is-error', Boolean(state.error));
  }
  const crumb = $("#crumb"); if (crumb) crumb.textContent = titles[state.view]||"Overview";
  const avTop = $("#profile-avatar-top"); if (avTop) { const n=(state.user?.name||state.user?.email||"—").trim(); avTop.textContent=(n.slice(0,1)||"—").toUpperCase(); }
  document.querySelectorAll(".nav[data-view]").forEach(b=>{b.classList.toggle("active",b.dataset.view===state.view);b.setAttribute("aria-current",b.dataset.view===state.view?"page":"false");});
  const sb = $("#sidebar"); if (sb) sb.classList.remove("open");
}

function render() { renderPage(); }

async function browserPost(path, body, message, beforeReload) {
  try {
    const res = await api(path, { method:"POST", body: JSON.stringify(Object.assign(browserActor(), body || {})) });
    if (message) toast(message);
    if (beforeReload) beforeReload(res);
    await loadView("agent-browser");
    return res;
  } catch (err) { toast("Browser action failed: " + errorText(err)); return null; }
}

async function browserRead() {
  if (!state.browserSessionId) { toast("Create a session first"); return; }
  try {
    const res = await api('/api/browser/sessions/' + encodeURIComponent(state.browserSessionId) + '/read');
    await loadView("agent-browser");
    if (state.data.browser) state.data.browser.read = res;
    render();
  } catch (err) { toast("Browser read failed: " + errorText(err)); }
}

async function browserScreenshot() {
  if (!state.browserSessionId) { toast("Create a session first"); return; }
  try {
    const res = await api('/api/browser/sessions/' + encodeURIComponent(state.browserSessionId) + '/screenshot');
    await loadView("agent-browser");
    if (state.data.browser) state.data.browser.screen = res;
    render();
  } catch (err) { toast("Browser screenshot failed: " + errorText(err)); }
}

async function wireEvents() {
  document.addEventListener("click", async (e)=>{
    const target = e && e.target;
    // Actions take precedence over views: document.body carries data-view for
    // styling, so a body-level view lookup would hijack every action click.
    const a = target && target.closest ? target.closest("[data-action]") : null;
    // Actions take precedence over views: document.body carries data-view for
    // styling, so a body-level view lookup would hijack every action click.
    const v = (!a || !a.dataset.action) && target && target.closest ? target.closest("[data-view]") : null;
    if (v && v !== document.body) { e.preventDefault(); await loadView(v.dataset.view); return; }
    if (!a) return;
    e.preventDefault();
    const name = a.dataset.action;
    try {
      if (name === "stop-activate" || name === "stop-deactivate") {
        if (!state.user || !state.workspaceId) throw new Error("AUTH_REQUIRED");
        if (!state.data.ownerSnapshot || state.data.ownerSnapshot.workspaceId !== state.workspaceId) throw new Error("STOP_STATE_UNAVAILABLE");
        const current = state.data.ownerSnapshot.stop?.active;
        if (typeof current !== "boolean") throw new Error("STOP_STATE_UNAVAILABLE");
        const activate = name === "stop-activate";
        if (current === activate) return;
        const prompt = activate ? "STOP aktivieren? Autonome Ausführung wird blockiert." : "STOP deaktivieren? Autonome Ausführung kann wieder starten.";
        if (!window.confirm(prompt)) return;
        const workspace = state.workspaceId;
        a.disabled = true;
        try {
          if (activate) await api("/api/security/kill-switch/activate", {method:"POST",body:JSON.stringify({reason:"owner_control"})});
          else await api("/api/security/kill-switch/deactivate", {method:"POST",body:JSON.stringify({reason:"owner_control"})});
          if (workspace !== state.workspaceId) return;
          state.data.ownerSnapshot = null;
          await loadView(state.view);
          if (workspace !== state.workspaceId) return;
          if (state.data.ownerSnapshot?.workspaceId !== workspace || state.data.ownerSnapshot?.stop?.active !== activate) throw new Error("STOP_STATE_UNAVAILABLE");
          toast(activate ? "STOP aktiviert" : "STOP deaktiviert");
        } finally { a.disabled = false; }
        return;
      }
      if (name === "kdp-create") {
        const title = String($("#kdp-title")?.value || "").trim();
        if (!title) { toast("Titel fehlt"); return; }
        const body = { title, productType: $("#kdp-type")?.value || "EBOOK", language: $("#kdp-lang")?.value || "de", niche: $("#kdp-niche")?.value || "" };
        a.disabled = true;
        try {
          await api('/api/kdp/projects', {method:'POST', body: JSON.stringify(body)});
          toast("KDP-Projekt angelegt");
          await loadView('kdp');
        } finally { a.disabled = false; }
        return;
      }
      if (name === "setup-refresh") { await loadView("setup"); return; }
      if (name === "setup-skills-evaluate") {
        if (!state.setup || state.setup.workspaceId !== state.workspaceId || !state.setup.skills) throw new Error("SKILL_STATUS_UNAVAILABLE");
        if (!window.confirm("Alle Skills dieses Workspaces lokal neu evaluieren? Es werden Evaluationen gespeichert, aber keine Skills aktiviert oder externen Dienste aufgerufen.")) return;
        const workspace = state.workspaceId;
        a.disabled = true;
        try {
          const result = await api("/api/skills/evaluate-bulk", {method:"POST",body:JSON.stringify({force:true})});
          if (workspace !== state.workspaceId || state.view !== "setup") return;
          toast(String(result.evaluated)+" Skill-Versionen geprüft; "+String(result.errors)+" technische Fehler");
          await loadView("setup");
        } finally { a.disabled = false; }
        return;
      }
      if (name === "setup-agent-preflight") {
        const workspace = state.workspaceId;
        const id = a.dataset.agentId;
        a.disabled = true;
        try {
          const result = await api("/api/agents/"+encodeURIComponent(id)+"/preflight");
          if (workspace !== state.workspaceId || state.view !== "setup") return;
          const modal = $("#modal"), body = $("#modal-body");
          body.replaceChildren();
          const title = document.createElement("h2"); title.textContent = "Agent Test Center";
          const summary = document.createElement("p");
          summary.textContent = result.configurationReady === true ? "Technische Vorabprüfung bestanden" : "Konfiguration noch nicht bereit";
          const labels = {configuration:"Freigegebene Konfiguration",aiMode:"KI-Modus",agentBudget:"Agentenlimit",provider:"Provider-Konfiguration",model:"Modell-Konfiguration",workspaceBudget:"Workspace-Budget",skills:"Skill-Verfügbarkeit"};
          const list = document.createElement("ul");
          for (const [key,label] of Object.entries(labels)) {
            const item = document.createElement("li");
            item.textContent = (result.checks?.[key] === true ? "✓ " : "✗ ")+label;
            list.appendChild(item);
          }
          const note = document.createElement("p");
          note.textContent = "Konfigurationsversion "+result.version+". Keine echte KI-Testanfrage, kein API- oder MCP-Verbindungstest. Keine Aktivierung.";
          body.append(title,summary,list,note); modal.showModal();
        } finally { a.disabled = false; }
        return;
      }
      if (name === "setup-agent-draft") {
        const workspace = state.workspaceId;
        const id = a.dataset.agentId;
        const loaded = await api("/api/agents/"+encodeURIComponent(id)+"/configuration-draft");
        if (workspace !== state.workspaceId || state.view !== "setup") return;
        const agent = loaded.agent;
        if (!agent?.configurationDraft) { toast("Kein gespeicherter KI-Entwurf vorhanden."); return; }
        const modal = $("#modal"), body = $("#modal-body");
        body.replaceChildren();
        const title = document.createElement("h2"); title.textContent = "Agent Configuration Manager";
        const status = document.createElement("p"); status.textContent = "Version "+agent.configurationVersion+(agent.enabled?" · Aktiv – nur lesen":" · Deaktiviert");
        const editor = document.createElement("textarea"); editor.rows = 22;
        editor.setAttribute("aria-label","Agentenkonfiguration als JSON");
        editor.value = JSON.stringify(agent.configurationDraft,null,2); editor.readOnly = agent.enabled;
        const save = document.createElement("button"); save.type = "button"; save.className = "btn primary";
        save.textContent = "Neue Version speichern"; save.disabled = agent.enabled;
        let version = agent.configurationVersion;
        save.addEventListener("click",async()=>{
          if (workspace !== state.workspaceId || !modal.open || !editor.isConnected) return;
          let profile; try { profile = JSON.parse(editor.value); } catch { toast("Ungültiges JSON"); return; }
          if (!window.confirm("Konfigurationsentwurf aktualisieren? Keine Aktivierung.")) return;
          save.disabled = true;
          try {
            const updated = await api("/api/agents/"+encodeURIComponent(id)+"/configuration-draft",{method:"PATCH",body:JSON.stringify({profile,expectedVersion:version,confirm:true})});
            if (workspace !== state.workspaceId || !editor.isConnected) return;
            version = updated.configurationVersion;
            editor.value = JSON.stringify(updated.configurationDraft,null,2);
            status.textContent = "Version "+version+" · Deaktiviert";
            toast("Konfigurationsentwurf aktualisiert");
          } catch(err) { if (workspace === state.workspaceId && err?.status !== 401) toast(errorText(err)); }
          finally { save.disabled = false; }
        });
        const approve = document.createElement("button"); approve.type = "button"; approve.className = "btn";
        approve.textContent = "Gespeicherte Version freigeben"; approve.disabled = agent.enabled;
        const approvalStatus = document.createElement("p");
        approvalStatus.textContent = "Freigegebene Version: "+(agent.approvedConfigurationVersion ?? "Keine");
        approve.addEventListener("click",async()=>{
          if (workspace !== state.workspaceId || !modal.open || !editor.isConnected || save.disabled) return;
          if (!window.confirm("Gespeicherte Version "+version+" freigeben? Nicht gespeicherte Änderungen werden nicht übernommen. Der Agent bleibt deaktiviert.")) return;
          approve.disabled = true; save.disabled = true;
          try {
            const result = await api("/api/agents/"+encodeURIComponent(id)+"/configuration-approval",{method:"POST",body:JSON.stringify({expectedVersion:version,confirm:true})});
            if (workspace !== state.workspaceId || !editor.isConnected) return;
            approvalStatus.textContent = "Freigegebene Version: "+result.approvedConfigurationVersion;
            toast("Konfiguration freigegeben. Agent bleibt deaktiviert.");
          } catch(err) { if (workspace === state.workspaceId && err?.status !== 401) toast(errorText(err)); }
          finally { approve.disabled = false; save.disabled = false; }
        });
        body.append(title,status,approvalStatus,editor,save,approve); modal.showModal();
        return;
      }
      if (name === "setup-agent-profile") {
        const workspace = state.workspaceId;
        const id = a.dataset.agentId;
        const agent = state.setup?.readiness?.agents?.find(row => row.id === id);
        if (!agent || state.setup.workspaceId !== workspace) throw new Error("AGENT_STATUS_UNAVAILABLE");
        const provider = window.prompt("Provider: opencode-zen, opencode-go oder leer für Systemstandard", agent.aiProvider || "");
        if (provider === null) return;
        if (!["","opencode-zen","opencode-go"].includes(provider)) throw new Error("INVALID_PROVIDER");
        const model = window.prompt("Freigegebenes Modell (leer = Standard)", provider === agent.aiProvider ? agent.aiModel || "" : "");
        if (model === null) return;
        const rawLimit = window.prompt("Tageslimit (0 = keine KI-Anfragen, leer = Standard)", String(agent.dailyRequestLimit ?? ""));
        if (rawLimit === null) return;
        if (rawLimit !== "" && (!/^\d+$/.test(rawLimit) || Number(rawLimit)>100000)) throw new Error("INVALID_LIMIT");
        a.disabled = true;
        try {
          await api("/api/agents/"+encodeURIComponent(id)+"/configuration", {method:"PATCH",body:JSON.stringify({aiProvider:provider||null,aiModel:model||null,dailyRequestLimit:rawLimit===""?null:Number(rawLimit)})});
          if (workspace !== state.workspaceId || state.view !== "setup") return;
          toast("Agentenprofil gespeichert");
          await loadView("setup");
        } finally { a.disabled = false; }
        return;
      }
      if (name === "setup-agent-toggle") {
        const workspace = state.workspaceId;
        const id = a.dataset.agentId;
        const enabled = a.dataset.enabled === "true";
        const agent = state.setup?.readiness?.agents?.find(row => row.id === id);
        if (!agent || state.setup.workspaceId !== workspace || agent.enabled === enabled) throw new Error("AGENT_STATUS_UNAVAILABLE");
        if (!window.confirm(agent.name + (enabled ? " aktivieren?" : " deaktivieren?"))) return;
        a.disabled = true;
        try {
          await api("/api/agents/"+encodeURIComponent(id)+"/configuration", {method:"PATCH",body:JSON.stringify({enabled})});
          if (workspace !== state.workspaceId || state.view !== "setup") return;
          toast("Agenten-Konfiguration gespeichert");
          await loadView("setup");
        } finally { a.disabled = false; }
        return;
      }
      if (name === "setup-skills-activate") {
        if (!state.setup || state.setup.workspaceId !== state.workspaceId || !state.setup.skills) throw new Error("SKILL_STATUS_UNAVAILABLE");
        if (!window.confirm("Bestandene Skill-Entwürfe dieses Workspaces aktivieren? Bestehende aktive Versionen können ersetzt werden.")) return;
        const workspace = state.workspaceId;
        a.disabled = true;
        try {
          const result = await api("/api/skills/activate-bulk", {method:"POST",body:JSON.stringify({confirm:true})});
          if (workspace !== state.workspaceId || state.view !== "setup") return;
          toast(String(result.activated)+" Skills aktiviert; "+String(result.errors)+" blockiert");
          await loadView("setup");
        } finally { a.disabled = false; }
        return;
      }
      if (name === "setup-seed") {
        if (!window.confirm("Bestehende Company-Agenten und Abteilungen einmalig ergänzen? Die KI-Provider werden dadurch nicht aktiviert.")) return;
        const workspace = state.workspaceId;
        a.disabled = true;
        try {
          await api("/api/departments/seed", {method:"POST",body:JSON.stringify({})});
          if (workspace !== state.workspaceId || state.view !== "setup") return;
          toast("Company Agents initialisiert"); await loadView("setup");
        } finally { a.disabled = false; }
        return;
      }
      if (name === "setup-provider") {
        const provider = String(a.dataset.provider || "");
        if (!state.setup || state.setup.workspaceId !== state.workspaceId || !state.setup.providers.some(p=>p.key===provider)) throw new Error("UNKNOWN_PROVIDER");
        const workspace = state.workspaceId;
        await loadView("api-integrations");
        if (workspace !== state.workspaceId || state.view !== "api-integrations") return;
        if (!(state.data.apiIntegrations || []).some(p=>p.key===provider)) throw new Error("PROVIDER_NOT_AVAILABLE");
        const detail = await api("/api/api-integrations/"+encodeURIComponent(provider));
        if (workspace !== state.workspaceId || state.view !== "api-integrations") return;
        state.data.apiIntegrationDetail = detail;
        render();
        return;
      }
      if (name === "agent-task-run") {
        const workspace = state.workspaceId;
        a.disabled = true;
        try {
          await api("/api/agent-tasks/" + encodeURIComponent(a.dataset.id) + "/run", { method:"POST" });
          if (workspace !== state.workspaceId) return;
          toast("Orchestration queued");
          await loadView(state.view);
        } finally { a.disabled = false; }
        return;
      }
      if (name === "chat-provider" || name === "chat-clear") {
        const chat = chatState();
        const draft = $("#chat-message");
        if (draft) chatThread(chat, chat.selected).draft = draft.value;
        if (name === "chat-provider" && chat.providers.some(provider=>provider.key===a.dataset.provider)) chat.selected = a.dataset.provider;
        if (name === "chat-clear" && !chatThread(chat, chat.selected).pending) delete chat.threads[chat.selected];
        render();
        return;
      }
      if (name === "skill-evaluate-activate") {
        if (a.disabled) return;
        a.disabled = true;
        const workspaceId = state.workspaceId;
        const id = encodeURIComponent(a.dataset.id);
        const version = encodeURIComponent(a.dataset.version);
        try {
          const result = await api(`/api/skills/${id}/versions/${version}/evaluate`, { method:"POST" });
          if (state.workspaceId !== workspaceId || state.view !== "agents") return;
          if (result.evaluation?.outcome !== "passed") { toast("Skill-Prüfung fehlgeschlagen"); return; }
          const activated = await api(`/api/skills/${id}/versions/${version}/activate`, { method:"POST" });
          if (state.workspaceId !== workspaceId || state.view !== "agents") return;
          const row = state.data.knowledge?.skills?.rows.find(skill=>skill.id === a.dataset.id);
          if (row && activated.version) row.versions = [activated.version];
          render();
          toast("Skill aktiviert");
        } finally {
          a.disabled = false;
        }
        return;
      }
      if (name === "agent-task-run-manual") {
        if (a.disabled) return;
        a.disabled = true;
        const workspaceId = state.workspaceId;
        try {
          const result = await api(`/api/agent-tasks/${encodeURIComponent(a.dataset.id)}/run-manual`, { method:"POST" });
          if (state.workspaceId !== workspaceId || state.view !== "agents") return;
          const task = result.task;
          state.data.agentTasks = (state.data.agentTasks || []).map(item=>item.id === task.id ? task : item);
          render();
          toast(task.status === "succeeded" ? "Ergebnis gespeichert" : "Auftrag fehlgeschlagen");
        } finally {
          a.disabled = false;
        }
        return;
      }
      if (name === "specialist-report") {
        const workspaceId = state.workspaceId;
        const key = a.dataset.agentRole;
        a.disabled = true;
        try {
          const result = await api("/api/company/agents/" + encodeURIComponent(key) + "/report");
          if (state.workspaceId !== workspaceId) return;
          (state.data.agentReports ||= {})[key] = result.report;
          render();
        } finally {
          a.disabled = false;
        }
        return;
      }
      if (name.startsWith("improvement-")) {
        const id = a.dataset.id;
        const url = "/api/improvements/" + encodeURIComponent(id) + "/review";
        const workspace = state.workspaceId;
        let task;
        if (name === "improvement-open" || name === "improvement-download") {
          task = await api(url);
          if (workspace !== state.workspaceId) return;
          if (name === "improvement-download") {
            if (task.status !== "accepted_for_handoff") throw new Error("Freigabe erforderlich");
            const link = document.createElement("a");
            const blob = URL.createObjectURL(new Blob([task.reviewJson.patch], { type: "text/x-diff" }));
            link.href = blob;
            link.download = "improvement-" + task.reviewJson.digest.slice(0, 12) + ".patch";
            link.click();
            setTimeout(() => URL.revokeObjectURL(blob), 1000);
            return;
          }
        } else {
          const payload = name === "improvement-submit" ? { patch: $("#improvement-patch").value }
            : { digest: a.dataset.digest, accept: name === "improvement-accept" };
          const result = await api(url, { method: "POST", body: JSON.stringify(payload) });
          if (workspace !== state.workspaceId) return;
          task = { status: result.status, reviewJson: result.review };
          await loadView(state.view);
        }
        if (workspace !== state.workspaceId) return;
        const review = task.reviewJson;
        const attrs = ' data-id="'+esc(id)+'"';
        let html = '<h2>Patch-Review</h2><p>'+esc(task.status)+'</p>';
        if (review) html += '<p>Statisch geprüft gegen '+esc(review.base)+'</p><pre>'+esc(review.patch)+'</pre>';
        if (task.status === "accepted_for_handoff") html += '<button class="btn" data-action="improvement-download"'+attrs+'>Patch herunterladen</button>';
        if (task.status === "awaiting_human") {
          const decision = attrs+' data-digest="'+esc(review.digest)+'"';
          html += '<button class="btn" data-action="improvement-accept"'+decision+'>Zur Übernahme freigeben</button> '+
            '<button class="btn" data-action="improvement-reject"'+decision+'>Ablehnen</button>';
        }
        if (["proposed","prioritized","review_rejected","awaiting_human"].includes(task.status)) {
          html += '<label>Git-Diff<textarea id="improvement-patch" rows="8"></textarea></label>'+
            '<button class="btn" data-action="improvement-submit"'+attrs+'>Patch prüfen</button>';
        }
        $("#modal-body").innerHTML = html;
        if (!$("#modal").open) $("#modal").showModal();
        return;
      }
      if (name === "approval-approve" || name === "approval-reject") {
        if (!state.user || !state.workspaceId) throw new Error("AUTH_REQUIRED");
        const approvalId = a.dataset.id;
        if (!approvalId) throw new Error("APPROVAL_ID_MISSING");
        const approve = name === "approval-approve";
        if (!window.confirm(approve
          ? "Freigabe erteilen? Die Entscheidung ist endgültig und kann wartende Arbeit freigeben."
          : "Freigabe ablehnen? Die Entscheidung ist endgültig.")) return;
        let reason = null;
        if (!approve) {
          const input = window.prompt("Grund für die Ablehnung (optional):", "");
          if (input === null) return;
          reason = input.trim() ? input.trim().slice(0, 500) : null;
        }
        const workspace = state.workspaceId;
        a.disabled = true;
        try {
          const payload = reason
            ? { status: approve ? "approved" : "rejected", reason }
            : { status: approve ? "approved" : "rejected" };
          const result = await api("/api/approvals/" + encodeURIComponent(approvalId) + "/decide", { method:"POST", body: JSON.stringify(payload) });
          if (workspace !== state.workspaceId || state.view !== "decisions") return;
          const decided = result && result.approval && result.approval.status;
          if (decided !== (approve ? "approved" : "rejected")) throw new Error("APPROVAL_DECISION_UNCONFIRMED");
          await loadView("decisions");
          toast(approve ? "Freigabe erteilt" : "Freigabe abgelehnt");
        } finally { a.disabled = false; }
        return;
      }
      if (name === "open-profile") {
        if (!state.user) throw new Error("AUTH_REQUIRED");
        const modal = $("#modal"), body = $("#modal-body");
        if (!modal || !body) return;
        const workspace = state.workspaces.find((w) => w.id === state.workspaceId) || null;
        body.replaceChildren();
        const title = document.createElement("h2"); title.textContent = "Profil";
        const identity = document.createElement("p");
        identity.textContent = (state.user.name || "—") + " · " + (state.user.email || "—");
        const wsLine = document.createElement("p");
        wsLine.textContent = "Workspace: " + (workspace ? workspace.name + (workspace.role ? " · " + workspace.role : "") : "UNBEKANNT");
        const note = document.createElement("p"); note.className = "sub";
        note.textContent = "Rollen und Workspace-Zugriff werden serverseitig geprüft.";
        const actions = document.createElement("div"); actions.className = "panel-actions";
        const settings = document.createElement("button"); settings.type = "button"; settings.className = "btn"; settings.textContent = "Einstellungen";
        settings.addEventListener("click", async () => { modal.close(); await loadView("setup"); });
        const signout = document.createElement("button"); signout.type = "button"; signout.className = "btn"; signout.textContent = "Abmelden";
        signout.addEventListener("click", async () => { modal.close(); await doLogout(); });
        actions.append(settings, signout);
        body.append(title, identity, wsLine, note, actions);
        if (!modal.open) modal.showModal();
        return;
      }
      if (name === "refresh") { await loadView(state.view); return; }
      if (name && name.startsWith("phaseg-")) {
        const query = (document.getElementById("phaseg-query") || {}).value || "creator workflow";
        let rightsFile = "";
        if (name === "phaseg-release" || name === "phaseg-pipeline") {
          const field = name === "phaseg-release" ? "phaseg-output" : "phaseg-source";
          rightsFile = String(document.getElementById(field)?.value || "").trim();
          if (!rightsFile) throw new Error("MEDIA_FILE_REQUIRED");
          // Rights are read from stored MediaSource facts. The confirmation is
          // informational only; an unverified source is blocked here and again
          // on the server.
          if (!window.confirm("Confirm that you have the necessary rights to process and release this media: " + rightsFile + ". This is your rights declaration, not independent verification.")) return;
          const sources = await api("/api/media/sources");
          const source = Array.isArray(sources && sources.sources) ? sources.sources.find((s) => fileNameFrom(s && s.name) === fileNameFrom(rightsFile)) : null;
          if (!source || source.rightsStatus !== "AUTHORIZED") throw new Error("RIGHTS_NOT_VERIFIED");
        }
        const phasegHighlights = Array.isArray(mediaState().highlights) ? mediaState().highlights.slice(0, 12) : [];
        let res;
        if (name === "phaseg-youtube") res = await api("/api/discovery/youtube/search?query=" + encodeURIComponent(query));
        else if (name === "phaseg-trending") res = await api("/api/discovery/youtube/trending?regionCode=DE");
        else if (name === "phaseg-creators") res = await api("/api/discovery/youtube/creators?query=" + encodeURIComponent(query));
        else if (name === "phaseg-score") res = await api("/api/discovery/score", {method:"POST", body: JSON.stringify({title:query, rightsStatus:"UNKNOWN"})});
        else if (name === "phaseg-sources") res = await api("/api/media/sources");
        else if (name === "phaseg-profiles") res = await api("/api/production/profiles");
        else if (name === "phaseg-quality") res = await api("/api/quality/reports");
        else if (name === "phaseg-score-save") res = await api("/api/discovery/score", {method:"POST", body: JSON.stringify({title:query, rightsStatus:"UNKNOWN", persist:true})});
        else if (name === "phaseg-scores") res = await api("/api/discovery/scores");
        else if (name === "phaseg-auto-clips") {
          if (!phasegHighlights.length) throw new Error("NO_HIGHLIGHTS_AVAILABLE");
          res = await api("/api/media/clip-candidates/auto", {method:"POST", body: JSON.stringify({sourceName: (document.getElementById("phaseg-source")||{}).value||"source.mp4", highlights: phasegHighlights, targetDurationSeconds: 15})});
        }
        else if (name === "phaseg-thumbnail") res = await api("/api/media/thumbnail", {method:"POST", body: JSON.stringify({sourceName: (document.getElementById("phaseg-source")||{}).value||"source.mp4", outputName: "thumbnail-9x16.png", profile:"9:16", atSeconds:1})});
        else if (name === "phaseg-vtt") res = await api("/api/media/subtitles/vtt", {method:"POST", body: JSON.stringify({srtName: (document.getElementById("phaseg-srt")||{}).value||"captions.srt"})});
        else if (name === "phaseg-release") res = await api("/api/media/releases/request", {method:"POST", body: JSON.stringify({clipName: rightsFile, rightsStatus:"AUTHORIZED"})});
        else if (name === "phaseg-releases") res = await api("/api/media/releases");
        else if (name === "phaseg-pipeline") res = await api("/api/phase-g/pipeline", {method:"POST", body: JSON.stringify({sourceName: rightsFile, outputPrefix: "studio", profile:"9:16", rightsStatus:"AUTHORIZED", highlights: phasegHighlights, topic: query})});
        else throw new Error("UNKNOWN_PHASEG_ACTION");
        state.data.phasegOutput = res;
        render();
        return;
      }
      if (name === "mcp-connector-toggle") {
        const connector = (state.data.mcpConnectors||[]).find(c=>c.id===a.dataset.id);
        if (!connector) throw new Error("CONNECTOR_NOT_FOUND");
        await api("/api/mcp/connectors/"+encodeURIComponent(connector.id)+"/enabled",{method:"PATCH",body:JSON.stringify({enabled:!connector.enabled})});
        await loadView("api-integrations");
        return;
      }
      if (name && name.startsWith("api-integration-")) {
        const provider = String(a.dataset.provider||"");
        const base = "/api/api-integrations/" + encodeURIComponent(provider);
        if (!provider) throw new Error("PROVIDER_REQUIRED");
        if (name === "api-integration-detail") {
          state.data.apiIntegrationDetail = await api(base);
          render();
          return;
        }
        if (name === "api-integration-test") {
          const res = await api(base + "/test", {method:"POST", body: JSON.stringify({})});
          toast("Connection test: " + String(res.status||"unknown") + (res.errorCode ? " ("+res.errorCode+")" : ""));
          await loadView(state.view);
          return;
        }
        if (name === "api-integration-refresh") {
          const res = await api(base + "/refresh", {method:"POST", body: JSON.stringify({})});
          toast("Token refreshed" + (res.tokenExpiresAt ? " (expires "+res.tokenExpiresAt+")" : ""));
          await loadView(state.view);
          return;
        }
        if (name === "api-integration-toggle") {
          const current = (state.data.apiIntegrations||[]).find((p)=>p.key===provider);
          const enabled = !(current && current.connection && current.connection.enabled);
          await api(base, {method:"PATCH", body: JSON.stringify({enabled})});
          toast(enabled ? "Provider enabled" : "Provider disabled");
          await loadView(state.view);
          return;
        }
        if (name === "api-integration-disconnect") {
          await api(base, {method:"DELETE"});
          state.data.apiIntegrationDetail = null;
          toast("Connection disconnected");
          await loadView(state.view);
          return;
        }
        if (name === "api-integration-oauth") {
          const res = await api("/api/api-integrations/oauth/" + encodeURIComponent(provider) + "/start");
          if (res && res.authorizationUrl && window && window.location) window.location.href = res.authorizationUrl;
          return;
        }
      }
      if (name && name.startsWith("autonomous-")) {
        const action = name.slice("autonomous-".length);
        if (!window.confirm("Autonome Ausführung: " + action + " wirklich ausführen?")) return;
        try {
          await api("/api/autonomous/" + encodeURIComponent(action), { method: "POST", body: JSON.stringify({ confirm: true }) });
          toast("Runner-Aktion ausgeführt: " + action);
        } catch (e) { toast("Runner-Aktion blockiert: " + errorText(e)); }
        await loadView("autonomous");
        return;
      }
      if (name === "logout") { await doLogout(); return; }
      if (name === "h5-account-form") { h5Form("Add publishing account", "account", [{n:"platform",l:"Platform (youtube|tiktok|instagram)"},{n:"accountKey",l:"Account ID (YouTube channel ID / TikTok open_id / Instagram professional ID)"},{n:"displayName",l:"Display name",o:true}]); return; }
      if (name === "h5-approval-form") { h5Form("Request publishing approval", "approval", [{n:"platform",l:"Platform"},{n:"entityType",l:"Entity type"},{n:"entityId",l:"Entity id"},{n:"idempotencyKey",l:"Idempotency key"},{n:"accountKey",l:"Account key",o:true},{n:"qualityReportId",l:"Quality report id",o:true},{n:"checksum",l:"Checksum",o:true}]); return; }
      if (name === "h5-schedule-form") { h5Form("Create publishing schedule", "schedule", [{n:"platform",l:"Platform"},{n:"entityType",l:"Entity type"},{n:"entityId",l:"Entity id"},{n:"idempotencyKey",l:"Idempotency key"},{n:"approvalId",l:"Approval id"},{n:"localTime",l:"Local time (HH:MM)"},{n:"timezone",l:"IANA timezone"},{n:"accountKey",l:"Account key",o:true}]); return; }
      if (name === "h5-link-form") { h5Form("Create affiliate link", "link", [{n:"token",l:"Token"},{n:"offerId",l:"Offer id"},{n:"destinationUrl",l:"Destination URL"},{n:"campaignId",l:"Campaign id",o:true},{n:"creatorId",l:"Creator id",o:true},{n:"commissionBps",l:"Commission bps",o:true},{n:"disclosureText",l:"Disclosure",o:true}]); return; }
      if (name === "h5-job-retry") { await api('/api/publishing/jobs/'+encodeURIComponent(a.dataset.jobId)+'/retry',{method:'POST',body:JSON.stringify({})}); toast('Retry requested'); await loadView(state.view); return; }
      if (name === "h5-approval-revoke") { await api('/api/approvals/'+encodeURIComponent(a.dataset.id)+'/revoke',{method:'POST',body:JSON.stringify({})}); toast('Approval revoked'); await loadView(state.view); return; }
      if (name === "h5-account-oauth") {
        const workspace=state.workspaceId;
        const providers={youtube:['youtube_google','accounts.google.com'],tiktok:['tiktok','www.tiktok.com'],instagram:['instagram_meta','www.facebook.com']};
        const provider=providers[a.dataset.platform];
        if(!provider)throw new Error('Unsupported account platform');
        const res=await api('/api/api-integrations/oauth/'+provider[0]+'/start?accountId='+encodeURIComponent(a.dataset.id));
        if(workspace!==state.workspaceId)return;
        const target=new URL(res.authorizationUrl);
        if(target.protocol!=='https:' || target.hostname!==provider[1])throw new Error('Unexpected provider authorization URL');
        window.location.href=target.href; return;
      }
      if (name === "h5-account-refresh") { await api('/api/publishing/accounts/'+encodeURIComponent(a.dataset.id)+'/refresh',{method:'POST',body:JSON.stringify({})}); toast('Account token refreshed'); await loadView(state.view); return; }
      if (name === "h5-account-revoke") { if(!window.confirm('Revoke provider access? Related grants and other linked accounts may also be affected. Local credentials will be removed even if provider revocation fails.'))return; const res=await api('/api/publishing/accounts/'+encodeURIComponent(a.dataset.id)+'/revoke',{method:'POST',body:JSON.stringify({confirm:true})}); toast(res.providerRevoked?'Provider revocation confirmed':'Local credentials removed; Provider revocation not confirmed'); await loadView(state.view); return; }
      if (name === "h5-account-enable") { await api('/api/publishing/accounts/'+encodeURIComponent(a.dataset.id)+'/status',{method:'PATCH',body:JSON.stringify({status:'ACTIVE'})}); toast('Account enabled; review identity status'); await loadView(state.view); return; }
      if (name === "h5-account-disconnect") { if (!window.confirm('Delete local credentials? This does not revoke provider access.')) return; await api('/api/publishing/accounts/'+encodeURIComponent(a.dataset.id)+'/credential',{method:'DELETE'}); toast('Local credentials disconnected; provider revocation not performed'); await loadView(state.view); return; }
      if (name === "h5-account-disable") { await api('/api/publishing/accounts/'+encodeURIComponent(a.dataset.id)+'/status',{method:'PATCH',body:JSON.stringify({status:'DISABLED'})}); toast('Account disabled'); await loadView(state.view); return; }
      if (name === "engine-tick") {
        const res = await api('/api/engine/tick', {method:'POST', body: JSON.stringify({})});
        const s = (res && res.summary) || {};
        toast('Engine ran: ' + (s.succeeded||0) + ' done, ' + (s.retried||0) + ' retried, ' + (s.awaitingApproval||0) + ' awaiting approval');
        await loadView(state.view);
        return;
      }
      if (name === "workflow-run") {
        const res = await api('/api/workflows/' + encodeURIComponent(a.dataset.workflowId) + '/run', { method:"POST", body: JSON.stringify({ input:{} }) });
        toast('Workflow run: ' + ((res && res.run && res.run.status) || 'requested'));
        await loadView(state.view);
        return;
      }
      if (name === "clip-toggle") {
        const m = mediaState(); const i = Number(a.dataset.clipIndex);
        const pos = m.selectedClips.indexOf(i);
        if (pos >= 0) m.selectedClips.splice(pos, 1); else m.selectedClips.push(i);
        return;
      }
      if (name === "highlight-toggle") {
        const m = mediaState(); const i = Number(a.dataset.highlightIndex);
        const pos = m.selectedHighlights.indexOf(i);
        if (pos >= 0) m.selectedHighlights.splice(pos, 1); else m.selectedHighlights.push(i);
        return;
      }
      if (name === "media-preview") { const input = $("#media-name"); await runMediaAction(()=>previewMediaFile(input && input.value), "Preview loaded"); return; }
      if (name === "media-process") {
        const jobId = mediaState().job && mediaState().job.id;
        await runMediaAction(async () => { const job = await processMediaJob(jobId); return await pollMediaJob(job && job.id || jobId); }, "Job processed");
        return;
      }
      if (name === "media-poll") { const jobId = mediaState().job && mediaState().job.id; await runMediaAction(()=>pollMediaJob(jobId), "Status refreshed"); return; }
      if (name === "media-cancel") { const jobId = mediaState().job && mediaState().job.id; await runMediaAction(()=>cancelMediaJob(jobId), "Cancel requested"); return; }
      if (name === "media-retry") { const jobId = mediaState().job && mediaState().job.id; await runMediaAction(()=>retryMediaJob(jobId), "Retry requested"); return; }
      if (name === "media-subtitles") { await runMediaAction(()=>writeSubtitles(), "SRT written"); return; }
      if (name === "media-export") { await runMediaAction(()=>exportSelectedClips(), "Export requested"); return; }
      if (name === "add-product") { openForm("Add product", [{n:"name",l:"Name"},{n:"category",l:"Category"},{n:"source",l:"Source"},{n:"priceCents",l:"Price (cents)",optional:true}], "product"); return; }
      if (name === "add-creator") { openForm("Add creator", [{n:"name",l:"Name"},{n:"email",l:"Email"},{n:"niches",l:"Niches"},{n:"platforms",l:"Platforms"}], "creator"); return; }
      if (name === "add-campaign") { openForm("Add campaign", [{n:"name",l:"Name"},{n:"goal",l:"Goal"},{n:"status",l:"Status"},{n:"budgetCents",l:"Budget (cents)",optional:true}], "campaign"); return; }
      if (name === "add-idea") { openForm("Add idea", [{n:"title",l:"Title"},{n:"format",l:"Format"}], "idea"); return; }
      if (name === "add-workflow") { openForm("Add workflow", [{n:"name",l:"Name"}], "workflow"); return; }
      if (name === "add-task") { openForm("Add task", [{n:"title",l:"Title"},{n:"priority",l:"Priority"},{n:"dueDate",l:"Due date",optional:true,type:"date"}], "task"); return; }
      if (name === "add-post") { openForm("Add post", [{n:"platform",l:"Platform"},{n:"externalId",l:"External ID"},{n:"title",l:"Title"}], "post"); return; }
      if (name === "save-form") { const form = $("#entry-form"); if (form) await saveEntry(form); return; }
      if (name === "browser-create") {
        const input = $("#browser-url");
        const initialUrl = input && input.value ? input.value.trim() : undefined;
        await browserPost('/api/browser/sessions', { initialUrl }, 'Browser session created', (res) => {
          if (res && res.session && res.session.id) state.browserSessionId = res.session.id;
        });
        return;
      }
      if (name === "browser-navigate") {
        if (!state.browserSessionId) { toast('Create a session first'); return; }
        const input = $("#browser-url"); const url = input ? input.value.trim() : "";
        if (!url) { toast('Enter an allowed URL first'); return; }
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/navigate', { url }, 'Navigation requested');
        return;
      }
      if (name === "browser-back") { if (state.browserSessionId) await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/back', {}, 'Back requested'); return; }
      if (name === "browser-forward") { if (state.browserSessionId) await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/forward', {}, 'Forward requested'); return; }
      if (name === "browser-reload") { if (state.browserSessionId) await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/reload', {}, 'Reload requested'); return; }
      if (name === "browser-home") {
        const input = $("#browser-url"); if (!input) return;
        const session = state.data.browser && state.data.browser.session;
        const home = session && /^https?:\/\//.test(session.url || "") ? session.url : 'https://example.com';
        input.value = home;
        toast('Address filled with ' + home + '; press Navigate to request navigation');
        return;
      }
      if (name === "browser-new-tab") {
        if (!state.browserSessionId) return;
        const input = $("#browser-url");
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/tabs', { url: input ? input.value : undefined }, 'Tab requested');
        return;
      }
      if (name === "browser-screenshot") { await browserScreenshot(); return; }
      if (name === "browser-read") { await browserRead(); return; }
      if (name === "browser-click") {
        if (!state.browserSessionId) return;
        const sel = $("#browser-selector");
        if (!sel || !sel.value.trim()) { toast('Enter a selector first'); return; }
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/click', { selector:sel.value }, 'Click requested');
        return;
      }
      if (name === "browser-type") {
        if (!state.browserSessionId) return;
        const sel = $("#browser-selector"); const text = $("#browser-text");
        if (!sel || !sel.value.trim() || !text) { toast('Enter a selector and text first'); return; }
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/type', { selector:sel.value, text:text.value }, 'Type requested');
        return;
      }
      if (name === "browser-wait") {
        if (!state.browserSessionId) return;
        const sel = $("#browser-selector"); const ms = $("#browser-ms");
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/wait', { selector: sel && sel.value ? sel.value : undefined, ms: ms ? Number(ms.value) : undefined }, 'Wait requested');
        return;
      }
      if (name === "browser-download") {
        if (!state.browserSessionId) return;
        const url = $("#browser-download-url");
        if (!url || !url.value.trim()) { toast('Enter a download URL first'); return; }
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/download', { url:url.value }, 'Download requested');
        return;
      }
      if (name === "browser-close-session") {
        const sid = state.browserSessionId;
        if (!sid) return;
        await browserPost('/api/browser/sessions/'+encodeURIComponent(sid)+'/close', {}, 'Session closed', () => { state.browserSessionId = ""; });
        return;
      }
      if (name === "browser-switch-tab") {
        if (!state.browserSessionId) return;
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/tabs/'+encodeURIComponent(a.dataset.tabId)+'/activate', {}, 'Tab activated');
        return;
      }
      if (name === "browser-close-tab") {
        if (!state.browserSessionId) return;
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/tabs/'+encodeURIComponent(a.dataset.tabId)+'/close', {}, 'Tab closed');
        return;
      }
      if (name === "browser-takeover") { if (state.browserSessionId) await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/control/takeover', {}, 'Control taken over'); return; }
      if (name === "browser-control-request" || name === "browser-control-approve") {
        if (!state.browserSessionId) return;
        const agent = $("#browser-agent-id"); const agentId = agent ? agent.value.trim() : "";
        if (!agentId) { toast('Enter an agent ID first'); return; }
        const suffix = name === "browser-control-request" ? "request" : "approve";
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/control/'+suffix, { agentId }, 'Control ' + suffix + ' requested');
        return;
      }
      if (name === "browser-control-release") {
        if (!state.browserSessionId) return;
        await browserPost('/api/browser/sessions/'+encodeURIComponent(state.browserSessionId)+'/control/release', { actorId:(state.user && state.user.id) || 'human' }, 'Control released');
        return;
      }
    } catch (err) {
      if (err && err.status === 401) return;
      toast("Action failed: " + errorText(err));
    }
  });
  document.addEventListener("submit", async (e)=>{
    const form = e.target;
    if (!form || !form.id) return;
    try {
      if (form.id === "chat-key-form" || form.id === "chat-send-form") {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        const provider = form.dataset.provider;
        if (form.id === "chat-send-form") {
          await sendChatMessage(provider, String(data.message || "").trim());
          return;
        }
        const chat = chatState();
        const submit = form.querySelector('button[type="submit"]');
        if (submit.disabled) return;
        submit.disabled = true;
        try {
          await api("/api/api-integrations/"+encodeURIComponent(provider)+"/credentials", {
            method:"POST", body:JSON.stringify({ apiKey:data.apiKey }),
          });
          form.reset();
          if (state.chat !== chat || state.workspaceId !== chat.workspaceId) return;
          const draft = $("#chat-message");
          if (draft) chatThread(chat, chat.selected).draft = draft.value;
          await loadChatProviders();
          if (state.view === "ai-chat") render();
          toast("API-Key gespeichert");
        } finally {
          submit.disabled = false;
        }
        return;
      }
      if (form.id === "entry-form") { e.preventDefault(); await saveEntry(form); return; }
      if (form.id === "h5-action-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const kind = form.dataset.kind;
        const clean = Object.fromEntries(Object.entries(d).filter(([,v])=>String(v||"").trim()!=="").map(([k,v])=>[k,String(v).trim()]));
        let url; let payload = clean;
        if (kind === "account") url = "/api/publishing/accounts";
        else if (kind === "approval") url = "/api/publishing/approvals";
        else if (kind === "schedule") { url = "/api/publishing/schedules"; payload = { ...clean, options: {} }; }
        else if (kind === "link") {
          url = "/api/affiliate/links";
          if (clean.commissionBps !== undefined) payload = { ...clean, commissionBps: Number(clean.commissionBps) };
        } else throw new Error("UNKNOWN_H5_FORM:" + kind);
        await api(url, { method:"POST", body: JSON.stringify(payload) });
        toast("Saved");
        if ($("#modal")) $("#modal").close();
        await loadView(state.view);
        return;
      }
      if (form.id === "workflow-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const stepName = String(d.stepName || "").trim();
        const action = String(d.action || "");
        if (stepName && WORKFLOW_ACTIONS.indexOf(action) < 0) throw new Error("UNKNOWN_WORKFLOW_ACTION:" + action);
        const steps = stepName ? [{ name:stepName, action }] : [];
        await api("/api/workflows", { method:"POST", body: JSON.stringify({ name:d.name, steps }) });
        toast("Workflow created"); await loadView(state.view); return;
      }
      if (form.id === "api-integration-credential-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const provider = String(form.dataset.provider||d.provider||"");
        if (!provider) throw new Error("PROVIDER_REQUIRED");
        const body = {};
        for (const [key, value] of Object.entries(d)) if (key !== "provider" && String(value||"").trim()) body[key] = String(value).trim();
        await api("/api/api-integrations/" + encodeURIComponent(provider) + "/credentials", { method:"POST", body: JSON.stringify(body) });
        state.data.apiIntegrationDetail = await api("/api/api-integrations/" + encodeURIComponent(provider));
        toast("Credential stored encrypted; run Test connection to verify");
        render();
        return;
      }
      if (form.id === "integration-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        if (!String(d.provider || "").trim() || !String(d.apiKey || "").trim()) throw new Error("PROVIDER_AND_KEY_REQUIRED");
        await api("/api/integrations/" + encodeURIComponent(d.provider), { method:"POST", body: JSON.stringify({ apiKey:d.apiKey }) });
        toast("Credential recorded (liveAdapter:false)"); await loadView(state.view); return;
      }
      if (form.id === "agent-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        await api("/api/agents", { method:"POST", body: JSON.stringify({ name:d.name, role:d.role }) });
        toast("Agent created"); await loadView(state.view); return;
      }
      if (form.id === "agent-task-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        await api("/api/agent-tasks", { method:"POST", body: JSON.stringify({ name:d.name, agentId:d.agentId || null, input:d.input || null }) });
        toast("Agent task created"); await loadView(state.view); return;
      }
      if (form.id === "discovery-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const query = String(d.query || "").trim();
        if (!query) throw new Error("QUERY_REQUIRED");
        let discoveryError = null;
        try {
          await api("/api/discovery/searches", { method:"POST", body: JSON.stringify({ query }) });
          toast("Discovery search queued");
        } catch (err) {
          if (err && err.status === 401) throw err;
          discoveryError = errorText(err);
          toast(discoveryError);
        }
        await loadView(state.view);
        // loadDiscoveryData clears the banner on a successful candidate fetch;
        // restore a real search error (e.g. DISCOVERY_NOT_CONFIGURED) after it.
        if (discoveryError) { state.data.discoveryError = discoveryError; render(); }
        return;
      }
      if (form.id === "analytics-snapshot-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const value = parseNumberField(d.value, "Value");
        await api("/api/analytics/snapshots", { method:"POST", body: JSON.stringify({ metric:d.metric, value, source:d.source || "manual" }) });
        toast("Snapshot saved"); await loadView(state.view); return;
      }
      if (form.id === "analytics-click-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const body = { contentId:d.contentId || null, offerId:d.offerId || null };
        if (d.idempotencyKey) body.idempotencyKey = d.idempotencyKey;
        await api("/api/analytics/clicks", { method:"POST", body: JSON.stringify(body) });
        toast("Click recorded"); await loadView(state.view); return;
      }
      if (form.id === "content-snapshot-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const postId = String(d.postId || "").trim();
        if (!postId || !(state.data.contentPosts || []).some((p)=>p.id === postId)) throw new Error("UNKNOWN_CONTENT_POST");
        const body = {
          views: parseNumberField(d.views, "Views", { integer:true, min:0 }) || 0,
          likes: parseNumberField(d.likes, "Likes", { integer:true, min:0 }) || 0,
          comments: parseNumberField(d.comments, "Comments", { integer:true, min:0 }) || 0,
          shares: parseNumberField(d.shares, "Shares", { integer:true, min:0 }) || 0,
          watchTimeSec: parseNumberField(d.watchTimeSec, "Watch time")
        };
        await api("/api/content-posts/" + encodeURIComponent(postId) + "/snapshots", { method:"POST", body: JSON.stringify(body) });
        toast("Post snapshot saved"); await loadView(state.view); return;
      }
      if (form.id === "ai-producer-import-form") {
        e.preventDefault();
        const file = form.elements.namedItem("file")?.files?.[0];
        if (!file || !/\.mp4$/i.test(file.name)) { toast("Wähle eine MP4-Datei aus."); return; }
        const submit = form.querySelector('button[type="submit"]');
        if (submit.disabled) return;
        submit.disabled = true;
        try {
          await runMediaAction(() => uploadMedia(file, true), "MP4 importiert");
        } finally {
          submit.disabled = false;
        }
        return;
      }
      if (form.id === "media-upload-form") {
        e.preventDefault();
        const input = $("#media-file");
        if (!input || !input.files || !input.files.length) { toast("Choose a file first"); return; }
        await runMediaAction(()=>uploadMedia(input.files[0]), "File uploaded");
        render();
        return;
      }
      if (form.id === "media-job-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        await runMediaAction(async () => {
          const job = await createMediaJob(d.name, d.language);
          const processed = await processMediaJob(job && job.id);
          return await pollMediaJob(processed && processed.id || job && job.id);
        }, "Media job started");
        render();
        return;
      }
      if (form.id === "media-highlights-form") {
        e.preventDefault();
        await runMediaAction(()=>detectHighlights(), "Highlights detected");
        render();
        return;
      }
      if (form.id === "browser-mcp-form") {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const tool = String(d.tool || "");
        const tools = (state.data.browser && state.data.browser.tools) || [];
        if (tools.indexOf(tool) < 0) throw new Error("TOOL_NOT_REPORTED");
        let args; try { args = JSON.parse(d.arguments || "{}"); } catch { throw new Error("INVALID_TOOL_ARGUMENTS"); }
        if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error("INVALID_TOOL_ARGUMENTS");
        args.sessionId = state.browserSessionId;
        const payload = { jsonrpc:"2.0", id:Date.now(), method:"tools/call", params:{ name:tool, arguments:args } };
        const res = await api("/api/browser/mcp", { method:"POST", body: JSON.stringify(payload) });
        await loadView("agent-browser");
        if (state.data.browser) state.data.browser.result = res;
        render();
        toast("MCP tool call returned a result");
        return;
      }
    } catch (err) {
      if (err && err.status === 401) return;
      toast("Action failed: " + errorText(err));
    }
  });
  const menu = $("#menu"); if (menu) menu.addEventListener("click", ()=>$("#sidebar").classList.toggle("open"));
  const help = $("#help"); if (help) help.addEventListener("click", ()=>{ $("#modal-body").innerHTML="<h2>UGC OS</h2><p>Connected to backend. Data persisted in PostgreSQL.</p><p class='sub'>Shortcuts: Arrow keys navigate tabs. Enter/Space activate. Esc closes dialogs.</p>"; $("#modal").showModal(); });
  const close = $("#close"); if (close) close.addEventListener("click", ()=>$("#modal").close());
  document.addEventListener("keydown", (e)=>{
    if (e.target && (e.target.tagName==="INPUT"||e.target.tagName==="TEXTAREA")) return;
    const navs = Array.from(document.querySelectorAll(".nav[data-view]"));
    if (!navs.length) return;
    const idx = navs.findIndex(b=>b.classList.contains("active"));
    if (e.key==="ArrowDown"||e.key==="ArrowRight") { e.preventDefault(); const n=navs[(idx+1)%navs.length]; if (n) n.click(); }
    else if (e.key==="ArrowUp"||e.key==="ArrowLeft") { e.preventDefault(); const n=navs[(idx-1+navs.length)%navs.length]; if (n) n.click(); }
  });
}

async function saveEntry(form) {
  const d = Object.fromEntries(new FormData(form));
  const kind = form.dataset.kind;
  if (kind === "product") {
    await api("/api/products", { method:"POST", body: JSON.stringify(Object.assign({ name:d.name, category:d.category, source:d.source }, centsField(d, "priceCents", "Price (cents)"))) });
  } else if (kind === "creator") {
    await api("/api/creators", { method:"POST", body: JSON.stringify({ name:d.name, email:d.email, niches:d.niches, platforms:d.platforms }) });
  } else if (kind === "campaign") {
    await api("/api/campaigns", { method:"POST", body: JSON.stringify(Object.assign({ name:d.name, goal:d.goal, status:d.status }, centsField(d, "budgetCents", "Budget (cents)"))) });
  } else if (kind === "idea") {
    await api("/api/ideas", { method:"POST", body: JSON.stringify({ title:d.title, format:d.format }) });
  } else if (kind === "workflow") {
    await api("/api/workflows", { method:"POST", body: JSON.stringify({ name:d.name, steps:[] }) });
  } else if (kind === "task") {
    await api("/api/tasks", { method:"POST", body: JSON.stringify({ title:d.title, priority:d.priority, dueDate:d.dueDate || null }) });
  } else if (kind === "post") {
    await api("/api/content-posts", { method:"POST", body: JSON.stringify({ platform:d.platform, externalId:d.externalId, title:d.title }) });
  } else {
    throw new Error("UNKNOWN_FORM_KIND:" + kind);
  }
  const modal = $("#modal"); if (modal && modal.close) modal.close();
  toast("Saved");
  await loadView(state.view);
}

function openForm(title, fields, kind) {
  $("#modal-body").innerHTML = '<div class="eyebrow">WORKSPACE</div><h2>'+title+'</h2><form id="entry-form" data-kind="'+kind+'" class="field-grid">'+fields.map(f=>'<div class="field full"><label>'+f.l+(f.optional?' (optional)':'')+'</label><input name="'+f.n+'"'+(f.type?' type="'+f.type+'"':'')+(f.optional?'':' required')+'></div>').join("")+'<div class="field full"><button class="btn primary" type="button" data-action="save-form">Save</button></div></form>';
  $("#modal").showModal();
}

// Phase H forms post to real backend endpoints; no placeholder actions.
function h5Form(title, kind, fields) {
  $("#modal-body").innerHTML = '<div class="eyebrow">PHASE H</div><h2>'+title+'</h2><form id="h5-action-form" data-kind="'+kind+'" class="field-grid">'+fields.map(f=>'<div class="field full"><label>'+f.l+(f.o?' (optional)':'')+'</label><input name="'+f.n+'"'+(f.o?'':' required')+'></div>').join("")+'<div class="field full"><button class="btn primary" type="submit">Save</button></div></form>';
  $("#modal").showModal();
}

// Draft-only autofill controls survive dynamic view rendering.
function installAutofill() {
  const supported = new Map([
    ["agent-form",["name","role"]],["discovery-form",["query"]],["media-highlights-form",["keywords"]],
    ["entry-form:product",["name","category"]],["entry-form:creator",["niches","platforms"]],
    ["entry-form:campaign",["name","goal"]],["entry-form:idea",["title","format"]],
    ["entry-form:workflow",["name"]],["entry-form:task",["title"]],["entry-form:post",["title"]]
  ]);
  function attach() {
    for (const form of document.querySelectorAll("form")) {
      const formKey = form.id === "entry-form" ? form.id + ":" + form.dataset.kind : form.id;
      if (!supported.has(formKey) || form.querySelector("[data-ai-autofill]")) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn";
      button.dataset.aiAutofill = "true";
      button.textContent = "✨ KI-Felder ausfüllen";
      async function fill(fieldName, trigger, improve = false) {
        const goal = window.prompt(improve ? "Wie soll der Inhalt verbessert werden?" : "Was möchtest du erreichen?");
        if (!goal || !goal.trim()) return;
        const workspace = state.workspaceId;
        const before = new FormData(form);
        trigger.disabled = true;
        try {
          const result = await api("/api/ai/autofill", {method:"POST",body:JSON.stringify({form:formKey,goal:goal.trim(),...(fieldName ? {field:fieldName} : {}),...(improve ? {current:String(before.get(fieldName)||"").slice(0,2000)} : {})})});
          if (!form.isConnected || workspace !== state.workspaceId) return;
          if (!result?.draft || !result.fields || typeof result.fields !== "object") throw new Error("INVALID_AUTOFILL_OUTPUT");
          const allowed = fieldName ? [fieldName] : supported.get(formKey);
          const current = new FormData(form);
          for (const name of allowed) {
            if (current.get(name) !== before.get(name)) throw new Error("FORM_CHANGED_DURING_AUTOFILL");
          }
          if (allowed.some(name => String(current.get(name)||"").trim()) && !window.confirm("Vorhandene Feldinhalte durch KI-Vorschläge ersetzen?")) return;
          for (const name of allowed) {
            const field = form.elements.namedItem(name);
            const value = result.fields[name];
            if (field instanceof HTMLInputElement && field.type === "text" && typeof value === "string") {
              field.value = value;
              field.dispatchEvent(new Event("input",{bubbles:true}));
            }
          }
          toast("KI-Entwurf eingefügt. Bitte prüfen und manuell speichern.");
        } catch (err) {
          if (form.isConnected && workspace === state.workspaceId && err?.status !== 401) toast("KI-Autofill: "+errorText(err));
        } finally { trigger.disabled = false; }
      }
      button.addEventListener("click",()=>fill(null,button));
      for (const name of supported.get(formKey)) {
        const field = form.elements.namedItem(name);
        if (!(field instanceof HTMLInputElement) || field.type !== "text") continue;
        for (const improve of [false,true]) {
          const control = document.createElement("button");
          control.type = "button"; control.className = "btn";
          control.textContent = improve ? "KI verbessern" : "KI ausfüllen";
          control.setAttribute("aria-label",control.textContent+" "+name);
          control.addEventListener("click",()=>fill(name,control,improve));
          field.parentElement.appendChild(control);
        }
      }
      form.appendChild(button);
      if (formKey === "agent-form") {
        const setup = document.createElement("button");
        setup.type = "button"; setup.className = "btn";
        setup.textContent = "✨ KI Agent Auto Setup";
        setup.addEventListener("click", async () => {
          const goal = window.prompt("Welche Aufgaben soll der Agent übernehmen?");
          if (!goal?.trim()) return;
          const workspace = state.workspaceId;
          setup.disabled = true;
          try {
            const result = await api("/api/ai/agent-setup",{method:"POST",body:JSON.stringify({goal:goal.trim()})});
            if (!form.isConnected || workspace !== state.workspaceId) return;
            if (result?.draft !== true || !result.profile || typeof result.profile.name !== "string" || typeof result.profile.role !== "string") throw new Error("INVALID_SETUP_DRAFT");
            let preview = form.querySelector("[data-agent-setup-preview]");
            if (!preview) {
              preview = document.createElement("section");
              preview.dataset.agentSetupPreview = "true";
              preview.className = "field full";
              form.appendChild(preview);
            }
            preview.replaceChildren();
            const heading = document.createElement("h3");
            heading.textContent = "KI-Agentenentwurf – nicht gespeichert";
            const content = document.createElement("textarea");
            content.readOnly = true; content.rows = 16;
            content.setAttribute("aria-label","Vollständiger Agentenentwurf");
            content.value = JSON.stringify(result.profile,null,2);
            const note = document.createElement("p");
            note.textContent = "Nur Name und Rolle können derzeit ins vorhandene Formular übernommen werden. Das übrige Profil ist ein Entwurf, keine aktive Konfiguration.";
            const apply = document.createElement("button");
            apply.type = "button"; apply.className = "btn";
            apply.textContent = "Name und Rolle übernehmen";
            apply.addEventListener("click",()=>{
              if (!form.isConnected || workspace !== state.workspaceId) return;
              if (!window.confirm("Name und Rolle ersetzen? Es wird noch kein Agent gespeichert.")) return;
              for (const key of ["name","role"]) {
                const field = form.elements.namedItem(key);
                if (field instanceof HTMLInputElement && field.type === "text") field.value = result.profile[key];
              }
              toast("Basisfelder übernommen. Erweiterte Konfiguration bleibt ein Entwurf.");
            });
            const save = document.createElement("button");
            save.type = "button"; save.className = "btn primary";
            save.textContent = "Vollständigen Agentenentwurf speichern";
            save.addEventListener("click", async () => {
              if (!form.isConnected || workspace !== state.workspaceId || save.disabled) return;
              if (!window.confirm("Neuen deaktivierten Agenten mit diesem Entwurf speichern?")) return;
              save.disabled = true;
              try {
                const {name,role,instructions,tasks,skills,requestedIntegrations} = result.profile;
                const saved = await api("/api/agents/configuration-drafts", {method:"POST",body:JSON.stringify({name,role,instructions,tasks,skills,requestedIntegrations,confirm:true})});
                if (!form.isConnected || workspace !== state.workspaceId) return;
                if (!saved?.agent?.id) throw new Error("INVALID_SAVED_AGENT");
                heading.textContent = "Agentenentwurf gespeichert – deaktiviert";
                note.textContent = "Konfigurationsversion "+saved.agent.configurationVersion+". Keine aktiven Tool-Berechtigungen.";
                save.textContent = "Gespeichert";
                apply.disabled = true;
                const reload = document.createElement("button");
                reload.type = "button"; reload.className = "btn";
                reload.textContent = "Gespeicherten Entwurf laden";
                reload.addEventListener("click",async()=>{
                  if (!form.isConnected || workspace !== state.workspaceId) return;
                  reload.disabled = true;
                  try {
                    const loaded = await api("/api/agents/"+encodeURIComponent(saved.agent.id)+"/configuration-draft");
                    if (form.isConnected && workspace === state.workspaceId) content.value = JSON.stringify(loaded.agent.configurationDraft,null,2);
                  } catch(err) { if (workspace === state.workspaceId && err?.status !== 401) toast(errorText(err)); }
                  finally { reload.disabled = false; }
                });
                preview.appendChild(reload);
                toast("Agentenentwurf gespeichert. Agent bleibt deaktiviert.");
              } catch(err) {
                if (form.isConnected && workspace === state.workspaceId && err?.status !== 401) toast("Speichern fehlgeschlagen: "+errorText(err));
                save.disabled = false;
              }
            });
            preview.append(heading,content,note,apply,save);
          } catch (err) {
            if (form.isConnected && workspace === state.workspaceId && err?.status !== 401) toast("Agent Auto Setup: "+errorText(err));
          } finally { setup.disabled = false; }
        });
        form.appendChild(setup);
      }
    }
  }
  new MutationObserver(attach).observe(document.body,{childList:true,subtree:true});
  attach();
}

async function boot() {
  ownerCockpit.bind();
  wireEvents();
  installAutofill();
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  if (fragment.has("resetToken")) {
    resetToken = fragment.get("resetToken") || "";
    window.history.replaceState(null, "", "/");
    clearSession();
    authMode = "reset";
    renderAuth();
    return;
  }
  const epochAtStart = sessionEpoch;
  const ok = await loadMe();
  if (epochAtStart !== sessionEpoch) return;
  if (!ok) { renderAuth(); return; }
  sessionEpoch += 1; // invalidate in-flight pre-auth loads
  updateProfile();
  await loadProductCount();
  await loadControlStatus();
  // Restore into command center by default; setup is reachable from nav.
  await loadView("overview");
}

boot();
