(() => {
  const $ = (id) => document.getElementById(id);
  const state = {
    view: 'project',
    workspace: null,
    clipforge: null,
    agnes: null,
    providers: [],
    projects: [],
    selectedProjectId: '',
    zoom: 1,
    playing: false,
  };

  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function setDiag(obj) { $('diagBox').textContent = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2); }
  function setDot(pillId, kind) {
    const pill = $(pillId);
    const dot = pill?.querySelector('.dot');
    if (dot) dot.className = 'dot ' + kind;
  }
  async function api(path, opts = {}) {
    const res = await fetch(path, { credentials: 'include', headers: { 'content-type': 'application/json', ...(opts.headers || {}) }, ...opts });
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
    if (!res.ok) {
      const err = new Error((body && (body.error || body.message)) || `HTTP_${res.status}`);
      err.status = res.status; err.body = body; throw err;
    }
    return body;
  }

  function saveDraft() {
    const draft = {
      name: $('projectName')?.value || '',
      campaign: $('campaignId')?.value || '',
      product: $('productInput')?.value || '',
      script: $('scriptInput')?.value || '',
      engine: $('engineSelect')?.value || 'auto',
      view: state.view,
      selectedProjectId: state.selectedProjectId,
    };
    localStorage.setItem('ugc.clipforge.draft', JSON.stringify(draft));
    setDiag({ ok: true, message: 'Lokaler Entwurf gespeichert (nur Browser).', draft });
  }
  function loadDraft() {
    try { return JSON.parse(localStorage.getItem('ugc.clipforge.draft') || 'null'); } catch { return null; }
  }

  function viewProject() {
    const d = loadDraft() || {};
    return `
      <div class="warn-box">ClipForge läuft als <strong>separater Service</strong> (AGPL-3.0 upstream). Dieses Studio spricht nur über den HTTP-Adapter mit einer konfigurierten ClipForge-Instanz. Keine AGPL-Quellcode-Übernahme in UGC OS.</div>
      <div style="height:10px"></div>
      <div class="form-grid">
        <div class="field"><label>Projektname</label><input id="projectName" value="${esc(d.name||'')}" placeholder="z. B. Summer UGC Ad" /></div>
        <div class="field"><label>Kampagnen-ID (UGC OS)</label><input id="campaignId" value="${esc(d.campaign||'')}" placeholder="optional" /></div>
        <div class="field full"><label>Produkt / Briefing</label><textarea id="productInput" rows="4" placeholder="Produktname, Nutzen, Zielgruppe, Offer...">${esc(d.product||'')}</textarea></div>
      </div>
      <div class="actions">
        <button class="btn" id="btnCreateProject">Projekt in ClipForge anlegen</button>
        <button class="btn secondary" id="btnLoadProjects">Projekte laden</button>
      </div>
      <div style="height:10px"></div>
      <div class="list" id="projectList">${renderProjects()}</div>
    `;
  }

  function renderProjects() {
    if (!state.projects.length) return '<div class="muted">Keine Projekte geladen. Wenn ClipForge nicht konfiguriert ist, ist das erwartbar.</div>';
    return state.projects.map(p => {
      const id = p?.id ?? p?.projectId ?? '';
      const name = p?.name ?? p?.title ?? id ?? 'Projekt';
      const status = p?.status ?? p?.state ?? 'unbekannt';
      return `<div class="list-item"><div class="title">${esc(name)} <span class="badge">${esc(status)}</span></div><div class="meta">ID: ${esc(id)} ${p?.contentType ? ' · '+esc(p.contentType) : ''}</div><div class="actions"><button class="btn secondary small" data-open-project="${esc(id)}">Öffnen</button></div></div>`;
    }).join('');
  }

  function viewProduct() {
    return `
      <div class="field"><label>Produktquelle (URL oder Freitext)</label><textarea id="productUrl" rows="3" placeholder="https://... oder Produktbeschreibung"></textarea></div>
      <div class="field"><label>Produktbilder / Referenzen</label><input id="productImages" placeholder="Medien-IDs oder URLs (kommagetrennt)" /></div>
      <div class="warn-box">Produkt-Import wird über den konfigurierten ClipForge-Service ausgeführt (<code>/api/ingest/product</code>). Ohne Service keine Ausführung.</div>
      <div class="actions"><button class="btn" id="btnImportProduct">Produkt importieren (ClipForge)</button></div>
    `;
  }
  function viewScript() {
    const d = loadDraft() || {};
    return `
      <div class="field"><label>Script / Hook / CTA</label><textarea id="scriptInput" rows="10" placeholder="Hook...\nProblem...\nProduktnutzen...\nCTA...">${esc(d.script||'')}</textarea></div>
      <div class="form-grid">
        <div class="field"><label>Sprache</label><select id="scriptLang"><option value="de">Deutsch</option><option value="en">English</option></select></div>
        <div class="field"><label>Ton</label><select id="scriptTone"><option value="ugc">UGC</option><option value="direct">Direct Response</option><option value="premium">Premium</option></select></div>
      </div>
      <div class="actions"><button class="btn" id="btnGenerateScript">Script generieren (ClipForge)</button><button class="btn secondary" id="btnSaveDraft">Entwurf speichern</button></div>
    `;
  }
  function viewStoryboard() { return `<div class="muted">Storyboard wird aus dem geladenen ClipForge-Projekt angezeigt. Lade ein Projekt oder erstelle eines.</div><div class="actions"><button class="btn secondary" id="btnLoadProjects">Projekte laden</button></div><div class="list" id="projectList">${renderProjects()}</div>`; }
  function viewAssets() { return `<div class="muted">Medien-Assets werden workspace-gebunden über UGC OS verwaltet. ClipForge-Assets werden per Projekt-ID geladen, wenn der Service konfiguriert ist.</div><div class="field"><label>Projekt-ID</label><input id="assetProjectId" value="${esc(state.selectedProjectId||'')}" placeholder="ClipForge project id" /></div><div class="actions"><button class="btn secondary" id="btnLoadAssets">Assets laden</button></div><pre class="codebox" id="assetsBox">Keine Assets geladen.</pre>`; }
  function viewModels() { return `<div class="field"><label>Video Engine</label><select id="engineSelect2"><option value="auto">Auto Select</option><option value="clipforge">ClipForge</option><option value="agnes">Agnes</option></select></div><div class="muted">Auto-Regeln: Produkt/Storyboard/Editing/QC/Varianten => ClipForge. Einfache Szenenclips => Agnes (wenn konfiguriert). Keine unbekannten Provider.</div><div class="actions"><button class="btn" id="btnRouteCheck2">Routing prüfen</button></div><div id="providerList2" class="provider-list" style="margin-top:10px"></div>`; }
  function viewReferences() { return `<div class="field"><label>Produkt-Referenzen (IDs/URLs)</label><textarea id="refInput" rows="4" placeholder="Produktbilder, Logos, Style-Referenzen"></textarea></div><div class="field"><label>Character/Presenter Referenz</label><input id="characterRef" placeholder="optional" /></div><div class="warn-box">Referenzen werden erst beim realen ClipForge-Job übergeben. Keine stille Umgehung von Identity-Constraints.</div>`; }
  function viewCharacters() { return `<div class="muted">Presenter/Character-Library ist abhängig vom angebundenen ClipForge-Service. Dieses UI zeigt keine erfundenen Profile.</div><div class="actions"><button class="btn secondary" id="btnLoadCharacters">Profile laden (Proxy)</button></div><pre class="codebox" id="charactersBox">Nicht geladen.</pre>`; }
  function viewTemplates() {
    return `
      <div class="muted">Overlay-Presets (lokal gespiegelt aus ClipForge v0.12.0, deterministisch):</div>
      <div class="list" id="overlayPresetList" style="margin-top:10px"><div class="muted">Lade Presets…</div></div>
      <div style="height:10px"></div>
      <div class="field"><label>Template/Recipe Suche</label><input id="templateSearch" placeholder="z. B. product, ugc, cta, countdown" /></div>
      <div class="warn-box">Vollständige ClipForge-Template-Library wird aus dem angebundenen ClipForge-Service geladen/verwaltet. Ohne Service werden nur geprüfte lokale Metadaten angezeigt.</div>
    `;
  }
  function viewVoiceover() { return `<div class="actions"><button class="btn secondary" id="btnLoadVoices">Voices laden</button></div><div class="list" id="voiceList" style="margin-top:10px"><div class="muted">Noch nicht geladen.</div></div>`; }
  function viewAudio() { return `<div class="muted">Audio/BGM/Voice-Ducking werden über ClipForge-Compose-Optionen gesteuert. Keine fake Audioverarbeitung im UI.</div><div class="field"><label>BGM Hinweis</label><input id="bgmNote" placeholder="optional" /></div>`; }
  function viewCaptions() { return `<div class="muted">Untertitel werden durch ClipForge/Transkript-Flow erzeugt. Dieses Panel dient als Steuerung; echte Generierung benötigt konfigurierten Service.</div><div class="field"><label>Caption-Stil</label><select id="captionStyle"><option value="default">Standard</option><option value="bold">Bold</option><option value="clean">Clean</option></select></div>`; }
  function viewExport() {
    return `
      <div class="form-grid">
        <div class="field"><label>Format</label><select id="exportFormat"><option value="mp4">MP4</option><option value="jianying">Jianying/CapCut Draft</option><option value="otio">OTIO</option></select></div>
        <div class="field"><label>Plattform</label><select id="exportPlatform"><option value="tiktok">TikTok</option><option value="reels">Reels</option><option value="shorts">Shorts</option><option value="douyin">Douyin</option></select></div>
      </div>
      <div class="warn-box">Export/Publishing sind getrennt. Kein Live-Publishing ohne verifizierte Autorisierung. Jianying-Export nutzt den realen ClipForge-Endpoint nur bei konfiguriertem Service.</div>
      <div class="actions"><button class="btn" id="btnExport">Export anstoßen (Proxy)</button></div>
      <div style="height:10px"></div>
      <div class="card-title">A/B Variant Matrix (Dry Run)</div>
      <div class="form-grid">
        <div class="field"><label>Hooks (kommagetrennt)</label><input id="vmHooks" placeholder="Hook A, Hook B" /></div>
        <div class="field"><label>Voices</label><input id="vmVoices" placeholder="voice1, voice2" /></div>
        <div class="field"><label>Languages</label><input id="vmLangs" placeholder="de,en" /></div>
        <div class="field"><label>CTAs</label><input id="vmCtas" placeholder="Jetzt kaufen, Link in Bio" /></div>
      </div>
      <div class="actions"><button class="btn secondary" id="btnVariantPreview">Variant Matrix Preview (dryRun)</button></div>
      <pre class="codebox" id="variantBox">Keine Vorschau.</pre>
    `;
  }

  const views = { project: viewProject, product: viewProduct, script: viewScript, storyboard: viewStoryboard, assets: viewAssets, models: viewModels, references: viewReferences, characters: viewCharacters, templates: viewTemplates, voiceover: viewVoiceover, audio: viewAudio, captions: viewCaptions, export: viewExport };

  function renderView() {
    $('viewTitle').textContent = ({
      project:'New Project', product:'Product Import', script:'AI Script Generator', storyboard:'Storyboard', assets:'Media Assets', models:'Model Selection', references:'Product References', characters:'Character & Presenter Library', templates:'Templates', voiceover:'Voiceover', audio:'Audio', captions:'Captions', export:'Export Settings'
    })[state.view] || state.view;
    $('viewBody').innerHTML = (views[state.view] || viewProject)();
    bindViewHandlers();
    if (state.view === 'templates') loadOverlayPresets();
    if (state.view === 'models') renderProviders($('providerList2'));
  }

  function bindViewHandlers() {
    $('btnCreateProject')?.addEventListener('click', createProject);
    $('btnLoadProjects')?.addEventListener('click', loadProjects);
    $('btnImportProduct')?.addEventListener('click', importProduct);
    $('btnGenerateScript')?.addEventListener('click', generateScript);
    $('btnSaveDraft')?.addEventListener('click', saveDraft);
    $('btnLoadAssets')?.addEventListener('click', loadAssets);
    $('btnRouteCheck2')?.addEventListener('click', checkRouting);
    $('btnLoadCharacters')?.addEventListener('click', () => proxyGet('/api/project'));
    $('btnLoadVoices')?.addEventListener('click', loadVoices);
    $('btnExport')?.addEventListener('click', runExport);
    $('btnVariantPreview')?.addEventListener('click', previewVariantMatrix);
    document.querySelectorAll('[data-open-project]').forEach(btn => btn.addEventListener('click', () => openProject(btn.getAttribute('data-open-project'))));
  }

  function renderProviders(target) {
    if (!target) return;
    if (!state.providers.length) { target.innerHTML = '<div class="muted">Keine Providerdaten.</div>'; return; }
    target.innerHTML = state.providers.map(p => `
      <div class="provider-item">
        <div class="name">${esc(p.label)} <span class="badge">${p.configured ? 'configured' : 'not_configured'}</span></div>
        <div class="meta muted">enabled=${esc(String(p.enabled))} · freeOnly=${esc(String(p.freeOnly))} · productionEnabled=${esc(String(p.productionEnabled))}</div>
        <div class="meta muted">Capabilities: ${esc((p.capabilities||[]).join(', '))}</div>
      </div>`).join('');
  }

  async function loadStatus() {
    try {
      const me = await api('/api/auth/me');
      state.workspace = me?.workspace || me?.user?.workspace || null;
      $('workspaceNote').textContent = state.workspace ? `Workspace: ${state.workspace.name || state.workspace.id || 'aktiv'}` : 'Workspace: nicht angemeldet';
    } catch (e) {
      $('workspaceNote').textContent = 'Workspace: Auth erforderlich / nicht geladen';
      setDiag({ warning: 'Auth/Workspace nicht geladen', status: e.status, body: e.body });
    }

    try {
      const stop = await api('/api/admin/stop-status');
      const active = Boolean(stop?.active ?? stop?.killSwitch ?? stop?.stop);
      setDot('stopPill', active ? 'warn' : 'green');
      $('stopText').textContent = active ? 'STOP: aktiv' : 'STOP: klar';
    } catch {
      setDot('stopPill', 'orange');
      $('stopText').textContent = 'STOP: unbekannt';
    }

    try {
      const cf = await api('/api/studio/clipforge/status');
      state.clipforge = cf;
      $('kpiClipforge').textContent = cf.status || (cf.configured ? 'configured' : 'not_configured');
      $('kpiClipforgeMeta').textContent = cf.baseUrlConfigured ? 'Base URL konfiguriert' : 'CLIPFORGE_BASE_URL fehlt';
      setDot('clipforgePill', cf.status === 'configured' ? 'green' : cf.status === 'not_configured' ? 'gray' : 'orange');
      $('clipforgeText').textContent = `ClipForge: ${cf.status || 'unknown'}`;
    } catch (e) {
      setDot('clipforgePill', 'orange');
      $('clipforgeText').textContent = 'ClipForge: Fehler';
      $('kpiClipforge').textContent = 'Fehler';
      setDiag({ error: 'ClipForge Status Fehler', status: e.status, body: e.body });
    }

    try {
      const ag = await api('/api/studio/agnes/status');
      state.agnes = ag;
      $('kpiAgnes').textContent = ag.status || (ag.configured ? 'configured' : 'not_configured');
      $('kpiAgnesMeta').textContent = ag.baseUrlConfigured ? 'AGNES_BASE_URL gesetzt' : 'Nicht konfiguriert';
      setDot('agnesPill', ag.status === 'configured' ? 'green' : ag.status === 'not_configured' ? 'gray' : 'orange');
      $('agnesText').textContent = `Agnes: ${ag.status || 'unknown'}`;
    } catch {
      setDot('agnesPill', 'orange');
      $('agnesText').textContent = 'Agnes: Fehler';
    }

    try {
      const p = await api('/api/studio/video/providers');
      state.providers = p.providers || [];
      $('kpiEngine').textContent = ($('engineSelect').value || 'auto').toUpperCase();
      renderProviders($('providerList'));
      renderProviders($('providerList2'));
    } catch {
      $('providerList').textContent = 'Provider konnten nicht geladen werden.';
    }
  }

  async function loadProjects() {
    try {
      const data = await api('/api/studio/clipforge/projects');
      const raw = data.projects;
      state.projects = Array.isArray(raw) ? raw : Array.isArray(raw?.projects) ? raw.projects : Array.isArray(raw?.items) ? raw.items : [];
      $('kpiProjects').textContent = String(state.projects.length);
      renderView();
      setDiag({ ok: true, action: 'loadProjects', count: state.projects.length, data });
    } catch (e) {
      setDiag({ error: 'Projekte laden fehlgeschlagen', status: e.status, body: e.body });
      $('kpiProjects').textContent = '—';
      renderView();
    }
  }

  async function createProject() {
    const name = $('projectName')?.value?.trim() || 'UGC ClipForge Project';
    try {
      const data = await api('/api/studio/clipforge/projects', { method: 'POST', body: JSON.stringify({ name, source: 'ugc-os-studio' }) });
      setDiag({ ok: true, action: 'createProject', data });
      await loadProjects();
    } catch (e) {
      setDiag({ error: 'Projekt anlegen fehlgeschlagen', status: e.status, body: e.body });
    }
  }

  async function openProject(id) {
    if (!id) return;
    state.selectedProjectId = id;
    try {
      const data = await api(`/api/studio/clipforge/projects/${encodeURIComponent(id)}`);
      setDiag({ ok: true, action: 'openProject', id, data });
      $('storyboardMeta').textContent = `Projekt geladen: ${id}`;
      const project = data.project || {};
      const shots = project?.storyboard?.shots || project?.shots || project?.scenes || [];
      if (Array.isArray(shots) && shots.length) {
        $('storyboardGrid').innerHTML = shots.slice(0,8).map((s, i) => `<div class="scene"><strong>Szene ${i+1}</strong><br><span class="muted">${esc(s?.title || s?.name || s?.voiceover || s?.visual || s?.id || 'Szene')}</span></div>`).join('');
      }
    } catch (e) {
      setDiag({ error: 'Projekt öffnen fehlgeschlagen', status: e.status, body: e.body });
    }
  }

  async function proxyGet(path) {
    try {
      const data = await api(`/api/studio/clipforge/proxy?path=${encodeURIComponent(path)}`);
      setDiag({ ok: true, action: 'proxyGet', path, data });
      return data;
    } catch (e) {
      setDiag({ error: 'Proxy GET fehlgeschlagen', path, status: e.status, body: e.body });
    }
  }

  async function proxyPost(path, body) {
    try {
      const data = await api(`/api/studio/clipforge/proxy?path=${encodeURIComponent(path)}`, { method: 'POST', body: JSON.stringify(body || {}) });
      setDiag({ ok: true, action: 'proxyPost', path, data });
      return data;
    } catch (e) {
      setDiag({ error: 'Proxy POST fehlgeschlagen', path, status: e.status, body: e.body });
      throw e;
    }
  }

  async function importProduct() {
    const url = $('productUrl')?.value?.trim();
    if (!url) return setDiag({ error: 'Produktquelle fehlt' });
    await proxyPost('/api/ingest/product', { url, source: 'ugc-os-studio' });
  }

  async function generateScript() {
    const prompt = $('scriptInput')?.value?.trim() || $('productInput')?.value?.trim();
    if (!prompt) return setDiag({ error: 'Script/Briefing fehlt' });
    const lang = $('scriptLang')?.value || 'de';
    await proxyPost('/api/topic/script', { topic: prompt, language: lang, tone: $('scriptTone')?.value || 'ugc', source: 'ugc-os-studio' });
  }

  async function loadAssets() {
    const id = $('assetProjectId')?.value?.trim() || state.selectedProjectId;
    if (!id) return setDiag({ error: 'Projekt-ID fehlt' });
    const data = await proxyGet(`/api/project/${encodeURIComponent(id)}/assets`);
    const box = $('assetsBox');
    if (box) box.textContent = JSON.stringify(data?.upstream ?? data ?? null, null, 2);
  }

  async function loadVoices() {
    try {
      const data = await api('/api/studio/clipforge/voices');
      const raw = data.voices;
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.voices) ? raw.voices : Array.isArray(raw?.data) ? raw.data : [];
      $('voiceList').innerHTML = list.length ? list.slice(0,50).map(v => `<div class="list-item"><div class="title">${esc(v?.name || v?.id || 'Voice')}</div><div class="meta">${esc(v?.locale || v?.lang || '')} ${esc(v?.gender || '')}</div></div>`).join('') : '<div class="muted">Keine Voices vom Service erhalten.</div>';
      setDiag({ ok: true, action: 'loadVoices', count: list.length, data });
    } catch (e) {
      setDiag({ error: 'Voices laden fehlgeschlagen', status: e.status, body: e.body });
    }
  }

  async function loadOverlayPresets() {
    try {
      const data = await api('/api/studio/clipforge/overlay-presets');
      const presets = data.presets || [];
      $('overlayPresetList').innerHTML = presets.map(p => `<div class="list-item"><div class="title">${esc(p.name)}</div><div class="meta">id: ${esc(p.id)} · deterministisch</div></div>`).join('');
    } catch {
      $('overlayPresetList').innerHTML = '<div class="muted">Presets konnten nicht geladen werden.</div>';
    }
  }

  async function checkRouting() {
    const preferred = $('engineSelect2')?.value || $('engineSelect')?.value || 'auto';
    try {
      const data = await api('/api/studio/video/select', { method: 'POST', body: JSON.stringify({ kind: 'product_video', hasProductAssets: true, needsStoryboard: true, needsEditing: true, needsQc: true, needsVariants: true, preferred }) });
      $('routeResult').textContent = JSON.stringify(data, null, 2);
      $('kpiEngine').textContent = String(data.provider || preferred).toUpperCase();
      $('kpiEngineMeta').textContent = data.reason || '—';
      setDiag({ ok: true, action: 'routeCheck', data });
    } catch (e) {
      setDiag({ error: 'Routing-Prüfung fehlgeschlagen', status: e.status, body: e.body });
    }
  }

  async function previewVariantMatrix() {
    const projectId = state.selectedProjectId || $('assetProjectId')?.value?.trim();
    if (!projectId) { $('variantBox').textContent = 'Bitte zuerst ein Projekt auswählen (Projekt-ID fehlt).'; return; }
    const split = (v) => String(v||'').split(',').map(s=>s.trim()).filter(Boolean);
    const body = {
      dryRun: true,
      hooks: split($('vmHooks')?.value),
      voices: split($('vmVoices')?.value),
      languages: split($('vmLangs')?.value),
      ctas: split($('vmCtas')?.value),
    };
    try {
      const data = await api(`/api/studio/clipforge/projects/${encodeURIComponent(projectId)}/variant-matrix/preview`, { method: 'POST', body: JSON.stringify(body) });
      $('variantBox').textContent = JSON.stringify(data, null, 2);
      setDiag({ ok: true, action: 'variantMatrixPreview', projectId, data });
    } catch (e) {
      $('variantBox').textContent = JSON.stringify({ error: e.message, status: e.status, body: e.body }, null, 2);
      setDiag({ error: 'Variant-Matrix Preview fehlgeschlagen', status: e.status, body: e.body });
    }
  }

  async function runExport() {
    const projectId = state.selectedProjectId;
    if (!projectId) return setDiag({ error: 'Kein Projekt ausgewählt' });
    const format = $('exportFormat')?.value || 'mp4';
    if (format === 'jianying') {
      await proxyPost(`/api/project/${encodeURIComponent(projectId)}/export-jianying`, { projectId });
      return;
    }
    if (format === 'mp4') {
      await proxyPost(`/api/project/${encodeURIComponent(projectId)}/export-platform`, { platform: $('exportPlatform')?.value || 'tiktok' });
      return;
    }
    setDiag({ warning: 'OTIO-Export ist als ClipForge-Endpoint/Proxy vorgesehen; kein dedizierter Proxy-Pfad in dieser UI-Version konfiguriert.' });
  }

  function bindGlobal() {
    document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.view = btn.getAttribute('data-view') || 'project';
      renderView();
    }));
    $('btnRefresh').addEventListener('click', async () => { await loadStatus(); await loadProjects().catch(() => {}); });
    $('btnFullscreen').addEventListener('click', () => {
      document.body.classList.toggle('fullscreen');
      $('btnFullscreen').textContent = document.body.classList.contains('fullscreen') ? 'Fullscreen verlassen' : 'Fullscreen';
    });
    $('btnSaveLocal').addEventListener('click', saveDraft);
    $('engineSelect').addEventListener('change', () => { $('kpiEngine').textContent = $('engineSelect').value.toUpperCase(); });
    $('btnRouteCheck').addEventListener('click', checkRouting);
    $('btnPlay').addEventListener('click', () => { state.playing = !state.playing; $('timecode').textContent = state.playing ? '00:00:01 ▶' : '00:00:00'; });
    $('btnZoomIn').addEventListener('click', () => { state.zoom = Math.min(2, state.zoom + 0.1); document.querySelectorAll('.track-lane').forEach(el => el.style.transform = `scaleX(${state.zoom})`); document.querySelectorAll('.track-lane').forEach(el => el.style.transformOrigin = 'left center'); });
    $('btnZoomOut').addEventListener('click', () => { state.zoom = Math.max(0.6, state.zoom - 0.1); document.querySelectorAll('.track-lane').forEach(el => el.style.transform = `scaleX(${state.zoom})`); document.querySelectorAll('.track-lane').forEach(el => el.style.transformOrigin = 'left center'); });
  }

  async function init() {
    bindGlobal();
    const draft = loadDraft();
    if (draft?.engine) $('engineSelect').value = draft.engine;
    renderView();
    await loadStatus();
    await loadProjects().catch(() => {});
    if (draft?.selectedProjectId) state.selectedProjectId = draft.selectedProjectId;
  }

  init().catch((e) => setDiag({ error: 'Init fehlgeschlagen', message: String(e?.message || e) }));
})();
