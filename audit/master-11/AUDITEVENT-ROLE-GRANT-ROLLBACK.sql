-- ROLLBACK (test DB only, ugc_v32_test). Revoke only grants added by O2.
REVOKE EXECUTE ON FUNCTION public.read_system_audit_events(text) FROM ugc_test_runtime;
REVOKE EXECUTE ON FUNCTION public.write_system_audit_event(text,text,text,text,text,jsonb) FROM ugc_test_runtime;
