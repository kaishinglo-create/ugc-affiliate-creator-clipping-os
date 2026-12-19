# AWS Render Worker — vorbereitet, nicht bereitgestellt

Diese Dateien beschreiben einen bedarfsgesteuerten Worker für Remotion/FFmpeg. Es wurden **keine** AWS-Ressourcen erzeugt, keine Credentials verwendet und keine kostenpflichtigen Aktionen ausgelöst.

Voraussetzungen für Aktivierung (jeweils eigene Owner-Freigabe):
1. AWS-Spend/Freigabe inkl. Guthabenprüfung.
2. STOP-/Approval-Gate unverändert; Jobs nur über bestehende `Job`-Queue mit Workspace-/Lease-Fencing.
3. Migration des lokalen Renderpfads (`src/remotion-render.ts`) in den Worker ohne zweite Queue.
4. Kostenmessung pro Job und automatische Beendigung nach `maxRuntimeMinutes`.
5. Kein Dauerbetrieb, keine parallelen Full-Renders auf lokaler Hardware.
