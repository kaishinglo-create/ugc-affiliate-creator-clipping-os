/* Owner Cockpit presentation helpers. Authentication, API and routing remain in app.js. */
globalThis.ownerCockpit = (() => {
  function text(id, value) { const el = document.getElementById(id); if (el) el.textContent = value; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function shell(session, workspace, snapshot) {
    const data = session && workspace && snapshot && snapshot.workspaceId === workspace.id ? snapshot : null;
    const wsName = session && workspace ? workspace.name : "UNBEKANNT";
    text("owner-workspace", "Workspace: " + wsName);
    text("nav-workspace-name", session && workspace ? wsName : "—");
    const stopActive = data?.stop?.active;
    const stopKnown = stopActive === true || stopActive === false;
    // Fail closed: only render ACTIVE/INACTIVE when backend snapshot is confirmed for the current authenticated workspace.
    const stopState = stopKnown ? (stopActive ? "AKTIV" : "NICHT AKTIV") : "UNBEKANNT";
    text("owner-stop", "STOP: " + stopState);
    const dbOk = data?.status?.db === true;
    const dbBad = data?.status?.db === false;
    text("owner-health", "System: " + (dbOk ? "DB erreichbar" : dbBad ? "DB gestört" : "UNBEKANNT"));
    const stop = document.getElementById("owner-stop");
    if (stop) stop.dataset.truth = stopActive === false ? "clear" : "warning";
    const control = document.getElementById('owner-stop-control');
    const btnDeactivate = document.getElementById('stop-deactivate');
    const btnActivate = document.getElementById('stop-activate');
    if (control && btnDeactivate && btnActivate) {
      const is_active = stopActive === true;
      const is_inactive = stopActive === false;
      const role = session && workspace ? workspace.role : null;
      const can_activate = (role === 'OWNER' || role === 'ADMIN') && is_inactive;
      const can_deactivate = role === 'OWNER' && is_active;
      btnDeactivate.hidden = !can_deactivate;
      btnActivate.hidden = !can_activate;
      btnDeactivate.disabled = !can_deactivate;
      btnActivate.disabled = !can_activate;
      control.hidden = btnDeactivate.hidden && btnActivate.hidden;
    }
    const badge = document.getElementById('live-badge');
    if (badge && session) badge.textContent = data ? '● WORKSPACE LIVE' : '● LADEN';
    const aStatus = document.getElementById('assistant-status');
    if (aStatus) {
      if (!session || !workspace) aStatus.textContent = 'Status: nicht angemeldet';
      else if (data) aStatus.textContent = 'Status: Workspace verifiziert · KI-Provider unbekannt';
      else aStatus.textContent = 'Status: Workspace-Daten werden geladen';
    }
    const greet = document.getElementById('greeting');
    if (greet) {
      const now = new Date();
      const hour = Number(new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'numeric',hour12:false}).format(now));
      const g = hour < 12 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend';
      const name = session?.name || (session?.email ? session.email.split('@')[0] : 'Owner');
      greet.innerHTML = g + ', ' + esc(name);
    }
    const headerDate = document.getElementById('header-date');
    if (headerDate) {
      try {
        headerDate.textContent = new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',weekday:'long',day:'2-digit',month:'long',year:'numeric'}).format(new Date());
      } catch { headerDate.textContent = '—'; }
    }
    const avTop = document.getElementById('profile-avatar-top');
    if (avTop) {
      const name = session?.name || session?.email || '—';
      avTop.textContent = (name.trim().slice(0,1) || '—').toUpperCase();
    const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
    const data = session && workspace && snapshot && snapshot.workspaceId === workspace.id ? snapshot : null;
    const stopActive = data?.stop?.active;
    const stopKnown = stopActive === true || stopActive === false;
    set("owner-workspace", "Workspace: " + (session && workspace ? workspace.name : "UNBEKANNT"));
    // Fail closed: only render ACTIVE/INACTIVE when backend snapshot is confirmed for the current authenticated workspace.
    set("owner-stop", "STOP: " + (stopKnown ? (stopActive ? "AKTIV" : "NICHT AKTIV") : "UNBEKANNT"));
    set("owner-health", "System: " + (data?.status?.db === true ? "DB erreichbar" : data?.status?.db === false ? "DB gestört" : "UNBEKANNT"));
    const stop = document.getElementById("owner-stop");
    if (stop) stop.dataset.truth = stopActive === false ? "clear" : "warning";
    // Show/hide STOP control buttons based on stop state
    const control_container = document.getElementById('owner-stop-control');
    const btn_deactivate = document.getElementById('stop-deactivate');
    const btn_activate = document.getElementById('stop-activate');

    if (control_container && btn_deactivate && btn_activate) {
      const is_active = stopActive === true;
      const is_inactive = stopActive === false;

      const role = session && workspace ? workspace.role : null;
      const can_activate = (role === 'OWNER' || role === 'ADMIN') && is_inactive;
      const can_deactivate = role === 'OWNER' && is_active;
      btn_deactivate.hidden = !can_deactivate;
      btn_activate.hidden = !can_activate;
      btn_deactivate.disabled = !can_deactivate;
      btn_activate.disabled = !can_activate;
      control_container.hidden = btn_deactivate.hidden && btn_activate.hidden;
    }
  }
  function bind() {
    const toggles = [document.getElementById("owner-assistant-toggle"), document.getElementById("sidebar-assistant")].filter(Boolean);
    const panel = document.getElementById("owner-assistant");
    const close = document.getElementById("assistant-close");
    const setOpen = (open) => { if (!panel) return; panel.hidden = !open; toggles.forEach(t=>t.setAttribute("aria-expanded", String(open))); };
    if (panel && window.innerWidth >= 1200) setOpen(true);
    toggles.forEach(t => t.addEventListener("click", (e) => { e.preventDefault(); setOpen(panel.hidden); }));
    if (close) close.addEventListener("click", () => setOpen(false));
    if (panel) panel.addEventListener("click", e => { if (e.target.closest("[data-view]")) { if (window.innerWidth < 1200) setOpen(false); } });
    const send = document.getElementById('assistant-quick-send');
    const input = document.getElementById('assistant-quick-input');
    const goChat = () => { const q = input ? input.value.trim() : ''; if (q) try { sessionStorage.setItem('ugc_assistant_draft', q); } catch {} const btn = document.querySelector('.nav[data-view="ai-chat"]'); if (btn) btn.click(); else window.location.hash = '#ai-chat'; };
    if (send) send.addEventListener('click', goChat);
    if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); goChat(); } });
    document.querySelectorAll('[data-assistant-prompt]').forEach((btn) => btn.addEventListener('click', () => {
      const q = btn.getAttribute('data-assistant-prompt') || '';
      if (input) input.value = q;
      if (q) try { sessionStorage.setItem('ugc_assistant_draft', q); } catch {}
      const nav = document.querySelector('.nav[data-view="ai-chat"]'); if (nav) nav.click();
    }));
    if (toggle && panel) toggle.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
    });
    const close = document.getElementById("owner-assistant-close");
    const hide = () => { if (!panel || !toggle) return; panel.hidden = true; toggle.setAttribute("aria-expanded", "false"); toggle.focus(); };
    if (close) close.addEventListener("click", hide);
    if (panel) panel.addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
    if (panel && toggle) panel.addEventListener("click", e => {
      if (e.target.closest("[data-view]")) { panel.hidden = true; toggle.setAttribute("aria-expanded", "false"); }
    });
  }
  function money(cents) {
    if (!Number.isSafeInteger(cents)) return { text: '—', note: 'UNBEKANNT', cls: 'unknown' };
    return { text: '€ ' + (cents / 100).toLocaleString('de-DE', {minimumFractionDigits:0, maximumFractionDigits:0}), note: 'IST (erfasste Provisionen)', cls: '' };
  }
  function overview(snapshot) {
    const d = snapshot || {};
    const approvals = d.summary?.summary?.pendingApprovals;
    const incidents = Array.isArray(d.incidents?.incidents) ? d.incidents.incidents.filter(x => x.status === 'open') : null;
    const dead = d.operations?.operations?.jobs?.deadLetter;
    const revenueCents = d.revenue?.totalCommissionCents;
    const revenue = money(revenueCents);
    const agentsArr = Array.isArray(d.agents?.agents) ? d.agents.agents : null;
    const tasksArr = Array.isArray(d.agentTasks?.tasks) ? d.agentTasks.tasks : null;
    const activeAgents = agentsArr ? agentsArr.filter(a => a.enabled && a.status === 'active').length : null;
    const totalAgents = agentsArr ? agentsArr.length : null;
    const taskCount = tasksArr ? tasksArr.length : null;
    const runningTasks = tasksArr ? tasksArr.filter(t => ['running','in_progress','queued'].includes(String(t.status||'').toLowerCase())).length : null;

    const exceptions = [];
    if (d.stop?.active !== false) exceptions.push({sev: d.stop?.active === true ? 'red' : 'orange', text: d.stop?.active === true ? 'STOP aktiv — keine autonome Ausführung freigeben.' : 'STOP-Status unbekannt — keine Freigabe ableiten.'});
    if (Number.isInteger(approvals) && approvals > 0) exceptions.push({sev:'orange', text: approvals + ' offene Freigaben warten auf Entscheidung.'});
    if (Number.isInteger(dead) && dead > 0) exceptions.push({sev:'red', text: dead + ' Dead-letter Jobs benötigen Prüfung.'});
    if (incidents?.length) exceptions.push({sev:'orange', text: incidents.length + ' offene Incidents.'});
    if (!Number.isInteger(approvals) || !Number.isInteger(dead) || !incidents) exceptions.push({sev:'gray', text: 'Ausnahmedaten unvollständig — UNBEKANNT.'});

    const kpiIcon = (kind, tone) => {
      const c = tone==='green' ? '#34d399' : '#c4b5fd';
      const icons = {
        revenue:'<path d="M8 3v10M5.5 5.5C5.5 4.1 6.7 3 8.2 3h.8c1.7 0 3 1.2 3 2.7 0 1.2-.8 2.2-2 2.6L7.8 9c-1.4.4-2.3 1.5-2.3 2.8C5.5 13.6 6.9 15 8.7 15h.8c1.5 0 2.7-1.1 2.7-2.5" stroke="'+c+'" stroke-width="1.4" stroke-linecap="round"/>',
        profit:'<path d="M3 11l3-3 3 3 4-5" stroke="'+c+'" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 6h3v3" stroke="'+c+'" stroke-width="1.4" stroke-linecap="round"/>',
        goal:'<circle cx="8" cy="8" r="5" stroke="'+c+'" stroke-width="1.3"/><circle cx="8" cy="8" r="2.2" stroke="'+c+'" stroke-width="1.3"/><circle cx="8" cy="8" r=".8" fill="'+c+'"/>',
        agents:'<path d="M8 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-4.2 5c0-2 1.8-3.2 4.2-3.2s4.2 1.2 4.2 3.2" stroke="'+c+'" stroke-width="1.3" stroke-linecap="round"/>'
      };
      return '<span class="kpi-icon '+tone+'" aria-hidden="true"><svg viewBox="0 0 16 16" width="22" height="22" fill="none">'+(icons[kind]||icons.goal)+'</svg></span>';
    };
    const kpi = (label, value, note, noteCls, kind, tone) => '<article class="stat"><div class="stat-top">'+kpiIcon(kind,tone)+'<div class="stat-main"><div class="stat-label">'+esc(label)+'</div><div class="value '+(value==='—'?'unknown':'')+'">'+esc(value)+'</div><div class="owner-kpi-meta '+esc(noteCls||'gray')+'">'+esc(note)+'</div></div></div></article>';
    const kpis = '<div class="stats owner-kpis">' +
      kpi('Umsatz MTD', revenue.text, revenue.note, revenue.cls ? 'gray' : 'green', 'revenue', 'green') +
      kpi('Gewinn MTD', '—', 'UNBEKANNT (keine Kostenbasis verknüpft)', 'gray', 'profit', 'green') +
      kpi('Zielerreichung', '—', 'UNBEKANNT (keine Ziele erfasst)', 'gray', 'goal', 'purple') +
      kpi('Aktive KI-Mitarbeiter', activeAgents === null ? '—' : String(activeAgents), activeAgents === null ? 'UNBEKANNT' : 'IST (aktiv/enabled)', activeAgents === null ? 'gray' : 'green', 'agents', 'purple') +
      '</div>';

    const chart = '<div class="chart-wrap" role="img" aria-label="Geschäftsentwicklung ohne bestätigte Zeitreihe">' +
      '<div class="chart-toolbar"><div class="chart-modes"><span class="chart-mode active">Umsatz</span><span class="chart-mode">Gewinn</span><span class="chart-mode">Traffic</span></div><span class="sub">Zeitraum: UNBEKANNT</span></div>' +
      '<div class="chart-area"><div class="chart-y"><span>—</span><span>—</span><span>—</span><span>—</span><span>—</span></div><div class="chart-plot"><div class="chart-grid"></div><div class="chart-empty-note"><strong>Keine bestätigte Zeitreihe</strong><span>UNBEKANNT · keine Beispieldaten</span></div></div></div>' +
      '<div class="chart-x"><span>—</span><span>—</span><span>—</span><span>—</span><span>—</span><span>—</span><span>—</span></div>' +
      '<div class="chart-legend"><span><span class="legend-dot purple"></span>Umsatz</span><span><span class="legend-dot green"></span>Gewinn</span><span><span class="legend-dot gray"></span>Traffic</span></div></div>';

    const statusLine = (label, sev, text) => '<div class="status-line"><span class="status-icon '+sev+'" aria-hidden="true">'+(sev==='green'?'✓':sev==='orange'?'!':'●')+'</span><div class="status-copy"><div class="status-label">'+esc(label)+'</div><div class="status-text">'+esc(text)+'</div></div></div>';
    const good = [];
    const watch = [];
    const burn = [];
    if (d.stop?.active === true) burn.push('STOP aktiv — autonome Ausführung blockiert.');
    else if (d.stop?.active !== false) watch.push('STOP-Status unbekannt — keine Freigabe ableiten.');
    else good.push('STOP nicht aktiv (bestätigter Workspace-Status).');
    if (Number.isInteger(approvals) && approvals > 0) watch.push(approvals + ' offene Freigaben.');
    if (Number.isInteger(dead) && dead > 0) burn.push(dead + ' Dead-letter Jobs.');
    if (incidents?.length) burn.push(incidents.length + ' offene Incidents.');
    if (!Number.isInteger(approvals) || !Number.isInteger(dead) || !incidents) watch.push('Ausnahmedaten unvollständig — UNBEKANNT.');
    if (!good.length) good.push('Keine bestätigten positiven Signale gemeldet.');
    if (!watch.length) watch.push('Keine Beobachtungspunkte gemeldet.');
    if (!burn.length) burn.push('Keine kritischen Brennpunkte gemeldet.');
    const exceptionHtml = '<section class="panel owner-exceptions"><h2><span class="panel-icon" aria-hidden="true">◔</span> Aktuelle Lage</h2>' +
      '<div class="status-lines">' +
      statusLine('Läuft gut','green',good[0]) +
      statusLine('Beobachten','orange',watch[0]) +
      statusLine('Brennt','red',burn[0]) +
      '</div>' +
      '<div class="panel-actions"><button class="btn" data-view="system">Betrieb prüfen</button></div></section>';

    const decisionItems = [];
    if (Number.isInteger(approvals) && approvals > 0) decisionItems.push({title: approvals + ' offene Freigaben', meta:'Publishing/Workflow/Approval-Queue', view:'decisions', sev:'orange'});
    if (Number.isInteger(dead) && dead > 0) decisionItems.push({title: dead + ' Dead-letter Jobs', meta:'Betrieb / Job-Queue', view:'jobs', sev:'red'});
    if (incidents?.length) incidents.slice(0,3).forEach(i => decisionItems.push({title: i.title || i.type || 'Incident', meta:'Sicherheit/Betrieb', view:'risks', sev:'red'}));
    const decisions = '<section class="panel"><div class="panel-head"><h2><span class="panel-icon" aria-hidden="true">☑</span> Entscheidungszentrale</h2><button class="btn ghost" data-view="decisions">Alle anzeigen</button></div>' +
      (decisionItems.length ? '<div class="decision-list">' + decisionItems.map(it => '<div class="decision-item"><div><div class="decision-title">'+esc(it.title)+'</div><div class="decision-meta">'+esc(it.meta)+'</div></div><div class="decision-actions"><span class="tag '+(it.sev==='red'?'red':'orange')+'">Offen</span><button class="btn" data-view="'+esc(it.view)+'">Öffnen</button></div></div>').join('') + '</div>' : '<div class="exception-empty">Keine offenen Entscheidungen erkannt. <span class="sub">(nur abgefragte Quellen)</span></div>') +
      '</section>';
    const bizIcon = (cls, path) => '<span class="biz-icon '+cls+'" aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16" fill="none">'+path+'</svg></span>';
    const bizIcons = {
      aff: bizIcon('aff','<path d="M3 11l3-3 2.5 2.5L13 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M10 6h3v3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'),
      cre: bizIcon('cre','<path d="M8 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-4.2 5c0-2 1.8-3.2 4.2-3.2s4.2 1.2 4.2 3.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'),
      cli: bizIcon('cli','<path d="M4 4.5l7 3.5-7 3.5V4.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M11 4v8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>'),
      kdp: bizIcon('kdp','<path d="M4 3.5h6l2 2V12.5H4z" stroke="currentColor" stroke-width="1.2"/><path d="M10 3.5V6h2M6 8h4M6 10h4" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>'),
    };
    const bizRow = (icon, name, value, note, view) => '<div class="owner-business-card" data-view="'+esc(view)+'" role="button" tabindex="0">'+icon+'<div class="biz-copy"><div class="biz-name">'+esc(name)+'</div><div class="biz-rev">'+esc(value)+'<small>Umsatz (Monat)</small></div></div><div class="biz-status"><span class="biz-dot gray"></span><span>'+esc(note)+'</span></div></div>';
    const businesses = '<section class="panel"><div class="panel-head"><h2><span class="panel-icon" aria-hidden="true">◈</span> Geschäftsbereiche — Performance MTD</h2><button class="btn ghost" data-view="business">Alle anzeigen</button></div><div class="owner-business">' +
      bizRow(bizIcons.aff,'Affiliate', revenue.text, 'Eingang unbestätigt', 'radar') +
      bizRow(bizIcons.cre,'Creator', '—', 'Eingang unbestätigt', 'creators') +
      bizRow(bizIcons.cli,'Clipping', '—', 'Eingang unbestätigt', 'clipping') +
      bizRow(bizIcons.kdp,'Amazon KDP', '—', 'GEPLANT · Noch nicht angebunden', 'kdp') +
      '</div></section>';

    const agentCenter = (activeAgents === null ? '—' : String(activeAgents));
    const agentSub = (activeAgents === null ? 'UNBEKANNT' : 'aktiv');
    const ring = '<div class="agent-ring" role="img" aria-label="Agentenstatus unbekannt oder leer"><svg viewBox="0 0 42 42" width="112" height="112"><circle cx="21" cy="21" r="15.9" fill="none" stroke="#23263a" stroke-width="3.8"></circle><circle cx="21" cy="21" r="15.9" fill="none" stroke="#6d4db4" stroke-width="3.8" stroke-dasharray="0 100" stroke-linecap="round"></circle></svg><div class="agent-ring-center"><b>'+esc(agentCenter)+'</b><span>'+esc(agentSub)+'</span></div></div>';
    const team = '<section class="panel"><h2><span class="panel-icon" aria-hidden="true">◉</span> KI-Mitarbeiter</h2><div class="agent-overview">'+ring+'<div class="agent-legend"><div><span class="dot green"></span>Produktiv <b>'+(activeAgents===null?'—':activeAgents)+'</b></div><div><span class="dot blue"></span>In Arbeit <b>—</b></div><div><span class="dot orange"></span>In Prüfung <b>—</b></div><div><span class="dot gray"></span>Pausiert <b>'+(totalAgents!==null && activeAgents!==null ? Math.max(0,totalAgents-activeAgents) : '—')+'</b></div></div></div>' +
      (agentsArr && agentsArr.length ? '<div class="sub">Agenten aus /api/agents. Keine erfundenen Aktivitäten.</div>' : '<div class="sub">Keine Agenten geladen oder keine erfasst. Verteilung unbekannt.</div>') +
      '<div class="panel-actions"><button class="btn" data-view="agents">Übersicht</button></div></section>';

    const taskRows = (tasksArr || []).slice(0,5).map(t => {
      const st = t.status || 'unknown';
      const pillCls = st === 'completed' || st === 'done' ? 'green' : (st === 'running' || st === 'in_progress' ? 'blue' : (st === 'blocked' ? 'orange' : ''));
      return '<li class="task-row"><span class="task-check" aria-hidden="true"></span><span class="task-name">'+esc(t.title || t.name || t.id || 'Task')+'</span><span class="task-pill '+pillCls+'">'+esc(st)+'</span></li>';
    }).join('');
    const tasksToday = '<section class="panel"><h2><span class="panel-icon" aria-hidden="true">☑</span> Aufgaben heute</h2>' +
      '<div class="sub panel-sub-spaced">Erfasst: '+(taskCount===null?'— UNBEKANNT':taskCount)+' · Laufend: '+(runningTasks===null?'—':runningTasks)+'</div>' +
      (taskRows ? '<ul class="task-list">'+taskRows+'</ul>' : '<div class="exception-empty">Keine Agent-Tasks geladen.</div>') +
      '<div class="panel-actions"><button class="btn" data-view="agents">Alle Aufgaben</button></div></section>';
    // Unknown progress must remain visually neutral (no filled bar / no implied achievement).
    const goals = '<section class="panel"><h2><span class="panel-icon" aria-hidden="true">◎</span> Ziele &amp; Meilensteine</h2>' +
      '<div class="sub">Zielerreichung</div><div class="progress-bar is-unknown" aria-label="Zielerreichung unbekannt"><span></span></div><div class="sub progress-note">— UNBEKANNT (keine Ziele erfasst)</div>' +
      '<ul class="exception-list goals-list"><li class="exception-item"><span class="dot gray"></span><span>Keine Meilensteine im Backend gespeichert.</span></li></ul>' +
      '<div class="panel-actions"><button class="btn" data-view="strategy">Ziele öffnen</button></div></section>';

    return '<section class="owner-command">' +
      '<div class="heading owner-command-heading"><div class="sub">Heute im Überblick · verifizierte Workspace-Daten</div><button class="btn ghost" data-action="refresh" aria-label="Aktualisieren">↻ Aktualisieren</button></div>' +
      kpis +
      '<div class="owner-command-row"><section class="panel"><h2><span class="panel-icon" aria-hidden="true">⌁</span> Geschäftsentwicklung</h2><div class="sub">Erfasste Affiliate-Provisionen (gesamt, nicht MTD): '+esc(revenue.text)+' · '+esc(revenue.note)+'</div>'+chart+'<div class="panel-actions"><button class="btn" data-view="analytics">Analysen öffnen</button></div></section>'+exceptionHtml+'</div>' +
      '<div class="owner-command-row row-decisions">'+decisions+businesses+'</div>' +
      '<div class="owner-command-row bottom">'+team+tasksToday+goals+'</div>' +
      '</section>';
    if (d.stop?.active !== false) exceptions.push(d.stop?.active === true ? "STOP aktiv – keine autonome Ausführung freigeben." : "STOP-Status unbekannt – keine Freigabe ableiten.");
    if (Number.isInteger(approvals) && approvals > 0) exceptions.push(approvals + " offene Freigaben");
    if (Number.isInteger(dead) && dead > 0) exceptions.push(dead + " Dead-letter Jobs");
    if (incidents?.length) exceptions.push(incidents.length + " offene Incidents");
    if (!Number.isInteger(approvals) || !Number.isInteger(dead) || !incidents) exceptions.push("Ausnahmedaten unvollständig – UNBEKANNT");
    const kpis = '<div class="stats owner-kpis">'+[["Umsatz MTD","—","UNBEKANNT","€"],["Gewinn MTD","—","UNBEKANNT","↗"],["Zielerreichung","—","UNBEKANNT","◎"],["Aktive KI-Mitarbeiter","—","UNBEKANNT","◇"]].map(([label,value,note,symbol])=>'<article class="stat"><div class="stat-label">'+label+'<span class="symbol" aria-hidden="true">'+symbol+'</span></div><div class="value">'+value+'</div><div class="sub">'+note+'</div></article>').join("")+'</div>';
    const situation = '<section class="panel owner-exceptions"><h2>Aktuelle Lage · Exception Inbox</h2>' + (exceptions.length ? '<ul>'+exceptions.map(x=>'<li>'+escape(x)+'</li>').join("")+'</ul>' : '<p>Keine Ausnahmen in den abgefragten Daten.</p>') + '<button class="btn" data-view="agents">Betrieb prüfen</button></section>';
    const decisions = '<section class="panel"><h2>Entscheidungszentrale</h2><div class="owner-decision-count"><strong>'+count(approvals)+'</strong><span>Offene Freigaben</span></div><p>Dead-letter Jobs: '+count(dead)+'</p><p>Offene Incidents: '+count(incidents?.length)+'</p><p>Workflows: '+count(d.summary?.summary?.workflows)+'</p><p>Einzelfreigaben werden im bestehenden Freigabeprozess geprüft.</p><button class="btn" data-view="calendar">Publishing-Freigaben</button></section>';
    const businesses = '<section class="panel"><h2>Geschäftsbereiche</h2><div class="owner-business">'+[["UGC Affiliate","radar"],["Creator Revenue","youtube"],["Clipping","clipping"]].map(([label,view])=>'<button class="btn" data-view="'+view+'">'+label+' · Details</button>').join("")+'<div class="stat">Amazon KDP · GEPLANT</div></div></section>';
    const agents = Array.isArray(d.agents?.agents) ? d.agents.agents.length : null;
    const tasks = Array.isArray(d.agentTasks?.tasks) ? d.agentTasks.tasks.length : null;
    const team = '<div class="grid owner-command-row owner-team-row"><section class="panel"><h2>KI-Mitarbeiter</h2><p>Erfasste Agenten: '+count(agents)+'</p><p>Aktive Ausführung: — · UNBEKANNT</p><button class="btn" data-view="agents">Agentenübersicht</button></section><section class="panel"><h2>Aufgaben heute</h2><p>Erfasste Agentenaufgaben (gesamt): '+count(tasks)+'</p><p>Heute fällig: — · UNBEKANNT</p><button class="btn" data-view="agents">Alle Aufgaben</button></section><section class="panel"><h2>Ziele &amp; Meilensteine</h2><p>Zielerreichung: — · UNBEKANNT</p><p>Keine bestätigten Meilensteindaten in dieser Ansicht.</p><button class="btn" data-view="analytics">Analysen öffnen</button></section></div>';
    return '<section class="owner-command"><div class="heading"><div><h1>Kommandozentrale</h1><p>Workspace-Daten und operative Entscheidungen</p></div><button class="btn" data-action="refresh">Aktualisieren</button></div>'+kpis+'<div class="grid owner-command-row"><section class="panel"><h2>Geschäftsentwicklung</h2><p>Erfasste Affiliate-Provisionen (gesamt, nicht MTD): '+commissionLabel+'</p><div class="owner-chart-empty" role="img" aria-label="Keine bestätigte Zeitreihe verfügbar"><span>Umsatz- und Gewinnverlauf</span><strong>Keine bestätigte Zeitreihe</strong><small>UNBEKANNT · Keine Beispieldaten</small></div><button class="btn" data-view="analytics">Analysen öffnen</button></section>'+situation+'</div><div class="grid owner-command-row">'+decisions+businesses+'</div>'+team+'<section class="panel owner-quick"><h2>Schnellzugriff</h2><div><button class="btn" data-view="radar">Produkt-Radar</button><button class="btn" data-view="campaigns">Kampagnen</button><button class="btn" data-view="calendar">Freigaben</button><button class="btn" data-view="ai-chat">KI-Assistent</button></div></section></section>';
  }
  return { shell, bind, overview };
})();
