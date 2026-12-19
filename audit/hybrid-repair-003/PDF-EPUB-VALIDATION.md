# PDF/EPUB VALIDATION

## Fixed
- PDF Pages tree object index bug corrected (catalog now references actual Pages tree object; index mismatch throws).

## Known limitations (not fully fixed)
- Minimal PDF text layout (no font embedding, no ToUnicode, no print preflight). Not KDP print-certified.
- EPUB is minimal stored ZIP with basic OPF/xhtml; no epubcheck run (no tool installed/verified). Not KDP-certified.
- Chapter text still simple (newline-split) — no advanced pagination/wrapping engine.

## Validation performed
- Targeted export test generates PDF+EPUB+manifest+SHA256 (PASS).
- No external validator installed.
