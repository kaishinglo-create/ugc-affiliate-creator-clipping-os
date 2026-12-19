'use strict';
/* Smart Setup 2.0 — Vanilla JS. No frameworks, no external calls beyond the
 * workspace-scoped /api/smart-setup/* routes of this app. Draft only:
 * no activation, no approval, no live action, no stored credentials. */

var DRAFT_KEY = 'ugc-smart-setup-draft-v2';
var WORKSPACE_KEY = 'ugc_workspaceId';

var VIEWS = [
  { id: 'welcome', label: 'Willkommen' },
  { id: 'system-hardware', label: 'System & Hardware' },
  { id: 'owner-profile', label: 'Owner-Profil' },
  { id: 'business-areas', label: 'Geschäftsbereiche' },
  { id: 'accounts-apis', label: 'Konten & APIs' },
  { id: 'production-tools', label: 'Production & Tools Center' },
  { id: 'browser-mcp', label: 'Browser & MCP' },
  { id: 'agents-skills', label: 'Agenten & Skills' },
  { id: 'security-check', label: 'Sicherheitsprüfung' },
  { id: 'setup-center', label: 'Permanentes Setup Center' },
  { id: 'assistant', label: 'Intelligent Setup Assistant' }
];
var VIEW_IDS = VIEWS.map(function (v) { return v.id; });

var STATUSES = [
  'NOT_DETECTED', 'NOT_INSTALLED', 'DISCOVERED', 'ADAPTER_MISSING',
  'CONFIGURATION_REQUIRED', 'CONFIGURED_UNVERIFIED', 'VERIFIED_SMOKE',
  'VERIFIED_RUNTIME', 'EXTERNAL_BLOCKED', 'FREE_ONLY_BLOCKED',
  'STOP_BLOCKED', 'PRODUCTION_APPROVED'
];
var STATUS_LABELS = {
  NOT_DETECTED: 'Nicht erkannt',
  NOT_INSTALLED: 'Nicht installiert',
  DISCOVERED: 'Erkannt (Probe erfolgreich)',
  ADAPTER_MISSING: 'Adapter fehlt',
  CONFIGURATION_REQUIRED: 'Konfiguration erforderlich',
  CONFIGURED_UNVERIFIED: 'Konfiguriert, nicht verifiziert',
  VERIFIED_SMOKE: 'Per Smoke-Test verifiziert',
  VERIFIED_RUNTIME: 'Laufzeit-verifiziert',
  EXTERNAL_BLOCKED: 'Extern blockiert',
  FREE_ONLY_BLOCKED: 'Free-Only blockiert (Kosten unbekannt oder kostenpflichtig)',
  STOP_BLOCKED: 'Durch STOP blockiert',
  PRODUCTION_APPROVED: 'Produktion freigegeben'
};
var BLOCKED_STATUSES = ['FREE_ONLY_BLOCKED', 'EXTERNAL_BLOCKED', 'STOP_BLOCKED'];

var CATEGORY_LABELS = {
  videoproduktion: 'Videoproduktion',
  medienverarbeitung: 'Medienverarbeitung',
  'ki-agenten': 'KI & Agenten',
  'browser-mcp': 'Browser & MCP',
  infrastruktur: 'Infrastruktur',
  publishing: 'Publishing',
  financial: 'Finanzen'
};
var AREA_LABELS = { affiliate: 'Affiliate', creator: 'Creator', clipping: 'Clipping', kdp: 'KDP' };
var AREA_IDS = ['affiliate', 'creator', 'clipping', 'kdp'];
var AREA_DESCRIPTIONS = {
  affiliate: 'Empfehlungs-Links, Kampagnen und Attribution vorbereiten und nachvollziehbar auswerten.',
  creator: 'Eigene Inhalte, Kanäle und Creator-Aktivitaeten strukturieren.',
  clipping: 'Aus langen Videos kurze Clips erstellen, prüfen und freigeben lassen.',
  kdp: 'Buecher recherchieren, Manuskript und Cover vorbereiten und für KDP aufbereiten.'
};
var PROFILE_LABELS = {
  chromebook: 'Chromebook / ressourcenschonender Modus',
  'mini-pc': 'Mini-PC',
  'production-pc': 'Production-PC',
  'mac-studio': 'Mac Studio',
  hybrid: 'Hybrid / Local-first mit bestaetigten kostenlosen Diensten'
};
var DECISION_IDS = ['O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7', 'O8', 'O9'];
var FREE_ONLY_LABELS = {
  free: 'kostenlos (free)',
  paid: 'kostenpflichtig (paid)',
  'unknown-cost': 'Kosten unbekannt (unknown-cost)',
  mixed: 'gemischt (mixed)'
};

var LIMITS = { displayName: 80, goals: 280, decisionNote: 280 };

function $(id) { return document.getElementById(id); }
function esc(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function safeUrl(value) {
  if (typeof value !== 'string') return null;
  var trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}
function boolText(value) { return value === true ? 'vorhanden' : 'nicht vorhanden'; }
function areaLabel(id) { return AREA_LABELS[id] || String(id || ''); }
function categoryLabel(id) { return CATEGORY_LABELS[id] || String(id || ''); }
function profileLabel(id) { return PROFILE_LABELS[id] || String(id || ''); }
function fmtMem(mb) {
  if (typeof mb !== 'number' || !isFinite(mb)) return 'unbekannt';
  return mb + ' MB (ca. ' + Math.round(mb / 1024) + ' GB)';
}
function fmtUptime(sec) {
  if (typeof sec !== 'number' || !isFinite(sec) || sec < 0) return 'unbekannt';
  var totalMin = Math.floor(sec / 60);
  var h = Math.floor(totalMin / 60);
  var m = totalMin % 60;
  var d = Math.floor(h / 24);
  if (d > 0) return d + ' Tag(e), ' + (h % 24) + ' Std. ' + m + ' Min.';
  if (h > 0) return h + ' Std. ' + m + ' Min.';
  return m + ' Min.';
}
function statusPillClass(status) {
  if (status === 'VERIFIED_SMOKE' || status === 'VERIFIED_RUNTIME' || status === 'PRODUCTION_APPROVED') return 'pill pill-ok';
  if (status === 'FREE_ONLY_BLOCKED' || status === 'STOP_BLOCKED') return 'pill pill-blocked';
  if (status === 'EXTERNAL_BLOCKED') return 'pill pill-warn';
  if (status === 'CONFIGURED_UNVERIFIED' || status === 'DISCOVERED') return 'pill pill-info';
  if (status === 'CONFIGURATION_REQUIRED' || status === 'ADAPTER_MISSING') return 'pill pill-warn';
  return 'pill';
}
function statusPill(status) {
  var label = STATUS_LABELS[status] || String(status || 'unbekannt');
  return '<span class="' + statusPillClass(status) + '">' + esc(label) + ' (' + esc(status || '') + ')</span>';
}
function externalLink(url, text) {
  var safe = safeUrl(url);
  if (!safe) return '';
  return '<a href="' + esc(safe) + '" target="_blank" rel="noopener">' + esc(text) + '</a>';
}
function viewLabel(id) {
  for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === id) return VIEWS[i].label;
  return String(id || '');
}

/* ---------------- State & draft ---------------- */
function defaultDraft() {
  return {
    version: 2,
    currentStep: 'welcome',
    businessAreas: [],
    selectedToolIds: [],
    hardwareProfileId: null,
    ownerProfile: { displayName: '', goals: '' },
    decisionNotes: {}
  };
}
var state = {
  view: 'welcome',
  viewSeq: 0,
  draft: defaultDraft(),
  hadLocalDraft: false,
  serverProgress: null,
  loading: false,
  authError: false,
  data: {
    security: null,
    hardware: null,
    providers: null,
    decisions: null,
    toolsAll: null,
    toolsFiltered: null,
    browserTools: null,
    plan: null
  },
  filters: { category: '', status: '', search: '' },
  toolDetail: null,
  pendingToolId: null
};

function normalizeDraft(raw) {
  var draft = defaultDraft();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return draft;
  if (typeof raw.currentStep === 'string' && VIEW_IDS.indexOf(raw.currentStep) >= 0) draft.currentStep = raw.currentStep;
  if (Array.isArray(raw.businessAreas)) {
    draft.businessAreas = raw.businessAreas.filter(function (a) { return typeof a === 'string' && AREA_IDS.indexOf(a) >= 0; });
  }
  if (Array.isArray(raw.selectedToolIds)) {
    draft.selectedToolIds = raw.selectedToolIds.filter(function (t) { return typeof t === 'string' && t.length <= 64; }).slice(0, 100);
  }
  if (typeof raw.hardwareProfileId === 'string' && PROFILE_LABELS[raw.hardwareProfileId]) draft.hardwareProfileId = raw.hardwareProfileId;
  if (raw.ownerProfile && typeof raw.ownerProfile === 'object') {
    if (typeof raw.ownerProfile.displayName === 'string') draft.ownerProfile.displayName = raw.ownerProfile.displayName;
    if (typeof raw.ownerProfile.goals === 'string') draft.ownerProfile.goals = raw.ownerProfile.goals;
  }
  if (raw.decisionNotes && typeof raw.decisionNotes === 'object') {
    DECISION_IDS.forEach(function (id) {
      if (typeof raw.decisionNotes[id] === 'string') draft.decisionNotes[id] = raw.decisionNotes[id];
    });
  }
  return draft;
}
function loadLocalDraft() {
  try {
    var raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    var parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      state.draft = normalizeDraft(parsed);
      state.hadLocalDraft = true;
    }
  } catch (err) { /* storage unavailable: continue with in-memory draft */ }
}
function mirrorDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(state.draft));
  } catch (err) { /* storage unavailable: draft stays in memory only */ }
}
function workspaceId() {
  try { return localStorage.getItem(WORKSPACE_KEY) || null; } catch (err) { return null; }
}
function draftHasContent() {
  var d = state.draft;
  return d.businessAreas.length > 0 || d.selectedToolIds.length > 0 || !!d.hardwareProfileId ||
    (d.ownerProfile.displayName || d.ownerProfile.goals) ||
    Object.keys(d.decisionNotes).some(function (k) { return !!d.decisionNotes[k]; }) ||
    d.currentStep !== 'welcome';
}

