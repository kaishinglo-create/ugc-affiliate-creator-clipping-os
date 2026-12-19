# SYNC-014 – PR reconciliation candidate (2026-12-19)

**Status: CI_PENDING / NOT_PRODUCTION_APPROVED.** STOP_ACTIVE, FREE_ONLY, no live provider, deploy, production migration or main update.

## Inputs and evidence
- canonical r2 and verified KDP head: 3fa33b2e7c84789086999e25961954858c70dd5e; CI run 50469423392 success: 228 files / 1018 tests, lint (warnings only), browser acceptance. KDP prepared migration not applied.
- main parent: c9e30e4839af85c346a73c26ecaa521a5b01de0b (same tree as reviewed 90a8f83731aa115520c69fa7816372ad3be90bc9, external main advances observed); common ancestor: 12bc3efe564df253cd847f1b54c2f960614f1646.
- #170 syntax repair: 004c3008a09b1cb1a32f66371bb6b848d33efc88; CI pending. #172 CI 50469975376 success, 220 files / 950 tests.
- #173: all six changed blobs identical with canonical; no duplicate merge.
- #174: 48/48 paths present; 43 exact, 5 later revisions. #175: 205/205 present; 197 exact, 8 later revisions. Both heads are ancestors of canonical r2; do not merge again.
- #176: 61 missing paths copied verbatim; five divergent versions archived at suffix .snapshot beneath audit/master-sync/sync-010-doc-snapshots/conflicts, newer canonical paths retained. Evidence is historical, not acceptance proof.

## Merge decisions
- 13 paths changed on both sides; keep canonical browser STOP/SSRF/actor-binding, KDP/UI, Smart Setup, finance, media rights and test fixes; retain main keyboard/focus accessibility in dashboard, portrait layout/production template highlights plus canonical optional voice input, Remotion validated outputPath and its test.
- Preserve main-only roadmap/reports/media assets already tracked on main. Do not copy three machine-local node_modules symlinks; install locked dependencies in CI instead. Main remains untouched.
- No separate redundant commit or merge of #173, #174, #175; #176 evidence preserved by content, not by overwriting newer documents.
- New candidate requires distinct CI run including Prisma generation/migrations (test fixture only), TypeScript, build, Vitest, lint, isolated browser acceptance. No claim made yet for this merged tree.

