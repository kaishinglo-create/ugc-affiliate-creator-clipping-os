# Supabase media storage — proposed pilot

Verified 2026-12-09: https://supabase.com/pricing and https://supabase.com/docs/guides/storage/uploads/file-limits. Free: 1 GB storage, 50 MB per file, 5 GB uncached and 5 GB cached monthly egress; inactivity pause possible. Neon remains authoritative. No paid upgrade.

Private bucket ugc-media; keys workspace/job/random-object-id. Backend authorizes workspace membership and job ownership before issuing short-lived signed URLs. Never expose service-role credentials. No public bucket or arbitrary URL proxy. Worker receives scoped access only. Validate media type, byte size and checksum; no overwrite. Store object key, checksum, bytes and lifecycle in Neon. Proposed pilot limits: 40 MB/object, 800 MB total, 4 GB uncached monthly transfer, including reserved in-flight usage. Fail closed on missing quota evidence; reconcile actual provider usage. Retain intermediate files for 24 hours only, final exports until explicit deletion or approved retention policy. No automatic deletion of originals.

Acceptance: private bucket access denial, cross-workspace denial, expiry, concurrent quota reservations, interrupted upload recovery, real render export and download. Storage adapter remains replaceable. Free plan unsuitable for long raw footage above 50 MB. No account or bucket provisioned; credentials and live integration pending.