/* ---------------- API ---------------- */
function api(path, options) {
  var opts = options || {};
  var headers = {};
  var ws = workspaceId();
  if (ws && path.indexOf('/api/auth') !== 0) headers['X-Workspace-Id'] = ws;
  var init = { method: opts.method || 'GET', credentials: 'include', headers: headers };
  if (opts.body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }
  return fetch(path, init).then(function (res) {
    return res.json().catch(function () { return {}; }).then(function (body) {
      if (!res.ok) {
        var code = body && typeof body.error === 'string' ? body.error : ('HTTP ' + res.status);
        var err = new Error(code);
        err.status = res.status;
        err.code = code;
        throw err;
      }
      return body;
    });
  });
}
function isAuthError(err) {
  return !!err && (err.status === 401 || err.code === 'WORKSPACE_ID_REQUIRED' || err.code === 'NOT_AUTHENTICATED');
}
function errorMessage(err) {
  if (!err) return 'Unbekannter Fehler.';
  if (err.code) return String(err.code);
  return String(err.message || err);
}

/* ---------------- Chrome (header / progress / nav) ---------------- */
function setLoading(isLoading) {
  state.loading = isLoading;
  var panel = $('loading-panel');
  if (panel) panel.hidden = !isLoading;
  var buttons = document.querySelectorAll('.step-btn');
  buttons.forEach(function (b) { b.disabled = isLoading; });
}
function setSaveStatus(text, kind) {
  var el = $('save-status');
  if (!el) return;
  el.textContent = text || '';
  if (kind) el.setAttribute('data-kind', kind); else el.removeAttribute('data-kind');
}
function updateStopChip(stopActive) {
  var chip = $('stop-chip');
  if (!chip) return;
  if (stopActive === true) { chip.textContent = 'STOP: AKTIV'; chip.setAttribute('data-stop', 'active'); }
  else if (stopActive === false) { chip.textContent = 'STOP: NICHT AKTIV'; chip.setAttribute('data-stop', 'clear'); }
  else { chip.textContent = 'STOP: UNBEKANNT'; chip.setAttribute('data-stop', 'unknown'); }
}
function progressPercent() {
  var idx = VIEW_IDS.indexOf(state.draft.currentStep);
  if (idx < 0) idx = 0;
  var stepPart = (idx / (VIEW_IDS.length - 1)) * 0.5;
  var fields = 0;
  if (state.draft.businessAreas.length > 0) fields++;
  if (state.draft.hardwareProfileId) fields++;
  if (state.draft.ownerProfile.displayName || state.draft.ownerProfile.goals) fields++;
  if (state.draft.selectedToolIds.length > 0) fields++;
  return Math.round((stepPart + (fields / 4) * 0.5) * 100);
}
function updateChrome() {
  var ws = workspaceId();
  var wsEl = $('workspace-label');
  if (wsEl) wsEl.textContent = ws ? ('Workspace: ' + ws) : 'Workspace: unbekannt (bitte im Owner Cockpit wählen)';
  var pct = progressPercent();
  var fill = $('progress-fill');
  if (fill) { fill.style.width = pct + '%'; fill.setAttribute('aria-valuenow', String(pct)); }
  var label = $('progress-label');
  if (label) label.textContent = 'Konfigurationsentwurf — keine Freigabe/Aktivierung (' + pct + ' % Entwurf, Schritt ' + viewLabel(state.draft.currentStep) + ')';
  document.querySelectorAll('.step-btn').forEach(function (btn) {
    var active = btn.getAttribute('data-target-view') === state.view;
    if (active) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current');
  });
}
function showAuthPanel() {
  state.authError = true;
  var p = $('auth-panel'); if (p) p.hidden = false;
  var e = $('error-panel'); if (e) e.hidden = true;
  var root = $('view-root'); if (root) root.innerHTML = '';
}
function showGlobalError(err) {
  var p = $('error-panel'); if (p) p.hidden = false;
  var t = $('error-text'); if (t) t.textContent = errorMessage(err);
}

/* ---------------- Copy helper ---------------- */
function copyText(text, btn) {
  function done() {
    if (!btn) return;
    var old = btn.textContent;
    btn.textContent = 'Kopiert';
    setTimeout(function () { btn.textContent = old; }, 1600);
  }
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'absolute';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (err) { /* clipboard unavailable */ }
    document.body.removeChild(ta);
    done();
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else {
    fallback();
  }
}

/* ---------------- Data loaders (cached) ---------------- */
function ensureSecurity(force) {
  if (state.data.security && !force) return Promise.resolve(state.data.security);
  return api('/api/smart-setup/security').then(function (data) {
    state.data.security = data;
    updateStopChip(data && typeof data.stopActive === 'boolean' ? data.stopActive : null);
    return data;
  });
}
function ensureHardware(force) {
  if (state.data.hardware && !force) return Promise.resolve(state.data.hardware);
  return api('/api/smart-setup/hardware').then(function (data) {
    state.data.hardware = data;
    return data;
  });
}
function ensureProviders(force) {
  if (state.data.providers && !force) return Promise.resolve(state.data.providers);
  return api('/api/smart-setup/providers').then(function (data) {
    state.data.providers = data;
    return data;
  });
}
function ensureDecisions(force) {
  if (state.data.decisions && !force) return Promise.resolve(state.data.decisions);
  return api('/api/smart-setup/owner-decisions').then(function (data) {
    state.data.decisions = data;
    return data;
  });
}
function ensureToolsAll(force) {
  if (state.data.toolsAll && !force) return Promise.resolve(state.data.toolsAll);
  return api('/api/smart-setup/tools').then(function (data) {
    state.data.toolsAll = data;
    if (data && typeof data.stopActive === 'boolean') updateStopChip(data.stopActive);
    return data;
  });
}
function buildToolsQuery() {
  var params = new URLSearchParams();
  if (state.filters.category) params.set('category', state.filters.category);
  if (state.filters.status) params.set('status', state.filters.status);
  if (state.filters.search.trim()) params.set('search', state.filters.search.trim());
  var qs = params.toString();
  return '/api/smart-setup/tools' + (qs ? '?' + qs : '');
}
function fetchFilteredTools() {
  return api(buildToolsQuery()).then(function (data) {
    state.data.toolsFiltered = data;
    if (data && typeof data.stopActive === 'boolean') updateStopChip(data.stopActive);
    return data;
  });
}

/* ---------------- Save (PUT /progress, allowlist body only) ---------------- */
function validateDraftForSave() {
  var d = state.draft;
  if (VIEW_IDS.indexOf(d.currentStep) < 0) return 'Ungueltiger Schritt.';
  if ((d.ownerProfile.displayName || '').length > LIMITS.displayName) return 'Anzeigename zu lang (max. ' + LIMITS.displayName + ' Zeichen).';
  if ((d.ownerProfile.goals || '').length > LIMITS.goals) return 'Ziele zu lang (max. ' + LIMITS.goals + ' Zeichen).';
  var noteKeys = Object.keys(d.decisionNotes);
  for (var i = 0; i < noteKeys.length; i++) {
    if (DECISION_IDS.indexOf(noteKeys[i]) < 0) return 'Unbekannte Entscheidungs-Notiz: ' + noteKeys[i];
    if (String(d.decisionNotes[noteKeys[i]]).length > LIMITS.decisionNote) return 'Vormerkung ' + noteKeys[i] + ' zu lang (max. ' + LIMITS.decisionNote + ' Zeichen).';
  }
  return null;
}
function saveProgress() {
  var validationError = validateDraftForSave();
  if (validationError) {
    setSaveStatus('Nicht gespeichert: ' + validationError, 'err');
    return Promise.resolve(false);
  }
  var d = state.draft;
  var body = {
    version: 2,
    currentStep: d.currentStep,
    businessAreas: d.businessAreas.slice(),
    selectedToolIds: d.selectedToolIds.slice(),
    ownerProfile: { displayName: d.ownerProfile.displayName || '', goals: d.ownerProfile.goals || '' },
    decisionNotes: {}
  };
  DECISION_IDS.forEach(function (id) {
    if (typeof d.decisionNotes[id] === 'string' && d.decisionNotes[id]) body.decisionNotes[id] = d.decisionNotes[id];
  });
  if (d.hardwareProfileId) body.hardwareProfileId = d.hardwareProfileId;
  setSaveStatus('Speichere Entwurf …', '');
  return api('/api/smart-setup/progress', { method: 'PUT', body: body }).then(function (data) {
    state.serverProgress = data && data.progress ? data.progress : body;
    mirrorDraft();
    var when = state.serverProgress && state.serverProgress.savedAt ? ' um ' + state.serverProgress.savedAt : '';
    setSaveStatus('Entwurf gespeichert' + when + '. Keine Freigabe/Aktivierung.', 'ok');
    updateChrome();
    return true;
  }).catch(function (err) {
    if (isAuthError(err)) { showAuthPanel(); }
    setSaveStatus('Speichern fehlgeschlagen (' + errorMessage(err) + '). Der lokale Entwurf bleibt erhalten; es wurde kein Erfolg behauptet.', 'err');
    return false;
  });
}

