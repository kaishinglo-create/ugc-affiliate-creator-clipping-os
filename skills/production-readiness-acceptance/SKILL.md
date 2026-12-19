---
name: production-readiness-acceptance
description: Prüft Release/Security/Integration/Recovery-Gates und bereitet Owner Approval Packet vor (ohne Deployment).
---

# production-readiness-acceptance

- Prüfe gegen kanonische Reports unter `docs/completion/master-a-t/` und zugehörige U–Z-Artefakte.
- Unterscheide klar: LOCAL_IMPLEMENTATION_COMPLETE, LOCAL_VERIFICATION_COMPLETE, EXTERNAL_INTEGRATION_PENDING, OWNER_ACCEPTANCE_PENDING, PRODUCTION_RELEASE_PENDING, PRODUCTION_READY, PRODUCTION_DEPLOYED.
- Kein Deployment/Push/Merge ohne separate Freigabe; Output ist ein nachvollziehbares Approval Packet.
