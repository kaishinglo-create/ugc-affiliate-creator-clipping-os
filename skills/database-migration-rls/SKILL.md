---
name: database-migration-rls
description: Prüft Prisma/Migrations, Constraints, RLS/FORCE RLS mit isolierter Test-DB und Non-Superuser-Hinweisen.
---

# database-migration-rls

- `prisma validate`, `migrate status` prüfen; Migrationen nicht manuell „flicken“ ohne Verständnis.
- RLS: Policies/FORCE RLS gegen Workspace-Isolation testen (idealerweise als nicht-superuser Rolle wie in CI).
- Lokale Superuser-Umgebung kann RLS anders verhalten — CI-Semantik ist Referenz für RLS-Nachweis.