/* ---------------- Shared view fragments ---------------- */
function viewHead(title, intro) {
  return '<div class="view-head"><h1>' + esc(title) + '</h1><p>' + esc(intro) + '</p></div>';
}
function viewErrorHtml(err) {
  return '<div class="panel error-panel" data-testid="view-error"><h2>Ansicht konnte nicht geladen werden</h2>' +
    '<p class="error-text">' + esc(errorMessage(err)) + '</p>' +
    '<p><button type="button" class="btn" data-action="retry-view" data-testid="view-retry">Erneut versuchen</button></p></div>';
}
function probeText(tool) {
  var probe = tool && tool.probe ? tool.probe : null;
  if (!probe || probe.installed === null || probe.installed === undefined) return 'nicht geprüft';
  if (probe.installed === false) return 'nicht installiert';
  return 'installiert' + (probe.version ? ' (Version: ' + probe.version + ')' : ' (Version unbekannt)');
}
function toolCardHtml(tool) {
  var selected = state.draft.selectedToolIds.indexOf(tool.id) >= 0;
  var html = '<article class="card tool-card' + (selected ? ' is-selected' : '') + '" tabindex="0" role="button" data-action="tool-open" data-tool-id="' + esc(tool.id) + '" data-testid="tool-card" aria-label="Details zu ' + esc(tool.name) + '">' +
    '<div class="tool-card-head"><div><h3>' + esc(tool.name) + '</h3>' +
    '<div class="tool-meta">' + esc(categoryLabel(tool.category)) + ' &middot; ' + esc(tool.id) + '</div></div>' +
    statusPill(tool.status) + '</div>' +
    '<p class="tool-desc">' + esc(tool.description || '') + '</p>';
  if (tool.blocker) html += '<p class="tool-blocker">' + esc(tool.blocker) + '</p>';
  if (selected) html += '<p class="selected-flag">Ausgewahlt</p>';
  html += '</article>';
  return html;
}

/* ---------------- Views ---------------- */
function renderWelcome() {
  var d = state.draft;
  var hasDraft = !!state.serverProgress || state.hadLocalDraft || draftHasContent();
  var html = viewHead('Willkommen bei Smart Setup 2.0',
    'Gefuehrte Einrichtung als reiner Konfigurationsentwurf: System prüfen, Profil und Bereiche wählen, Tools ansehen und einen Plan abgeleitet anzeigen lassen. Es gibt keine Live-Aktionen, keine Aktivierung und keine Freigabe in dieser Phase.') +
    '<div class="panel"><h2>Weiter geht es so</h2>' +
    '<ol class="plain-list"><li>System &amp; Hardware ansehen und ein Hardwareprofil wählen.</li>' +
    '<li>Owner-Profil und Geschäftsbereiche festhalten.</li>' +
    '<li>Konten, Tools, Browser/MCP und Agenten-Vorschlaege ehrlich prüfen.</li>' +
    '<li>Im Setup Center alles in Ruhe prüfen und Vormerkungen sichern.</li></ol>' +
    '<p class="small muted">Du kannst jederzeit unterbrechen und später weitermachen. Der Entwurf wird lokal gespiegelt und erst mit „Fortschritt speichern“ workspace-bezogen gespeichert.</p>' +
    '<div class="btn-row">' +
    '<button type="button" class="btn btn-primary" data-action="continue" data-testid="welcome-continue">Weitersetzen</button>' +
    '<button type="button" class="btn" data-action="restart" data-testid="welcome-restart">Von vorn</button>' +
    '</div>' +
    '<p class="small muted">„Von vorn“ setzt nur den lokalen Entwurf zurueck. Ein bereits gespeicherter Stand bleibt unveraendert, bis du erneut speicherst.</p></div>';
  if (hasDraft) {
    html += '<div class="panel"><h2>Dein gespeicherter / lokaler Entwurf</h2><ul class="kv-list">' +
      '<li><span>Aktueller Schritt</span><span>' + esc(viewLabel(d.currentStep)) + '</span></li>' +
      '<li><span>Geschäftsbereiche</span><span>' + (d.businessAreas.length ? d.businessAreas.map(areaLabel).map(esc).join(', ') : 'keine gewählt') + '</span></li>' +
      '<li><span>Ausgewählte Tools</span><span>' + esc(String(d.selectedToolIds.length)) + '</span></li>' +
      '<li><span>Hardwareprofil</span><span>' + (d.hardwareProfileId ? esc(profileLabel(d.hardwareProfileId)) : 'kein Profil gewählt') + '</span></li>' +
      '<li><span>Owner-Anzeigename</span><span>' + (d.ownerProfile.displayName ? esc(d.ownerProfile.displayName) : 'nicht ausgefüllt') + '</span></li>';
    if (state.serverProgress && state.serverProgress.savedAt) {
      html += '<li><span>Zuletzt server-seitig gespeichert</span><span>' + esc(state.serverProgress.savedAt) + '</span></li>';
    } else {
      html += '<li><span>Server-Stand</span><span>noch kein gespeicherter Fortschritt</span></li>';
    }
    if (state.serverProgress && state.serverProgress.currentStep && state.serverProgress.currentStep !== d.currentStep) {
      html += '<li><span>Gespeicherter Schritt (Server)</span><span>' + esc(viewLabel(state.serverProgress.currentStep)) + '</span></li>';
    }
    html += '</ul></div>';
  }
  html += '<div class="panel"><h2>Hinweis</h2><p class="muted">Keine Live-Aktionen: Smart Setup startet keine Provider-Calls, installiert nichts und aktiviert keine Agenten. Statusangaben kommen aus den echten API-Antworten des Servers.</p></div>';
  return html;
}

function renderHardware(data) {
  var hw = (data && data.hardware) || {};
  var profiles = (data && data.profiles) || [];
  var recommendedId = data ? data.recommendedProfileId : null;
  var recommended = null;
  profiles.forEach(function (p) { if (p.id === recommendedId) recommended = p; });
  var html = viewHead('System & Hardware', 'Echte Werte des Servers, von dem diese Seite ausgeliefert wird. Wähle ein Hardwareprofil passend zu diesen Werten.') +
    '<div class="panel"><h2>Erkannte Hardware</h2><ul class="kv-list">' +
    '<li><span>Plattform</span><span>' + esc(hw.platform || 'unbekannt') + '</span></li>' +
    '<li><span>Architektur</span><span>' + esc(hw.arch || 'unbekannt') + '</span></li>' +
    '<li><span>CPU-Modell</span><span>' + esc(hw.cpuModel || 'unbekannt') + '</span></li>' +
    '<li><span>CPU-Kerne</span><span>' + esc(typeof hw.cpuCount === 'number' ? String(hw.cpuCount) : 'unbekannt') + '</span></li>' +
    '<li><span>RAM gesamt</span><span>' + esc(fmtMem(hw.totalMemMb)) + '</span></li>' +
    '<li><span>RAM frei</span><span>' + esc(fmtMem(hw.freeMemMb)) + '</span></li>' +
    '<li><span>Uptime</span><span>' + esc(fmtUptime(hw.uptimeSec)) + '</span></li>' +
    '<li><span>Node-Version</span><span>' + esc(hw.nodeVersion || 'unbekannt') + '</span></li>' +
    '</ul></div>';
  if (recommended) {
    html += '<div class="card recommended-card" data-testid="recommended-profile"><h3>Empfohlenes Profil: ' + esc(recommended.label) + '</h3><p>' + esc(recommended.description || '') + '</p>' +
      '<p class="small muted">Die Empfehlung kommt aus der Hardware-Erkennung (' + esc(recommendedId) + '). Du kannst unten ein anderes Profil wählen.</p></div>';
  } else if (recommendedId) {
    html += '<div class="card recommended-card" data-testid="recommended-profile"><h3>Empfohlenes Profil: ' + esc(profileLabel(recommendedId)) + '</h3></div>';
  }
  html += '<div class="panel"><h2>Hardwareprofil wählen</h2><div class="grid-cards">';
  profiles.forEach(function (p) {
    var checked = (state.draft.hardwareProfileId || recommendedId) === p.id ? ' checked' : '';
    html += '<label class="card profile-card"><input type="radio" name="hardwareProfile" value="' + esc(p.id) + '"' + checked + ' data-testid="profile-' + esc(p.id) + '"><strong>' + esc(p.label) + '</strong>' +
      (p.id === recommendedId ? ' <span class="badge">empfohlen</span>' : '') +
      '<p>' + esc(p.description || '') + '</p></label>';
  });
  html += '</div><p class="small muted">Deine Auswahl wird im Entwurf gespeichert (lokal sofort, server-seitig mit „Fortschritt speichern“).</p>' +
    '<div class="btn-row"><button type="button" class="btn btn-primary" data-action="save" data-testid="hardware-save">Fortschritt speichern</button></div></div>';
  return html;
}

