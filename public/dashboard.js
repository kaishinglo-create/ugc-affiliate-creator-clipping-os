/* Owner Cockpit presentation helpers. Authentication, API and routing remain in app.js. */
globalThis.ownerCockpit = (() => {
  function shell(session, workspace, snapshot) {
    const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
    const data = session && snapshot && snapshot.workspaceId === workspace?.id ? snapshot : null;
    set("owner-workspace", "Workspace: " + (session && workspace ? workspace.name : "UNBEKANNT"));
    set("owner-stop", "STOP: " + (data?.stop?.active === true ? "AKTIV" : data?.stop?.active === false ? "NICHT AKTIV" : "UNBEKANNT"));
    set("owner-health", "System: " + (data?.status?.db === true ? "DB erreichbar" : data?.status?.db === false ? "DB gestört" : "UNBEKANNT"));
    const stop = document.getElementById("owner-stop");
    if (stop) stop.dataset.truth = data?.stop?.active === false ? "clear" : "warning";
    // Show/hide STOP control buttons based on stop state
    const control_container = document.getElementById('owner-stop-control');
    const btn_deactivate = document.getElementById('stop-deactivate');
    const btn_activate = document.getElementById('stop-activate');

    if (control_container && btn_deactivate && btn_activate) {
      const is_active = data?.stop?.active === true;
      const is_inactive = data?.stop?.active === false;

      const role = session && workspace ? workspace.role : null;
      const can_activate = role === 'OWNER' || role === 'ADMIN';
      const can_deactivate = role === 'OWNER';
      btn_deactivate.hidden = !(is_active && can_deactivate);
      btn_activate.hidden = !(is_inactive && can_activate);
      control_container.hidden = btn_deactivate.hidden && btn_activate.hidden;
    }
  }
  function bind() {
    const toggle = document.getElementById("owner-assistant-toggle");
    const panel = document.getElementById("owner-assistant");
    if (toggle && panel) toggle.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
    });
    if (panel && toggle) panel.addEventListener("click", e => {
      if (e.target.closest("[data-view]")) { panel.hidden = true; toggle.setAttribute("aria-expanded", "false"); }
    });
  }
  function overview(snapshot, escape) {
    const d = snapshot || {};
    const count = v => Number.isInteger(v) && v >= 0 ? escape(v) + " · IST" : "— · UNBEKANNT";
    const commission = d.revenue?.totalCommissionCents;
    const commissionLabel = Number.isSafeInteger(commission) ? escape((commission / 100).toFixed(2)) + " · IST (100 Cent = 1 Währungseinheit)" : "— · UNBEKANNT";
    const approvals = d.summary?.summary?.pendingApprovals;
    const incidents = Array.isArray(d.incidents?.incidents) ? d.incidents.incidents.filter(x => x.status === "open") : null;
    const dead = d.operations?.operations?.jobs?.deadLetter;
    const exceptions = [];
    if (d.stop?.active !== false) exceptions.push(d.stop?.active === true ? "STOP aktiv – keine autonome Ausführung freigeben." : "STOP-Status unbekannt – keine Freigabe ableiten.");
    if (Number.isInteger(approvals) && approvals > 0) exceptions.push(approvals + " offene Freigaben");
    if (Number.isInteger(dead) && dead > 0) exceptions.push(dead + " Dead-letter Jobs");
    if (incidents?.length) exceptions.push(incidents.length + " offene Incidents");
    if (!Number.isInteger(approvals) || !Number.isInteger(dead) || !incidents) exceptions.push("Ausnahmedaten unvollständig – UNBEKANNT");
    const kpis = '<div class="stats owner-kpis">'+[["Umsatz MTD","—","UNBEKANNT","€"],["Gewinn MTD","—","UNBEKANNT","↗"],["Zielerreichung","—","UNBEKANNT","◎"],["Aktive KI-Mitarbeiter","—","UNBEKANNT","◇"]].map(([label,value,note,symbol])=>'<article class="stat"><div class="stat-label">'+label+'<span class="symbol" aria-hidden="true">'+symbol+'</span></div><div class="value">'+value+'</div><div class="sub">'+note+'</div></article>').join("")+'</div>';
    const situation = '<section class="panel owner-exceptions"><h2>Aktuelle Lage · Exception Inbox</h2>' + (exceptions.length ? '<ul>'+exceptions.map(x=>'<li>'+escape(x)+'</li>').join("")+'</ul>' : '<p>Keine Ausnahmen in den abgefragten Daten.</p>') + '<button class="btn" data-view="agents">Betrieb prüfen</button></section>';
    const decisions = '<section class="panel"><h2>Entscheidungszentrale</h2><div class="owner-decision-count"><strong>'+count(approvals)+'</strong><span>Offene Freigaben</span></div><p>Dead-letter Jobs: '+count(dead)+'</p><p>Offene Incidents: '+count(incidents?.length)+'</p><p>Workflows: '+count(d.summary?.summary?.workflows)+'</p><p>Einzelfreigaben werden im bestehenden Freigabeprozess geprüft.</p><button class="btn" data-view="calendar">Publishing-Freigaben</button></section>';
    const businesses = '<section class="panel"><h2>Geschäftsbereiche</h2><div class="owner-business">'+[["UGC Affiliate","radar"],["Creator Revenue","youtube"],["Clipping","clipping"]].map(([label,view])=>'<button class="btn" data-view="'+view+'">'+label+' · Details</button>').join("")+'<div class="stat">Amazon KDP · GEPLANT</div></div></section>';
    const ai = d.ai;
    const budget = ai?.error ? null : ai?.budget;
    const aiState = !ai ? "UNBEKANNT" : ai.error ? "STATUS BEEINTRÄCHTIGT" : ai.mode === "off" ? "DEAKTIVIERT" : ai.budget?.remaining === 0 ? "BUDGET ERSCHÖPFT / DEAKTIVIERT" : ai.configured === true ? "KONFIGURIERT (nicht live geprüft)" : ai.configured === false ? "NICHT KONFIGURIERT / DEAKTIVIERT" : "UNBEKANNT";
    const engine = d.engine?.engine;
    const engineState = typeof engine?.running !== "boolean" ? "UNBEKANNT" : engine.running ? "LÄUFT" : engine.enabled === false ? "DEAKTIVIERT" : "NICHT GESTARTET";
    const events = Array.isArray(d.security?.events) ? d.security.events : null;
    const security = events === null ? '<p>UNBEKANNT · Sicherheitsereignisse nicht verfügbar.</p>' : events.length === 0 ? '<p>Keine Sicherheitsereignisse zurückgegeben.</p>' : '<ul>'+events.slice(0,5).map(event=>'<li>'+escape(event.type || "Ereignis")+' · '+escape(event.result || "UNBEKANNT")+' · '+escape(event.createdAt || "Zeit unbekannt")+'</li>').join("")+'</ul>';
    const operational = '<div class="grid owner-command-row"><section class="panel"><h2>Operativer Status</h2><p>Automatisierung: '+escape(engineState)+'</p><p>KI: '+escape(aiState)+'</p><p>Provider: '+escape(typeof ai?.provider === "string" ? ai.provider : "UNBEKANNT")+'</p><p>KI-Budget verbleibend (Anfragen / UTC-Tag): '+count(budget?.remaining)+'</p><p>Der Status prüft keine externe Provider-Verbindung und startet keine KI-Anfrage.</p><button class="btn" data-view="setup">Konfiguration prüfen</button></section><section class="panel"><h2>Letzte Sicherheitsereignisse</h2>'+security+'<p>Die API liefert maximal 50 Ereignisse; hier werden die letzten fünf angezeigt.</p></section></div>';
    const agents = Array.isArray(d.agents?.agents) ? d.agents.agents.length : null;
    const tasks = Array.isArray(d.agentTasks?.tasks) ? d.agentTasks.tasks.length : null;
    const team = '<div class="grid owner-command-row"><section class="panel"><h2>KI-Mitarbeiter</h2><p>Erfasste Agenten: '+count(agents)+'</p><div class="owner-team-empty"><span class="owner-ring" aria-hidden="true"></span><div><strong>Aktive Ausführung</strong><p>— · UNBEKANNT</p></div></div><button class="btn" data-view="agents">Agentenübersicht</button></section><section class="panel"><h2>Aufgaben und Ziele</h2><p>Erfasste Agentenaufgaben: '+count(tasks)+'</p><p>Zielerreichung und heutige Fälligkeiten: — · UNBEKANNT</p><button class="btn" data-view="agents">Agentenaufgaben</button> <button class="btn" data-view="calendar">Kalender</button> <button class="btn" data-view="ai-chat">KI-Assistent</button></section><section class="panel"><h2>Ziele &amp; Meilensteine</h2><p>Keine bestätigten Zielwerte verfügbar.</p><p>UNBEKANNT · Keine Beispieldaten</p></section></div>';
    return '<section class="owner-command"><div class="heading"><div><h1>Kommandozentrale</h1><p>Workspace-Daten und operative Entscheidungen</p></div><button class="btn" data-action="refresh">Aktualisieren</button></div>'+kpis+'<div class="grid owner-command-row"><section class="panel"><h2>Geschäftsentwicklung</h2><p>Erfasste Affiliate-Provisionen (gesamt, nicht MTD): '+commissionLabel+'</p><div class="owner-chart-empty" role="img" aria-label="Keine bestätigte Zeitreihe verfügbar"><span>Umsatz- und Gewinnverlauf</span><strong>Keine bestätigte Zeitreihe</strong><small>UNBEKANNT · Keine Beispieldaten</small></div><button class="btn" data-view="analytics">Analysen öffnen</button></section>'+situation+'</div><div class="grid owner-command-row">'+decisions+businesses+'</div>'+operational+team+'<section class="panel owner-quick"><h2>Schnellzugriff</h2><div><button class="btn" data-view="radar">Produkt-Radar</button><button class="btn" data-view="campaigns">Kampagnen</button><button class="btn" data-view="calendar">Freigaben</button><button class="btn" data-view="ai-chat">KI-Assistent</button></div></section></section>';
  }
  return { shell, bind, overview };
})();
