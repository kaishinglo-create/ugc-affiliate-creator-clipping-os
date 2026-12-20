# LOCAL RUNTIME REQUIREMENTS

Date (UTC): 2026-12-20

## Required (core)
- Node.js 22+ (evidence: v22.23.5 in closure-007)
- npm 10+
- PostgreSQL (local/isolated) for DB-backed features/tests
- Git

## Required env (local, no secrets committed)
- `DATABASE_URL` (isolated DB)
- `SESSION_JWT_SECRET` (>=32 chars)
- Optional: `APP_ENV`, `CORS_ORIGIN`, `PORT`, `TRUST_PROXY`, `MECE_DASHBOARD_TOKEN`, `OLLAMA_API_KEY` (never frontend)

## Optional runtimes (feature-dependent, NOT_CONNECTED if absent)
- FFmpeg / ffprobe (media clipping/export/probe)
- Remotion/Chromium deps (render pipeline)
- Ollama/local LLM runtime (AI features; free/local only)
- Whisper/local transcription runtime
- ComfyUI (image/video gen workflows where configured)
- Playwright/Chromium (browser gateway/automation)

## DB safety
- Use isolated test DB only for FINAL-02/03. No production DB.
- Before DB mutation: verify DB name/host/port/role/isolated/NOSUPERUSER/NOBYPASSRLS/STOP status.

## Resource note (Chromebook)
- Low RAM/swap=0 observed in this env. Run heavy verification sequentially; avoid parallel builds/downloads.