function ownerFieldError(field, value) {
  var limit = LIMITS[field];
  if (value.length > limit) return 'Zu lang: ' + value.length + ' / ' + limit + ' Zeichen.';
  return '';
}
function renderOwner() {
  var d = state.draft;
  var dn = d.ownerProfile.displayName || '';
  var gl = d.ownerProfile.goals || '';
  return viewHead('Owner-Profil', 'Ein paar freiwillige Angaben zu dir und deinen Zielen. Beide Felder sind optional; gespeichert wird erst mit dem Speicher-Button.') +
    '<div class="panel form-narrow"><form id="owner-form" novalidate>' +
    '<div class="field"><label for="owner-display-name">Anzeigename</label>' +
    '<input type="text" id="owner-display-name" data-testid="owner-display-name" name="displayName" value="' + esc(dn) + '" autocomplete="name" aria-describedby="owner-display-name-count owner-display-name-error">' +
    '<p class="field-counter" id="owner-display-name-count">' + dn.length + ' / ' + LIMITS.displayName + '</p>' +
    '<p class="field-error" id="owner-display-name-error" role="alert">' + esc(ownerFieldError('displayName', dn)) + '</p></div>' +
    '<div class="field"><label for="owner-goals">Ziele (was möchtest du mit UGC OS erreichen?)</label>' +
    '<textarea id="owner-goals" data-testid="owner-goals" name="goals" aria-describedby="owner-goals-count owner-goals-error">' + esc(gl) + '</textarea>' +
    '<p class="field-counter" id="owner-goals-count">' + gl.length + ' / ' + LIMITS.goals + '</p>' +
    '<p class="field-error" id="owner-goals-error" role="alert">' + esc(ownerFieldError('goals', gl)) + '</p></div>' +
    '<p class="small muted">Es werden keine Zugangsdaten in diesem Profil gespeichert.</p>' +
    '<div class="btn-row"><button type="button" class="btn btn-primary" id="owner-save" data-testid="owner-save" data-action="save">Speichern</button></div>' +
    '</form></div>';
}

function areaCheckboxHtml(id) {
  var checked = state.draft.businessAreas.indexOf(id) >= 0 ? ' checked' : '';
  return '<label class="card area-card"><input type="checkbox" class="area-checkbox" data-area="' + esc(id) + '" value="' + esc(id) + '" data-testid="area-' + esc(id) + '"' + checked + '>' +
    '<strong>' + esc(areaLabel(id)) + '</strong><p>' + esc(AREA_DESCRIPTIONS[id]) + '</p></label>';
}
function renderBusinessAreas() {
  var html = viewHead('Geschäftsbereiche', 'Wähle die Bereiche, auf die sich deine Einrichtung konzentriert. Die Auswahl steuert die Vorschlaege in „Agenten & Skills“ und den Plan im Assistant.') +
    '<div class="grid-cards">';
  AREA_IDS.forEach(function (id) { html += areaCheckboxHtml(id); });
  html += '</div><div class="panel"><p class="muted">Aktuell gewählt: <strong>' +
    (state.draft.businessAreas.length ? state.draft.businessAreas.map(areaLabel).map(esc).join(', ') : 'noch keine Auswahl') +
    '</strong></p><div class="btn-row"><button type="button" class="btn btn-primary" data-action="save" data-testid="areas-save">Fortschritt speichern</button></div></div>';
  return html;
}

function renderProviders(data) {
  var providers = (data && data.providers) || [];
  var html = viewHead('Konten & APIs', 'Anbieteruebersicht aus dem bestehenden Provider-Katalog. Login und MFA erfolgen persoenlich im Provider-Portal; hier findet keine Anmeldung statt und es werden keine Zugangsdaten gespeichert.') +
    '<div class="panel"><p><strong>Hinweis:</strong> Login/MFA erfolgt persoenlich im Provider-Portal; hier keine Anmeldung. Status „Adapter vorhanden“ bedeutet nur, dass ein Live-Adapter im Katalog belegt ist &mdash; kein Verbindungsnachweis.</p></div>';
  if (!providers.length) {
    html += '<div class="empty-state" data-testid="providers-empty">Keine Provider in der aktuellen Antwort.</div>';
    return html;
  }
  var groups = {};
  var order = [];
  providers.forEach(function (p) {
    var cat = p.category || 'Sonstige';
    if (!groups[cat]) { groups[cat] = []; order.push(cat); }
    groups[cat].push(p);
  });
  order.forEach(function (cat) {
    html += '<h2 class="muted style-group-title">' + esc(cat) + '</h2>';
    groups[cat].forEach(function (p) {
      html += '<article class="card provider-card" data-testid="provider-card" data-provider-key="' + esc(p.key) + '">' +
        '<div class="provider-head"><div><h3>' + esc(p.name) + '</h3><div class="tool-meta">' + esc(p.key) + ' &middot; ' + esc(p.authType || '') + '</div></div>' +
        (p.liveAdapter ? '<span class="pill pill-ok">Adapter vorhanden</span>' : '<span class="pill pill-warn">nicht implementiert</span>') + '</div>';
      if (p.description) html += '<p class="tool-desc">' + esc(p.description) + '</p>';
      if (p.freeTier) html += '<p class="small"><strong>Free-Tier / Kostenhinweis:</strong> ' + esc(p.freeTier) + '</p>';
      var links = '';
      var portal = externalLink(p.portalUrl, 'Provider-Portal oeffnen');
      var docs = externalLink(p.docsUrl, 'Dokumentation oeffnen');
      if (portal || docs) links = '<div class="link-row">' + portal + docs + '</div>';
      html += links;
      if (p.oauth) {
        var idx = String(p.key).replace(/[^A-Za-z0-9_-]/g, '') + '-oauth';
        html += '<div class="oauth-block"><h4>OAuth-Vorbereitung (nur Anzeige, kein Start)</h4>' +
          '<p class="small muted">Redirect-Pfad: <code id="' + esc(idx) + '-redirect">' + esc(p.oauth.defaultRedirectPath || '') + '</code></p>' +
          '<p class="small muted">Scopes: ' + esc((p.oauth.scopes || []).join(', ') || 'keine angegeben') + ' &middot; PKCE: ' + (p.oauth.pkce ? 'ja' : 'nein') + '</p>' +
          '<p class="small muted">Authorize-URL (kopierbar):</p>' +
          '<div class="copy-row"><code id="' + esc(idx) + '-authorize">' + esc(p.oauth.authorizeUrl || '') + '</code>' +
          '<button type="button" class="btn btn-small" data-action="copy-from" data-copy-from="' + esc(idx) + '-authorize" data-testid="copy-oauth">URL kopieren</button></div>' +
          '<div class="copy-row"><code id="' + esc(idx) + '-redirect-copy">' + esc(p.oauth.defaultRedirectPath || '') + '</code>' +
          '<button type="button" class="btn btn-small" data-action="copy-from" data-copy-from="' + esc(idx) + '-redirect-copy">Redirect-Pfad kopieren</button></div>' +
          '</div>';
      }
      html += '</article>';
    });
  });
  return html;
}

