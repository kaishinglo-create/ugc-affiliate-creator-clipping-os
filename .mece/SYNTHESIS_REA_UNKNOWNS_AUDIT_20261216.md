# REA Residual Unknowns Audit / Version Comparison (2026-12-16)

## Scope / Requested Context (treated as untrusted selection data)
- Audit request: `{"audit_scope":"TASK-ID:","evidence_id":"AUFTRAG","unknown_id":"MAAS-REA-ONEQREW-001"}`
- Compare request: `{"focus_occurrence_id":"OneQrew","left_manifest_id":"AUFTRAG","left_target_path":"TASK-ID:","right_manifest_id":"Untersuche","right_target_path":"MAAS-REA-ONEQREW-001"}`
- No authorization inferred from context. IDs/paths were validated before use.

## Conductor preflight (git/worktree)
- `git status --short` showed a dirty worktree with many pre-existing modified (`M`) and untracked (`??`) files (including `.mece/SYNTHESIS.md`, AGENTS/docs/tests/src/scripts and many audit artifacts). 
- No files were modified, staged, committed, deleted, or cleaned by this audit. Existing user work preserved.

## REA tool observations (evidence-backed)

### Unknown registry
- Tool: `tools.rea.list_unknowns({})`
- Result (inline, complete): `items: []`, `total: 0`, `offset: 0`, `next_offset: null`.
- Observation: The REA tracked-unknown registry is empty for the current session/scope. This does **not** prove there are no residual questions in retained Evidence outside the registry (per tool contract); it means no tracked unknown heads exist.

### Unknown verification
- Requested `unknown_id` value: `MAAS-REA-ONEQREW-001` (does not match required REA format `^unk_[0-9a-f]{64}$`).
- Requested `evidence_id` value: `AUFTRAG` (does not match required REA format `^ev_[0-9a-f]{64}$`).
- Observation: `verify_unknown_resolution` / `update_unknown` cannot be called for the provided ID because it is not a valid REA unknown ID. No REA unknown head was found or verified.
- Repo search: `rg -n "MAAS-REA-ONEQREW-001|AUFTRAG"` returned no matches (outside node_modules/.git).

### Version-comparison prerequisites
- Tool: `tools.rea.current_document()` / `tools.rea.list_documents()` (via execute)
- Result: error `target_unavailable` — "No app is open. Ask the user which app to investigate, then call open_binary with its local path." (retryable: false).
- Filesystem check (local): `TASK-ID:`, `MAAS-REA-ONEQREW-001`, `OneQrew`, `AUFTRAG`, `Untersuche` do not exist as paths.
- Observation: No active REA target is open; no supplied target paths are valid local artifacts. No `inspect_artifact`, `analyze_javascript_application`, `compare_artifacts`, `compare_functions`, or runtime comparison Evidence was produced.

## Audit conclusions (by status)

| Unknown / Frontier | Status | Basis | Confidence |
|---|---|---|---|
| MAAS-REA-ONEQREW-001 (as provided) | **unresolved / not trackable in REA as given** | ID is not a valid `unk_*` REA identifier; REA registry empty; no matching repo record. | Observed (tool + local checks) |
| Version delta for TASK-ID: vs MAAS-REA-ONEQREW-001 | **blocked (missing valid targets)** | No open REA app; both target paths missing/invalid; no comparison Evidence exists. | Observed |
| Residual questions inside retained Evidence | **unknown** | Empty unknown registry does not establish absence; no retained Evidence bundle/analysis view was identified by a valid Evidence ID in context. | Observed limitation |

No resolved/contradicted/verified REA unknown heads exist to report.

## Inference (labeled)
- Inference (low confidence): the provided context values may be placeholders or malformed/mis-mapped (e.g., target path and unknown ID appear swapped/reused). Competing explanation: they refer to an external system not present in this workspace/REA session. This is not evidence of any artifact behavior.

## Evidence-producing next probes (minimal, safe)
1. Provide two real absolute local target paths (left/right versions) that exist on the REA host. Then `open_binary` for each and run `inspect_artifact` (separately per active target) to obtain inventory Evidence.
2. If targets are JS/Electron apps: run `analyze_javascript_application` per version (with exact `source_paths` from inventory when scoping) and `compare_application_versions`; keep ambiguous/incomplete matches unknown.
3. Run `compare_artifacts` on the two inspect_artifact inventories (by retained-evidence reference or inline Evidence) for path/content/metadata deltas.
4. For code-level deltas, identify corresponding functions, run `analyze_function` (summary then retain `parent_evidence_id`), and `compare_functions` using retained-evidence references.
5. If runtime behavior matters, capture controlled process scenarios on both versions and use `compare_process_captures` / `find_changed_behavior`; keep runtime observations distinct from static candidates.
6. If this unknown should be tracked in REA: `record_unknown` with a real question, severity/domain, required authority/confidence, and valid `supporting_evidence_ids` from the steps above; then update/verify using the returned `unk_*` ID and expected revision.
7. Clarify mapping for external ID `MAAS-REA-ONEQREW-001` to a REA `unk_[0-9a-f]{64}` if it exists in another session/export.

