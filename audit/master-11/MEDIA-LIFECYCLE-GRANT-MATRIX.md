# Media Lifecycle Grant Matrix (prepared, NOT applied)

## Before (observed)
- Table public."MediaReservation" owner: ugc_migrator; RLS on+forced.
- Table grants: ugc_test_migrator DELETE/INSERT/SELECT/UPDATE (pre-existing).
- Policies: owner_insert (INSERT, ugc_migrator, workspace CHECK); workspace_isolation (SELECT, PUBLIC, workspace USING).
- Functions: reserve_media_buffer(owner ugc_migrator, SECURITY DEFINER). finalize/release do not exist.

## Intended after (if applied by correct role)
- Add policy MediaReservation_definer_update (UPDATE, ugc_migrator, workspace USING+CHECK) — authorized by UGC-OWNER-M11-MEDIA-005.
- Add finalize_media_buffer(text,text), release_media_buffer(text,text,text) owned by ugc_migrator, SECURITY DEFINER, fixed search_path.
- REVOKE ALL ... FROM PUBLIC on both new functions.
- Stage C only: GRANT EXECUTE on both to ugc_test_runtime only.
- No direct table INSERT/UPDATE/DELETE grants added. No PUBLIC update. No shared role attribute/membership changes.

## Actual after
- NOT APPLIED. Connected role ugc_test_migrator cannot create ugc_migrator-owned definer objects; fail-closed.
