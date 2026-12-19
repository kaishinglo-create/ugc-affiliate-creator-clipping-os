# KDP PRODUCTION PIPELINE (Foundation)

## Target pipeline
Research → Buchprojekt → Manuskript → Cover → Layout → Export → Compliance → Owner Review.

## Current foundation status
| Stage | Status | Notes |
|---|---|---|
| Research | NOT_IMPLEMENTED | data fields (niche/keywords) exist |
| Buchprojekt | IMPLEMENTED_FOUNDATION | create/list/update via API |
| Manuskript/Kapitel | IMPLEMENTED_FOUNDATION (basic) | chapter records + manuscript status fields; no editor/generation |
| Cover/Illustrationen | NOT_IMPLEMENTED | assetRef/notes fields only |
| Layout | NOT_IMPLEMENTED | trimSize/notes fields only |
| PDF/EPUB Export | BLOCKED | export endpoint records prep but returns NOT_IMPLEMENTED; no local runtime verified |
| Compliance | IMPLEMENTED_FOUNDATION (records) | checklist records; no official rule engine |
| Owner Review | IMPLEMENTED_FOUNDATION | approval records; status changes on approve/reject |

## Supported target products (planned)
E-Books, Taschenbücher, Gebundene Bücher, Malbücher, Rätselbücher, Arbeitsbücher, Sachbücher, Journals. (model supports type enum; production workflows not complete.)

## Local runtime/tool inventory (not executed)
- PDF/EPUB generation: NOT VERIFIED in this run (no local tool probe executed).
- No paid APIs. No dependency installation.

## Blockers
- No verified local PDF/EPUB renderer.
- No migration-applied relational model.
- No live KDP integration (and none allowed).
