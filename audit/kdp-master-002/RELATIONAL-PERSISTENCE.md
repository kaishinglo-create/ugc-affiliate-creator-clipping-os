# RELATIONAL PERSISTENCE

## Current runtime
- Active: `OperationalPolicy` JSON key `kdp_department_foundation_v1` (workspace-isolated transaction). Temporary no-migration bridge.

## Target (prepared)
- Tables: KdpBookProject, KdpChapter, KdpComplianceCheck, KdpOwnerApproval, KdpExportArtifact, KdpRoyaltyRecord (see prepared migration).
- Needed additional domains per spec: BookResearch/Keyword/Manuscript/Edition/Cover/Illustration/Layout/Metadata/ProductionJob — NOT yet in prepared SQL; schema extension required.

## Switch policy
- No silent fallback after migration. Once migration authorized+applied+verified, switch read/write to relational tables and migrate/retire JSON key with explicit one-time import.

## Status
PREPARED_NOT_APPLIED.