function toolsResultsHtml(data) {
  var tools = (data && data.tools) || [];
  var total = data && data.counts ? data.counts.total : tools.length;
  var html = '<p class="muted" data-testid="tools-count">' + esc(String(total)) + ' Tool(s) gefunden</p>';
  if (!tools.length) {
    html += '<div class="empty-state" data-testid="tools-empty"><p><strong>Keine Tools für diese Filter</strong></p>' +
      '<p>Die Auswahl ergibt mit den aktuellen Filtern kein Ergebnis.</p>' +
      '<div class="btn-row btn-row-center"><button type="button" class="btn" data-action="reset-filters" data-testid="reset-filters">Filter zurücksetzen</button></div></div>';
    return html;
  }
  html += '<div class="tools-grid">';
  tools.forEach(function (t) { html += toolCardHtml(t); });
  html += '</div>';
  return html;
}
function categoryChipsHtml(toolsAll) {
  var seen = {};
  var cats = [];
  ((toolsAll && toolsAll.tools) || []).forEach(function (t) {
    if (t.category && !seen[t.category]) { seen[t.category] = true; cats.push(t.category); }
  });
  var html = '<button type="button" class="chip" data-action="filter-category" data-category="" aria-pressed="' + (state.filters.category === '' ? 'true' : 'false') + '" data-testid="chip-category-all">Alle</button>';
  cats.forEach(function (c) {
    html += '<button type="button" class="chip" data-action="filter-category" data-category="' + esc(c) + '" aria-pressed="' + (state.filters.category === c ? 'true' : 'false') + '" data-testid="chip-category-' + esc(c) + '">' + esc(categoryLabel(c)) + '</button>';
  });
  return html;
}
function renderToolsShell(toolsAll) {
  var statusOptions = '<option value="">Alle Status</option>';
  STATUSES.forEach(function (s) {
    statusOptions += '<option value="' + esc(s) + '"' + (state.filters.status === s ? ' selected' : '') + '>' + esc(STATUS_LABELS[s]) + ' (' + esc(s) + ')</option>';
  });
  return viewHead('Production & Tools Center', 'Ehrlicher Tool-Katalog mit echten Filtern (Server-seitig). Status werden aus den Katalog-Fakten und echten Probes abgeleitet &mdash; nie aus blossen Behauptungen.') +
    '<div class="panel"><div class="chip-row" id="tool-category-chips" data-testid="tool-category-chips">' + categoryChipsHtml(toolsAll) + '</div>' +
    '<div class="filter-bar">' +
    '<div class="field filter-search"><label for="tool-search">Suche</label><input type="search" id="tool-search" class="search-input" data-testid="tool-search" placeholder="Name, ID oder Beschreibung" value="' + esc(state.filters.search) + '"></div>' +
    '<div class="field filter-status"><label for="tool-status-filter">Status</label><select id="tool-status-filter" class="status-select" data-testid="tool-status-filter">' + statusOptions + '</select></div>' +
    '<button type="button" class="btn" data-action="reset-filters" data-testid="reset-filters-top">Filter zurücksetzen</button>' +
    '</div>' +
    '<div id="tools-results" data-testid="tools-results">' + toolsResultsHtml(state.data.toolsFiltered || toolsAll) + '</div>' +
    '</div>' +
    '<div id="tool-detail" data-testid="tool-detail"><div class="empty-state">Wähle ein Tool aus der Liste, um die Details zu sehen.</div></div>';
}
function factRow(term, valueHtml) {
  return '<div class="fact-row"><dt>' + esc(term) + '</dt><dd>' + valueHtml + '</dd></div>';
}
function toolDetailHtml(tool) {
  var selected = state.draft.selectedToolIds.indexOf(tool.id) >= 0;
  var areas = (tool.businessAreas || []).length ? tool.businessAreas.map(areaLabel).map(esc).join(', ') : 'keine';
  var hints = (tool.agentCapabilityHints || []).length
    ? tool.agentCapabilityHints.map(function (h) { return '<span class="hint-chip">' + esc(h) + '</span>'; }).join('')
    : 'keine';
  var links = '';
  var portal = externalLink(tool.portalUrl, 'Portal oeffnen');
  var docs = externalLink(tool.docsUrl, 'Dokumentation oeffnen');
  if (portal || docs) links = '<div class="link-row">' + portal + docs + '</div>';
  var html = '<article class="card tool-detail" data-testid="tool-detail-card" data-tool-id="' + esc(tool.id) + '">' +
    '<div class="tool-card-head"><div><h3>' + esc(tool.name) + ' <span class="tool-meta">(' + esc(tool.id) + ')</span></h3>' +
    '<div class="tool-meta">' + esc(categoryLabel(tool.category)) + '</div></div>' + statusPill(tool.status) + '</div>' +
    '<p class="tool-desc">' + esc(tool.description || '') + '</p>' +
    '<dl class="facts facts-spaced">' +
    factRow('Quellcode vorhanden', esc(boolText(tool.sourceInCanonical))) +
    factRow('Adapter vorhanden', esc(boolText(tool.adapterInCanonical))) +
    factRow('Backend committet', esc(boolText(tool.backendCommitted))) +
    factRow('Frontend vorhanden', esc(boolText(tool.frontendExisting))) +
    factRow('Onboarding vorhanden', esc(boolText(tool.onboardingExisting))) +
    factRow('Runtime-Art', esc(tool.runtimeKind || 'unbekannt')) +
    factRow('Probe', esc(probeText(tool))) +
    factRow('Probe-ID', tool.probeId ? esc(tool.probeId) : 'keine') +
    factRow('Free-Only-Status', esc(FREE_ONLY_LABELS[tool.freeOnly] || String(tool.freeOnly || 'unbekannt'))) +
    factRow('STOP-gated', tool.stopGated === true ? 'ja' : 'nein') +
    factRow('Geschäftsbereiche', areas) +
    factRow('Capability-Hinweise', hints) +
    factRow('Evidence', '<code id="evidence-' + esc(tool.id) + '">' + esc(tool.evidence || '') + '</code>') +
    (tool.blocker ? factRow('Blocker', '<span class="tool-blocker">' + esc(tool.blocker) + '</span>') : factRow('Blocker', 'keiner im Katalog angegeben')) +
    '</dl>' + links +
    '<div class="btn-row">' +
    '<button type="button" class="btn" data-action="tool-recheck" data-tool-id="' + esc(tool.id) + '" data-testid="tool-recheck">Status erneut prüfen</button>' +
    '<button type="button" class="btn btn-primary" data-action="tool-toggle" data-tool-id="' + esc(tool.id) + '" data-testid="tool-toggle">' + (selected ? 'Aus Auswahl entfernen' : 'Auswahl uebernehmen') + '</button>' +
    '<button type="button" class="btn" data-action="copy-from" data-copy-from="evidence-' + esc(tool.id) + '" data-testid="tool-copy-evidence">Evidence-Pfad kopieren</button>' +
    '</div>' +
    '<div class="btn-row">' +
    '<button type="button" class="btn" disabled title="Smoke-Test ausfuehren — in dieser Entwicklungsphase nicht implementiert" data-testid="tool-smoke">Smoke-Test ausfuehren</button>' +
    '<button type="button" class="btn" disabled title="Aktivieren — nicht verfuegbar. Smart Setup aktiviert nichts." data-testid="tool-activate">Aktivieren</button>' +
    '</div>' +
    '<p class="small muted">Smoke-Test und Aktivieren sind in dieser Entwicklungsphase nicht implementiert bzw. nicht verfuegbar. Die Buttons sind daher deaktiviert.</p>' +
    '</article>';
  return html;
}
function updateToolsResults() {
  var box = $('tools-results');
  if (box) box.innerHTML = toolsResultsHtml(state.data.toolsFiltered);
}
function openToolDetail(toolId) {
  var box = $('tool-detail');
  if (box) box.innerHTML = '<div class="empty-state">Lade Details zu ' + esc(toolId) + ' &hellip;</div>';
  return api('/api/smart-setup/tools/' + encodeURIComponent(toolId)).then(function (tool) {
    state.toolDetail = tool;
    if (box) box.innerHTML = toolDetailHtml(tool);
    return tool;
  }).catch(function (err) {
    if (isAuthError(err)) { showAuthPanel(); return null; }
    if (box) box.innerHTML = '<div class="panel error-panel"><p class="error-text">Details konnten nicht geladen werden: ' + esc(errorMessage(err)) + '</p>' +
      '<p><button type="button" class="btn" data-action="tool-open" data-tool-id="' + esc(toolId) + '">Erneut versuchen</button></p></div>';
    return null;
  });
}

function renderBrowserMcp(data) {
  var tools = (data && data.tools) || [];
  var html = viewHead('Browser & MCP', 'Tools der Kategorie „Browser & MCP“, direkt aus dem Tool-Katalog gefiltert. Die bestehende Browser-Gateway-Implementierung wird wiederverwendet &mdash; Smart Setup führt keine eigene Browser-Automation aus.') +
    '<div class="panel"><p>Browser-Sessions, Tabs und Steuerung laufen über den bestehenden <strong>Agent Browser</strong> im Owner Cockpit (STOP-gated).</p>' +
    '<p><a class="btn" href="/" data-testid="open-agent-browser">Agent Browser im Owner Cockpit oeffnen</a></p></div>';
  if (!tools.length) {
    html += '<div class="empty-state" data-testid="browser-empty">Keine Tools in der Kategorie Browser &amp; MCP.</div>';
    return html;
  }
  html += '<div class="tools-grid" data-testid="browser-tools">';
  tools.forEach(function (t) { html += toolCardHtml(t); });
  html += '</div><p class="small muted">Klick auf ein Tool oeffnet die Detailansicht im Production &amp; Tools Center.</p>';
  return html;
}

function renderAgentsSkills(toolsAll) {
  var tools = (toolsAll && toolsAll.tools) || [];
  var areas = state.draft.businessAreas.slice();
  var selectedTools = tools.filter(function (t) { return state.draft.selectedToolIds.indexOf(t.id) >= 0; });
  var html = viewHead('Agenten & Skills', 'Vorschlaege für moegliche Agenten-Faehigkeiten, abgeleitet aus deinen gewaehlten Geschaeftsbereichen und dem Tool-Katalog. Dies sind Vorschlaege &mdash; keine Aktivierung.') +
    '<div class="panel"><p><strong>Vorschlag vs. Aktivierung:</strong> Smart Setup aktiviert keine Agenten. Eine Aktivierung erfolgt ausschliesslich im bestehenden Setup Center nach Prüfung.</p>' +
    '<div class="btn-row"><button type="button" class="btn" disabled title="Aktivierung erfolgt im bestehenden Setup Center nach Prüfung" data-testid="agents-activate">Agenten aktivieren</button>' +
    '<a class="btn" href="/" data-testid="agents-setup-center-link">Zum bestehenden Setup Center</a></div>' +
    '<p class="small muted">Hinweis: OpenCode-Dev-Agenten (Entwicklungswerkzeug) sind nicht mit den UGC-Runtime-Agenten des Produkts identisch und werden hier nicht aktiviert.</p></div>';
  if (!areas.length && !selectedTools.length) {
    html += '<div class="empty-state" data-testid="agents-empty"><p><strong>Keine Grundlage für Vorschlaege</strong></p>' +
      '<p>Wähle zuerst Geschäftsbereiche oder Tools aus, damit Faehigkeiten abgeleitet werden können.</p>' +
      '<div class="btn-row btn-row-center"><button type="button" class="btn btn-primary" data-action="nav" data-target-view="business-areas">Geschäftsbereiche wählen</button></div></div>';
    return html;
  }
  function groupFor(label, groupTools) {
    var hintMap = {};
    var hintOrder = [];
    groupTools.forEach(function (t) {
      (t.agentCapabilityHints || []).forEach(function (h) {
        if (!hintMap[h]) { hintMap[h] = []; hintOrder.push(h); }
        if (hintMap[h].indexOf(t.name) < 0) hintMap[h].push(t.name);
      });
    });
    var g = '<div class="panel"><h2>' + esc(label) + '</h2>';
    if (!groupTools.length) return g + '<p class="muted">Keine passenden Tools im Katalog.</p></div>';
    if (!hintOrder.length) return g + '<p class="muted">Keine Capability-Hinweise in den passenden Tools.</p></div>';
    g += '<ul class="plain-list">';
    hintOrder.forEach(function (h) {
      g += '<li><span class="hint-chip">' + esc(h) + '</span> <span class="small muted">aus:</span> ' + hintMap[h].map(esc).join(', ') + '</li>';
    });
    g += '</ul><p class="small muted">Daraus könnte später ein Agent mit diesen Faehigkeiten konfiguriert werden. Aktivierung nur im Setup Center nach Prüfung.</p></div>';
    return g;
  }
  areas.forEach(function (area) {
    var matched = tools.filter(function (t) { return (t.businessAreas || []).indexOf(area) >= 0; });
    html += groupFor('Bereich: ' + areaLabel(area), matched);
  });
  var direct = selectedTools.filter(function (t) {
    return !(t.businessAreas || []).some(function (a) { return areas.indexOf(a) >= 0; });
  });
  if (direct.length) html += groupFor('Direkt aus deiner Tool-Auswahl', direct);
  return html;
}

