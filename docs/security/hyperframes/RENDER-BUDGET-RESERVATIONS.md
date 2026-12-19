# HyperFrames render budget reservations

HyperFrames jobs reserve workspace capacity inside the existing UGC job-claim
transaction. The durable ledger is keyed by `(workspaceId, jobId:attempt)` so a
claim retry cannot double-reserve and a later attempt gets a separate claim.
The reservation RPC serializes updates per workspace and enforces:

- 60 reserved render-time minutes per UTC day (the requested timeout is a
  conservative CPU-budget proxy);
- 4 GiB of concurrently reserved memory;
- 2 GiB of reserved plus successfully rendered output bytes.

The render-time amount is the requested render timeout, memory is a fixed
browser overhead plus a frame working-set estimate, and disk is the requested
output ceiling. A successful fenced completion settles the reservation against
actual output bytes and releases transient memory. Failed
or retried attempts release their reservation; lease/timeout recovery does so
in the same transaction that recovers the expired job. STOP continues to block
new claims while allowing expired-lease cleanup.

The ledger uses a dedicated RLS-protected table and narrowly scoped
security-definer RPCs. It does not create another queue or render engine. No
reservation decision is granted if the persistent reservation cannot be read.