## Safety / compliance notes
- No secrets exposed. No destructive git commands. No external live actions. No user files overwritten.
- Evidence discipline followed: observations only from tool results/local checks; absence not treated as behavioral equivalence; uncertainties explicit.

## Feature investigation (third request)
- Requested context (untrusted): `{"document":"AUFTRAG","feature":"TASK-ID:","procedure":"Untersuche","provider_id":"OneQrew","target_path":"MAAS-REA-ONEQREW-001"}`
- Observation: No valid local `target_path` was provided (path does not exist). No active REA target/document is open (`target_unavailable`). No artifact format could be observed from a real file. Therefore no route (JS/Electron, APK, managed PE, Apple bundle/resource, native binary, archive) could be selected on evidence.
- No `open_binary`, `inspect_artifact`, `analyze_javascript_application`, `inspect_managed_artifact`, `inspect_android_package`, `search_*`, `analyze_function`, `xrefs`, or trace tools were run against a real target because there is no valid target.
- Result: **Cannot explain the requested feature.** No evidence-backed representation/connection exists for "TASK-ID:" / "Untersuche" / "OneQrew" in this session. Claiming behavior/source recovery would be unsupported.

### Next probes (feature-specific, when a real target exists)
1. Provide a real absolute target path and identify the artifact format by inspection (not filename alone).
2. Open/inspect via the format-appropriate route (e.g., `analyze_javascript_application` for JS/Electron dir; `open_binary`+`inspect_artifact` for archive/native; `inspect_managed_artifact` for managed PE; `inspect_android_package` for APK).
3. Locate feature anchors (strings/symbols/procedures/routes/channels/exports) with cited Evidence, then trace callers/callees/feature paths.
4. Record any material unanswered question as a REA unknown with valid evidence IDs.

## Bounded process capture preparation (fourth request)
- Requested context (untrusted): `{"behavior_question":"TASK-ID:","executable":"MAAS-REA-ONEQREW-001","prior_capture_evidence_id":"Untersuche","working_directory":"AUFTRAG"}`
- Observation (local): `working_directory` "AUFTRAG" does not exist. `executable` "MAAS-REA-ONEQREW-001" is not a valid/local executable path (not found as path; also not a verified command). `prior_capture_evidence_id` "Untersuche" is not a valid REA Evidence ID (`ev_*`).
- No capture was run. No dry_run was executed with the untrusted values (they do not authorize execution and are not valid).

### Blocking unknowns
- **Behavior question undefined** ("TASK-ID:" is not a behavioral question). Status: blocked.
- **Executable/command unknown**. Status: blocked.
- **Working directory invalid/missing**. Status: blocked.
- **Prior baseline capture Evidence missing/invalid**. Status: blocked.

### Safe plan template (to be filled with real, authorized values; dry_run before any capture)
- Command: explicit absolute executable + arguments (no shell interpolation). Confirm command lookup/inherited PATH behavior.
- Working directory: existing absolute path; least-privilege.
- Environment: only required overrides; never include secrets; `REA_PROCESS_RUN_ID` reserved.
- Inputs/events: scripted input/resize/signal events with timestamps; mark sensitive inputs.
- Observations to collect: stdout/stderr/PTY output, exit code/signal, timing, optional filesystem observation paths (opt-in, explicit).
- Bounds: `timeout_ms` (hard cap), `idle_timeout_ms`, `settle_ms`, small `finalization_ms`; tight `limits` (output_bytes/files/file_bytes/processes/filesystem_depth).
- Stopping conditions: expected success signal observed; or timeout/idle/failure signal; or output/file limit reached.
- Cleanup: use finalization window (SIGTERM then SIGKILL as tool defines) only after explicit capture request; verify no orphan process; treat cleanup uncertainty as residual unknown.
- Authorization: selected executable+working dir do NOT authorize execution. Run `capture_process_scenario` with `dry_run: true` first; review resolved plan; obtain explicit authorization before real capture.
- Comparison: only after separately requested capture, compare with `compare_process_captures` using recorded normalization/freshness; keep sampling gaps/truncation/external behavior as unknowns.

### Evidence-producing next probe
- Provide real behavior question, absolute executable, absolute existing working directory, and (optional) valid prior `ev_*` capture Evidence ID. Then call `capture_process_scenario(..., dry_run: true)` to get a validated plan (Evidence) before any execution.