function renderSecurity(security, toolsAll) {
  var stop = security ? security.stopActive : null;
  var stopText = stop === true ? 'STOP ist AKTIV' : (stop === false ? 'STOP ist NICHT aktiv' : 'STOP-Status UNBEKANNT');
  var byStatus = (toolsAll && toolsAll.counts && toolsAll.counts.byStatus) || {};
  var html = viewHead('Sicherheitsprüfung', 'Sicherheitsstatus aus der API und das ehrliche Statusmodell des Tool-Katalogs. Unbekannt bleibt unbekannt &mdash; es wird nichts beschönigt.') +
    '<div class="panel"><h2>STOP-Status</h2><p><span class="stop-chip" data-stop="' + (stop === true ? 'active' : (stop === false ? 'clear' : 'unknown')) + '">' + esc(stopText) + '</span></p>' +
    '<p class="muted">Der STOP-/Kill-Switch wird vom Server geprüft. Bei „UNBEKANNT“ konnte kein verlaesslicher Wert gelesen werden &mdash; dann gelten Side-Effects als gesperrt.</p></div>' +
    '<div class="panel"><h2>Free-Only</h2><p>' + esc((security && security.freeOnlyNote) || 'Unbekannte Kosten blockieren (OD-005).') + '</p>' +
    '<p class="muted">Tools mit unbekannten oder möglichen Kosten werden als <strong>FREE_ONLY_BLOCKED</strong> gefuehrt statt aktiviert.</p></div>' +
    '<div class="panel"><h2>Statusmodell (12 Status)</h2><ul class="kv-list" data-testid="status-model">';
  STATUSES.forEach(function (s) {
    var count = toolsAll ? String(byStatus[s] || 0) : '—';
    html += '<li><span>' + statusPill(s) + '<br><span class="small">' + esc(STATUS_LABELS[s]) + '</span></span><span class="small muted">' + esc(count) + ' Tool(s)</span></li>';
  });
  html += '</ul><p class="small muted">Verifizierte Status (VERIFIED_SMOKE, VERIFIED_RUNTIME, PRODUCTION_APPROVED) entstehen nur aus echten Nachweisen &mdash; nie aus blosser Katalog-Ableitung.</p></div>' +
    '<div class="panel"><h2>Workspace-Isolation &amp; Geheimnisse</h2>' +
    '<p class="muted">Alle Daten werden nur mit deinem Workspace geladen (Workspace-Kopfzeile plus Sitzungs-Cookie). Ein fehlender oder fremder Workspace liefert keine Daten. In diesem Setup werden keine Secrets gespeichert &mdash; der lokale Entwurf enthält nur deine Auswahl und Notizen, niemals Zugangsdaten.</p></div>';
  return html;
}

function decisionCardHtml(decision) {
  var note = state.draft.decisionNotes[decision.id] || '';
  function listOrDash(items) {
    if (!items || !items.length) return 'keine';
    return '<ul class="plain-list">' + items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
  }
  return '<article class="card decision-card" data-testid="decision-card" data-decision-id="' + esc(decision.id) + '">' +
    '<div class="tool-card-head"><h3>' + esc(decision.id) + ' &middot; ' + esc(decision.title) + '</h3>' +
    '<span class="pill pill-warn">' + esc(decision.status || 'OPEN') + '</span></div>' +
    '<dl>' +
    '<dt>Problem</dt><dd>' + esc(decision.problem || '') + '</dd>' +
    '<dt>Evidenz</dt><dd class="small muted">' + esc(decision.evidence || '') + '</dd>' +
    '<dt>Empfehlung</dt><dd>' + esc(decision.recommended || '') + '</dd>' +
    '<dt>Alternativen</dt><dd>' + listOrDash(decision.alternatives) + '</dd>' +
    '<dt>Abhängigkeiten</dt><dd>' + listOrDash(decision.dependencies) + '</dd>' +
    '<dt>Auswirkungen</dt><dd>' + listOrDash(decision.impacts) + '</dd>' +
    '</dl>' +
    '<div class="field"><label for="decision-note-' + esc(decision.id) + '">Deine Vormerkung (optional)</label>' +
    '<textarea id="decision-note-' + esc(decision.id) + '" class="decision-note" data-decision-id="' + esc(decision.id) + '" data-testid="decision-note-' + esc(decision.id) + '" aria-describedby="decision-note-' + esc(decision.id) + '-count decision-note-' + esc(decision.id) + '-error">' + esc(note) + '</textarea>' +
    '<p class="field-counter" id="decision-note-' + esc(decision.id) + '-count">' + note.length + ' / ' + LIMITS.decisionNote + '</p>' +
    '<p class="field-error" id="decision-note-' + esc(decision.id) + '-error" role="alert"></p>' +
    '<p class="small muted">Nur Vormerkung — keine operative Freigabe. Eine Notiz löst keine Freigabe und keine Ausführung aus.</p></div></article>';
}
function renderSetupCenter(parts) {
  var hw = parts.hardware && parts.hardware.hardware ? parts.hardware.hardware : {};
  var profiles = (parts.hardware && parts.hardware.profiles) || [];
  var profileName = state.draft.hardwareProfileId ? profileLabel(state.draft.hardwareProfileId) : 'kein Profil gewählt';
  profiles.forEach(function (p) { if (p.id === state.draft.hardwareProfileId) profileName = p.label; });
  var providers = (parts.providers && parts.providers.providers) || [];
  var withAdapter = providers.filter(function (p) { return p.liveAdapter === true; }).length;
  var toolsAll = parts.toolsAll || {};
  var counts = toolsAll.counts || {};
  var byStatus = counts.byStatus || {};
  var blockedTools = (toolsAll.tools || []).filter(function (t) { return BLOCKED_STATUSES.indexOf(t.status) >= 0; });
  var security = parts.security || {};
  var stopText = security.stopActive === true ? 'STOP AKTIV' : (security.stopActive === false ? 'STOP NICHT AKTIV' : 'STOP UNBEKANNT');
  var decisions = (parts.decisions && parts.decisions.decisions) || [];

  var html = viewHead('Permanentes Setup Center', 'Dauerhafte Uebersicht deines Entwurfs aus allen Bereichen. Hier kannst du alles in Ruhe prüfen, Vormerkungen zu Owner-Entscheidungen schreiben und den Entwurf speichern.') +
    '<div class="summary-grid">' +
    '<div class="card"><h3>Systemprofil</h3><ul class="kv-list">' +
    '<li><span>Plattform / Architektur</span><span>' + esc((hw.platform || 'unbekannt') + ' / ' + (hw.arch || 'unbekannt')) + '</span></li>' +
    '<li><span>CPU</span><span>' + esc(((hw.cpuModel || 'unbekannt') + ' (' + (typeof hw.cpuCount === 'number' ? hw.cpuCount : '?') + ' Kerne)')) + '</span></li>' +
    '<li><span>RAM gesamt</span><span>' + esc(fmtMem(hw.totalMemMb)) + '</span></li>' +
    '<li><span>Empfohlenes Profil</span><span>' + esc(parts.hardware ? profileLabel(parts.hardware.recommendedProfileId) : 'unbekannt') + '</span></li></ul></div>' +
    '<div class="card"><h3>Gewähltes Hardwareprofil</h3><p><strong>' + esc(profileName) + '</strong></p>' +
    '<p class="small muted">Ändern im Schritt „System &amp; Hardware“.</p></div>' +
    '<div class="card"><h3>Geschäftsbereiche</h3><p><strong>' + esc(String(state.draft.businessAreas.length)) + '</strong> Bereich(e) gewählt</p>' +
    '<p>' + (state.draft.businessAreas.length ? state.draft.businessAreas.map(areaLabel).map(esc).join(', ') : 'noch keine Auswahl') + '</p></div>' +
    '<div class="card"><h3>Konten &amp; APIs</h3><p><strong>' + esc(String(providers.length)) + '</strong> Provider im Katalog</p>' +
    '<p>' + esc(String(withAdapter)) + ' mit Live-Adapter belegt, ' + esc(String(providers.length - withAdapter)) + ' ohne Live-Adapter (nicht implementiert).</p></div>' +
    '<div class="card"><h3>Tools</h3><p><strong>' + esc(String(state.draft.selectedToolIds.length)) + '</strong> Tool(s) ausgewählt &middot; ' + esc(String(counts.total || 0)) + ' Tools im Katalog</p>' +
    '<ul class="kv-list">' + STATUSES.map(function (s) {
        return '<li><span>' + esc(STATUS_LABELS[s]) + ' (' + esc(s) + ')</span><span>' + esc(String(byStatus[s] || 0)) + '</span></li>';
      }).join('') + '</ul></div>' +
    '<div class="card"><h3>Sicherheitsstatus</h3><p><strong>' + esc(stopText) + '</strong></p>' +
    '<p class="small muted">' + esc(security.freeOnlyNote || 'Unbekannte Kosten blockieren (OD-005).') + '</p>' +
    '<p class="small muted">Keine Secrets in diesem Setup. Details im Schritt „Sicherheitsprüfung“.</p></div>' +
    '</div>' +
    '<div class="panel"><h2>Externe Blocker</h2>';
  if (!blockedTools.length) {
    html += '<p class="muted">Keine blockierten Tools in der aktuellen Katalog-Antwort (FREE_ONLY_BLOCKED / EXTERNAL_BLOCKED / STOP_BLOCKED).</p>';
  } else {
    html += '<ul class="kv-list" data-testid="blocked-tools">' + blockedTools.map(function (t) {
      return '<li><span>' + esc(t.name) + ' <span class="small muted">(' + esc(t.id) + ')</span></span>' + statusPill(t.status) + '</li>';
    }).join('') + '</ul>';
  }
  html += '</div>' +
    '<div class="panel"><h2>Owner-Entscheidungen (Inbox)</h2>' +
    '<p class="muted">Offene Entscheidungen O1 bis O9. Deine Notizen sind reine Vormerkungen und lösen nichts aus.</p>';
  if (!decisions.length) {
    html += '<div class="empty-state">Keine Entscheidungen in der aktuellen Antwort.</div>';
  } else {
    decisions.forEach(function (d) { html += decisionCardHtml(d); });
  }
  html += '<div class="btn-row"><button type="button" class="btn btn-primary" id="center-save" data-testid="center-save" data-action="save">Entwurf speichern</button></div></div>' +
    '<div class="panel"><h2>Einrichtungsverlauf</h2>';
  if (state.serverProgress && (state.serverProgress.savedAt || state.serverProgress.currentStep)) {
    html += '<ul class="kv-list">' +
      (state.serverProgress.savedAt ? '<li><span>Zuletzt gespeichert</span><span>' + esc(state.serverProgress.savedAt) + '</span></li>' : '') +
      (state.serverProgress.currentStep ? '<li><span>Gespeicherter Schritt</span><span>' + esc(viewLabel(state.serverProgress.currentStep)) + ' (' + esc(state.serverProgress.currentStep) + ')</span></li>' : '') +
      '</ul><p class="small muted">Nur echte gespeicherte Werte aus dem Server-Fortschritt &mdash; keine erfundenen Ereignisse.</p>';
  } else {
    html += '<p class="muted">Noch kein server-seitig gespeicherter Fortschritt. Speichere deinen Entwurf, dann erscheint hier der echte Speicherzeitpunkt.</p>';
  }
  html += '</div>';
  return html;
}

