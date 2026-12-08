/* Owner Cockpit: presentation only. app.js owns authentication, API, routing and actions. */
function ownerCockpitStatus(data, user, workspace, loading, error) {
  const valid = Boolean(user && workspace && !loading && !error);
  const blockers = valid && data.publishingOverview?.queue?.blockers;
  return {
    workspace: user && workspace ? String(workspace) : "UNBEKANNT",
    stop: Array.isArray(blockers) && blockers.includes("KILL_SWITCH_ACTIVE") ? "AKTIV (Publishing)" : "UNBEKANNT",
    health: valid && data.systemStatus?.db === true ? "Datenbank erreichbar" : "UNBEKANNT"
  };
}
function ownerCockpitShell(state) {
  const workspace = state.workspaces.find(w => w.id === state.workspaceId);
  const status = ownerCockpitStatus(state.data, state.user, workspace?.name || state.workspaceId, state.loading, state.error);
  for (const [id, value] of [["owner-workspace","Workspace: "+status.workspace],["owner-stop","STOP: "+status.stop],["owner-health","System: "+status.health]]) {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  }
}
function ownerCockpitExceptions(data, loading, error) {
  const p = data.publishingOverview;
  if (loading || error || !p || !Array.isArray(p.queue?.blockers) || !Array.isArray(p.approvals)) return '<section class="panel"><h2>Exception Inbox</h2><p>UNBEKANNT — Daten nicht vollständig verifiziert.</p></section>';
  const items = p.queue.blockers.map(b => '<li>'+esc(b)+'</li>').join("");
  const pending = p.approvals.filter(a => String(a.status).toLowerCase() === "pending").length;
  return '<section class="panel"><h2>Exception Inbox</h2><ul>'+items+'</ul><p>Offene Publishing-Freigaben (geladene Liste): '+pending+'</p><p class="sub">Nur Publishing-Ausschnitt; keine Aussage über globale Systemgesundheit.</p><button class="btn" data-view="calendar">Decision Center öffnen</button></section>';
}
