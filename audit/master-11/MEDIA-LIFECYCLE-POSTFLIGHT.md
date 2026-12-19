# Media Lifecycle Postflight (O1)

Status: NOT EXECUTED (blocked no legitimate ugc_migrator execution path).

## Required postflight when executed
- current_user/session_user = ugc_migrator on ugc_v32_test@127.0.0.1:5432.
- finalize_media_buffer/release_media_buffer exist, owner ugc_migrator, SECURITY DEFINER, fixed search_path, no PUBLIC EXECUTE.
- Policy `MediaReservation_definer_update` exists (FOR UPDATE TO ugc_migrator, workspace USING+CHECK) and no other unintended policy changes.
- RLS/FORCE RLS remain enabled on MediaReservation.
- Only intended EXECUTE granted to ugc_test_runtime after stage C.
- Stufe D: lifecycle, RLS/rights, concurrency/race/quota, rollback/recovery, STOP/cancel evidence PASS.