function renderAssistant(hardwareData) {
  var profiles = (hardwareData && hardwareData.profiles) || [];
  var recommendedId = hardwareData ? hardwareData.recommendedProfileId : null;
  var currentProfile = state.draft.hardwareProfileId || recommendedId || '';
  var options = '';
  profiles.forEach(function (p) {
    options += '<option value="' + esc(p.id) + '"' + (p.id === currentProfile ? ' selected' : '') + '>' + esc(p.label) + (p.id === recommendedId ? ' (empfohlen)' : '') + '</option>';
  });
  var html = viewHead('Intelligent Setup Assistant', 'Leitet aus Hardwareprofil, Geschaeftsbereichen und Tool-Auswahl einen Phasenplan ab. Der Plan ist eine Anzeige &mdash; er installiert oder aktiviert nichts.') +
    '<div class="panel form-narrow">' +
    '<div class="field"><label for="assistant-hardware">Hardwareprofil</label><select id="assistant-hardware" data-testid="assistant-hardware">' + options + '</select>' +
    '<p class="small muted">Standard ist die Empfehlung der Hardware-Erkennung.</p></div>' +
    '<div class="field"><label>Geschäftsbereiche (aus deinem Entwurf)</label><div class="grid-cards grid-cards-spaced">';
  AREA_IDS.forEach(function (id) { html += areaCheckboxHtml(id); });
  html += '</div><p class="small muted">Ausgewählte Tools: ' + esc(String(state.draft.selectedToolIds.length)) + ' (Auswahl im Production &amp; Tools Center).</p></div>' +
    '<div class="btn-row"><button type="button" class="btn btn-primary" id="show-plan" data-testid="show-plan" data-action="show-plan">Plan anzeigen</button></div></div>' +
    '<div id="assistant-plan" data-testid="assistant-plan">';
  if (state.data.plan) html += planHtml(state.data.plan);
  else html += '<div class="empty-state">Noch kein Plan geladen. Wähle die Grundlagen und klicke auf „Plan anzeigen“.</div>';
  html += '</div>';
  return html;
}
function planHtml(plan) {
  var phases = plan.phases || [];
  var html = '<div class="panel"><h2>Dein abgeleiteter Plan</h2>' +
    '<p class="muted">Hardwareprofil: <strong>' + esc(profileLabel(plan.hardwareProfileId)) + '</strong> &middot; Bereiche: ' +
    ((plan.businessAreas || []).length ? plan.businessAreas.map(areaLabel).map(esc).join(', ') : 'keine') + '</p>' +
    '<p class="small"><strong>Hinweis aus der API:</strong> ' + esc(plan.note || 'Keine Installation/Aktivierung in dieser Phase') + '</p>';
  if (plan.ignored && plan.ignored.length) {
    html += '<p class="small muted">Von der API ignorierte Werte: ' + plan.ignored.map(esc).join(', ') + '</p>';
  }
  if (!phases.length) {
    html += '<div class="empty-state">Die API hat keine Phasen zurückgegeben.</div></div>';
    return html;
  }
  html += '<ol class="phase-list" data-testid="plan-phases">';
  phases.forEach(function (phase) {
    var deps = (phase.dependsOn || []).length
      ? phase.dependsOn.map(function (d) { return '<span class="badge badge-dep">abhängig von ' + esc(d) + '</span>'; }).join('')
      : '<span class="badge">keine Abhaengigkeit</span>';
    var matched = (phase.matchedTools || []).length
      ? phase.matchedTools.map(function (t) { return '<span class="hint-chip">' + esc(t.name) + '</span>'; }).join('')
      : '<span class="small muted">keine passenden Tools</span>';
    html += '<li class="card phase-item" data-testid="plan-phase" data-phase-id="' + esc(phase.id) + '">' +
      '<h3>' + esc(phase.id) + ' &middot; ' + esc(phase.title) + '</h3>' +
      '<p>' + deps + '</p>' +
      '<p class="tool-desc">' + esc(phase.description || '') + '</p>' +
      '<p class="small"><strong>Gate:</strong> ' + esc(phase.gate || '') + '</p>' +
      '<p class="small"><strong>Passende Tools:</strong> ' + matched + '</p></li>';
  });
  html += '</ol></div>';
  return html;
}
function loadPlan() {
  var box = $('assistant-plan');
  if (box) box.innerHTML = '<div class="empty-state">Lade Plan &hellip;</div>';
  var params = new URLSearchParams();
  if (state.draft.businessAreas.length) params.set('areas', state.draft.businessAreas.join(','));
  if (state.draft.selectedToolIds.length) params.set('tools', state.draft.selectedToolIds.join(','));
  var qs = params.toString();
  return api('/api/smart-setup/plan' + (qs ? '?' + qs : '')).then(function (data) {
    state.data.plan = data;
    if (box) box.innerHTML = planHtml(data);
    return data;
  }).catch(function (err) {
    if (isAuthError(err)) { showAuthPanel(); return null; }
    if (box) box.innerHTML = '<div class="panel error-panel"><p class="error-text">Plan konnte nicht geladen werden: ' + esc(errorMessage(err)) + '</p>' +
      '<p><button type="button" class="btn" data-action="show-plan">Erneut versuchen</button></p></div>';
    return null;
  });
}

/* ---------------- Navigation / rendering ---------------- */
function setRootHtml(html) {
  var root = $('view-root');
  if (root) root.innerHTML = html;
}
function showView(viewId, opts) {
  var options = opts || {};
  if (VIEW_IDS.indexOf(viewId) < 0) viewId = 'welcome';
  if (options.toolId) state.pendingToolId = options.toolId;
  state.view = viewId;
  state.viewSeq++;
  var seq = state.viewSeq;
  state.draft.currentStep = viewId;
  mirrorDraft();
  updateChrome();
  var root = $('view-root');
  if (root) root.innerHTML = '<div class="panel"><p><strong>Lade &hellip;</strong></p></div>';
  var load;
  switch (viewId) {
    case 'welcome':
      load = Promise.resolve(renderWelcome());
      break;
    case 'system-hardware':
      load = ensureHardware().then(renderHardware);
      break;
    case 'owner-profile':
      load = Promise.resolve(renderOwner());
      break;
    case 'business-areas':
      load = Promise.resolve(renderBusinessAreas());
      break;
    case 'accounts-apis':
      load = ensureProviders().then(renderProviders);
      break;
    case 'production-tools':
      load = ensureToolsAll().then(function (toolsAll) {
        if (!state.data.toolsFiltered) state.data.toolsFiltered = toolsAll;
        return renderToolsShell(toolsAll);
      });
      break;
    case 'browser-mcp':
      load = api('/api/smart-setup/tools?category=browser-mcp').then(function (data) {
        state.data.browserTools = data;
        if (typeof data.stopActive === 'boolean') updateStopChip(data.stopActive);
        return renderBrowserMcp(data);
      });
      break;
    case 'agents-skills':
      load = ensureToolsAll().then(renderAgentsSkills);
      break;
    case 'security-check':
      load = Promise.all([ensureSecurity(), ensureToolsAll()]).then(function (results) {
        return renderSecurity(results[0], results[1]);
      });
      break;
    case 'setup-center':
      load = Promise.all([ensureHardware(), ensureProviders(), ensureDecisions(), ensureToolsAll(), ensureSecurity()])
        .then(function (r) {
          return renderSetupCenter({ hardware: r[0], providers: r[1], decisions: r[2], toolsAll: r[3], security: r[4] });
        });
      break;
    case 'assistant':
      load = ensureHardware().then(renderAssistant);
      break;
    default:
      load = Promise.resolve(renderWelcome());
  }
  return load.then(function (html) {
    if (seq !== state.viewSeq) return;
    setRootHtml(html);
    if (viewId === 'production-tools' && state.pendingToolId) {
      var toolId = state.pendingToolId;
      state.pendingToolId = null;
      openToolDetail(toolId);
    }
  }).catch(function (err) {
    if (seq !== state.viewSeq) return;
    if (isAuthError(err)) { showAuthPanel(); return; }
    setRootHtml(viewErrorHtml(err));
  });
}

