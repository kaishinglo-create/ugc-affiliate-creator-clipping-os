#!/usr/bin/env node
// Run only after "npm run build"; observe explicit workspace IDs with the app DB role.
// This script never starts workers, changes quotas, repairs jobs or publishes content.
import { operationsSnapshot, closeOperationsConnection } from '../dist/src/phase-j-capacity.js';

const ids = process.argv.slice(2);
if (!ids.length || ids.some(id => !/^[A-Za-z0-9_-]{1,64}$/.test(id))) {
  console.error('Usage: node --env-file=.env scripts/phase-j-status.mjs WORKSPACE_ID [WORKSPACE_ID ...]');
  process.exitCode = 64;
} else {
  try {
    const report = await operationsSnapshot(ids);
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    // Do not dump stack traces, SQL error details or credentials.
    console.error('PHASE_J_OBSERVATION_FAILED');
    process.exitCode = 1;
  } finally {
    await closeOperationsConnection();
  }
}
