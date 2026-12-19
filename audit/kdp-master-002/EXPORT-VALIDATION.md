# EXPORT VALIDATION

## Executed
- Fixture export generated (local, deterministic).
- PDF bytes: 1011, sha256 `e6cb23cdccc0891dff5c8a9278e443c47d1ec178ee72db797930526f04f1dbfa`
- EPUB bytes: 1719, sha256 `56f6bd11a9e679a73e0b611013eb9ae29a6fc2ebd1b6d55275165ba104dc190c`
- Manifest sha256 `1482983061cb9f184db103149bb8097910d0852027eddd65647b3c2534aa724e`
- Test: `tests/kdp-local-export.test.ts` PASS 1/1 exit 0.

## Validation limits
- No epubcheck/pdfa/print preflight tool run.
- Minimal structural validity only (file exists, non-empty, deterministic hash).
- Not a KDP upload/print acceptance proof.
