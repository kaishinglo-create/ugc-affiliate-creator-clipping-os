# Agnes provider — staged integration
Upstream: https://github.com/lcy362/agnes-video-generator/tree/v8.2.5

The internal adapter uses the documented single-shot free preset. Disabled by default.
Set AGNES_ENABLED=true and AGNES_WORKER_URL only after a dedicated private v8.2.5 worker has been verified. Store AGNES_API_KEY on that worker, not in Git or the browser.
The upstream default preset is not a contractual price guarantee. Verify pricing, commercial rights and model configuration before enabling. Never expose the worker publicly or allow configuration changes by tenants.
Do not retry ambiguous POST failures automatically. Persist task IDs and workspace ownership before exposing task status or cancellation. STOP blocks submission; cancellation must remain available.
Remaining gates: durable job ownership, approval and audit integration, worker-side model enforcement, asset ingestion, cockpit UI, image/multiscene support, live tests and commercial rights. No production enablement until these pass.
