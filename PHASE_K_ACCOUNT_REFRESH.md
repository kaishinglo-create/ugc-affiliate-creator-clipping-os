# Account refresh scheduler (K.2)

Opt-in foreground loop: ACCOUNT_REFRESH_ENABLED=1 bash scripts/account-refresh-loop.sh WORKSPACE_ID (after build). Explicit workspace IDs only; do not activate while STOP exists. YouTube only. Reservations are serialized by workspace row lock; 5 attempts per scan, 48 per rolling day, 15-minute per-account reservation cooldown, including failures/crashes. Only active accounts expiring in the next 10 minutes are considered. No provider credentials are logged. No live execution during CI.

Limitations: cooldown is fixed, not exponential; reservation is not a renewable lease. Manual refresh can overlap scheduled refresh; existing credential CAS prevents stale writes but not duplicate provider calls. Scheduler requires audit history retention for budget enforcement. Verify AuditEvent JSON field and database integration before merge. External live validation, TikTok/Instagram and dashboard remain pending.
