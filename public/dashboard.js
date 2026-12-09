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
    const control_container = document.querySelector('.owner-stop-control');
    const btn_deactivate = document.getElementById('stop-deactivate');
    const btn_activate = document.getElementById('stop-activate');
    const btn_clear = document.getElementById('stop-clear');

    if (control_container && btn_deactivate && btn_activate) {
      const is_active = data?.stop?.active === true;
      const is_inactive = data?.stop?.active === false;
      const is_unknown = data?.stop?.active === undefined || data?.stop?.active === null;

      btn_deactivate.style.display = is_active ? 'inline-block' : 'none';
      btn_activate.style.display = (is_inactive || is_unknown) ? 'inline-block' : 'none';
      if (btn_clear) {
        btn_clear.style.display = is_active ? 'inline-block' : 'none';
      }
      control_container.hidden = false;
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
    const approvals = d.summary?.summary?.pendingApprovals;
    const incidents = Array.isArray(d.incidents?.incidents) ? d.incidents.incidents.filter(x => x.status === "open") : null;
    const dead = d.operations?.operations?.jobs?.deadLetter;
    const exceptions = [];
    if (d.stop?.active !== false) exceptions.push(d.stop?.active === true ? "STOP aktiv – keine autonome Ausführung freigeben." : "STOP-Status unbekannt – keine Freigabe ableiten.");
    if (Number.isInteger(approvals) && approvals > 0) exceptions.push(approvals + " offene Freigaben");
    if (Number.isInteger(dead) && dead > 0) exceptions.push(dead + " Dead-letter Jobs");
    if (incidents?.length) exceptions.push(incidents.length + " offene Incidents");
    if (!Number.isInteger(approvals) || !Number.isInteger(dead) || !incidents) exceptions.push("Ausnahmedaten unvollständig – UNBEKANNT");
    return '<section class="panel owner-exceptions"><h2>Exception Inbox</h2>' + (exceptions.length ? '<ul>'+exceptions.map(x=>'<li>'+escape(x)+'</li>').join("")+'</ul>' : '<p>Keine Ausnahmen in den abgefragten Daten.</p>') + '<button class="btn" data-view="agents">Betrieb prüfen</button> <button class="btn" data-view="calendar">Publishing-Freigaben</button></section>' +
      '<div class="stats owner-kpis">'+[["Freigaben",approvals],["Dead-letter Jobs",dead],["Offene Incidents",incidents?.length],["Workflows",d.summary?.summary?.workflows]].map(([label,value])=>'<article class="stat"><div class="stat-label">'+label+'</div><div class="value">'+count(value)+'</div></article>').join("")+'</div>' +
      '<section class="panel"><h2>Geschäftsbereiche</h2><div class="owner-business">'+[["UGC Affiliate","radar"],["Creator Revenue","youtube"],["Clipping","clipping"]].map(([label,view])=>'<button class="btn" data-view="'+view+'">'+label+' · Details</button>').join("")+'<div class="stat">Amazon KDP · GEPLANT</div></div></section>';
  }
  return { shell, bind, overview };
})();
