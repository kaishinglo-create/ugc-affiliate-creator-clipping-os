/**
 * Isolated STOP configuration for automated tests.
 *
 * The production repository flag stays untouched. Every test process points
 * the authoritative gate at a nonexistent temporary file; tests that verify
 * STOP behaviour override `UGC_STOP_FILE` themselves with their own file.
 */
const isolated = `/tmp/opencode/ugc-stop-inert-${process.pid}`;
if (!process.env.UGC_STOP_FILE) process.env.UGC_STOP_FILE = isolated;