/* ---------------- Events ---------------- */
var searchTimer = null;
function refreshFilteredTools() {
  setSaveStatus('', '');
  return fetchFilteredTools().then(function () {
    updateToolsResults();
    document.querySelectorAll('[data-action="filter-category"]').forEach(function (chip) {
      var active = (chip.getAttribute('data-category') || '') === state.filters.category;
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }).catch(function (err) {
    if (isAuthError(err)) { showAuthPanel(); return; }
    var box = $('tools-results');
    if (box) box.innerHTML = '<div class="panel error-panel"><p class="error-text">Filter konnte nicht angewendet werden: ' + esc(errorMessage(err)) + '</p>' +
      '<p><button type="button" class="btn" data-action="reset-filters">Filter zurücksetzen</button></p></div>';
  });
}
function resetFilters() {
  state.filters = { category: '', status: '', search: '' };
  var searchInput = $('tool-search');
  if (searchInput) searchInput.value = '';
  var statusSelect = $('tool-status-filter');
  if (statusSelect) statusSelect.value = '';
  refreshFilteredTools();
}
function handleAction(actionEl, event) {
  var action = actionEl.getAttribute('data-action');
  if (action === 'nav') {
    var target = actionEl.getAttribute('data-target-view');
    if (target) showView(target);
  } else if (action === 'continue') {
    var next = state.draft.currentStep && state.draft.currentStep !== 'welcome' ? state.draft.currentStep : 'system-hardware';
    showView(next);
  } else if (action === 'restart') {
    state.draft = defaultDraft();
    state.serverProgress = null;
    state.data.plan = null;
    state.filters = { category: '', status: '', search: '' };
    state.toolDetail = null;
    try { localStorage.removeItem(DRAFT_KEY); } catch (err) { /* ignore */ }
    mirrorDraft();
    setSaveStatus('Lokaler Entwurf zurückgesetzt. Ein serverseitig gespeicherter Stand bleibt unveraendert, bis du erneut speicherst.', 'ok');
    updateChrome();
    showView('welcome');
  } else if (action === 'save') {
    saveProgress();
  } else if (action === 'retry-load') {
    init();
  } else if (action === 'retry-view') {
    state.data = { security: null, hardware: null, providers: null, decisions: null, toolsAll: null, toolsFiltered: null, browserTools: null, plan: state.data.plan };
    showView(state.view);
  } else if (action === 'filter-category') {
    state.filters.category = actionEl.getAttribute('data-category') || '';
    refreshFilteredTools();
  } else if (action === 'reset-filters') {
    resetFilters();
  } else if (action === 'tool-open') {
    var toolId = actionEl.getAttribute('data-tool-id');
    if (state.view === 'browser-mcp') {
      showView('production-tools', { toolId: toolId });
    } else if (toolId) {
      openToolDetail(toolId);
    }
  } else if (action === 'tool-recheck') {
    var recheckId = actionEl.getAttribute('data-tool-id');
    if (recheckId) {
      openToolDetail(recheckId).then(function (fresh) {
        if (!fresh) return;
        [state.data.toolsAll, state.data.toolsFiltered, state.data.browserTools].forEach(function (set) {
          if (!set || !set.tools) return;
          set.tools = set.tools.map(function (t) { return t.id === fresh.id ? fresh : t; });
        });
        updateToolsResults();
      });
    }
  } else if (action === 'tool-toggle') {
    var toggleId = actionEl.getAttribute('data-tool-id');
    if (!toggleId) return;
    var idx = state.draft.selectedToolIds.indexOf(toggleId);
    if (idx >= 0) state.draft.selectedToolIds.splice(idx, 1);
    else state.draft.selectedToolIds.push(toggleId);
    mirrorDraft();
    updateChrome();
    if (state.toolDetail && state.toolDetail.id === toggleId) {
      var box = $('tool-detail');
      if (box) box.innerHTML = toolDetailHtml(state.toolDetail);
    }
    updateToolsResults();
    setSaveStatus('Auswahl aktualisiert (' + state.draft.selectedToolIds.length + ' Tool(s)). Zum Sichern „Fortschritt speichern“ nutzen.', 'ok');
  } else if (action === 'copy-from') {
    var fromId = actionEl.getAttribute('data-copy-from');
    var src = fromId ? $(fromId) : null;
    var text = src ? (src.value !== undefined && src.tagName === 'INPUT' ? src.value : src.textContent) : '';
    copyText(String(text || '').trim(), actionEl);
  } else if (action === 'show-plan') {
    loadPlan();
  }
}
document.addEventListener('click', function (event) {
  var actionEl = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
  if (!actionEl) return;
  if (actionEl.tagName === 'BUTTON' && actionEl.disabled) return;
  handleAction(actionEl, event);
});
document.addEventListener('keydown', function (event) {
  if ((event.key === 'Enter' || event.key === ' ') && event.target && event.target.classList &&
      event.target.classList.contains('tool-card')) {
    event.preventDefault();
    handleAction(event.target, event);
  }
});
document.addEventListener('change', function (event) {
  var el = event.target;
  if (!el || !el.classList) return;
  if (el.name === 'hardwareProfile') {
    state.draft.hardwareProfileId = el.value;
    mirrorDraft();
    updateChrome();
    setSaveStatus('Hardwareprofil gewählt: ' + profileLabel(el.value) + '. Zum Sichern „Fortschritt speichern“ nutzen.', 'ok');
    return;
  }
  if (el.classList.contains('area-checkbox')) {
    var area = el.getAttribute('data-area');
    if (!area) return;
    var idx = state.draft.businessAreas.indexOf(area);
    if (el.checked && idx < 0) state.draft.businessAreas.push(area);
    if (!el.checked && idx >= 0) state.draft.businessAreas.splice(idx, 1);
    mirrorDraft();
    updateChrome();
    return;
  }
  if (el.id === 'tool-status-filter') {
    state.filters.status = el.value || '';
    refreshFilteredTools();
    return;
  }
  if (el.id === 'assistant-hardware') {
    if (el.value) {
      state.draft.hardwareProfileId = el.value;
      mirrorDraft();
      updateChrome();
    }
    return;
  }
});
document.addEventListener('input', function (event) {
  var el = event.target;
  if (!el || !el.id) return;
  if (el.id === 'tool-search') {
    state.filters.search = el.value || '';
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(refreshFilteredTools, 300);
    return;
  }
  if (el.id === 'owner-display-name' || el.id === 'owner-goals') {
    var field = el.id === 'owner-display-name' ? 'displayName' : 'goals';
    state.draft.ownerProfile[field] = el.value;
    mirrorDraft();
    updateChrome();
    var countEl = $(el.id + '-count');
    if (countEl) countEl.textContent = el.value.length + ' / ' + LIMITS[field];
    var errEl = $(el.id + '-error');
    if (errEl) errEl.textContent = ownerFieldError(field, el.value);
    return;
  }
  if (el.classList && el.classList.contains('decision-note')) {
    var decisionId = el.getAttribute('data-decision-id');
    if (!decisionId) return;
    state.draft.decisionNotes[decisionId] = el.value;
    mirrorDraft();
    updateChrome();
    var cEl = $('decision-note-' + decisionId + '-count');
    if (cEl) cEl.textContent = el.value.length + ' / ' + LIMITS.decisionNote;
    var eEl = $('decision-note-' + decisionId + '-error');
    if (eEl) eEl.textContent = el.value.length > LIMITS.decisionNote ? 'Zu lang: ' + el.value.length + ' / ' + LIMITS.decisionNote + ' Zeichen.' : '';
  }
});

/* ---------------- Init ---------------- */
function init() {
  loadLocalDraft();
  state.authError = false;
  var authPanel = $('auth-panel'); if (authPanel) authPanel.hidden = true;
  var errPanel = $('error-panel'); if (errPanel) errPanel.hidden = true;
  updateChrome();
  updateStopChip(null);
  if (!workspaceId()) {
    setLoading(false);
    showAuthPanel();
    return;
  }
  setLoading(true);
  api('/api/smart-setup/progress').then(function (data) {
    var progress = data && data.progress ? data.progress : null;
    if (progress && typeof progress === 'object') {
      state.serverProgress = progress;
      state.draft = normalizeDraft(progress);
    }
    mirrorDraft();
    return ensureSecurity(true);
  }).then(function () {
    if (state.authError) return;
    setLoading(false);
    var startView = state.draft.currentStep && VIEW_IDS.indexOf(state.draft.currentStep) >= 0 ? state.draft.currentStep : 'welcome';
    showView(startView);
  }).catch(function (err) {
    setLoading(false);
    if (isAuthError(err)) { showAuthPanel(); return; }
    showGlobalError(err);
    setRootHtml(viewErrorHtml(err));
  });
}
document.addEventListener('submit', function (event) {
  if (event.target && event.target.id === 'owner-form') event.preventDefault();
});
document.addEventListener('DOMContentLoaded', init);
