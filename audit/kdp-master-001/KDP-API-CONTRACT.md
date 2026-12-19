# KDP API CONTRACT (Foundation)

All routes: `preHandler: requireAuthWorkspace`, workspace-scoped transaction.

| Method | Path | Purpose | STOP | Notes |
|---|---|---|---|---|
| GET | /api/kdp/overview | counts/capabilities/truth/stop | no (read) | no fake revenue/listings |
| GET | /api/kdp/projects | list workspace projects | no | workspace isolated |
| POST | /api/kdp/projects | create project | no | validates title/productType |
| GET | /api/kdp/projects/:id | get project | no | 404 if missing |
| PATCH | /api/kdp/projects/:id | update project fields/status | no | validated enums/strings |
| POST | /api/kdp/projects/:id/chapters | add chapter | no | title required |
| POST | /api/kdp/projects/:id/exports | prepare export record | YES | returns 409 STOP_ACTIVE; no runtime export executed |
| POST | /api/kdp/projects/:id/compliance-check | add compliance record | no | status enum validated |
| POST | /api/kdp/projects/:id/owner-approval | record owner decision | no | APPROVED/REJECTED updates project status |
| GET | /api/kdp/royalties | list manual/fixture royalties | no | truth label manual/fixture |
| POST | /api/kdp/royalties/import | manual royalty import | no | amountCents required |

## Error contracts
- `400 KDP_INVALID` validation.
- `404 KDP_NOT_FOUND` missing project.
- `409 STOP_ACTIVE` export prep while STOP active.

## Not exposed
- No Amazon KDP publish/upload endpoints.
- No external network calls.
