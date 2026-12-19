# LOCAL PRODUCTION RUNTIME

## Inventoried (read-only)
- Node.js v22.23.5 available.
- Node built-ins used: fs/crypto/path (no install).
- No external PDF/EPUB/Chromium/Playwright tool verified for print-grade output.

## Implemented local capability
- `src/kdp/local-export.ts`: deterministic minimal PDF + EPUB (stored ZIP) + manifest + SHA256.
- Suitable for fixture/evidence only; NOT KDP print-certification proof.

## Runtime blocked / missing for full production
- Print-grade PDF layout engine (margins/bleed/CMYK/fonts embedding/TOC links)
- EPUB validation (epubcheck)
- Cover image rendering pipeline
- Font embedding/licensing verification
- Image processing pipeline

Status: PARTIAL_LOCAL_FIXTURE_ONLY.