## #176 content manifest
- missing: `.mece/SYNTHESIS_REA_UNKNOWNS_AUDIT_20261216.md` (45fafede3ec26e724acd4a24f8db7b430cdb647f)
- missing: `.mece/cell-cd-audit-controller.md` (7e74742797d1268c7f396c59885c832cf9bbce76)
- missing: `.mece/cell-cd-audit-stop.md` (5c3ed1fd4155819acabb92c66088fab1d8caed3a)
- missing: `.mece/cell-cd-regression.md` (bde4e61f0b743d447f702ba4221482c3fba9c42a)
- missing: `.mece/cell-mt002.md` (ec912f538c7d5b232fd81c6ae7a30440dcbdda89)
- missing: `.mece/cell-mt003.md` (5053547057265c45680a6cb7c00c6f1abe8a77fc)
- missing: `.mece/cell-remotion-r1-audit.md` (d98cb2e91c5b509846075dd32a6d3c0304cb961e)
- missing: `.mece/cell-remotion-r2-media.md` (788ff3864b43e9986d29682d23486e05cb068c98)
- missing: `.mece/cell-remotion-r3-security.md` (80aaccab1293122101c3172b4e17eeb7004bec7c)
- missing: `.mece/cell-remotion-r5-regression.md` (c6e31e088bc4014d9926dd127abf8216b77895bf)
- missing: `.mece/cell2-mt001.md` (f6d11e0ed689997ad47667921251029f3a5dcfb3)
- missing: `.mece/cell2-mt002.md` (e691a0a6c0bfe91fc6c645f4be461f4976340ab9)
- missing: `.mece/cell2-mt047-050-051.md` (a2997ea5761da6aabf8cd24c0ceab2992f2c1487)
- missing: `.mece/cell3-mt003-audit.md` (a4b413355bbccb29fdf18b75b03b9fe9dcccc9d4)
- missing: `.mece/cell3-mt003-gates.md` (432b30e34cd722ad9e7a77c3c0b01d26d79a3b86)
- missing: `.mece/repair-mt003-f09.md` (efc4108e730491bfd930730f95aafd7beee777a2)
- missing: `.mece/tool-audit-cell-A-git-worktrees.md` (8f715c29df3fb300b4b6e656635090729dd58e6e)
- missing: `.mece/tool-audit-cell-B-source-adapters.md` (353541a4fc21c12fc4df2c347f55ce9a2680e061)
- missing: `.mece/tool-audit-cell-C-runtime.md` (a9cd6725664a41080619076f0b562b715e997a53)
- missing: `.mece/tool-audit-cell-D-wiring.md` (69d28170083621296f5d8f43b4371c3209282ce1)
- missing: `.mece/tool-audit-cell-E-evidence-prod.md` (d1a047c32f5ade5d791400a9cf8addcffd408b20)
- missing: `.mece/tool-audit-cell-F-crossbranch.md` (310a101e4685b03f794df9cbc1c13fd78fa1efa8)
- missing: `.mece/tool-audit-cell-G-verification.md` (3b1fd480118396fefb5fd5e52a0780c294ff8c1b)
- different: `AGENTS.md` (bb413c086f7e8fcfef1f86895e88be6be1715bf2)
- different: `CI_REPRODUCIBILITY_REPORT.md` (5fed58fc3ac03ee9a4fdf73c742c8ea125323d04)
- different: `CONSOLIDATED_FEATURE_MATRIX.json` (79bd7f8376fe1091ae8b591ef41b21cb129b2a15)
- missing: `DASHBOARD_BULK_EXECUTION_STATE.md` (25cc65ccfd66483b33e78af34b3dd8fae1c47e3b)
- missing: `DASHBOARD_COMPONENT_INVENTORY.md` (7d2fd22b2191486cbadc5ae28758517633744ded)
- missing: `DASHBOARD_DESIGN_LOCK.md` (fa9bad21238c77c6aa7a93e8949ef4c09ad7f2c4)
- missing: `DASHBOARD_REFERENCE_DELTA_MATRIX.md` (082e5c2eb0915b21c37b571b35843eaacceee515)
- missing: `DASHBOARD_VISUAL_REGRESSION_REPORT.md` (837345e87924a8727556c4ae8dac08f5532bd464)
- missing: `DASHBOARD_WIRING_MATRIX.md` (3453205aca8a3529676df371e981720b26326f7b)
- different: `INTEGRATION_CAPABILITY_MATRIX.md` (5c84d6eaa49b8333ccd75199a60a1200d1c11151)
- missing: `P03_AUTHENTICATED_ACCEPTANCE_REPORT.md` (733403ad05e65809e5b31121fe585c115b5f039b)
- missing: `P03_DEPENDENCY_SECURITY_REPORT.md` (73e48b74701596e372360f93873da4bd85681e0f)
- missing: `P03_FINAL_SECURITY_REPORT.md` (afec5952758b7bc04c7e8a676ab636da4aba4af1)
- missing: `P0_STOP_STAGING_ACCEPTANCE_REPORT.md` (2d20391d6b3eb7809f0db631d8f4ee75f6b46dcf)
- missing: `UGC_OS_BACKUP_COVERAGE_MATRIX.json` (1b9598acb701627d4104241bf83cf7ae9490550e)
- missing: `UGC_OS_BLOCKER_REGISTER.md` (72ef83bfa13cb7864453b8e3254e29b27edf17df)
- missing: `UGC_OS_BUSINESS_ACTIVATION_REPORT_20261213.md` (ad8ac4e04dc12a24d15f89c47ba0a69e7c1955ac)
- missing: `UGC_OS_CONTENT_PIPELINE_REPAIR_REPORT_20261213.md` (8764ea97fb026c3f74182ffe2d510db7404b0da7)
- missing: `UGC_OS_DEPENDENCY_GRAPH.md` (f1aae6d54a88278a86874d70c28ee553831005f9)
- missing: `UGC_OS_FINAL_OPERATIONAL_COMMERCIAL_REPORT_20261213.md` (fa19c20f9fa3616915072bdbf0db0ace0c4a4094)
- missing: `UGC_OS_GITHUB_BACKUP_REPORT.md` (77f5306e039ecf5b6694e6e72018da08ee244733)
- missing: `UGC_OS_MASTER_ACCEPTANCE_REPORT.md` (524f8ca18779e494514bb208d6edcda4e360fbb5)
- missing: `UGC_OS_MASTER_COMPLETION_PLAN.md` (60b3c5fbeae4f0a0d52880200b50b9448c9f553b)
- missing: `UGC_OS_MASTER_EXECUTION_STATE.json` (30ab58bbb4a5402e2e08e4985b8d23509bbd1534)
- missing: `UGC_OS_PHASE_TRACEABILITY_MATRIX.md` (5993f973219c8a7fc1500901a92ae2f57791feba)
- missing: `UGC_OS_STABILIZATION_REAL_ACTIVATION_REPORT_20261213.md` (879048de376be8a140056638a3d5fea21104d557)
- missing: `audit/master-sync/sync-010-doc-snapshots/.mece/SYNTHESIS.md` (00460da4ff2d87b41aa00371bb842dee7a4ec010)
- missing: `audit/master-sync/sync-010-doc-snapshots/MASTER_ROADMAP.json` (42700028c7c9df43311e9a027bd14cae822057b7)
- missing: `audit/master-sync/sync-010-doc-snapshots/MASTER_ROADMAP.md` (ecf1ae51cb9b4caee2c7926ef363134ad8cf00f5)
- missing: `audit/master-sync/sync-010-doc-snapshots/MASTER_ROADMAP_POST_K.md` (66686f40b301dadcea6814b22e41be8a72a2bfda)
- missing: `audit/master-sync/sync-010-doc-snapshots/PROGRESS.json` (4353a7e1ab061eef982318060b9c1348d38ea09a)
- missing: `audit/master-sync/sync-010-doc-snapshots/README.md` (c4f48887b62bbbff905b642ac6c9f00d8bda0a0c)
- missing: `audit/master-sync/sync-010-doc-snapshots/docs/autonomous-build/STATE.md` (4f9a56b162a8066bd0c2fcb6018d76b3bff18f23)
- missing: `docs/completion/AGENT_CERTIFICATION_MATRIX_20261213.json` (d696990c9019d76609e0b859d361d5fa66ac4010)
- missing: `docs/completion/AGENT_INVENTORY_20261213.json` (5d6a9a0806cf3270d0c35da9316d83d5a2505b70)
- missing: `docs/completion/OPERATIONAL_ACCEPTANCE_MATRIX_20261213.json` (cde932fff7e01bd2c7b5181c2c0ac16a6a2b1746)
- missing: `docs/completion/OWNER_DECISION_TEMPLATES_20261213.md` (06c56a706d522e8b1bc3d75a5f3a8478efb40d3d)
- missing: `docs/completion/OWNER_VISUAL_GALLERY_20261213.html` (f0b64e119ebd1ff32e312fd160f55a6ec4ea995a)
- missing: `docs/completion/PROVIDER_INVENTORY_20261213.json` (4b086fd96f6dea69fcf1e0df4aa15cc7517abd6b)
- missing: `docs/completion/PROVIDER_SETUP_CARDS_20261213.json` (404c2b50596f4ff2de9e943e995918718c609413)
- missing: `docs/completion/REMOTION_IMPORT_PREVIEW_20261213.md` (282914fbdeff56bad5f3cf0fc267553779a07502)
- missing: `docs/completion/SKILL_COVERAGE_MATRIX_20261213.json` (62bbbb58931056db5d5465955a2984fc2fa0fd1a)
- different: `docs/testing/evidence/phase-k/security-evidence.json` (ffe37185d68187cd26a6ed5b269f5798f97b864f)
